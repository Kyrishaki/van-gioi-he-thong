import type { Server as HttpServer } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  CombatClassId,
  ExpeditionInvitePayload,
  ExpeditionRoomSummary,
  OnlinePlayerPresence,
  ProfessionId,
  SharedWorldBoss,
  SystemId,
  WorldRelicEvent,
  WsClientMsg,
  WsServerMsg,
} from '../../../shared/types';
import { PvpRoomManager, type ActiveClient } from './pvpRoom';

export interface HubHandle {
  broadcastMarketUpdate: () => void;
  notifyMailbox: (recipientId: string, title: string) => void;
  broadcastWorldEvent: (event: WorldRelicEvent, message: string) => void;
  broadcastWorldEventClaimed: (eventId: string, winnerName: string, itemName: string, message: string) => void;
  broadcastAnnouncement: (title: string, message: string, tone?: 'event' | 'death' | 'city') => void;
  broadcastWorldBoss: (boss: SharedWorldBoss) => void;
  broadcastWorldBossDefeated: (bossName: string, killerName: string, message: string) => void;
  broadcastExpeditionUpdate: (memberCharIds: string[], room: ExpeditionRoomSummary) => void;
  notifyExpeditionInvite: (targetCharId: string, invite: ExpeditionInvitePayload) => void;
  close: () => void;
}

export const PRESENCE_ZONE_FILTER_THRESHOLD = 30;

function toOnlinePresence(c: ActiveClient): OnlinePlayerPresence {
  return {
    charId: c.charId,
    name: c.name,
    level: c.level,
    systemId: c.systemId,
    powerScore: c.powerScore,
    zone: c.zone as OnlinePlayerPresence['zone'],
    x: c.x,
    y: c.y,
    cloakColor: c.cloakColor,
    inPvp: Boolean(c.roomId),
    unlockedProfessions: c.unlockedProfessions,
    classId: c.classId ?? null,
  };
}

export function attachWebSocketHub(server: HttpServer, db: DatabaseSync): HubHandle {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clientsByWs = new Map<WebSocket, ActiveClient>();
  const clientsByCharId = new Map<string, ActiveClient>();
  const pvpQueue: string[] = [];
  /** target character -> challenger -> expiry */
  const pvpInvites = new Map<string, Map<string, number>>();
  const INVITE_MS = 60_000;

  function send(ws: WebSocket, msg: WsServerMsg): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function broadcastAll(msg: WsServerMsg): void {
    const raw = JSON.stringify(msg);
    for (const c of clientsByCharId.values()) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(raw);
      }
    }
  }

  function broadcastPresence(): void {
    const totalOnline = clientsByCharId.size;
    if (totalOnline === 0) return;

    if (totalOnline <= PRESENCE_ZONE_FILTER_THRESHOLD) {
      const players: OnlinePlayerPresence[] = [];
      for (const c of clientsByCharId.values()) {
        players.push(toOnlinePresence(c));
      }
      broadcastAll({ type: 'hub:players', players });
      return;
    }

    // Filter presence by zone when server is crowded (> 30 players) to reduce WS bandwidth
    const byZone = new Map<string, { clients: ActiveClient[]; players: OnlinePlayerPresence[] }>();
    for (const c of clientsByCharId.values()) {
      let bucket = byZone.get(c.zone);
      if (!bucket) {
        bucket = { clients: [], players: [] };
        byZone.set(c.zone, bucket);
      }
      bucket.clients.push(c);
      bucket.players.push(toOnlinePresence(c));
    }

    for (const bucket of byZone.values()) {
      const raw = JSON.stringify({ type: 'hub:players', players: bucket.players } satisfies WsServerMsg);
      for (const c of bucket.clients) {
        if (c.ws.readyState === WebSocket.OPEN) {
          c.ws.send(raw);
        }
      }
    }
  }

  const pvpRooms = new PvpRoomManager(db, send);

  const presenceTimer = setInterval(() => {
    if (clientsByCharId.size > 0) {
      broadcastPresence();
    }
  }, 150);

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: WsClientMsg;
      try {
        msg = JSON.parse(raw.toString()) as WsClientMsg;
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        const row = db
          .prepare('SELECT id, user_id, name, level, system_id, power_score, pvp_rating, state_json FROM characters WHERE id = ?')
          .get(msg.charId);
        if (!row) {
          send(ws, { type: 'error', message: 'Không tìm thấy nhân vật để kết nối.' });
          return;
        }
        // Only the owner may act as a character that belongs to an account
        if (String(row.user_id) !== 'system_seed') {
          const session = db
            .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
            .get(typeof msg.token === 'string' ? msg.token : '');
          if (!session || String(session.user_id) !== String(row.user_id) || Number(session.expires_at) < Date.now()) {
            send(ws, { type: 'error', message: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' });
            return;
          }
        }
        const st = JSON.parse(String(row.state_json)) as {
          avatar?: { cloakColor?: string };
          currentZone?: string;
          unlockedProfessions?: ProfessionId[];
          classId?: CombatClassId | null;
        };
        const client: ActiveClient = {
          ws,
          charId: String(row.id),
          name: String(row.name),
          level: Number(row.level),
          systemId: String(row.system_id) as SystemId,
          powerScore: Number(row.power_score),
          pvpRating: Number(row.pvp_rating),
          cloakColor: st.avatar?.cloakColor ?? '#2563eb',
          zone: st.currentZone ?? 'hub',
          x: 850,
          y: 600,
          roomId: null,
          unlockedProfessions: Array.isArray(st.unlockedProfessions) ? st.unlockedProfessions : [],
          classId: st.classId ?? null,
        };
        const prev = clientsByCharId.get(client.charId);
        if (prev && prev.ws !== ws) {
          clientsByWs.delete(prev.ws);
        }
        clientsByWs.set(ws, client);
        clientsByCharId.set(client.charId, client);
        send(ws, { type: 'auth:ok', charId: client.charId });
        pvpRooms.rejoin(client);
        broadcastPresence();
        return;
      }

      const client = clientsByWs.get(ws);
      if (!client) return;

      switch (msg.type) {
        case 'hub:move':
          client.zone = msg.zone;
          client.x = msg.x;
          client.y = msg.y;
          if (Array.isArray(msg.professions)) {
            client.unlockedProfessions = msg.professions;
          }
          if (msg.classId !== undefined) {
            client.classId = msg.classId;
          }
          break;

        case 'chat:send': {
          const text = msg.text.trim().slice(0, 220);
          if (!text) return;
          broadcastAll({
            type: 'chat:msg',
            id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            sender: client.name,
            systemId: client.systemId,
            text,
            ts: Date.now(),
          });
          break;
        }

        case 'pvp:queue': {
          if (client.roomId) return;
          if (!pvpQueue.includes(client.charId)) {
            pvpQueue.push(client.charId);
            send(ws, { type: 'pvp:queued' });
          }
          // Try matching 2 queued players
          while (pvpQueue.length >= 2) {
            const id1 = pvpQueue.shift()!;
            const id2 = pvpQueue.shift()!;
            const c1 = clientsByCharId.get(id1);
            const c2 = clientsByCharId.get(id2);
            if (c1 && c2 && c1.charId !== c2.charId && !c1.roomId && !c2.roomId) {
              pvpRooms.createRoom(c1, c2);
            } else {
              if (c1 && !c1.roomId) pvpQueue.unshift(id1);
              if (c2 && !c2.roomId) pvpQueue.unshift(id2);
              break;
            }
          }
          break;
        }

        case 'pvp:cancel_queue': {
          const idx = pvpQueue.indexOf(client.charId);
          if (idx >= 0) pvpQueue.splice(idx, 1);
          send(ws, { type: 'pvp:queue_cancelled' });
          break;
        }

        case 'pvp:invite': {
          const target = clientsByCharId.get(msg.targetCharId);
          if (!target || target.charId === client.charId || target.roomId) {
            send(ws, { type: 'error', message: 'Đối thủ đang bận hoặc ngoại tuyến.' });
            return;
          }
          const inbox = pvpInvites.get(target.charId) ?? new Map<string, number>();
          inbox.set(client.charId, Date.now() + INVITE_MS);
          pvpInvites.set(target.charId, inbox);
          send(target.ws, {
            type: 'pvp:invited',
            fromCharId: client.charId,
            fromName: client.name,
            powerScore: client.powerScore,
          });
          break;
        }

        case 'pvp:accept': {
          const challenger = clientsByCharId.get(msg.fromCharId);
          const until = pvpInvites.get(client.charId)?.get(msg.fromCharId) ?? 0;
          pvpInvites.get(client.charId)?.delete(msg.fromCharId);
          if (!challenger || challenger.roomId || client.roomId || until < Date.now()) {
            send(ws, { type: 'error', message: 'Lời mời không còn hiệu lực.' });
            return;
          }
          for (const id of [challenger.charId, client.charId]) {
            const q = pvpQueue.indexOf(id);
            if (q >= 0) pvpQueue.splice(q, 1);
          }
          pvpRooms.createRoom(challenger, client);
          break;
        }

        case 'pvp:decline': {
          const challenger = clientsByCharId.get(msg.fromCharId);
          if (pvpInvites.get(client.charId)?.delete(msg.fromCharId) && challenger) {
            send(challenger.ws, { type: 'pvp:declined', byName: client.name });
          }
          break;
        }

        case 'pvp:move':
          pvpRooms.submitMove(msg.roomId, client.charId, msg.round, msg.move);
          break;

        case 'pvp:forfeit':
          pvpRooms.forfeit(client.charId, `${client.name} đã đầu hàng.`);
          break;
      }
    });

    ws.on('close', () => {
      const client = clientsByWs.get(ws);
      if (!client) return;
      clientsByWs.delete(ws);
      const qIdx = pvpQueue.indexOf(client.charId);
      if (qIdx >= 0) pvpQueue.splice(qIdx, 1);
      if (clientsByCharId.get(client.charId)?.ws === ws) {
        clientsByCharId.delete(client.charId);
        pvpInvites.delete(client.charId);
      }
      broadcastPresence();
    });
  });

  return {
    broadcastMarketUpdate: () => broadcastAll({ type: 'market:update' }),
    notifyMailbox: (recipientId: string, title: string) => {
      const target = clientsByCharId.get(recipientId);
      if (target) {
        send(target.ws, { type: 'mailbox:new', recipientId, title });
      }
    },
    broadcastWorldEvent: (event: WorldRelicEvent, message: string) => {
      broadcastAll({ type: 'world:event_announce', event, message });
    },
    broadcastWorldEventClaimed: (eventId: string, winnerName: string, itemName: string, message: string) => {
      broadcastAll({ type: 'world:event_claimed', eventId, winnerName, itemName, message });
    },
    broadcastAnnouncement: (title: string, message: string, tone = 'event') => {
      broadcastAll({ type: 'world:announcement', title, message, tone });
    },
    broadcastWorldBoss: (boss: SharedWorldBoss) => {
      broadcastAll({ type: 'world:boss_state', boss });
    },
    broadcastWorldBossDefeated: (bossName: string, killerName: string, message: string) => {
      broadcastAll({ type: 'world:boss_defeated', bossName, killerName, message });
    },
    broadcastExpeditionUpdate: (memberCharIds: string[], room: ExpeditionRoomSummary) => {
      const idSet = new Set(memberCharIds);
      for (const cid of idSet) {
        const c = clientsByCharId.get(cid);
        if (c && c.ws.readyState === WebSocket.OPEN) {
          send(c.ws, { type: 'expedition:update', room });
        }
      }
    },
    notifyExpeditionInvite: (targetCharId: string, invite: ExpeditionInvitePayload) => {
      const target = clientsByCharId.get(targetCharId);
      if (target && target.ws.readyState === WebSocket.OPEN) {
        send(target.ws, { type: 'expedition:invited', invite });
      }
    },
    close: () => {
      clearInterval(presenceTimer);
      wss.close();
    },
  };
}
