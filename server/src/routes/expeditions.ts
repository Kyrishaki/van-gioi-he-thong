import { scaleActivityExp } from '../../../shared/leveling';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  COMBAT_CLASS_MAP,
  computeCoopSynergy,
} from '../../../shared/classes';
import {
  AI_COMPANION_PRESETS,
  EXPEDITION_MAP,
  type ExpeditionDef,
} from '../../../shared/expeditions';
import { computeDerivedStats } from '../../../shared/stats';
import type {
  CharacterState,
  CombatClassId,
  ExpeditionMemberSummary,
  ExpeditionRoomSummary,
  ProfessionId,
} from '../../../shared/types';
import { ZONES } from '../../../shared/zones';
import { getAuthUser } from './auth';
import type { HubHandle } from '../ws/hub';

interface ExpeditionRoom {
  summary: ExpeditionRoomSummary;
  expDef: ExpeditionDef;
  updatedAt: number;
}

function buildMemberFromChar(
  charId: string,
  name: string,
  level: number,
  state: CharacterState,
  classIdOverride?: CombatClassId | null
): ExpeditionMemberSummary {
  const effectiveClass = classIdOverride !== undefined ? classIdOverride : (state.classId ?? null);
  const derived = computeDerivedStats({ ...state, classId: effectiveClass });
  return {
    charId,
    name,
    level,
    classId: effectiveClass,
    professions: Array.isArray(state.unlockedProfessions) ? [...state.unlockedProfessions] : [],
    hp: derived.maxHp,
    maxHp: derived.maxHp,
    atk: Math.max(12, Math.round(Math.max(derived.physAtk, derived.magAtk))),
    def: Math.max(4, Math.round(derived.defense)),
    contribution: 0,
    isAi: false,
    roleSkillCd: 0,
    supplyCd: 0,
  };
}

function recomputeSynergy(room: ExpeditionRoom): void {
  const classes = room.summary.members.map((m) => m.classId);
  const profs: ProfessionId[] = [];
  for (const m of room.summary.members) {
    for (const p of m.professions) profs.push(p);
  }
  room.summary.synergy = computeCoopSynergy(classes, profs);
}

function pushLog(room: ExpeditionRoom, line: string): void {
  room.summary.log.unshift(line);
  if (room.summary.log.length > 20) room.summary.log.length = 20;
}

function initStage(room: ExpeditionRoom, stageNum: 1 | 2 | 3): void {
  const stDef = room.expDef.stages[stageNum - 1];
  const memberScale = 1 + Math.max(0, room.summary.members.length - 1) * 0.45;
  const maxHp = Math.max(80, Math.round(room.expDef.baseEnemyHp * stDef.hpMult * memberScale));
  const atk = Math.max(10, Math.round(room.expDef.baseEnemyAtk * stDef.atkMult * (1 + (room.summary.members.length - 1) * 0.12)));
  room.summary.stage = stageNum;
  room.summary.stageName = stDef.name;
  room.summary.enemyName = stDef.enemyName;
  room.summary.enemyMaxHp = maxHp;
  room.summary.enemyHp = maxHp;
  room.summary.enemyAtk = atk;
  room.summary.enemyIsBoss = Boolean(stDef.isBoss);
  room.summary.armorBreakTurns = 0;
  room.summary.bossWeakenedTurns = 0;
}

export function createExpeditionsRouter(db: DatabaseSync, hub: HubHandle): Router {
  const router = Router();
  const rooms = new Map<string, ExpeditionRoom>();

  function cleanupStale() {
    const now = Date.now();
    for (const [id, r] of rooms.entries()) {
      if (now - r.updatedAt > 30 * 60_000) {
        rooms.delete(id);
      }
    }
  }

  function broadcastRoom(room: ExpeditionRoom) {
    room.updatedAt = Date.now();
    const humanIds = room.summary.members.filter((m) => !m.isAi).map((m) => m.charId);
    hub.broadcastExpeditionUpdate(humanIds, room.summary);
  }

  function loadOwnedChar(charId: string, userId: string): {
    ok: true;
    id: string;
    name: string;
    level: number;
    gold: number;
    state: CharacterState;
  } | { ok: false; status: number; error: string } {
    const row = db
      .prepare('SELECT id, user_id, name, level, gold, is_dead, state_json FROM characters WHERE id = ?')
      .get(charId) as
      | { id: string; user_id: string; name: string; level: number; gold: number; is_dead: number; state_json: string }
      | undefined;
    if (!row) return { ok: false, status: 404, error: 'Không tìm thấy nhân vật.' };
    if (String(row.user_id) !== 'system_seed' && String(row.user_id) !== userId) {
      return { ok: false, status: 403, error: 'Nhân vật không thuộc tài khoản của bạn.' };
    }
    if (Number(row.is_dead) === 1) {
      return { ok: false, status: 400, error: 'Nhân vật đã tử vong.' };
    }
    return {
      ok: true,
      id: String(row.id),
      name: String(row.name),
      level: Number(row.level),
      gold: Number(row.gold),
      state: JSON.parse(String(row.state_json)) as CharacterState,
    };
  }

  router.get('/', (_req, res) => {
    cleanupStale();
    const list = Array.from(rooms.values())
      .map((r) => r.summary)
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json({ rooms: list });
  });

  router.post('/create', (req, res) => {
    cleanupStale();
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, expeditionId, classId } = req.body as {
      charId?: string;
      expeditionId?: string;
      classId?: CombatClassId | null;
    };
    if (!charId || !expeditionId) {
      res.status(400).json({ error: 'Thiếu thông tin tạo phòng.' });
      return;
    }
    const expDef = EXPEDITION_MAP[expeditionId];
    if (!expDef) {
      res.status(404).json({ error: 'Không tìm thấy chuyến thám hiểm.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    if (owned.level < expDef.minLevel) {
      res.status(400).json({ error: `Chuyến đi yêu cầu tối thiểu Lv.${expDef.minLevel} (hiện Lv.${owned.level}).` });
      return;
    }

    const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const leader = buildMemberFromChar(owned.id, owned.name, owned.level, owned.state, classId);
    const room: ExpeditionRoom = {
      expDef,
      updatedAt: Date.now(),
      summary: {
        id,
        expeditionId: expDef.id,
        expeditionName: expDef.name,
        zoneId: expDef.zoneId,
        minLevel: expDef.minLevel,
        rank: expDef.rank,
        leaderCharId: owned.id,
        status: 'recruiting',
        stage: 1,
        totalStages: 3,
        stageName: expDef.stages[0].name,
        enemyName: expDef.stages[0].enemyName,
        enemyHp: expDef.baseEnemyHp,
        enemyMaxHp: expDef.baseEnemyHp,
        enemyAtk: expDef.baseEnemyAtk,
        enemyIsBoss: false,
        armorBreakTurns: 0,
        partyShieldTurns: 0,
        bossWeakenedTurns: 0,
        lootBonusRunPct: 0,
        members: [leader],
        synergy: {
          activeSynergies: [],
          atkBonusPct: 0,
          defReductionPct: 0,
          expBonusPct: 0,
          goldBonusPct: 0,
          lootBonusPct: 0,
          healBonusPct: 0,
          hazardMitigationPct: 0,
        },
        log: [`${owned.name} mở phòng ${expDef.name}.`],
        claimedBy: [],
        createdAt: Date.now(),
      },
    };
    recomputeSynergy(room);
    rooms.set(id, room);
    res.status(201).json({ room: room.summary });
  });

  router.post('/:id/join', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Phòng không tồn tại hoặc đã đóng.' });
      return;
    }
    const { charId, classId } = req.body as { charId?: string; classId?: CombatClassId | null };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    if (room.summary.members.some((m) => m.charId === owned.id)) {
      res.json({ room: room.summary });
      return;
    }
    if (room.summary.status !== 'recruiting') {
      res.status(400).json({ error: 'Chuyến thám hiểm đã bắt đầu hoặc kết thúc.' });
      return;
    }
    if (room.summary.members.length >= 4) {
      res.status(400).json({ error: 'Phòng đã đủ 4 thành viên.' });
      return;
    }
    if (owned.level < room.expDef.minLevel) {
      res.status(400).json({ error: `Yêu cầu tối thiểu Lv.${room.expDef.minLevel}.` });
      return;
    }
    const member = buildMemberFromChar(owned.id, owned.name, owned.level, owned.state, classId);
    room.summary.members.push(member);
    recomputeSynergy(room);
    pushLog(room, `${owned.name} đã gia nhập tổ đội.`);
    broadcastRoom(room);
    res.json({ room: room.summary });
  });

  router.post('/:id/invite', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng.' });
      return;
    }
    const { charId, targetCharId } = req.body as { charId?: string; targetCharId?: string };
    if (!charId || !targetCharId) {
      res.status(400).json({ error: 'Thiếu thông tin lời mời.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    hub.notifyExpeditionInvite(targetCharId, {
      roomId: room.summary.id,
      expeditionName: room.expDef.name,
      fromCharId: owned.id,
      fromName: owned.name,
      zoneName: ZONES[room.expDef.zoneId]?.name ?? room.expDef.zoneId,
    });
    res.json({ ok: true });
  });

  router.post('/:id/add-ally', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng.' });
      return;
    }
    const { charId, presetId } = req.body as { charId?: string; presetId?: string };
    if (!charId || !presetId) {
      res.status(400).json({ error: 'Thiếu thông tin đồng hành AI.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    if (room.summary.leaderCharId !== owned.id) {
      res.status(403).json({ error: 'Chỉ đội trưởng mới thêm đồng hành AI.' });
      return;
    }
    if (room.summary.status !== 'recruiting') {
      res.status(400).json({ error: 'Không thể thêm đồng hành sau khi đã xuất phát.' });
      return;
    }
    if (room.summary.members.length >= 4) {
      res.status(400).json({ error: 'Tổ đội đã đủ 4 thành viên.' });
      return;
    }
    const preset = AI_COMPANION_PRESETS.find((p) => p.presetId === presetId);
    if (!preset) {
      res.status(404).json({ error: 'Không tìm thấy đồng hành AI.' });
      return;
    }
    const aiId = `ai_${preset.presetId}_${room.summary.members.length}`;
    if (room.summary.members.some((m) => m.isAi && m.classId === preset.classId)) {
      res.status(400).json({ error: 'Đã có đồng hành AI cùng Class này.' });
      return;
    }
    const leaderMember = room.summary.members.find((m) => m.charId === owned.id) ?? room.summary.members[0];
    const isTank = preset.classId === 'iron_guardian';
    const maxHp = Math.max(180, Math.round(leaderMember.maxHp * (isTank ? 1.15 : 0.85)));
    room.summary.members.push({
      charId: aiId,
      name: preset.name,
      level: leaderMember.level,
      classId: preset.classId,
      professions: [...preset.professions],
      hp: maxHp,
      maxHp,
      atk: Math.max(18, Math.round(leaderMember.atk * (preset.classId === 'sword_vanguard' ? 0.9 : 0.72))),
      def: Math.max(6, Math.round(leaderMember.def * (isTank ? 1.2 : 0.85))),
      contribution: 0,
      isAi: true,
      roleSkillCd: 0,
      supplyCd: 0,
    });
    recomputeSynergy(room);
    pushLog(room, `${preset.name} (${COMBAT_CLASS_MAP[preset.classId].name}) đã nhập đội.`);
    broadcastRoom(room);
    res.json({ room: room.summary });
  });

  router.post('/:id/start', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    if (room.summary.leaderCharId !== owned.id) {
      res.status(403).json({ error: 'Chỉ đội trưởng mới phát lệnh xuất phát.' });
      return;
    }
    if (room.summary.status !== 'recruiting') {
      res.status(400).json({ error: 'Phòng không ở trạng thái chờ.' });
      return;
    }
    room.summary.status = 'in_progress';
    initStage(room, 1);
    pushLog(room, `Xuất phát! ${room.summary.stageName} — gặp ${room.summary.enemyName}.`);
    broadcastRoom(room);
    res.json({ room: room.summary });
  });

  router.post('/:id/action', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng.' });
      return;
    }
    if (room.summary.status !== 'in_progress') {
      res.status(400).json({ error: 'Trận thám hiểm chưa chạy hoặc đã kết thúc.' });
      return;
    }
    const { charId, action } = req.body as { charId?: string; action?: 'attack' | 'role_skill' | 'supply_share' };
    if (!charId || !action) {
      res.status(400).json({ error: 'Thiếu hành động.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const actor = room.summary.members.find((m) => m.charId === owned.id);
    if (!actor) {
      res.status(403).json({ error: 'Bạn không thuộc tổ đội này.' });
      return;
    }
    if (actor.hp <= 0) {
      res.status(400).json({ error: 'Bạn đã gục ngã — chờ đồng đội hồi phục.' });
      return;
    }

    const syn = room.summary.synergy;
    const atkMult = 1 + syn.atkBonusPct / 100;
    const armorBreakMult = room.summary.armorBreakTurns > 0 ? 1.2 : 1.0;
    const healMult = 1 + syn.healBonusPct / 100;

    if (action === 'attack') {
      const dmg = Math.max(12, Math.round(actor.atk * atkMult * armorBreakMult * (0.9 + Math.random() * 0.25)));
      room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
      actor.contribution += dmg;
      pushLog(room, `${actor.name} tấn công gây ${dmg} ST.`);
    } else if (action === 'role_skill') {
      if (actor.roleSkillCd > 0) {
        res.status(400).json({ error: `Chiêu Class đang hồi (${actor.roleSkillCd} lượt).` });
        return;
      }
      const cls = actor.classId ? COMBAT_CLASS_MAP[actor.classId] : null;
      actor.roleSkillCd = cls?.roleSkillCdTurns ?? 2;
      if (!cls || cls.id === 'sword_vanguard') {
        const dmg = Math.max(18, Math.round(actor.atk * 1.65 * atkMult * armorBreakMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
        room.summary.armorBreakTurns = 2;
        actor.contribution += dmg;
        pushLog(room, `${actor.name} dùng [Phá Giáp Trảm]: -${dmg} ST & phá giáp 2 lượt.`);
      } else if (cls.id === 'iron_guardian') {
        const dmg = Math.max(10, Math.round(actor.atk * 0.9 * atkMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
        room.summary.partyShieldTurns = 2;
        actor.contribution += dmg + 40;
        pushLog(room, `${actor.name} mở [Khiên Thành Hộ Đội]: -45% ST đội (2 lượt) & -${dmg} ST.`);
      } else if (cls.id === 'element_mage') {
        const dmg = Math.max(20, Math.round(actor.atk * 1.75 * atkMult * armorBreakMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
        actor.contribution += dmg;
        pushLog(room, `${actor.name} tung [Nguyên Tố Bùng Nổ]: -${dmg} ST phép chuẩn.`);
      } else if (cls.id === 'shadow_scout') {
        const dmg = Math.max(22, Math.round(actor.atk * 1.8 * atkMult * armorBreakMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
        room.summary.lootBonusRunPct = Math.min(60, room.summary.lootBonusRunPct + 15);
        actor.contribution += dmg;
        pushLog(room, `${actor.name} [Ám Sát Điểm Yếu]: -${dmg} ST & +15% thưởng vật phẩm.`);
      } else if (cls.id === 'spirit_healer') {
        let totalHeal = 0;
        for (const m of room.summary.members) {
          const heal = Math.round(m.maxHp * 0.35 * healMult);
          m.hp = Math.min(m.maxHp, m.hp + heal);
          totalHeal += heal;
        }
        actor.contribution += Math.round(totalHeal * 0.5);
        pushLog(room, `${actor.name} [Linh Dược Hồi Xuân]: hồi toàn đội (+${totalHeal} tổng HP).`);
      } else if (cls.id === 'beast_summoner') {
        const dmg = Math.max(16, Math.round(actor.atk * 1.45 * atkMult * armorBreakMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - dmg);
        room.summary.bossWeakenedTurns = 2;
        actor.contribution += dmg;
        pushLog(room, `${actor.name} [Vạn Thú Tề Công]: -${dmg} ST & làm yếu 25% công địch.`);
      }
    } else if (action === 'supply_share') {
      if (actor.supplyCd > 0) {
        res.status(400).json({ error: `Tiếp tế nghề đang hồi (${actor.supplyCd} lượt).` });
        return;
      }
      actor.supplyCd = 3;
      const healPct = actor.professions.includes('alchemist') || actor.professions.includes('botanist') ? 0.25 : 0.16;
      let totalHeal = 0;
      for (const m of room.summary.members) {
        const h = Math.round(m.maxHp * healPct * healMult);
        m.hp = Math.min(m.maxHp, m.hp + h);
        totalHeal += h;
      }
      if (actor.professions.includes('merchant') || actor.professions.includes('angler')) {
        room.summary.lootBonusRunPct = Math.min(60, room.summary.lootBonusRunPct + 10);
      }
      actor.contribution += Math.round(totalHeal * 0.4) + 15;
      pushLog(room, `${actor.name} chia sẻ vật tư nghề: hồi +${totalHeal} tổng HP cho đội.`);
    }

    // AI companions perform quick support/attack right after player turn
    for (const ally of room.summary.members) {
      if (!ally.isAi || ally.hp <= 0 || room.summary.enemyHp <= 0) continue;
      if (ally.classId === 'spirit_healer' && room.summary.members.some((m) => m.hp < m.maxHp * 0.68)) {
        const h = Math.round(actor.maxHp * 0.22 * healMult);
        for (const m of room.summary.members) {
          m.hp = Math.min(m.maxHp, m.hp + h);
        }
        ally.contribution += h;
        pushLog(room, `${ally.name} hỗ trợ hồi +${h} HP toàn đội.`);
      } else {
        const aiDmg = Math.max(8, Math.round(ally.atk * 0.85 * atkMult * armorBreakMult));
        room.summary.enemyHp = Math.max(0, room.summary.enemyHp - aiDmg);
        ally.contribution += aiDmg;
        if (ally.classId === 'iron_guardian' && room.summary.partyShieldTurns <= 0 && room.summary.enemyIsBoss) {
          room.summary.partyShieldTurns = 1;
        }
      }
    }

    // Tick cooldowns for actor
    actor.roleSkillCd = Math.max(0, actor.roleSkillCd - 1);
    actor.supplyCd = Math.max(0, actor.supplyCd - 1);

    // Check stage clear
    if (room.summary.enemyHp <= 0) {
      if (room.summary.stage < 3) {
        const nextStage = (room.summary.stage + 1) as 2 | 3;
        const restPct = room.summary.members.some((m) => m.classId === 'spirit_healer' || m.professions.includes('botanist')) ? 0.35 : 0.22;
        for (const m of room.summary.members) {
          m.hp = Math.min(m.maxHp, Math.max(1, m.hp + Math.round(m.maxHp * restPct)));
        }
        initStage(room, nextStage);
        pushLog(room, `Qua ải! Hồi +${Math.round(restPct * 100)}% HP. Tiếp theo: ${room.summary.stageName}.`);
      } else {
        room.summary.status = 'completed';
        pushLog(room, `Hoàn tất ${room.expDef.name}! Toàn đội có thể nhận chiến lợi phẩm.`);
      }
    } else {
      // Enemy counter-attack against living members
      const shieldMult = room.summary.partyShieldTurns > 0 ? 0.55 : 1.0;
      const weakMult = room.summary.bossWeakenedTurns > 0 ? 0.75 : 1.0;
      const synDefMult = Math.max(0.5, 1 - syn.defReductionPct / 100);
      const rawEnemy = room.summary.enemyAtk * shieldMult * weakMult * synDefMult;
      const living = room.summary.members.filter((m) => m.hp > 0);
      // Prefer attacking Tank if present
      const target = living.find((m) => m.classId === 'iron_guardian') ?? living[Math.floor(Math.random() * living.length)];
      if (target) {
        const dmgTaken = Math.max(2, Math.round(rawEnemy - target.def * 0.35));
        target.hp = Math.max(0, target.hp - dmgTaken);
        pushLog(room, `${room.summary.enemyName} đánh ${target.name} -${dmgTaken} HP.`);
      }
      if (room.summary.armorBreakTurns > 0) room.summary.armorBreakTurns -= 1;
      if (room.summary.partyShieldTurns > 0) room.summary.partyShieldTurns -= 1;
      if (room.summary.bossWeakenedTurns > 0) room.summary.bossWeakenedTurns -= 1;

      if (room.summary.members.every((m) => m.hp <= 0)) {
        room.summary.status = 'failed';
        pushLog(room, 'Toàn đội đã kiệt sức. Hãy hồi phục và thử lại.');
      }
    }

    broadcastRoom(room);
    res.json({ room: room.summary });
  });

  router.post('/:id/claim', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng.' });
      return;
    }
    if (room.summary.status !== 'completed') {
      res.status(400).json({ error: 'Chuyến thám hiểm chưa hoàn tất.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadOwnedChar(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const member = room.summary.members.find((m) => m.charId === owned.id && !m.isAi);
    if (!member) {
      res.status(403).json({ error: 'Bạn không thuộc chuyến đi này.' });
      return;
    }
    if (room.summary.claimedBy.includes(owned.id)) {
      res.status(400).json({ error: 'Bạn đã nhận chiến lợi phẩm chuyến này rồi.' });
      return;
    }
    const syn = room.summary.synergy;
    const gold = Math.round(room.expDef.rewardGold * (1 + syn.goldBonusPct / 100));
    const exp = scaleActivityExp(room.expDef.rewardExp * (1 + syn.expBonusPct / 100), owned.level);
    const bonusMult = 1 + (syn.lootBonusPct + room.summary.lootBonusRunPct) / 100;
    const bonusItems = room.expDef.bonusDrops.map((d) => ({
      templateId: d.templateId,
      count: Math.max(d.count, Math.round(d.count * Math.min(2, bonusMult))),
      name: d.name,
    }));

    room.summary.claimedBy.push(owned.id);
    db.prepare('UPDATE characters SET gold = gold + ? WHERE id = ?').run(gold, owned.id);
    broadcastRoom(room);

    res.json({
      reward: {
        gold,
        exp,
        chestRank: room.expDef.chestRank,
        bonusItems,
        expeditionName: room.expDef.name,
        synergyBonusText: `+${syn.expBonusPct}% EXP · +${syn.goldBonusPct}% LT · +${syn.lootBonusPct + room.summary.lootBonusRunPct}% Rơi đồ`,
      },
      room: room.summary,
    });
  });

  router.post('/:id/leave', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const room = rooms.get(req.params.id);
    if (!room) {
      res.json({ ok: true });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    room.summary.members = room.summary.members.filter((m) => m.charId !== charId);
    const remainingHumans = room.summary.members.filter((m) => !m.isAi);
    if (remainingHumans.length === 0) {
      rooms.delete(room.summary.id);
      res.json({ ok: true, disbanded: true });
      return;
    }
    if (room.summary.leaderCharId === charId) {
      room.summary.leaderCharId = remainingHumans[0].charId;
    }
    recomputeSynergy(room);
    broadcastRoom(room);
    res.json({ ok: true, disbanded: false, room: room.summary });
  });

  return router;
}
