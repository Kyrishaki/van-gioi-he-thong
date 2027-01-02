import React, { useEffect, useState } from 'react';
import { inkOf } from '../utils/tone';
import { ArrowUpCircle, CheckCircle2, Lock, PackageOpen, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import type { EquipSlot, ItemCategory, RankTier } from '../../../shared/types';
import { computeFatedComebackBonus, getRealmName, STAT_KEYS, STAT_META } from '../../../shared/stats';
import { canAccessWorldService } from '../../../shared/worldInteraction';
import { getEffectiveSkillCooldown, getEffectiveSkillMpCost } from '../../../shared/alchemy';
import { getCharacterRank, getNextRank, RANK_META, RANK_ORDER, toRankTier } from '../../../shared/ranks';
import { getSkillLearnRequirement, SKILL_MAP, SKILLS } from '../../../shared/skills';
import { RACES } from '../../../shared/races';
import {
  getRecommendedBranchesForCharacter,
  SKILL_TREE_BRANCH_ORDER,
  SKILL_TREE_BRANCHES,
  SKILL_TREE_NODES,
} from '../../../shared/skillTree';
import { TALENT_MAP } from '../../../shared/talents';
import { getSystemOfficialPrice } from '../../../shared/fishing';
import { getNpcSellPrice, getStrictCraftFee } from '../../../shared/economyConfig';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { HeroSprite } from './BattleSprites';
import { ItemCategoryIcon } from './ItemCategoryIcon';
import { sysTipHandlers } from './SystemTooltip';
import {
  buildItemTooltip,
  buildProfessionTooltip,
  buildRaceTooltip,
  buildSkillTooltip,
  buildSkillTreeNodeTooltip,
  buildStatTooltip,
  buildTalentTooltip,
  buildTitleTooltip,
} from '../utils/tooltipBuilders';
import { checkProfessionRequirement, getCharacterBaseStatsTotal, PROFESSIONS } from '../../../shared/professions';
import { CLASS_CHANGE_FEE, COMBAT_CLASS_MAP, COMBAT_CLASSES } from '../../../shared/classes';
import { TITLE_MAP, TITLES } from '../../../shared/titles';
import { GENDER_DEFS, getAgeStage } from '../../../shared/bio';

const SLOT_LABELS: Record<EquipSlot, { label: string; icon: string }> = {
  weapon: { label: 'Vũ Khí', icon: '' },
  offhand: { label: 'Phó Thủ', icon: '' },
  armor: { label: 'Giáp', icon: '' },
  helm: { label: 'Mũ', icon: '' },
  boots: { label: 'Giày', icon: '' },
  accessory: { label: 'Pháp Bảo', icon: '' },
};

type BagFilter = 'all' | 'equipment' | 'consumable' | 'material' | 'fish' | 'farm' | 'tools_bait' | 'chest_other';
type BagSort = 'rank' | 'price' | 'qty' | 'name';

export const InventoryPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const chestReveal = useGameStore((s) => s.chestReveal);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const inventoryDefaultTab = useGameStore((s) => s.inventoryDefaultTab);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const mentorProx = canAccessWorldService('mentor', nearbyInteraction, adminGodMode);
  const renderMentorBanner = (_actionText: string) => null;

  const [tab, setTab] = useState<'char_bag' | 'skills' | 'skill_tree' | 'titles_professions'>(inventoryDefaultTab);

  useEffect(() => {
    setTab(inventoryDefaultTab);
  }, [inventoryDefaultTab]);
  const [filter, setFilter] = useState<BagFilter>('all');
  const [rankFilter, setRankFilter] = useState<'all' | RankTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BagSort>('rank');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [assignSkillId, setAssignSkillId] = useState<string | null>(null);

  if (!char || !derived) return null;

  const charRank = getCharacterRank(derived.powerScore, char.level);
  const stoneCount = store.countTemplateInInventory('mat_ngo_dao');
  const unspent = char.unspentStatPoints ?? 0;
  const activePetsCount = char.pets.filter((p) => p.active).length;
  const readySkillCount = char.unlockedSkills.filter((sid) => {
    const p = char.skillMastery?.[sid];
    return p && p.rank !== 'SSS' && p.mastery >= p.maxMastery;
  }).length;

  const qNorm = searchQuery.trim().toLowerCase();
  const filteredItems = char.inventory
    .filter((it) => {
      if (filter === 'equipment' && it.category !== 'equipment') return false;
      if (filter === 'consumable' && !['consumable', 'dish', 'pill'].includes(it.category)) return false;
      if (filter === 'material' && !['material', 'artifact'].includes(it.category)) return false;
      if (filter === 'fish' && it.category !== 'fish') return false;
      if (filter === 'farm' && !['seed', 'crop'].includes(it.category)) return false;
      if (filter === 'tools_bait' && !['tool', 'bait', 'lure'].includes(it.category)) return false;
      if (filter === 'chest_other' && !['chest', 'map', 'pass', 'book', 'misc', 'quest'].includes(it.category)) return false;
      if (rankFilter !== 'all' && toRankTier(it.rank ?? it.rarity) !== rankFilter) return false;
      if (qNorm && !it.name.toLowerCase().includes(qNorm) && !it.description.toLowerCase().includes(qNorm)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'rank') {
        const ra = RANK_ORDER.indexOf(toRankTier(a.rank ?? a.rarity));
        const rb = RANK_ORDER.indexOf(toRankTier(b.rank ?? b.rarity));
        if (rb !== ra) return rb - ra;
        return (b.basePrice ?? 0) - (a.basePrice ?? 0);
      }
      if (sortBy === 'price') return (b.basePrice ?? 0) - (a.basePrice ?? 0);
      if (sortBy === 'qty') return (b.quantity ?? 1) - (a.quantity ?? 1);
      return a.name.localeCompare(b.name, 'vi');
    });

  const selectedItem =
    char.inventory.find((i) => i.uid === selectedUid) ??
    filteredItems[0] ??
    null;

  const expPct = Math.min(100, Math.round((char.exp / Math.max(1, char.expToNext)) * 100));

  return (
    <ModalShell
      title="Nhân Vật, Kho Đồ & Thuần Thục Kỹ Năng"
      subtitle={`Cấp ${char.level} • ${getRealmName(char.level)} • LC ${derived.powerScore.toLocaleString()}`}
    >
      {/* Top Unified Warm Obsidian Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="lg-segmented flex flex-wrap gap-1 rounded-md p-1">
          {[
            { id: 'char_bag', label: `Nhân Vật & Kho ${unspent > 0 ? `(+${unspent})` : ''}` },
            { id: 'skills', label: `Kỹ Năng${readySkillCount > 0 ? ` (⬆${readySkillCount})` : ''}` },
            { id: 'skill_tree', label: `Cây Kỹ Năng (${char.skillPoints ?? 0} SP)` },
            { id: 'titles_professions', label: `Class, Nghề & Danh hiệu (${(char.unlockedTitleIds ?? []).length}/${TITLES.length})` },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`rounded-sm border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-azure bg-azure text-white'
                    : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs font-mono-num">
          <span className="rounded-sm border border-gold/40 bg-panel px-2.5 py-1 font-semibold text-gold-ink">
            {char.gold.toLocaleString()} LT
          </span>
          <span className="rounded-sm border border-line bg-panel px-2.5 py-1 font-medium text-azure-ink">
            {stoneCount} Đá Ngộ Đạo
          </span>
        </div>
      </div>

      {/* CHEST OPEN LOOT REVEAL OVERLAY */}
      {chestReveal && (
        <div className="mb-3 rounded-lg border-2 border-gold bg-well p-4 ">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RankBadge rank={chestReveal.rank} size="md" />
              <span className="text-sm font-semibold text-gold-ink">Mở {chestReveal.chestName}!</span>
            </div>
            <button
              onClick={store.clearChestReveal}
              className="rounded-lg bg-raise px-3 py-1 text-xs font-semibold text-ink cursor-pointer"
            >
              Nhận
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-lg border border-gold/70 bg-gold-wash px-3 py-1.5 text-xs font-semibold text-gold-ink">
              +{chestReveal.gold.toLocaleString()} LT
            </span>
            {chestReveal.skillName && (
              <span className="rounded-lg border border-azure/70 bg-azure-wash px-3 py-1.5 text-xs font-semibold text-azure-ink">
                Bí Kíp: {chestReveal.skillName}
              </span>
            )}
            {chestReveal.permStatText && (
              <span className="rounded-lg border border-cinnabar/70 bg-cinnabar-wash px-3 py-1.5 text-xs font-semibold text-cinnabar-ink">
                Vĩnh viễn: {chestReveal.permStatText}
              </span>
            )}
            {chestReveal.items.map((it, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 rounded-lg border bg-panel px-2.5 py-1.5 text-xs"
                style={{ borderColor: RANK_META[toRankTier(it.rank ?? it.rarity)].border }}
              >
                <span>{it.icon}</span>
                <span className="font-semibold text-ink">{it.name}</span>
                {it.quantity > 1 && <span className="text-ink-3">x{it.quantity}</span>}
                <RankBadge rank={it.rank ?? it.rarity} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'char_bag' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* LEFT PANE: INTEGRATED CHARACTER + EQUIP PAPERDOLL + FREE STAT UPGRADE */}
          <div className="lg:col-span-5 space-y-3">
            {/* Compact Hero Card */}
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="h-9 w-9 rounded-full border-2 border-gold flex items-center justify-center font-semibold text-sm text-ink"
                    style={{ backgroundColor: char.avatar.cloakColor }}
                  >
                    {char.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm text-ink">{char.name}</span>
                      <RankBadge rank={charRank} size="sm" />
                      {(() => {
                        const rDef = RACES[char.raceId ?? 'human'];
                        const cDef = char.classId ? COMBAT_CLASS_MAP[char.classId] : null;
                        return (
                          <>
                            <span
                              {...sysTipHandlers(buildRaceTooltip(rDef), 'inv_race')}
                              className="rounded-md border px-1.5 py-0.5 text-2xs font-semibold cursor-help"
                              style={{ borderColor: `${rDef.color}66`, color: inkOf(rDef.color), backgroundColor: `${rDef.color}15` }}
                            >
                              {rDef.icon} {rDef.shortName}
                            </span>
                            {cDef && (
                              <span
                                title={`${cDef.roleLabel} · ${cDef.partyAuraText}`}
                                className="rounded-md border px-1.5 py-0.5 text-2xs font-semibold cursor-help"
                                style={{ borderColor: `${cDef.color}66`, color: inkOf(cDef.color), backgroundColor: `${cDef.color}18` }}
                              >
                                {cDef.name}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    <div className="text-2xs text-azure-ink">
                      Lv.{char.level} • {getRealmName(char.level)}
                      {char.bio ? ` • ${char.bio.gender === 'female' ? 'Nữ' : 'Nam'}, ${char.bio.age}t` : ''}
                    </div>
                    {char.activeTitleId && TITLE_MAP[char.activeTitleId] && (
                      <div
                        {...sysTipHandlers(buildTitleTooltip(TITLE_MAP[char.activeTitleId], true, true), 'hero_active_title')}
                        className="mt-0.5 inline-block rounded border border-gold/40 bg-gold-wash px-1.5 py-0.5 text-2xs font-semibold text-gold-ink cursor-help"
                      >
                        {TITLE_MAP[char.activeTitleId].icon} {TITLE_MAP[char.activeTitleId].name}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right text-2xs">
                  <div className="font-semibold text-gold-ink">LC {derived.powerScore.toLocaleString()}</div>
                  <div className="text-ink-3">EXP {expPct}%</div>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-raise">
                <div className="h-full bg-gold" style={{ width: `${expPct}%` }} />
              </div>
            </div>

            {/* Authentic Character Paperdoll Stage (Left 3 slots | Live HeroSprite | Right 3 slots) */}
            <div className="rounded-lg border border-gold/40 bg-well p-2.5">
              <div className="grid grid-cols-[84px_minmax(0,1fr)_84px] gap-2 items-stretch">
                {/* Left equipment column */}
                <div className="flex flex-col gap-1.5">
                  {(['weapon', 'armor', 'boots'] as EquipSlot[]).map((slot) => {
                    const eq = char.equipment[slot];
                    const rank = eq ? toRankTier(eq.rank ?? eq.rarity) : null;
                    return (
                      <button
                        key={slot}
                        onClick={() => eq && store.unequipSlot(slot)}
                        {...sysTipHandlers(eq ? buildItemTooltip(eq) : null, `eq_${slot}`)}
                        className="relative flex flex-1 flex-col items-center justify-center rounded-md border bg-well p-1.5 text-center transition hover:border-gold/70 cursor-pointer min-h-[58px]"
                        style={{
                          borderColor: rank ? RANK_META[rank].border : 'var(--color-line)',
                          background: rank ? RANK_META[rank].bg : undefined,
                        }}
                      >
                        {rank && (
                          <span className="absolute left-0.5 top-0.5">
                            <RankBadge rank={rank} size="sm" />
                          </span>
                        )}
                        {eq?.enhanceLevel ? (
                          <span className="absolute right-1 top-0.5 text-2xs font-semibold text-gold-ink">
                            +{eq.enhanceLevel}
                          </span>
                        ) : null}
                        <ItemCategoryIcon category={eq ? eq.category : slot === 'weapon' ? 'equipment' : 'material'} className="h-4 w-4" />
                        <span className="mt-0.5 text-2xs font-medium text-ink-2 truncate w-full">
                          {eq ? eq.name.split(' ').slice(-2).join(' ') : SLOT_LABELS[slot].label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Center Live Character Portrait */}
                <div className="flex flex-col items-center justify-between rounded-md border border-line bg-azure-wash p-2">
                  <svg viewBox="-65 -118 130 148" className="h-[138px] w-full max-w-[140px]" aria-label={`Nhân vật ${char.name}`}>
                    <ellipse cx="0" cy="18" rx="34" ry="8" fill="#12303a" opacity="0.25" />
                    <HeroSprite avatar={char.avatar} activePetsCount={activePetsCount} stance="idle" />
                  </svg>
                  <div className="w-full text-center space-y-0.5">
                    <div className="flex items-center justify-center gap-1 text-2xs font-semibold text-ink">
                      <span className="truncate">{char.name}</span>
                      <RankBadge rank={charRank} size="sm" />
                    </div>
                    <div className="font-mono-num text-2xs text-ink-3">
                      Lv.{char.level} · LC <b className="text-gold-ink">{derived.powerScore.toLocaleString()}</b>
                    </div>
                  </div>
                </div>

                {/* Right equipment column */}
                <div className="flex flex-col gap-1.5">
                  {(['offhand', 'helm', 'accessory'] as EquipSlot[]).map((slot) => {
                    const eq = char.equipment[slot];
                    const rank = eq ? toRankTier(eq.rank ?? eq.rarity) : null;
                    return (
                      <button
                        key={slot}
                        onClick={() => eq && store.unequipSlot(slot)}
                        {...sysTipHandlers(eq ? buildItemTooltip(eq) : null, `eq_${slot}`)}
                        className="relative flex flex-1 flex-col items-center justify-center rounded-md border bg-well p-1.5 text-center transition hover:border-gold/70 cursor-pointer min-h-[58px]"
                        style={{
                          borderColor: rank ? RANK_META[rank].border : 'var(--color-line)',
                          background: rank ? RANK_META[rank].bg : undefined,
                        }}
                      >
                        {rank && (
                          <span className="absolute left-0.5 top-0.5">
                            <RankBadge rank={rank} size="sm" />
                          </span>
                        )}
                        {eq?.enhanceLevel ? (
                          <span className="absolute right-1 top-0.5 text-2xs font-semibold text-gold-ink">
                            +{eq.enhanceLevel}
                          </span>
                        ) : null}
                        <ItemCategoryIcon category={eq ? eq.category : slot === 'accessory' ? 'artifact' : 'equipment'} className="h-4 w-4" />
                        <span className="mt-0.5 text-2xs font-medium text-ink-2 truncate w-full">
                          {eq ? eq.name.split(' ').slice(-2).join(' ') : SLOT_LABELS[slot].label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Free Stat Point Upgrade Panel */}
            <div className="rounded-lg border border-line-2 bg-well p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-gold-ink">
                  Thuộc Tính Tự Do:{' '}
                  <span className={unspent > 0 ? 'text-jade-ink animate-pulse' : 'text-ink-3'}>
                    {unspent} điểm
                  </span>
                </span>
                <button
                  onClick={store.resetAllocatedStats}
                  title="Tẩy điểm (100 LT)"
                  className="inline-flex items-center gap-1 rounded-lg border border-line-2 px-2 py-0.5 text-2xs text-ink-2 hover:border-gold cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Tẩy (100 LT)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {STAT_KEYS.map((k) => {
                  const meta = STAT_META[k];
                  const baseVal = char.baseStats[k] ?? 0;
                  const allocVal = char.allocatedStats?.[k] ?? 0;
                  const permVal = char.permBonusStats?.[k] ?? 0;
                  const total = baseVal + allocVal + permVal;
                  return (
                    <div
                      key={k}
                      {...sysTipHandlers(buildStatTooltip(k, baseVal, total), `inv_stat_${k}`)}
                      className="flex items-center justify-between rounded-lg border border-line-2 bg-panel px-2 py-1.5 text-xs cursor-help"
                    >
                      <div>
                        <div>
                          <span className="font-semibold" style={{ color: inkOf(meta.color) }}>
                            {meta.short}
                          </span>
                          <span className="ml-1.5 font-semibold text-ink">{total}</span>
                          {allocVal > 0 && <span className="ml-1 text-2xs text-jade-ink">+{allocVal}</span>}
                        </div>
                        {showFull && <div className="mt-0.5 text-2xs leading-tight text-ink-3">{meta.desc}</div>}
                      </div>

                      <div className="flex gap-1">
                        <button
                          disabled={unspent < 1}
                          onClick={() => store.allocateStat(k, 1)}
                          className="rounded bg-jade-wash border border-jade/70 px-1.5 py-0.5 text-2xs font-semibold text-jade-ink disabled:opacity-25 cursor-pointer hover:bg-jade-wash"
                        >
                          +1
                        </button>
                        <button
                          disabled={unspent < 5}
                          onClick={() => store.allocateStat(k, 5)}
                          className="rounded bg-gold-wash border border-gold/70 px-1.5 py-0.5 text-2xs font-semibold text-gold-ink disabled:opacity-25 cursor-pointer hover:bg-gold-wash"
                        >
                          +5
                        </button>
                        {unspent >= 50 && (
                          <button
                            onClick={() => store.allocateStat(k, Math.ceil(unspent / 10))}
                            title={`Cộng ${Math.ceil(unspent / 10)} điểm, bằng 10% số điểm còn lại`}
                            className="rounded bg-gold-wash border border-gold/70 px-1.5 py-0.5 text-2xs font-semibold text-gold-ink cursor-pointer"
                          >
                            +10%
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Derived Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono-num text-2xs">
                <span className="rounded-sm border border-line bg-panel px-2 py-0.5 text-cinnabar-ink">ATK {derived.physAtk}/{derived.magAtk}</span>
                <span className="rounded-sm border border-line bg-panel px-2 py-0.5 text-azure-ink">DEF {derived.defense}</span>
                <span className="rounded-sm border border-line bg-panel px-2 py-0.5 text-gold-ink">Bạo {Math.round(derived.critRate * 100)}%</span>
                <span className="rounded-sm border border-line bg-panel px-2 py-0.5 text-jade-ink">Tốc {derived.moveSpeed}</span>
                <span className="rounded-sm border border-line bg-panel px-2 py-0.5 text-ink-2">Thú {derived.maxActivePets}</span>
              </div>
            </div>

            {/* Compact Talents Row */}
            {(() => {
              const comeback = computeFatedComebackBonus(char);
              return comeback.stacks >= 2 ? (
                <div
                  title={`Bù có giới hạn cho nhân vật khởi đầu nhiều hạng F (${comeback.stacks} mục F): +${comeback.expPct}% EXP, +${comeback.atkDefPct}% Công/Thủ, +${comeback.critPct}% Bạo kích.`}
                  className="rounded-md border border-gold/70 bg-gold-wash px-3 py-1.5 text-2xs flex flex-wrap items-center justify-between gap-1.5"
                >
                  <span className="font-semibold text-gold-ink">{comeback.label}</span>
                  <span className="font-mono-num text-ink-2">
                    +{comeback.expPct}% EXP · +{comeback.atkDefPct}% Công/Thủ · +{comeback.critPct}% Bạo
                  </span>
                </div>
              ) : null;
            })()}
            <div className="flex flex-wrap gap-1.5">
              {char.talents.map((tid) => {
                const t = TALENT_MAP[tid];
                if (!t) return null;
                return (
                  <div
                    key={tid}
                    {...sysTipHandlers(buildTalentTooltip(t), `inv_tal_${tid}`)}
                    className={`rounded-lg border border-line-2 bg-well px-2 py-1 text-2xs cursor-help ${
                      showFull ? 'w-full' : 'inline-flex items-center gap-1'
                    }`}
                  >
                    <div className="inline-flex items-center gap-1">
                      <RankBadge rank={t.rarity} />
                      <span className="font-semibold text-ink">{t.name}</span>
                    </div>
                    {showFull && <div className="mt-0.5 text-2xs text-ink-3">{t.description}</div>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANE: ICON-GRID INVENTORY + COMPACT INSPECTOR */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              {/* Complete Filter, Search & Sort Bar */}
              <div className="space-y-1.5 rounded-md border border-line bg-well p-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="relative flex-1 min-w-[140px]">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm vật phẩm..."
                      className="w-full rounded-sm border border-line bg-well py-1 pl-7 pr-2 text-2xs text-ink placeholder-ink-3 outline-none focus:border-gold/70"
                    />
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as BagSort)}
                    aria-label="Sắp xếp"
                    className="rounded-sm border border-line bg-well px-2 py-1 text-2xs text-ink-2 outline-none cursor-pointer"
                  >
                    <option value="rank">Xếp: Phẩm cấp</option>
                    <option value="price">Xếp: Giá trị</option>
                    <option value="qty">Xếp: Số lượng</option>
                    <option value="name">Xếp: Tên A-Z</option>
                  </select>
                  <button
                    onClick={store.sellJunkItems}
                    className="inline-flex items-center gap-1 rounded-sm border border-cinnabar/40 bg-cinnabar-wash px-2 py-1 text-2xs font-medium text-cinnabar-ink hover:bg-cinnabar-wash cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Bán rác
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {([
                    { id: 'all', label: `Tất cả (${char.inventory.length})` },
                    { id: 'equipment', label: 'Trang bị' },
                    { id: 'consumable', label: 'Dược/Đan' },
                    { id: 'material', label: 'Nguyên liệu' },
                    { id: 'fish', label: 'Cá' },
                    { id: 'farm', label: 'Hạt/Nông' },
                    { id: 'tools_bait', label: 'Mồi/Cụ' },
                    { id: 'chest_other', label: 'Rương/Khác' },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFilter(f.id)}
                      className={`rounded-sm px-2 py-0.5 text-2xs font-medium cursor-pointer ${
                        filter === f.id ? 'bg-azure text-white' : 'bg-well text-ink-3 hover:text-ink'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-2xs text-ink-3 mr-0.5">Hạng:</span>
                  <button
                    onClick={() => setRankFilter('all')}
                    className={`rounded-sm px-1.5 py-0.5 text-2xs font-medium cursor-pointer ${
                      rankFilter === 'all' ? 'bg-azure text-white' : 'bg-well text-ink-3'
                    }`}
                  >
                    Mọi
                  </button>
                  {RANK_ORDER.map((rk) => (
                    <button
                      key={rk}
                      onClick={() => setRankFilter(rk)}
                      className={`rounded-sm px-1.5 py-0.5 font-mono-num text-2xs font-medium cursor-pointer ${
                        rankFilter === rk ? 'bg-azure text-white' : 'bg-well text-ink-3 hover:text-ink'
                      }`}
                    >
                      {rk}
                    </button>
                  ))}
                  <span className="ml-auto font-mono-num text-2xs text-ink-3">
                    {filteredItems.length} món
                  </span>
                </div>
              </div>

              {/* Clean 6-Column Square Grid with crisp Lucide icon + short label */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-[34vh] overflow-y-auto pr-1">
                {filteredItems.map((item) => {
                  const rank = toRankTier(item.rank ?? item.rarity);
                  const meta = RANK_META[rank];
                  const isSel = selectedItem?.uid === item.uid;
                  return (
                    <button
                      key={item.uid}
                      onClick={() => setSelectedUid(item.uid)}
                      {...sysTipHandlers(buildItemTooltip(item), `bag_${item.uid}`)}
                      className={`relative flex aspect-square flex-col items-center justify-center rounded-md border p-1 transition cursor-pointer ${
                        isSel ? 'ring-2 ring-gold' : 'hover:brightness-110'
                      }`}
                      style={{
                        borderColor: meta.border,
                        background: meta.bg,
                      }}
                    >
                      <span className="absolute left-1 top-1">
                        <RankBadge rank={rank} size="sm" />
                      </span>
                      {item.enhanceLevel ? (
                        <span className="absolute right-1 top-0.5 text-2xs font-semibold text-gold-ink">
                          +{item.enhanceLevel}
                        </span>
                      ) : null}
                      <ItemCategoryIcon category={item.category} className="h-5 w-5" />
                      <span className="mt-1 w-full truncate px-0.5 text-center text-2xs font-medium text-ink">
                        {item.name}
                      </span>
                      {item.quantity > 1 && (
                        <span className="absolute bottom-0.5 right-1 rounded bg-well px-1 font-mono-num text-2xs font-semibold text-ink">
                          x{item.quantity}
                        </span>
                      )}
                    </button>
                  );
                })}
                {filteredItems.length === 0 && (
                  <div className="col-span-full py-10 text-center text-xs text-ink-3">
                    Không tìm thấy vật phẩm khớp bộ lọc.
                  </div>
                )}
              </div>
            </div>

            {/* Compact Selected Item Inspector */}
            {selectedItem && (
              <div className="rounded-lg border border-line bg-panel p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-panel">
                      <ItemCategoryIcon category={selectedItem.category} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-ink">{selectedItem.name}</span>
                        <RankBadge rank={selectedItem.rank ?? selectedItem.rarity} size="sm" />
                        {selectedItem.enhanceLevel ? (
                          <span className="font-mono-num text-xs font-semibold text-gold-ink">+{selectedItem.enhanceLevel}</span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 space-y-0.5">
                        <div className="text-xs text-ink-2 leading-snug">{selectedItem.description}</div>
                        <div className="font-mono-num text-2xs font-medium text-jade-ink">
                          Giá niêm yết hệ thống: {getSystemOfficialPrice(selectedItem).toLocaleString()} LT
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Equipment Comparison vs Currently Equipped */}
                {selectedItem.category === 'equipment' && selectedItem.slot && (() => {
                  const equipped = char.equipment[selectedItem.slot];
                  const selPower = (selectedItem.basePower ?? 0) + (selectedItem.enhanceLevel ?? 0) * 18;
                  const eqPower = equipped ? (equipped.basePower ?? 0) + (equipped.enhanceLevel ?? 0) * 18 : 0;
                  const deltaPower = selPower - eqPower;
                  return (
                    <div className="rounded-md border border-line bg-well p-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-2xs font-medium text-ink-3">
                          So sánh với {SLOT_LABELS[selectedItem.slot].label} đang mặc
                        </span>
                        <span
                          className={`font-mono-num text-2xs font-semibold ${
                            deltaPower > 0 ? 'text-jade-ink' : deltaPower < 0 ? 'text-cinnabar-ink' : 'text-ink-3'
                          }`}
                        >
                          {deltaPower > 0 ? `▲ +${deltaPower} LC` : deltaPower < 0 ? `▼ ${deltaPower} LC` : '= Ngang LC'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-ink-2">
                        <span>
                          Đang mặc: <b className="text-ink">{equipped ? equipped.name : 'Ô trống'}</b>
                          {equipped?.enhanceLevel ? ` +${equipped.enhanceLevel}` : ''}
                        </span>
                        <span className="font-mono-num text-ink-3">
                          {equipped ? `LC ${eqPower}` : 'LC 0'} → <b className="text-gold-ink">LC {selPower}</b>
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {selectedItem.affixes && selectedItem.affixes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItem.affixes.map((af, idx) => (
                      <span
                        key={idx}
                        className="rounded-sm border border-jade/40 bg-jade-wash px-2 py-0.5 text-2xs font-medium text-jade-ink"
                      >
                        {af.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedItem.category === 'chest' && (
                    <>
                      <button
                        onClick={() => store.openChest(selectedItem.uid, false)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-1.5 text-xs font-semibold text-ink cursor-pointer"
                      >
                        <PackageOpen className="h-4 w-4" /> Mở Rương
                      </button>
                      {selectedItem.quantity > 1 && (
                        <button
                          onClick={() => store.openChest(selectedItem.uid, true)}
                          className="rounded-lg bg-gold  px-4 py-1.5 text-xs font-semibold text-ink cursor-pointer"
                        >
                          Mở Tất Cả (x{selectedItem.quantity})
                        </button>
                      )}
                    </>
                  )}
                  {(selectedItem.category === 'equipment' ||
                    selectedItem.category === 'consumable' ||
                    selectedItem.category === 'dish' ||
                    selectedItem.category === 'pill' ||
                    selectedItem.category === 'map' ||
                    selectedItem.category === 'ticket') && (
                    <button
                      onClick={() => store.useItem(selectedItem.uid)}
                      className="rounded-lg bg-gold px-4 py-1.5 text-xs font-semibold text-ink cursor-pointer"
                    >
                      {selectedItem.category === 'equipment'
                        ? 'Trang Bị'
                        : selectedItem.category === 'map'
                          ? 'Tích Hợp Bản Đồ'
                          : 'Sử Dụng'}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      const sellGold = getNpcSellPrice(selectedItem.basePrice, derived.tradeSellMult);
                      if (store.removeItemFromInventory(selectedItem.uid, 1)) {
                        store.grantGold(sellGold, `Bán ${selectedItem.name}`);
                      }
                    }}
                    className="rounded-lg border border-line-2 px-3 py-1.5 text-xs font-semibold text-ink-2 hover:border-gold cursor-pointer"
                  >
                    Bán (+{getNpcSellPrice(selectedItem.basePrice, derived.tradeSellMult)} LT)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'skills' && (
        <div className="space-y-4">
          {renderMentorBanner('Học Chiêu Mới, Tu Luyện Ngộ Đạo & Tiến Hóa Kỹ Năng')}
          {/* Active Q E R T slots */}
          <div className="grid gap-2 sm:grid-cols-4">
            {(['Q', 'E', 'R', 'T'] as const).map((k, idx) => {
              const sk = SKILL_MAP[char.equippedSkills[idx]];
              const prog = sk ? char.skillMastery?.[sk.id] : null;
              const rank = prog?.rank ?? (sk ? toRankTier(sk.rarity) : 'F');
              return (
                <button
                  key={k}
                  onClick={() => {
                    if (assignSkillId) {
                      store.equipSkillToSlot(assignSkillId, idx as 0 | 1 | 2 | 3);
                      setAssignSkillId(null);
                    }
                  }}
                  className={`rounded-lg border p-2.5 text-left transition cursor-pointer ${
                    assignSkillId
                      ? 'border-azure bg-azure-wash animate-pulse'
                      : 'border-line-2 bg-well'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gold-ink">[{k}]</span>
                    {sk && <RankBadge rank={rank} />}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-ink truncate">{sk?.name ?? 'Trống'}</div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[54vh] overflow-y-auto pr-1">
            {SKILLS.map((sk) => {
              const unlocked = char.unlockedSkills.includes(sk.id);
              const prog = char.skillMastery?.[sk.id];
              const rank = prog?.rank ?? toRankTier(sk.rarity);
              const meta = RANK_META[rank];
              const nextRank = getNextRank(rank);
              const mastery = prog?.mastery ?? 0;
              const maxMastery = prog?.maxMastery ?? meta.masteryReq;
              const pct = rank === 'SSS' ? 100 : Math.min(100, Math.round((mastery / Math.max(1, maxMastery)) * 100));
              const readyToEvolve = unlocked && rank !== 'SSS' && mastery >= maxMastery;

              return (
                <div
                  key={sk.id}
                  {...sysTipHandlers(buildSkillTooltip(sk, char, derived), `inv_sk_${sk.id}`)}
                  className={`rounded-lg border p-3 text-xs flex flex-col justify-between ${
                    unlocked ? 'bg-well' : 'border-line-2 bg-well opacity-80'
                  }`}
                  style={{ borderColor: unlocked ? meta.border : undefined }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate" style={{ color: inkOf(meta.color) }}>
                        {rank !== 'F' && meta.evolvedPrefix ? `${meta.evolvedPrefix} ` : ''}
                        {sk.name}
                      </span>
                      <RankBadge rank={rank} size="sm" />
                    </div>

                    <div className="mt-1 flex flex-wrap gap-1.5 text-2xs font-semibold">
                      <span className="rounded bg-panel px-1.5 py-0.5 text-azure-ink">
                        DMG x{meta.skillDmgMult}
                      </span>
                      <span className="rounded bg-panel px-1.5 py-0.5 text-gold-ink">
                        CD {getEffectiveSkillCooldown(sk.cooldown, meta.skillCdMult, derived.cooldownReduction)}s
                      </span>
                      <span className="rounded bg-panel px-1.5 py-0.5 text-azure-ink">
                        MP {getEffectiveSkillMpCost(sk.mpCost, derived.mpCostMult)}
                      </span>
                    </div>

                    {showFull && (
                      <div className="mt-1.5 space-y-1 rounded-lg border border-line-2 bg-panel p-2 text-2xs text-ink-2">
                        <div>{sk.description}</div>
                        <div className="flex flex-wrap gap-1.5 text-2xs font-semibold text-azure-ink">
                          <span>Hệ: {sk.archetype}</span>
                          <span>• Scale: {sk.scalingStat}</span>
                          <span>• Tầm: {sk.range}px</span>
                          {sk.statusEffect && <span className="text-gold-ink">• Hiệu ứng: {sk.statusEffect}</span>}
                        </div>
                      </div>
                    )}

                    {unlocked && (
                      <div className="mt-2">
                        <div className="flex justify-between text-2xs text-ink-3 mb-0.5">
                          <span>Thuần thục</span>
                          <span>{rank === 'SSS' ? 'CỰC ĐẠI (SSS)' : `${mastery}/${maxMastery}`}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-raise">
                          <div
                            className="h-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: meta.color }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {unlocked ? (
                      <>
                        <button
                          onClick={() => setAssignSkillId(sk.id)}
                          className={`flex-1 rounded-lg py-1.5 text-2xs font-semibold cursor-pointer ${
                            assignSkillId === sk.id
                              ? 'bg-azure text-white'
                              : 'bg-raise text-azure-ink hover:bg-raise'
                          }`}
                        >
                          {assignSkillId === sk.id ? 'Chọn Q/E/R/F' : 'Gắn Phím'}
                        </button>

                        {rank !== 'SSS' && !readyToEvolve && (
                          <button
                            onClick={() => store.trainSkillWithStone(sk.id)}
                            title="Dùng 1 Đá Ngộ Đạo (+45 Thuần thục)"
                            className="inline-flex items-center gap-1 rounded-lg border border-azure/40 bg-azure-wash px-2.5 py-1.5 text-2xs font-semibold text-azure-ink cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" /> +Ngộ Đạo
                          </button>
                        )}

                        {readyToEvolve && nextRank && (
                          <button
                            onClick={() => store.evolveSkill(sk.id)}
                            className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-gold  py-1.5 text-2xs font-semibold text-ink cursor-pointer"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" /> Tiến Hóa → {nextRank} ({meta.evolveGold} LT
                            {meta.evolveStones > 0 ? ` + ${meta.evolveStones} Đá` : ''})
                          </button>
                        )}
                      </>
                    ) : (
                      (() => {
                        const skRank = toRankTier(sk.rarity);
                        const req = getSkillLearnRequirement(skRank);
                        const fee = getStrictCraftFee(req.gold);
                        const lvOk = char.level >= req.minLevel || store.adminGodMode;
                        return (
                          <button
                            disabled={!lvOk}
                            onClick={() => store.learnSkillFromMentor(sk.id, req.gold)}
                            className="w-full rounded-lg border border-gold/40 bg-gold-wash py-1.5 text-2xs font-semibold text-gold-ink disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {!lvOk
                              ? `Cần Lv.${req.minLevel} · ${fee.toLocaleString()} LT`
                              : mentorProx.allowed
                                ? `Học Chiêu [${skRank}] (${fee.toLocaleString()} LT)`
                                : `Cần Sư Phụ [F] (${fee.toLocaleString()} LT)`}
                          </button>
                        );
                      })()
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SKILL TREE (5 BRANCHES × 5 TIERS = 25 NODES) */}
      {tab === 'skill_tree' && (() => {
        const ownedNodes = new Set(char.skillTreeNodes ?? []);
        const sp = char.skillPoints ?? 0;
        const recBranches = new Set(getRecommendedBranchesForCharacter(char.raceId, char.systemId));
        return (
          <div className="space-y-4">
            {renderMentorBanner('Lĩnh Ngộ hoặc Tẩy Tủy Cây Kỹ Năng')}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-jade/40 bg-jade-wash p-3 text-xs">
              <div>
                <div className="font-semibold text-jade-ink">
                  Cây Kỹ Năng 5 Hướng Phát Triển — Đã mở {ownedNodes.size}/25 nút • Hiện có{' '}
                  <span className="text-gold-ink">{sp} Điểm Kỹ Năng (SP)</span>
                </div>
                <div className="text-2xs text-ink-2">
                  Nhận +1 SP mỗi khi lên cấp! Nút có viền là hướng gợi ý hợp Tộc & Hệ Thống của bạn.
                </div>
              </div>
              <button
                disabled={ownedNodes.size === 0}
                onClick={() => store.resetSkillTree()}
                className="inline-flex items-center gap-1 rounded-lg border border-cinnabar/70 bg-cinnabar-wash px-3 py-1.5 text-xs font-semibold text-cinnabar-ink disabled:opacity-40 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Tẩy Tủy Cây (Hoàn SP)
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              {SKILL_TREE_BRANCH_ORDER.map((bid) => {
                const br = SKILL_TREE_BRANCHES[bid];
                const isRec = recBranches.has(bid);
                const nodes = SKILL_TREE_NODES.filter((n) => n.branchId === bid).sort((a, b) => a.tier - b.tier);
                return (
                  <div
                    key={bid}
                    className={`rounded-lg border p-3 flex flex-col gap-2 bg-well ${
                      isRec ? 'border-gold/70 ' : 'border-line-2'
                    }`}
                  >
                    <div className="border-b border-line-2 pb-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold" style={{ color: inkOf(br.color) }}>
                          {br.icon} {br.name}
                        </span>
                        {isRec && (
                          <span className="rounded bg-gold-wash px-1.5 py-0.5 text-2xs font-semibold text-gold-ink">
                            Hợp Tộc/HT
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-2xs text-ink-2 leading-snug">{br.shortDesc}</p>
                    </div>

                    <div className="space-y-2 flex-1">
                      {nodes.map((nd) => {
                        const unlocked = ownedNodes.has(nd.id);
                        const reqMet = nd.requires.every((r) => ownedNodes.has(r));
                        const canBuy = !unlocked && reqMet && sp >= nd.costSp;
                        const skName = nd.unlockSkillId ? SKILL_MAP[nd.unlockSkillId]?.name : null;
                        const reqNames = nd.requires
                          .map((rid) => SKILL_TREE_NODES.find((x) => x.id === rid)?.name ?? rid)
                          .join(', ');
                        return (
                          <div
                            key={nd.id}
                            {...sysTipHandlers(
                              buildSkillTreeNodeTooltip(nd, br.name, unlocked, canBuy, reqNames || undefined, skName ?? undefined),
                              `st_nd_${nd.id}`
                            )}
                            className={`rounded-lg border p-2 text-2xs transition ${
                              unlocked
                                ? 'border-jade bg-jade-wash'
                                : reqMet
                                  ? 'border-azure/40 bg-panel'
                                  : 'border-line-2 bg-well opacity-70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 font-semibold">
                              <span className="text-ink">
                                {nd.icon} T{nd.tier}. {nd.name}
                              </span>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-2xs font-semibold ${
                                  unlocked
                                    ? 'bg-jade text-white'
                                    : 'bg-raise text-gold-ink'
                                }`}
                              >
                                {unlocked ? 'ĐÃ MỞ' : `${nd.costSp} SP`}
                              </span>
                            </div>
                            {skName && (
                              <div className="mt-0.5 text-2xs font-semibold text-azure-ink">
                                {skName}
                              </div>
                            )}
                            <div className="mt-1 text-2xs text-ink-2 leading-snug">{nd.desc}</div>
                            {!unlocked && (
                              <button
                                disabled={!canBuy}
                                onClick={() => store.unlockSkillTreeNode(nd.id)}
                                className={`mt-1.5 w-full rounded-lg py-1 text-2xs font-semibold transition ${
                                  canBuy
                                    ? 'bg-jade text-white hover:brightness-110 cursor-pointer'
                                    : 'bg-raise text-ink-3 cursor-not-allowed'
                                }`}
                              >
                                {reqMet ? (sp >= nd.costSp ? `Nâng Cấp (${nd.costSp} SP)` : `Cần ${nd.costSp} SP`) : 'Cần mở tầng trước'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {tab === 'titles_professions' && (() => {
        const baseTotals = getCharacterBaseStatsTotal(char);
        const ownedProfSet = new Set(char.unlockedProfessions ?? []);
        const ownedTitleSet = new Set(char.unlockedTitleIds ?? []);
        const activeTitle = char.activeTitleId ? TITLE_MAP[char.activeTitleId] : null;
        const collectionBonusPct = Math.min(15, ownedTitleSet.size);
        const bio = char.bio;

        return (
          <div className="space-y-4 text-xs">
            {renderMentorBanner('Nhậm Chức Nghề Nghiệp Mới (tại Sư Phụ hoặc gặp Người Chơi có nghề đó)')}
            {/* Bio & Gender Profile */}
            {bio && (
              <div className="lg-card rounded-lg p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-ink text-sm">
                    {GENDER_DEFS[bio.gender].icon} Hồ Sơ Ký Chủ: {bio.gender === 'female' ? 'Nữ Giới' : 'Nam Giới'} · {bio.age} Tuổi ({bio.ageStageLabel})
                  </div>
                  <span className="rounded-full border border-line bg-well px-2.5 py-0.5 text-2xs font-semibold text-gold-ink">
                    {bio.backgroundTitle} · {bio.birthplace}
                  </span>
                </div>
                <p className="text-2xs text-ink-2 leading-snug">
                  {GENDER_DEFS[bio.gender].summary} • {getAgeStage(bio.age).desc}
                </p>
              </div>
            )}

            {/* 6 Specialized Combat Classes */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-ink">
                  6 Class Chuyên Biệt ({char.classId ? COMBAT_CLASS_MAP[char.classId].name : 'Chưa chọn'})
                </h3>
                <span className="text-2xs text-ink-3">
                  {char.classId ? `Đổi Class: ${CLASS_CHANGE_FEE} LT` : 'Chọn lần đầu hoàn toàn miễn phí'}
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {COMBAT_CLASSES.map((cls) => {
                  const selected = char.classId === cls.id;
                  return (
                    <div
                      key={cls.id}
                      className={`rounded-[11px] border p-3 flex flex-col justify-between gap-2 ${
                        selected
                          ? 'border-gold bg-well'
                          : 'border-line bg-panel'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold" style={{ color: inkOf(cls.color) }}>{cls.name}</span>
                          <span className="rounded bg-raise px-1.5 py-0.5 text-2xs text-ink-2">
                            {cls.roleLabel}
                          </span>
                        </div>
                        <p className="text-2xs text-ink-2 leading-snug">{cls.shortDesc}</p>
                        <div className="text-2xs text-ink-3">Cá nhân: <span className="text-ink">{cls.soloBonusText}</span></div>
                        <div className="text-2xs text-jade-ink">Tổ đội: {cls.partyAuraText}</div>
                        <div className="text-2xs text-gold-ink">Chiêu Co-op: <b>{cls.roleSkillName}</b> — {cls.roleSkillDesc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={selected}
                        onClick={() => store.selectCombatClass(cls.id)}
                        className={`w-full rounded-md py-1.5 text-2xs font-semibold cursor-pointer ${
                          selected
                            ? 'border border-gold/70 bg-gold-wash text-gold-ink cursor-default'
                            : 'bg-gold text-ink hover:brightness-105'
                        }`}
                      >
                        {selected
                          ? 'Đang chọn Class này'
                          : char.classId
                            ? `Đổi sang ${cls.name} (${CLASS_CHANGE_FEE} LT)`
                            : `Chọn ${cls.name} (Miễn phí)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 6 Professions with Base Stat Requirements */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-ink">
                  Nghề Nghiệp & Yêu Cầu Chỉ Số Cơ Bản ({ownedProfSet.size}/{PROFESSIONS.length} Đã Mở)
                </h3>
                <span className="text-2xs text-ink-3">
                  Cộng điểm tự do ở tab Nhân Vật để mở khóa các nghề nâng cao!
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {PROFESSIONS.map((prof) => {
                  const unlocked = ownedProfSet.has(prof.id);
                  const chk = checkProfessionRequirement(char, prof.id);
                  const missingTxt = chk.missing.map((m) => `${STAT_META[m.stat].short} ${m.current}/${m.required}`).join(', ');
                  return (
                    <div
                      key={prof.id}
                      {...sysTipHandlers(buildProfessionTooltip(prof, unlocked, unlocked ? undefined : missingTxt || undefined), `prof_${prof.id}`)}
                      className={`lg-card rounded-lg p-3.5 flex flex-col justify-between gap-2 ${
                        unlocked ? '!border-jade/70 bg-jade-wash' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 font-semibold" style={{ color: inkOf(prof.color) }}>
                          <span>{prof.icon} {prof.name}</span>
                          {unlocked && <span className="text-2xs text-jade-ink">Đã mở</span>}
                        </div>
                        <p className="mt-1 text-2xs text-ink-2 leading-snug">{prof.shortDesc}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {(Object.entries(prof.requirements) as Array<[keyof typeof baseTotals, number]>).map(([sk, reqVal]) => {
                            const curVal = baseTotals[sk] ?? 0;
                            const met = curVal >= reqVal;
                            return (
                              <span
                                key={sk}
                                className={`font-mono-num rounded px-1.5 py-0.5 text-2xs font-semibold border ${
                                  met
                                    ? 'border-jade/40 bg-jade-wash text-jade-ink'
                                    : 'border-cinnabar/40 bg-cinnabar-wash text-cinnabar-ink'
                                }`}
                              >
                                {STAT_META[sk].short}: {curVal}/{reqVal} {met ? '' : ''}
                              </span>
                            );
                          })}
                        </div>
                        <div className="mt-1.5 text-2xs text-gold-ink leading-snug">{prof.benefitSummary}</div>
                      </div>
                      {!unlocked && (
                        <button
                          onClick={() => store.unlockProfession(prof.id)}
                          className={`w-full rounded-lg py-1.5 text-2xs font-semibold cursor-pointer ${
                            chk.ok ? 'lg-btn-primary' : 'lg-btn-ghost text-ink-3'
                          }`}
                        >
                          {chk.ok ? 'Nhậm Chức Nghề Này' : 'Chưa Đủ Chỉ Số Cơ Bản'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Titles Collection & Equip */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-ink">
                  Kho Danh Hiệu ({ownedTitleSet.size}/{TITLES.length} • Sưu tầm: +{collectionBonusPct}% HP/Công/Thủ)
                </h3>
                {activeTitle && (
                  <button
                    onClick={() => store.equipTitle(null)}
                    className="lg-btn-ghost rounded-lg px-3 py-1 text-2xs font-semibold text-gold-ink cursor-pointer"
                  >
                    Đang đeo: {activeTitle.icon} {activeTitle.name} (Nhấn để tháo)
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[38vh] overflow-y-auto pr-1">
                {TITLES.map((tl) => {
                  const unlocked = ownedTitleSet.has(tl.id);
                  const equipped = char.activeTitleId === tl.id;
                  return (
                    <div
                      key={tl.id}
                      {...sysTipHandlers(buildTitleTooltip(tl, unlocked, equipped), `title_${tl.id}`)}
                      className={`lg-card rounded-lg p-3 flex flex-col justify-between gap-2 ${
                        equipped
                          ? '!border-gold/70 bg-gold-wash'
                          : !unlocked
                            ? 'opacity-65'
                            : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs" style={{ color: inkOf(tl.color) }}>
                            {tl.icon} {tl.name}
                          </span>
                          <RankBadge rank={tl.rarity} size="sm" />
                        </div>
                        <div className="mt-0.5 text-2xs text-ink-3">
                          {tl.isHiddenSource && !unlocked ? 'Mở từ Nhiệm Vụ Ẩn bí mật' : tl.sourceLabel}
                        </div>
                        <p className="mt-1 text-2xs text-ink-2 leading-snug">{tl.desc}</p>
                      </div>
                      {unlocked ? (
                        <button
                          onClick={() => store.equipTitle(equipped ? null : tl.id)}
                          className={`w-full rounded-lg py-1.5 text-2xs font-semibold cursor-pointer ${
                            equipped ? 'lg-btn-ghost text-gold-ink' : 'lg-btn-primary'
                          }`}
                        >
                          {equipped ? 'Đang Trang Bị (Tháo)' : 'Trang Bị Danh Hiệu'}
                        </button>
                      ) : (
                        <div className="rounded-lg border border-line bg-well py-1 text-center text-2xs font-semibold text-ink-3">
                          Chưa Mở Khóa
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </ModalShell>
  );
};
