import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { RankTier, SharedWorldBoss, ZoneId } from '../../../shared/types';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { createStaticItem } from '../../../shared/items';
import { getAuthUser } from './auth';
import type { HubHandle } from '../ws/hub';

const WORLD_BOSS_POOL: Array<{ name: string; title: string; rank: RankTier; color: string; maxHp: number; atk: number }> = [
  { name: 'Thôn Thiên Ma Đế', title: 'Chí Tôn Ma Vực (World Boss)', rank: 'SSS', color: '#f43f5e', maxHp: 35000, atk: 85 },
  { name: 'Cổ Thần Hỗn Mang Long', title: 'Thú Vương Khai Thiên (World Boss)', rank: 'SSS', color: '#f59e0b', maxHp: 42000, atk: 95 },
  { name: 'Cửu U Minh Hoàng', title: 'Đế Vương Địa Phủ (World Boss)', rank: 'S', color: '#a855f7', maxHp: 28000, atk: 75 },
  { name: 'Thiên Lôi Phán Quan', title: 'Chấp Pháp Thượng Giới (World Boss)', rank: 'S', color: '#38bdf8', maxHp: 32000, atk: 80 },
];

export function createWorldBossRouter(db: DatabaseSync, hub: HubHandle): Router {
  const router = Router();

  function spawnBoss(): SharedWorldBoss {
    const tpl = WORLD_BOSS_POOL[Math.floor(Math.random() * WORLD_BOSS_POOL.length)];
    const zoneId: ZoneId = OPEN_WORLD_ZONE_IDS[Math.floor(Math.random() * OPEN_WORLD_ZONE_IDS.length)];
    const zDef = ZONES[zoneId];
    const x = Math.round(zDef.width * 0.5 + (Math.random() - 0.5) * 2600);
    const y = Math.round(zDef.height * 0.5 + (Math.random() - 0.5) * 1800);
    return {
      id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      title: tpl.title,
      zone: zoneId,
      x,
      y,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      atk: tpl.atk,
      rank: tpl.rank,
      color: tpl.color,
      radius: 44,
      active: true,
      defeatedBy: null,
      topDamagers: [],
      spawnedAt: Date.now(),
      defeatedAt: null,
    };
  }

  let currentBoss: SharedWorldBoss = spawnBoss();

  router.get('/current', (_req, res) => {
    if (!currentBoss.active && currentBoss.defeatedAt && Date.now() - currentBoss.defeatedAt > 120_000) {
      currentBoss = spawnBoss();
      hub.broadcastWorldBoss(currentBoss);
    }
    res.json(currentBoss);
  });

  router.post('/hit', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập.' });
      return;
    }
    const { charId, damage } = req.body as { charId?: string; damage?: number };
    if (!charId || !Number.isFinite(damage) || Number(damage) <= 0) {
      res.status(400).json({ error: 'Dữ liệu sát thương không hợp lệ.' });
      return;
    }
    if (!currentBoss.active) {
      res.json({ boss: currentBoss, defeated: true, rewardText: 'World Boss đã bị hạ gục!' });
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
      res.status(400).json({ error: 'Nhân vật đã tử vong.' });
      return;
    }

    const dmg = Math.max(1, Math.min(8000, Math.round(Number(damage))));
    const prevEntry = currentBoss.topDamagers.find((d) => d.charId === charRow.id);
    if (prevEntry) {
      prevEntry.damage += dmg;
    } else {
      currentBoss.topDamagers.push({ charId: charRow.id, name: String(charRow.name), damage: dmg });
    }
    currentBoss.topDamagers.sort((a, b) => b.damage - a.damage);
    if (currentBoss.topDamagers.length > 10) {
      currentBoss.topDamagers.length = 10;
    }

    currentBoss.hp = Math.max(0, currentBoss.hp - dmg);
    let defeatedNow = false;
    let rewardText = '';

    if (currentBoss.hp <= 0) {
      defeatedNow = true;
      currentBoss.active = false;
      currentBoss.defeatedBy = String(charRow.name);
      currentBoss.defeatedAt = Date.now();

      const top3 = currentBoss.topDamagers.slice(0, 3);
      const rewardItem = createStaticItem('chest_SSS', 1);
      const phoenixItem = createStaticItem('art_phoenix_feather', 1);

      for (let i = 0; i < top3.length; i++) {
        const winner = top3[i];
        const gold = i === 0 ? 800 : i === 1 ? 500 : 300;
        const itemToSend = i === 0 ? phoenixItem : rewardItem;
        const mailId = `mail_wb_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
        const title = `🐉 Hạng #${i + 1} Diệt World Boss [${currentBoss.name}] (+${gold} LT + ${itemToSend.name})`;
        db.prepare(
          'INSERT INTO mailbox (id, recipient_id, title, gold, item_json, claimed, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
        ).run(mailId, winner.charId, title, gold, JSON.stringify(itemToSend), Date.now());
        hub.notifyMailbox(winner.charId, title);
      }

      rewardText = `🏆 ${charRow.name} kết liễu [${currentBoss.name}]! Top sát thương đã nhận thưởng qua Hòm Thư!`;
      hub.broadcastWorldBossDefeated(currentBoss.name, String(charRow.name), rewardText);
    }

    hub.broadcastWorldBoss(currentBoss);
    res.json({ boss: currentBoss, defeated: defeatedNow, rewardText });
  });

  router.post('/admin/spawn', (req, res) => {
    const user = getAuthUser(db, req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Chỉ Admin mới được triệu hồi World Boss!' });
      return;
    }
    currentBoss = spawnBoss();
    hub.broadcastWorldBoss(currentBoss);
    const zName = ZONES[currentBoss.zone]?.name ?? currentBoss.zone;
    hub.broadcastAnnouncement(
      '🐉 WORLD BOSS TOÀN SERVER GIÁNG LÂM!',
      `[${currentBoss.rank}] ${currentBoss.name} (HP ${currentBoss.maxHp.toLocaleString()}) đã xuất hiện tại ${zName} (${currentBoss.x}, ${currentBoss.y})!`,
      'event'
    );
    res.status(201).json(currentBoss);
  });

  return router;
}
