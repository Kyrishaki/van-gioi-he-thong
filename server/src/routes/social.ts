import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type {
  CityBuildingKey,
  CityMarketListing,
  GuildKind,
  GuildMemberInfo,
  GuildRoleKey,
  CharacterState,
  ItemInstance,
  PartyInfo,
  PlayerCityInfo,
  PlayerGuildInfo,
  RankTier,
  WorldTombstone,
  ZoneId,
} from '../../../shared/types';
import { createStaticItem } from '../../../shared/items';
import { ZONES } from '../../../shared/zones';
import { normalizeName } from '../db';
import { getAuthUser } from './auth';
import type { HubHandle } from '../ws/hub';

interface GuildRow {
  id: string;
  name: string;
  kind: string;
  motto: string;
  leader_char_id: string;
  leader_name: string;
  level: number;
  treasury_gold: number;
  home_zone: string;
  created_at: number;
}

interface GuildMemberRow {
  guild_id: string;
  char_id: string;
  char_name: string;
  role_key: string;
  custom_title: string;
  contribution: number;
  joined_at: number;
}

interface CityRow {
  id: string;
  name: string;
  zone: string;
  x: number;
  y: number;
  is_autonomous: number;
  owner_char_id: string | null;
  owner_name: string;
  guild_id: string | null;
  level: number;
  treasury_gold: number;
  tax_rate: number;
  market_name: string;
  roles_json: string;
  buildings_json: string;
  created_at: number;
}

const VALID_ROLES: GuildRoleKey[] = [
  'leader',
  'vice_leader',
  'elder',
  'merchant_master',
  'city_lord',
  'elite',
  'member',
];

const VALID_BUILDINGS: CityBuildingKey[] = ['market', 'guild_hall', 'forge', 'walls', 'spirit_vein'];

export function createSocialRouter(db: DatabaseSync, hub: HubHandle): Router {
  const router = Router();

  function loadCharOwned(
    charId: string,
    userId: string
  ):
    | { ok: true; row: { id: string; user_id: string; name: string; gold: number; is_dead: number } }
    | { ok: false; error: string; status: 400 | 403 | 404 } {
    const row = db
      .prepare('SELECT id, user_id, name, gold, is_dead FROM characters WHERE id = ?')
      .get(charId) as { id: string; user_id: string; name: string; gold: number; is_dead: number } | undefined;
    if (!row) return { ok: false, error: 'Không tìm thấy nhân vật.', status: 404 };
    if (String(row.user_id) !== 'system_seed' && String(row.user_id) !== userId) {
      return { ok: false, error: 'Nhân vật không thuộc tài khoản của bạn.', status: 403 };
    }
    if (Number(row.is_dead) === 1) {
      return { ok: false, error: 'Nhân vật đã tử vong.', status: 400 };
    }
    return { ok: true, row };
  }

  function hydrateGuild(g: GuildRow): PlayerGuildInfo {
    const mRows = db
      .prepare('SELECT * FROM guild_members WHERE guild_id = ? ORDER BY joined_at ASC')
      .all(g.id) as unknown as GuildMemberRow[];
    const members: GuildMemberInfo[] = mRows.map((m) => ({
      charId: String(m.char_id),
      name: String(m.char_name),
      roleKey: String(m.role_key) as GuildRoleKey,
      customTitle: String(m.custom_title),
      contribution: Number(m.contribution),
      joinedAt: Number(m.joined_at),
    }));
    return {
      id: String(g.id),
      name: String(g.name),
      kind: String(g.kind) as GuildKind,
      motto: String(g.motto),
      leaderCharId: String(g.leader_char_id),
      leaderName: String(g.leader_name),
      level: Number(g.level),
      treasuryGold: Number(g.treasury_gold),
      homeZone: String(g.home_zone) as ZoneId,
      members,
      createdAt: Number(g.created_at),
    };
  }

  function hydrateCity(c: CityRow): PlayerCityInfo {
    let guildName: string | null = null;
    if (c.guild_id) {
      const gr = db.prepare('SELECT name FROM guilds WHERE id = ?').get(c.guild_id) as { name: string } | undefined;
      guildName = gr ? String(gr.name) : null;
    }
    return {
      id: String(c.id),
      name: String(c.name),
      zone: String(c.zone) as ZoneId,
      x: Number(c.x),
      y: Number(c.y),
      isAutonomous: Number(c.is_autonomous) === 1,
      ownerCharId: c.owner_char_id ? String(c.owner_char_id) : null,
      ownerName: String(c.owner_name),
      guildId: c.guild_id ? String(c.guild_id) : null,
      guildName,
      level: Number(c.level),
      treasuryGold: Number(c.treasury_gold),
      taxRate: Number(c.tax_rate),
      marketName: String(c.market_name),
      roles: JSON.parse(String(c.roles_json)) as Record<string, string>,
      buildings: JSON.parse(String(c.buildings_json)) as Record<CityBuildingKey, number>,
      createdAt: Number(c.created_at),
    };
  }

  // === GUILDS / SECTS ===
  router.get('/guilds', (_req, res) => {
    const rows = db.prepare('SELECT * FROM guilds ORDER BY level DESC, created_at DESC').all() as unknown as GuildRow[];
    res.json(rows.map(hydrateGuild));
  });

  router.post('/guilds', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const body = req.body as {
      charId?: string;
      name?: string;
      kind?: GuildKind;
      motto?: string;
      homeZone?: ZoneId;
      leaderTitle?: string;
    };
    const cleanName = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    if (cleanName.length < 3 || cleanName.length > 28) {
      res.status(400).json({ error: 'Tên Bang Hội / Công Hội phải từ 3–28 ký tự.' });
      return;
    }
    if (!body.charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(body.charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }

    const CREATE_COST = 300;
    if (Number(owned.row.gold) < CREATE_COST) {
      res.status(400).json({ error: `Cần ${CREATE_COST} Linh Thạch để khai tông lập bang!` });
      return;
    }

    const alreadyInGuild = db
      .prepare('SELECT guild_id FROM guild_members WHERE char_id = ?')
      .get(owned.row.id);
    if (alreadyInGuild) {
      res.status(400).json({ error: 'Bạn đã gia nhập một Bang Hội khác rồi! Hãy rời bang trước.' });
      return;
    }

    const norm = normalizeName(cleanName);
    if (db.prepare('SELECT id FROM guilds WHERE name_normalized = ?').get(norm)) {
      res.status(409).json({ error: `Tên Bang Hội "${cleanName}" đã tồn tại!` });
      return;
    }

    const id = `gld_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const kind: GuildKind = ['guild', 'sect', 'merchant', 'shadow'].includes(String(body.kind))
      ? (body.kind as GuildKind)
      : 'sect';
    const homeZone: ZoneId = body.homeZone && ZONES[body.homeZone] ? body.homeZone : 'open_world';
    const motto = (body.motto ?? 'Đồng tâm hiệp lực, xưng bá Vạn Giới!').slice(0, 100);
    const customTitle = (body.leaderTitle ?? (kind === 'sect' ? 'Tông Chủ' : kind === 'merchant' ? 'Hội Trưởng Thương Hội' : 'Bang Chủ')).slice(0, 24);

    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(CREATE_COST, owned.row.id);
    db.prepare(
      `INSERT INTO guilds (id, name, name_normalized, kind, motto, leader_char_id, leader_name, level, treasury_gold, home_zone, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 100, ?, ?)`
    ).run(id, cleanName, norm, kind, motto, owned.row.id, String(owned.row.name), homeZone, now);

    db.prepare(
      `INSERT INTO guild_members (guild_id, char_id, char_name, role_key, custom_title, contribution, joined_at)
       VALUES (?, ?, ?, 'leader', ?, 100, ?)`
    ).run(id, owned.row.id, String(owned.row.name), customTitle, now);

    const gRow = db.prepare('SELECT * FROM guilds WHERE id = ?').get(id) as unknown as GuildRow;
    hub.broadcastAnnouncement(
      '⚔️ Tân Bang Hội Thành Lập!',
      `${owned.row.name} đã sáng lập [${cleanName}] tại ${ZONES[homeZone]?.name ?? homeZone}!`,
      'city'
    );
    res.status(201).json({ guild: hydrateGuild(gRow), newGold: Number(owned.row.gold) - CREATE_COST });
  });

  router.post('/guilds/:id/join', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const gRow = db.prepare('SELECT * FROM guilds WHERE id = ?').get(req.params.id) as unknown as GuildRow | undefined;
    if (!gRow) {
      res.status(404).json({ error: 'Không tìm thấy Bang Hội.' });
      return;
    }
    const existing = db.prepare('SELECT guild_id FROM guild_members WHERE char_id = ?').get(owned.row.id);
    if (existing) {
      res.status(400).json({ error: 'Bạn đã ở trong một Bang Hội khác rồi.' });
      return;
    }
    db.prepare(
      `INSERT INTO guild_members (guild_id, char_id, char_name, role_key, custom_title, contribution, joined_at)
       VALUES (?, ?, ?, 'member', 'Thành Viên', 0, ?)`
    ).run(gRow.id, owned.row.id, String(owned.row.name), Date.now());
    res.json({ guild: hydrateGuild(gRow) });
  });

  router.post('/guilds/:id/leave', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const gRow = db.prepare('SELECT * FROM guilds WHERE id = ?').get(req.params.id) as unknown as GuildRow | undefined;
    if (!gRow) {
      res.status(404).json({ error: 'Không tìm thấy Bang Hội.' });
      return;
    }
    db.prepare('DELETE FROM guild_members WHERE guild_id = ? AND char_id = ?').run(gRow.id, owned.row.id);
    const remain = db.prepare('SELECT COUNT(*) as cnt FROM guild_members WHERE guild_id = ?').get(gRow.id) as { cnt: number };
    if (Number(remain.cnt) === 0) {
      db.prepare('DELETE FROM guilds WHERE id = ?').run(gRow.id);
      res.json({ disbanded: true });
      return;
    }
    res.json({ disbanded: false, guild: hydrateGuild(gRow) });
  });

  router.post('/guilds/:id/role', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { actorCharId, targetCharId, roleKey, customTitle } = req.body as {
      actorCharId?: string;
      targetCharId?: string;
      roleKey?: GuildRoleKey;
      customTitle?: string;
    };
    if (!actorCharId || !targetCharId || !roleKey || !VALID_ROLES.includes(roleKey)) {
      res.status(400).json({ error: 'Thiếu thông tin hoặc vai trò không hợp lệ.' });
      return;
    }
    const owned = loadCharOwned(actorCharId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const actorMem = db
      .prepare('SELECT role_key FROM guild_members WHERE guild_id = ? AND char_id = ?')
      .get(req.params.id, actorCharId) as { role_key: string } | undefined;
    if (!actorMem || !['leader', 'vice_leader'].includes(actorMem.role_key)) {
      res.status(403).json({ error: 'Chỉ Bang Chủ hoặc Phó Bang mới được phong chức!' });
      return;
    }
    const cleanTitle = (customTitle ?? roleKey).trim().slice(0, 24) || 'Thành Viên';
    db.prepare('UPDATE guild_members SET role_key = ?, custom_title = ? WHERE guild_id = ? AND char_id = ?').run(
      roleKey,
      cleanTitle,
      req.params.id,
      targetCharId
    );
    const gRow = db.prepare('SELECT * FROM guilds WHERE id = ?').get(req.params.id) as unknown as GuildRow;
    res.json({ guild: hydrateGuild(gRow) });
  });

  router.post('/guilds/:id/donate', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, amount } = req.body as { charId?: string; amount?: number };
    const goldAmt = Math.max(10, Math.round(Number(amount ?? 0)));
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    if (Number(owned.row.gold) < goldAmt) {
      res.status(400).json({ error: 'Không đủ Linh Thạch để cống hiến.' });
      return;
    }
    const gRow = db.prepare('SELECT * FROM guilds WHERE id = ?').get(req.params.id) as unknown as GuildRow | undefined;
    if (!gRow) {
      res.status(404).json({ error: 'Không tìm thấy Bang Hội.' });
      return;
    }
    const nextTreasury = Number(gRow.treasury_gold) + goldAmt;
    let nextLevel = Number(gRow.level);
    while (nextTreasury >= nextLevel * 500 && nextLevel < 20) {
      nextLevel++;
    }
    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(goldAmt, charId);
    db.prepare('UPDATE guilds SET treasury_gold = ?, level = ? WHERE id = ?').run(nextTreasury, nextLevel, gRow.id);
    db.prepare('UPDATE guild_members SET contribution = contribution + ? WHERE guild_id = ? AND char_id = ?').run(
      goldAmt,
      gRow.id,
      charId
    );
    const updated = db.prepare('SELECT * FROM guilds WHERE id = ?').get(gRow.id) as unknown as GuildRow;
    res.json({ guild: hydrateGuild(updated), newGold: Number(owned.row.gold) - goldAmt });
  });

  // === PLAYER CITIES & AUTONOMOUS NPC CITIES ===
  router.get('/cities', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM player_cities ORDER BY is_autonomous ASC, level DESC, created_at DESC')
      .all() as unknown as CityRow[];
    res.json(rows.map(hydrateCity));
  });

  router.post('/cities', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, name, zone, marketName, guildId } = req.body as {
      charId?: string;
      name?: string;
      zone?: ZoneId;
      marketName?: string;
      guildId?: string;
    };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const CITY_COST = 600;
    if (Number(owned.row.gold) < CITY_COST) {
      res.status(400).json({ error: `Cần ${CITY_COST} Linh Thạch để kiến lập Thành Trì & Chợ riêng!` });
      return;
    }
    const cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
    if (cleanName.length < 3 || cleanName.length > 32) {
      res.status(400).json({ error: 'Tên Thành Trì phải từ 3–32 ký tự.' });
      return;
    }
    const norm = normalizeName(cleanName);
    if (db.prepare('SELECT id FROM player_cities WHERE name_normalized = ?').get(norm)) {
      res.status(409).json({ error: `Thành Trì "${cleanName}" đã tồn tại!` });
      return;
    }
    const zId: ZoneId = zone && ZONES[zone] ? zone : 'open_world';
    const zDef = ZONES[zId];
    const x = Math.round(1600 + Math.random() * Math.max(1200, zDef.width - 3200));
    const y = Math.round(1400 + Math.random() * Math.max(1000, zDef.height - 2800));
    const id = `city_p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const mName = (marketName?.trim() || `Chợ ${cleanName}`).slice(0, 36);
    const initRoles = JSON.stringify({
      city_lord: String(owned.row.name),
      merchant_master: 'Chờ Bổ Nhiệm',
      guard_captain: 'Chờ Bổ Nhiệm',
    });
    const initBuildings = JSON.stringify({
      market: 1,
      guild_hall: 1,
      forge: 1,
      walls: 1,
      spirit_vein: 1,
    });

    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(CITY_COST, owned.row.id);
    db.prepare(
      `INSERT INTO player_cities (
        id, name, name_normalized, zone, x, y, is_autonomous, owner_char_id, owner_name, guild_id, level, treasury_gold, tax_rate, market_name, roles_json, buildings_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 1, 200, 5, ?, ?, ?, ?)`
    ).run(
      id,
      cleanName,
      norm,
      zId,
      x,
      y,
      owned.row.id,
      String(owned.row.name),
      guildId ?? null,
      mName,
      initRoles,
      initBuildings,
      now
    );

    const cRow = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(id) as unknown as CityRow;
    hub.broadcastAnnouncement(
      '🏰 Thành Trì Người Chơi Mới!',
      `${owned.row.name} đã xây dựng thành trì [${cleanName}] & [${mName}] tại ${zDef.name}!`,
      'city'
    );
    res.status(201).json({ city: hydrateCity(cRow), newGold: Number(owned.row.gold) - CITY_COST });
  });

  router.post('/cities/:id/upgrade', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, building } = req.body as { charId?: string; building?: CityBuildingKey };
    if (!charId || !building || !VALID_BUILDINGS.includes(building)) {
      res.status(400).json({ error: 'Công trình nâng cấp không hợp lệ.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const cRow = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(req.params.id) as unknown as CityRow | undefined;
    if (!cRow) {
      res.status(404).json({ error: 'Không tìm thấy Thành Trì.' });
      return;
    }
    if (Number(cRow.is_autonomous) === 0 && cRow.owner_char_id !== charId) {
      res.status(403).json({ error: 'Chỉ Thành Chủ mới được quyền nâng cấp thành trì này!' });
      return;
    }
    const buildings = JSON.parse(String(cRow.buildings_json)) as Record<CityBuildingKey, number>;
    const curLv = buildings[building] ?? 1;
    if (curLv >= 10) {
      res.status(400).json({ error: 'Công trình đã đạt cấp tối đa (Lv.10).' });
      return;
    }
    const cost = 200 * curLv;
    if (Number(owned.row.gold) < cost) {
      res.status(400).json({ error: `Cần ${cost} Linh Thạch để nâng cấp!` });
      return;
    }
    buildings[building] = curLv + 1;
    const totalLevels = Object.values(buildings).reduce((s, v) => s + v, 0);
    const nextCityLv = Math.max(1, Math.floor(totalLevels / 4));

    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(cost, charId);
    db.prepare('UPDATE player_cities SET buildings_json = ?, level = ? WHERE id = ?').run(
      JSON.stringify(buildings),
      nextCityLv,
      cRow.id
    );
    const updated = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(cRow.id) as unknown as CityRow;
    res.json({ city: hydrateCity(updated), newGold: Number(owned.row.gold) - cost });
  });

  router.post('/cities/:id/config', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, taxRate, marketName, roles } = req.body as {
      charId?: string;
      taxRate?: number;
      marketName?: string;
      roles?: Record<string, string>;
    };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const cRow = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(req.params.id) as unknown as CityRow | undefined;
    if (!cRow) {
      res.status(404).json({ error: 'Không tìm thấy Thành Trì.' });
      return;
    }
    if (Number(cRow.is_autonomous) === 1 || cRow.owner_char_id !== charId) {
      res.status(403).json({ error: 'Chỉ Thành Chủ của thành trì do người chơi lập mới được cấu hình!' });
      return;
    }
    const safeTax =
      typeof taxRate === 'number' && Number.isFinite(taxRate)
        ? Math.max(0, Math.min(15, Math.round(taxRate)))
        : Number(cRow.tax_rate);
    const safeMarket = marketName?.trim().slice(0, 36) || String(cRow.market_name);
    const prevRoles = JSON.parse(String(cRow.roles_json)) as Record<string, string>;
    const mergedRoles = roles ? { ...prevRoles, ...roles } : prevRoles;

    db.prepare('UPDATE player_cities SET tax_rate = ?, market_name = ?, roles_json = ? WHERE id = ?').run(
      safeTax,
      safeMarket,
      JSON.stringify(mergedRoles),
      cRow.id
    );
    const updated = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(cRow.id) as unknown as CityRow;
    res.json({ city: hydrateCity(updated) });
  });

  // === CITY MARKET ===
  router.get('/cities/:id/market', (req, res) => {
    const rows = db
      .prepare(`SELECT * FROM city_market_items WHERE city_id = ? AND status = 'active' ORDER BY is_npc_stock ASC, created_at DESC`)
      .all(req.params.id) as Array<{
      id: string;
      city_id: string;
      seller_char_id: string | null;
      seller_name: string;
      is_npc_stock: number;
      item_json: string;
      price: number;
      created_at: number;
    }>;

    const list: CityMarketListing[] = rows.map((r) => ({
      id: String(r.id),
      cityId: String(r.city_id),
      sellerCharId: r.seller_char_id ? String(r.seller_char_id) : null,
      sellerName: String(r.seller_name),
      isNpcStock: Number(r.is_npc_stock) === 1,
      item: JSON.parse(String(r.item_json)) as ItemInstance,
      price: Number(r.price),
      createdAt: Number(r.created_at),
    }));
    res.json(list);
  });

  router.post('/cities/:id/market/list', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, item, price } = req.body as {
      charId?: string;
      item?: ItemInstance;
      price?: number;
    };
    if (!charId || !item || !item.name || !Number.isFinite(price) || Number(price) < 5) {
      res.status(400).json({ error: 'Dữ liệu bày bán chợ thành trì không hợp lệ (giá >= 5 LT).' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const cRow = db.prepare('SELECT id FROM player_cities WHERE id = ?').get(req.params.id);
    if (!cRow) {
      res.status(404).json({ error: 'Không tìm thấy Thành Trì.' });
      return;
    }
    const id = `cmi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const cleanPrice = Math.round(Number(price));
    db.prepare(
      `INSERT INTO city_market_items (id, city_id, seller_char_id, seller_name, is_npc_stock, item_json, price, status, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, 'active', ?)`
    ).run(id, req.params.id, owned.row.id, String(owned.row.name), JSON.stringify(item), cleanPrice, now);

    res.status(201).json({
      id,
      cityId: req.params.id,
      sellerCharId: owned.row.id,
      sellerName: String(owned.row.name),
      isNpcStock: false,
      item,
      price: cleanPrice,
      createdAt: now,
    });
  });

  router.post('/cities/:id/market/buy', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { listingId, buyerCharId } = req.body as { listingId?: string; buyerCharId?: string };
    if (!listingId || !buyerCharId) {
      res.status(400).json({ error: 'Thiếu listingId hoặc buyerCharId.' });
      return;
    }
    const owned = loadCharOwned(buyerCharId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const listing = db
      .prepare(`SELECT * FROM city_market_items WHERE id = ? AND city_id = ? AND status = 'active'`)
      .get(listingId, req.params.id) as
      | {
          id: string;
          seller_char_id: string | null;
          is_npc_stock: number;
          item_json: string;
          price: number;
        }
      | undefined;
    if (!listing) {
      res.status(404).json({ error: 'Vật phẩm đã bán hoặc không còn trên sạp!' });
      return;
    }
    if (listing.seller_char_id === buyerCharId) {
      res.status(400).json({ error: 'Không thể mua đồ do chính bạn bày bán!' });
      return;
    }
    const price = Number(listing.price);
    if (Number(owned.row.gold) < price) {
      res.status(400).json({ error: `Cần ${price} Linh Thạch để mua vật phẩm này!` });
      return;
    }

    const cRow = db.prepare('SELECT tax_rate, treasury_gold, name FROM player_cities WHERE id = ?').get(req.params.id) as
      | { tax_rate: number; treasury_gold: number; name: string }
      | undefined;
    const taxRate = cRow ? Number(cRow.tax_rate) : 5;
    const taxGold = Math.round((price * taxRate) / 100);
    const sellerGain = Math.max(1, price - taxGold);

    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(price, buyerCharId);
    if (cRow) {
      db.prepare('UPDATE player_cities SET treasury_gold = treasury_gold + ? WHERE id = ?').run(taxGold, req.params.id);
    }

    if (Number(listing.is_npc_stock) === 0) {
      db.prepare(`UPDATE city_market_items SET status = 'sold' WHERE id = ?`).run(listing.id);
      if (listing.seller_char_id) {
        const parsedItem = JSON.parse(String(listing.item_json)) as ItemInstance;
        const mailId = `mail_city_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const mailTitle = `Bán tại ${cRow?.name ?? 'Chợ Thành'}: ${parsedItem.name} (+${sellerGain} LT sau thuế ${taxRate}%)`;
        db.prepare(
          'INSERT INTO mailbox (id, recipient_id, title, gold, claimed, created_at) VALUES (?, ?, ?, ?, 0, ?)'
        ).run(mailId, listing.seller_char_id, mailTitle, sellerGain, Date.now());
        hub.notifyMailbox(listing.seller_char_id, mailTitle);
      }
    }

    const item = JSON.parse(String(listing.item_json)) as ItemInstance;
    res.json({
      ok: true,
      item,
      newGold: Number(owned.row.gold) - price,
      taxGold,
    });
  });

  // === AUTONOMOUS CITY TAKEOVER (CONQUEST) ===
  router.post('/cities/:id/takeover', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, guildId } = req.body as { charId?: string; guildId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const TAKEOVER_COST = 1200;
    if (Number(owned.row.gold) < TAKEOVER_COST) {
      res.status(400).json({ error: `Cần ${TAKEOVER_COST} Linh Thạch chiêu mộ quân lực để tiếp quản thành tự trị!` });
      return;
    }
    const cRow = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(req.params.id) as unknown as CityRow | undefined;
    if (!cRow) {
      res.status(404).json({ error: 'Không tìm thấy Thành Trì.' });
      return;
    }
    if (Number(cRow.is_autonomous) === 0) {
      res.status(400).json({ error: 'Thành trì này đã có Thành Chủ người chơi rồi!' });
      return;
    }

    const nextName = String(cRow.name).replace(' (Tự Trị)', '');
    const roles = {
      city_lord: String(owned.row.name),
      merchant_master: 'Chờ Bổ Nhiệm',
      guard_captain: 'Vệ Binh Thành Chủ',
    };
    db.prepare('UPDATE characters SET gold = gold - ? WHERE id = ?').run(TAKEOVER_COST, owned.row.id);
    db.prepare(
      `UPDATE player_cities
       SET is_autonomous = 0, name = ?, name_normalized = ?, owner_char_id = ?, owner_name = ?, guild_id = ?, roles_json = ?
       WHERE id = ?`
    ).run(
      nextName,
      normalizeName(nextName),
      owned.row.id,
      String(owned.row.name),
      guildId ?? null,
      JSON.stringify(roles),
      cRow.id
    );

    const updated = db.prepare('SELECT * FROM player_cities WHERE id = ?').get(cRow.id) as unknown as CityRow;
    hub.broadcastAnnouncement(
      '⚔️ Tiếp Quản Thành Trì Tự Trị!',
      `${owned.row.name} đã chiêu mộ binh mã tiếp quản [${nextName}], chính thức trở thành Tân Thành Chủ!`,
      'city'
    );
    res.json({ city: hydrateCity(updated), newGold: Number(owned.row.gold) - TAKEOVER_COST });
  });

  // === 1-LIFE WORLD TOMBSTONES & LEGACY ===
  router.get('/tombstones', (req, res) => {
    const user = getAuthUser(db, req);
    const rows = db
      .prepare('SELECT * FROM tombstones ORDER BY created_at DESC LIMIT 30')
      .all() as Array<{
      id: string;
      char_id: string;
      char_name: string;
      user_id: string;
      level: number;
      adv_rank: string;
      death_cause: string;
      zone: string;
      x: number;
      y: number;
      gold: number;
      loot_json: string | null;
      looted_by_name: string | null;
      respects_count: number;
      created_at: number;
    }>;

    let userLegacyBonusPct = 0;
    if (user) {
      const cntRow = db
        .prepare('SELECT COUNT(*) as cnt FROM tombstones WHERE user_id = ?')
        .get(user.id) as { cnt: number };
      userLegacyBonusPct = Math.min(15, Number(cntRow?.cnt ?? 0) * 3);
    }

    const tombstones: WorldTombstone[] = rows.map((r) => ({
      id: String(r.id),
      charId: String(r.char_id),
      charName: String(r.char_name),
      userId: String(r.user_id),
      level: Number(r.level),
      advRank: String(r.adv_rank) as RankTier,
      deathCause: String(r.death_cause),
      zone: String(r.zone) as ZoneId,
      x: Number(r.x),
      y: Number(r.y),
      gold: Number(r.gold),
      lootItem: r.loot_json ? (JSON.parse(String(r.loot_json)) as ItemInstance) : null,
      lootedByName: r.looted_by_name ? String(r.looted_by_name) : null,
      respectsCount: Number(r.respects_count),
      createdAt: Number(r.created_at),
    }));

    res.json({ tombstones, userLegacyBonusPct });
  });

  router.post('/tombstones', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const body = req.body as {
      charId?: string;
      charName?: string;
      level?: number;
      advRank?: RankTier;
      deathCause?: string;
      zone?: ZoneId;
      x?: number;
      y?: number;
      gold?: number;
      lootItem?: ItemInstance | null;
    };
    if (!body.charId || !body.charName) {
      res.status(400).json({ error: 'Thiếu thông tin mộ bia.' });
      return;
    }
    const id = `tomb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const zId: ZoneId = body.zone && ZONES[body.zone] ? body.zone : 'open_world';
    const x = Math.round(Number(body.x ?? 800));
    const y = Math.round(Number(body.y ?? 600));
    const goldDrop = Math.max(0, Math.min(2000, Math.round(Number(body.gold ?? 50))));
    const now = Date.now();
    const itemDrop = body.lootItem ?? createStaticItem('chest_C', 1);

    db.prepare(
      `INSERT INTO tombstones (
        id, char_id, char_name, user_id, level, adv_rank, death_cause, zone, x, y, gold, loot_json, respects_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      id,
      body.charId,
      body.charName,
      user.id,
      Math.max(1, Number(body.level ?? 1)),
      body.advRank ?? 'F',
      body.deathCause ?? 'Tử trận',
      zId,
      x,
      y,
      goldDrop,
      JSON.stringify(itemDrop),
      now
    );

    hub.broadcastAnnouncement(
      '🪦 Anh Linh Ngã Xuống (1 Mạng Sống)',
      `${body.charName} (Lv.${body.level ?? 1}) đã ngã xuống tại ${ZONES[zId]?.name ?? zId} (${x}, ${y}), để lại Mộ Bia Di Sản!`,
      'death'
    );
    res.status(201).json({ id, zone: zId, x, y });
  });

  /** A fallen character leaves one item to the account's next character. */
  router.post('/heirloom', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, itemUid } = req.body as { charId?: string; itemUid?: string };
    const row = charId
      ? (db.prepare('SELECT user_id, name, is_dead, state_json FROM characters WHERE id = ?').get(charId) as
          | { user_id: string; name: string; is_dead: number; state_json: string }
          | undefined)
      : undefined;
    if (!row || row.user_id !== user.id) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    const state = JSON.parse(row.state_json) as CharacterState;
    if (!Number(row.is_dead) && !state.isDead) {
      res.status(400).json({ error: 'Chỉ nhân vật đã ngã xuống mới để lại di vật.' });
      return;
    }
    const item = [...Object.values(state.equipment ?? {}), ...(state.inventory ?? [])].find((i) => i?.uid === itemUid);
    if (!item) {
      res.status(400).json({ error: 'Không tìm thấy món đồ này.' });
      return;
    }
    const ins = db
      .prepare('INSERT OR IGNORE INTO heirlooms (char_id, user_id, from_name, item_json, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(charId!, user.id, row.name, JSON.stringify({ ...item, quantity: 1 }), Date.now());
    if (ins.changes === 0) {
      res.status(409).json({ error: 'Nhân vật này đã để lại di vật rồi.' });
      return;
    }
    // The same item must not also be looted from the grave
    db.prepare("UPDATE tombstones SET loot_json = ? WHERE char_id = ? AND json_extract(loot_json, '$.uid') = ?").run(
      JSON.stringify(createStaticItem('chest_C', 1)),
      charId!,
      item.uid
    );
    res.status(201).json({ itemName: item.name });
  });

  router.post('/tombstones/:id/loot', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const upd = db
      .prepare('UPDATE tombstones SET looted_by_name = ? WHERE id = ? AND looted_by_name IS NULL')
      .run(String(owned.row.name), req.params.id);
    if (upd.changes === 0) {
      res.status(409).json({ error: 'Di sản của mộ bia này đã có người tiếp nhận rồi!' });
      return;
    }
    const r = db.prepare('SELECT gold, loot_json, char_name FROM tombstones WHERE id = ?').get(req.params.id) as {
      gold: number;
      loot_json: string | null;
      char_name: string;
    };
    const goldGain = Number(r.gold ?? 0);
    if (goldGain > 0) {
      db.prepare('UPDATE characters SET gold = gold + ? WHERE id = ?').run(goldGain, owned.row.id);
    }
    res.json({
      ok: true,
      goldGain,
      item: r.loot_json ? (JSON.parse(String(r.loot_json)) as ItemInstance) : null,
      tombName: String(r.char_name),
    });
  });

  router.post('/tombstones/:id/respects', (req, res) => {
    const r = db.prepare('SELECT id, respects_count FROM tombstones WHERE id = ?').get(req.params.id) as
      | { id: string; respects_count: number }
      | undefined;
    if (!r) {
      res.status(404).json({ error: 'Không tìm thấy mộ bia.' });
      return;
    }
    db.prepare('UPDATE tombstones SET respects_count = respects_count + 1 WHERE id = ?').run(req.params.id);
    res.json({ ok: true, respectsCount: Number(r.respects_count) + 1 });
  });

  // === PARTIES (CO-OP 2-4 MEMBERS) ===
  function hydrateParty(r: {
    id: string;
    name: string;
    leader_char_id: string;
    leader_name: string;
    members_json: string;
    created_at: number;
  }): PartyInfo {
    return {
      id: String(r.id),
      name: String(r.name),
      leaderCharId: String(r.leader_char_id),
      leaderName: String(r.leader_name),
      members: JSON.parse(String(r.members_json)) as PartyInfo['members'],
      createdAt: Number(r.created_at),
    };
  }

  router.get('/parties', (_req, res) => {
    const rows = db.prepare('SELECT * FROM parties ORDER BY created_at DESC LIMIT 20').all() as Array<{
      id: string;
      name: string;
      leader_char_id: string;
      leader_name: string;
      members_json: string;
      created_at: number;
    }>;
    res.json(rows.map(hydrateParty));
  });

  router.post('/parties', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, name, level, powerScore } = req.body as {
      charId?: string;
      name?: string;
      level?: number;
      powerScore?: number;
    };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const id = `pty_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanName = (name?.trim() || `Tổ Đội ${owned.row.name}`).slice(0, 28);
    const members = [
      {
        charId: owned.row.id,
        name: String(owned.row.name),
        level: Number(level ?? 1),
        powerScore: Number(powerScore ?? 100),
      },
    ];
    const now = Date.now();
    db.prepare(
      'INSERT INTO parties (id, name, leader_char_id, leader_name, members_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, cleanName, owned.row.id, String(owned.row.name), JSON.stringify(members), now);

    const row = db.prepare('SELECT * FROM parties WHERE id = ?').get(id) as {
      id: string;
      name: string;
      leader_char_id: string;
      leader_name: string;
      members_json: string;
      created_at: number;
    };
    res.status(201).json(hydrateParty(row));
  });

  router.post('/parties/:id/join', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, level, powerScore } = req.body as { charId?: string; level?: number; powerScore?: number };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const owned = loadCharOwned(charId, user.id);
    if (!owned.ok) {
      res.status(owned.status).json({ error: owned.error });
      return;
    }
    const row = db.prepare('SELECT * FROM parties WHERE id = ?').get(req.params.id) as
      | {
          id: string;
          name: string;
          leader_char_id: string;
          leader_name: string;
          members_json: string;
          created_at: number;
        }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy Tổ Đội.' });
      return;
    }
    const members = JSON.parse(String(row.members_json)) as PartyInfo['members'];
    if (members.some((m) => m.charId === owned.row.id)) {
      res.json(hydrateParty(row));
      return;
    }
    if (members.length >= 4) {
      res.status(400).json({ error: 'Tổ Đội đã đủ 4 thành viên!' });
      return;
    }
    members.push({
      charId: owned.row.id,
      name: String(owned.row.name),
      level: Number(level ?? 1),
      powerScore: Number(powerScore ?? 100),
    });
    db.prepare('UPDATE parties SET members_json = ? WHERE id = ?').run(JSON.stringify(members), row.id);
    res.json({ ...hydrateParty(row), members });
  });

  router.post('/parties/:id/leave', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId } = req.body as { charId?: string };
    if (!charId) {
      res.status(400).json({ error: 'Thiếu charId.' });
      return;
    }
    const row = db.prepare('SELECT * FROM parties WHERE id = ?').get(req.params.id) as
      | { id: string; members_json: string }
      | undefined;
    if (!row) {
      res.json({ disbanded: true });
      return;
    }
    const members = (JSON.parse(String(row.members_json)) as PartyInfo['members']).filter((m) => m.charId !== charId);
    if (members.length === 0) {
      db.prepare('DELETE FROM parties WHERE id = ?').run(row.id);
      res.json({ disbanded: true });
      return;
    }
    db.prepare('UPDATE parties SET members_json = ?, leader_char_id = ?, leader_name = ? WHERE id = ?').run(
      JSON.stringify(members),
      members[0].charId,
      members[0].name,
      row.id
    );
    res.json({ disbanded: false, members });
  });

  return router;
}
