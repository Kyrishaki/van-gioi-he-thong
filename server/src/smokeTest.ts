import assert from 'node:assert/strict';
import { festival, festivals, bonusGold, cacheAt, caches, household } from '../../shared/worldVariety';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { rollRandomSystem, SYSTEMS, SYSTEM_GENRE_META } from '../../shared/systems';
import { getTalentRank, TALENTS, rollRandomTalents } from '../../shared/talents';
import { getSkillLearnRequirement, SKILL_MAP, SKILLS } from '../../shared/skills';
import { generateZoneLayout } from '../../client/src/engine/ProceduralMap';
import { FAUNA_GENERATIONS, MONSTERS, MONSTER_FORMS } from '../../shared/monsters';
import {
  applyExpGain,
  computeDerivedStats,
  computeFatedComebackBonus,
  computeNextLevelExp,
  getExpToNextForLevel,
  getRealmName,
  INITIAL_EXP_TO_NEXT,
  MAX_LEVEL,
  rollAllStatsWithCoins,
  STAT_KEYS,
} from '../../shared/stats';
import { computeOfflineSleepReward, getSystemCheatConfig } from '../../shared/systemCheats';
import { createStaticItem, generateRandomEquipment, openTreasureChest, SEEDS, STATIC_ITEMS } from '../../shared/items';
import { canAccessModal, getCharacterCapabilities } from '../../shared/capabilities';
import { canAccessWorldService, evaluateNearbyServices, PROXIMITY_GATED_MODALS } from '../../shared/worldInteraction';
import {
  ECONOMY_CONFIG,
  formatSpiritStones,
  getAuctionListingFee,
  getAuctionSellerProceeds,
  getBlackMarketSellUnitPrice,
  getDungeonEntryFee,
  getFarmPlotUnlockFee,
  getNpcBuyPrice,
  getNpcSellPrice,
  splitSpiritStones,
} from '../../shared/economyConfig';
import {
  computeDistanceThreat,
  HUB_STATIONS,
  OPEN_WORLD_ZONE_IDS,
  pickRandomStarterPosition,
  ZONES,
} from '../../shared/zones';
import {
  evaluateFishingLocation,
  FISH_SPECIES,
  FISHING_LURES,
  FISHING_RODS,
  FISHING_SPOTS,
  getDailyAutoFishStatus,
  getFishingLocationForZone,
  getLocalDayKey,
  getSystemOfficialPrice,
  MAX_DAILY_AUTO_FISH,
  rollFishingCatch,
  validateFishingCast,
} from '../../shared/fishing';
import { BEGINNER_GUIDE_STEPS } from '../../shared/guideSteps';
import { consumeRegionalStock, getRegionalRemainingStock } from './economy';
import { applyFeedPet, drainPetHunger, getPetHungerStatus } from '../../shared/pets';
import { evaluatePlantingSuitability } from '../../shared/farming';
import { RANK_ORDER } from '../../shared/ranks';
import { DUNGEONS } from '../../shared/dungeons';
import { REALM_ORDER, REALMS, WORLD_MAP_ITEMS } from '../../shared/realms';
import {
  ALCHEMY_RECIPES,
  getEffectiveSkillCooldown,
  getEffectiveSkillMpCost,
  getEffectiveSystemActiveCooldown,
  rollAlchemyQuality,
  SKILL_CD_SURVIVAL_MULT,
  SKILL_MP_SURVIVAL_MULT,
  SYSTEM_ACTIVE_CD_MULT,
} from '../../shared/alchemy';
import { CHARACTER_ORIGINS, generatePersonalStoryline, ORIGIN_MAP, rollRandomOrigin } from '../../shared/story';
import { BACKGROUND_POOL, rollRandomBackground, rollRandomCharacterBio } from '../../shared/bio';
import { checkProfessionRequirement, PROFESSIONS } from '../../shared/professions';
import { TITLES } from '../../shared/titles';
import { getNextTutorialQuest, HIDDEN_QUESTS, isTutorialFinished, TUTORIAL_QUESTS } from '../../shared/progression';
import {
  ALL_FEATURE_UNLOCK_IDS,
  getMilestoneStatus,
  isDepthTierUnlocked,
  isFeatureUnlocked,
  PROGRESSION_MILESTONES,
  rollSerendipityFate,
} from '../../shared/milestones';
import { computeCarryWeight, computeSurvivalMoodles, MANUAL_ACTION_META } from '../../shared/survival';
import {
  computePlayerAttackPreview,
  getPlayerInjuryPenalties,
  getZoneEnvironmentHazard,
  resolveEnemyAndPetTurn,
  resolvePlayerCommand,
  rollEnemyLootDrops,
  rollWildEncounter,
  spawnCitadelBossEncounter,
  TOWN_STATIONS,
  WILD_DEPTH_TIERS,
} from '../../shared/numericCombat';
import { decideAutoPilotAction, DEFAULT_AUTO_PILOT_CONFIG, estimateAutoCombatWinChance } from '../../shared/autoPilot';
import { CITADELS_BY_ZONE, getCitadelForZone } from '../../shared/citadels';
import { COMBAT_CLASSES, computeCoopSynergy } from '../../shared/classes';
import { EXPEDITIONS } from '../../shared/expeditions';
import { resolveDuelRound, type DuelFighter } from '../../shared/duel';
import { hasExplicitPlaystyle } from '../../shared/playstyles';
import { getChoiceBlock, getChoiceChance, listWildEventItemIds, pickWildEvent, resolveWildChoice, WILD_EVENTS } from '../../shared/wildEvents';
import { checkZoneAccess, PASS_ITEMS, RACE_ORDER, RACES, rollRandomRace } from '../../shared/races';
import { getAllRngTierReports, getCoinFlipStats } from '../../shared/rngStats';
import { SKILL_TREE_BRANCH_ORDER, SKILL_TREE_NODES } from '../../shared/skillTree';
import { GUILD_QUESTS, QUEST_NPCS } from '../../shared/quests';
import { LIFE_ARTIFACT_IDS } from '../../shared/items';
import {
  advanceCalendarDay,
  ensureCalendarSurvival,
  formatCalendarDate,
  formatStardewClock,
  isNightTime,
  STARDEW_DAY_START_MIN,
  STARDEW_NIGHT_START_MIN,
  STARDEW_PASSOUT_MIN,
} from '../../shared/timeSystem';
import {
  computeWasdDashAngle,
  createShiftDetailState,
  HOTKEY_GROUPS,
  isShiftDetailsVisible,
  reduceShiftBlur,
  reduceShiftKeyDown,
  reduceShiftKeyUp,
} from '../../shared/controls';
import { buildNewCharacterState, hydrateCharacterState } from './db';
import { createGameServer } from './index';

async function runSmokeTest() {
  const tempDb = path.join(os.tmpdir(), `vangioi_smoke_${Date.now()}.db`);
  const srv = createGameServer({ dbPath: tempDb, port: 0 });
  const port = await srv.start();
  const base = `http://127.0.0.1:${port}`;

  try {
    console.log(`[SMOKE] Server started on ${base}`);

    // 1. Verify catalog counts (> 100 across every core pool), Ranks (F..SSS), Dungeons & Chests
    assert.ok(SYSTEMS.length >= 105, `Expected >= 105 Systems (got ${SYSTEMS.length})`);
    assert.ok(TALENTS.length >= 105, `Expected >= 105 Talents (got ${TALENTS.length})`);
    assert.ok(SKILLS.length >= 110, `Expected >= 110 Skills (got ${SKILLS.length})`);
    assert.equal(new Set(SKILLS.map((s) => s.id)).size, SKILLS.length, 'No duplicate Skill IDs');
    assert.equal(MONSTERS.length, 81 + 112 * FAUNA_GENERATIONS);
    assert.equal(new Set(MONSTERS.map(m => m.id)).size, MONSTERS.length);
    assert.equal(new Set(MONSTER_FORMS.values()).size, 8);
    assert.ok(MONSTERS.every(m => m.maxHp > 0 && m.speed > 0 && m.goldReward[1] >= m.goldReward[0]));
    assert.deepEqual([...RANK_ORDER], ['F', 'D', 'C', 'B', 'A', 'S', 'SSS'], 'Expected 7 ranks F..SSS');
    assert.equal(DUNGEONS.length, 7, 'Expected 7 ranked dungeons');
    assert.equal(Object.keys(SYSTEM_GENRE_META).length, 5, 'Expected 5 system genres');
    assert.equal(REALM_ORDER.length, 7, 'Expected 7 Realms');
    assert.ok(REALMS.ma_gioi && REALMS.thien_gioi && REALMS.nhan_gioi, 'Expected Ma Gioi & Thien Gioi realms');

    // Verify 15 Huge Open-World Maps (17200x13000+), Random Starter Zone Spawn & Distance Scaling
    assert.equal(OPEN_WORLD_ZONE_IDS.length, 15, 'Expected 15 open-world maps');
    assert.ok(OPEN_WORLD_ZONE_IDS.includes('demon_realm') && OPEN_WORLD_ZONE_IDS.includes('heaven_realm'), 'Expected Ma Gioi & Thien Gioi maps');
    for(let cycle=0;cycle<100;cycle++) {
      const first=cycle*festivals.length+1;
      const events=festivals.map((_,i)=>festival(first+i).kind);
      assert.equal(new Set(events).size,festivals.length);
      if(cycle) assert.notEqual(festival(first-1).kind,events[0]);
    }
    assert.equal(bonusGold('night',true,false),1);
    assert.equal(bonusGold('night',false,true),1.25);
    for(const [,a,b] of caches) assert.ok(STATIC_ITEMS[a] && STATIC_ITEMS[b]);
    const hubLayout = generateZoneLayout('hub');
    const rooms=hubLayout.homes!.map(p=>household('hub',p.x,p.y));
    assert.equal(new Set(rooms.map(h=>h.job)).size,8);
    assert.equal(new Set(rooms.map(h=>h.mirror)).size,2);
    assert.deepEqual(rooms[0],household('hub',hubLayout.homes![0].x,hubLayout.homes![0].y));
    assert.ok(hubLayout.homes!.length >= 500);
    assert.equal(hubLayout.pets?.length,4);
    assert.ok(HUB_STATIONS.every(st => st.x > 0 && st.x < hubLayout.width && st.y > 0 && st.y < hubLayout.height));
    for (const zid of OPEN_WORLD_ZONE_IDS) {
      const z = ZONES[zid];
      for (const seed of [1, 21, 414]) {
        const layout = generateZoneLayout(zid, 1, seed);
        const spots = layout.huntingSpots!;
        const treasures=layout.shrines.filter(sh=>sh.kind==='chest');
        assert.equal(treasures.length,24);
        for(const sh of treasures) assert.ok(sh.label.startsWith(cacheAt(seed,zid,sh.id).title));
        assert.ok(layout.resourceNodes!.every(n=>STATIC_ITEMS[n.templateId]));
        for(const city of layout.settlements!) {
          const stalls=city.stations.filter(s=>s.stall!==undefined);
          assert.equal(new Set(stalls.map(s=>s.stall)).size,city.tier==='outpost'?2:4);
        }
        assert.ok(spots.length > 100);
        assert.ok(layout.homes!.length > 100);
        assert.equal(layout.pets?.length,10);
        assert.ok(layout.pets!.every(p => layout.settlements!.some(c => Math.hypot(c.x-p.x,c.y-p.y)<c.radius-28)));
        assert.ok(spots.every(p => p.x > 0 && p.y > 0 && p.x < z.width && p.y < z.height));
        assert.equal(spots.filter(p => p.boss).length, 4);
        assert.equal(layout.settlements!.length, 5);
        for (const city of layout.settlements!) {
          for (const id of ['home', 'farm', 'craft', 'market', 'inn']) assert.ok(city.stations.some(st => st.id === id));
          assert.ok(city.stations.every(st => Math.hypot(st.x - city.x, st.y - city.y) < city.radius));
          assert.ok(spots.every(p => Math.hypot(p.x - city.x, p.y - city.y) >= city.radius + 1100));
        }
      }
      assert.ok(z.isOpenWorld, `${zid} must be marked isOpenWorld`);
      assert.ok(z.width >= 17200 && z.height >= 13000, `${zid} must be huge (${z.width}x${z.height})`);
    }
    // Verify Alchemy Profession, High MP & Longer Cooldown Survival Multipliers, Storyline & World Maps
    assert.ok(SKILL_MP_SURVIVAL_MULT > 1.5, 'Mana multiplier must make combat mana-intensive');
    assert.ok(getEffectiveSkillMpCost(20, 1) >= 35, 'Effective skill MP cost must scale with survival multiplier');
    assert.ok(SKILL_CD_SURVIVAL_MULT >= 2.0, 'Skill cooldown survival multiplier >= 2.0');
    assert.ok(SYSTEM_ACTIVE_CD_MULT >= 1.8, 'System active cooldown multiplier >= 1.8');
    assert.ok(getEffectiveSkillCooldown(2.2, 1, 0) >= 4.5, 'Base 2.2s skill cooldown scales to >= 4.5s');
    assert.ok(getEffectiveSystemActiveCooldown(10, 0) >= 18, 'Base 10s system active cooldown scales to >= 18s');
    assert.equal(ALCHEMY_RECIPES.length, 13, 'Expected 13 Alchemy & Pill recipes');
    // Verify Stardew Valley Day/Night & Calendar System
    const baseSurv = ensureCalendarSurvival();
    assert.equal(baseSurv.worldTimeMinutes, STARDEW_DAY_START_MIN, 'Day starts at 06:00 AM (360)');
    assert.equal(formatStardewClock(360).display24, '06:00 SA', 'Morning clock formatted properly');
    assert.equal(formatStardewClock(1450).display24, '00:10 ĐÊM', 'Post-midnight clock uses ĐÊM indicator');
    assert.equal(formatStardewClock(STARDEW_PASSOUT_MIN).display24, '02:00 ĐÊM', 'Pass-out clock hits 02:00 ĐÊM');
    assert.equal(isNightTime(1190), false, '19:50 is dusk, not night');
    assert.equal(isNightTime(STARDEW_NIGHT_START_MIN), true, '20:00 starts night period');
    const rollSeason = advanceCalendarDay({ dayOfSeason: 28, season: 'spring', year: 1, totalDaysElapsed: 28 });
    assert.equal(rollSeason.dayOfSeason, 1, 'Day 28 rolls over to Day 1');
    assert.equal(rollSeason.season, 'summer', 'Spring rolls to Summer');
    assert.equal(rollSeason.seasonChanged, true, 'Season rollover flag set');
    assert.equal(rollSeason.year, 1, 'Year remains 1 on Spring->Summer');
    const rollYear = advanceCalendarDay({ dayOfSeason: 28, season: 'winter', year: 1, totalDaysElapsed: 112 });
    assert.equal(rollYear.season, 'spring', 'Winter rolls back to Spring');
    assert.equal(rollYear.year, 2, 'Winter Day 28 advances Year 1 -> Year 2');
    assert.equal(rollYear.yearChanged, true, 'Year rollover flag set');
    assert.equal(formatCalendarDate(1, 'spring', 1), 'T2 · Ngày 1 Xuân · Năm 1', 'Calendar date formatting accurate');
    const alcQual = rollAlchemyQuality(4, 25, 25);
    assert.ok(alcQual.mult >= 0.85, 'Alchemy quality roll valid');
    assert.ok(CHARACTER_ORIGINS.length >= 105, `Expected >= 105 Character Origins (got ${CHARACTER_ORIGINS.length})`);
    const story = generatePersonalStoryline({ name: 'Lâm Phàm', originId: 'phe_sai', systemId: 'hundred_crit' });
    assert.equal(story.chapters.length, 5, 'Personal storyline must have 5 chapters');
    assert.ok(WORLD_MAP_ITEMS.length >= 17, 'Expected 15 region maps + all-realms + treasure map');
    const starterPositions = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const p = pickRandomStarterPosition(6400, 4800);
      assert.ok(p.x >= 1280 && p.x <= 5120 && p.y >= 960 && p.y <= 3840, 'Starter pos inside bounds');
      starterPositions.add(`${p.x},${p.y}`);
    }
    assert.ok(starterPositions.size > 1, 'Starter safe zone must spawn at randomized locations');

    const safeThreat = computeDistanceThreat(600, 5200, 1);
    assert.equal(safeThreat.isSafe, true, 'Inside expanded starter safe radius (1520) should be safe');
    const distances = [1680, 2200, 2900, 3800, 4900];
    const threats = distances.map((d) => computeDistanceThreat(d, 5200, 1));
    for (let i = 0; i < threats.length; i++) {
      assert.equal(threats[i].isSafe, false, `Distance ${distances[i]} should be outside safe zone`);
      if (i > 0) {
        assert.ok(threats[i].hpMult > threats[i - 1].hpMult, 'hpMult must increase strictly with distance');
        assert.ok(threats[i].atkMult > threats[i - 1].atkMult, 'atkMult must increase strictly with distance');
        assert.ok(threats[i].rewardMult > threats[i - 1].rewardMult, 'rewardMult must increase strictly with distance');
        assert.ok(threats[i].monsterLevel > threats[i - 1].monsterLevel, 'monsterLevel must increase with distance');
        assert.ok(
          RANK_ORDER.indexOf(threats[i].rank) >= RANK_ORDER.indexOf(threats[i - 1].rank),
          'Danger rank must progress monotonically with distance'
        );
      }
    }
    assert.equal(threats[0].rank, 'F', 'Near starter safe zone should be Rank F');
    assert.ok(threats[0].hpMult >= 1.7 && threats[0].atkMult >= 1.5, 'Starter wild monsters must be genuinely dangerous');
    assert.ok(RANK_ORDER.indexOf(threats[threats.length - 1].rank) >= 5, 'Far edge should reach S or SSS');
    assert.equal(INITIAL_EXP_TO_NEXT, 900, 'Stretched EXP curve starts at 900');
    assert.ok(computeNextLevelExp(INITIAL_EXP_TO_NEXT) > 1600, 'Hardcore EXP curve must be steep');
    assert.ok(getExpToNextForLevel(10) > 15000, 'Lv.10 EXP req must be stretched substantially');
    assert.equal(MAX_LEVEL, 9999, 'Max level cap must be 9999');
    const req9999 = getExpToNextForLevel(9999);
    assert.ok(Number.isFinite(req9999) && req9999 < Number.MAX_SAFE_INTEGER, 'Lv.9999 EXP req must be finite and safe');
    const capped = applyExpGain(9998, 0, getExpToNextForLevel(9998), 1e12);
    assert.equal(capped.level, 9999, 'applyExpGain must reach and cap cleanly at Lv.9999');
    assert.ok(getRealmName(9999) !== getRealmName(1), 'Lv.9999 realm must differ from Lv.1');
    assert.ok(getRealmName(1).includes('Sơ Kỳ'), 'Lv.1 realm shows sub-stage');
    assert.ok(getRealmName(16) !== getRealmName(1) && getRealmName(31) !== getRealmName(16), 'Base realms span 15 levels each');
    assert.equal(ZONES.chaos_abyss.minLevel, 150, 'Chaos Abyss requires Lv.150');
    assert.equal(DUNGEONS[DUNGEONS.length - 1].minLevel, 180, 'SSS Dungeon requires Lv.180');
    assert.equal(FISHING_SPOTS[FISHING_SPOTS.length - 1].minLevel, 120, 'Void Sea fishing requires Lv.120');

    // Verify WASD 8-way & diagonal Dash direction calculation
    const eps = 1e-6;
    assert.ok(Math.abs(computeWasdDashAngle({ up: true, down: false, left: false, right: false }, 0) - (-Math.PI / 2)) < eps);
    assert.ok(Math.abs(computeWasdDashAngle({ up: false, down: true, left: false, right: false }, 0) - (Math.PI / 2)) < eps);
    assert.ok(Math.abs(Math.abs(computeWasdDashAngle({ up: false, down: false, left: true, right: false }, 0)) - Math.PI) < eps);
    assert.ok(Math.abs(computeWasdDashAngle({ up: false, down: false, left: false, right: true }, 1.2) - 0) < eps);
    // 4 Diagonal Dash directions
    assert.ok(Math.abs(computeWasdDashAngle({ up: true, down: false, left: false, right: true }, 0) - (-Math.PI / 4)) < eps, 'W+D diagonal dash');
    assert.ok(Math.abs(computeWasdDashAngle({ up: true, down: false, left: true, right: false }, 0) - (-3 * Math.PI / 4)) < eps, 'W+A diagonal dash');
    assert.ok(Math.abs(computeWasdDashAngle({ up: false, down: true, left: false, right: true }, 0) - (Math.PI / 4)) < eps, 'S+D diagonal dash');
    assert.ok(Math.abs(computeWasdDashAngle({ up: false, down: true, left: true, right: false }, 0) - (3 * Math.PI / 4)) < eps, 'S+A diagonal dash');
    // Fallback when no WASD key held
    assert.equal(computeWasdDashAngle({ up: false, down: false, left: false, right: false }, 1.23), 1.23, 'Empty input uses fallback');

    // Verify Shift Detail tap/hold/blur reducer logic
    let sh = createShiftDetailState();
    assert.equal(isShiftDetailsVisible(sh), false, 'Shift details hidden by default');
    // Quick tap (< 260ms) toggles detailsPinned ON
    sh = reduceShiftKeyDown(sh, 1000);
    assert.equal(isShiftDetailsVisible(sh), true, 'Visible while Shift held');
    sh = reduceShiftKeyUp(sh, 1120);
    assert.equal(sh.detailsPinned, true, 'Quick tap pins details ON');
    assert.equal(isShiftDetailsVisible(sh), true, 'Pinned details remain visible');
    // Second quick tap toggles detailsPinned OFF
    sh = reduceShiftKeyDown(sh, 2000);
    sh = reduceShiftKeyUp(sh, 2100);
    assert.equal(sh.detailsPinned, false, 'Second quick tap unpins details');
    assert.equal(isShiftDetailsVisible(sh), false, 'Details hidden after second tap');
    // Long hold (>= 260ms) shows only while held
    sh = reduceShiftKeyDown(sh, 3000);
    assert.equal(isShiftDetailsVisible(sh), true, 'Visible during long hold');
    sh = reduceShiftKeyUp(sh, 3400);
    assert.equal(sh.detailsPinned, false, 'Long hold does not toggle pin');
    assert.equal(isShiftDetailsVisible(sh), false, 'Hidden after releasing long hold');
    // Window blur clears held state
    sh = reduceShiftKeyDown(sh, 4000);
    sh = reduceShiftBlur(sh);
    assert.equal(sh.shiftHeld, false, 'Blur clears shiftHeld');
    assert.equal(isShiftDetailsVisible(sh), false, 'Hidden after blur');

    for (const s of SYSTEMS) {
      assert.ok(SKILL_MAP[s.signatureSkillId], `System ${s.id} signatureSkillId ${s.signatureSkillId} missing`);
      const cheatCfg = getSystemCheatConfig(s.id);
      assert.ok(cheatCfg.cheatCodeName.length > 0 && cheatCfg.rulesBroken.length >= 2, `System ${s.id} cheat config valid`);
      if (s.rank === 'F') assert.ok(s.debuffs.length >= 3, `Rank F ${s.id} must have >= 3 debuffs`);
      if (s.rank === 'D' || s.rank === 'C') assert.ok(s.debuffs.length >= 2, `Rank ${s.rank} ${s.id} must have >= 2 debuffs`);
      if (s.rank === 'B' || s.rank === 'A') assert.ok(s.debuffs.length >= 1, `Rank ${s.rank} ${s.id} must have >= 1 debuff`);
      if (s.rank === 'S' || s.rank === 'SSS') assert.equal(s.debuffs.length, 0, `Rank ${s.rank} ${s.id} must have 0 debuffs`);
    }

    // Verify Offline Sleep Cheat EXP on real-world sleep
    const sleeperChar = buildNewCharacterState({
      id: 'sleeper_test',
      name: 'Nằm Ngủ Thử Nghiệm',
      avatar: { cloakColor: '#111', trimColor: '#222', auraColor: '#333' },
      coinRolls: rollAllStatsWithCoins().rolls,
      talents: [],
      systemId: 'idle_max',
    });
    sleeperChar.systemState.isSleeping = true;
    sleeperChar.systemState.lastActiveAt = Date.now() - 2 * 3600 * 1000;
    const sleepReport = computeOfflineSleepReward(sleeperChar, Date.now());
    assert.ok(sleepReport !== null && sleepReport.isSleepCheatSystem, 'idle_max must produce sleep cheat offline report');
    assert.ok((sleepReport?.expGain ?? 0) > 500 && (sleepReport?.goldGain ?? 0) > 0, '2h sleep must grant substantial EXP and gold');
    assert.ok(Object.keys(sleepReport?.statGains ?? {}).length >= 1, '2h sleep must grant permanent stat breakthroughs');

    // Verify progressive debuff scaling v1.0 -> v5.0 on F-rank system (debt_curse)
    const testRoll = rollAllStatsWithCoins();
    const debtChar = buildNewCharacterState({
      id: 'debuff_test',
      name: 'Debuff Test',
      avatar: { cloakColor: '#111', trimColor: '#222', auraColor: '#333' },
      coinRolls: testRoll.rolls,
      talents: [],
      systemId: 'debt_curse',
    });
    const dV1 = computeDerivedStats(debtChar);
    assert.equal(dV1.activeDebuffLabels.length, 3, 'Rank F debt_curse v1.0 should have 3 active debuffs');
    assert.ok(dV1.dmgTakenMult > 1.15, 'Rank F debt_curse v1.0 should increase damage taken');

    debtChar.systemState.systemVersion = 5;
    const dV5 = computeDerivedStats(debtChar);
    assert.equal(dV5.activeDebuffLabels.length, 0, 'Rank F debt_curse v5.0 should clear all debuffs');
    assert.equal(dV5.dmgTakenMult, 1, 'Rank F debt_curse v5.0 dmgTakenMult should return to 1');

    for (const r of RANK_ORDER) {
      assert.ok(STATIC_ITEMS[`chest_${r}`], `Missing chest_${r}`);
      const chestLoot = openTreasureChest(r, 10, 20, []);
      assert.ok(chestLoot.gold > 0 && chestLoot.items.length >= 2, `Chest ${r} should drop gold and items`);
    }

    // Verify Trees, Custom Weapon Forge, Fishing Catalog & System Fixed Price
    assert.ok(SEEDS.length >= 10, 'Expected at least 10 seeds including 4 trees');
    assert.equal(SEEDS.filter((s) => s.isTree).length, 4, 'Expected 4 tree seeds yielding wood + fruit');
    assert.ok(STATIC_ITEMS.mat_linh_moc && STATIC_ITEMS.mat_vay_long_ngu, 'Expected tree wood & dragon fish scale');
    assert.equal(FISH_SPECIES.length, 16, 'Expected 16 fish species');
    assert.equal(FISHING_SPOTS.length, 5, 'Expected 5 fishing spots');
    assert.equal(FISHING_RODS.length, 5, 'Expected 5 fishing rods');

    const landCheck = evaluateFishingLocation({
      zone: 'open_world',
      terrain: 'forest',
      nearWaterPatchDist: 420,
      nearestWaterDistM: 210,
      nearestWaterLabel: '🌊 Hồ Câu Cá',
    });
    assert.equal(landCheck.canFish, false, 'Cannot fish on dry land');
    assert.equal(landCheck.allowedSpotIds.length, 0, 'Dry land allows 0 fishing spots');
    assert.ok(landCheck.reason?.includes('210m'), 'Dry land reason mentions distance to nearest lake');

    const hubLakeCheck = evaluateFishingLocation({ zone: 'hub', terrain: 'water' });
    assert.equal(hubLakeCheck.canFish, true, 'Can fish at Hub lake');
    assert.deepEqual(hubLakeCheck.allowedSpotIds, ['spot_hub_lake']);

    const swampCheck = evaluateFishingLocation({ zone: 'poison_swamp', terrain: 'swamp' });
    assert.equal(swampCheck.canFish, true, 'Can fish at swamp water');
    assert.ok(swampCheck.allowedSpotIds.includes('spot_swamp'));

    const glacierCheck = evaluateFishingLocation({ zone: 'glacier', terrain: 'water' });
    assert.equal(glacierCheck.canFish, true, 'Can fish at glacier lake');
    assert.ok(glacierCheck.allowedSpotIds.includes('spot_glacier'));

    const oceanCheck = evaluateFishingLocation({ zone: 'deep_ocean', terrain: null });
    assert.equal(oceanCheck.canFish, true, 'Can fish anywhere in deep_ocean');
    assert.ok(oceanCheck.allowedSpotIds.includes('spot_ocean'));

    const voidSeaCheck = evaluateFishingLocation({ zone: 'chaos_abyss', terrain: 'water' });
    assert.equal(voidSeaCheck.canFish, true, 'Can fish at chaos_abyss star lake');
    assert.ok(voidSeaCheck.allowedSpotIds.includes('spot_void_sea'));

    const catchRes = rollFishingCatch({
      spotId: 'spot_void_sea',
      rodRank: 'SSS',
      baitId: 'bait_golden',
      luk: 40,
      manualBonus: true,
    });
    assert.equal(catchRes.fishItem.category, 'fish', 'Caught item must be fish');
    assert.ok((catchRes.fishItem.weightKg ?? 0) > 0, 'Caught fish must have positive weightKg');
    assert.ok(getSystemOfficialPrice(catchRes.fishItem) > 0, 'System fixed price must be positive');

    const beamWeapon = generateRandomEquipment({ level: 5, slot: 'weapon', weaponStyle: 'beam', rank: 'A' });
    assert.equal(beamWeapon.weaponStyle, 'beam', 'Custom forged weapon must respect chosen weaponStyle');

    // 2. Health check & Black Market endpoint
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);

    const bmRes = await fetch(`${base}/api/market/black-market`);
    assert.equal(bmRes.status, 200, 'Black Market endpoint must return 200');
    const bmJson = (await bmRes.json()) as {
      wantedCategories: string[];
      baseMultiplier: number;
      hotMultiplier: number;
      riskChance: number;
      contrabandOffers: unknown[];
    };
    assert.ok(bmJson.wantedCategories.length >= 2, 'Black market must have >= 2 hot categories');
    assert.equal(bmJson.baseMultiplier, 1.0, 'Black market has 0% spread (baseMultiplier === 1.0)');
    assert.equal(bmJson.hotMultiplier, 1.35, 'Black market hotMultiplier must be 1.35');
    assert.equal(bmJson.riskChance, 0, 'Black market has no patrol risk/fine');
    assert.equal(bmJson.contrabandOffers.length, 0, 'Black market is strictly sell-only');

    // 3. Seeded characters & leaderboard
    const lbRes = await fetch(`${base}/api/leaderboard`);
    assert.equal(lbRes.status, 200);
    const lb = (await lbRes.json()) as Array<{ name: string }>;
    assert.ok(lb.length >= 6, 'Expected 6 seeded pioneer characters');

    // 4. Account Register / Login / 3-Character Limit / Delete + Unique Name Check
    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester_vg', password: 'secret123' }),
    });
    assert.equal(regRes.status, 201, 'Account registration must succeed');
    const regJson = (await regRes.json()) as { token: string; user: { id: string; username: string }; maxCharacters: number };
    assert.ok(regJson.token && regJson.maxCharacters === 3, 'Must return bearer token and maxCharacters=3');

    const badLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester_vg', password: 'wrong' }),
    });
    assert.equal(badLoginRes.status, 401, 'Wrong password must return 401');

    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tester_vg', password: 'secret123' }),
    });
    assert.equal(loginRes.status, 200, 'Valid login must return 200');
    const authToken = ((await loginRes.json()) as { token: string }).token;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    };

    const checkTaken = await fetch(`${base}/api/characters/check-name?name=${encodeURIComponent('hàn   lập')}`);
    const checkTakenJson = (await checkTaken.json()) as { available: boolean };
    assert.equal(checkTakenJson.available, false, 'Seeded name Hàn Lập should be rejected');

    const rollA = rollAllStatsWithCoins();
    const talentsA = rollRandomTalents(3).map((t) => t.id);
    const createARes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Lâm Phàm Test',
        avatar: { cloakColor: '#2563eb', trimColor: '#f5b942', auraColor: '#22d3ee' },
        coinRolls: rollA.rolls,
        talents: talentsA,
        systemId: 'hundred_crit',
        originId: 'phe_sai',
      }),
    });
    assert.equal(createARes.status, 201, 'Char A creation must succeed');
    const charA = (await createARes.json()) as {
      id: string;
      gold: number;
      name: string;
      unspentStatPoints: number;
      allocatedStats: Record<string, number>;
      skillMastery: Record<string, unknown>;
      inventory: Array<{ templateId: string }>;
      story?: { originId: string; chapters: unknown[] };
      profession?: { alchemyLevel: number };
      survival?: { hunger: number; thirst: number };
    };
    assert.equal(charA.unspentStatPoints, 5, 'New character should start with 5 free stat points');
    assert.ok(charA.allocatedStats && Object.keys(charA.allocatedStats).length === 8, 'Expected allocatedStats');
    assert.ok(Object.keys(charA.skillMastery).length >= 4, 'Expected starter skillMastery entries');
    assert.ok(!charA.inventory.some((i) => i.templateId === 'chest_D'), 'Strict economy: no free starter chest_D');
    assert.ok(charA.inventory.some((i) => i.templateId === 'mat_ngo_dao'), 'Starter inventory should contain mat_ngo_dao');
    assert.ok(charA.story?.chapters.length === 5 && charA.story.originId === 'phe_sai', 'Char A must have 5-chapter storyline');
    assert.equal(charA.profession?.alchemyLevel, 1, 'Char A starts with Alchemy Lv.1');
    assert.equal(charA.survival?.hunger, 100, 'Char A starts with full survival meter');

    // Verify legacy state hydration
    const legacy = { ...charA } as Record<string, unknown>;
    delete legacy.allocatedStats;
    delete legacy.skillMastery;
    delete legacy.dungeonClears;
    delete legacy.unspentStatPoints;
    const hydrated = hydrateCharacterState(legacy as unknown as Parameters<typeof hydrateCharacterState>[0]);
    assert.ok(hydrated.allocatedStats && hydrated.skillMastery && hydrated.dungeonClears);

    // Duplicate name attempt (different casing & extra spaces)
    const dupRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: '  lâm   phàm   test ',
        avatar: { cloakColor: '#2563eb', trimColor: '#f5b942', auraColor: '#22d3ee' },
        coinRolls: rollA.rolls,
        talents: talentsA,
        systemId: 'signin',
      }),
    });
    assert.equal(dupRes.status, 409, 'Duplicate normalized name must return 409 Conflict');

    // Char B creation (2/3)
    const rollB = rollAllStatsWithCoins();
    const createBRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Sở Phong Test',
        avatar: { cloakColor: '#dc2626', trimColor: '#f5b942', auraColor: '#a855f7' },
        coinRolls: rollB.rolls,
        talents: rollRandomTalents(3).map((t) => t.id),
        systemId: 'devour',
        originId: 'ma_ton_hau_due',
      }),
    });
    assert.equal(createBRes.status, 201);
    const charB = (await createBRes.json()) as { id: string; gold: number; name: string };

    // Char C creation (3/3)
    const rollC = rollAllStatsWithCoins();
    const createCRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Nhân Vật Thứ 3',
        avatar: { cloakColor: '#059669', trimColor: '#f5b942', auraColor: '#34d399' },
        coinRolls: rollC.rolls,
        talents: rollRandomTalents(3).map((t) => t.id),
        systemId: 'signin',
        originId: 'duoc_dong',
      }),
    });
    assert.equal(createCRes.status, 201, 'Char C (3/3) creation must succeed');
    const charC = (await createCRes.json()) as { id: string };

    // 4th character attempt must be blocked by 3-character limit!
    const createDBlocked = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Nhân Vật Thứ 4 Bị Chặn',
        avatar: { cloakColor: '#059669', trimColor: '#f5b942', auraColor: '#34d399' },
        coinRolls: rollC.rolls,
        talents: rollRandomTalents(3).map((t) => t.id),
        systemId: 'signin',
      }),
    });
    assert.equal(createDBlocked.status, 400, 'Creating 4th character on same account must be rejected (400)');

    // Check seeded daily event, NPCs/Quests/Life Artifacts
    assert.equal(QUEST_NPCS.length, 6, '6 Quest NPCs defined');
    assert.equal(GUILD_QUESTS.length, 18, '18 Guild Quests defined');
    assert.ok(GUILD_QUESTS.some((q) => q.frequency === 'daily'));
    assert.ok(GUILD_QUESTS.some((q) => q.frequency === 'monthly'));
    assert.ok(GUILD_QUESTS.some((q) => q.frequency === 'one_time'));
    assert.equal(LIFE_ARTIFACT_IDS.length, 6, '6 Protection/Revival Artifacts defined');
    for (const artId of LIFE_ARTIFACT_IDS) {
      const def = STATIC_ITEMS[artId];
      assert.ok(def && (def.effect?.nearDeathTriggerPct || def.effect?.reviveHpPct), `Artifact ${artId} valid`);
    }

    // Delete Char C, then verify new 3rd character can be created!
    const delCRes = await fetch(`${base}/api/characters/${charC.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delCRes.status, 200, 'Deleting own character must succeed');

    const createDAllowed = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Nhân Vật Thay Thế',
        avatar: { cloakColor: '#7c3aed', trimColor: '#f5b942', auraColor: '#a855f7' },
        coinRolls: rollC.rolls,
        talents: rollRandomTalents(3).map((t) => t.id),
        systemId: 'gacha',
        originId: 'doa_tien',
      }),
    });
    assert.equal(createDAllowed.status, 201, 'Creating replacement character after deletion must succeed');

    // 5. Atomic Online Market Flow + Mailbox Claim
    const listItem = createStaticItem('pot_dai_hoan', 1);
    const createListRes = await fetch(`${base}/api/market/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellerId: charA.id,
        listingType: 'item',
        payload: listItem,
        price: 100,
      }),
    });
    assert.equal(createListRes.status, 201);
    const { id: listingId, listingFee, sellerGold: sellerGoldAfterFee } = (await createListRes.json()) as {
      id: string;
      listingFee: number;
      sellerGold: number;
    };
    assert.equal(listingFee, 10, 'Listing fee 5% (min 10 LT)');
    assert.equal(sellerGoldAfterFee, charA.gold - 10, 'Seller pays listing fee upfront');

    // Fund buyer so they can afford the listing under strict economy
    const putB = await fetch(`${base}/api/characters/${charB.id}/state`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ ...charB, gold: 250 }),
    });
    assert.equal(putB.status, 200, 'Funding buyer must succeed');
    charB.gold = 250;

    const buyRes = await fetch(`${base}/api/market/listings/${listingId}/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ buyerId: charB.id }),
    });
    assert.equal(buyRes.status, 200);
    const buyJson = (await buyRes.json()) as { gold: number; item: unknown };
    assert.equal(buyJson.gold, charB.gold - 100, 'Buyer gold must decrease by listing price');
    assert.ok(buyJson.item, 'Buyer must receive purchased item');

    // Double buy must fail with 409
    const doubleBuyRes = await fetch(`${base}/api/market/listings/${listingId}/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ buyerId: charB.id }),
    });
    assert.equal(doubleBuyRes.status, 409, 'Double purchase must be prevented');

    // Seller claims mailbox proceeds
    const claimRes = await fetch(`${base}/api/market/mailbox/${charA.id}/claim`, { method: 'POST' });
    assert.equal(claimRes.status, 200);
    const claimJson = (await claimRes.json()) as { goldAdded: number; gold: number };
    assert.equal(claimJson.goldAdded, 85, 'Seller receives 85% proceeds after 15% tax');
    assert.equal(claimJson.gold, charA.gold - 10 + 85);

    // 6. WebSocket Auth + Live PvP Match + Hit + End
    const wsA = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const wsB = new WebSocket(`ws://127.0.0.1:${port}/ws`);

    await Promise.all([
      new Promise<void>((res) => wsA.on('open', () => res())),
      new Promise<void>((res) => wsB.on('open', () => res())),
    ]);

    let pvpEnded = false;
    let duelRounds = 0;

    const waitPvp = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WS PvP timeout')), 8000);
      type DuelMsg = { type: string; roomId: string; round: number; youReady: boolean; you: 0 | 1; fighters: DuelFighter[]; winnerId?: string };
      const play = (ws: WebSocket, move: string) => (raw: { toString(): string }) => {
        const msg = JSON.parse(raw.toString()) as DuelMsg;
        if (msg.type === 'pvp:duel' && !msg.youReady) {
          duelRounds = Math.max(duelRounds, msg.round);
          // Claimed damage from a client must be ignored
          ws.send(JSON.stringify({ type: 'pvp:hit', roomId: msg.roomId, damage: 5000 }));
          ws.send(JSON.stringify({ type: 'pvp:move', roomId: msg.roomId, round: msg.round, move }));
        }
        if (msg.type === 'pvp:end' && ws === wsA) {
          pvpEnded = true;
          assert.equal(msg.winnerId, charA.id, 'Quick strikes must beat an opponent who only charges');
          clearTimeout(timeout);
          resolve();
        }
      };
      wsA.on('message', play(wsA, 'quick'));
      wsB.on('message', play(wsB, 'charge'));
    });

    wsA.send(JSON.stringify({ type: 'auth', charId: charA.id, token: authHeaders.Authorization.slice(7) }));
    wsB.send(JSON.stringify({ type: 'auth', charId: charB.id, token: authHeaders.Authorization.slice(7) }));

    await new Promise((r) => setTimeout(r, 100));
    wsA.send(JSON.stringify({ type: 'pvp:queue' }));
    wsB.send(JSON.stringify({ type: 'pvp:queue' }));

    await waitPvp;
    assert.ok(pvpEnded, 'Live PvP duel completed via WebSocket');
    assert.ok(duelRounds >= 3, `Duel must be decided by rounds, not by client damage (rounds: ${duelRounds})`);

    wsA.close();
    wsB.close();

    // 7. Races, Entry Gates, >100 Skills, 25-Node Skill Tree & Admin Mode
    assert.ok(RACE_ORDER.length >= 105, `Expected >= 105 distinct races (got ${RACE_ORDER.length})`);
    assert.equal(PASS_ITEMS.length, 7, '7 regional pass items defined');
    assert.ok(SKILLS.length >= 110, `Expected >= 110 skills (got ${SKILLS.length})`);
    assert.equal(SKILL_TREE_BRANCH_ORDER.length, 5, '5 skill tree branches defined');
    assert.equal(SKILL_TREE_NODES.length, 25, '25 skill tree nodes defined');
    for (const beh of [
      'orbit_blades',
      'chain_lightning',
      'black_hole',
      'meteor_rain',
      'boomerang',
      'time_freeze',
      'blood_nova',
    ] as const) {
      assert.ok(SKILLS.some((s) => s.behavior === beh), `Behavior ${beh} must exist in SKILLS`);
    }

    const humanNoPass = { raceId: 'human' as const, inventory: [], unlockedSkills: [] };
    assert.equal(checkZoneAccess(humanNoPass, 'demon_realm').allowed, false, 'Human without pass/skill blocked from demon_realm');
    assert.equal(checkZoneAccess({ ...humanNoPass, raceId: 'demon' }, 'demon_realm').matchedBy, 'native_race', 'Demon native allowed');
    assert.equal(
      checkZoneAccess({ ...humanNoPass, inventory: [createStaticItem('pass_demon_seal', 1)] }, 'demon_realm').matchedBy,
      'pass_item',
      'Pass item allows entry'
    );
    assert.equal(
      checkZoneAccess({ ...humanNoPass, unlockedSkills: ['huyet_sat_cuong_no'] }, 'demon_realm').matchedBy,
      'skill',
      'Special skill allows entry'
    );
    assert.equal(checkZoneAccess(humanNoPass, 'demon_realm', true).matchedBy, 'admin', 'Admin bypass allows entry');

    // Admin login & manual stat character creation
    const adminLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    assert.equal(adminLoginRes.status, 200, 'Seeded admin account login succeeds');
    const adminAuth = (await adminLoginRes.json()) as {
      token: string;
      user: { role: string; username: string };
      maxCharacters: number;
    };
    assert.equal(adminAuth.user.role, 'admin', 'Admin role returned');
    assert.equal(adminAuth.maxCharacters, 20, 'Admin maxCharacters is 20');

    const adminCreateRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminAuth.token}`,
      },
      body: JSON.stringify({
        name: 'Admin Đế Tôn Test',
        avatar: { cloakColor: '#f59e0b', trimColor: '#f5b942', auraColor: '#f43f5e' },
        raceId: 'ancient_god',
        systemId: 'genesis_judgment' in RACES ? 'signin' : 'world_creator',
        talents: ['thien_dao_chan_truyen'],
        manualBaseStats: { atk: 250, def: 200, int: 250, agi: 180, vit: 220, luk: 150, spi: 240, cha: 190 },
      }),
    });
    assert.equal(adminCreateRes.status, 201, 'Admin manual stat character creation without coinRolls must succeed');
    const adminChar = (await adminCreateRes.json()) as Record<string, unknown> & {
      id: string;
      raceId: string;
      skillPoints: number;
      baseStats: { atk: number };
      unlockedSkills: string[];
      gold: number;
    };
    assert.equal(adminChar.raceId, 'ancient_god');
    assert.equal(adminChar.skillPoints, 3);
    assert.equal(adminChar.baseStats.atk, 250);
    assert.ok(adminChar.unlockedSkills.includes(RACES.ancient_god.signatureSkillId));

    // 8. Daily World Relic Event + Claim + Double Claim Conflict + Admin Trigger
    const evtRes = await fetch(`${base}/api/world-events/current`);
    assert.equal(evtRes.status, 200);
    const evtData = (await evtRes.json()) as { current: { id: string; relicName: string } };
    assert.ok(evtData.current?.id, 'Auto-generated daily world event exists');

    const claim1 = await fetch(`${base}/api/world-events/claim`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ eventId: evtData.current.id, charId: charA.id }),
    });
    assert.equal(claim1.status, 200, 'First world event claim succeeds');

    const claim2 = await fetch(`${base}/api/world-events/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
      body: JSON.stringify({ eventId: evtData.current.id, charId: adminChar.id }),
    });
    assert.equal(claim2.status, 409, 'Second claim on same event returns 409');

    const adminEvtRes = await fetch(`${base}/api/world-events/admin/trigger`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminAuth.token}` },
    });
    assert.equal(adminEvtRes.status, 201, 'Admin trigger world event succeeds');

    // 9. Guilds, Autonomous & Player Cities, Custom Roles & City Market + Tax
    const citiesPreRes = await fetch(`${base}/api/social/cities`);
    assert.equal(citiesPreRes.status, 200);
    const citiesPre = (await citiesPreRes.json()) as Array<{ isAutonomous: boolean }>;
    assert.ok(citiesPre.some((c) => c.isAutonomous), 'Autonomous NPC cities operate out of the box');

    // Fund adminChar & charA gold so both can create/upgrade/buy
    const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` };
    const fundAdmin = await fetch(`${base}/api/characters/${adminChar.id}/state`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ ...adminChar, gold: 3000 }),
    });
    assert.equal(fundAdmin.status, 200);

    const guildRes = await fetch(`${base}/api/social/guilds`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        charId: adminChar.id,
        name: 'Thiên Đạo Tông Test',
        kind: 'sect',
        leaderTitle: 'Đại Tông Chủ',
      }),
    });
    assert.equal(guildRes.status, 201, 'Player guild creation succeeds');
    const guildBody = (await guildRes.json()) as { guild: { id: string } };

    const roleRes = await fetch(`${base}/api/social/guilds/${guildBody.guild.id}/role`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        actorCharId: adminChar.id,
        targetCharId: adminChar.id,
        roleKey: 'leader',
        customTitle: 'Thái Thượng Hoàng',
      }),
    });
    assert.equal(roleRes.status, 200, 'Assigning custom guild role succeeds');

    const donateRes = await fetch(`${base}/api/social/guilds/${guildBody.guild.id}/donate`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id, amount: 500 }),
    });
    assert.equal(donateRes.status, 200, 'Guild donate succeeds');

    const cityCreateRes = await fetch(`${base}/api/social/cities`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        charId: adminChar.id,
        name: 'Vô Cực Đế Thành',
        marketName: 'Vô Cực Thương Hội',
        zone: 'open_world',
        guildId: guildBody.guild.id,
      }),
    });
    assert.equal(cityCreateRes.status, 201, 'Player city creation succeeds');
    const createdCity = (await cityCreateRes.json()) as { city: { id: string; isAutonomous: boolean } };
    assert.equal(createdCity.city.isAutonomous, false);

    const upgRes = await fetch(`${base}/api/social/cities/${createdCity.city.id}/upgrade`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id, building: 'market' }),
    });
    assert.equal(upgRes.status, 200, 'City building upgrade succeeds');

    const listRes = await fetch(`${base}/api/social/cities/${createdCity.city.id}/market/list`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        charId: adminChar.id,
        item: createStaticItem('art_substitute_talisman', 1),
        price: 100,
      }),
    });
    assert.equal(listRes.status, 201, 'City market listing succeeds');
    const listedItem = (await listRes.json()) as { id: string };

    const buyCityRes = await fetch(`${base}/api/social/cities/${createdCity.city.id}/market/buy`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ listingId: listedItem.id, buyerCharId: charA.id }),
    });
    assert.equal(buyCityRes.status, 200, 'Buying from player city market succeeds');
    const buyCityBody = (await buyCityRes.json()) as { taxGold: number; item: { templateId: string } };
    assert.ok(buyCityBody.taxGold > 0, 'City tax collected');
    assert.equal(buyCityBody.item.templateId, 'art_substitute_talisman');

    // 10. 1-Life Permadeath persistence & Admin Revive
    const deadSaveRes = await fetch(`${base}/api/characters/${adminChar.id}/state`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ ...adminChar, isDead: true, deathCause: 'Test Boss', hp: 0 }),
    });
    assert.equal(deadSaveRes.status, 200);

    const listAfterDead = (await (await fetch(`${base}/api/characters`, { headers: adminHeaders })).json()) as Array<{
      id: string;
      isDead?: boolean;
    }>;
    assert.equal(listAfterDead.find((c) => c.id === adminChar.id)?.isDead, true, 'Permadeath persisted');

    const reviveRes = await fetch(`${base}/api/characters/${adminChar.id}/admin-revive`, {
      method: 'POST',
      headers: adminHeaders,
    });
    assert.equal(reviveRes.status, 200, 'Admin revive succeeds');
    const revivedBody = (await reviveRes.json()) as { character: { isDead?: boolean } };
    assert.equal(revivedBody.character.isDead, false, 'Admin revive clears isDead');

    // 11. Hotkeys, Shared World Boss, Tombstones & Legacy, Parties, City Takeover & Full Leaderboard
    assert.equal(HOTKEY_GROUPS.length, 3, 'Hotkey groups has 3 categories');

    const wbCurrentRes = await fetch(`${base}/api/world-boss/current`);
    assert.equal(wbCurrentRes.status, 200, 'Current world boss endpoint returns 200');
    const wbCurrent = (await wbCurrentRes.json()) as { id: string; hp: number; maxHp: number };
    assert.ok(wbCurrent.id && wbCurrent.hp > 0, 'World boss starts alive');

    const wbHitRes = await fetch(`${base}/api/world-boss/hit`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id, damage: 250 }),
    });
    assert.equal(wbHitRes.status, 200, 'Hitting world boss succeeds');
    const wbHitBody = (await wbHitRes.json()) as { boss: { hp: number; maxHp: number } };
    assert.ok(wbHitBody.boss.hp < wbHitBody.boss.maxHp, 'World boss HP decreased');

    const wbSpawnRes = await fetch(`${base}/api/world-boss/admin/spawn`, {
      method: 'POST',
      headers: adminHeaders,
    });
    assert.ok(wbSpawnRes.status === 200 || wbSpawnRes.status === 201, 'Admin spawn world boss succeeds');
    const wbSpawned = (await wbSpawnRes.json()) as { id: string; hp: number };
    assert.ok(wbSpawned.id && wbSpawned.hp > 0, 'Spawned world boss valid');

    const tombCreateRes = await fetch(`${base}/api/social/tombstones`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        charId: charA.id,
        charName: charA.name,
        level: 1,
        advRank: 'E',
        deathCause: 'Smoke Test Abyss',
        zone: 'open_world',
        x: 750,
        y: 820,
        gold: 150,
        lootItem: createStaticItem('art_substitute_talisman', 1),
      }),
    });
    assert.equal(tombCreateRes.status, 201, 'Creating permadeath tombstone succeeds');
    const tombCreated = (await tombCreateRes.json()) as { id: string };

    const tombListRes = await fetch(`${base}/api/social/tombstones`, { headers: authHeaders });
    assert.equal(tombListRes.status, 200);
    const tombListBody = (await tombListRes.json()) as {
      tombstones: Array<{ id: string }>;
      userLegacyBonusPct: number;
    };
    assert.ok(tombListBody.tombstones.some((t) => t.id === tombCreated.id), 'Tombstone visible in list');
    assert.ok(tombListBody.userLegacyBonusPct > 0, 'User legacy bonus pct > 0 after tomb');

    const tombRespectsRes = await fetch(`${base}/api/social/tombstones/${tombCreated.id}/respects`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(tombRespectsRes.status, 200);
    const tombRespectsBody = (await tombRespectsRes.json()) as { respectsCount: number };
    assert.ok(tombRespectsBody.respectsCount >= 1, 'Tombstone respects incremented');

    const tombLootRes = await fetch(`${base}/api/social/tombstones/${tombCreated.id}/loot`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id }),
    });
    assert.equal(tombLootRes.status, 200);
    const tombLootBody = (await tombLootRes.json()) as { ok: boolean; goldGain: number };
    assert.equal(tombLootBody.ok, true, 'Looting tombstone succeeds');

    const partyCreateRes = await fetch(`${base}/api/social/parties`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        charId: adminChar.id,
        name: 'Tổ Đội Smoke Test',
        level: adminChar.level,
        powerScore: 999,
      }),
    });
    assert.equal(partyCreateRes.status, 201, 'Party creation succeeds');
    const partyCreated = (await partyCreateRes.json()) as { id: string; members: Array<{ charId: string }> };

    const partyJoinRes = await fetch(`${base}/api/social/parties/${partyCreated.id}/join`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ charId: charA.id, level: 1, powerScore: 500 }),
    });
    assert.equal(partyJoinRes.status, 200, 'Joining party succeeds');
    const partyJoined = (await partyJoinRes.json()) as { members: Array<{ charId: string }> };
    assert.equal(partyJoined.members.length, 2, 'Party now has 2 members');

    const partyLeaveARes = await fetch(`${base}/api/social/parties/${partyCreated.id}/leave`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ charId: charA.id }),
    });
    assert.equal(partyLeaveARes.status, 200, 'Member leaving party succeeds');

    const partyLeaveAdminRes = await fetch(`${base}/api/social/parties/${partyCreated.id}/leave`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id }),
    });
    assert.equal(partyLeaveAdminRes.status, 200, 'Leader leaving disbands party');

    const fundTakeoverRes = await fetch(`${base}/api/characters/${adminChar.id}/state`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ ...revivedBody.character, gold: 2500 }),
    });
    assert.equal(fundTakeoverRes.status, 200);

    const takeoverRes = await fetch(`${base}/api/social/cities/city_auto_nhan/takeover`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ charId: adminChar.id, guildId: guildBody.guild.id }),
    });
    assert.equal(takeoverRes.status, 200, 'Autonomous city takeover succeeds');
    const takeoverBody = (await takeoverRes.json()) as { city: { isAutonomous: boolean } };
    assert.equal(takeoverBody.city.isAutonomous, false, 'Taken over city is now player-owned');

    const fullLbRes = await fetch(`${base}/api/leaderboard/full`);
    assert.equal(fullLbRes.status, 200, 'Full leaderboard returns 200');
    const fullLb = (await fullLbRes.json()) as {
      power: unknown[];
      adventurers: unknown[];
      guilds: unknown[];
      cities: unknown[];
      fallen: unknown[];
    };
    assert.ok(Array.isArray(fullLb.power) && Array.isArray(fullLb.adventurers));
    assert.ok(Array.isArray(fullLb.guilds) && Array.isArray(fullLb.cities));
    assert.ok(Array.isArray(fullLb.fallen) && fullLb.fallen.length >= 1, 'Fallen hall contains tombstone');

    // 12. Expanded Races (70), Origins (70), Talents (105) & Supreme SSS Builds
    assert.ok(RACE_ORDER.length >= 70, 'At least 70 races supported');
    assert.equal(RACES.primordial_chaos.isSupreme, true, 'primordial_chaos marked as supreme');
    assert.ok(CHARACTER_ORIGINS.length >= 70, 'At least 70 origins supported');
    assert.equal(ORIGIN_MAP.thien_dao_chi_tu.isSupreme, true, 'thien_dao_chi_tu marked as supreme');
    assert.ok(TALENTS.length >= 105, 'At least 105 talents available');
    assert.ok(
      TALENTS.some((t) => t.id === 'hong_mong_dao_the' && t.isSupreme === true),
      'hong_mong_dao_the supreme talent exists'
    );

    const normalChar = buildNewCharacterState({
      id: 'smoke_normal_cmp',
      name: 'Phàm Nhân Smoke',
      avatar: { cloakColor: '#2563eb', trimColor: '#f5b942', auraColor: '#38bdf8' },
      coinRolls: [],
      talents: ['suc_trau'],
      systemId: 'shipper',
      raceId: 'human',
      originId: 'phe_sai',
    });
    assert.ok(computeDerivedStats(normalChar).dashCooldown >= 1.5, 'Dash cooldown minimum >= 1.5s');
    const supChar = buildNewCharacterState({
      id: 'smoke_supreme_cmp',
      name: 'Chí Tôn Smoke',
      avatar: { cloakColor: '#d97706', trimColor: '#f5b942', auraColor: '#facc15' },
      coinRolls: [],
      talents: ['hong_mong_dao_the', 'thien_dao_chung_cuc', 'bat_diet_than_hoang'],
      systemId: 'shipper',
      raceId: 'primordial_chaos',
      originId: 'thien_dao_chi_tu',
    });

    assert.equal(checkZoneAccess(supChar, 'chaos_abyss').allowed, true, 'Supreme race accesses chaos_abyss');
    assert.equal(checkZoneAccess(supChar, 'heaven_realm').allowed, true, 'Supreme race accesses heaven_realm');
    assert.ok(supChar.gold >= 2520, 'Supreme origin grants 2500+ bonus gold');
    assert.ok(
      supChar.inventory.some((i) => i.templateId === 'chest_SSS'),
      'Supreme origin grants chest_SSS'
    );
    assert.ok(
      supChar.inventory.some((i) => i.templateId === 'art_phoenix_feather'),
      'Supreme origin grants art_phoenix_feather'
    );
    assert.ok(
      computeDerivedStats(supChar).powerScore > computeDerivedStats(normalChar).powerScore * 2,
      'Supreme race + origin + talents has >2x power score over normal build'
    );

    // 13. Gender/Age/Background Bio, Base-Stat Professions, Tutorial Quests, Hidden Quests & Titles
    assert.ok(BACKGROUND_POOL.length >= 105, `Expected >= 105 character backgrounds (got ${BACKGROUND_POOL.length})`);
    assert.equal(PROFESSIONS.length, 6, 'Expected 6 base-stat professions');
    assert.ok(TITLES.length >= 105, `Expected >= 105 equippable titles (got ${TITLES.length})`);
    assert.equal(new Set(TITLES.map((t) => t.id)).size, TITLES.length, 'No duplicate Title IDs');
    assert.equal(TUTORIAL_QUESTS.length, 8, 'Expected 8 beginner tutorial quests');
    assert.equal(HIDDEN_QUESTS.length, 10, 'Expected 10 hidden quests');

    const baseRoll = STAT_KEYS.map((stat) => ({
      stat,
      coins: Array(10).fill('yang') as Array<'yang'>,
      total: 14,
      supremeCount: 0,
      darkCount: 0,
    }));
    const maleChar = buildNewCharacterState({
      id: 'smoke_male_cmp',
      name: 'Nam Nhân Test',
      avatar: { cloakColor: '#2563eb', trimColor: '#f5b942', auraColor: '#38bdf8' },
      coinRolls: baseRoll,
      talents: [],
      systemId: 'shipper',
      raceId: 'human',
      originId: 'phe_sai',
      gender: 'male',
      age: 24,
      backgroundId: 'bg_border_guard',
    });
    const femaleChar = buildNewCharacterState({
      id: 'smoke_female_cmp',
      name: 'Nữ Hiệp Test',
      avatar: { cloakColor: '#be185d', trimColor: '#f5b942', auraColor: '#f472b6' },
      coinRolls: baseRoll,
      talents: [],
      systemId: 'shipper',
      raceId: 'human',
      originId: 'phe_sai',
      gender: 'female',
      age: 18,
      backgroundId: 'bg_orphan_alley',
    });

    const mDerived = computeDerivedStats(maleChar);
    const fDerived = computeDerivedStats(femaleChar);
    assert.ok(mDerived.physAtk > fDerived.physAtk, 'Male has higher physical strength/ATK than Female');
    assert.ok(fDerived.dodgeRate > mDerived.dodgeRate, 'Female has higher dexterity/dodge than Male');
    assert.ok(maleChar.bio && maleChar.bio.age === 24 && maleChar.story?.prologue.includes('24 tuổi'), 'Bio & age woven into personal story');

    for (const key of ['bandage_cloth', 'alcohol_antiseptic', 'splint_wood', 'raw_water_flask', 'firewood_bundle', 'cooked_meat']) {
      assert.ok(STATIC_ITEMS[key], `Expected survival item ${key} in STATIC_ITEMS`);
    }
    const actionEntries = Object.entries(MANUAL_ACTION_META);
    assert.ok(actionEntries.length >= 12, `Expected >= 12 manual survival actions (got ${actionEntries.length})`);
    for (const [kind, meta] of actionEntries) {
      assert.ok(meta.durationSec > 0, `Manual action ${kind} has positive durationSec`);
    }
    assert.equal(isTutorialFinished(maleChar.tutorial), false, 'New character starts locked inside mandatory tutorial');
    assert.equal(getNextTutorialQuest(maleChar.tutorial)?.id, 'tut_move_ui', 'First mandatory tutorial quest is tut_move_ui');
    assert.equal(
      isTutorialFinished({
        completedIds: TUTORIAL_QUESTS.map((q) => q.id),
        claimedIds: TUTORIAL_QUESTS.map((q) => q.id),
        dismissed: false,
      }),
      true,
      'Tutorial unlocks only after all 8 tutorial quests are completed & claimed'
    );
    assert.equal(maleChar.survival?.bleedSeverity ?? 0, 0, 'Starter character spawns healthy with bleedSeverity === 0');
    assert.equal(maleChar.survival?.hunger, 100, 'Starter character preserves hunger === 100 baseline');
    const cw = computeCarryWeight(maleChar);
    assert.ok(cw.weight > 0 && cw.maxWeight > 0, 'Carry weight & capacity are positive for starter kit');
    const moodles = computeSurvivalMoodles(maleChar, mDerived);
    assert.equal(moodles.some((m) => m.id === 'bleed'), false, 'Healthy starter character has no bleeding moodle');

    // Pure-UI Numeric Combat & RNG assertions
    assert.equal(WILD_DEPTH_TIERS.length, 4, 'Expected 4 digitized wild depth tiers');
    assert.equal(TOWN_STATIONS.length, 9, 'Expected 9 digitized town NPC stations');
    const encRes = rollWildEncounter('open_world', WILD_DEPTH_TIERS[0], 1, false, () => 0.1);
    assert.equal(encRes.kind, 'combat', 'Deterministic low roll triggers combat encounter');
    assert.ok(encRes.enemies && encRes.enemies.length >= 1, 'Combat encounter spawns at least 1 numeric enemy');
    assert.ok(encRes.rolls.length >= 1, 'Encounter emits explicit RNG roll records');

    const numEnemy = encRes.enemies[0];
    const numPreview = computePlayerAttackPreview(maleChar, mDerived, numEnemy, null);
    assert.ok(numPreview.hitChancePct >= 1 && numPreview.hitChancePct <= 100, 'Attack preview hitChancePct is 1..100');
    assert.ok(numPreview.minDmg <= numPreview.maxDmg && numPreview.minDmg >= 1, 'Attack preview damage range is valid');

    const appraiseRes = resolvePlayerCommand({
      command: 'appraise',
      char: maleChar,
      derived: mDerived,
      enemies: encRes.enemies,
      targetUid: numEnemy.uid,
      stamina: 100,
      isOverloaded: false,
      rng: () => 0.25,
    });
    assert.equal(appraiseRes.enemies[0].appraised, true, 'Appraise command flips target.appraised to true');

    const atkRes = resolvePlayerCommand({
      command: 'basic_attack',
      char: maleChar,
      derived: mDerived,
      enemies: appraiseRes.enemies,
      targetUid: numEnemy.uid,
      stamina: 100,
      isOverloaded: false,
      rng: () => 0.25,
    });
    assert.equal(atkRes.playerDelta.stamina, -8, 'Basic attack deducts 8 stamina');
    assert.ok(atkRes.rolls.length >= 2, 'Basic attack emits hit & damage RNG rolls');

    const defRes = resolvePlayerCommand({
      command: 'defend',
      char: maleChar,
      derived: mDerived,
      enemies: atkRes.enemies,
      targetUid: numEnemy.uid,
      stamina: 50,
      isOverloaded: false,
      rng: () => 0.5,
    });
    assert.equal(defRes.playerDelta.stamina, 18, 'Defend restores +18 stamina');
    assert.equal(defRes.playerDelta.defendBuff, true, 'Defend enables defendBuff');

    const eTurnRes = resolveEnemyAndPetTurn({
      char: maleChar,
      derived: mDerived,
      enemies: defRes.enemies.map((e) => ({ ...e, hp: Math.max(10, e.hp) })),
      defendBuff: true,
      shieldHp: defRes.playerDelta.shieldHp,
      isNight: false,
      rng: () => 0.45,
    });
    assert.ok(eTurnRes.rolls.length >= 1, 'Enemy counter-turn emits explicit RNG roll records');

    const dropRes = rollEnemyLootDrops(numEnemy, 1.0, 10, () => 0.15);
    assert.ok(dropRes.loot.length >= 1 && dropRes.rolls.length >= 1, 'Enemy loot roll emits ground loot & rolls');

    const lowProfCheck = checkProfessionRequirement(normalChar, 'blacksmith');
    assert.equal(lowProfCheck.ok, false, 'Low base stats cannot unlock blacksmith profession');
    assert.ok(lowProfCheck.missing.length > 0, 'Missing stats listed clearly');

    const richStatsChar = {
      ...normalChar,
      baseStats: { atk: 24, def: 20, int: 22, agi: 20, vit: 20, luk: 20, spi: 20, cha: 20 },
    };
    assert.equal(checkProfessionRequirement(richStatsChar, 'blacksmith').ok, true, 'High base stats unlock blacksmith');
    assert.equal(checkProfessionRequirement(richStatsChar, 'alchemist').ok, true, 'High base stats unlock alchemist');

    const basePow = computeDerivedStats(richStatsChar).powerScore;
    const titledChar = {
      ...richStatsChar,
      unlockedTitleIds: ['title_hong_mong_chi_chu'],
      activeTitleId: 'title_hong_mong_chi_chu',
    };
    assert.ok(
      computeDerivedStats(titledChar).powerScore > basePow,
      'Equipping title increases power score & stats'
    );

    const femaleCreateRes = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Tân Thủ Nữ Tử',
        coinRolls: baseRoll,
        talents: ['suc_trau'],
        systemId: 'shipper',
        raceId: 'spirit_elf',
        originId: 'tho_san',
        gender: 'female',
        age: 19,
        backgroundId: 'bg_herb_village',
      }),
    });
    assert.equal(femaleCreateRes.status, 201, 'POST /api/characters persists gender, age & background');
    const femaleCreated = (await femaleCreateRes.json()) as { bio?: { gender: string; age: number; backgroundId: string } };
    assert.equal(femaleCreated.bio?.gender, 'female');
    assert.equal(femaleCreated.bio?.age, 19);
    assert.equal(femaleCreated.bio?.backgroundId, 'bg_herb_village');

    // 14. Tier F ("Phe Vat"), Large Multi-Tier Expansion (>= 10 per Tier F..SSS) & Statistical Report
    assert.equal(new Set(RACE_ORDER).size, RACE_ORDER.length, 'No duplicate Race IDs');
    assert.equal(new Set(CHARACTER_ORIGINS.map((o) => o.id)).size, CHARACTER_ORIGINS.length, 'No duplicate Origin IDs');
    assert.equal(new Set(BACKGROUND_POOL.map((b) => b.id)).size, BACKGROUND_POOL.length, 'No duplicate Background IDs');
    assert.equal(new Set(TALENTS.map((t) => t.id)).size, TALENTS.length, 'No duplicate Talent IDs');
    assert.equal(new Set(SYSTEMS.map((s) => s.id)).size, SYSTEMS.length, 'No duplicate System IDs');

    for (const rid of RACE_ORDER) {
      const r = RACES[rid];
      assert.ok(SKILL_MAP[r.signatureSkillId], `Race ${rid} has valid signatureSkillId`);
      for (const hz of r.homeZones) {
        assert.ok(ZONES[hz], `Race ${rid} has valid homeZone ${hz}`);
      }
    }
    for (const sys of SYSTEMS) {
      assert.ok(SKILL_MAP[sys.signatureSkillId], `System ${sys.id} has valid signatureSkillId`);
    }
    for (const org of CHARACTER_ORIGINS) {
      assert.ok(STATIC_ITEMS[org.starterItemId], `Origin ${org.id} has valid starterItemId`);
      for (const ex of org.extraStarterItems ?? []) {
        assert.ok(STATIC_ITEMS[ex.id], `Origin ${org.id} has valid extraStarterItem ${ex.id}`);
      }
    }

    const reports = getAllRngTierReports();
    assert.equal(reports.length, 5, 'Expected 5 RNG statistical category reports');
    for (const rep of reports) {
      const pctSum = rep.tiers.reduce((s, t) => s + t.tierPct, 0);
      assert.ok(Math.abs(pctSum - 100) < 0.05, `${rep.id} tier probabilities sum to 100% (${pctSum})`);
      assert.ok(rep.flawedCount >= 10, `${rep.id} must have at least 10 Tier F items`);
      for (const t of rep.tiers) {
        assert.ok(t.count >= 10, `${rep.id} tier ${t.rank} must have >= 10 items (got ${t.count})`);
      }
      const pcts = rep.tiers.map((t) => t.tierPct);
      for (let i = 0; i < pcts.length - 1; i++) {
        assert.ok(pcts[i] > pcts[i + 1], `${rep.id} strictly decreases from F to SSS (${pcts.join(' > ')})`);
      }
      const sss = rep.tiers.find((t) => t.rank === 'SSS')!;
      const sRank = rep.tiers.find((t) => t.rank === 'S')!;
      assert.ok(sss.tierPct <= 0.6, `${rep.id} SSS rate <= 0.6%`);
      assert.ok(sRank.tierPct <= 3.0, `${rep.id} S rate <= 3.0%`);
    }
    const coinSum = getCoinFlipStats().reduce((s, c) => s + c.pct, 0);
    assert.equal(coinSum, 100, 'Coin face probabilities sum to 100%');

    // Expanded SSS + passiveBonuses system build must apply all bonuses cleanly
    const expandedSupremeChar = buildNewCharacterState({
      id: 'smoke_exp_sss',
      name: 'Hỗn Nguyên Chí Tôn Smoke',
      avatar: { cloakColor: '#d97706', trimColor: '#f5b942', auraColor: '#fde047' },
      coinRolls: baseRoll,
      talents: ['hon_don_nguyen_thuy_the', 'cuu_thien_kiem_de_ban_nguyen', 'chu_thien_khi_van_doc_ton'],
      systemId: 'infinite_primordial_evo',
      raceId: 'spacetime_origin_kin',
      originId: 'hon_don_sang_the_gia',
      gender: 'male',
      age: 22,
      backgroundId: 'bg_hongmong_fruit_heir',
    });
    const expSupDerived = computeDerivedStats(expandedSupremeChar);
    assert.ok(expSupDerived.powerScore > computeDerivedStats(normalChar).powerScore * 2.5, 'Expanded SSS build applies passiveBonuses & supreme stats');

    // Monte Carlo sanity check across 2000 rolls per pool
    let raceF = 0;
    let raceHigh = 0;
    let originF = 0;
    let originHigh = 0;
    let bgF = 0;
    let bgHigh = 0;
    let sysF = 0;
    let sysHigh = 0;
    let talF = 0;
    let talHigh = 0;
    for (let i = 0; i < 2000; i++) {
      const rr = RACES[rollRandomRace()].rank;
      if (rr === 'F') raceF++;
      if (rr === 'S' || rr === 'SSS') raceHigh++;

      const or = rollRandomOrigin().rank;
      if (or === 'F') originF++;
      if (or === 'S' || or === 'SSS') originHigh++;

      const br = rollRandomBackground().rank;
      if (br === 'F') bgF++;
      if (br === 'S' || br === 'SSS') bgHigh++;

      const sr = rollRandomSystem().rank;
      if (sr === 'F') sysF++;
      if (sr === 'S' || sr === 'SSS') sysHigh++;

      const tals = rollRandomTalents(3);
      assert.equal(new Set(tals.map((t) => t.id)).size, 3, 'rollRandomTalents(3) produces 3 unique talents');
      for (const t of tals) {
        const rk = getTalentRank(t);
        if (rk === 'F') talF++;
        if (rk === 'S' || rk === 'SSS') talHigh++;
      }
    }
    assert.ok(raceF > raceHigh * 5, `Race F rolls (${raceF}) vastly exceed S+SSS (${raceHigh})`);
    assert.ok(originF > originHigh * 5, `Origin F rolls (${originF}) vastly exceed S+SSS (${originHigh})`);
    assert.ok(bgF > bgHigh * 5, `Background F rolls (${bgF}) vastly exceed S+SSS (${bgHigh})`);
    assert.ok(sysF > sysHigh * 5, `System F rolls (${sysF}) vastly exceed S+SSS (${sysHigh})`);
    assert.ok(talF > talHigh * 5, `Talent F rolls (${talF}) vastly exceed S+SSS (${talHigh})`);

    // Worst-case full Tier F "Phe Vat" build must remain playable & finite
    const fullFlawedChar = buildNewCharacterState({
      id: 'smoke_full_flawed',
      name: 'Phế Vật Toàn Tập',
      avatar: { cloakColor: '#64748b', trimColor: '#94a3b8', auraColor: '#94a3b8' },
      coinRolls: STAT_KEYS.map((stat) => ({
        stat,
        coins: Array(10).fill('yin') as Array<'yin'>,
        total: 6,
        supremeCount: 0,
        darkCount: 0,
      })),
      talents: ['kinh_mach_tac_nghen', 'tay_run_cam_kiem', 'the_chat_giay_mong'],
      systemId: 'procrastinator',
      raceId: 'mortal_cripple',
      originId: 'an_may_dau_duong',
      gender: 'female',
      age: 16,
      backgroundId: 'bg_bedridden_sick',
    });
    const flawedDerived = computeDerivedStats(fullFlawedChar);
    assert.ok(Number.isFinite(flawedDerived.maxHp) && flawedDerived.maxHp >= 60, 'Full Tier F maxHp stays above floor');
    assert.ok(Number.isFinite(flawedDerived.physAtk) && flawedDerived.physAtk >= 6, 'Full Tier F physAtk stays above floor');
    assert.ok(Number.isFinite(flawedDerived.hpRegen) && flawedDerived.hpRegen > 0, 'Full Tier F hpRegen stays positive');
    assert.ok(Number.isFinite(flawedDerived.mpRegen) && flawedDerived.mpRegen > 0, 'Full Tier F mpRegen stays positive');

    // 15. Life-skill Capability Gating (Fishing, Forging, Alchemy, Farming, Pets)
    const neutralChar = buildNewCharacterState({
      id: 'smoke_neutral_cap',
      name: 'Kiếm Tu Thuần Túy',
      avatar: { cloakColor: '#3b82f6', trimColor: '#fbbf24', auraColor: '#38bdf8' },
      coinRolls: baseRoll,
      talents: ['suc_trau'],
      systemId: 'sword_spirit',
      raceId: 'human',
      originId: 'an_may_dau_duong',
      gender: 'male',
      age: 20,
      backgroundId: 'bg_orphan_alley',
    });
    // Verify Progression & Capability-Gated Feature Unlocks (Quest / Fate / Innate Affinity)
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'tool_fishing_rod'), 'Neutral char does not start with fishing rod');
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'tool_smith_hammer'), 'Neutral char does not start with smith hammer');
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'tool_alchemy_cauldron'), 'Neutral char does not start with alchemy cauldron');
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'tool_farm_hoe'), 'Neutral char does not start with farm hoe');
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'orb_basic'), 'Neutral char does not start with capture orbs');
    assert.ok(!neutralChar.inventory.some((i) => i.templateId === 'book_appraisal'), 'Neutral char does not start with appraisal book');

    const strippedChar = { ...neutralChar, inventory: [] };
    const neutralCaps = getCharacterCapabilities(strippedChar);
    assert.equal(neutralCaps.fishing.unlocked, false);
    assert.equal(neutralCaps.forging.unlocked, false);
    assert.equal(neutralCaps.alchemy.unlocked, false);
    assert.equal(neutralCaps.farming.unlocked, false);
    assert.equal(neutralCaps.pets.unlocked, false);
    assert.equal(neutralCaps.appraisal.unlocked, false);
    assert.equal(canAccessModal(neutralChar, 'fishing').allowed, false);
    assert.equal(canAccessModal(neutralChar, 'craft').allowed, false);
    assert.equal(canAccessModal(neutralChar, 'farm').allowed, false);
    assert.equal(canAccessModal(neutralChar, 'pets').allowed, false);
    assert.equal(canAccessModal(neutralChar, 'market').allowed, true);

    // Structured 6-Chapter Progression & Serendipity Fate checks
    assert.equal(PROGRESSION_MILESTONES.length, 8, 'Expected 8 progression milestones');
    for (const fid of ALL_FEATURE_UNLOCK_IDS) {
      assert.equal(isFeatureUnlocked(strippedChar, fid), false, `Neutral Lv.1 starts with ${fid} locked`);
    }
    assert.equal(isDepthTierUnlocked(strippedChar, 'tutorial').unlocked, true, 'Near-town depth unlocked at Lv.1');
    assert.equal(isDepthTierUnlocked(strippedChar, 'outskirts').unlocked, false, 'Outskirts locked at Lv.1');
    assert.equal(isDepthTierUnlocked({ ...strippedChar, kills: 12 }, 'outskirts').unlocked, true, 'Outskirts unlocks at 12 kills');
    assert.equal(getMilestoneStatus(strippedChar, 'ms_autopilot').ready, false);
    assert.equal(getMilestoneStatus({ ...strippedChar, kills: 6 }, 'ms_autopilot').ready, true, 'Auto-Pilot unlocks at 6 kills');
    assert.equal(getMilestoneStatus({ ...strippedChar, kills: 4 }, 'ms_fishing').ready, false, 'Fishing needs allocated stat too');
    assert.equal(
      getMilestoneStatus({ ...strippedChar, kills: 4, allocatedStats: { ...strippedChar.allocatedStats, atk: 1 } }, 'ms_fishing').ready,
      true,
      'Fishing milestone ready at 4 kills + 1 stat point'
    );
    const fateHit = rollSerendipityFate(strippedChar, () => 0.01);
    assert.ok(fateHit && fateHit.milestone.id, 'Low RNG roll triggers serendipity fate for locked feature');
    const allUnlockedChar = {
      ...strippedChar,
      progression: { unlockedFeatures: [...ALL_FEATURE_UNLOCK_IDS], claimedMilestoneIds: [], discoveredFateIds: [] },
    };
    assert.equal(rollSerendipityFate(allUnlockedChar, () => 0.01), null, 'No fate triggers once all features unlocked');

    const appraisalBookChar = {
      ...strippedChar,
      inventory: [createStaticItem('book_appraisal', 1)],
    };
    assert.equal(getCharacterCapabilities(appraisalBookChar).appraisal.unlocked, true);

    const rodChar = {
      ...strippedChar,
      inventory: [createStaticItem('tool_fishing_rod', 1)],
    };
    assert.equal(getCharacterCapabilities(rodChar).fishing.unlocked, true);
    assert.equal(canAccessModal(rodChar, 'fishing').allowed, true);
    assert.equal(getCharacterCapabilities(rodChar).forging.unlocked, false);

    const smithChar = { ...strippedChar, talents: ['tay_vang_ren_do'] };
    assert.equal(getCharacterCapabilities(smithChar).forging.unlocked, true);
    assert.equal(canAccessModal(smithChar, 'craft').allowed, true);
    assert.equal(getCharacterCapabilities(smithChar).alchemy.unlocked, false);

    const farmerChar = { ...strippedChar, unlockedProfessions: ['botanist' as const] };
    assert.equal(getCharacterCapabilities(farmerChar).farming.unlocked, true);
    assert.equal(canAccessModal(farmerChar, 'farm').allowed, true);

    const anglerStartChar = buildNewCharacterState({
      id: 'smoke_angler_cap',
      name: 'Ngư Ông Bản Mệnh',
      avatar: { cloakColor: '#0284c7', trimColor: '#38bdf8', auraColor: '#22d3ee' },
      coinRolls: baseRoll,
      talents: ['suc_trau'],
      systemId: 'river_angler_sys',
      raceId: 'human',
      originId: 'an_may_dau_duong',
      gender: 'male',
      age: 24,
      backgroundId: 'bg_orphan_alley',
    });
    assert.ok(anglerStartChar.inventory.some((i) => i.templateId === 'tool_fishing_rod'), 'Angler system starts with fishing rod');
    assert.equal(getCharacterCapabilities(anglerStartChar).fishing.unlocked, true);
    assert.equal(canAccessModal(neutralChar, 'fishing', true).allowed, true, 'Admin God Mode bypass unlocks all modals');

    // Verify In-World NPC & Matching-Profession Player Proximity Gate
    const hubStations = HUB_STATIONS.map((s) => ({ id: s.id, label: s.label, x: s.x, y: s.y, radius: s.radius }));
    const farState = evaluateNearbyServices({
      playerX: 4000,
      playerY: 4000,
      zone: 'open_world',
      selfCharId: 'me_1',
      stations: [],
      onlinePlayers: [],
    });
    assert.equal(canAccessWorldService('craft', farState, false).allowed, false, 'Cannot craft far from NPC/Blacksmith');
    assert.equal(canAccessWorldService('guild', farState, false).allowed, false, 'Cannot take quests far from Guild NPC');
    assert.equal(canAccessWorldService('mentor', farState, false).allowed, false, 'Cannot learn skills far from Mentor NPC');

    const nearMentorState = evaluateNearbyServices({
      playerX: 3000,
      playerY: 1480,
      zone: 'hub',
      selfCharId: 'me_1',
      stations: hubStations,
      onlinePlayers: [],
    });
    const mentorAccess = canAccessWorldService('mentor', nearMentorState, false);
    assert.equal(mentorAccess.allowed, true, 'Near Hub Mentor NPC unlocks learning skills & professions');
    assert.equal(nearMentorState.services.mentor?.sourceKind, 'npc');

    const nearSmithPlayerState = evaluateNearbyServices({
      playerX: 3000,
      playerY: 3000,
      zone: 'open_world',
      selfCharId: 'me_1',
      stations: [],
      onlinePlayers: [
        {
          charId: 'smith_peer',
          name: 'Lò Rèn Trương',
          level: 8,
          systemId: 'forge_god',
          powerScore: 500,
          zone: 'open_world',
          x: 3040,
          y: 3020,
          cloakColor: '#fb923c',
          inPvp: false,
          unlockedProfessions: ['blacksmith'],
        },
      ],
    });
    assert.equal(canAccessWorldService('craft', nearSmithPlayerState, false).allowed, true, 'Nearby Blacksmith player unlocks crafting');
    assert.equal(
      canAccessWorldService('mentor', nearSmithPlayerState, false, 'blacksmith').allowed,
      true,
      'Nearby Blacksmith player unlocks mentoring Blacksmith profession'
    );
    assert.equal(canAccessWorldService('guild', nearSmithPlayerState, false).allowed, false, 'Nearby Blacksmith player does not unlock Guild NPC');

    // Map can always be opened; teleport still requires Portal
    assert.equal(PROXIMITY_GATED_MODALS.has('rift'), false, 'Map [B] must open anywhere');
    assert.equal(canAccessWorldService('rift', farState, false).allowed, false, 'Teleport still requires Portal');

    // Strict economy helpers
    assert.equal(ECONOMY_CONFIG.STARTER_BASE_GOLD, 25);
    assert.equal(getNpcBuyPrice(100, 1), 145);
    assert.equal(getNpcSellPrice(100, 1), 35);
    assert.equal(getAuctionListingFee(100), 10);
    assert.equal(getAuctionSellerProceeds(100).proceeds, 85);
    assert.ok(getDungeonEntryFee('SSS') > getDungeonEntryFee('F'));
    const ss = formatSpiritStones(102500).breakdown;
    assert.ok(ss.includes('Thượng') && ss.includes('Trung') && ss.includes('Hạ'), 'Spirit stone breakdown');

    // Auto-Pilot decision engine checks
    const apChar = buildNewCharacterState({
      id: 'smoke_autopilot_bot',
      name: 'BotTester',
      systemId: SYSTEMS[0].id,
      avatar: { cloakColor: '#3b82f6', trimColor: '#d4a853', auraColor: '#38bdf8' },
      coinRolls: baseRoll,
      talents: [],
    });
    const apDerived = computeDerivedStats(apChar);
    apChar.hp = Math.round(apDerived.maxHp * 0.4);
    apChar.mp = apDerived.maxMp;
    assert.equal(
      decideAutoPilotAction({
        config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true },
        char: apChar,
        derived: apDerived,
        enemies: [],
        skillTurnCds: [0, 0, 0, 0],
        systemTurnCd: 0,
        hpPotCount: 0,
        mpPotCount: 0,
        inPvp: false,
        inDungeon: false,
      }).kind,
      'idle',
      'Strict anti-AFK: Auto-Pilot stays idle out of combat even at low HP'
    );

    apChar.hp = apDerived.maxHp;
    assert.equal(
      decideAutoPilotAction({
        config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true },
        char: apChar,
        derived: apDerived,
        enemies: [],
        skillTurnCds: [0, 0, 0, 0],
        systemTurnCd: 0,
        hpPotCount: 0,
        mpPotCount: 0,
        inPvp: false,
        inDungeon: false,
      }).kind,
      'idle',
      'Strict anti-AFK: Auto-Pilot never auto-explores'
    );
    assert.equal(
      decideAutoPilotAction({
        config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, challengeBoss: true },
        char: apChar,
        derived: apDerived,
        enemies: [],
        skillTurnCds: [0, 0, 0, 0],
        systemTurnCd: 0,
        hpPotCount: 0,
        mpPotCount: 0,
        inPvp: false,
        inDungeon: false,
      }).kind,
      'idle',
      'Strict anti-AFK: Auto-Pilot never auto-challenges boss'
    );

    const apEnemy = rollWildEncounter('open_world', WILD_DEPTH_TIERS[0], 1, false, () => 0.1).enemies![0];
    apChar.hp = Math.round(apDerived.maxHp * 0.2);
    assert.equal(
      decideAutoPilotAction({
        config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true },
        char: apChar,
        derived: apDerived,
        enemies: [apEnemy],
        skillTurnCds: [0, 0, 0, 0],
        systemTurnCd: 0,
        hpPotCount: 2,
        mpPotCount: 0,
        inPvp: false,
        inDungeon: false,
      }).kind,
      'potion_hp',
      'Auto-Pilot uses HP potion when HP < 35%'
    );
    const fleeDecision = decideAutoPilotAction({
      config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoFleeLowHp: true },
      char: apChar,
      derived: apDerived,
      enemies: [apEnemy],
      skillTurnCds: [0, 0, 0, 0],
      systemTurnCd: 0,
      hpPotCount: 0,
      mpPotCount: 0,
      inPvp: false,
      inDungeon: false,
    });
    assert.equal(fleeDecision.kind, 'command');
    assert.equal(fleeDecision.command, 'flee', 'Auto-Pilot flees at critical HP when no potion');
    const defendDecision = decideAutoPilotAction({
      config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoFleeLowHp: false },
      char: apChar,
      derived: apDerived,
      enemies: [apEnemy],
      skillTurnCds: [0, 0, 0, 0],
      systemTurnCd: 0,
      hpPotCount: 0,
      mpPotCount: 0,
      inPvp: false,
      inDungeon: false,
    });
    assert.equal(defendDecision.kind, 'command');
    assert.equal(defendDecision.command, 'defend', 'Auto-Pilot defends at critical HP when autoFleeLowHp is off');

    apChar.hp = apDerived.maxHp;
    const lowCapEnemy = { ...apEnemy, hp: Math.max(1, Math.round(apEnemy.maxHp * 0.2)), captureBaseRate: 0.55 };
    const capDecision = decideAutoPilotAction({
      config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoCapture: true },
      char: apChar,
      derived: apDerived,
      enemies: [lowCapEnemy],
      skillTurnCds: [0, 0, 0, 0],
      systemTurnCd: 0,
      hpPotCount: 0,
      mpPotCount: 0,
      inPvp: false,
      inDungeon: false,
    });
    assert.equal(capDecision.kind, 'command');
    assert.equal(capDecision.command, 'capture', 'Auto-Pilot captures weak enemy when autoCapture is enabled');

    apChar.isDead = true;
    assert.equal(
      decideAutoPilotAction({
        config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true },
        char: apChar,
        derived: apDerived,
        enemies: [apEnemy],
        skillTurnCds: [0, 0, 0, 0],
        systemTurnCd: 0,
        hpPotCount: 0,
        mpPotCount: 0,
        inPvp: false,
        inDungeon: false,
      }).kind,
      'idle',
      'Auto-Pilot stops when character is dead'
    );

    // Realistic Fishing (Rod + Bait / Lure + Zone water)
    const lakeLoc = getFishingLocationForZone('open_world');
    const volcanoLoc = getFishingLocationForZone('volcano');
    assert.equal(lakeLoc.canFish, true, 'Open world allows fishing');
    assert.equal(volcanoLoc.canFish, false, 'Volcano blocks fishing');
    assert.equal(FISHING_LURES.length, 4, '4 lure tiers defined');
    assert.equal(
      validateFishingCast({ hasRod: false, mode: 'bait', baitCount: 5, lureCount: 0, location: lakeLoc, spotId: 'spot_hub_lake', charLevel: 1, spotMinLevel: 1, quickMode: false }).ok,
      false,
      'Rejects fishing without rod'
    );
    assert.equal(
      validateFishingCast({ hasRod: true, mode: 'bait', baitCount: 0, lureCount: 0, location: lakeLoc, spotId: 'spot_hub_lake', charLevel: 1, spotMinLevel: 1, quickMode: false }).ok,
      false,
      'Rejects bait mode with 0 bait'
    );
    assert.equal(
      validateFishingCast({ hasRod: true, mode: 'lure', baitCount: 0, lureCount: 1, location: lakeLoc, spotId: 'spot_hub_lake', charLevel: 1, spotMinLevel: 1, quickMode: true }).ok,
      false,
      'Rejects quick cast in lure mode'
    );
    assert.equal(
      validateFishingCast({ hasRod: true, mode: 'lure', baitCount: 0, lureCount: 1, location: volcanoLoc, spotId: 'spot_hub_lake', charLevel: 1, spotMinLevel: 1, quickMode: false }).ok,
      false,
      'Rejects lure fishing in dry volcano zone'
    );
    assert.equal(
      validateFishingCast({ hasRod: true, mode: 'lure', baitCount: 0, lureCount: 1, location: lakeLoc, spotId: 'spot_hub_lake', charLevel: 1, spotMinLevel: 1, quickMode: false }).ok,
      true,
      'Allows manual lure cast at lake'
    );
    const lureCatch = rollFishingCatch({ spotId: 'spot_ocean', rodRank: 'A', lureId: 'lure_crank', luk: 20, manualBonus: true });
    assert.ok((lureCatch.fishItem.weightKg ?? 0) > 0, 'Lure fishing catch returns valid fish');

    // Realistic Pet Hunger & Feeding
    const testPet = {
      uid: 'pet_test_1',
      speciesId: 'slime_linh_khi',
      name: 'Slime Test',
      originalName: 'Slime Test',
      rarity: 'common' as const,
      rank: 'D' as const,
      level: 1,
      exp: 0,
      hp: 100,
      maxHp: 100,
      atk: 20,
      def: 10,
      speed: 120,
      loyalty: 75,
      evolutionStage: 1,
      personality: 'Tham Ăn' as const,
      specialSkill: 'Phun Nhớt',
      color: '#4ade80',
      active: true,
      hunger: 85,
    };
    assert.equal(getPetHungerStatus(testPet).atkMult, 1.1, 'Full pet gets +10% ATK');
    assert.equal(getPetHungerStatus({ ...testPet, hunger: 50 }).atkMult, 1.0, 'Normal pet gets 1.0x ATK');
    assert.equal(getPetHungerStatus({ ...testPet, hunger: 20 }).atkMult, 0.75, 'Hungry pet gets -25% ATK');
    assert.equal(getPetHungerStatus({ ...testPet, hunger: 0 }).atkMult, 0, 'Starving pet refuses to fight');
    const drainedPet = drainPetHunger(testPet, 2);
    assert.equal(drainedPet.hunger, 75, 'Glutton pet loses 5 hunger/turn');
    const fed = applyFeedPet({ ...testPet, hunger: 30 }, { hungerGain: 45, expGain: 70, loyaltyGain: 8, healPct: 0.35 });
    assert.equal(fed.pet.hunger, 75, 'Feeding restores hunger');
    assert.equal(fed.leveled, true, 'Feeding grants EXP & levels up');

    // Starving pet deals 0 damage in combat
    apChar.isDead = false;
    apChar.pets = [{ ...testPet, hunger: 0 }];
    const starveTurn = resolveEnemyAndPetTurn({
      char: apChar,
      derived: apDerived,
      enemies: [{ ...apEnemy, hp: 500, maxHp: 500 }],
      defendBuff: false,
      shieldHp: 0,
      isNight: false,
    });
    assert.ok(starveTurn.summaryLines.some((l) => l.includes('đói lả')), 'Combat warns when pet is starving');
    assert.equal(starveTurn.enemies[0].hp, 500, 'Starving pet deals 0 damage');

    // Realistic Farming (Soil + Climate + Seed + Hoe)
    assert.equal(evaluatePlantingSuitability({ seedId: 'seed_linh_thao', plotIndex: 0, currentZone: 'open_world', hasSeedInBag: false, hasHoe: true }).allowed, false, 'Blocks without seed');
    assert.equal(evaluatePlantingSuitability({ seedId: 'seed_linh_thao', plotIndex: 0, currentZone: 'open_world', hasSeedInBag: true, hasHoe: false }).allowed, false, 'Blocks without hoe');
    assert.equal(evaluatePlantingSuitability({ seedId: 'seed_bang_tuyet_lien', plotIndex: 8, currentZone: 'open_world', hasSeedInBag: true, hasHoe: true }).allowed, false, 'Blocks frost lotus on volcanic soil');
    const frostIdeal = evaluatePlantingSuitability({ seedId: 'seed_bang_tuyet_lien', plotIndex: 10, currentZone: 'glacier', hasSeedInBag: true, hasHoe: true });
    assert.equal(frostIdeal.allowed, true, 'Allows frost lotus on frost crystal soil');
    assert.equal(frostIdeal.speedMult, 1.25, 'Glacier climate gives +25% speed');

    // Coherent 3-Tier Currency helpers
    const split = splitSpiritStones(102500);
    assert.equal(split.thuong, 1);
    assert.equal(split.trung, 2);
    assert.equal(split.ha, 500);
    assert.equal(getFarmPlotUnlockFee(6), 180);
    assert.equal(getFarmPlotUnlockFee(9), 320);
    assert.equal(getFarmPlotUnlockFee(14), 550);

    // Injury penalties (fracture / infection / pain)
    const injChar = {
      ...apChar,
      survival: {
        ...ensureCalendarSurvival(apChar.survival),
        fracture: true,
        infectionLevel: 40,
        painLevel: 30,
        bleedSeverity: 0,
        bandagedUntil: 0,
      },
    };
    const inj = getPlayerInjuryPenalties(injChar);
    assert.equal(inj.fleePenaltyPct, 30, 'Fracture applies -30% flee penalty');
    assert.equal(inj.dodgePenaltyPct, 12, 'Fracture applies -12% dodge penalty');
    assert.equal(inj.hitPenaltyPct, 15, 'Infection applies -15% hit penalty');
    assert.equal(inj.atkMult, 0.88, 'Pain applies -12% ATK multiplier');

    // Daily 50 auto-fish limit & next-day reset
    assert.equal(getDailyAutoFishStatus(undefined).remaining, MAX_DAILY_AUTO_FISH, 'Fresh fishing gets 50 auto attempts');
    const todaySt = getDailyAutoFishStatus({
      dailyAutoDate: getLocalDayKey(),
      dailyAutoCount: 50,
    });
    assert.equal(todaySt.remaining, 0, 'Exhausted today auto-fish returns 0 remaining');
    const oldDaySt = getDailyAutoFishStatus({
      dailyAutoDate: '2020-01-01',
      dailyAutoCount: 50,
    });
    assert.equal(oldDaySt.remaining, MAX_DAILY_AUTO_FISH, 'Different date resets daily auto-fish cap');

    // Modular Auto-Pilot decisions
    const baseCtx = {
      char: apChar,
      derived: apDerived,
      enemies: [],
      skillTurnCds: [0, 0, 0, 0] as [number, number, number, number],
      systemTurnCd: 0,
      hpPotCount: 2,
      mpPotCount: 2,
      inPvp: false,
      inDungeon: false,
    };
    apChar.hp = apDerived.maxHp;
    apChar.mp = apDerived.maxMp;
    apChar.stamina = apDerived.maxStamina || 100;
    assert.equal(
      decideAutoPilotAction({ ...baseCtx, config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoCombat: false, autoFarm: true }, hasFarmWork: true }).kind,
      'idle',
      'Strict anti-AFK: never auto-farms'
    );
    assert.equal(
      decideAutoPilotAction({ ...baseCtx, config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoCombat: false, autoFish: true }, canAutoFish: true }).kind,
      'idle',
      'Strict anti-AFK: never auto-fishes'
    );
    assert.equal(
      decideAutoPilotAction({ ...baseCtx, config: { ...DEFAULT_AUTO_PILOT_CONFIG, enabled: true, autoCombat: false, autoTrade: true }, hasTradeItems: true }).kind,
      'idle',
      'Strict anti-AFK: never auto-trades'
    );
    assert.equal(getFarmPlotUnlockFee(0), 80, 'First farm plot costs 80 LT');
    assert.ok(Object.keys(CITADELS_BY_ZONE).length >= 16, 'All 16 zones have a Citadel definition');
    assert.ok(getCitadelForZone('volcano').exclusiveMonsters.length >= 2, 'Volcano Citadel has exclusive monsters');
    const weakWin = estimateAutoCombatWinChance({
      char: { ...apChar, hp: 900 },
      derived: { ...apDerived, maxHp: 900, physAtk: 140, defense: 60 },
      enemies: [{ ...apEnemy, hp: 60, maxHp: 60, atk: 8, def: 2 }],
      config: DEFAULT_AUTO_PILOT_CONFIG,
      hpPotCount: 3,
    });
    const hardWin = estimateAutoCombatWinChance({
      char: { ...apChar, hp: 100 },
      derived: { ...apDerived, maxHp: 200, physAtk: 20, defense: 5 },
      enemies: [{ ...apEnemy, hp: 2500, maxHp: 2500, atk: 140, def: 40 }],
      config: DEFAULT_AUTO_PILOT_CONFIG,
      hpPotCount: 0,
    });
    assert.ok(weakWin.winChancePct >= 75, `Weak enemy win chance should be high (got ${weakWin.winChancePct}%)`);
    assert.ok(hardWin.winChancePct <= 25, `Overwhelming boss win chance should be low (got ${hardWin.winChancePct}%)`);

    // Regional daily stock isolation across zones
    const stockItemId = 'pot_hp_small';
    const zABefore = getRegionalRemainingStock('forest', stockItemId);
    const zBBefore = getRegionalRemainingStock('glacier', stockItemId);
    assert.ok(zABefore.remaining >= 2, 'Forest has daily stock');
    const consumed = consumeRegionalStock('forest', stockItemId, 2);
    assert.equal(consumed.ok, true, 'Consuming 2 in forest succeeds');
    assert.equal(consumed.remaining, zABefore.remaining - 2, 'Consume returns updated remaining stock');
    assert.equal(getRegionalRemainingStock('forest', stockItemId).remaining, zABefore.remaining - 2, 'Forest stock decremented');
    assert.equal(getRegionalRemainingStock('glacier', stockItemId).remaining, zBBefore.remaining, 'Glacier stock unaffected');

    // Step-by-step beginner guide integrity (8 parts)
    assert.equal(BEGINNER_GUIDE_STEPS.length, 8, 'Expected 8 beginner guide parts');
    for (const st of BEGINNER_GUIDE_STEPS) {
      assert.ok(st.title.trim().length > 0 && st.summary.trim().length > 0 && st.bullets.length >= 3, `Guide part ${st.part} complete`);
    }

    // Playtest audit fixes verification
    for (const cat of ['consumable', 'material', 'bait', 'seed']) {
      const base = 14;
      const buyP = getNpcBuyPrice(base, 1.0);
      const sellHot = getBlackMarketSellUnitPrice({ basePrice: base, category: cat }, true, 1.35);
      assert.ok(sellHot < buyP, `No arbitrage for ${cat}: sell ${sellHot} must be < buy ${buyP}`);
    }
    assert.equal(getSkillLearnRequirement('SSS').minLevel, 150, 'SSS skill requires Lv.150');
    assert.ok(getSkillLearnRequirement('SSS').gold > getSkillLearnRequirement('F').gold * 50, 'SSS skill scaled much higher than F');
    // Verify new gameplay upgrades: Citadel scaling, Perfect Parry counter, Realm Hazards, F-rank comeback
    const citBoss = spawnCitadelBossEncounter('open_world', 12);
    assert.ok(citBoss.maxHp >= 1500 && citBoss.isCitadelExclusive, 'Citadel boss scaled robustly');
    const parryTurn = resolveEnemyAndPetTurn({
      char: { ...apChar, currentZone: 'open_world' },
      derived: { ...apDerived, defense: 40, physAtk: 60, dodgeRate: 0 },
      enemies: [{ ...apEnemy, atk: 45, intent: 'heavy', intentMult: 1.45, hp: 500, maxHp: 500 }],
      defendBuff: true,
      shieldHp: 0,
      isNight: false,
      rng: () => 0.99,
    });
    assert.ok(
      parryTurn.rolls.some((r) => r.label === 'Phản kích hoàn hảo') && parryTurn.enemies[0].hp < 500,
      'Defending a telegraphed heavy hit must trigger Perfect Parry counter damage'
    );
    assert.ok(getZoneEnvironmentHazard('volcano')?.turnHpDrainPct === 0.03, 'Volcano hazard drains HP/turn');
    assert.ok(getZoneEnvironmentHazard('poison_swamp')?.accuracyPenaltyPct === 10, 'Poison swamp reduces accuracy');
    assert.equal(getZoneEnvironmentHazard('open_world'), null, 'Open world starter zone has no combat hazard');
    const fChar = { ...apChar, raceId: 'mortal_cripple' as const, systemId: 'debt_curse' as const };
    assert.ok(computeFatedComebackBonus(fChar).stacks >= 2, 'F-rank starts grant bounded Nghịch Thiên Cải Mệnh bonus');

    // Verify 6 specialized classes & cross-feature co-op synergies
    assert.equal(COMBAT_CLASSES.length, 6, 'Expected 6 specialized combat classes');
    assert.equal(EXPEDITIONS.length, 5, 'Expected 5 co-op expeditions');
    const baseD = computeDerivedStats({ ...apChar, classId: null });
    const tankD = computeDerivedStats({ ...apChar, classId: 'iron_guardian' });
    assert.ok(tankD.maxHp > baseD.maxHp && tankD.defense > baseD.defense, 'Guardian class boosts HP and DEF');
    const syn = computeCoopSynergy(['iron_guardian', 'spirit_healer', 'sword_vanguard'], ['alchemist', 'blacksmith']);
    assert.ok(
      syn.activeSynergies.some((s) => s.id === 'combo_immortal') &&
        syn.activeSynergies.some((s) => s.id === 'combo_harmony') &&
        syn.activeSynergies.some((s) => s.id === 'prof_alchemist'),
      'Co-op class + profession synergies activate cleanly'
    );

    // Full 2-player multiplayer HTTP Expedition lifecycle test
    const u1 = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: `exp_p1_${Date.now()}`, password: 'password123' }),
    }).then((r) => r.json()) as { token: string };
    const u2 = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: `exp_p2_${Date.now()}`, password: 'password123' }),
    }).then((r) => r.json()) as { token: string };
    const c1 = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({
        name: `KiemExp1_${Math.floor(Math.random() * 9999)}`,
        avatar: { cloakColor: '#2563eb', trimColor: '#d4a853', auraColor: '#38bdf8' },
        coinRolls: rollAllStatsWithCoins().rolls,
        talents: ['suc_trau'],
        systemId: 'signin',
      }),
    }).then((r) => r.json()) as { id: string };
    const c2 = await fetch(`${base}/api/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({
        name: `DanYExp2_${Math.floor(Math.random() * 9999)}`,
        avatar: { cloakColor: '#16a34a', trimColor: '#d4a853', auraColor: '#4ade80' },
        coinRolls: rollAllStatsWithCoins().rolls,
        talents: ['suc_trau'],
        systemId: 'signin',
      }),
    }).then((r) => r.json()) as { id: string };
    const createdRoom = await fetch(`${base}/api/expeditions/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ charId: c1.id, expeditionId: 'exp_frontier', classId: 'sword_vanguard' }),
    }).then((r) => r.json()) as { room: { id: string; status: string } };
    assert.equal(createdRoom.room.status, 'recruiting');
    const joinedRoom = await fetch(`${base}/api/expeditions/${createdRoom.room.id}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({ charId: c2.id, classId: 'spirit_healer' }),
    }).then((r) => r.json()) as { room: { members: unknown[] } };
    assert.equal(joinedRoom.room.members.length, 2);
    await fetch(`${base}/api/expeditions/${createdRoom.room.id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ charId: c1.id }),
    });
    let curStatus = 'in_progress';
    for (let turn = 0; turn < 160 && curStatus === 'in_progress'; turn++) {
      const act = turn % 8 === 0 ? 'role_skill' : turn % 8 === 1 ? 'supply_share' : 'attack';
      const who = turn % 2 === 0 ? { tok: u1.token, id: c1.id } : { tok: u2.token, id: c2.id };
      const res = await fetch(`${base}/api/expeditions/${createdRoom.room.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${who.tok}` },
        body: JSON.stringify({ charId: who.id, action: act }),
      });
      if (res.ok) {
        const json = await res.json() as { room: { status: string } };
        curStatus = json.room.status;
      }
    }
    assert.equal(curStatus, 'completed', '2-player expedition must clear all 3 stages');
    const expClaim1 = await fetch(`${base}/api/expeditions/${createdRoom.room.id}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ charId: c1.id }),
    });
    assert.equal(expClaim1.status, 200, 'Player 1 claims reward');
    const expDupClaim = await fetch(`${base}/api/expeditions/${createdRoom.room.id}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ charId: c1.id }),
    });
    assert.equal(expDupClaim.status, 400, 'Duplicate claim must be rejected');
    const expClaim2 = await fetch(`${base}/api/expeditions/${createdRoom.room.id}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({ charId: c2.id }),
    });
    assert.equal(expClaim2.status, 200, 'Player 2 claims reward');
    for (let i = 0; i < 40; i++) {
      const fb = rollRandomCharacterBio('female');
      assert.ok(!/(Cậu Bé|Thiếu Gia)/i.test(fb.backgroundTitle), `Female cannot get male title: ${fb.backgroundTitle}`);
    }
    // Playstyles, road events and duel rules
    for (const sys of SYSTEMS) assert.ok(hasExplicitPlaystyle(sys.id), `System ${sys.id} needs a playstyle`);
    for (const id of listWildEventItemIds()) assert.equal(createStaticItem(id, 1).templateId, id, `Road event item ${id} must exist`);
    assert.equal(new Set(WILD_EVENTS.map((e) => e.id)).size, WILD_EVENTS.length);
    for (const e of WILD_EVENTS) {
      assert.ok(e.choices.length >= 2, `${e.id} needs real choices`);
      assert.ok(e.choices.some((c) => !c.costGold && !c.costItem) , `${e.id} must always offer a free way out`);
      for (const c of e.choices) {
        assert.ok(c.chance === undefined || c.bad, `${e.id}/${c.id} can fail but has no failure text`);
        const out = resolveWildChoice(apChar, e, c, 1);
        assert.equal(out.story.recent.at(-1), e.id);
        assert.ok((getChoiceChance(apChar, c) ?? 50) >= 10 && getChoiceBlock(apChar, c) !== undefined);
      }
    }
    for (let i = 0; i < 100; i++) {
      assert.ok(!pickWildEvent({ ...apChar, wildStory: undefined }, () => i / 100).needFlag, 'Follow-ups need their flag');
    }
    const slowBoss = resolvePlayerCommand({
      command: 'basic_attack', char: apChar, derived: apDerived, targetUid: apEnemy.uid, stamina: 100, isOverloaded: false, rng: () => 0.5,
      enemies: [{ ...apEnemy, hp: 1e6, maxHp: 1e6, intent: 'attack', statuses: [{ kind: 'slow', turns: 2, potency: 1 }] }],
    });
    assert.ok(slowBoss.didCrit && !slowBoss.enemies[0].statuses.some((st) => st.kind === 'slow'), 'Slow guarantees a crit and is consumed');
    const charging = resolvePlayerCommand({
      command: 'basic_attack', char: apChar, derived: apDerived, targetUid: apEnemy.uid, stamina: 100, isOverloaded: false, rng: () => 0.2,
      enemies: [{ ...apEnemy, hp: 1e6, maxHp: 1e6, intent: 'attack', bossKit: 'eruption', chargeTurns: 2, barrier: 1, barrierMax: 1, statuses: [] }],
    });
    assert.equal(charging.enemies[0].chargeTurns, 0, 'Breaking the barrier interrupts the charge');
    const dummy = (id: string): DuelFighter => ({
      charId: id, name: id, level: 1, systemId: 'signin', playstyle: '', hp: 1000, maxHp: 1000, mp: 100, maxMp: 100,
      atk: 50, def: 20, speed: id === 'a' ? 20 : 10, critPct: 5, skills: [], timeouts: 0, damageDealt: 0,
    });
    const duel = (x: 'quick' | 'charge' | 'guard', y: 'quick' | 'charge' | 'guard') => resolveDuelRound([dummy('a'), dummy('b')], [x, y], () => 0.5).fighters;
    const qc = duel('quick', 'charge');
    const cg = duel('charge', 'guard');
    const gq = duel('guard', 'quick');
    for (const [name, f] of [['quick>charge', qc], ['charge>guard', cg], ['guard>quick', gq]] as const) {
      assert.ok(f[0].hp > f[1].hp, `Duel triangle broken: ${name}`);
    }

    const trivialEnemyTurn = resolveEnemyAndPetTurn({
      char: apChar,
      derived: { ...apDerived, defense: 5000, dodgeRate: 0 },
      enemies: [{ ...apEnemy, atk: 5, intent: 'heavy', intentMult: 1.4, hp: 100 }],
      defendBuff: true,
      shieldHp: 0,
      isNight: false,
      rng: () => 0.01,
    });
    assert.equal(trivialEnemyTurn.woundProcs.fracture, false, 'Trivial 1-HP hit must never cause fracture');
    const serendipityCheck = rollSerendipityFate(apChar, () => 0.45);
    assert.equal(serendipityCheck, null, 'Serendipity proc chance capped well below 45%');

    console.log('[SMOKE] ALL CHECKS PASSED SUCCESSFULLY!');
  } finally {
    await srv.stop();
    for (const ext of ['', '-wal', '-shm']) {
      if (fs.existsSync(tempDb + ext)) fs.unlinkSync(tempDb + ext);
    }
  }
}

runSmokeTest().catch((err) => {
  console.error('[SMOKE FAILED]', err);
  process.exit(1);
});
