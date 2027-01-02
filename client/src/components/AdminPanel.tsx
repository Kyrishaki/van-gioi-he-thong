import React, { useMemo, useState } from 'react';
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
      title="Quản trị"
      subtitle={`Tài khoản: ${authUser.username} [ADMIN] • Cấp ${char.level} • Tộc ${RACES[char.raceId ?? 'human'].shortName} • Phím tắt [F9]`}
      accent="#facc15"
    >
      {/* Top Quick Toggles Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-amber-400/40 bg-amber-950/20 p-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={store.toggleAdminGodMode}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 font-extrabold cursor-pointer transition ${
              adminGodMode
                ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/30'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400'
            }`}
          >
            <Crown className="h-3.5 w-3.5" /> God Mode (Bất Tử + CD 0.15s): {adminGodMode ? 'BẬT' : 'TẮT'}
          </button>

          <button
            onClick={store.toggleAdminBypassGates}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 font-extrabold cursor-pointer transition ${
              adminBypassGates
                ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" /> Bypass Cổng Vùng: {adminBypassGates ? 'BẬT' : 'TẮT'}
          </button>

          <button
            onClick={store.adminFullRestore}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 font-extrabold text-cyan-200 cursor-pointer hover:bg-cyan-500/30"
          >
            <Flame className="h-3.5 w-3.5" /> Hồi Full HP/MP/No/Khát
          </button>
        </div>

        <span className="text-[11px] font-bold text-amber-300">LC Hiện Tại: {derived.powerScore.toLocaleString()}</span>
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
            className={`rounded-[4px] px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition ${
              tab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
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
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Cấp Độ (1–9999)</label>
              <input
                type="number"
                min={1}
                max={9999}
                value={levelVal}
                onChange={(e) => setLevelVal(Number(e.target.value) || 1)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-extrabold text-[#f4ead6]"
              />
            </div>
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Linh Thạch (Gold)</label>
              <input
                type="number"
                min={0}
                value={goldVal}
                onChange={(e) => setGoldVal(Number(e.target.value) || 0)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-extrabold text-amber-300"
              />
            </div>
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Điểm Kỹ Năng (SP)</label>
              <input
                type="number"
                min={0}
                value={spVal}
                onChange={(e) => setSpVal(Number(e.target.value) || 0)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-extrabold text-emerald-300"
              />
            </div>
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Điểm Tự Do</label>
              <input
                type="number"
                min={0}
                value={freePtVal}
                onChange={(e) => setFreePtVal(Number(e.target.value) || 0)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm font-extrabold text-cyan-300"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-300 mb-1">Đổi Tộc Người (8 Tộc)</label>
              <select
                value={raceVal}
                onChange={(e) => setRaceVal(e.target.value as RaceId)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-[#f4ead6]"
              >
                {RACE_ORDER.map((rid) => (
                  <option key={rid} value={rid}>
                    {RACES[rid].icon} {RACES[rid].name} ({RACES[rid].shortDesc})
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
              <label className="block text-[11px] font-bold text-slate-300 mb-1">Đổi Hệ Thống (43 Hệ Thống)</label>
              <select
                value={sysVal}
                onChange={(e) => setSysVal(e.target.value as SystemId)}
                className="w-full rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-[#f4ead6]"
              >
                {SYSTEMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.rank}] {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-[4px] border border-slate-800 bg-slate-950 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-[#f4ead6]">8 Chỉ Số Gốc (Base Stats)</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setGoldVal((g) => g + 10000)}
                  className="rounded-[4px] border border-yellow-400/50 bg-yellow-500/15 px-2 py-1 text-[11px] font-bold text-yellow-300 cursor-pointer"
                >
                  +10,000 LT
                </button>
                {[50, 150, 500].map((v) => (
                  <button
                    key={v}
                    onClick={() =>
                      setBaseStatsVal({ atk: v, def: v, int: v, agi: v, vit: v, luk: v, spi: v, cha: v })
                    }
                    className="rounded-[4px] border border-cyan-400/50 bg-cyan-500/15 px-2 py-1 text-[11px] font-bold text-cyan-200 cursor-pointer"
                  >
                    Preset All {v}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setLevelVal(100);
                    setSpVal(30);
                  }}
                  className="rounded-[4px] border border-purple-400/50 bg-purple-500/15 px-2 py-1 text-[11px] font-bold text-purple-200 cursor-pointer"
                >
                  Preset Lv.100 + 30 SP
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-4">
              {STAT_KEYS.map((k) => (
                <div key={k} className="flex items-center justify-between rounded-[4px] border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                  <span className="font-bold" style={{ color: STAT_META[k].color }}>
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
                    className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-right font-extrabold text-[#f4ead6]"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={applyFormStats}
            className="w-full rounded-[4px] bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-black text-slate-950 shadow-lg cursor-pointer hover:brightness-110"
          >
            Áp Dụng Toàn Bộ Thông Số Lên Nhân Vật
          </button>
        </div>
      )}

      {/* TAB 2: TELEPORT */}
      {tab === 'teleport' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-[4px] border border-cyan-500/40 bg-cyan-950/25 p-3 space-y-2">
            <div className="font-extrabold text-cyan-300 flex items-center gap-1.5">
              <Compass className="h-4 w-4" /> Dịch Chuyển Theo Tọa Độ Chính Xác (Tự Động Bypass Cổng)
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <select
                value={tpZone}
                onChange={(e) => setTpZone(e.target.value as ZoneId)}
                className="sm:col-span-2 rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-2 font-bold text-[#f4ead6]"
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
                className="rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-2 font-bold text-[#f4ead6]"
              />
              <input
                type="number"
                value={tpY}
                onChange={(e) => setTpY(Number(e.target.value) || 0)}
                placeholder="Y"
                className="rounded-[4px] border border-slate-700 bg-slate-900 px-2.5 py-2 font-bold text-[#f4ead6]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => store.adminTeleport(tpZone, tpX, tpY)}
                className="rounded-[4px] bg-cyan-400 px-4 py-2 font-black text-slate-950 cursor-pointer"
              >
                Dịch Chuyển Ngay ({tpX}, {tpY})
              </button>
              <button
                onClick={() => store.adminTeleport(char.currentZone, 4500, 3500)}
                className="rounded-[4px] border border-slate-700 bg-slate-900 px-3 py-2 font-bold text-slate-200 cursor-pointer"
              >
                Nhảy Giữa Map Hiện Tại (4500, 3500)
              </button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <button
              onClick={() => store.adminTeleport('hub')}
              className="rounded-[4px] border border-amber-400/50 bg-amber-500/15 p-2.5 text-left font-bold text-amber-200 cursor-pointer hover:bg-amber-500/25"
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
                  className="rounded-[4px] border border-slate-800 bg-slate-950 p-2.5 text-left hover:border-cyan-400 cursor-pointer"
                >
                  <div className="font-extrabold truncate" style={{ color: z.accentColor }}>
                    {z.icon} {z.name}
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: r.color }}>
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
            className="rounded-[6px] border border-cyan-400/50 bg-cyan-950/30 p-4 text-left hover:bg-cyan-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-cyan-300">
              <Sparkles className="h-5 w-5" /> Mở Full 58 Kỹ Năng (SSS) + 25 Nút Cây Kỹ Năng
            </div>
            <p className="mt-1 text-slate-300">
              Mở khóa toàn bộ kỹ năng trong game, nâng tất cả lên cấp SSS, mở hết 5 nhánh Cây Kỹ Năng & tặng 20 SP.
            </p>
          </button>

          <button
            onClick={store.adminUnlockAllMaps}
            className="rounded-[6px] border border-emerald-400/50 bg-emerald-950/30 p-4 text-left hover:bg-emerald-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-emerald-300">
              <Unlock className="h-5 w-5" /> Mở Full 15 Bản Đồ Thế Giới
            </div>
            <p className="mt-1 text-slate-300">
              Xóa sạch sương mù trên mọi bản đồ, hiện toàn bộ 75 thành trì & đường mòn trên Minimap.
            </p>
          </button>

          <button
            onClick={store.adminGiveAllPasses}
            className="rounded-[6px] border border-purple-400/50 bg-purple-950/30 p-4 text-left hover:bg-purple-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-purple-300">
              <KeyRound className="h-5 w-5" /> Tặng Đủ 7 Lệnh Bài Nhập Cảnh Vùng
            </div>
            <p className="mt-1 text-slate-300">
              Thêm đủ 7 Lệnh Bài (Cơ Giới, Băng Hỏa, Long Châu, U Minh, Ma Tộc, Thiên Đình, Hỗn Độn) vào túi đồ.
            </p>
          </button>

          <button
            onClick={store.adminSpawnMythicGear}
            className="rounded-[6px] border border-rose-400/50 bg-rose-950/30 p-4 text-left hover:bg-rose-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-rose-300">
              <ShieldAlert className="h-5 w-5" /> Tạo Bộ 6 Thần Trang Cấp SSS
            </div>
            <p className="mt-1 text-slate-300">
              Tạo ngẫu nhiên đủ 6 món Vũ Khí, Phó Thủ, Giáp, Mũ, Giày, Pháp Bảo bậc SSS vào kho đồ để test sức mạnh.
            </p>
          </button>

          <button
            onClick={store.adminGiveLifeArtifacts}
            className="rounded-[6px] border border-amber-400/50 bg-amber-950/30 p-4 text-left hover:bg-amber-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-amber-300">
              Tặng Đủ 6 Bảo Vật Hộ Mệnh & Hồi Sinh
            </div>
            <p className="mt-1 text-slate-300">
              Thêm Bùa Thế Mạng, Thanh Liên Ngọc, Huyết Ngọc, Con Rối Thế Thân, Phượng Hoàng Vũ & Cửu Chuyển Châu SSS!
            </p>
          </button>

          <button
            onClick={() => store.adminAddAdvPoints(500)}
            className="rounded-[6px] border border-emerald-400/50 bg-emerald-950/30 p-4 text-left hover:bg-emerald-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-emerald-300">
              +500 Điểm Thành Tích Công Hội
            </div>
            <p className="mt-1 text-slate-300">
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
            className="sm:col-span-2 rounded-[6px] border border-yellow-400/60 bg-yellow-950/30 p-4 text-left hover:bg-yellow-950/50 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-yellow-300">
              Kích Hoạt Sự Kiện Bảo Vật Toàn Server Ngay Lập Tức
            </div>
            <p className="mt-1 text-slate-300">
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
            className="sm:col-span-2 rounded-[6px] border border-rose-500/60 bg-rose-950/35 p-4 text-left hover:bg-rose-950/55 cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-black text-rose-300">
              Triệu Hồi World Boss Toàn Server Ngay Lập Tức
            </div>
            <p className="mt-1 text-slate-300">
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
              className="flex-1 min-w-[200px] rounded-[4px] border border-slate-700 bg-slate-950 px-3 py-2 text-[#f4ead6] outline-none focus:border-amber-400"
            />
            <select
              value={spawnCat}
              onChange={(e) => setSpawnCat(e.target.value)}
              className="rounded-[4px] border border-slate-700 bg-slate-950 px-3 py-2 font-bold text-slate-200"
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
              <span className="text-slate-400 font-bold">SL:</span>
              <input
                type="number"
                min={1}
                max={999}
                value={spawnQty}
                onChange={(e) => setSpawnQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 rounded-[4px] border border-slate-700 bg-slate-950 px-2.5 py-2 text-center font-extrabold text-amber-300"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-[46vh] overflow-y-auto pr-1">
            {staticItemsList.map((it) => (
              <div
                key={it.templateId}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-slate-800 bg-slate-950 p-2.5"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#f4ead6] truncate">
                    {it.icon} {it.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {it.templateId} • {it.category}
                  </div>
                </div>
                <button
                  onClick={() => store.adminSpawnItem(it.templateId, spawnQty)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-amber-400 px-2.5 py-1.5 text-[11px] font-black text-slate-950 cursor-pointer hover:brightness-110"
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
