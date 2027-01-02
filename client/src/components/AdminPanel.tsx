import React, { useMemo, useState } from 'react';
import { inkOf } from '../utils/tone';
import { Compass, Crown, Flame, KeyRound, PackagePlus, ShieldAlert, Sparkles, Unlock } from 'lucide-react';
import type { CharacterStats, RaceId, SystemId, ZoneId } from '../../../shared/types';
import { STAT_KEYS, STAT_META } from '../../../shared/stats';
import { RACE_ORDER, RACES } from '../../../shared/races';
import { SYSTEMS } from '../../../shared/systems';
import { STATIC_ITEMS } from '../../../shared/items';
import { getRealmForZone, REALMS } from '../../../shared/realms';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type AdminTab = 'stats' | 'teleport' | 'unlocks' | 'spawn';

export const AdminPanel: React.FC = () => {
  const authUser = useGameStore((s) => s.authUser);
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const adminBypassGates = useGameStore((s) => s.adminBypassGates);
  const store = useGameStore();

  const [tab, setTab] = useState<AdminTab>('stats');

  // Local editable form state synced cleanly with user edits
  const [levelVal, setLevelVal] = useState(() => char?.level ?? 1);
  const [goldVal, setGoldVal] = useState(() => char?.gold ?? 0);
  const [spVal, setSpVal] = useState(() => char?.skillPoints ?? 0);
  const [freePtVal, setFreePtVal] = useState(() => char?.unspentStatPoints ?? 0);
  const [raceVal, setRaceVal] = useState<RaceId>(() => char?.raceId ?? 'human');
  const [sysVal, setSysVal] = useState<SystemId>(() => char?.systemId ?? 'signin');
  const [baseStatsVal, setBaseStatsVal] = useState<CharacterStats>(
    () =>
      char?.baseStats ?? {
        atk: 20,
        def: 20,
        int: 20,
        agi: 20,
        vit: 20,
        luk: 20,
        spi: 20,
        cha: 20,
      }
  );

  const [tpZone, setTpZone] = useState<ZoneId>(() => char?.currentZone ?? 'open_world');
  const [tpX, setTpX] = useState<number>(4500);
  const [tpY, setTpY] = useState<number>(3500);

  const [spawnQuery, setSpawnQuery] = useState('');
  const [spawnCat, setSpawnCat] = useState<string>('all');
  const [spawnQty, setSpawnQty] = useState<number>(1);

  const staticItemsList = useMemo(() => {
    const q = spawnQuery.trim().toLowerCase();
    return Object.values(STATIC_ITEMS).filter((it) => {
      if (spawnCat !== 'all' && it.category !== spawnCat) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.templateId.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [spawnQuery, spawnCat]);

  if (authUser?.role !== 'admin' || !char || !derived) return null;

  const applyFormStats = () => {
    store.adminSetStats({
      level: levelVal,
      gold: goldVal,
      skillPoints: spVal,
      unspentStatPoints: freePtVal,
      baseStats: baseStatsVal,
      raceId: raceVal,
      systemId: sysVal,
    });
  };

  return (
    <ModalShell
      title="Bảng Điều Khiển Admin (Test Toàn Diện)"
      subtitle={`Tài khoản: ${authUser.username} [ADMIN] • Cấp ${char.level} • Tộc ${RACES[char.raceId ?? 'human'].shortName} • Phím tắt [F9]`}
      accent="#facc15"
    >
      {/* Top Quick Toggles Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/40 bg-gold-wash p-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={store.toggleAdminGodMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer transition ${
              adminGodMode
                ? 'border-gold bg-gold text-ink '
                : 'border-line-2 bg-panel text-ink hover:border-gold'
            }`}
          >
            <Crown className="h-3.5 w-3.5" /> God Mode (Bất Tử + CD 0.15s): {adminGodMode ? 'BẬT' : 'TẮT'}
          </button>

          <button
            onClick={store.toggleAdminBypassGates}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer transition ${
              adminBypassGates
                ? 'border-jade bg-jade text-white'
                : 'border-line-2 bg-panel text-ink hover:border-jade'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" /> Bypass Cổng Vùng: {adminBypassGates ? 'BẬT' : 'TẮT'}
          </button>

          <button
            onClick={store.adminFullRestore}
            className="inline-flex items-center gap-1.5 rounded-lg border border-azure/70 bg-azure-wash px-3 py-1.5 font-semibold text-azure-ink cursor-pointer hover:bg-azure-wash"
          >
            <Flame className="h-3.5 w-3.5" /> Hồi Full HP/MP/No/Khát
          </button>
        </div>

        <span className="text-2xs font-semibold text-gold-ink">LC Hiện Tại: {derived.powerScore.toLocaleString()}</span>
      </div>

      {/* Sub-Tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { id: 'stats', label: 'Chỉ Số & Tộc / Hệ Thống' },
          { id: 'teleport', label: 'Dịch Chuyển (Teleport)' },
          { id: 'unlocks', label: 'Mở Full Kỹ Năng / Map / Đồ' },
          { id: 'spawn', label: 'Spawn Vật Phẩm' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as AdminTab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              tab === t.id ? 'bg-azure text-white' : 'bg-raise text-ink-2 hover:bg-raise'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: STATS / RACE / SYSTEM */}
      {tab === 'stats' && (
        <div className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-3 mb-1">Cấp Độ (1–9999)</label>
              <input
                type="number"
                min={1}
                max={9999}
                value={levelVal}
                onChange={(e) => setLevelVal(Number(e.target.value) || 1)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-sm font-semibold text-ink"
              />
            </div>
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-3 mb-1">Linh Thạch (Gold)</label>
              <input
                type="number"
                min={0}
                value={goldVal}
                onChange={(e) => setGoldVal(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-sm font-semibold text-gold-ink"
              />
            </div>
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-3 mb-1">Điểm Kỹ Năng (SP)</label>
              <input
                type="number"
                min={0}
                value={spVal}
                onChange={(e) => setSpVal(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-sm font-semibold text-jade-ink"
              />
            </div>
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-3 mb-1">Điểm Tự Do</label>
              <input
                type="number"
                min={0}
                value={freePtVal}
                onChange={(e) => setFreePtVal(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-sm font-semibold text-azure-ink"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-2 mb-1">Đổi Tộc Người (8 Tộc)</label>
              <select
                value={raceVal}
                onChange={(e) => setRaceVal(e.target.value as RaceId)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-2 text-xs font-semibold text-ink"
              >
                {RACE_ORDER.map((rid) => (
                  <option key={rid} value={rid}>
                    {RACES[rid].icon} {RACES[rid].name} ({RACES[rid].shortDesc})
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <label className="block text-2xs font-semibold text-ink-2 mb-1">Đổi Hệ Thống (43 Hệ Thống)</label>
              <select
                value={sysVal}
                onChange={(e) => setSysVal(e.target.value as SystemId)}
                className="w-full rounded-lg border border-line-2 bg-panel px-2.5 py-2 text-xs font-semibold text-ink"
              >
                {SYSTEMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.rank}] {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-line-2 bg-well p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-ink">8 Chỉ Số Gốc (Base Stats)</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setGoldVal((g) => g + 10000)}
                  className="rounded-lg border border-gold/70 bg-gold-wash px-2 py-1 text-2xs font-semibold text-gold-ink cursor-pointer"
                >
                  +10,000 LT
                </button>
                {[50, 150, 500].map((v) => (
                  <button
                    key={v}
                    onClick={() =>
                      setBaseStatsVal({ atk: v, def: v, int: v, agi: v, vit: v, luk: v, spi: v, cha: v })
                    }
                    className="rounded-lg border border-azure/70 bg-azure-wash px-2 py-1 text-2xs font-semibold text-azure-ink cursor-pointer"
                  >
                    Preset All {v}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setLevelVal(100);
                    setSpVal(30);
                  }}
                  className="rounded-lg border border-plum/70 bg-plum-wash px-2 py-1 text-2xs font-semibold text-plum-ink cursor-pointer"
                >
                  Preset Lv.100 + 30 SP
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-4">
              {STAT_KEYS.map((k) => (
                <div key={k} className="flex items-center justify-between rounded-lg border border-line-2 bg-panel px-2.5 py-1.5">
                  <span className="font-semibold" style={{ color: inkOf(STAT_META[k].color) }}>
                    {STAT_META[k].short}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={99999}
                    value={baseStatsVal[k]}
                    onChange={(e) =>
                      setBaseStatsVal((prev) => ({ ...prev, [k]: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-20 rounded border border-line-2 bg-well px-2 py-1 text-right font-semibold text-ink"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={applyFormStats}
            className="w-full rounded-lg bg-gold  py-2.5 text-sm font-semibold text-ink cursor-pointer hover:brightness-110"
          >
            Áp Dụng Toàn Bộ Thông Số Lên Nhân Vật
          </button>
        </div>
      )}

      {/* TAB 2: TELEPORT */}
      {tab === 'teleport' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-lg border border-azure/40 bg-azure-wash p-3 space-y-2">
            <div className="font-semibold text-azure-ink flex items-center gap-1.5">
              <Compass className="h-4 w-4" /> Dịch Chuyển Theo Tọa Độ Chính Xác (Tự Động Bypass Cổng)
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <select
                value={tpZone}
                onChange={(e) => setTpZone(e.target.value as ZoneId)}
                className="sm:col-span-2 rounded-lg border border-line-2 bg-panel px-2.5 py-2 font-semibold text-ink"
              >
                <option value="hub">Thánh Thành Trung Tâm (Hub)</option>
                {OPEN_WORLD_ZONE_IDS.map((zid) => (
                  <option key={zid} value={zid}>
                    {ZONES[zid].icon} {ZONES[zid].name} ({REALMS[getRealmForZone(zid)].name})
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={tpX}
                onChange={(e) => setTpX(Number(e.target.value) || 0)}
                placeholder="X"
                className="rounded-lg border border-line-2 bg-panel px-2.5 py-2 font-semibold text-ink"
              />
              <input
                type="number"
                value={tpY}
                onChange={(e) => setTpY(Number(e.target.value) || 0)}
                placeholder="Y"
                className="rounded-lg border border-line-2 bg-panel px-2.5 py-2 font-semibold text-ink"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => store.adminTeleport(tpZone, tpX, tpY)}
                className="rounded-lg bg-azure px-4 py-2 font-semibold text-white cursor-pointer"
              >
                Dịch Chuyển Ngay ({tpX}, {tpY})
              </button>
              <button
                onClick={() => store.adminTeleport(char.currentZone, 4500, 3500)}
                className="rounded-lg border border-line-2 bg-panel px-3 py-2 font-semibold text-ink cursor-pointer"
              >
                Nhảy Giữa Map Hiện Tại (4500, 3500)
              </button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <button
              onClick={() => store.adminTeleport('hub')}
              className="rounded-lg border border-gold/70 bg-gold-wash p-2.5 text-left font-semibold text-gold-ink cursor-pointer hover:bg-gold-wash"
            >
              Về Thánh Thành (Hub)
            </button>
            {OPEN_WORLD_ZONE_IDS.map((zid) => {
              const z = ZONES[zid];
              const r = REALMS[getRealmForZone(zid)];
              return (
                <button
                  key={zid}
                  onClick={() => store.adminTeleport(zid)}
                  className="rounded-lg border border-line-2 bg-well p-2.5 text-left hover:border-azure cursor-pointer"
                >
                  <div className="font-semibold truncate" style={{ color: inkOf(z.accentColor) }}>
                    {z.icon} {z.name}
                  </div>
                  <div className="mt-0.5 text-2xs" style={{ color: inkOf(r.color) }}>
                    {r.icon} {r.name} • Lv.{z.minLevel}+
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ONE-CLICK UNLOCKS */}
      {tab === 'unlocks' && (
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <button
            onClick={store.adminUnlockAllSkillsAndTree}
            className="rounded-lg border border-azure/70 bg-azure-wash p-4 text-left hover:bg-azure-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-azure-ink">
              <Sparkles className="h-5 w-5" /> Mở Full 58 Kỹ Năng (SSS) + 25 Nút Cây Kỹ Năng
            </div>
            <p className="mt-1 text-ink-2">
              Mở khóa toàn bộ kỹ năng trong game, nâng tất cả lên cấp SSS, mở hết 5 nhánh Cây Kỹ Năng & tặng 20 SP.
            </p>
          </button>

          <button
            onClick={store.adminUnlockAllMaps}
            className="rounded-lg border border-jade/70 bg-jade-wash p-4 text-left hover:bg-jade-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-jade-ink">
              <Unlock className="h-5 w-5" /> Mở Full 15 Bản Đồ Thế Giới
            </div>
            <p className="mt-1 text-ink-2">
              Xóa sạch sương mù trên mọi bản đồ, hiện toàn bộ 75 thành trì & đường mòn trên Minimap.
            </p>
          </button>

          <button
            onClick={store.adminGiveAllPasses}
            className="rounded-lg border border-plum/70 bg-plum-wash p-4 text-left hover:bg-plum-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-plum-ink">
              <KeyRound className="h-5 w-5" /> Tặng Đủ 7 Lệnh Bài Nhập Cảnh Vùng
            </div>
            <p className="mt-1 text-ink-2">
              Thêm đủ 7 Lệnh Bài (Cơ Giới, Băng Hỏa, Long Châu, U Minh, Ma Tộc, Thiên Đình, Hỗn Độn) vào túi đồ.
            </p>
          </button>

          <button
            onClick={store.adminSpawnMythicGear}
            className="rounded-lg border border-cinnabar/70 bg-cinnabar-wash p-4 text-left hover:bg-cinnabar-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-cinnabar-ink">
              <ShieldAlert className="h-5 w-5" /> Tạo Bộ 6 Thần Trang Cấp SSS
            </div>
            <p className="mt-1 text-ink-2">
              Tạo ngẫu nhiên đủ 6 món Vũ Khí, Phó Thủ, Giáp, Mũ, Giày, Pháp Bảo bậc SSS vào kho đồ để test sức mạnh.
            </p>
          </button>

          <button
            onClick={store.adminGiveLifeArtifacts}
            className="rounded-lg border border-gold/70 bg-gold-wash p-4 text-left hover:bg-gold-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-gold-ink">
              Tặng Đủ 6 Bảo Vật Hộ Mệnh & Hồi Sinh
            </div>
            <p className="mt-1 text-ink-2">
              Thêm Bùa Thế Mạng, Thanh Liên Ngọc, Huyết Ngọc, Con Rối Thế Thân, Phượng Hoàng Vũ & Cửu Chuyển Châu SSS!
            </p>
          </button>

          <button
            onClick={() => store.adminAddAdvPoints(500)}
            className="rounded-lg border border-jade/70 bg-jade-wash p-4 text-left hover:bg-jade-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-jade-ink">
              +500 Điểm Thành Tích Công Hội
            </div>
            <p className="mt-1 text-ink-2">
              Tăng nhanh hạng Mạo Hiểm Giả (F → SSS) và tự động đăng ký Công Hội nếu chưa vào.
            </p>
          </button>

          <button
            onClick={async () => {
              try {
                const res = await api.adminTriggerWorldEvent();
                store.setWorldEvent(res.event);
                sfx.playLevelUp();
                store.pushToast(
                  'Đã Kích Hoạt Sự Kiện Toàn Server!',
                  `[${res.event.relicRank}] ${res.event.relicName} rơi tại ${ZONES[res.event.zone]?.name} (${res.event.x}, ${res.event.y})`,
                  'system'
                );
              } catch (e) {
                store.pushToast('Lỗi Sự Kiện', e instanceof Error ? e.message : 'Thất bại', 'warn');
              }
            }}
            className="sm:col-span-2 rounded-lg border border-gold/70 bg-gold-wash p-4 text-left hover:bg-gold-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-gold-ink">
              Kích Hoạt Sự Kiện Bảo Vật Toàn Server Ngay Lập Tức
            </div>
            <p className="mt-1 text-ink-2">
              Sinh ngẫu nhiên một Bảo Vật SSS/Hồi Sinh mới trên Thế Giới Mở và phát thông báo toàn server!
            </p>
          </button>

          <button
            onClick={async () => {
              try {
                const boss = await api.adminSpawnWorldBoss();
                store.setWorldBoss(boss);
                sfx.playLevelUp();
                store.pushToast(
                  'Đã Triệu Hồi World Boss Toàn Server!',
                  `[${boss.rank}] ${boss.name} (${boss.maxHp.toLocaleString()} HP) tại ${ZONES[boss.zone]?.name} (${boss.x}, ${boss.y})`,
                  'system'
                );
              } catch (e) {
                store.pushToast('Lỗi Triệu Hồi Boss', e instanceof Error ? e.message : 'Thất bại', 'warn');
              }
            }}
            className="sm:col-span-2 rounded-lg border border-cinnabar/70 bg-cinnabar-wash p-4 text-left hover:bg-cinnabar-wash cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-cinnabar-ink">
              Triệu Hồi World Boss Toàn Server Ngay Lập Tức
            </div>
            <p className="mt-1 text-ink-2">
              Triệu hồi ngay Boss Thế Giới chung HP cho toàn bộ người chơi cùng đánh và nhận thưởng Top Sát Thương qua Hòm Thư!
            </p>
          </button>
        </div>
      )}

      {/* TAB 4: SPAWN ANY ITEM */}
      {tab === 'spawn' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={spawnQuery}
              onChange={(e) => setSpawnQuery(e.target.value)}
              placeholder="Tìm tên hoặc templateId vật phẩm..."
              className="flex-1 min-w-[200px] rounded-lg border border-line-2 bg-well px-3 py-2 text-ink outline-none focus:border-gold"
            />
            <select
              value={spawnCat}
              onChange={(e) => setSpawnCat(e.target.value)}
              className="rounded-lg border border-line-2 bg-well px-3 py-2 font-semibold text-ink"
            >
              <option value="all">Tất cả loại</option>
              <option value="artifact">Bảo Vật Hộ Mệnh/Hồi Sinh (artifact)</option>
              <option value="pass">Lệnh Bài Vùng (pass)</option>
              <option value="pill">Đan Dược (pill)</option>
              <option value="consumable">Tiêu Hao (consumable)</option>
              <option value="chest">Rương Báu (chest)</option>
              <option value="map">Bản Đồ (map)</option>
              <option value="material">Nguyên Liệu (material)</option>
              <option value="seed">Hạt Giống (seed)</option>
              <option value="bait">Mồi Câu (bait)</option>
              <option value="tool">Công Cụ Mở Khóa (tool)</option>
            </select>
            <div className="flex items-center gap-1.5">
              <span className="text-ink-3 font-semibold">SL:</span>
              <input
                type="number"
                min={1}
                max={999}
                value={spawnQty}
                onChange={(e) => setSpawnQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 rounded-lg border border-line-2 bg-well px-2.5 py-2 text-center font-semibold text-gold-ink"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-[46vh] overflow-y-auto pr-1">
            {staticItemsList.map((it) => (
              <div
                key={it.templateId}
                className="flex items-center justify-between gap-2 rounded-lg border border-line-2 bg-well p-2.5"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-ink truncate">
                    {it.icon} {it.name}
                  </div>
                  <div className="text-2xs text-ink-3 truncate">
                    {it.templateId} • {it.category}
                  </div>
                </div>
                <button
                  onClick={() => store.adminSpawnItem(it.templateId, spawnQty)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gold px-2.5 py-1.5 text-2xs font-semibold text-ink cursor-pointer hover:brightness-110"
                >
                  <PackagePlus className="h-3.5 w-3.5" /> +{spawnQty}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </ModalShell>
  );
};
