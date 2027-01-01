import type { DatabaseSync } from 'node:sqlite';
import type { WebSocket } from 'ws';
import type { CharacterState, CombatClassId, ProfessionId, SystemId, WsServerMsg } from '../../../shared/types';
import { computeDerivedStats } from '../../../shared/stats';

export interface ActiveClient {
  ws: WebSocket;
  charId: string;
  name: string;
  level: number;
  systemId: SystemId;
  powerScore: number;
  pvpRating: number;
  cloakColor: string;
  zone: string;
  x: number;
  y: number;
  roomId: string | null;
  unlockedProfessions: ProfessionId[];
  classId?: CombatClassId | null;
}

interface RoomPlayerState {
  client: ActiveClient;
  hp: number;
  maxHp: number;
  side: 'left' | 'right';
}

interface PvpRoom {
  id: string;
  p1: RoomPlayerState;
  p2: RoomPlayerState;
  ended: boolean;
  createdAt: number;
}

export class PvpRoomManager {
  private rooms = new Map<string, PvpRoom>();

  constructor(
    private db: DatabaseSync,
    private send: (ws: WebSocket, msg: WsServerMsg) => void
  ) {}

  createRoom(c1: ActiveClient, c2: ActiveClient): PvpRoom {
    const roomId = `pvp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const maxHp1 = this.loadMaxHp(c1.charId);
    const maxHp2 = this.loadMaxHp(c2.charId);

    c1.roomId = roomId;
    c2.roomId = roomId;

    const room: PvpRoom = {
      id: roomId,
      p1: { client: c1, hp: maxHp1, maxHp: maxHp1, side: 'left' },
      p2: { client: c2, hp: maxHp2, maxHp: maxHp2, side: 'right' },
      ended: false,
      createdAt: Date.now(),
    };
    this.rooms.set(roomId, room);

    this.send(c1.ws, {
      type: 'pvp:start',
      roomId,
      side: 'left',
      opponent: {
        charId: c2.charId,
        name: c2.name,
        level: c2.level,
        systemId: c2.systemId,
        maxHp: maxHp2,
        powerScore: c2.powerScore,
        cloakColor: c2.cloakColor,
      },
    });

    this.send(c2.ws, {
      type: 'pvp:start',
      roomId,
      side: 'right',
      opponent: {
        charId: c1.charId,
        name: c1.name,
        level: c1.level,
        systemId: c1.systemId,
        maxHp: maxHp1,
        powerScore: c1.powerScore,
        cloakColor: c1.cloakColor,
      },
    });

    return room;
  }

  private loadMaxHp(charId: string): number {
    const row = this.db.prepare('SELECT state_json FROM characters WHERE id = ?').get(charId);
    if (!row) return 300;
    const state = JSON.parse(String(row.state_json)) as CharacterState;
    return computeDerivedStats(state).maxHp;
  }

  relayState(
    roomId: string,
    senderCharId: string,
    payload: { x: number; y: number; vx: number; vy: number; aimAngle: number; hp: number; maxHp: number; mp: number }
  ): void {
    const room = this.rooms.get(roomId);
    if (!room || room.ended) return;
    const other = room.p1.client.charId === senderCharId ? room.p2 : room.p1;
    this.send(other.client.ws, {
      type: 'pvp:opponent_state',
      x: payload.x,
      y: payload.y,
      vx: payload.vx,
      vy: payload.vy,
      aimAngle: payload.aimAngle,
      hp: other === room.p1 ? room.p2.hp : room.p1.hp,
      maxHp: other === room.p1 ? room.p2.maxHp : room.p1.maxHp,
      mp: payload.mp,
    });
  }

  relaySkillFx(
    roomId: string,
    senderCharId: string,
    payload: { skillId: string; x: number; y: number; angle: number; color: string }
  ): void {
    const room = this.rooms.get(roomId);
    if (!room || room.ended) return;
    const other = room.p1.client.charId === senderCharId ? room.p2 : room.p1;
    this.send(other.client.ws, {
      type: 'pvp:opponent_fx',
      ...payload,
    });
  }

  applyHit(roomId: string, attackerCharId: string, rawDamage: number): void {
    const room = this.rooms.get(roomId);
    if (!room || room.ended) return;

    const isP1Attacker = room.p1.client.charId === attackerCharId;
    const attacker = isP1Attacker ? room.p1 : room.p2;
    const defender = isP1Attacker ? room.p2 : room.p1;

    const dmg = Math.max(1, Math.min(5000, Math.round(rawDamage)));
    defender.hp = Math.max(0, defender.hp - dmg);

    this.send(attacker.client.ws, {
      type: 'pvp:hp_sync',
      yourHp: attacker.hp,
      opponentHp: defender.hp,
      lastDmgToOpp: dmg,
    });

    this.send(defender.client.ws, {
      type: 'pvp:hp_sync',
      yourHp: defender.hp,
      opponentHp: attacker.hp,
      lastDmgToYou: dmg,
    });

    if (defender.hp <= 0) {
      this.finishRoom(room, attacker.client.charId, defender.client.charId, 'Hạ gục đối thủ trong Đấu Trường!');
    }
  }

  handleDisconnectOrForfeit(charId: string, reason = 'Đối thủ đã thoát trận!'): void {
    for (const room of this.rooms.values()) {
      if (room.ended) continue;
      if (room.p1.client.charId === charId) {
        this.finishRoom(room, room.p2.client.charId, room.p1.client.charId, reason);
      } else if (room.p2.client.charId === charId) {
        this.finishRoom(room, room.p1.client.charId, room.p2.client.charId, reason);
      }
    }
  }

  private finishRoom(room: PvpRoom, winnerId: string, loserId: string, reason: string): void {
    if (room.ended) return;
    room.ended = true;

    const winnerState = room.p1.client.charId === winnerId ? room.p1 : room.p2;
    const loserState = room.p1.client.charId === loserId ? room.p1 : room.p2;

    const wRow = this.db.prepare('SELECT gold, pvp_rating, pvp_wins, state_json FROM characters WHERE id = ?').get(winnerId);
    const lRow = this.db.prepare('SELECT gold, pvp_rating, pvp_losses, state_json FROM characters WHERE id = ?').get(loserId);

    const wOld = Number(wRow?.pvp_rating ?? 1000);
    const lOld = Number(lRow?.pvp_rating ?? 1000);
    const expectedW = 1 / (1 + Math.pow(10, (lOld - wOld) / 400));
    const delta = Math.max(12, Math.round(32 * (1 - expectedW)));
    const winnerGold = 180;
    const loserGold = 45;

    if (wRow) {
      const wNewGold = Number(wRow.gold) + winnerGold;
      const wNewRating = wOld + delta;
      const wWins = Number(wRow.pvp_wins) + 1;
      const st = JSON.parse(String(wRow.state_json)) as CharacterState;
      st.gold = wNewGold;
      st.pvpRating = wNewRating;
      st.pvpWins = wWins;
      this.db
        .prepare('UPDATE characters SET gold = ?, pvp_rating = ?, pvp_wins = ?, state_json = ?, updated_at = ? WHERE id = ?')
        .run(wNewGold, wNewRating, wWins, JSON.stringify(st), Date.now(), winnerId);
      winnerState.client.pvpRating = wNewRating;
    }

    if (lRow) {
      const lNewGold = Number(lRow.gold) + loserGold;
      const lNewRating = Math.max(500, lOld - delta);
      const lLosses = Number(lRow.pvp_losses) + 1;
      const st = JSON.parse(String(lRow.state_json)) as CharacterState;
      st.gold = lNewGold;
      st.pvpRating = lNewRating;
      st.pvpLosses = lLosses;
      this.db
        .prepare('UPDATE characters SET gold = ?, pvp_rating = ?, pvp_losses = ?, state_json = ?, updated_at = ? WHERE id = ?')
        .run(lNewGold, lNewRating, lLosses, JSON.stringify(st), Date.now(), loserId);
      loserState.client.pvpRating = lNewRating;
    }

    winnerState.client.roomId = null;
    loserState.client.roomId = null;

    this.send(winnerState.client.ws, {
      type: 'pvp:end',
      winnerId,
      loserId,
      ratingDelta: delta,
      goldReward: winnerGold,
      reason,
    });
    this.send(loserState.client.ws, {
      type: 'pvp:end',
      winnerId,
      loserId,
      ratingDelta: -delta,
      goldReward: loserGold,
      reason,
    });

    this.rooms.delete(room.id);
  }
}
