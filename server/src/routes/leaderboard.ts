import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { CharacterState, PvpOpponentPreview, SystemId } from '../../../shared/types';
import { computeDerivedStats, rollAllStatsWithCoins } from '../../../shared/stats';
import { rollRandomSystem } from '../../../shared/systems';
import { rollRandomTalents } from '../../../shared/talents';
import { SKILLS } from '../../../shared/skills';
import { generateRandomEquipment } from '../../../shared/items';
import { createCapturedPet, MONSTERS } from '../../../shared/monsters';
import { buildNewCharacterState, hydrateCharacterState } from '../db';

const GENIUS_NAMES = [
  'Kiếm Ma Độc Cô',
  'Lôi Đế Cơ Vô Song',
  'Mộng Yểm Thánh Nữ',
  'Cơ Giới Cuồng Nhân',
  'Thần Nông Dược Vương',
  'Ám Dạ Quỷ Đế',
  'Băng Phách Tiên Tử',
  'Vô Cực Tán Tu',
];

function createGeniusBot(playerLevel: number): PvpOpponentPreview {
  const level = Math.max(1, playerLevel + Math.floor(Math.random() * 3) - 1);
  const rolled = rollAllStatsWithCoins();
  const sys = rollRandomSystem();
  const talents = rollRandomTalents(3).map((t) => t.id);
  const pickedSkills = [...SKILLS].sort(() => Math.random() - 0.5).slice(0, 4).map((s) => s.id);
  const id = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const name = `${GENIUS_NAMES[Math.floor(Math.random() * GENIUS_NAMES.length)]} #${Math.floor(10 + Math.random() * 89)}`;

  const state = buildNewCharacterState({
    id,
    name,
    avatar: {
      cloakColor: sys.color,
      trimColor: '#f5b942',
      auraColor: sys.color,
    },
    coinRolls: rolled.rolls,
    talents,
    systemId: sys.id,
  });

  state.level = level;
  state.unlockedSkills = pickedSkills;
  state.equippedSkills = [pickedSkills[0], pickedSkills[1], pickedSkills[2], pickedSkills[3]];
  state.equipment.weapon = generateRandomEquipment({ level, slot: 'weapon', rarity: level >= 6 ? 'epic' : 'rare', luk: 18 });
  state.equipment.armor = generateRandomEquipment({ level, slot: 'armor', rarity: 'rare', luk: 18 });

  if (Math.random() < 0.7) {
    const pet = createCapturedPet(MONSTERS[Math.floor(Math.random() * 8)], 0);
    pet.active = true;
    pet.level = level;
    state.pets = [pet];
  }

  const derived = computeDerivedStats(state);
  state.hp = derived.maxHp;
  state.mp = derived.maxMp;
  state.powerScore = derived.powerScore;

  return {
    id,
    name,
    isShadow: false,
    isBot: true,
    level,
    systemId: sys.id,
    powerScore: derived.powerScore,
    pvpRating: 980 + level * 28,
    talents,
    state,
  };
}

export function createLeaderboardRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/leaderboard', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, name, system_id, level, power_score, pvp_rating, pvp_wins, pvp_losses
         FROM characters
         ORDER BY pvp_rating DESC, power_score DESC
         LIMIT 30`
      )
      .all();

    res.json(
      rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        systemId: String(r.system_id) as SystemId,
        level: Number(r.level),
        powerScore: Number(r.power_score),
        pvpRating: Number(r.pvp_rating),
        pvpWins: Number(r.pvp_wins),
        pvpLosses: Number(r.pvp_losses),
      }))
    );
  });

  router.get('/pvp/opponents', (req, res) => {
    const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : '';
    const level = Math.max(1, Number(req.query.level) || 1);

    const rows = db
      .prepare(
        `SELECT id, name, system_id, level, power_score, pvp_rating, state_json
         FROM characters
         WHERE id != ?
         ORDER BY RANDOM()
         LIMIT 6`
      )
      .all(excludeId);

    const shadows: PvpOpponentPreview[] = rows.map((r) => {
      const state = hydrateCharacterState(JSON.parse(String(r.state_json)) as CharacterState);
      return {
        id: String(r.id),
        name: String(r.name),
        isShadow: true,
        isBot: false,
        level: Number(r.level),
        systemId: String(r.system_id) as SystemId,
        powerScore: Number(r.power_score),
        pvpRating: Number(r.pvp_rating),
        talents: state.talents ?? [],
        state,
      };
    });

    const bots = [createGeniusBot(level), createGeniusBot(level), createGeniusBot(level + 1)];
    res.json({ shadows, bots });
  });

  router.post('/pvp/report-shadow', (req, res) => {
    const { charId, won, opponentRating } = req.body as {
      charId?: string;
      won?: boolean;
      opponentRating?: number;
    };

    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }

    const row = db
      .prepare('SELECT id, gold, pvp_rating, pvp_wins, pvp_losses, state_json FROM characters WHERE id = ?')
      .get(charId);

    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }

    const oldRating = Number(row.pvp_rating);
    const oppR = Number(opponentRating) || 1000;
    const expected = 1 / (1 + Math.pow(10, (oppR - oldRating) / 400));
    const delta = Math.round(28 * ((won ? 1 : 0) - expected));
    const newRating = Math.max(500, oldRating + delta);
    const goldReward = won ? 110 : 25;
    const newGold = Number(row.gold) + goldReward;

    const state = JSON.parse(String(row.state_json)) as CharacterState;
    state.gold = newGold;
    state.pvpRating = newRating;
    state.pvpWins = Number(row.pvp_wins) + (won ? 1 : 0);
    state.pvpLosses = Number(row.pvp_losses) + (won ? 0 : 1);

    db.prepare(
      `UPDATE characters
       SET gold = ?, pvp_rating = ?, pvp_wins = ?, pvp_losses = ?, state_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(newGold, newRating, state.pvpWins, state.pvpLosses, JSON.stringify(state), Date.now(), charId);

    res.json({
      pvpRating: newRating,
      ratingDelta: delta,
      goldReward,
      gold: newGold,
      pvpWins: state.pvpWins,
      pvpLosses: state.pvpLosses,
    });
  });

  router.get('/leaderboard/full', (_req, res) => {
    const charRows = db
      .prepare(
        `SELECT id, name, system_id, level, power_score, pvp_rating, pvp_wins, pvp_losses, is_dead, state_json
         FROM characters
         WHERE is_dead = 0
         ORDER BY power_score DESC
         LIMIT 50`
      )
      .all();

    const power = charRows.slice(0, 20).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      systemId: String(r.system_id) as SystemId,
      level: Number(r.level),
      powerScore: Number(r.power_score),
      pvpRating: Number(r.pvp_rating),
    }));

    const adventurers = charRows
      .map((r) => {
        let points = 0;
        let rank = 'F';
        let completed = 0;
        try {
          const parsed = JSON.parse(String(r.state_json)) as Partial<CharacterState>;
          points = parsed.adventurer?.points ?? 0;
          rank = parsed.adventurer?.rank ?? 'F';
          completed = parsed.adventurer?.completedCount ?? 0;
        } catch {
          // ignore
        }
        return {
          id: String(r.id),
          name: String(r.name),
          level: Number(r.level),
          points,
          rank,
          completed,
        };
      })
      .sort((a, b) => b.points - a.points)
      .slice(0, 20);

    const guilds = db
      .prepare('SELECT id, name, kind, leader_name, level, treasury_gold FROM guilds ORDER BY level DESC, treasury_gold DESC LIMIT 20')
      .all()
      .map((g) => ({
        id: String(g.id),
        name: String(g.name),
        kind: String(g.kind),
        leaderName: String(g.leader_name),
        level: Number(g.level),
        treasuryGold: Number(g.treasury_gold),
      }));

    const cities = db
      .prepare('SELECT id, name, zone, is_autonomous, owner_name, level, treasury_gold, tax_rate FROM player_cities ORDER BY treasury_gold DESC, level DESC LIMIT 20')
      .all()
      .map((c) => ({
        id: String(c.id),
        name: String(c.name),
        zone: String(c.zone),
        isAutonomous: Number(c.is_autonomous) === 1,
        ownerName: String(c.owner_name),
        level: Number(c.level),
        treasuryGold: Number(c.treasury_gold),
        taxRate: Number(c.tax_rate),
      }));

    const fallen = db
      .prepare('SELECT id, char_name, level, adv_rank, death_cause, zone, respects_count, created_at FROM tombstones ORDER BY level DESC, created_at DESC LIMIT 20')
      .all()
      .map((t) => ({
        id: String(t.id),
        charName: String(t.char_name),
        level: Number(t.level),
        advRank: String(t.adv_rank),
        deathCause: String(t.death_cause),
        zone: String(t.zone),
        respectsCount: Number(t.respects_count),
        createdAt: Number(t.created_at),
      }));

    res.json({ power, adventurers, guilds, cities, fallen });
  });

  return router;
}
