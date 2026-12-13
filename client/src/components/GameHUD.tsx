import { festival } from '../../../shared/worldVariety';
import React, { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BedDouble,
  Box,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Droplets,
  Eye,
  Fish,
  FlaskConical,
  Gift,
  GitBranch,
  Hammer,
  Heart,
  Home,
  Keyboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PawPrint,
  ScrollText,
  Shield,
  ShoppingBag,
  Skull,
  Smartphone,
  Sparkles,
  Sprout,
  Store,
  Sun,
  Swords,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { AppraisedTargetInfo } from '../engine/Renderer';
import { LIFE_ARTIFACT_IDS } from '../../../shared/items';
import { ECONOMY_CONFIG, formatSpiritStones } from '../../../shared/economyConfig';
import { getRealmName } from '../../../shared/stats';
import {
  getEffectiveSkillMpCost,
  getEffectiveSystemActiveCooldown,
  SYSTEM_ACTIVE_MP_MULT,
} from '../../../shared/alchemy';
import { getCharacterRank, RANK_META, toRankTier } from '../../../shared/ranks';
import { canAccessModal, getCharacterCapabilities } from '../../../shared/capabilities';
import { canAccessWorldService, PROXIMITY_GATED_MODALS } from '../../../shared/worldInteraction';
import type { RankTier, WorldServiceId } from '../../../shared/types';
import { RACES } from '../../../shared/races';
import { TITLE_MAP } from '../../../shared/titles';
import { createInitialTutorialState, TUTORIAL_QUESTS } from '../../../shared/progression';
import { SKILL_MAP } from '../../../shared/skills';
import { SYSTEM_MAP } from '../../../shared/systems';
import { getSystemCheatConfig } from '../../../shared/systemCheats';
import {
  ensureCalendarSurvival,
  formatCalendarDate,
  formatStardewClock,
  getDayPhase,
  getDayProgress01,
  getWeekdayLabel,
  SEASON_META,
} from '../../../shared/timeSystem';
import { ZONES } from '../../../shared/zones';
import { useGameStore, useShowFullDetails, type ModalId } from '../store/useGameStore';
import { wsClient } from '../api/wsClient';
import { RankBadge } from './RankBadge';
import { hideSystemTooltip, sysTipHandlers } from './SystemTooltip';
import { buildRaceTooltip, buildSkillTooltip, buildSystemTooltip, buildTitleTooltip } from '../utils/tooltipBuilders';

interface Props {
  hudCds: {
    skillCds: [number, number, number, number];
    systemCd: number;
    dashCd: number;
    captureCd: number;
    appraisalCd: number;
    aimingSlot: 0 | 1 | 2 | 3 | 'system' | null;
    aimingLabel: string | null;
    appraisedTarget: AppraisedTargetInfo | null;
    worldInfo?: {
      inSafeZone: boolean;
      distanceMeters: number;
      dangerRank: RankTier;
      dangerLabel: string;
      dangerColor: string;
      suggestedLevel: number;
      playerX: number;
      playerY: number;
      starterX: number;
      starterY: number;
      realmName?: string;
      terrainLabel?: string | null;
      settlementName?: string | null;
      onRoad?: boolean;
    } | null;
  };
  renderMode?: '3d' | '2d';
  onToggleRenderMode?: () => void;
  graphicsQuality?: 'high' | 'medium';
  onToggleGraphicsQuality?: () => void;
  mobileControls?: boolean;
  onToggleMobileControls?: () => void;
  onBeginAim: (slot: 0 | 1 | 2 | 3 | 'system') => void;
  onReleaseAim: (slot: 0 | 1 | 2 | 3 | 'system') => void;
  onCancelAim: () => void;
  onCapture: () => void;
  onAppraise: () => void;
  onClearAppraised: () => void;
  onDash: () => void;
  onQuickSurvival: (slot: 1 | 2 | 3 | 4) => void;
  onSleepOvernight?: () => void;
}

export const GameHUD: React.FC<Props> = ({
  hudCds,
  renderMode = '3d',
  onToggleRenderMode,
  graphicsQuality = 'high',
  onToggleGraphicsQuality,
  mobileControls = false,
  onToggleMobileControls,
  onBeginAim,
  onReleaseAim,
  onCancelAim,
  onCapture,
  onAppraise,
  onClearAppraised,
  onDash,
  onQuickSurvival,
  onSleepOvernight,
}) => {
  const authUser = useGameStore((s) => s.authUser);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const worldEvent = useGameStore((s) => s.worldEvent);
  const worldBoss = useGameStore((s) => s.worldBoss);
  const caravan = useGameStore((s) => s.caravan);
  const relicCarrierUntil = useGameStore((s) => s.relicCarrierUntil);
  const toggleHotkeysModal = useGameStore((s) => s.toggleHotkeysModal);
  const openSkillTreeShortcut = useGameStore((s) => s.openSkillTreeShortcut);
  const recallToHub = useGameStore((s) => s.recallToHub);
  const globalBanner = useGameStore((s) => s.globalBanner);
  const clearGlobalBanner = useGameStore((s) => s.clearGlobalBanner);
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const toasts = useGameStore((s) => s.toasts);
  const dismissToast = useGameStore((s) => s.dismissToast);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const logout = useGameStore((s) => s.logoutCharacter);
  const unclaimedMail = useGameStore((s) => s.unclaimedMailCount);
  const incomingInvite = useGameStore((s) => s.incomingInvite);
  const setIncomingInvite = useGameStore((s) => s.setIncomingInvite);
  const activePvp = useGameStore((s) => s.activePvp);
  const activeDungeon = useGameStore((s) => s.activeDungeon);
  const pvpResult = useGameStore((s) => s.pvpResultBanner);
  const clearPvpResult = useGameStore((s) => s.clearPvpResultBanner);
  const riftModifiers = useGameStore((s) => s.riftModifiers);
  const travelToZone = useGameStore((s) => s.travelToZone);
  const enterDungeon = useGameStore((s) => s.enterDungeon);
  const showFull = useShowFullDetails();

  const [menuOpen, setMenuOpen] = useState(false);
  const [eventsExpanded, setEventsExpanded] = useState(false);
  const [questMinimized, setQuestMinimized] = useState(true);

  if (!char || !derived) return null;

  const sysDef = SYSTEM_MAP[char.systemId];
  const cheatCfg = getSystemCheatConfig(char.systemId);
  const toggleSleepMode = useGameStore((s) => s.toggleSleepMode);
  const triggerSystemCheatAction = useGameStore((s) => s.triggerSystemCheatAction);
  const openMentorModal = useGameStore((s) => s.openMentorModal);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const zoneDef = ZONES[char.currentZone];
  const charRank = getCharacterRank(derived.powerScore, char.level);
  const unspent = char.unspentStatPoints ?? 0;
  const caps = getCharacterCapabilities(char, { bypassAll: adminGodMode });

  const openModalClean = (id: ModalId) => {
    setMenuOpen(false);
    setEventsExpanded(false);
    setActiveModal(activeModal === id ? null : id);
  };

  const primaryNavButtons: Array<{
    id: Exclude<ModalId, null>;
    label: string;
    keyHint: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      id: 'inventory',
      label: 'Kho & NV',
      keyHint: 'I',
      icon: <Backpack className="h-4 w-4 stroke-[1.5]" />,
      badge: unspent > 0 ? `+${unspent}` : undefined,
    },
    { id: 'system', label: 'Hệ thống', keyHint: 'H', icon: <Sparkles className="h-4 w-4 stroke-[1.5]" /> },
    {
      id: 'market',
      label: 'Chợ',
      keyHint: 'M',
      icon: <Store className="h-4 w-4 stroke-[1.5]" />,
      badge: unclaimedMail || undefined,
    },
    { id: 'rift', label: 'Bản đồ', keyHint: 'B', icon: <MapIcon className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'guild', label: 'Nhiệm vụ', keyHint: 'J', icon: <ScrollText className="h-4 w-4 stroke-[1.5]" /> },
  ];

  const lifeSkillButtons: Array<{
    id: Exclude<ModalId, null>;
    label: string;
    keyHint: string;
    icon: React.ReactNode;
    badge?: number;
  }> = (
    [
      {
        id: 'pets' as const,
        label: 'Linh thú',
        keyHint: 'P',
        icon: <PawPrint className="h-4 w-4 stroke-[1.5]" />,
        badge: char.pets.length || undefined,
      },
      { id: 'farm' as const, label: 'Linh điền', keyHint: 'G', icon: <Sprout className="h-4 w-4 stroke-[1.5]" /> },
      { id: 'fishing' as const, label: 'Câu cá', keyHint: 'N', icon: <Fish className="h-4 w-4 stroke-[1.5]" /> },
      { id: 'craft' as const, label: 'Chế tạo', keyHint: 'K', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },
    ] satisfies Array<{ id: Exclude<ModalId, null>; label: string; keyHint: string; icon: React.ReactNode; badge?: number }>
  ).filter((b) => canAccessModal(char, b.id, adminGodMode).allowed);

  const hpPct = Math.max(0, Math.min(100, (char.hp / derived.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (char.mp / derived.maxMp) * 100));
  const expPct = Math.max(0, Math.min(100, (char.exp / char.expToNext) * 100));

  const orbCount = char.inventory
    .filter((i) => i.category === 'capture_orb')
    .reduce((s, i) => s + i.quantity, 0);

  const countTemplates = (ids: readonly string[]) =>
    char.inventory
      .filter((i) => ids.includes(i.templateId))
      .reduce((s, i) => s + i.quantity, 0);

  const lifeArtifactCount = countTemplates(LIFE_ARTIFACT_IDS);

  const hpPotCount = countTemplates(['pot_hp_medium', 'pot_hp_small', 'pot_dai_hoan']);
  const mpPotCount = countTemplates(['pill_tu_khi', 'pot_mp_large', 'pot_mp_medium', 'pot_mp_small']);
  const foodWaterCount = countTemplates(['pill_tich_coc', 'food_ration', 'water_flask']);
  const detoxCount = countTemplates(['pot_detox', 'pill_bach_doc']);

  const surv = ensureCalendarSurvival(char.survival);
  const hungerPct = Math.max(0, Math.min(100, surv.hunger));
  const thirstPct = Math.max(0, Math.min(100, surv.thirst));
  const daily = festival(surv.totalDaysElapsed);
  const worldMin = surv.worldTimeMinutes;
  const clock = formatStardewClock(worldMin);
  const dayPhase = getDayPhase(worldMin);
  const isNight = dayPhase.isNight;
  const seasonMeta = SEASON_META[surv.season];
  const weekdayLabel = getWeekdayLabel(surv.dayOfSeason);
  const dayProg = getDayProgress01(worldMin);
  const dialTheta = Math.PI * (1 - dayProg);
  const dialDotX = 22 + Math.cos(dialTheta) * 16;
  const dialDotY = 20 - Math.sin(dialTheta) * 16;
  const activeAilments = (surv.ailments ?? []).filter((a) => a.expiresAt > Date.now());
  const AILMENT_LABEL: Record<string, string> = {
    poison: 'Độc',
    bleed: 'Chảy máu',
    burn: 'Thiêu đốt',
    chill: 'Hàn băng',
    miasma: 'Ma khí',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3">
      {/* TOP BAR — Clean 3-column non-overlapping layout */}
      <div className="grid grid-cols-1 sm:grid-cols-[264px_minmax(0,1fr)_auto] items-start gap-2.5">
        {/* Top-Left Character Status Column */}
        <div className="flex flex-col gap-1.5">
          <div className="sys-panel pointer-events-auto w-60 sm:w-[264px] rounded-[12px] p-2.5 sm:p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#c4bdb2]">
              <span className="truncate">{getRealmName(char.level)}</span>
              <span className="font-mono-num shrink-0 text-[#d4a853]">LC {derived.powerScore.toLocaleString()}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <RankBadge rank={charRank} size="sm" />
                <span className="font-semibold text-sm text-[#efe9de] truncate">{char.name}</span>
                <span className="font-mono-num shrink-0 rounded-[4px] border border-[rgba(239,233,222,0.14)] bg-[#262421] px-1.5 py-0.5 text-[11px] font-medium text-[#efe9de]">
                  Lv.{char.level}
                </span>
              </div>
              <span
                {...sysTipHandlers(
                  {
                    category: 'Hệ thống tiền tệ khắc khe',
                    title: `${char.gold.toLocaleString()} Linh Thạch`,
                    accentColor: '#d4a853',
                    description: `Quy đổi: ${formatSpiritStones(char.gold).breakdown}. 1 Trung Phẩm = 1,000 Hạ Phẩm · 1 Thượng Phẩm = 100,000 Hạ Phẩm.`,
                    bullets: [
                      { label: 'Mua Shop NPC', value: `x${ECONOMY_CONFIG.NPC_BUY_MARKUP} niêm yết`, color: '#f2a3a6' },
                      { label: 'Thuế Thương Hội & Chợ', value: '15% (+5% phí ký gửi)', color: '#d4a853' },
                      { label: 'Phí hồi thành [X]', value: `${ECONOMY_CONFIG.RECALL_FEE} LT`, color: '#c4bdb2' },
                    ],
                  },
                  'hud_gold'
                )}
                className="font-mono-num shrink-0 text-xs font-semibold text-[#d4a853] cursor-help"
              >
                {char.gold.toLocaleString()} LT
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              {(() => {
                const rDef = RACES[char.raceId ?? 'human'];
                return (
                  <span
                    {...sysTipHandlers(buildRaceTooltip(rDef), 'hud_race')}
                    className="rounded-[4px] border px-1.5 py-0.5 font-medium cursor-help"
                    style={{ borderColor: `${rDef.color}55`, color: rDef.color, backgroundColor: '#12110f' }}
                  >
                    {rDef.shortName}
                  </span>
                );
              })()}
              {char.activeTitleId && TITLE_MAP[char.activeTitleId] && (
                <span
                  {...sysTipHandlers(buildTitleTooltip(TITLE_MAP[char.activeTitleId], true, true), 'hud_title')}
                  className="rounded-[4px] border border-[#d4a853]/35 bg-[#d4a853]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#d4a853] cursor-help truncate max-w-[130px]"
                >
                  {TITLE_MAP[char.activeTitleId].name}
                </span>
              )}
            </div>

            <div className="mt-2 space-y-1.5">
              <div className="relative h-3.5 w-full overflow-hidden rounded-[4px] bg-[#12110f] border border-[rgba(239,233,222,0.1)]">
                <div className="h-full bg-[#e5484d] transition-[width] duration-150" style={{ width: `${hpPct}%` }} />
                <span className="font-mono-num absolute inset-0 flex items-center justify-center text-[11px] font-medium text-[#efe9de]">
                  {Math.round(char.hp)} / {derived.maxHp}
                </span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-[4px] bg-[#12110f] border border-[rgba(239,233,222,0.1)]">
                <div className="h-full bg-[#5b9bd5] transition-[width] duration-150" style={{ width: `${mpPct}%` }} />
                <span className="font-mono-num absolute inset-0 flex items-center justify-center text-[10px] font-medium text-[#efe9de]">
                  MP {Math.round(char.mp)}/{derived.maxMp}
                </span>
              </div>
              <div className="relative h-1 w-full overflow-hidden rounded-[4px] bg-[#12110f]">
                <div className="h-full bg-[#d4a853] transition-[width] duration-150" style={{ width: `${expPct}%` }} />
              </div>

            {/* Compact Survival Strip */}
            <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[11px] font-medium font-mono-num">
              <div className="flex items-center gap-1.5">
                <span
                  {...sysTipHandlers(
                    {
                      category: 'Sinh tồn',
                      title: 'Độ no',
                      accentColor: '#d4a853',
                      description:
                        'Khi độ no dưới 25%, giảm 20% công kích và ngừng hồi HP tự nhiên. Nhấn [T] để ăn nhanh.',
                      bullets: [{ label: 'Hiện tại', value: `${Math.round(hungerPct)}%`, color: hungerPct < 25 ? '#e5484d' : '#4cc38a' }],
                    },
                    'hud_hunger'
                  )}
                  className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 cursor-help ${
                    hungerPct < 30 ? 'bg-[#e5484d]/20 text-[#f2a3a6]' : 'bg-[#262421] text-[#aaa398]'
                  }`}
                >
                  <Utensils className="h-3 w-3 stroke-[1.5]" />
                  <span>{Math.round(hungerPct)}%</span>
                </span>
                <span
                  {...sysTipHandlers(
                    {
                      category: 'Sinh tồn',
                      title: 'Độ khát',
                      accentColor: '#5b9bd5',
                      description:
                        'Khi độ khát dưới 25%, giảm 15% tốc chạy và 50% hồi Mana. Nhấn [T] để uống nhanh.',
                      bullets: [{ label: 'Hiện tại', value: `${Math.round(thirstPct)}%`, color: thirstPct < 25 ? '#e5484d' : '#5b9bd5' }],
                    },
                    'hud_thirst'
                  )}
                  className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 cursor-help ${
                    thirstPct < 30 ? 'bg-[#e5484d]/20 text-[#f2a3a6]' : 'bg-[#262421] text-[#aaa398]'
                  }`}
                >
                  <Droplets className="h-3 w-3 stroke-[1.5]" />
                  <span>{Math.round(thirstPct)}%</span>
                </span>
              </div>

              <span
                {...sysTipHandlers(
                  {
                    category: 'Sinh mệnh (1 mạng)',
                    title: lifeArtifactCount > 0 ? `Bảo vật hộ mệnh x${lifeArtifactCount}` : 'Trạng thái 1 mạng',
                    accentColor: lifeArtifactCount > 0 ? '#4cc38a' : '#e5484d',
                    description:
                      lifeArtifactCount > 0
                        ? 'Nhân vật có bảo vật cận tử hoặc hồi sinh trong túi.'
                        : 'HP về 0 sẽ tử nạn vĩnh viễn. Có thể đổi bùa hộ mệnh trong Nhiệm vụ [J].',
                  },
                  'hud_life'
                )}
                className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 cursor-help ${
                  lifeArtifactCount > 0 ? 'bg-[#4cc38a]/15 text-[#4cc38a]' : 'bg-[#e5484d]/15 text-[#f2a3a6]'
                }`}
              >
                {lifeArtifactCount > 0 ? (
                  <>
                    <Shield className="h-3 w-3 stroke-[1.5]" />
                    <span>x{lifeArtifactCount}</span>
                  </>
                ) : (
                  <>
                    <Skull className="h-3 w-3 stroke-[1.5]" />
                    <span>1 Mạng</span>
                  </>
                )}
              </span>
            </div>

            {activeAilments.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5 text-[10px]">
                {activeAilments.map((al) => (
                  <span key={al.kind} className="rounded-[4px] bg-[#e5484d]/20 px-1.5 py-0.5 font-medium text-[#f2a3a6]">
                    {AILMENT_LABEL[al.kind] ?? al.kind}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Sleep & System Cheat Row */}
            {(() => {
              const st = char.systemState;
              const isSleeping = Boolean(st?.isSleeping);
              const cdSec = Math.max(0, Math.ceil(((st?.cheatCooldownUntil ?? 0) - Date.now()) / 1000));
              const hasCrit = (st?.cheatHundredCritCharges ?? 0) > 0;
              const hasCraft = (st?.cheatGuaranteedCraftCharges ?? 0) > 0;
              const hasExec = (st?.cheatExecuteCharges ?? 0) > 0;
              const hasNoHunger = (st?.cheatNoHungerUntil ?? 0) > Date.now();
              return (
                <div className="pt-1 space-y-1">
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <button
                      onClick={() => toggleSleepMode()}
                      title={
                        cheatCfg.supportsOfflineSleep
                          ? `Hack Ngủ Lên Cấp (+${cheatCfg.sleepExpPerMin} EXP/phút kể cả khi tắt game đi ngủ!)`
                          : 'Nằm nghỉ ngừng tụt đói/khát & hồi HP/MP'
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-[6px] border px-2 py-1 font-semibold cursor-pointer transition-colors ${
                        isSleeping
                          ? 'border-[#d4a853] bg-[#d4a853]/25 text-[#fde68a]'
                          : 'border-[rgba(239,233,222,0.12)] bg-[#1c1a18] text-[#efe9de] hover:bg-[#262421]'
                      }`}
                    >
                      <BedDouble className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                      <span>{isSleeping ? 'Zzz Đang Ngủ' : '🛌 Nằm Ngủ'}</span>
                    </button>
                    <button
                      onClick={() => triggerSystemCheatAction()}
                      title={cheatCfg.activeCheatDesc}
                      className={`inline-flex items-center justify-center gap-1 rounded-[6px] border px-2 py-1 font-semibold cursor-pointer transition-colors ${
                        cdSec > 0
                          ? 'border-[rgba(239,233,222,0.08)] bg-[#141210] text-[#8a847a]'
                          : 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#fde68a] hover:bg-[#d4a853]/25'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                      <span>{cdSec > 0 ? `Cheat ${cdSec}s` : '⚡ Kích Cheat'}</span>
                    </button>
                  </div>
                  {(hasCrit || hasCraft || hasExec || hasNoHunger || isNight) && (
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono-num">
                      {isNight && (
                        <span className="rounded bg-[#1e1b2e] px-1.5 py-0.5 text-[#c4b5fd]">
                          🌙 Đêm (+45% ATK quái)
                        </span>
                      )}
                      {hasCrit && (
                        <span className="rounded bg-[#f59e0b]/20 px-1.5 py-0.5 text-[#fcd34d]">
                          💥 Bách Bội x{st.cheatHundredCritCharges}
                        </span>
                      )}
                      {hasCraft && (
                        <span className="rounded bg-[#38bdf8]/20 px-1.5 py-0.5 text-[#7dd3fc]">
                          ⚒️ 100% Rèn x{st.cheatGuaranteedCraftCharges}
                        </span>
                      )}
                      {hasExec && (
                        <span className="rounded bg-[#e5484d]/20 px-1.5 py-0.5 text-[#fda4af]">
                          ⚔️ Nhất Đao x{st.cheatExecuteCharges}
                        </span>
                      )}
                      {hasNoHunger && (
                        <span className="rounded bg-[#4cc38a]/20 px-1.5 py-0.5 text-[#4cc38a]">
                          🛡️ Miễn Đói
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            </div>
          </div>

          {/* Stardew Valley-style Calendar, Sun Dial & Clock Card */}
          <div
            {...sysTipHandlers(
              {
                category: 'Thời Gian & Mùa Vụ (Stardew)',
                title: `${formatCalendarDate(surv.dayOfSeason, surv.season, surv.year)} · ${clock.display24}`,
                accentColor: seasonMeta.accent,
                description:
                  'Mỗi 7 giây ngoài đời = +10 phút trong game (1 ngày từ 06:00 SA tới 02:00 ĐÊM). Mở bảng/menu sẽ tạm dừng đồng hồ.',
                bullets: [
                  { label: daily.name, value: daily.hint, color: '#f8ca76' },
                  { label: 'Mùa hiện tại', value: `${seasonMeta.icon} Mùa ${seasonMeta.name}`, color: seasonMeta.accent },
                  { label: 'Thời tiết', value: char.farm.weather, color: '#7dd3fc' },
                  { label: 'Ban đêm (20:00–02:00)', value: '+45% ATK & +30% HP quái', color: '#f2a3a6' },
                  { label: 'Quá 02:00 ĐÊM', value: 'Ngất xỉu về Thành (nếu không bật Ngủ)', color: '#fbbf24' },
                ],
                hint: 'Bấm "Qua Đêm" trong Thành Trì (hoặc ngoài hoang dã sau 18:00) để sang 06:00 SA hôm sau & đẩy nhanh mùa vụ.',
              },
              'hud_stardew_clock'
            )}
            className={`sys-panel pointer-events-auto w-60 sm:w-[264px] rounded-[12px] px-2.5 py-2 text-xs ${
              dayPhase.isUrgent
                ? '!border-[#e5484d]/65'
                : dayPhase.isLate
                  ? '!border-[#f59e0b]/55'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 text-[11px]">
              <span className="font-semibold text-[#efe9de]">
                {weekdayLabel} · Ngày {surv.dayOfSeason}
              </span>
              <span className="font-medium" style={{ color: seasonMeta.accent }}>
                {seasonMeta.icon} {seasonMeta.name} · Năm {surv.year}
              </span>
              <span className="truncate rounded-[4px] bg-[#262421] px-1.5 py-0.5 text-[10px] text-[#aaa398]">
                {char.farm.weather}
              </span>
            </div>
            <div className="mt-1 text-[11px] leading-tight text-amber-200">
              <strong>✦ {daily.name}</strong> · {daily.hint}
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <svg viewBox="0 0 44 24" className="h-5 w-10 shrink-0" aria-hidden="true">
                  <path
                    d="M 6 20 A 16 16 0 0 1 38 20"
                    fill="none"
                    stroke="rgba(239,233,222,0.16)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 6 20 A 16 16 0 0 1 28 5.2"
                    fill="none"
                    stroke="rgba(212,168,83,0.45)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={dialDotX}
                    cy={dialDotY}
                    r="3.6"
                    fill={dayPhase.isUrgent ? '#e5484d' : isNight ? '#a5b4fc' : '#fde047'}
                    stroke="#12110f"
                    strokeWidth="1.2"
                  />
                </svg>
                <div className="min-w-0 leading-tight">
                  <div
                    className={`font-mono-num text-sm font-bold tracking-tight ${
                      dayPhase.isUrgent
                        ? 'animate-pulse text-[#f2a3a6]'
                        : dayPhase.isLate
                          ? 'text-[#fbbf24]'
                          : 'text-[#efe9de]'
                    }`}
                  >
                    {clock.display24}
                  </div>
                  <div className="flex items-center gap-1 text-[10px]" style={{ color: dayPhase.color }}>
                    {isNight ? <Moon className="h-2.5 w-2.5" /> : <Sun className="h-2.5 w-2.5" />}
                    <span>{activeModal ? `${dayPhase.label} · ⏸` : dayPhase.label}</span>
                  </div>
                </div>
              </div>

              {onSleepOvernight && (
                <button
                  type="button"
                  onClick={onSleepOvernight}
                  className="shrink-0 inline-flex items-center gap-1 rounded-[6px] border border-[#d4a853]/45 bg-[#262421] px-2 py-1 text-[11px] font-semibold text-[#fde68a] hover:bg-[#d4a853]/20 cursor-pointer transition-colors"
                >
                  <Moon className="h-3 w-3 text-[#d4a853]" />
                  <span>Qua Đêm</span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Tutorial Quest Strip (kept compact so gameplay stays clear) */}
          {(() => {
            const tut = char.tutorial ?? createInitialTutorialState();
            const claimedCount = tut.claimedIds.length;
            if (tut.dismissed || claimedCount >= TUTORIAL_QUESTS.length) return null;
            const nextQuest =
              TUTORIAL_QUESTS.find((q) => tut.completedIds.includes(q.id) && !tut.claimedIds.includes(q.id)) ??
              TUTORIAL_QUESTS.find((q) => !tut.claimedIds.includes(q.id));
            if (!nextQuest) return null;
            const ready = tut.completedIds.includes(nextQuest.id);
            return (
              <div className="sys-panel pointer-events-auto w-60 sm:w-[264px] rounded-[10px] px-2.5 py-2 text-xs">
                <div className="flex items-center justify-between gap-1 text-[#d4a853] font-medium">
                  <button
                    type="button"
                    onClick={() => setQuestMinimized((v) => !v)}
                    className="inline-flex min-w-0 items-center gap-1.5 text-left cursor-pointer hover:text-[#efe9de]"
                  >
                    <span className="font-mono-num shrink-0">
                      Tân thủ ({claimedCount}/{TUTORIAL_QUESTS.length})
                    </span>
                    {questMinimized && (
                      <span className="truncate text-[11px] text-[#c4bdb2]">· {nextQuest.title}</span>
                    )}
                    {questMinimized ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                    ) : (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                    )}
                  </button>
                  <button
                    onClick={() => useGameStore.getState().dismissTutorialBanner()}
                    className="shrink-0 text-[11px] text-[#9c958a] hover:text-[#efe9de] cursor-pointer"
                  >
                    Ẩn
                  </button>
                </div>
                {!questMinimized && (
                  <>
                    <div className="mt-1.5 font-medium text-[#efe9de]">
                      Bước {nextQuest.step}: {nextQuest.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#c4bdb2] leading-snug">{nextQuest.guideHint}</div>
                    <div className="mt-2 flex gap-1.5">
                      {ready ? (
                        <button
                          onClick={() => useGameStore.getState().claimTutorialReward(nextQuest.id)}
                          className="lg-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] py-1 text-[11px] font-medium cursor-pointer"
                        >
                          <Gift className="h-3.5 w-3.5 stroke-[1.5]" />
                          <span>Nhận thưởng</span>
                        </button>
                      ) : nextQuest.quickModal ? (
                        canAccessModal(char, nextQuest.quickModal, adminGodMode).allowed ? (
                          <button
                            onClick={() => setActiveModal(nextQuest.quickModal!)}
                            className="lg-btn-ghost flex-1 rounded-[6px] py-1 text-[11px] font-medium cursor-pointer"
                          >
                            Mở tính năng
                          </button>
                        ) : (
                          <button
                            onClick={() => setActiveModal('market')}
                            className="lg-btn-ghost inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer"
                          >
                            <ShoppingBag className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>Mua tại Chợ [M]</span>
                          </button>
                        )
                      ) : null}
                      <button
                        onClick={() => setActiveModal('guild')}
                        className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-[11px] font-medium text-[#c4bdb2] cursor-pointer"
                      >
                        Tất cả
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })()}
        </div>

        {/* Center Unified Zone & Event Pill (click to open Map [B]) */}
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => openModalClean('rift')}
            title="Mở Bản Đồ Thế Giới & Vùng Hiện Tại [B]"
            className="sys-panel pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-[8px] px-3.5 py-1.5 text-xs font-medium text-[#efe9de] hover:!border-[#d4a853]/55 hover:bg-[#262421] cursor-pointer transition-colors"
          >
            <span style={{ color: zoneDef.accentColor }}>{zoneDef.name}</span>
            {char.currentZone === 'rift' && (
              <span className="font-mono-num text-[#aaa398]">
                · Tầng {char.riftFloor} ({riftModifiers.map((m) => m.name).join(', ')})
              </span>
            )}
            {char.currentZone === 'dungeon' && activeDungeon && (
              <span className="inline-flex items-center gap-1.5 font-mono-num">
                · <RankBadge rank={activeDungeon.rank} />
                <span className="text-[#d4a853]">
                  {activeDungeon.name} ({activeDungeon.wave}/{activeDungeon.totalWaves})
                </span>
              </span>
            )}
            {hudCds.worldInfo && (
              <>
                <span className="text-[#8a847a]">·</span>
                {hudCds.worldInfo.inSafeZone ? (
                  <span className="text-[#4cc38a]">
                    {hudCds.worldInfo.settlementName ?? 'Khu an toàn'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono-num">
                    <RankBadge rank={hudCds.worldInfo.dangerRank} />
                    <span style={{ color: hudCds.worldInfo.dangerColor }}>
                      {hudCds.worldInfo.distanceMeters}m · {hudCds.worldInfo.dangerLabel} (Lv.{hudCds.worldInfo.suggestedLevel})
                    </span>
                    {hudCds.worldInfo.terrainLabel && (
                      <span className="text-[#aaa398] hidden sm:inline">· {hudCds.worldInfo.terrainLabel}</span>
                    )}
                    {hudCds.worldInfo.onRoad && (
                      <span className="rounded-[4px] bg-[#4cc38a]/15 px-1.5 py-0.5 text-[11px] text-[#4cc38a]">
                        Đường mòn +12%
                      </span>
                    )}
                  </span>
                )}
              </>
            )}
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#262421] px-1.5 py-0.5 text-[10px] text-[#d4a853]">
              <MapIcon className="h-3 w-3 stroke-[1.5]" />
              <span>B</span>
            </span>
          </button>

          {(() => {
            const hasEvent = Boolean(worldEvent && !worldEvent.claimedByCharId);
            const hasBoss = Boolean(worldBoss && worldBoss.active);
            const hasCaravan = Boolean(caravan?.active);
            const count = (hasEvent ? 1 : 0) + (hasBoss ? 1 : 0) + (hasCaravan ? 1 : 0);
            if (count === 0) return null;
            return (
              <div className="pointer-events-auto relative flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEventsExpanded((v) => !v)}
                  className="sys-panel inline-flex items-center gap-1.5 rounded-[8px] border-[#d4a853]/35 bg-[#1c1a18] px-3 py-1 text-[11px] font-medium text-[#d4a853] hover:bg-[#262421] cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span className="font-mono-num">
                    Hoạt động ({count}):{' '}
                    {[
                      hasEvent ? `Dị bảo [${worldEvent!.relicRank}]` : null,
                      hasBoss ? `World Boss [${worldBoss!.rank}]` : null,
                      hasCaravan ? 'Áp tiêu' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {eventsExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                  )}
                </button>

                {eventsExpanded && (
                  <div className="sys-panel sys-unfold flex flex-col gap-1.5 rounded-[12px] p-2.5 text-xs min-w-[280px] max-w-md">
                    {hasEvent && worldEvent && (
                      <button
                        onClick={() => {
                          setEventsExpanded(false);
                          travelToZone(worldEvent.zone);
                        }}
                        className="flex items-center justify-between gap-2 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1c1a18] px-3 py-2 text-left font-medium text-[#efe9de] hover:bg-[#262421] cursor-pointer"
                      >
                        <span>
                          [{worldEvent.relicRank}] {worldEvent.relicName} ({ZONES[worldEvent.zone]?.name})
                        </span>
                        <span className="shrink-0 text-[#d4a853]">Tới ngay</span>
                      </button>
                    )}
                    {hasBoss && worldBoss && (
                      <button
                        onClick={() => {
                          setEventsExpanded(false);
                          travelToZone(worldBoss.zone);
                        }}
                        className="flex items-center justify-between gap-2 rounded-[8px] border border-[#e5484d]/30 bg-[#1c1a18] px-3 py-2 text-left font-medium text-[#f2a3a6] hover:bg-[#262421] cursor-pointer"
                      >
                        <span className="font-mono-num">
                          [{worldBoss.rank}] {worldBoss.name} ({Math.round((worldBoss.hp / Math.max(1, worldBoss.maxHp)) * 100)}% HP)
                        </span>
                        <span className="shrink-0 text-[#d4a853]">{ZONES[worldBoss.zone]?.name}</span>
                      </button>
                    )}
                    {hasCaravan && caravan && (
                      <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1c1a18] px-3 py-2 font-mono-num text-[#d4a853]">
                        Áp tiêu [{caravan.tier}] → {caravan.targetName} (Xe {Math.round(caravan.cartHp)}/{caravan.cartMaxHp} HP · +{caravan.rewardGold} LT)
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {globalBanner && (
            <div
              onClick={clearGlobalBanner}
              className="sys-ding-banner pointer-events-auto max-w-xl cursor-pointer rounded-[10px] px-4 py-2 text-left"
            >
              <div className="text-xs font-medium text-[#d4a853]">{globalBanner.title}</div>
              <div className="text-xs text-[#efe9de]">{globalBanner.message}</div>
            </div>
          )}

          {relicCarrierUntil > Date.now() && (
            <div className="sys-panel pointer-events-auto rounded-[8px] border-[#d4a853]/50 px-4 py-1.5 font-mono-num text-xs font-medium text-[#d4a853]">
              Đang mang dị bảo · Về thành an toàn trong {Math.max(0, Math.ceil((relicCarrierUntil - Date.now()) / 1000))}s (+300 LT)
            </div>
          )}

          {char.currentZone === 'dungeon' && activeDungeon?.cleared && (
            <div className="sys-panel sys-panel-gold pointer-events-auto flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-xs">
              <span className="font-medium text-[#d4a853]">Đã mở rương kho báu</span>
              <button
                onClick={() => enterDungeon(activeDungeon.rank)}
                className="lg-btn-primary rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Vào lại
              </button>
              <button
                onClick={() => travelToZone('hub')}
                className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Về thành
              </button>
            </div>
          )}

          {activePvp && (
            <div className="sys-panel pointer-events-auto rounded-[10px] border-[#e5484d]/40 px-4 py-2 text-xs text-center">
              <div className="font-medium text-[#f2a3a6] font-mono-num">
                PvP với {activePvp.opponentName} (LC {activePvp.opponentPowerScore})
              </div>
              <div className="mt-1.5 h-2 w-56 overflow-hidden rounded-[4px] bg-[#12110f] mx-auto">
                <div
                  className="h-full bg-[#e5484d] transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (activePvp.opponentHp / activePvp.opponentMaxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hudCds.appraisedTarget && (
            <div className="sys-panel sys-unfold pointer-events-auto w-72 rounded-[10px] border-[#38bdf8]/40 px-3 py-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[#38bdf8]" />
                    <RankBadge rank={hudCds.appraisedTarget.rank} />
                    <span className="truncate font-medium text-[#efe9de]">
                      {hudCds.appraisedTarget.name}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-num text-[11px] text-[#aaa398]">
                    {hudCds.appraisedTarget.isWorldBoss
                      ? 'World Boss toàn server'
                      : `${hudCds.appraisedTarget.isBoss ? 'Thủ lĩnh' : hudCds.appraisedTarget.isElite ? 'Tinh anh' : 'Quái thường'} · Lv.${hudCds.appraisedTarget.level} · ${hudCds.appraisedTarget.behavior.toUpperCase()}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearAppraised}
                  title="Đóng bảng thẩm định [Esc]"
                  className="rounded-[4px] p-0.5 text-[#8a847a] hover:bg-[#262421] hover:text-[#efe9de] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-[4px] bg-[#12110f]">
                <div
                  className="h-full transition-[width] duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hudCds.appraisedTarget.hp / Math.max(1, hudCds.appraisedTarget.maxHp)) * 100))}%`,
                    backgroundColor: hudCds.appraisedTarget.color,
                  }}
                />
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono-num text-[11px]">
                <span className="text-[#f2a3a6]">
                  HP: {hudCds.appraisedTarget.hp.toLocaleString()}/{hudCds.appraisedTarget.maxHp.toLocaleString()}
                </span>
                <span className="text-[#d4a853]">
                  ATK {hudCds.appraisedTarget.atk} · DEF {hudCds.appraisedTarget.def}
                </span>
                <span className="text-[#4cc38a]">
                  Bắt gốc: {Math.round(hudCds.appraisedTarget.captureBaseRate * 100)}%
                </span>
                <span className="text-[#7dd3fc]">
                  +{hudCds.appraisedTarget.expReward} EXP · {hudCds.appraisedTarget.goldReward[0]}–{hudCds.appraisedTarget.goldReward[1]} LT
                </span>
              </div>
              {hudCds.appraisedTarget.statuses.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                  {hudCds.appraisedTarget.statuses.map((st) => (
                    <span key={st} className="rounded-[4px] bg-[#e5484d]/20 px-1.5 py-0.5 text-[#f2a3a6]">
                      {st}
                    </span>
                  ))}
                </div>
              )}
              {hudCds.appraisedTarget.topDamager && (
                <div className="mt-1 text-[10px] text-[#d4a853]">
                  Top sát thương: {hudCds.appraisedTarget.topDamager}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Clean Action Dock (only personal buttons + nearby NPC quick actions) */}
        <div className="pointer-events-auto relative flex flex-wrap items-center justify-end gap-1.5">
          {/* Highlighted nearby NPC / Profession Player pill */}
          {nearbyInteraction.services.mentor && (
            <button
              onClick={() => {
                setMenuOpen(false);
                openMentorModal('skills');
              }}
              className="sys-panel inline-flex items-center gap-1.5 rounded-[8px] !border-[#4cc38a]/55 !bg-[#16211c] px-2.5 py-1.5 text-xs font-semibold text-[#a7f3d0] hover:brightness-110 cursor-pointer"
            >
              <span>🧙 Sư Phụ</span>
              <span className="sys-keycap">F</span>
            </button>
          )}

          {[...primaryNavButtons, ...lifeSkillButtons]
            .filter((btn) => {
              const isAlways = btn.id === 'inventory' || btn.id === 'system' || btn.id === 'rift' || btn.id === 'pets';
              if (isAlways) return true;
              const isGated = PROXIMITY_GATED_MODALS.has(btn.id);
              const prox = isGated ? canAccessWorldService(btn.id as WorldServiceId, nearbyInteraction, false) : { allowed: true };
              return activeModal === btn.id || prox.allowed;
            })
            .map((btn) => {
              const active = activeModal === btn.id;
              const isGated = PROXIMITY_GATED_MODALS.has(btn.id);
              const prox = isGated ? canAccessWorldService(btn.id as WorldServiceId, nearbyInteraction, adminGodMode) : { allowed: true };
              return (
                <button
                  key={btn.id}
                  onClick={() => openModalClean(btn.id)}
                  title={`${btn.label} [${btn.keyHint}]`}
                  className={`sys-panel relative inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? '!border-[#d4a853]/65 !bg-[#262421] text-[#efe9de]'
                      : isGated && prox.allowed
                        ? '!border-[#4cc38a]/50 !bg-[#16211c] text-[#a7f3d0] hover:brightness-110'
                        : 'text-[#c4bdb2] hover:text-[#efe9de] hover:bg-[#1c1a18]'
                  }`}
                >
                  <span className={active ? 'text-[#d4a853]' : isGated && prox.allowed ? 'text-[#4cc38a]' : 'text-[#9c958a]'}>
                    {btn.icon}
                  </span>
                  <span className="hidden md:inline">{btn.label}</span>
                  <span className="sys-keycap">{btn.keyHint}</span>
                  {btn.badge !== undefined && (
                    <span className="font-mono-num absolute -right-1 -top-1 rounded-[4px] bg-[#4cc38a] px-1 text-[10px] font-semibold text-[#12110f]">
                      {btn.badge}
                    </span>
                  )}
                </button>
              );
            })}

          <button
            onClick={() => setMenuOpen((v) => !v)}
            title="Danh sách tính năng & NPC"
            className={`sys-panel inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              menuOpen ? '!border-[#d4a853]/60 !bg-[#262421] text-[#efe9de]' : 'text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            <Menu className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          {onToggleRenderMode && (
            <button
              type="button"
              onClick={onToggleRenderMode}
              {...sysTipHandlers(
                {
                  category: 'Góc nhìn thế giới',
                  title: renderMode === '3d' ? 'Chế độ 3D Albion Online' : 'Chế độ 2D Cổ điển',
                  accentColor: '#d4a853',
                  description:
                    renderMode === '3d'
                      ? 'Góc nhìn 3/4 isometric 3D WebGL với bóng đổ thời gian thực. Cuộn chuột để phóng to / thu nhỏ.'
                      : 'Chế độ bản đồ phẳng 2D cổ điển.',
                  hint: 'Nhấn để chuyển đổi qua lại giữa 3D và 2D.',
                },
                'hud_render_mode'
              )}
              className={`sys-panel inline-flex items-center gap-1 rounded-[8px] px-2 py-1.5 text-xs font-mono-num font-medium transition-colors cursor-pointer ${
                renderMode === '3d'
                  ? '!border-[#d4a853]/45 text-[#d4a853] hover:bg-[#262421]'
                  : 'text-[#aaa398] hover:text-[#efe9de] hover:bg-[#1c1a18]'
              }`}
            >
              <Box className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{renderMode === '3d' ? '3D' : '2D'}</span>
            </button>
          )}

          {renderMode === '3d' && onToggleGraphicsQuality && (
            <button
              type="button"
              onClick={onToggleGraphicsQuality}
              {...sysTipHandlers(
                {
                  category: 'Chất lượng đồ họa 3D',
                  title: graphicsQuality === 'high' ? 'Đồ họa Cao (Bloom + Shaders)' : 'Đồ họa Mượt (Tiết kiệm GPU)',
                  accentColor: '#4cc38a',
                  description:
                    graphicsQuality === 'high'
                      ? 'Bật hiệu ứng hậu kỳ Selective Bloom, đổ bóng mềm PCF và phản xạ môi trường.'
                      : 'Tắt hậu kỳ Bloom để giữ FPS ổn định trên máy yếu hoặc điện thoại.',
                  hint: 'Nhấn để chuyển đổi Cao / Mượt.',
                },
                'hud_graphics_quality'
              )}
              className={`sys-panel inline-flex items-center gap-1 rounded-[8px] px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                graphicsQuality === 'high'
                  ? '!border-[#4cc38a]/45 text-[#4cc38a] hover:bg-[#16211c]'
                  : 'text-[#aaa398] hover:text-[#efe9de] hover:bg-[#1c1a18]'
              }`}
            >
              <span>{graphicsQuality === 'high' ? '✨ Cao' : '⚡ Mượt'}</span>
            </button>
          )}

          {menuOpen && (
            <div className="sys-panel sys-unfold absolute right-0 top-10 z-40 w-64 max-h-[75vh] overflow-y-auto rounded-[12px] p-2 text-xs space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9c958a]">
                NPC & Khu vực (Lại gần để mở)
              </div>
              {(['market', 'guild', 'craft', 'farm', 'fishing', 'rift', 'pvp', 'faction'] as const)
                .filter((id) => canAccessModal(char, id, adminGodMode).allowed)
                .map((id) => {
                  const labels: Record<string, { name: string; key: string }> = {
                    market: { name: 'Thương Hội & Chợ', key: 'M' },
                    guild: { name: 'Công Hội Nhiệm Vụ', key: 'J' },
                    craft: { name: 'Lò Rèn & Đan Đỉnh', key: 'K' },
                    farm: { name: 'Linh Điền Trồng Trọt', key: 'G' },
                    fishing: { name: 'Hồ Câu Cá', key: 'N' },
                    rift: { name: 'Bản Đồ & Bí Cảnh', key: 'B' },
                    pvp: { name: 'Đài Luận Võ PvP', key: 'V' },
                    faction: { name: 'Bang & Thành Trì', key: 'U' },
                  };
                  const info = labels[id];
                  const isGated = PROXIMITY_GATED_MODALS.has(id);
                  const prox = isGated ? canAccessWorldService(id as WorldServiceId, nearbyInteraction, adminGodMode) : { allowed: true };
                  return (
                    <button
                      key={id}
                      onClick={() => openModalClean(id)}
                      className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[#262421] cursor-pointer ${
                        prox.allowed ? 'text-[#efe9de]' : 'text-[#9c958a]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${prox.allowed ? 'bg-[#4cc38a]' : 'bg-[#5c564e]'}`} />
                        <span>{info.name}</span>
                      </span>
                      <span className="sys-keycap">{info.key}</span>
                    </button>
                  );
                })}
              <div className="my-1 border-t border-[rgba(239,233,222,0.1)]" />
              <button
                onClick={() => openModalClean('leaderboard')}
                className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#efe9de] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Trophy className="h-4 w-4 stroke-[1.5] text-[#8a847a]" /> Bảng xếp hạng
                </span>
                <span className="sys-keycap">L</span>
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  openSkillTreeShortcut();
                }}
                className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#efe9de] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <GitBranch className="h-4 w-4 stroke-[1.5] text-[#8a847a]" /> Cây kỹ năng
                </span>
                <span className="sys-keycap">O</span>
              </button>
              {char.currentZone !== 'hub' && !activePvp && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    recallToHub();
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#efe9de] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Home className="h-4 w-4 stroke-[1.5] text-[#8a847a]" /> Hồi thành nhanh
                  </span>
                  <span className="sys-keycap">X</span>
                </button>
              )}

              <div className="my-1 border-t border-[rgba(239,233,222,0.08)]" />

              <button
                onClick={() => {
                  setMenuOpen(false);
                  toggleHotkeysModal();
                }}
                className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#d4a853] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Keyboard className="h-4 w-4 stroke-[1.5]" /> Bảng phím tắt
                </span>
                <span className="sys-keycap">F1</span>
              </button>
              {onToggleMobileControls && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleMobileControls();
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#efe9de] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Smartphone className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                    <span>Cảm ứng Mobile: {mobileControls ? 'Bật' : 'Tắt'}</span>
                  </span>
                </button>
              )}
              <button
                onClick={() => toggleMute()}
                className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#aaa398] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {muted ? (
                    <VolumeX className="h-4 w-4 stroke-[1.5] text-[#e5484d]" />
                  ) : (
                    <Volume2 className="h-4 w-4 stroke-[1.5] text-[#4cc38a]" />
                  )}
                  <span>{muted ? 'Âm thanh: Tắt' : 'Âm thanh: Bật'}</span>
                </span>
              </button>
              {authUser?.role === 'admin' && (
                <button
                  onClick={() => openModalClean('admin')}
                  className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#262421] text-[#d4a853] font-medium cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="h-4 w-4 stroke-[1.5]" /> Admin{adminGodMode ? ' · GOD' : ''}
                  </span>
                  <span className="sys-keycap">F9</span>
                </button>
              )}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 hover:bg-[#e5484d]/15 text-[#f2a3a6] cursor-pointer"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
                <span>Đổi nhân vật</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TOASTS & INVITES (below minimap) */}
      <div className="pointer-events-none fixed right-4 top-52 z-30 flex w-72 flex-col gap-2">
        {incomingInvite && (
          <div className="sys-panel sys-toast-in pointer-events-auto rounded-[12px] border-[#e5484d]/40 p-3">
            <div className="text-xs font-medium text-[#f2a3a6]">Lời mời khiêu chiến PvP</div>
            <div className="mt-1 text-xs text-[#efe9de] font-mono-num">
              {incomingInvite.fromName} (LC {incomingInvite.powerScore})
            </div>
            <div className="mt-2.5 flex gap-2">
              <button
                onClick={() => {
                  wsClient.send({ type: 'pvp:accept', fromCharId: incomingInvite.fromCharId });
                  setIncomingInvite(null);
                }}
                className="flex-1 rounded-[8px] bg-[#e5484d] py-1.5 text-xs font-medium text-[#12110f] cursor-pointer"
              >
                Chấp nhận
              </button>
              <button
                onClick={() => {
                  wsClient.send({ type: 'pvp:decline', fromCharId: incomingInvite.fromCharId });
                  setIncomingInvite(null);
                }}
                className="lg-btn-ghost flex-1 rounded-[8px] py-1.5 text-xs font-medium cursor-pointer"
              >
                Từ chối
              </button>
            </div>
          </div>
        )}

        {pvpResult && (
          <div className="sys-panel sys-panel-gold sys-toast-in pointer-events-auto rounded-[12px] p-3">
            <div className={`text-sm font-medium ${pvpResult.won ? 'text-[#4cc38a]' : 'text-[#e5484d]'}`}>
              {pvpResult.won ? 'Chiến thắng PvP' : 'Thất bại PvP'}
            </div>
            <p className="mt-1 text-xs text-[#aaa398]">{pvpResult.text}</p>
            <button
              onClick={clearPvpResult}
              className="lg-btn-ghost mt-2 w-full rounded-[8px] py-1.5 text-xs font-medium cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`sys-panel sys-toast-in pointer-events-auto cursor-pointer rounded-[10px] p-3 ${
              t.tone === 'warn'
                ? 'border-[#e5484d]/40 text-[#f2a3a6]'
                : t.tone === 'loot'
                  ? 'border-[#d4a853]/40 text-[#efe9de]'
                  : 'text-[#efe9de]'
            }`}
          >
            <div className="text-xs font-medium">{t.title}</div>
            <div className="mt-0.5 text-[11px] text-[#aaa398]">{t.body}</div>
          </div>
        ))}
      </div>

      {/* BOTTOM SKILL HOTBAR (hidden when mobile touch controls are active) */}
      {!mobileControls && (
        <div className="flex flex-col items-center gap-1.5">
        {hudCds.aimingSlot !== null && (
          <div className="sys-panel sys-aim-active pointer-events-none inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-xs font-medium text-[#d4a853]">
            <Crosshair className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Đang ngắm [{hudCds.aimingLabel ?? 'Chiêu'}] · Thả nút để tung · Chuột phải / ESC hủy</span>
          </div>
        )}

        <div className="sys-panel pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-[14px] px-3 py-2">
          {(['Q', 'E', 'R', 'T'] as const).map((keyLabel, idx) => {
            const slotIdx = idx as 0 | 1 | 2 | 3;
            const sk = SKILL_MAP[char.equippedSkills[idx]];
            const prog = sk ? char.skillMastery?.[sk.id] : null;
            const rank = prog?.rank ?? (sk ? toRankTier(sk.rarity) : 'F');
            const meta = RANK_META[rank];
            const mastPct =
              rank === 'SSS'
                ? 100
                : Math.min(100, Math.round(((prog?.mastery ?? 0) / Math.max(1, prog?.maxMastery ?? meta.masteryReq)) * 100));
            const cd = hudCds.skillCds[slotIdx];
            const isAiming = hudCds.aimingSlot === slotIdx;

            return (
              <button
                key={keyLabel}
                onMouseDown={() => onBeginAim(slotIdx)}
                onMouseUp={() => onReleaseAim(slotIdx)}
                {...sysTipHandlers(sk ? buildSkillTooltip(sk, char, derived) : null, `hud_sk_${idx}`)}
                onMouseLeave={(e) => {
                  if (isAiming) onCancelAim();
                  sysTipHandlers(sk ? buildSkillTooltip(sk, char, derived) : null, `hud_sk_${idx}`).onMouseLeave?.();
                  void e;
                }}
                className={`relative flex h-12 w-26 sm:w-28 flex-col items-center justify-center rounded-[8px] border bg-[#1c1a18] px-2 text-center hover:bg-[#262421] transition-colors cursor-pointer overflow-hidden select-none ${
                  isAiming ? 'sys-aim-active' : ''
                }`}
                style={{ borderColor: isAiming ? '#d4a853' : 'rgba(239,233,222,0.14)' }}
              >
                <span className="font-mono-num absolute left-1.5 top-0.5 text-[10px] font-medium text-[#d4a853]">{keyLabel}</span>
                <span className="text-xs font-medium text-[#efe9de] truncate w-full mt-2">
                  {sk?.name ?? 'Trống'}
                </span>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#12110f]">
                  <div className="h-full bg-[#d4a853]" style={{ width: `${mastPct}%` }} />
                </div>
                {cd > 0 && (
                  <div className="font-mono-num absolute inset-0 flex items-center justify-center bg-[#12110f]/85 text-xs font-medium text-[#efe9de]">
                    {cd.toFixed(1)}s
                  </div>
                )}
              </button>
            );
          })}

          <button
            onMouseDown={() => onBeginAim('system')}
            onMouseUp={() => onReleaseAim('system')}
            {...sysTipHandlers(
              {
                category: 'Tuyệt kỹ Hệ Thống [Z]',
                title: sysDef.activeSkillName,
                subtitle: sysDef.name,
                accentColor: sysDef.color,
                description: sysDef.activeSkillDesc,
                bullets: [
                  {
                    label: 'Tiêu hao MP',
                    value: `${getEffectiveSkillMpCost(sysDef.activeMpCost, derived.mpCostMult * SYSTEM_ACTIVE_MP_MULT)} MP`,
                    color: '#5b9bd5',
                  },
                  {
                    label: 'Hồi chiêu',
                    value: `${getEffectiveSystemActiveCooldown(sysDef.activeCooldown, derived.cooldownReduction)}s`,
                    color: '#d4a853',
                  },
                ],
                hint: 'Giữ phím [Z] để nhắm rồi thả để kích hoạt',
              },
              'hud_sys_skill'
            )}
            onMouseLeave={() => {
              if (hudCds.aimingSlot === 'system') onCancelAim();
              hideSystemTooltip('hud_sys_skill');
            }}
            className={`relative flex h-12 w-26 sm:w-28 flex-col items-center justify-center rounded-[8px] border bg-[#1c1a18] px-2 text-center hover:bg-[#262421] transition-colors cursor-pointer select-none ${
              hudCds.aimingSlot === 'system' ? 'sys-aim-active' : ''
            }`}
            style={{ borderColor: hudCds.aimingSlot === 'system' ? '#d4a853' : `${sysDef.color}55` }}
          >
            <span className="font-mono-num absolute left-1.5 top-0.5 text-[10px] font-medium text-[#d4a853]">Z</span>
            <span className="text-xs font-medium truncate w-full mt-2" style={{ color: sysDef.color }}>
              {sysDef.activeSkillName}
            </span>
            {hudCds.systemCd > 0 && (
              <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-[8px] bg-[#12110f]/85 text-xs font-medium text-[#efe9de]">
                {hudCds.systemCd.toFixed(1)}s
              </div>
            )}
          </button>

          <div className="h-8 w-px bg-[rgba(239,233,222,0.12)] mx-0.5" />

          {caps.appraisal.unlocked && (
            <button
              onClick={onAppraise}
              {...sysTipHandlers(
                {
                  category: 'Kỹ năng đặc biệt [Tab]',
                  title: 'Thẩm Định Chi Nhãn',
                  accentColor: '#38bdf8',
                  description:
                    'Quét và giải mã cấp bậc, HP, ATK/DEF, tỷ lệ bắt và phần thưởng của quái vật hoặc Boss gần trỏ chuột.',
                  bullets: [
                    { label: 'Nguồn mở khóa', value: caps.appraisal.sourceLabel ?? 'Đã học', color: '#4cc38a' },
                    { label: 'Tiêu hao', value: '5 MP · 3.5s CD', color: '#5b9bd5' },
                  ],
                  hint: 'Chỉ trỏ chuột vào quái rồi nhấn [Tab] hoặc bấm nút này.',
                },
                'hud_appraisal'
              )}
              className="relative flex h-12 w-20 flex-col items-center justify-center rounded-[8px] border border-[#38bdf8]/45 bg-[#1c1a18] px-1.5 hover:bg-[#262421] transition-colors cursor-pointer"
            >
              <span className="font-mono-num absolute left-1.5 top-0.5 text-[10px] font-medium text-[#38bdf8]">Tab</span>
              <Eye className="h-3.5 w-3.5 stroke-[1.5] text-[#38bdf8] mt-2" />
              <span className="text-[10px] font-medium text-[#efe9de]">Thẩm Định</span>
              {hudCds.appraisalCd > 0 && (
                <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-[8px] bg-[#12110f]/85 text-xs font-medium text-[#38bdf8]">
                  {hudCds.appraisalCd.toFixed(1)}s
                </div>
              )}
            </button>
          )}

          {caps.pets.unlocked && (
            <button
              onClick={onCapture}
              {...sysTipHandlers(
                {
                  category: 'Ngự thú [C]',
                  title: 'Ném Ngự Thú Hoàn',
                  accentColor: '#4cc38a',
                  description:
                    'Ném về phía quái vật đang yếu máu để thu phục làm Linh Thú.',
                  bullets: [
                    { label: 'Ngự Thú Hoàn hiện có', value: `${orbCount} viên`, color: '#4cc38a' },
                    { label: 'Thưởng tỷ lệ bắt', value: `+${Math.round(derived.captureBonus * 100)}%`, color: '#d4a853' },
                  ],
                },
                'hud_capture'
              )}
              className="relative flex h-12 w-18 flex-col items-center justify-center rounded-[8px] border border-[#4cc38a]/40 bg-[#1c1a18] px-1.5 hover:bg-[#262421] transition-colors cursor-pointer"
            >
              <span className="font-mono-num absolute left-1.5 top-0.5 text-[10px] font-medium text-[#4cc38a]">C</span>
              <span className="font-mono-num text-[11px] font-medium text-[#efe9de] mt-3">Bắt ({orbCount})</span>
              {hudCds.captureCd > 0 && (
                <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-[8px] bg-[#12110f]/85 text-xs font-medium text-[#4cc38a]">
                  {hudCds.captureCd.toFixed(1)}s
                </div>
              )}
            </button>
          )}

          <button
            onClick={onDash}
            {...sysTipHandlers(
              {
                category: 'Thân pháp [Space]',
                title: 'Lướt nhanh (Dash)',
                accentColor: '#5b9bd5',
                description:
                  'Lướt theo hướng WASD (hỗ trợ 8 hướng) để né đòn và kéo giãn khoảng cách.',
                bullets: [{ label: 'Hồi chiêu', value: `${derived.dashCooldown}s`, color: '#5b9bd5' }],
              },
              'hud_dash'
            )}
            className="relative flex h-12 w-16 flex-col items-center justify-center rounded-[8px] border border-[rgba(239,233,222,0.12)] bg-[#1c1a18] px-1 hover:bg-[#262421] transition-colors cursor-pointer"
          >
            <span className="font-mono-num text-[10px] font-medium text-[#aaa398]">Space</span>
            <span className="text-[11px] font-medium text-[#efe9de]">Lướt</span>
            {hudCds.dashCd > 0 && (
              <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-[8px] bg-[#12110f]/85 text-xs font-medium text-[#efe9de]">
                {hudCds.dashCd.toFixed(1)}s
              </div>
            )}
          </button>

          <div className="h-8 w-px bg-[rgba(239,233,222,0.1)] mx-0.5" />

          {[
            {
              slot: 1 as const,
              key: '1',
              label: 'Máu',
              icon: <Heart className="h-3.5 w-3.5 stroke-[1.5] text-[#e5484d]" />,
              count: hpPotCount,
            },
            {
              slot: 2 as const,
              key: '2',
              label: 'Mana',
              icon: <Droplets className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" />,
              count: mpPotCount,
            },
            {
              slot: 3 as const,
              key: '3',
              label: 'Ăn/Uống',
              icon: <Utensils className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />,
              count: foodWaterCount,
            },
            {
              slot: 4 as const,
              key: '4',
              label: 'Giải độc',
              icon: <FlaskConical className="h-3.5 w-3.5 stroke-[1.5] text-[#4cc38a]" />,
              count: detoxCount,
            },
          ].map((btn) => (
            <button
              key={btn.slot}
              onClick={() => onQuickSurvival(btn.slot)}
              title={`Phím [${btn.key}] Dùng nhanh ${btn.label}`}
              className="relative flex h-12 w-14 flex-col items-center justify-center rounded-[8px] border border-[rgba(239,233,222,0.12)] bg-[#1c1a18] px-1 hover:bg-[#262421] transition-colors cursor-pointer"
            >
              <span className="font-mono-num absolute left-1 top-0.5 text-[10px] font-medium text-[#8a847a]">{btn.key}</span>
              <span className="mt-2">{btn.icon}</span>
              <span className="font-mono-num text-[10px] font-medium text-[#aaa398]">{btn.count}</span>
            </button>
          ))}
        </div>
        </div>
      )}
    </div>
  );
};
