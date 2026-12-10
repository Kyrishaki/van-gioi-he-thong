import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type {
  CharacterAvatar,
  CharacterGender,
  CharacterOriginId,
  CharacterState,
  CharacterStats,
  CharacterSummary,
  CoinStatRoll,
  RaceId,
  RankTier,
  SystemId,
} from '../../../shared/types';
import { TITLE_MAP } from '../../../shared/titles';
import { SYSTEM_MAP } from '../../../shared/systems';
import { RACES } from '../../../shared/races';
import { computeDerivedStats, STAT_KEYS } from '../../../shared/stats';
import { buildNewCharacterState, hydrateCharacterState, normalizeName } from '../db';
import { getAuthUser, getMaxCharactersForRole } from './auth';

function validateName(rawName: unknown): { valid: boolean; cleaned: string; reason?: string } {
  if (typeof rawName !== 'string') {
    return { valid: false, cleaned: '', reason: 'Tên nhân vật không hợp lệ.' };
  }
  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 24) {
    return { valid: false, cleaned, reason: 'Tên nhân vật phải từ 2 đến 24 ký tự.' };
  }
  if (/[\r\n\t<>]/.test(cleaned)) {
    return { valid: false, cleaned, reason: 'Tên không được chứa ký tự đặc biệt < > hoặc xuống dòng.' };
  }
  return { valid: true, cleaned };
}

export function createCharactersRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để xem danh sách nhân vật.' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT id, name, system_id, level, gold, power_score, pvp_rating, pvp_wins, pvp_losses, is_dead, state_json, updated_at
         FROM characters
         WHERE user_id = ?
         ORDER BY updated_at DESC
         LIMIT 20`
      )
      .all(user.id);

    const list: CharacterSummary[] = rows.map((r) => {
      let originName: string | undefined;
      let title: string | undefined;
      let raceId: RaceId | undefined;
      let gender: CharacterGender | undefined;
      let age: number | undefined;
      let backgroundTitle: string | undefined;
      let activeTitleName: string | undefined;
      let isDead = Number(r.is_dead ?? 0) === 1;
      let deathCause: string | undefined;
      let adventurerRank: RankTier | undefined;
      try {
        const parsed = JSON.parse(String(r.state_json)) as Partial<CharacterState>;
        originName = parsed.story?.originName;
        title = parsed.story?.title;
        raceId = parsed.raceId;
        gender = parsed.bio?.gender;
        age = parsed.bio?.age;
        backgroundTitle = parsed.bio?.backgroundTitle;
        activeTitleName = parsed.activeTitleId ? TITLE_MAP[parsed.activeTitleId]?.name : undefined;
        isDead = isDead || Boolean(parsed.isDead);
        deathCause = parsed.deathCause;
        adventurerRank = parsed.adventurer?.rank;
      } catch {
        // ignore
      }
      return {
        id: String(r.id),
        name: String(r.name),
        gender,
        age,
        backgroundTitle,
        activeTitleName,
        raceId,
        systemId: String(r.system_id) as SystemId,
        originName,
        title,
        level: Number(r.level),
        gold: Number(r.gold),
        powerScore: Number(r.power_score),
        pvpRating: Number(r.pvp_rating),
        pvpWins: Number(r.pvp_wins),
        pvpLosses: Number(r.pvp_losses),
        isDead,
        deathCause,
        adventurerRank,
        updatedAt: Number(r.updated_at),
      };
    });
    res.json(list);
  });

  router.get('/check-name', (req, res) => {
    const check = validateName(req.query.name);
    if (!check.valid) {
      res.json({ available: false, reason: check.reason });
      return;
    }
    const norm = normalizeName(check.cleaned);
    const existing = db
      .prepare('SELECT id, name FROM characters WHERE name_normalized = ?')
      .get(norm);
    if (existing) {
      res.json({
        available: false,
        reason: `Đạo hiệu "${String(existing.name)}" đã có người sử dụng trong Vạn Giới!`,
      });
      return;
    }
    res.json({ available: true, cleaned: check.cleaned });
  });

  router.post('/', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để tạo nhân vật.' });
      return;
    }

    const maxChars = getMaxCharactersForRole(user.role);
    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM characters WHERE user_id = ?')
      .get(user.id) as { cnt: number };
    if (Number(countRow?.cnt ?? 0) >= maxChars) {
      res.status(400).json({
        error: `Mỗi tài khoản chỉ được tạo tối đa ${maxChars} nhân vật! Hãy xóa nhân vật cũ trước khi tạo mới.`,
      });
      return;
    }

    const body = req.body as {
      name?: string;
      avatar?: CharacterAvatar;
      coinRolls?: CoinStatRoll[];
      manualBaseStats?: Partial<CharacterStats>;
      talents?: string[];
      systemId?: SystemId;
      originId?: CharacterOriginId;
      raceId?: RaceId;
      gender?: CharacterGender;
      age?: number;
      backgroundId?: string;
    };

    const check = validateName(body?.name);
    if (!check.valid) {
      res.status(400).json({ error: check.reason });
      return;
    }

    const norm = normalizeName(check.cleaned);
    const existing = db.prepare('SELECT id FROM characters WHERE name_normalized = ?').get(norm);
    if (existing) {
      res.status(409).json({ error: `Tên "${check.cleaned}" đã tồn tại! Không được trùng tên nhau.` });
      return;
    }

    const isAdminManual = user.role === 'admin' && Boolean(body.manualBaseStats);
    let coinRolls = body.coinRolls;
    if (!Array.isArray(coinRolls) || coinRolls.length !== 8) {
      if (!isAdminManual) {
        res.status(400).json({ error: 'Thiếu dữ liệu tung đồng xu thuộc tính.' });
        return;
      }
      coinRolls = STAT_KEYS.map((stat) => ({
        stat,
        coins: Array(10).fill('yang'),
        total: Math.max(1, Math.min(9999, Math.round(Number(body.manualBaseStats?.[stat] ?? 20)))),
        supremeCount: 0,
        darkCount: 0,
      }));
    }

    if (!body.systemId || !SYSTEM_MAP[body.systemId]) {
      res.status(400).json({ error: 'Hệ thống không hợp lệ.' });
      return;
    }

    const raceId: RaceId = body.raceId && RACES[body.raceId] ? body.raceId : 'human';
    const id = `char_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const state = buildNewCharacterState({
      id,
      name: check.cleaned,
      avatar: body.avatar ?? {
        cloakColor: '#2563eb',
        trimColor: '#f5b942',
        auraColor: '#22d3ee',
      },
      coinRolls,
      manualBaseStats: isAdminManual ? body.manualBaseStats : undefined,
      talents: Array.isArray(body.talents) ? body.talents.slice(0, 5) : [],
      systemId: body.systemId,
      originId: body.originId,
      raceId,
      gender: body.gender,
      age: body.age,
      backgroundId: body.backgroundId,
    });

    try {
      db.prepare(
        `INSERT INTO characters (
          id, user_id, name, name_normalized, system_id, level, gold, power_score, pvp_rating, pvp_wins, pvp_losses, state_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        state.id,
        user.id,
        state.name,
        norm,
        state.systemId,
        state.level,
        state.gold,
        state.powerScore,
        state.pvpRating,
        state.pvpWins,
        state.pvpLosses,
        JSON.stringify(state),
        state.createdAt,
        state.updatedAt
      );
      res.status(201).json(state);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database error';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: `Tên "${check.cleaned}" đã tồn tại!` });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  router.get('/:id', (req, res) => {
    const user = getAuthUser(db, req);
    const row = db
      .prepare('SELECT id, user_id, gold, pvp_rating, pvp_wins, pvp_losses, state_json FROM characters WHERE id = ?')
      .get(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    if (user && String(row.user_id) !== 'system_seed' && String(row.user_id) !== user.id) {
      res.status(403).json({ error: 'Nhân vật này không thuộc tài khoản của bạn.' });
      return;
    }

    const state = hydrateCharacterState(JSON.parse(String(row.state_json)) as CharacterState);
    state.gold = Number(row.gold);
    state.pvpRating = Number(row.pvp_rating);
    state.pvpWins = Number(row.pvp_wins);
    state.pvpLosses = Number(row.pvp_losses);

    const mailRow = db
      .prepare('SELECT COUNT(*) as cnt FROM mailbox WHERE recipient_id = ? AND claimed = 0')
      .get(req.params.id);

    res.json({
      character: state,
      unclaimedMailCount: Number(mailRow?.cnt ?? 0),
    });
  });

  router.delete('/:id', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để xóa nhân vật.' });
      return;
    }
    const row = db
      .prepare('SELECT id, user_id FROM characters WHERE id = ?')
      .get(req.params.id) as { id: string; user_id: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    if (String(row.user_id) !== user.id) {
      res.status(403).json({ error: 'Bạn chỉ được phép xóa nhân vật thuộc tài khoản của mình!' });
      return;
    }

    db.prepare('DELETE FROM market_listings WHERE seller_id = ?').run(req.params.id);
    db.prepare('DELETE FROM mailbox WHERE recipient_id = ?').run(req.params.id);
    db.prepare('DELETE FROM characters WHERE id = ? AND user_id = ?').run(req.params.id, user.id);

    res.json({ ok: true, deletedId: req.params.id });
  });

  router.put('/:id/state', (req, res) => {
    const user = getAuthUser(db, req);
    const row = db
      .prepare('SELECT id, user_id, gold, pvp_rating, pvp_wins, pvp_losses FROM characters WHERE id = ?')
      .get(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    if (user && String(row.user_id) !== 'system_seed' && String(row.user_id) !== user.id) {
      res.status(403).json({ error: 'Không có quyền lưu nhân vật của tài khoản khác.' });
      return;
    }

    const incoming = req.body as CharacterState;
    if (!incoming || typeof incoming !== 'object' || incoming.id !== req.params.id) {
      res.status(400).json({ error: 'Dữ liệu nhân vật không khớp.' });
      return;
    }

    const safeGold = Number.isFinite(incoming.gold) ? Math.max(0, Math.floor(incoming.gold)) : Number(row.gold);
    const safeLevel = Number.isFinite(incoming.level) ? Math.max(1, Math.floor(incoming.level)) : 1;
    const derived = computeDerivedStats(incoming);
    const now = Date.now();

    incoming.gold = safeGold;
    incoming.level = safeLevel;
    incoming.powerScore = derived.powerScore;
    incoming.pvpRating = Number(row.pvp_rating);
    incoming.pvpWins = Number(row.pvp_wins);
    incoming.pvpLosses = Number(row.pvp_losses);
    incoming.updatedAt = now;

    const isDeadInt = incoming.isDead ? 1 : 0;
    db.prepare(
      `UPDATE characters
       SET level = ?, gold = ?, power_score = ?, is_dead = ?, state_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(safeLevel, safeGold, derived.powerScore, isDeadInt, JSON.stringify(incoming), now, req.params.id);

    res.json({ ok: true, powerScore: derived.powerScore, gold: safeGold, isDead: Boolean(incoming.isDead), updatedAt: now });
  });

  router.post('/:id/admin-revive', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Chỉ Admin mới có quyền hồi sinh nhân vật đã tử vong!' });
      return;
    }
    const row = db
      .prepare('SELECT id, gold, pvp_rating, pvp_wins, pvp_losses, state_json FROM characters WHERE id = ?')
      .get(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    const state = hydrateCharacterState(JSON.parse(String(row.state_json)) as CharacterState);
    state.isDead = false;
    delete state.diedAt;
    delete state.deathCause;
    const derived = computeDerivedStats(state);
    state.hp = derived.maxHp;
    state.mp = derived.maxMp;
    state.stamina = derived.maxStamina;
    state.updatedAt = Date.now();

    db.prepare('UPDATE characters SET is_dead = 0, state_json = ?, updated_at = ? WHERE id = ?').run(
      JSON.stringify(state),
      state.updatedAt,
      req.params.id
    );
    res.json({ ok: true, character: state });
  });

  return router;
}
