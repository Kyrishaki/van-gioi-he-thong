import React, { useEffect, useState } from 'react';
import { inkOf } from '../utils/tone';
import { Building2, Coins, Crown, RefreshCw, Shield, Store, Swords, Truck, Users } from 'lucide-react';
import type {
  CaravanMissionState,
  CityBuildingKey,
  CityMarketListing,
  GuildKind,
  GuildRoleKey,
  PartyInfo,
  PlayerCityInfo,
  PlayerGuildInfo,
  ZoneId,
} from '../../../shared/types';
import { computeDerivedStats } from '../../../shared/stats';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { ErrorRetryBanner, PanelSkeleton } from './UiStates';

const GUILD_KIND_LABEL: Record<GuildKind, { label: string; icon: string; color: string }> = {
  sect: { label: 'Tông Môn / Tiên Phái', icon: '', color: '#17608f' },
  guild: { label: 'Bang Hội Tự Do', icon: '', color: '#b57a00' },
  merchant: { label: 'Thương Hội Buôn Bán', icon: '', color: '#4ade80' },
  shadow: { label: 'Ám Sát Các / Tà Đạo', icon: '', color: '#a855f7' },
};

const ROLE_OPTIONS: Array<{ key: GuildRoleKey; label: string }> = [
  { key: 'leader', label: 'Bang Chủ / Tông Chủ' },
  { key: 'vice_leader', label: 'Phó Bang / Phó Tông' },
  { key: 'elder', label: 'Trưởng Lão' },
  { key: 'merchant_master', label: 'Chưởng Quỹ Chợ' },
  { key: 'city_lord', label: 'Thành Chủ' },
  { key: 'elite', label: 'Tinh Anh' },
  { key: 'member', label: 'Thành Viên' },
];

const BUILDING_LABELS: Record<CityBuildingKey, { name: string; icon: string; desc: string }> = {
  market: { name: 'Thương Hội Chợ', icon: '', desc: 'Mở rộng sạp hàng & thu thuế chợ.' },
  guild_hall: { name: 'Đại Điện Công Hội', icon: '', desc: 'Tăng uy danh & chiêu mộ nhân tài.' },
  forge: { name: 'Lò Rèn Thành', icon: '', desc: 'Nâng chất lượng trang bị chế tác.' },
  walls: { name: 'Tường Thành Hộ Vệ', icon: '', desc: 'Tăng phòng thủ khu an toàn thành trì.' },
  spirit_vein: { name: 'Linh Mạch Tu Luyện', icon: '', desc: 'Tăng tốc độ hồi phục linh khí khu thành.' },
};

export const FactionCityPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const store = useGameStore();

  const [tab, setTab] = useState<'guilds' | 'cities' | 'party'>('guilds');
  const [guilds, setGuilds] = useState<PlayerGuildInfo[]>([]);
  const [cities, setCities] = useState<PlayerCityInfo[]>([]);
  const [parties, setParties] = useState<PartyInfo[]>([]);
  const [partyName, setPartyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create Guild state
  const [gName, setGName] = useState('');
  const [gKind, setGKind] = useState<GuildKind>('sect');
  const [gMotto, setGMotto] = useState('');
  const [gTitle, setGTitle] = useState('Tông Chủ');
  const [donateAmt, setDonateAmt] = useState(100);
  const [roleDraft, setRoleDraft] = useState<Record<string, { roleKey: GuildRoleKey; customTitle: string }>>({});

  // Create City state
  const [cName, setCName] = useState('');
  const [cMarketName, setCMarketName] = useState('');
  const [cZone, setCZone] = useState<ZoneId>('open_world');
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [cityMarket, setCityMarket] = useState<CityMarketListing[]>([]);
  const [listItemUid, setListItemUid] = useState('');
  const [listPrice, setListPrice] = useState(120);
  const [taxDraft, setTaxDraft] = useState<number>(5);
  const [lordTitleDraft, setLordTitleDraft] = useState<string>('Thành Chủ');

  const refreshAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [gList, cList, pList] = await Promise.all([api.listGuilds(), api.listCities(), api.listParties()]);
      setGuilds(gList);
      setCities(cList);
      setParties(pList);
      store.setWorldCities(cList);
      if (!selectedCityId && cList.length > 0) {
        setSelectedCityId(cList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Bang hội & Thành trì.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    if (!selectedCityId) return;
    api
      .getCityMarket(selectedCityId)
      .then(setCityMarket)
      .catch(() => {});
    const city = cities.find((c) => c.id === selectedCityId);
    if (city) {
      setTaxDraft(city.taxRate);
      setLordTitleDraft(city.roles?.city_lord ?? 'Thành Chủ');
    }
  }, [selectedCityId, cities.length]);

  if (!char) return null;

  const myGuild = guilds.find((g) => g.members.some((m) => m.charId === char.id)) ?? null;
  const myGuildMember = myGuild?.members.find((m) => m.charId === char.id) ?? null;
  const canManageRoles = myGuildMember && ['leader', 'vice_leader'].includes(myGuildMember.roleKey);
  const selectedCity = cities.find((c) => c.id === selectedCityId) ?? cities[0] ?? null;

  const handleCreateGuild = async () => {
    try {
      const res = await api.createGuild({
        charId: char.id,
        name: gName,
        kind: gKind,
        motto: gMotto,
        homeZone: char.currentZone,
        leaderTitle: gTitle,
      });
      store.updateCharacter((c) => ({ ...c, gold: res.newGold, guildId: res.guild.id }));
      setGName('');
      sfx.playLevelUp();
      store.pushToast('Khai Tông Lập Bang!', `Đã thành lập [${res.guild.name}]!`, 'system');
      await refreshAll();
    } catch (e) {
      store.pushToast('Không thể lập Bang Hội', e instanceof Error ? e.message : 'Lỗi máy chủ', 'warn');
    }
  };

  const handleCreateCity = async () => {
    try {
      const res = await api.createCity({
        charId: char.id,
        name: cName,
        marketName: cMarketName || undefined,
        zone: cZone,
        guildId: myGuild?.id,
      });
      store.updateCharacter((c) => ({ ...c, gold: res.newGold }));
      setCName('');
      setCMarketName('');
      setSelectedCityId(res.city.id);
      sfx.playLevelUp();
      store.pushToast('Kiến Lập Thành Trì!', `Đã xây dựng [${res.city.name}] & chợ riêng [${res.city.marketName}]!`, 'system');
      await refreshAll();
    } catch (e) {
      store.pushToast('Không thể lập Thành Trì', e instanceof Error ? e.message : 'Lỗi máy chủ', 'warn');
    }
  };

  return (
    <ModalShell
      title="Bang Hội, Tông Môn, Thành Trì & Chợ Người Chơi"
      subtitle={`Linh Thạch: ${char.gold.toLocaleString()} • Thành trì tự trị vẫn tự vận hành nếu người chơi chưa lập`}
      accent="#a855f7"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('guilds')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'guilds' ? 'bg-azure text-white' : 'bg-raise text-ink-2'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Bang Hội / Tông Môn ({guilds.length})
          </button>
          <button
            onClick={() => setTab('cities')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'cities' ? 'bg-plum text-white' : 'bg-raise text-ink-2'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" /> Thành Trì & Chợ ({cities.length})
          </button>
          <button
            onClick={() => setTab('party')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'party' ? 'bg-azure text-white' : 'bg-raise text-ink-2'
            }`}
          >
            <Truck className="h-3.5 w-3.5" /> Áp Tiêu & Tổ Đội ({parties.length})
          </button>
        </div>

        <button
          onClick={refreshAll}
          className="inline-flex items-center gap-1 rounded-lg border border-line-2 bg-panel px-3 py-1.5 text-xs font-semibold text-ink cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm Mới
        </button>
      </div>

      {/* TAB 1: PLAYER GUILDS & ROLES */}
      {error && (
        <div className="mb-3">
          <ErrorRetryBanner message={error} onRetry={refreshAll} />
        </div>
      )}
      {loading && guilds.length === 0 && cities.length === 0 && (
        <PanelSkeleton compact label="Đang tải dữ liệu Bang hội & Thành trì..." />
      )}
      {!(loading && guilds.length === 0 && cities.length === 0) && tab === 'guilds' && (
        <div className="grid gap-4 lg:grid-cols-12 text-xs">
          <div className="lg:col-span-5 space-y-3">
            {myGuild ? (
              <div className="rounded-lg border border-gold/70 bg-well p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xs font-semibold" style={{ color: inkOf(GUILD_KIND_LABEL[myGuild.kind].color) }}>
                      {GUILD_KIND_LABEL[myGuild.kind].icon} {GUILD_KIND_LABEL[myGuild.kind].label} • Lv.{myGuild.level}
                    </div>
                    <h3 className="text-lg font-semibold text-ink">{myGuild.name}</h3>
                  </div>
                  <button
                    onClick={async () => {
                      await api.leaveGuild(myGuild.id, char.id);
                      store.updateCharacter((c) => ({ ...c, guildId: null }));
                      await refreshAll();
                    }}
                    className="rounded-lg border border-cinnabar/40 bg-cinnabar-wash px-2.5 py-1 text-2xs font-semibold text-cinnabar-ink cursor-pointer"
                  >
                    Rời Bang
                  </button>
                </div>

                <p className="italic text-ink-3">“{myGuild.motto}”</p>

                <div className="flex items-center justify-between rounded-lg border border-line-2 bg-panel p-2.5">
                  <span className="font-semibold text-gold-ink">
                    Ngân Khố: {myGuild.treasuryGold.toLocaleString()} LT
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={10}
                      value={donateAmt}
                      onChange={(e) => setDonateAmt(Math.max(10, Number(e.target.value) || 10))}
                      className="w-16 rounded border border-line-2 bg-well px-2 py-1 text-right font-semibold text-ink"
                    />
                    <button
                      onClick={async () => {
                        try {
                          const res = await api.donateGuild(myGuild.id, char.id, donateAmt);
                          store.updateCharacter((c) => ({ ...c, gold: res.newGold }));
                          sfx.playTrade();
                          await refreshAll();
                        } catch (e) {
                          store.pushToast('Lỗi Cống Hiến', e instanceof Error ? e.message : 'Thất bại', 'warn');
                        }
                      }}
                      className="rounded-lg bg-gold px-2.5 py-1 font-semibold text-ink cursor-pointer"
                    >
                      Cống Hiến
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  <div className="font-semibold text-azure-ink">Thành Viên & Vai Trò ({myGuild.members.length}):</div>
                  {myGuild.members.map((m) => {
                    const draft = roleDraft[m.charId] ?? { roleKey: m.roleKey, customTitle: m.customTitle };
                    return (
                      <div key={m.charId} className="rounded-lg border border-line-2 bg-panel p-2 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-ink">
                            {m.roleKey === 'leader' ? '' : ''}
                            {m.name}
                          </span>
                          <span className="rounded bg-plum-wash px-2 py-0.5 text-2xs font-semibold text-plum-ink">
                            {m.customTitle} ({m.contribution}đ)
                          </span>
                        </div>
                        {canManageRoles && (
                          <div className="flex flex-wrap gap-1">
                            <select
                              value={draft.roleKey}
                              onChange={(e) =>
                                setRoleDraft((prev) => ({
                                  ...prev,
                                  [m.charId]: { ...draft, roleKey: e.target.value as GuildRoleKey },
                                }))
                              }
                              className="rounded border border-line-2 bg-well px-1.5 py-1 text-2xs text-ink"
                            >
                              {ROLE_OPTIONS.map((ro) => (
                                <option key={ro.key} value={ro.key}>
                                  {ro.label}
                                </option>
                              ))}
                            </select>
                            <input
                              value={draft.customTitle}
                              onChange={(e) =>
                                setRoleDraft((prev) => ({
                                  ...prev,
                                  [m.charId]: { ...draft, customTitle: e.target.value },
                                }))
                              }
                              placeholder="Danh hiệu..."
                              className="flex-1 min-w-[80px] rounded border border-line-2 bg-well px-2 py-1 text-2xs text-ink"
                            />
                            <button
                              onClick={async () => {
                                await api.assignGuildRole(myGuild.id, {
                                  actorCharId: char.id,
                                  targetCharId: m.charId,
                                  roleKey: draft.roleKey,
                                  customTitle: draft.customTitle,
                                });
                                sfx.playSystemDing();
                                await refreshAll();
                              }}
                              className="rounded bg-azure px-2 py-1 text-2xs font-semibold text-white cursor-pointer"
                            >
                              Bổ Nhiệm
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-gold/40 bg-well p-4 space-y-2.5">
                <div className="text-sm font-semibold text-gold-ink flex items-center gap-1.5">
                  <Crown className="h-4 w-4" /> Khai Tông Lập Bang / Thương Hội (300 LT)
                </div>
                <input
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="Tên Bang Hội / Tông Môn..."
                  className="w-full rounded-lg border border-line-2 bg-panel px-3 py-2 text-ink outline-none focus:border-gold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={gKind}
                    onChange={(e) => setGKind(e.target.value as GuildKind)}
                    className="rounded-lg border border-line-2 bg-panel px-2.5 py-2 font-semibold text-ink"
                  >
                    {(Object.keys(GUILD_KIND_LABEL) as GuildKind[]).map((k) => (
                      <option key={k} value={k}>
                        {GUILD_KIND_LABEL[k].icon} {GUILD_KIND_LABEL[k].label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={gTitle}
                    onChange={(e) => setGTitle(e.target.value)}
                    placeholder="Chức danh chủ..."
                    className="rounded-lg border border-line-2 bg-panel px-3 py-2 text-ink"
                  />
                </div>
                <input
                  value={gMotto}
                  onChange={(e) => setGMotto(e.target.value)}
                  placeholder="Tôn chỉ / Khẩu hiệu Bang Hội..."
                  className="w-full rounded-lg border border-line-2 bg-panel px-3 py-2 text-ink"
                />
                <button
                  disabled={gName.trim().length < 3 || char.gold < 300}
                  onClick={handleCreateGuild}
                  className="w-full rounded-lg bg-gold  py-2 font-semibold text-ink disabled:opacity-40 cursor-pointer"
                >
                  Thành Lập Ngay (-300 LT)
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-2 max-h-[56vh] overflow-y-auto pr-1">
            <div className="font-semibold text-ink-2">Danh Sách Bang Hội & Tông Môn Toàn Server:</div>
            {guilds.length === 0 && (
              <div className="rounded-lg border border-line-2 bg-well p-4 text-ink-3">
                Chưa có Bang Hội người chơi nào. Hãy là người đầu tiên khai tông lập phái!
              </div>
            )}
            {guilds.map((g) => {
              const isMember = g.members.some((m) => m.charId === char.id);
              const meta = GUILD_KIND_LABEL[g.kind];
              return (
                <div key={g.id} className="rounded-lg border border-line-2 bg-well p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-ink">
                        {meta.icon} {g.name}
                      </span>
                      <span className="rounded bg-gold-wash px-2 py-0.5 text-2xs font-semibold text-gold-ink">
                        Lv.{g.level}
                      </span>
                    </div>
                    <div className="text-2xs text-ink-3">
                      Chủ: <b className="text-azure-ink">{g.leaderName}</b> • Thành viên: {g.members.length} • Ngân khố: {g.treasuryGold} LT
                    </div>
                  </div>
                  {!myGuild && !isMember && (
                    <button
                      onClick={async () => {
                        await api.joinGuild(g.id, char.id);
                        store.updateCharacter((c) => ({ ...c, guildId: g.id }));
                        sfx.playSystemDing();
                        await refreshAll();
                      }}
                      className="rounded-lg bg-azure px-3.5 py-1.5 font-semibold text-white cursor-pointer"
                    >
                      Gia Nhập
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER & AUTONOMOUS CITIES + PLAYER MARKETS */}
      {tab === 'cities' && (
        <div className="grid gap-4 lg:grid-cols-12 text-xs">
          <div className="lg:col-span-5 space-y-3">
            {/* Found New Player City */}
            <div className="rounded-lg border border-plum/40 bg-well p-3 space-y-2">
              <div className="font-semibold text-plum-ink flex items-center gap-1.5">
                <Shield className="h-4 w-4" /> Kiến Lập Thành Trì & Chợ Người Chơi (600 LT)
              </div>
              <input
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Tên Thành Trì mới..."
                className="w-full rounded-lg border border-line-2 bg-panel px-3 py-1.5 text-ink"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={cMarketName}
                  onChange={(e) => setCMarketName(e.target.value)}
                  placeholder="Tên Chợ Thành..."
                  className="rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-ink"
                />
                <select
                  value={cZone}
                  onChange={(e) => setCZone(e.target.value as ZoneId)}
                  className="rounded-lg border border-line-2 bg-panel px-2 py-1.5 font-semibold text-ink"
                >
                  {OPEN_WORLD_ZONE_IDS.map((z) => (
                    <option key={z} value={z}>
                      {ZONES[z].name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                disabled={cName.trim().length < 3 || char.gold < 600}
                onClick={handleCreateCity}
                className="w-full rounded-lg bg-plum  py-2 font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                Xây Thành Trì & Lập Chợ (-600 LT)
              </button>
            </div>

            {/* City List (Autonomous NPC + Player Cities) */}
            <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
              {cities.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCityId(c.id)}
                  className={`w-full rounded-lg border p-2.5 text-left transition cursor-pointer ${
                    selectedCity?.id === c.id
                      ? 'border-plum bg-plum-wash'
                      : 'border-line-2 bg-well hover:border-line-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink truncate">
                      {c.isAutonomous ? '' : ''}
                      {c.name}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-2xs font-semibold ${
                        c.isAutonomous ? 'bg-azure-wash text-azure-ink' : 'bg-gold-wash text-gold-ink'
                      }`}
                    >
                      {c.isAutonomous ? 'Tự Trị NPC' : 'Người Chơi'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-2xs text-ink-3">
                    {ZONES[c.zone]?.name ?? c.zone} • Thành Chủ: {c.ownerName} • Thuế {c.taxRate}% • Quỹ {c.treasuryGold} LT
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* RIGHT: CITY DETAILS, BUILDINGS & CITY MARKET */}
          <div className="lg:col-span-7 space-y-3">
            {selectedCity && (
              <>
                <div className="rounded-lg border border-line-2 bg-well p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-ink">
                        {selectedCity.isAutonomous ? '' : ''}
                        {selectedCity.name} (Lv.{selectedCity.level})
                      </h3>
                      <div className="text-2xs text-azure-ink">
                        Chợ: {selectedCity.marketName} • Quỹ Thành: {selectedCity.treasuryGold} LT • Thuế: {selectedCity.taxRate}%
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedCity.isAutonomous && (
                        <button
                          disabled={char.gold < 1200}
                          onClick={async () => {
                            try {
                              const res = await api.takeoverCity(selectedCity.id, char.id, myGuild?.id);
                              store.updateCharacter((c) => ({ ...c, gold: res.newGold }));
                              sfx.playLevelUp();
                              store.pushToast(
                                'Tiếp Quản Thành Trì!',
                                `Bạn đã trở thành Thành Chủ của [${res.city.name}]!`,
                                'system'
                              );
                              await refreshAll();
                            } catch (e) {
                              store.pushToast(
                                'Không thể tiếp quản',
                                e instanceof Error ? e.message : 'Lỗi máy chủ',
                                'warn'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-gold px-3 py-1.5 font-semibold text-ink disabled:opacity-40 cursor-pointer"
                        >
                          <Swords className="h-3.5 w-3.5" /> Tiếp Quản (1200 LT)
                        </button>
                      )}
                      <button
                        onClick={() => store.travelToZone(selectedCity.zone)}
                        className="rounded-lg bg-azure px-3 py-1.5 font-semibold text-white cursor-pointer"
                      >
                        Tới Vùng Này
                      </button>
                    </div>
                  </div>

                  {/* Buildings Grid */}
                  <div className="grid gap-1.5 sm:grid-cols-5">
                    {(Object.keys(BUILDING_LABELS) as CityBuildingKey[]).map((bk) => {
                      const bMeta = BUILDING_LABELS[bk];
                      const lv = selectedCity.buildings[bk] ?? 1;
                      const cost = 200 * lv;
                      const isOwner = !selectedCity.isAutonomous && selectedCity.ownerCharId === char.id;
                      return (
                        <div key={bk} className="rounded-lg border border-line-2 bg-panel p-2 text-center">
                          <div className="text-lg">{bMeta.icon}</div>
                          <div className="text-2xs font-semibold text-ink truncate">{bMeta.name}</div>
                          <div className="text-2xs font-semibold text-gold-ink">Lv.{lv}</div>
                          {(isOwner || selectedCity.isAutonomous) && lv < 10 && (
                            <button
                              disabled={char.gold < cost}
                              onClick={async () => {
                                try {
                                  const res = await api.upgradeCityBuilding(selectedCity.id, char.id, bk);
                                  store.updateCharacter((c) => ({ ...c, gold: res.newGold }));
                                  sfx.playForge();
                                  await refreshAll();
                                } catch (e) {
                                  store.pushToast('Không thể nâng cấp', e instanceof Error ? e.message : 'Lỗi', 'warn');
                                }
                              }}
                              className="mt-1 w-full rounded bg-plum py-0.5 text-2xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                            >
                              +{cost} LT
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Owner Tax & Role Config */}
                  {!selectedCity.isAutonomous && selectedCity.ownerCharId === char.id && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-line-2 pt-2">
                      <span className="font-semibold text-gold-ink">Cài đặt Thành Chủ:</span>
                      <label className="flex items-center gap-1 text-2xs">
                        Thuế (%):
                        <input
                          type="number"
                          min={0}
                          max={15}
                          value={taxDraft}
                          onChange={(e) => setTaxDraft(Math.max(0, Math.min(15, Number(e.target.value) || 0)))}
                          className="w-14 rounded border border-line-2 bg-panel px-1.5 py-1 text-ink"
                        />
                      </label>
                      <input
                        value={lordTitleDraft}
                        onChange={(e) => setLordTitleDraft(e.target.value)}
                        placeholder="Chức danh Thành Chủ..."
                        className="rounded border border-line-2 bg-panel px-2 py-1 text-ink"
                      />
                      <button
                        onClick={async () => {
                          await api.configCity(selectedCity.id, {
                            charId: char.id,
                            taxRate: taxDraft,
                            roles: { city_lord: lordTitleDraft },
                          });
                          sfx.playSystemDing();
                          await refreshAll();
                        }}
                        className="rounded-lg bg-gold px-3 py-1 font-semibold text-ink cursor-pointer"
                      >
                        Lưu Cấu Hình
                      </button>
                    </div>
                  )}
                </div>

                {/* City Market */}
                <div className="rounded-lg border border-line-2 bg-well p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-gold-ink flex items-center gap-1.5">
                      <Store className="h-4 w-4" /> Sạp Hàng Tại {selectedCity.marketName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={listItemUid}
                        onChange={(e) => setListItemUid(e.target.value)}
                        className="max-w-[160px] rounded-lg border border-line-2 bg-panel px-2 py-1 text-2xs text-ink"
                      >
                        <option value="">-- Chọn đồ bán --</option>
                        {char.inventory.map((it) => (
                          <option key={it.uid} value={it.uid}>
                            {it.icon} {it.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={10}
                        value={listPrice}
                        onChange={(e) => setListPrice(Math.max(10, Number(e.target.value) || 10))}
                        className="w-16 rounded-lg border border-line-2 bg-panel px-2 py-1 text-right text-gold-ink font-semibold"
                      />
                      <button
                        disabled={!listItemUid}
                        onClick={async () => {
                          const it = char.inventory.find((x) => x.uid === listItemUid);
                          if (!it) return;
                          const single = { ...it, quantity: 1 };
                          await api.listCityMarketItem(selectedCity.id, char.id, single, listPrice);
                          store.removeItemFromInventory(it.uid, 1);
                          setListItemUid('');
                          sfx.playTrade();
                          const next = await api.getCityMarket(selectedCity.id);
                          setCityMarket(next);
                        }}
                        className="rounded-lg bg-jade px-2.5 py-1 font-semibold text-white disabled:opacity-40 cursor-pointer"
                      >
                        Bày Bán
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 max-h-48 overflow-y-auto pr-1">
                    {cityMarket.map((cm) => (
                      <div key={cm.id} className="flex items-center justify-between gap-2 rounded-lg border border-line-2 bg-panel p-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-ink truncate">
                            {cm.item.icon} {cm.item.name}
                          </div>
                          <div className="text-2xs text-ink-3 truncate">
                            {cm.isNpcStock ? 'Hàng Thành Tự Trị' : `Bán bởi ${cm.sellerName}`}
                          </div>
                        </div>
                        <button
                          disabled={char.gold < cm.price || cm.sellerCharId === char.id}
                          onClick={async () => {
                            try {
                              const res = await api.buyCityMarketItem(selectedCity.id, cm.id, char.id);
                              store.updateCharacter((c) => ({ ...c, gold: res.newGold }));
                              store.addItemToInventory(res.item);
                              sfx.playTrade();
                              store.pushToast(
                                'Mua Tại Chợ Thành!',
                                `Nhận [${res.item.name}] (Thuế ${res.taxGold} LT vào quỹ thành).`,
                                'loot'
                              );
                              await refreshAll();
                              setCityMarket(await api.getCityMarket(selectedCity.id));
                            } catch (e) {
                              store.pushToast('Không thể mua', e instanceof Error ? e.message : 'Lỗi', 'warn');
                            }
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-gold px-2.5 py-1 text-2xs font-semibold text-ink disabled:opacity-40 cursor-pointer"
                        >
                          <Coins className="h-3 w-3" /> {cm.price} LT
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CO-OP PARTIES & CARAVAN ESCORT */}
      {tab === 'party' && (() => {
        const myParty = parties.find((p) => p.members.some((m) => m.charId === char.id)) ?? null;
        const myPowerScore = computeDerivedStats(char).powerScore;
        const caravan = store.caravan;
        const caravanTiers: Array<{
          tier: CaravanMissionState['tier'];
          label: string;
          deposit: number;
          reward: number;
          adv: number;
          preferredZone: ZoneId;
          fallbackName: string;
          fallbackX: number;
          fallbackY: number;
          badge: string;
        }> = [
          {
            tier: 'D',
            label: 'Hạng D — Cận Thành',
            deposit: 70,
            reward: 140,
            adv: 25,
            preferredZone: 'open_world',
            fallbackName: 'Nhân Tộc Hoàng Thành',
            fallbackX: 900,
            fallbackY: 900,
            badge: 'text-jade-ink border-jade/40 bg-jade-wash',
          },
          {
            tier: 'B',
            label: 'Hạng B — Cổ Lâm Tuyến',
            deposit: 140,
            reward: 308,
            adv: 45,
            preferredZone: 'forest',
            fallbackName: 'Thanh Mộc Thương Thành',
            fallbackX: 1650,
            fallbackY: 1650,
            badge: 'text-azure-ink border-azure/40 bg-azure-wash',
          },
          {
            tier: 'A',
            label: 'Hạng A — Ma Vực Tuyến',
            deposit: 240,
            reward: 600,
            adv: 75,
            preferredZone: 'demon_realm',
            fallbackName: 'Huyết Ma Thành',
            fallbackX: 1750,
            fallbackY: 1750,
            badge: 'text-plum-ink border-plum/40 bg-plum-wash',
          },
          {
            tier: 'S',
            label: 'Hạng S — Tiên Giới Huyền Tiêu',
            deposit: 400,
            reward: 1120,
            adv: 120,
            preferredZone: 'heaven_realm',
            fallbackName: 'Lăng Tiêu Bảo Thành',
            fallbackX: 1650,
            fallbackY: 1650,
            badge: 'text-gold-ink border-gold/70 bg-gold-wash',
          },
        ];

        return (
          <div className="grid gap-4 lg:grid-cols-12 text-xs">
            {/* LEFT: CO-OP PARTY */}
            <div className="lg:col-span-6 space-y-3">
              <div className="rounded-lg border border-azure/40 bg-well p-4 space-y-2.5">
                <div className="font-semibold text-azure-ink flex items-center gap-1.5 text-sm">
                  <Users className="h-4 w-4" /> Tổ Đội Đồng Hành (2–4 Người)
                </div>
                <p className="text-2xs text-ink-3">
                  Lập đội đi bí cảnh, săn World Boss và bảo kê xe tiêu. Tối đa 4 thành viên mỗi tổ đội.
                </p>

                {myParty ? (
                  <div className="rounded-lg border border-azure/40 bg-azure-wash p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-ink text-sm">{myParty.name}</div>
                        <div className="text-2xs text-azure-ink">
                          Đội Trưởng: {myParty.leaderName} • {myParty.members.length}/4 Thành Viên
                        </div>
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await api.leaveParty(myParty.id, char.id);
                            sfx.playSystemDing();
                            store.pushToast('Rời Tổ Đội', `Đã rời khỏi [${myParty.name}].`, 'system');
                            await refreshAll();
                          } catch (e) {
                            store.pushToast('Lỗi Tổ Đội', e instanceof Error ? e.message : 'Thất bại', 'warn');
                          }
                        }}
                        className="rounded-lg bg-cinnabar px-3 py-1.5 font-semibold text-ink cursor-pointer"
                      >
                        Rời / Giải Tán
                      </button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {myParty.members.map((m) => (
                        <div key={m.charId} className="rounded-lg border border-line-2 bg-panel px-2.5 py-1.5">
                          <div className="font-semibold text-ink truncate">
                            {m.charId === myParty.leaderCharId ? '' : ''}
                            {m.name}
                          </div>
                          <div className="text-2xs text-ink-3">
                            Cấp {m.level} • LC {m.powerScore.toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={partyName}
                      onChange={(e) => setPartyName(e.target.value)}
                      placeholder={`Đội của ${char.name}...`}
                      className="flex-1 rounded-lg border border-line-2 bg-panel px-3 py-2 text-ink outline-none focus:border-azure"
                    />
                    <button
                      onClick={async () => {
                        try {
                          const res = await api.createParty({
                            charId: char.id,
                            name: partyName.trim() || undefined,
                            level: char.level,
                            powerScore: myPowerScore,
                          });
                          setPartyName('');
                          sfx.playSystemDing();
                          store.pushToast('Lập Tổ Đội Thành Công!', `Đã tạo tổ đội [${res.name}].`, 'system');
                          await refreshAll();
                        } catch (e) {
                          store.pushToast('Không thể lập tổ đội', e instanceof Error ? e.message : 'Lỗi', 'warn');
                        }
                      }}
                      className="rounded-lg bg-azure px-4 py-2 font-semibold text-white cursor-pointer"
                    >
                      Lập Tổ Đội
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {parties.length === 0 ? (
                  <div className="rounded-lg border border-line-2 bg-well p-4 text-center text-ink-3">
                    Chưa có tổ đội nào đang chiêu mộ. Hãy tạo tổ đội mới!
                  </div>
                ) : (
                  parties.map((p) => {
                    const isMember = p.members.some((m) => m.charId === char.id);
                    return (
                      <div
                        key={p.id}
                        className="rounded-lg border border-line-2 bg-well p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-ink">
                            {p.name}{' '}
                            <span className="ml-1 rounded bg-azure-wash px-1.5 py-0.5 text-2xs text-azure-ink">
                              {p.members.length}/4
                            </span>
                          </div>
                          <div className="text-2xs text-ink-3">
                            Đội Trưởng: <b className="text-gold-ink">{p.leaderName}</b> •{' '}
                            {p.members.map((m) => m.name).join(', ')}
                          </div>
                        </div>
                        {!isMember && !myParty && p.members.length < 4 && (
                          <button
                            onClick={async () => {
                              try {
                                await api.joinParty(p.id, {
                                  charId: char.id,
                                  level: char.level,
                                  powerScore: myPowerScore,
                                });
                                sfx.playSystemDing();
                                store.pushToast('Gia Nhập Tổ Đội!', `Đã vào tổ đội [${p.name}].`, 'system');
                                await refreshAll();
                              } catch (e) {
                                store.pushToast('Không thể gia nhập', e instanceof Error ? e.message : 'Lỗi', 'warn');
                              }
                            }}
                            className="rounded-lg bg-jade px-3 py-1.5 font-semibold text-white cursor-pointer"
                          >
                            Gia Nhập
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT: CARAVAN ESCORT MISSIONS */}
            <div className="lg:col-span-6 space-y-3">
              <div className="rounded-lg border border-gold/40 bg-well p-4 space-y-2.5">
                <div className="font-semibold text-gold-ink flex items-center gap-1.5 text-sm">
                  <Truck className="h-4 w-4" /> Áp Tiêu Liên Thành (Caravan Escort)
                </div>
                <p className="text-2xs text-ink-3">
                  Đặt cọc Linh Thạch để hộ tống Tiêu Xa tới thành đích. Trên đường có sơn tặc phục kích — giữ xe còn máu để nhận gấp đôi+ tiền thưởng và điểm Công Hội!
                </p>

                {caravan?.active && (
                  <div className="rounded-lg border border-gold/70 bg-gold-wash p-3 text-xs space-y-1">
                    <div className="font-semibold text-gold-ink">
                      Đang Áp Tiêu Hạng {caravan.tier}: {caravan.fromName} → {caravan.targetName}
                    </div>
                    <div className="text-ink-2">
                      Đích: {ZONES[caravan.targetZone]?.name} ({caravan.targetX}, {caravan.targetY}) • Máu Tiêu Xa:{' '}
                      {Math.round(caravan.cartHp)}/{caravan.cartMaxHp} • Thưởng: {caravan.rewardGold} LT +{' '}
                      {caravan.rewardAdvPoints} điểm Công Hội
                    </div>
                  </div>
                )}

                <div className="grid gap-2.5">
                  {caravanTiers.map((ct) => {
                    const matchedCity =
                      cities.find((c) => c.zone === ct.preferredZone) ??
                      cities.find((c) => c.zone !== char.currentZone) ??
                      cities[0];
                    const targetZone = matchedCity?.zone ?? ct.preferredZone;
                    const targetName = matchedCity?.name ?? ct.fallbackName;
                    const targetX = matchedCity?.x ?? ct.fallbackX;
                    const targetY = matchedCity?.y ?? ct.fallbackY;
                    return (
                      <div
                        key={ct.tier}
                        className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2 ${ct.badge}`}
                      >
                        <div>
                          <div className="font-semibold text-sm">{ct.label}</div>
                          <div className="text-2xs text-ink-2">
                            Đích: <b>{targetName}</b> ({ZONES[targetZone]?.name ?? targetZone}) • Cọc: {ct.deposit} LT
                          </div>
                          <div className="text-2xs text-jade-ink font-semibold">
                            Thưởng: +{ct.reward} LT • +{ct.adv} Điểm Công Hội
                          </div>
                        </div>
                        <button
                          disabled={Boolean(caravan?.active) || char.gold < ct.deposit}
                          onClick={() => {
                            store.startCaravanMission(ct.tier, targetZone, targetName, targetX, targetY);
                            sfx.playSystemDing();
                          }}
                          className="rounded-lg bg-gold px-3.5 py-2 font-semibold text-ink disabled:opacity-40 cursor-pointer"
                        >
                          Nhận Áp Tiêu
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </ModalShell>
  );
};
