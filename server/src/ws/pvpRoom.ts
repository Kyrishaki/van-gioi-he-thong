import type { DatabaseSync } from 'node:sqlite';
import type { WebSocket } from 'ws';
import type { CharacterState, CombatClassId, ProfessionId, SystemId, WsServerMsg } from '../../../shared/types';
import {
  buildDuelFighter,
  DUEL_MAX_ROUNDS,
  DUEL_MAX_TIMEOUTS,
  DUEL_ROUND_MS,
  getDuelMoveBlock,
  judgeDuel,
  resolveDuelRound,
  type DuelEvent,
  type DuelFighter,
  type DuelMove,
} from '../../../shared/duel';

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
  move: DuelMove | null;
}

interface PvpRoom {
  id: string;
  p1: RoomPlayerState;
  p2: RoomPlayerState;
  fighters: [DuelFighter, DuelFighter];
  round: number;
  endsAt: number;
  timer: NodeJS.Timeout | null;
  ended: boolean;
}

/** Extra time after a resolved round so both sides can read what happened. */
const READ_MS = 1_500;

const MOVES: readonly DuelMove[] = ['quick', 'charge', 'guard', 'skill0', 'skill1', 'skill2', 'skill3', 'ultimate'];

/** Duels are resolved here only: clients send a choice, never damage. */
export class PvpRoomManager {
  private rooms = new Map<string, PvpRoom>();

  constructor(
    private db: DatabaseSync,
    private send: (ws: WebSocket, msg: WsServerMsg) => void
  ) {}

  createRoom(c1: ActiveClient, c2: ActiveClient): PvpRoom {
    const id = `pvp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const room: PvpRoom = {
      id,
      p1: { client: c1, move: null },
      p2: { client: c2, move: null },
      fighters: [this.loadFighter(c1), this.loadFighter(c2)],
      round: 0,
      endsAt: 0,
      timer: null,
      ended: false,
    };
    c1.roomId = id;
    c2.roomId = id;
    this.rooms.set(id, room);
    this.sendStart(room, 0);
    this.sendStart(room, 1);
    this.openRound(room, []);
    return room;
  }

  private loadFighter(c: ActiveClient): DuelFighter {
    const row = this.db.prepare('SELECT state_json FROM characters WHERE id = ?').get(c.charId);
    return buildDuelFighter(c.charId, c.name, JSON.parse(String(row!.state_json)) as CharacterState);
  }

  private player(room: PvpRoom, i: 0 | 1): RoomPlayerState {
    return i === 0 ? room.p1 : room.p2;
  }

  private sendStart(room: PvpRoom, i: 0 | 1): void {
    const foe = this.player(room, (1 - i) as 0 | 1).client;
    this.send(this.player(room, i).client.ws, {
      type: 'pvp:start',
      roomId: room.id,
      side: i === 0 ? 'left' : 'right',
      opponent: {
        charId: foe.charId,
        name: foe.name,
        level: foe.level,
        systemId: foe.systemId,
        maxHp: room.fighters[1 - i].maxHp,
        powerScore: foe.powerScore,
        cloakColor: foe.cloakColor,
      },
    });
  }

  private sendView(room: PvpRoom, i: 0 | 1, events: DuelEvent[]): void {
    this.send(this.player(room, i).client.ws, {
      type: 'pvp:duel',
      roomId: room.id,
      you: i,
      round: room.round,
      endsInMs: Math.max(0, room.endsAt - Date.now()),
      fighters: room.fighters,
      events,
      youReady: this.player(room, i).move !== null,
      foeReady: this.player(room, (1 - i) as 0 | 1).move !== null,
    });
  }

  private openRound(room: PvpRoom, events: DuelEvent[]): void {
    if (room.timer) clearTimeout(room.timer);
    room.p1.move = null;
    room.p2.move = null;
    room.round += 1;
    const wait = DUEL_ROUND_MS + (events.length > 0 ? READ_MS : 0);
    room.endsAt = Date.now() + wait;
    room.timer = setTimeout(() => this.resolve(room), wait);
    room.timer.unref?.();
    this.sendView(room, 0, events);
    this.sendView(room, 1, events);
  }

  submitMove(roomId: string, charId: string, round: number, move: DuelMove): void {
    const room = this.rooms.get(roomId);
    if (!room || room.ended || round !== room.round || !MOVES.includes(move)) return;
    const i: 0 | 1 | null = room.p1.client.charId === charId ? 0 : room.p2.client.charId === charId ? 1 : null;
    if (i === null || this.player(room, i).move !== null) return;
    if (getDuelMoveBlock(room.fighters[i], move)) return;
    this.player(room, i).move = move;
    if (room.p1.move && room.p2.move) {
      this.resolve(room);
      return;
    }
    this.sendView(room, 0, []);
    this.sendView(room, 1, []);
  }

  private resolve(room: PvpRoom): void {
    if (room.ended) return;
    for (const i of [0, 1] as const) {
      room.fighters[i].timeouts = this.player(room, i).move === null ? room.fighters[i].timeouts + 1 : 0;
    }
    const idle = room.fighters.map((f) => f.timeouts >= DUEL_MAX_TIMEOUTS);
    if (idle[0] !== idle[1]) {
      const loser = idle[0] ? 0 : 1;
      this.finish(room, (1 - loser) as 0 | 1, `${room.fighters[loser].name} bỏ cuộc vì vắng mặt.`);
      return;
    }
    const res = resolveDuelRound(room.fighters, [room.p1.move ?? 'guard', room.p2.move ?? 'guard']);
    room.fighters = res.fighters;
    if (res.winner !== null) {
      this.sendView(room, 0, res.events);
      this.sendView(room, 1, res.events);
      this.finish(room, res.winner, `${room.fighters[res.winner].name} hạ gục đối thủ ở lượt ${room.round}.`);
      return;
    }
    if (room.round >= DUEL_MAX_ROUNDS || (idle[0] && idle[1])) {
      const w = judgeDuel(room.fighters);
      this.finish(room, w, `Hết lượt, ${room.fighters[w].name} thắng nhờ còn nhiều máu hơn.`);
      return;
    }
    this.openRound(room, res.events);
  }

  /** A dropped player has until their third missed round to come back. */
  rejoin(client: ActiveClient): void {
    for (const room of this.rooms.values()) {
      const i: 0 | 1 | null =
        room.p1.client.charId === client.charId ? 0 : room.p2.client.charId === client.charId ? 1 : null;
      if (room.ended || i === null) continue;
      this.player(room, i).client = client;
      client.roomId = room.id;
      this.sendStart(room, i);
      this.sendView(room, i, []);
    }
  }

  forfeit(charId: string, reason: string): void {
    for (const room of this.rooms.values()) {
      if (room.ended) continue;
      if (room.p1.client.charId === charId) this.finish(room, 1, reason);
      else if (room.p2.client.charId === charId) this.finish(room, 0, reason);
    }
  }

  private finish(room: PvpRoom, winner: 0 | 1, reason: string): void {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    this.finishRoom(room, room.fighters[winner].charId, room.fighters[1 - winner].charId, reason);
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
