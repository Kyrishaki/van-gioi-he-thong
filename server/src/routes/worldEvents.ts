import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { ItemInstance, RankTier, WorldRelicEvent, ZoneId } from '../../../shared/types';
import { createStaticItem, generateRandomEquipment, LIFE_ARTIFACT_IDS } from '../../../shared/items';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { getPeriodKeys } from '../../../shared/quests';
import { getAuthUser } from './auth';
import type { HubHandle } from '../ws/hub';

interface WorldEventRow {
  id: string;
  day_key: string;
  title: string;
  desc: string;
  zone: string;
  x: number;
  y: number;
  relic_name: string;
  relic_rank: string;
  relic_icon: string;
  relic_color: string;
  item_json: string;
  claimed_by_char_id: string | null;
  claimed_by_name: string | null;
  claimed_at: number | null;
  created_at: number;
}

function rowToWorldEvent(r: WorldEventRow): WorldRelicEvent {
  let itemTemplateId: string | undefined;
  try {
    const parsed = JSON.parse(String(r.item_json)) as Partial<ItemInstance>;
    itemTemplateId = parsed.templateId;
  } catch {
    // ignore
  }
  return {
    id: String(r.id),
    dayKey: String(r.day_key),
    title: String(r.title),
    desc: String(r.desc),
    zone: String(r.zone) as ZoneId,
    x: Number(r.x),
    y: Number(r.y),
    relicName: String(r.relic_name),
    relicRank: String(r.relic_rank) as RankTier,
    relicIcon: String(r.relic_icon),
    relicColor: String(r.relic_color),
    itemTemplateId,
    claimedByCharId: r.claimed_by_char_id ? String(r.claimed_by_char_id) : null,
    claimedByName: r.claimed_by_name ? String(r.claimed_by_name) : null,
    claimedAt: r.claimed_at !== null && r.claimed_at !== undefined ? Number(r.claimed_at) : null,
    createdAt: Number(r.created_at),
  };
}

function buildRandomRelicDrop(): { item: ItemInstance; title: string; desc: string } {
  const rollGear = Math.random() < 0.62;
  if (rollGear) {
    const rank: RankTier = Math.random() < 0.38 ? 'SSS' : 'S';
    const item = generateRandomEquipment({ level: 35, rank, luk: 120 });
    return {
      item,
      title: `✨ Thiên Địa Giáng Bảo: ${item.name}`,
      desc: `Một kiện ${rank === 'SSS' ? 'Chí Bảo Thần Khí SSS' : 'Bảo Vật Cấp S'} vừa xé rách hư không rơi xuống nhân gian!`,
    };
  }
  const artifactPool = LIFE_ARTIFACT_IDS.slice(2); // High-tier protection & revival artifacts
  const chosenId = artifactPool[Math.floor(Math.random() * artifactPool.length)];
  const item = createStaticItem(chosenId, 1);
  return {
    item,
    title: `🔮 Dị Bảo Hộ Mệnh Xuất Thế: ${item.name}`,
    desc: 'Bảo vật có thể cứu mạng hoặc hồi sinh mạo hiểm giả vừa giáng lâm tại thế giới mở!',
  };
}

export function ensureTodayWorldEvent(
  db: DatabaseSync,
  hub?: HubHandle,
  forceNew = false
): WorldRelicEvent {
  const { dailyKey } = getPeriodKeys(Date.now());
  if (!forceNew) {
    const existing = db
      .prepare('SELECT * FROM world_events WHERE day_key = ? ORDER BY created_at DESC LIMIT 1')
      .get(dailyKey) as WorldEventRow | undefined;
    if (existing) {
      return rowToWorldEvent(existing);
    }
  }

  const zoneId = OPEN_WORLD_ZONE_IDS[Math.floor(Math.random() * OPEN_WORLD_ZONE_IDS.length)];
  const zDef = ZONES[zoneId];
  const pad = 1200;
  const x = Math.round(pad + Math.random() * Math.max(1000, zDef.width - pad * 2));
  const y = Math.round(pad + Math.random() * Math.max(1000, zDef.height - pad * 2));
  const { item, title, desc } = buildRandomRelicDrop();
  const now = Date.now();
  const id = `wevt_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const rank = (item.rank ?? 'S') as RankTier;

  db.prepare(
    `INSERT INTO world_events (
      id, day_key, title, desc, zone, x, y, relic_name, relic_rank, relic_icon, relic_color, item_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    dailyKey,
    title,
    desc,
    zoneId,
    x,
    y,
    item.name,
    rank,
    item.icon,
    item.color,
    JSON.stringify(item),
    now
  );

  const evt = rowToWorldEvent(
    db.prepare('SELECT * FROM world_events WHERE id = ?').get(id) as unknown as WorldEventRow
  );
  const msg = `[THÔNG BÁO TOÀN SERVER] ${title} đã rơi xuống ${zDef.name} tại tọa độ (${x}, ${y})! Mau tới thu thập!`;
  hub?.broadcastWorldEvent(evt, msg);
  return evt;
}

export function createWorldEventsRouter(db: DatabaseSync, hub: HubHandle): Router {
  const router = Router();

  router.get('/current', (_req, res) => {
    const current = ensureTodayWorldEvent(db, hub, false);
    const historyRows = db
      .prepare('SELECT * FROM world_events ORDER BY created_at DESC LIMIT 6')
      .all() as unknown as WorldEventRow[];
    res.json({
      current,
      history: historyRows.map(rowToWorldEvent),
    });
  });

  router.post('/claim', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để nhận bảo vật sự kiện.' });
      return;
    }
    const { eventId, charId } = req.body as { eventId?: string; charId?: string };
    if (!eventId || !charId) {
      res.status(400).json({ error: 'Thiếu eventId hoặc charId.' });
      return;
    }

    const charRow = db
      .prepare('SELECT id, user_id, name, is_dead FROM characters WHERE id = ?')
      .get(charId) as { id: string; user_id: string; name: string; is_dead: number } | undefined;
    if (!charRow) {
      res.status(404).json({ error: 'Không tìm thấy nhân vật.' });
      return;
    }
    if (String(charRow.user_id) !== 'system_seed' && String(charRow.user_id) !== user.id) {
      res.status(403).json({ error: 'Nhân vật không thuộc tài khoản của bạn.' });
      return;
    }
    if (Number(charRow.is_dead) === 1) {
      res.status(400).json({ error: 'Nhân vật đã tử vong!' });
      return;
    }

    const now = Date.now();
    const updateInfo = db
      .prepare(
        `UPDATE world_events
         SET claimed_by_char_id = ?, claimed_by_name = ?, claimed_at = ?
         WHERE id = ? AND claimed_by_char_id IS NULL`
      )
      .run(charRow.id, String(charRow.name), now, eventId);

    if (updateInfo.changes === 0) {
      res.status(409).json({ error: 'Bảo vật sự kiện này đã có người thu thập rồi!' });
      return;
    }

    const row = db.prepare('SELECT * FROM world_events WHERE id = ?').get(eventId) as unknown as WorldEventRow;
    const item = JSON.parse(String(row.item_json)) as ItemInstance;
    const evt = rowToWorldEvent(row);
    const zName = ZONES[evt.zone]?.name ?? evt.zone;
    const msg = `🏆 ${charRow.name} đã đoạt được [${item.name}] tại ${zName}!`;
    hub.broadcastWorldEventClaimed(evt.id, String(charRow.name), item.name, msg);

    res.json({ ok: true, event: evt, item });
  });

  router.post('/admin/trigger', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Chỉ Admin mới có quyền kích hoạt sự kiện toàn server.' });
      return;
    }
    const event = ensureTodayWorldEvent(db, hub, true);
    res.status(201).json({ ok: true, event });
  });

  return router;
}
