import { festival } from '../../../shared/worldVariety';
import React, { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BedDouble,
  Box,
  ChevronDown,
  ChevronUp,
  Coffee,
  Compass,
  Crosshair,
  Droplets,
  Eye,
  EyeOff,
  Fish,
  Flame,
  FlaskConical,
  Flower2,
  Gauge,
  Gift,
  GitBranch,
  GraduationCap,
  Hammer,
  Heart,
  Home,
  Keyboard,
  Leaf,
  Lock,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Pause,
  PawPrint,
  ScrollText,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Smartphone,
  Snowflake,
  Sparkles,
  Sprout,
  Store,
  Sun,
  Swords,
  Thermometer,
  Trees,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type { AppraisedTargetInfo } from '../engine/Renderer';
import { LIFE_ARTIFACT_IDS } from '../../../shared/items';
import { ECONOMY_CONFIG, formatSpiritStones } from '../../../shared/economyConfig';
import { getRealmName } from '../../../shared/stats';
import {
  getEffectiveSkillCooldown,
  getEffectiveSkillMpCost,
  getEffectiveSystemActiveCooldown,
  SYSTEM_ACTIVE_MP_MULT,
} from '../../../shared/alchemy';
import { getCharacterRank, RANK_META, toRankTier } from '../../../shared/ranks';
import { canAccessModal, getCharacterCapabilities } from '../../../shared/capabilities';
import { canAccessWorldService, PROXIMITY_GATED_MODALS } from '../../../shared/worldInteraction';
import type { ManualActionKind, ManualActionState, RankTier, SeasonId, WorldServiceId } from '../../../shared/types';
import { RACES } from '../../../shared/races';
import { TITLE_MAP } from '../../../shared/titles';
import { createInitialTutorialState, isTutorialFinished, TUTORIAL_QUESTS } from '../../../shared/progression';
import { computeCarryWeight, computeSurvivalMoodles } from '../../../shared/survival';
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
import { useGameStore, type ModalId } from '../store/useGameStore';
import { wsClient } from '../api/wsClient';
import { RankBadge } from './RankBadge';
import { hideSystemTooltip, sysTipHandlers } from './SystemTooltip';
import { buildRaceTooltip, buildSkillTooltip, buildTitleTooltip } from '../utils/tooltipBuilders';

interface Props {
  hudCds: {
    skillCds: [number, number, number, number];
    systemCd: number;
    dashCd: number;
    captureCd: number;
    appraisalCd: number;
    aimingSlot: 0 | 1 | 2 | 3 | 'system' | null;
    aimingLabel: string | null;
    nearbyPrompt?: string | null;
    manualAction?: ManualActionState | null;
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
  onManualAction?: (kind: ManualActionKind) => void;
  onCancelManualAction?: () => void;
}

const CooldownOverlay: React.FC<{
  cd: number;
  maxCd: number;
  color?: string;
}> = ({ cd, maxCd, color = '#d4a853' }) => {
  if (cd <= 0) return null;
  const r = 13;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, cd / Math.max(0.5, maxCd)));
  const dashOffset = circ * (1 - ratio);
  const label = cd >= 10 ? `${Math.ceil(cd)}s` : `${cd.toFixed(1)}s`;

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-[#12100e]/85">
      <svg viewBox="0 0 34 34" className="h-8 w-8 -rotate-90" aria-hidden="true">
        <circle
          cx="17"
          cy="17"
          r={r}
          fill="none"
          stroke="rgba(239,233,222,0.14)"
          strokeWidth="2.2"
        />
        <circle
          cx="17"
          cy="17"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="font-mono-num tabular-nums absolute text-[10px] font-semibold text-[#efe9de]">
        {label}
      </span>
    </div>
  );
};

function renderSeasonIcon(season: SeasonId) {
  switch (season) {
    case 'spring':
      return <Flower2 className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'summer':
      return <Sun className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'autumn':
      return <Leaf className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'winter':
      return <Snowflake className="h-3.5 w-3.5 stroke-[1.5]" />;
  }
}

function parseNearbyPrompt(raw: string): {
  label: string;
  cycleText: string | null;
} {
  let text = raw.trim();
  let cycleText: string | null = null;
  const cycleMatch = text.match(/\s*\[(\d+\/\d+)\s*·\s*~\s*đổi\]\s*$/i);
  if (cycleMatch) {
    cycleText = cycleMatch[1];
    text = text.slice(0, cycleMatch.index).trim();
  }
  text = text.replace(/^\[F\]\s*/i, '').replace(/\s*\[F\]$/i, '').trim();
  return { label: text || 'Tương tác', cycleText };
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
  onManualAction,
  onCancelManualAction,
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [eventsExpanded, setEventsExpanded] = useState(false);
  const [questMinimized, setQuestMinimized] = useState(true);
  const [exploreMode, setExploreMode] = useState(false);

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

  const hpPct = Math.max(0, Math.min(100, (char.hp / Math.max(1, derived.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (char.mp / Math.max(1, derived.maxMp)) * 100));
  const expPct = Math.max(0, Math.min(100, (char.exp / Math.max(1, char.expToNext)) * 100));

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
  const foodWaterCount = countTemplates(['cooked_meat', 'pill_tich_coc', 'food_ration', 'water_flask']);
  const detoxCount = countTemplates(['pot_detox', 'pill_bach_doc']);
  const bandageCount = countTemplates(['bandage_cloth']);
  const alcoholCount = countTemplates(['alcohol_antiseptic']);
  const firewoodCount = countTemplates(['firewood_bundle', 'mat_linh_moc']);
  const rawWaterCount = countTemplates(['raw_water_flask', 'mat_nuoc_suoi']);
  const rawMeatCount = countTemplates(['mat_yeu_thu_nhuc']);

  const surv = ensureCalendarSurvival(char.survival);
  const staminaPct = Math.max(0, Math.min(100, (char.stamina / Math.max(1, derived.maxStamina ?? 100)) * 100));
  const carryWeight = computeCarryWeight(char);
  const survivalMoodles = computeSurvivalMoodles(char, derived);
  const tutorialUnlocked = isTutorialFinished(char.tutorial);
  const hungerPct = Math.max(0, Math.min(100, surv.hunger));
  const thirstPct = Math.max(0, Math.min(100, surv.thirst));
  const bodyTemp = surv.bodyTemp;
  const tempCold = bodyTemp < 35.5;
  const tempHot = bodyTemp > 38.5;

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

  const activeZoneBoss =
    worldBoss && worldBoss.active && worldBoss.zone === char.currentZone ? worldBoss : null;
  const parsedPrompt = hudCds.nearbyPrompt ? parseNearbyPrompt(hudCds.nearbyPrompt) : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3">
      {/* TOP BAR */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[276px_minmax(0,1fr)_292px] items-start gap-2 sm:gap-2.5">
        {/* TOP-LEFT: Character Crest & Survival Card */}
        <div className="flex flex-col gap-1.5">
          {!exploreMode && (
            <div className="sys-panel grimoire-frame pointer-events-auto w-full max-w-[210px] sm:max-w-[276px] rounded-[12px] border border-[rgba(212,168,83,0.22)] p-2.5 sm:p-3">
              {/* Crest + Identity Header */}
              <div className="flex items-start gap-2.5">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[rgba(212,168,83,0.38)] bg-[#12100e] shadow-[inset_0_0_0_2px_rgba(239,233,222,0.04)]">
                  <span className="pointer-events-none absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-[#d4a853]" />
                  <RankBadge rank={charRank} size="md" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#c4bdb2]">
                    <span className="truncate">{getRealmName(char.level)}</span>
                    <span className="font-mono-num tabular-nums shrink-0 text-[#d4a853]">
                      LC {derived.powerScore.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1.5">
                    <span className="font-fantasy truncate text-base font-semibold leading-tight text-[#efe9de]">
                      {char.name}
                    </span>
                    <span className="font-mono-num tabular-nums shrink-0 rounded-[4px] border border-[rgba(239,233,222,0.14)] bg-[#25211c] px-1.5 py-0.5 text-[10px] font-medium text-[#efe9de]">
                      Lv.{char.level}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px]">
                    <div className="flex min-w-0 items-center gap-1">
                      {(() => {
                        const rDef = RACES[char.raceId ?? 'human'];
                        return (
                          <span
                            {...sysTipHandlers(buildRaceTooltip(rDef), 'hud_race')}
                            className="rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium cursor-help truncate max-w-[82px]"
                            style={{ borderColor: `${rDef.color}55`, color: rDef.color, backgroundColor: '#12100e' }}
                          >
                            {rDef.shortName}
                          </span>
                        );
                      })()}
                      {char.activeTitleId && TITLE_MAP[char.activeTitleId] && (
                        <span
                          {...sysTipHandlers(buildTitleTooltip(TITLE_MAP[char.activeTitleId], true, true), 'hud_title')}
                          className="rounded-[4px] border border-[#d4a853]/35 bg-[#d4a853]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#d4a853] cursor-help truncate max-w-[78px]"
                        >
                          {TITLE_MAP[char.activeTitleId].name}
                        </span>
                      )}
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
                      className="font-mono-num tabular-nums shrink-0 text-[11px] font-semibold text-[#d4a853] cursor-help"
                    >
                      {char.gold.toLocaleString()} LT
                    </span>
                  </div>
                </div>
              </div>

              {/* HP / MP / EXP Bars */}
              <div className="mt-2.5 space-y-1.5">
                <div className="relative h-3.5 w-full overflow-hidden rounded-[4px] border border-[rgba(239,233,222,0.1)] bg-[#12100e]">
                  <div className="h-full bg-[#e5484d] transition-[width] duration-150" style={{ width: `${hpPct}%` }} />
                  <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center text-[10px] font-medium text-[#efe9de]">
                    HP {Math.min(Math.round(char.hp), derived.maxHp)} / {derived.maxHp}
                  </span>
                </div>
                <div className="relative h-3 w-full overflow-hidden rounded-[4px] border border-[rgba(239,233,222,0.1)] bg-[#12100e]">
                  <div className="h-full bg-[#5b9bd5] transition-[width] duration-150" style={{ width: `${mpPct}%` }} />
                  <span className="font-mono-num tabular-nums absolute inset-0 flex items-center justify-center text-[10px] font-medium text-[#efe9de]">
                    MP {Math.min(Math.round(char.mp), derived.maxMp)} / {derived.maxMp}
                  </span>
                </div>
                <div
                  title={`EXP: ${char.exp.toLocaleString()} / ${char.expToNext.toLocaleString()} (${expPct.toFixed(1)}%)`}
                  className="flex items-center gap-1.5"
                >
                  <div className="relative h-1.5 flex-1 overflow-hidden rounded-[3px] bg-[#12100e]">
                    <div className="h-full bg-[#d4a853] transition-[width] duration-150" style={{ width: `${expPct}%` }} />
                  </div>
                  <span className="font-mono-num tabular-nums text-[11px] text-[#d6cfc3]">
                    {expPct.toFixed(0)}%
                  </span>
                </div>
                {/* Stamina + Carry Weight & Fatigue */}
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="shrink-0 font-medium text-[#4cc38a]">TL</span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-[3px] border border-[rgba(239,233,222,0.08)] bg-[#12100e]">
                    <div
                      className={`h-full transition-[width] duration-150 ${staminaPct <= 25 ? 'bg-[#e5484d]' : 'bg-[#4cc38a]'}`}
                      style={{ width: `${staminaPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num tabular-nums shrink-0 text-[#d6cfc3]">
                    {Math.round(char.stamina)}/{Math.round(derived.maxStamina ?? 100)}
                  </span>
                  <span
                    title="Trọng lượng mang vác / Giới hạn tải"
                    className={`font-mono-num tabular-nums shrink-0 rounded-[4px] px-1 py-0.5 text-[10px] ${
                      carryWeight.overloaded ? 'bg-[#e5484d]/25 text-[#fda4af]' : 'bg-[#25211c] text-[#d6cfc3]'
                    }`}
                  >
                    {carryWeight.weight}/{carryWeight.maxWeight}kg
                  </span>
                </div>
              </div>

              {/* Survival Moodles (Project Zomboid Hardcore Statuses) */}
              {survivalMoodles.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
                  {survivalMoodles.slice(0, 5).map((moodle) => {
                    const cls =
                      moodle.severity === 'critical'
                        ? 'border-[#e5484d]/65 bg-[#e5484d]/22 text-[#fecdd3]'
                        : moodle.severity === 'danger'
                          ? 'border-[#fb7185]/50 bg-[#fb7185]/15 text-[#fda4af]'
                          : moodle.severity === 'warn'
                            ? 'border-[#f59e0b]/45 bg-[#f59e0b]/15 text-[#fde68a]'
                            : 'border-[#5b9bd5]/45 bg-[#5b9bd5]/15 text-[#bae6fd]';
                    return (
                      <span
                        key={moodle.id}
                        {...sysTipHandlers(
                          {
                            category: 'Trạng thái sinh tồn',
                            title: moodle.label,
                            accentColor: moodle.severity === 'info' ? '#5b9bd5' : '#e5484d',
                            description: `${moodle.penaltyText}. ${moodle.cureHint}`,
                          },
                          `moodle_${moodle.id}`
                        )}
                        className={`inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-0.5 font-medium cursor-help ${cls}`}
                      >
                        <span>{moodle.label}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Survival Strip: Hunger / Thirst / Body Temperature / Life */}
              <div className="mt-2 grid grid-cols-4 gap-1 text-[10px] font-medium font-mono-num tabular-nums">
                <span
                  {...sysTipHandlers(
                    {
                      category: 'Sinh tồn',
                      title: 'Độ no',
                      accentColor: '#d4a853',
                      description:
                        'Khi độ no dưới 25%, giảm 20% công kích và ngừng hồi HP tự nhiên. Nhấn [3] hoặc [T] để ăn nhanh.',
                      bullets: [{ label: 'Hiện tại', value: `${Math.round(hungerPct)}%`, color: hungerPct < 25 ? '#e5484d' : '#4cc38a' }],
                    },
                    'hud_hunger'
                  )}
                  className={`inline-flex items-center justify-center gap-1 rounded-[4px] py-1 cursor-help ${
                    hungerPct < 30 ? 'bg-[#e5484d]/20 text-[#f2a3a6]' : 'bg-[#25211c] text-[#c4bdb2]'
                  }`}
                >
                  <Utensils className="h-3 w-3 stroke-[1.5] shrink-0" />
                  <span>{Math.round(hungerPct)}%</span>
                </span>

                <span
                  {...sysTipHandlers(
                    {
                      category: 'Sinh tồn',
                      title: 'Độ khát',
                      accentColor: '#5b9bd5',
                      description:
                        'Khi độ khát dưới 25%, giảm 15% tốc chạy và 50% hồi Mana. Nhấn [3] để uống nhanh.',
                      bullets: [{ label: 'Hiện tại', value: `${Math.round(thirstPct)}%`, color: thirstPct < 25 ? '#e5484d' : '#5b9bd5' }],
                    },
                    'hud_thirst'
                  )}
                  className={`inline-flex items-center justify-center gap-1 rounded-[4px] py-1 cursor-help ${
                    thirstPct < 30 ? 'bg-[#e5484d]/20 text-[#f2a3a6]' : 'bg-[#25211c] text-[#c4bdb2]'
                  }`}
                >
                  <Droplets className="h-3 w-3 stroke-[1.5] shrink-0" />
                  <span>{Math.round(thirstPct)}%</span>
                </span>

                <span
                  {...sysTipHandlers(
                    {
                      category: 'Sinh tồn',
                      title: 'Thân nhiệt',
                      accentColor: tempCold ? '#7dd3fc' : tempHot ? '#fb923c' : '#4cc38a',
                      description:
                        'Mức ổn định là 36.0°C – 38.0°C. Vùng băng giá hoặc ban đêm mùa đông khiến thân nhiệt giảm; sa mạc hoặc mùa hạ làm tăng nhiệt.',
                      bullets: [
                        {
                          label: 'Trạng thái',
                          value: tempCold ? 'Hạ thân nhiệt' : tempHot ? 'Quá nhiệt' : 'Ổn định',
                          color: tempCold ? '#7dd3fc' : tempHot ? '#fb923c' : '#4cc38a',
                        },
                      ],
                    },
                    'hud_temp'
                  )}
                  className={`inline-flex items-center justify-center gap-0.5 rounded-[4px] py-1 cursor-help ${
                    tempCold
                      ? 'bg-[#5b9bd5]/20 text-[#7dd3fc]'
                      : tempHot
                        ? 'bg-[#e5484d]/20 text-[#fb923c]'
                        : 'bg-[#25211c] text-[#c4bdb2]'
                  }`}
                >
                  <Thermometer className="h-3 w-3 stroke-[1.5] shrink-0" />
                  <span>{bodyTemp.toFixed(1)}°</span>
                </span>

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
                  className={`inline-flex items-center justify-center gap-1 rounded-[4px] py-1 cursor-help ${
                    lifeArtifactCount > 0 ? 'bg-[#4cc38a]/15 text-[#4cc38a]' : 'bg-[#e5484d]/15 text-[#f2a3a6]'
                  }`}
                >
                  {lifeArtifactCount > 0 ? (
                    <>
                      <Shield className="h-3 w-3 stroke-[1.5] shrink-0" />
                      <span>x{lifeArtifactCount}</span>
                    </>
                  ) : (
                    <>
                      <Skull className="h-3 w-3 stroke-[1.5] shrink-0" />
                      <span>1 Mạng</span>
                    </>
                  )}
                </span>
              </div>

              {activeAilments.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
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
                  <div className="mt-2 space-y-1.5 border-t border-[rgba(239,233,222,0.08)] pt-2">
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleSleepMode()}
                        title={
                          cheatCfg.supportsOfflineSleep
                            ? `Hack Ngủ Lên Cấp (+${cheatCfg.sleepExpPerMin} EXP/phút kể cả khi tắt game đi ngủ)`
                            : 'Nằm nghỉ ngừng tụt đói/khát & hồi HP/MP'
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] border px-2 py-1 font-medium cursor-pointer transition-colors ${
                          isSleeping
                            ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fde68a]'
                            : 'border-[rgba(239,233,222,0.12)] bg-[#1b1815] text-[#efe9de] hover:bg-[#25211c]'
                        }`}
                      >
                        <BedDouble className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                        <span>{isSleeping ? 'Đang ngủ' : 'Nằm ngủ'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerSystemCheatAction()}
                        title={cheatCfg.activeCheatDesc}
                        className={`font-mono-num tabular-nums inline-flex items-center justify-center gap-1.5 rounded-[6px] border px-2 py-1 font-medium cursor-pointer transition-colors ${
                          cdSec > 0
                            ? 'border-[rgba(239,233,222,0.08)] bg-[#12100e] text-[#9c958a]'
                            : 'border-[#d4a853]/55 bg-[#d4a853]/12 text-[#fde68a] hover:bg-[#d4a853]/22'
                        }`}
                      >
                        <Zap className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                        <span>{cdSec > 0 ? `Cheat ${cdSec}s` : 'Kích Cheat'}</span>
                      </button>
                    </div>
                    {(hasCrit || hasCraft || hasExec || hasNoHunger || isNight) && (
                      <div className="flex flex-wrap gap-1 text-[10px] font-mono-num tabular-nums">
                        {isNight && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#1e1b2e] px-1.5 py-0.5 text-[#c4b5fd]">
                            <Moon className="h-3 w-3 stroke-[1.5]" />
                            <span>Đêm +45% ATK</span>
                          </span>
                        )}
                        {hasCrit && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#f59e0b]/20 px-1.5 py-0.5 text-[#fcd34d]">
                            <Sparkles className="h-3 w-3 stroke-[1.5]" />
                            <span>Bách bội x{st.cheatHundredCritCharges}</span>
                          </span>
                        )}
                        {hasCraft && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#38bdf8]/20 px-1.5 py-0.5 text-[#7dd3fc]">
                            <Hammer className="h-3 w-3 stroke-[1.5]" />
                            <span>Rèn 100% x{st.cheatGuaranteedCraftCharges}</span>
                          </span>
                        )}
                        {hasExec && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#e5484d]/20 px-1.5 py-0.5 text-[#fda4af]">
                            <Swords className="h-3 w-3 stroke-[1.5]" />
                            <span>Nhất đao x{st.cheatExecuteCharges}</span>
                          </span>
                        )}
                        {hasNoHunger && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#4cc38a]/20 px-1.5 py-0.5 text-[#4cc38a]">
                            <Shield className="h-3 w-3 stroke-[1.5]" />
                            <span>Miễn đói</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* TOP-CENTER: Action Dock + JRPG Boss HP Bar + World Events + Appraisal */}
        <div className="order-3 col-span-2 sm:order-none sm:col-span-1 flex min-w-0 flex-col items-center gap-1.5">
          {!exploreMode && (
            <div className="pointer-events-auto relative flex flex-wrap items-center justify-center gap-1.5">
              {/* Mentor quick access without competing [F] keycap */}
              {nearbyInteraction.services.mentor && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openMentorModal('skills');
                  }}
                  title="Trao đổi với Sư Phụ gần bạn"
                  className="sys-panel inline-flex items-center gap-1.5 rounded-[8px] !border-[#4cc38a]/55 !bg-[#16211c] px-2.5 py-1.5 text-xs font-medium text-[#a7f3d0] hover:brightness-110 cursor-pointer"
                >
                  <GraduationCap className="h-4 w-4 stroke-[1.5]" />
                  <span>Sư phụ</span>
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
                      type="button"
                      key={btn.id}
                      onClick={() => openModalClean(btn.id)}
                      title={`${btn.label} [${btn.keyHint}]`}
                      aria-label={`${btn.label} [${btn.keyHint}]`}
                      className={`sys-panel relative inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? '!border-[#d4a853]/65 !bg-[#25211c] text-[#efe9de]'
                          : isGated && prox.allowed
                            ? '!border-[#4cc38a]/50 !bg-[#16211c] text-[#a7f3d0] hover:brightness-110'
                            : 'text-[#c4bdb2] hover:text-[#efe9de] hover:bg-[#1b1815]'
                      }`}
                    >
                      <span className={active ? 'text-[#d4a853]' : isGated && prox.allowed ? 'text-[#4cc38a]' : 'text-[#9c958a]'}>
                        {btn.icon}
                      </span>
                      <span className="hidden xl:inline">{btn.label}</span>
                      <span className="sys-keycap">{btn.keyHint}</span>
                      {btn.badge !== undefined && (
                        <span className="font-mono-num tabular-nums absolute -right-1 -top-1 rounded-[4px] bg-[#4cc38a] px-1 text-[10px] font-semibold text-[#12100e]">
                          {btn.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  title="Danh sách tính năng & NPC"
                  aria-label="Mở danh sách tính năng"
                  aria-expanded={menuOpen}
                  className={`sys-panel inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    menuOpen ? '!border-[#d4a853]/60 !bg-[#25211c] text-[#efe9de]' : 'text-[#c4bdb2] hover:text-[#efe9de]'
                  }`}
                >
                  <Menu className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
                  <span className="hidden lg:inline">Menu</span>
                </button>

                {menuOpen && (
                  <div className="sys-panel sys-unfold absolute right-0 top-10 z-40 w-64 max-h-[75vh] overflow-y-auto rounded-[12px] p-2 text-xs space-y-0.5">
                    <div className="px-2 py-1 text-[11px] font-medium text-[#9c958a]">
                      Khu vực & NPC (lại gần để mở)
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
                            type="button"
                            key={id}
                            onClick={() => openModalClean(id)}
                            className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[#25211c] cursor-pointer ${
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
                      type="button"
                      onClick={() => openModalClean('leaderboard')}
                      className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#efe9de] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Trophy className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
                        <span>Bảng xếp hạng</span>
                      </span>
                      <span className="sys-keycap">L</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        openSkillTreeShortcut();
                      }}
                      className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#efe9de] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <GitBranch className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
                        <span>Cây kỹ năng</span>
                      </span>
                      <span className="sys-keycap">O</span>
                    </button>
                    {char.currentZone !== 'hub' && !activePvp && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          recallToHub();
                        }}
                        className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#efe9de] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Home className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
                          <span>Hồi thành nhanh</span>
                        </span>
                        <span className="sys-keycap">X</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-[rgba(239,233,222,0.08)]" />

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        toggleHotkeysModal();
                      }}
                      className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#d4a853] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Keyboard className="h-4 w-4 stroke-[1.5]" />
                        <span>Bảng phím tắt</span>
                      </span>
                      <span className="sys-keycap">F1</span>
                    </button>
                    {onToggleMobileControls && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onToggleMobileControls();
                        }}
                        className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#efe9de] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Smartphone className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                          <span>Cảm ứng Mobile: {mobileControls ? 'Bật' : 'Tắt'}</span>
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleMute()}
                      className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#c4bdb2] cursor-pointer"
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
                        type="button"
                        onClick={() => openModalClean('admin')}
                        className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 hover:bg-[#25211c] text-[#d4a853] font-medium cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Shield className="h-4 w-4 stroke-[1.5]" />
                          <span>Admin{adminGodMode ? ' · GOD' : ''}</span>
                        </span>
                        <span className="sys-keycap">F9</span>
                      </button>
                    )}
                    <button
                      type="button"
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

              {onToggleRenderMode && (
                <button
                  type="button"
                  onClick={onToggleRenderMode}
                  aria-label={`Chế độ hiển thị ${renderMode === '3d' ? '3D' : '2D'}`}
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
                      ? '!border-[#d4a853]/45 text-[#d4a853] hover:bg-[#25211c]'
                      : 'text-[#c4bdb2] hover:text-[#efe9de] hover:bg-[#1b1815]'
                  }`}
                >
                  <Box className="h-4 w-4 stroke-[1.5]" />
                  <span>{renderMode === '3d' ? '3D' : '2D'}</span>
                </button>
              )}

              {renderMode === '3d' && onToggleGraphicsQuality && (
                <button
                  type="button"
                  onClick={onToggleGraphicsQuality}
                  aria-label={`Chất lượng đồ họa ${graphicsQuality === 'high' ? 'Cao' : 'Mượt'}`}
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
                      : 'text-[#c4bdb2] hover:text-[#efe9de] hover:bg-[#1b1815]'
                  }`}
                >
                  {graphicsQuality === 'high' ? (
                    <Sparkles className="h-4 w-4 stroke-[1.5]" />
                  ) : (
                    <Gauge className="h-4 w-4 stroke-[1.5]" />
                  )}
                  <span>{graphicsQuality === 'high' ? 'Cao' : 'Mượt'}</span>
                </button>
              )}
            </div>
          )}

          {/* Japanese RPG World Boss HP Bar */}
          {activeZoneBoss && (
            <div className="sys-panel grimoire-frame pointer-events-auto w-full max-w-[460px] rounded-[12px] border border-[rgba(229,72,77,0.35)] px-4 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <RankBadge rank={activeZoneBoss.rank} size="sm" />
                  <span className="font-fantasy truncate text-base font-semibold text-[#efe9de]">
                    {activeZoneBoss.name}
                  </span>
                </div>
                <span className="font-mono-num tabular-nums shrink-0 text-[11px] font-medium text-[#f2a3a6]">
                  {activeZoneBoss.hp.toLocaleString()} / {activeZoneBoss.maxHp.toLocaleString()} (
                  {Math.max(0, Math.round((activeZoneBoss.hp / Math.max(1, activeZoneBoss.maxHp)) * 100))}%)
                </span>
              </div>
              <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-[4px] border border-[rgba(212,168,83,0.28)] bg-[#12100e]">
                <div
                  className="h-full bg-[#c9343b] transition-[width] duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (activeZoneBoss.hp / Math.max(1, activeZoneBoss.maxHp)) * 100))}%`,
                  }}
                />
                {/* Subtle JRPG quarter ticks */}
                <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-[rgba(239,233,222,0.16)]" />
                <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[rgba(239,233,222,0.22)]" />
                <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-[rgba(239,233,222,0.16)]" />
              </div>
            </div>
          )}

          {/* Active World Events Dropdown */}
          {!exploreMode &&
            (() => {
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
                    className="sys-panel inline-flex items-center gap-1.5 rounded-[8px] border-[#d4a853]/35 bg-[#1b1815] px-3 py-1 text-[11px] font-medium text-[#d4a853] hover:bg-[#25211c] cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span className="font-mono-num tabular-nums">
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
                      <ChevronUp className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
                    )}
                  </button>

                  {eventsExpanded && (
                    <div className="sys-panel sys-unfold flex flex-col gap-1.5 rounded-[12px] p-2.5 text-xs min-w-[280px] max-w-md">
                      {hasEvent && worldEvent && (
                        <button
                          type="button"
                          onClick={() => {
                            setEventsExpanded(false);
                            travelToZone(worldEvent.zone);
                          }}
                          className="flex items-center justify-between gap-2 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1b1815] px-3 py-2 text-left font-medium text-[#efe9de] hover:bg-[#25211c] cursor-pointer"
                        >
                          <span>
                            [{worldEvent.relicRank}] {worldEvent.relicName} ({ZONES[worldEvent.zone]?.name})
                          </span>
                          <span className="shrink-0 text-[#d4a853]">Tới ngay</span>
                        </button>
                      )}
                      {hasBoss && worldBoss && (
                        <button
                          type="button"
                          onClick={() => {
                            setEventsExpanded(false);
                            travelToZone(worldBoss.zone);
                          }}
                          className="flex items-center justify-between gap-2 rounded-[8px] border border-[#e5484d]/30 bg-[#1b1815] px-3 py-2 text-left font-medium text-[#f2a3a6] hover:bg-[#25211c] cursor-pointer"
                        >
                          <span className="font-mono-num tabular-nums">
                            [{worldBoss.rank}] {worldBoss.name} ({Math.round((worldBoss.hp / Math.max(1, worldBoss.maxHp)) * 100)}% HP)
                          </span>
                          <span className="shrink-0 text-[#d4a853]">{ZONES[worldBoss.zone]?.name}</span>
                        </button>
                      )}
                      {hasCaravan && caravan && (
                        <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1b1815] px-3 py-2 font-mono-num tabular-nums text-[#d4a853]">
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
            <div className="sys-panel pointer-events-auto rounded-[8px] border-[#d4a853]/50 px-4 py-1.5 font-mono-num tabular-nums text-xs font-medium text-[#d4a853]">
              Đang mang dị bảo · Về thành an toàn trong {Math.max(0, Math.ceil((relicCarrierUntil - Date.now()) / 1000))}s (+300 LT)
            </div>
          )}

          {char.currentZone === 'dungeon' && activeDungeon?.cleared && (
            <div className="sys-panel sys-panel-gold pointer-events-auto flex items-center gap-2 rounded-[10px] px-3 py-1.5 text-xs">
              <span className="font-medium text-[#d4a853]">Đã mở rương kho báu</span>
              <button
                type="button"
                onClick={() => enterDungeon(activeDungeon.rank)}
                className="lg-btn-primary rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Vào lại
              </button>
              <button
                type="button"
                onClick={() => travelToZone('hub')}
                className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Về thành
              </button>
            </div>
          )}

          {activePvp && (
            <div className="sys-panel pointer-events-auto rounded-[10px] border-[#e5484d]/40 px-4 py-2 text-xs text-center">
              <div className="font-medium text-[#f2a3a6] font-mono-num tabular-nums">
                PvP với {activePvp.opponentName} (LC {activePvp.opponentPowerScore})
              </div>
              <div className="mt-1.5 h-2 w-56 overflow-hidden rounded-[4px] bg-[#12100e] mx-auto">
                <div
                  className="h-full bg-[#e5484d] transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (activePvp.opponentHp / Math.max(1, activePvp.opponentMaxHp)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Beautified JRPG Appraisal Codex Card */}
          {hudCds.appraisedTarget && (
            <div className="sys-panel sys-unfold grimoire-frame pointer-events-auto w-76 rounded-[12px] border border-[rgba(212,168,83,0.3)] px-3.5 py-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#7dd3fc]">
                    <Eye className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                    <span>Thẩm định chi nhãn</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <RankBadge rank={hudCds.appraisedTarget.rank} size="sm" />
                    <span className="font-fantasy truncate text-base font-semibold text-[#efe9de]">
                      {hudCds.appraisedTarget.name}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-num tabular-nums text-[11px] text-[#9c958a]">
                    {hudCds.appraisedTarget.isWorldBoss
                      ? 'World Boss toàn server'
                      : `${hudCds.appraisedTarget.isBoss ? 'Thủ lĩnh' : hudCds.appraisedTarget.isElite ? 'Tinh anh' : 'Quái thường'} · Lv.${hudCds.appraisedTarget.level} · ${hudCds.appraisedTarget.behavior.toUpperCase()}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearAppraised}
                  title="Đóng bảng thẩm định [Esc]"
                  aria-label="Đóng bảng thẩm định"
                  className="rounded-[6px] p-1 text-[#9c958a] hover:bg-[#25211c] hover:text-[#efe9de] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              </div>

              <div className="grimoire-divider my-2 h-px w-full bg-[rgba(212,168,83,0.18)]" />

              <div className="relative h-2.5 w-full overflow-hidden rounded-[4px] border border-[rgba(239,233,222,0.1)] bg-[#12100e]">
                <div
                  className="h-full transition-[width] duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hudCds.appraisedTarget.hp / Math.max(1, hudCds.appraisedTarget.maxHp)) * 100))}%`,
                    backgroundColor: hudCds.appraisedTarget.color,
                  }}
                />
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num tabular-nums text-[11px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[#9c958a]">HP</span>
                  <span className="text-[#f2a3a6]">
                    {hudCds.appraisedTarget.hp.toLocaleString()}/{hudCds.appraisedTarget.maxHp.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[#9c958a]">Công/Thủ</span>
                  <span className="text-[#d4a853]">
                    {hudCds.appraisedTarget.atk}/{hudCds.appraisedTarget.def}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[#9c958a]">Bắt gốc</span>
                  <span className="text-[#4cc38a]">
                    {Math.round(hudCds.appraisedTarget.captureBaseRate * 100)}%
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[#9c958a]">Thưởng</span>
                  <span className="text-[#7dd3fc]">
                    +{hudCds.appraisedTarget.expReward} · {hudCds.appraisedTarget.goldReward[0]}–{hudCds.appraisedTarget.goldReward[1]}
                  </span>
                </div>
              </div>

              {hudCds.appraisedTarget.statuses.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                  {hudCds.appraisedTarget.statuses.map((st) => (
                    <span key={st} className="rounded-[4px] bg-[#e5484d]/20 px-1.5 py-0.5 text-[#f2a3a6]">
                      {st}
                    </span>
                  ))}
                </div>
              )}
              {hudCds.appraisedTarget.topDamager && (
                <div className="mt-1.5 text-[10px] font-medium text-[#d4a853]">
                  Sát thương dẫn đầu: {hudCds.appraisedTarget.topDamager}
                </div>
              )}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Astronomical Clock + Season + Zone/Danger + Explore Toggle + Collapsible Quest + Toasts */}
        <div className="order-2 sm:order-none flex flex-col items-end gap-1.5">
          {exploreMode ? (
            <div className="sys-panel pointer-events-auto inline-flex items-center gap-2 whitespace-nowrap rounded-[10px] border border-[rgba(212,168,83,0.28)] px-3 py-1.5 text-xs">
              <span className="inline-flex shrink-0 items-center gap-1" style={{ color: seasonMeta.accent }}>
                {renderSeasonIcon(surv.season)}
              </span>
              <span className="font-mono-num tabular-nums shrink-0 whitespace-nowrap font-medium text-[#efe9de]">{clock.display24}</span>
              <span className="shrink-0 text-[#9c958a]">·</span>
              <span className="max-w-[160px] truncate font-medium" style={{ color: zoneDef.accentColor }}>
                {zoneDef.name}
              </span>
              <button
                type="button"
                onClick={() => setExploreMode(false)}
                aria-label="Hiện lại HUD"
                title="Hiện lại giao diện HUD"
                className="ml-1 inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-[#d4a853]/45 bg-[#25211c] px-2 py-0.5 text-[11px] font-medium text-[#d4a853] hover:bg-[#d4a853]/20 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Hiện HUD</span>
              </button>
            </div>
          ) : (
            <>
              {/* Stardew Astronomical Clock + Season + Zone/Danger + Explore Mode */}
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
                      { label: 'Mùa hiện tại', value: `Mùa ${seasonMeta.name}`, color: seasonMeta.accent },
                      { label: 'Thời tiết', value: char.farm.weather, color: '#7dd3fc' },
                      { label: 'Ban đêm (20:00–02:00)', value: '+45% ATK & +30% HP quái', color: '#f2a3a6' },
                      { label: 'Quá 02:00 ĐÊM', value: 'Ngất xỉu về Thành (nếu không bật Ngủ)', color: '#fbbf24' },
                    ],
                    hint: 'Bấm "Qua Đêm" trong Thành Trì (hoặc ngoài hoang dã sau 18:00) để sang 06:00 SA hôm sau & đẩy nhanh mùa vụ.',
                  },
                  'hud_stardew_clock'
                )}
                className={`sys-panel grimoire-frame pointer-events-auto w-full max-w-[292px] rounded-[12px] px-3 py-2.5 text-xs ${
                  dayPhase.isUrgent
                    ? '!border-[#e5484d]/65'
                    : dayPhase.isLate
                      ? '!border-[#f59e0b]/55'
                      : 'border-[rgba(212,168,83,0.22)]'
                }`}
              >
                {/* Calendar & Explore Mode Row */}
                <div className="flex items-center justify-between gap-1.5 text-[11px]">
                  <span className="font-mono-num tabular-nums font-semibold text-[#efe9de]">
                    {weekdayLabel} · Ngày {surv.dayOfSeason}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 font-medium"
                    style={{ color: seasonMeta.accent }}
                  >
                    {renderSeasonIcon(surv.season)}
                    <span>
                      {seasonMeta.name} · N{surv.year}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setExploreMode(true)}
                    aria-label="Thu gọn HUD chế độ Khám phá"
                    title="Khám phá: thu gọn HUD để ngắm trọn cảnh 3D"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.12)] bg-[#25211c] px-1.5 py-0.5 text-[10px] font-medium text-[#c4bdb2] hover:border-[#d4a853]/50 hover:text-[#efe9de] cursor-pointer"
                  >
                    <EyeOff className="h-3 w-3 stroke-[1.5]" />
                    <span>Khám phá</span>
                  </button>
                </div>

                {/* Astronomical Dial + Clock + Sleep Overnight */}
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
                        r="3.5"
                        fill={dayPhase.isUrgent ? '#e5484d' : isNight ? '#a5b4fc' : '#fde047'}
                        stroke="#12100e"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <div className="min-w-0 leading-tight">
                      <div
                        className={`font-mono-num tabular-nums flex items-center gap-1 text-sm font-bold tracking-tight ${
                          dayPhase.isUrgent
                            ? 'text-[#f2a3a6]'
                            : dayPhase.isLate
                              ? 'text-[#fbbf24]'
                              : 'text-[#efe9de]'
                        }`}
                      >
                        {dayPhase.isUrgent && <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5] text-[#e5484d]" />}
                        <span>{clock.display24}</span>
                      </div>
                      <div className="flex items-center gap-1 whitespace-nowrap text-[10px]" style={{ color: dayPhase.color }}>
                        {isNight ? <Moon className="h-3 w-3 shrink-0 stroke-[1.5]" /> : <Sun className="h-3 w-3 shrink-0 stroke-[1.5]" />}
                        <span>{dayPhase.label}</span>
                        {activeModal && <Pause className="h-2.5 w-2.5 shrink-0 stroke-[1.5] text-[#9c958a]" />}
                        <span className="truncate text-[#9c958a]">· {char.farm.weather}</span>
                      </div>
                    </div>
                  </div>

                  {onSleepOvernight && (
                    <button
                      type="button"
                      onClick={onSleepOvernight}
                      className="shrink-0 inline-flex items-center gap-1 rounded-[6px] border border-[#d4a853]/45 bg-[#25211c] px-2 py-1 text-[11px] font-medium text-[#fde68a] hover:bg-[#d4a853]/20 cursor-pointer transition-colors"
                    >
                      <Moon className="h-3 w-3 stroke-[1.5] text-[#d4a853]" />
                      <span>Qua đêm</span>
                    </button>
                  )}
                </div>

                {/* Daily Festival Notice */}
                <div className="mt-1.5 flex items-start gap-1 text-[11px] leading-snug text-[#f8ca76]">
                  <Compass className="mt-0.5 h-3 w-3 shrink-0 stroke-[1.5] text-[#d4a853]" />
                  <span className="line-clamp-2">
                    <strong className="font-semibold">{daily.name}</strong> · {daily.hint}
                  </span>
                </div>

                <div className="grimoire-divider my-2 h-px w-full bg-[rgba(212,168,83,0.18)]" />

                {/* Zone Name & Danger Level Strip (click to open Map [B]) */}
                <button
                  type="button"
                  onClick={() => openModalClean('rift')}
                  title="Mở Bản Đồ Thế Giới & Vùng Hiện Tại [B]"
                  className="flex w-full flex-col gap-1 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#12100e]/85 px-2.5 py-1.5 text-left hover:border-[#d4a853]/45 hover:bg-[#1b1815] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-medium" style={{ color: zoneDef.accentColor }}>
                      {zoneDef.name}
                    </span>
                    <span className="sys-keycap shrink-0">B</span>
                  </div>

                  {char.currentZone === 'rift' && (
                    <div className="font-mono-num tabular-nums text-[11px] text-[#c4bdb2]">
                      Tầng {char.riftFloor} · {riftModifiers.map((m) => m.name).join(', ')}
                    </div>
                  )}

                  {char.currentZone === 'dungeon' && activeDungeon && (
                    <div className="flex items-center gap-1.5 font-mono-num tabular-nums text-[11px]">
                      <RankBadge rank={activeDungeon.rank} />
                      <span className="truncate text-[#d4a853]">
                        {activeDungeon.name} ({activeDungeon.wave}/{activeDungeon.totalWaves})
                      </span>
                    </div>
                  )}

                  {hudCds.worldInfo && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {hudCds.worldInfo.inSafeZone ? (
                        <span className="inline-flex items-center gap-1 text-[#4cc38a]">
                          <Shield className="h-3 w-3 stroke-[1.5]" />
                          <span>{hudCds.worldInfo.settlementName ?? 'Khu an toàn'}</span>
                        </span>
                      ) : (
                        <>
                          <RankBadge rank={hudCds.worldInfo.dangerRank} size="sm" />
                          <span
                            className="font-mono-num tabular-nums font-medium"
                            style={{ color: hudCds.worldInfo.dangerColor }}
                          >
                            {hudCds.worldInfo.distanceMeters}m · {hudCds.worldInfo.dangerLabel} (Lv.{hudCds.worldInfo.suggestedLevel})
                          </span>
                          {hudCds.worldInfo.terrainLabel && (
                            <span className="text-[#9c958a] truncate">· {hudCds.worldInfo.terrainLabel}</span>
                          )}
                          {hudCds.worldInfo.onRoad && (
                            <span className="font-mono-num tabular-nums rounded-[4px] bg-[#4cc38a]/15 px-1.5 py-0.5 text-[10px] text-[#4cc38a]">
                              Đường mòn +12%
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </button>
              </div>

              {/* Mandatory Project Zomboid Beginner Tutorial Card */}
              {(() => {
                const tut = char.tutorial ?? createInitialTutorialState();
                const claimedCount = tut.claimedIds.length;
                if (tutorialUnlocked || (tut.dismissed && adminGodMode)) return null;
                const nextQuest =
                  TUTORIAL_QUESTS.find((q) => tut.completedIds.includes(q.id) && !tut.claimedIds.includes(q.id)) ??
                  TUTORIAL_QUESTS.find((q) => !tut.claimedIds.includes(q.id));
                if (!nextQuest) return null;
                const ready = tut.completedIds.includes(nextQuest.id);
                const collapsed = !ready && questMinimized && tutorialUnlocked;
                return (
                  <div className="sys-panel pointer-events-auto w-full max-w-[292px] rounded-[10px] border border-[#d4a853]/45 px-3 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-1 text-[#d4a853] font-semibold">
                      <button
                        type="button"
                        onClick={() => setQuestMinimized((v) => !v)}
                        aria-expanded={!collapsed}
                        className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer hover:text-[#f5f2eb]"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                        <span className="font-mono-num tabular-nums shrink-0">
                          Tân thủ ({claimedCount}/{TUTORIAL_QUESTS.length})
                        </span>
                        <span className="truncate text-[11px] font-medium text-[#d6cfc3]">
                          · Khóa khám phá
                        </span>
                        {collapsed ? (
                          <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                        ) : (
                          <ChevronUp className="ml-auto h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                        )}
                      </button>
                    </div>
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        collapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="mt-1.5 font-semibold text-[#f5f2eb]">
                          Bước {nextQuest.step}: {nextQuest.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#d6cfc3] leading-relaxed">{nextQuest.guideHint}</div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ready ? (
                            <button
                              type="button"
                              onClick={() => useGameStore.getState().claimTutorialReward(nextQuest.id)}
                              className="lg-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <Gift className="h-3.5 w-3.5 stroke-[1.5]" />
                              <span>Nhận thưởng & Bước tiếp</span>
                            </button>
                          ) : nextQuest.quickModal ? (
                            canAccessModal(char, nextQuest.quickModal, adminGodMode).allowed ? (
                              <button
                                type="button"
                                onClick={() => setActiveModal(nextQuest.quickModal!)}
                                className="lg-btn-ghost flex-1 rounded-[6px] py-1 text-[11px] font-medium cursor-pointer"
                              >
                                Mở bảng
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setActiveModal('market')}
                                className="lg-btn-ghost inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer"
                              >
                                <ShoppingBag className="h-3.5 w-3.5 stroke-[1.5]" />
                                <span>Tới Chợ</span>
                              </button>
                            )
                          ) : null}
                          <button
                            type="button"
                            onClick={() => useGameStore.getState().grantTutorialSupplies()}
                            title="Cấp đồ sinh tồn cơ bản nếu bạn lỡ dùng hết trong lúc làm hướng dẫn"
                            className="lg-btn-ghost rounded-[6px] px-2 py-1 text-[11px] font-medium text-[#4cc38a] cursor-pointer"
                          >
                            Tiếp tế
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveModal('guild')}
                            className="lg-btn-ghost rounded-[6px] px-2 py-1 text-[11px] font-medium text-[#d6cfc3] cursor-pointer"
                          >
                            8 bước
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {/* TOASTS & PVP INVITES (flow naturally below right column without overlapping) */}
          <div className="pointer-events-none flex w-full max-w-[272px] flex-col gap-2">
            {incomingInvite && (
              <div className="sys-panel sys-toast-in pointer-events-auto rounded-[12px] border-[#e5484d]/40 p-3">
                <div className="text-xs font-medium text-[#f2a3a6]">Lời mời khiêu chiến PvP</div>
                <div className="mt-1 text-xs text-[#efe9de] font-mono-num tabular-nums">
                  {incomingInvite.fromName} (LC {incomingInvite.powerScore})
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      wsClient.send({ type: 'pvp:accept', fromCharId: incomingInvite.fromCharId });
                      setIncomingInvite(null);
                    }}
                    className="flex-1 rounded-[8px] bg-[#e5484d] py-1.5 text-xs font-medium text-[#12100e] cursor-pointer"
                  >
                    Chấp nhận
                  </button>
                  <button
                    type="button"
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
                <p className="mt-1 text-xs text-[#c4bdb2]">{pvpResult.text}</p>
                <button
                  type="button"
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
                <div className="mt-0.5 text-[11px] text-[#c4bdb2]">{t.body}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* MANUAL ACTION TIMED PROGRESS BAR (PROJECT ZOMBOID STYLE) */}
      {hudCds.manualAction && (
        <div className="pointer-events-auto fixed bottom-[152px] left-1/2 z-30 w-[300px] -translate-x-1/2 rounded-[10px] border border-[#4cc38a]/65 bg-[#12100e]/95 px-3 py-2 shadow-xl">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#f5f2eb]">
            <span className="truncate">{hudCds.manualAction.label}</span>
            <button
              type="button"
              onClick={() => onCancelManualAction?.()}
              className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-[#fda4af] hover:bg-[#25211c] cursor-pointer"
            >
              Hủy [Esc]
            </button>
          </div>
          <div className="mt-1.5 relative h-2.5 w-full overflow-hidden rounded-[4px] bg-[#25211c]">
            <div
              className="h-full bg-[#4cc38a] transition-[width] duration-75"
              style={{ width: `${Math.round(hudCds.manualAction.progress01 * 100)}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between font-mono-num tabular-nums text-[11px] text-[#d6cfc3]">
            <span>{Math.round(hudCds.manualAction.progress01 * 100)}%</span>
            <span>Còn {hudCds.manualAction.remainingSec.toFixed(1)}s</span>
          </div>
        </div>
      )}

      {/* SINGLE CENTERED [F] INTERACTION PROMPT (covers overlay canvas prompt cleanly) */}
      {!mobileControls && parsedPrompt && (
        <div className="pointer-events-none fixed bottom-[112px] left-1/2 z-20 -translate-x-1/2">
          <div className="flex min-h-[38px] items-center gap-2 rounded-[10px] border border-[#d4a853]/65 bg-[#161513] px-3.5 py-1.5 text-xs font-medium text-[#efe9de] shadow-[0_10px_26px_-8px_rgba(0,0,0,0.85)] whitespace-nowrap">
            <span className="sys-keycap">F</span>
            <span>{parsedPrompt.label}</span>
            {parsedPrompt.cycleText && (
              <>
                <span className="h-3.5 w-px bg-[rgba(239,233,222,0.16)]" />
                <span className="font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                  {parsedPrompt.cycleText}
                </span>
                <span className="sys-keycap">~</span>
                <span className="text-[11px] text-[#9c958a]">Đổi</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM SKILL HOTBAR + MANUAL SURVIVAL BAR */}
      {!mobileControls && !exploreMode && (
        <div className="flex flex-col items-center gap-1.5">
          {hudCds.aimingSlot !== null && (
            <div className="sys-panel sys-aim-active pointer-events-none inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-xs font-medium text-[#d4a853]">
              <Crosshair className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Đang ngắm [{hudCds.aimingLabel ?? 'Chiêu'}] · Thả nút để tung · Chuột phải / ESC hủy</span>
            </div>
          )}

          {onManualAction && (
            <div className="sys-panel pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-[10px] border border-[rgba(239,233,222,0.14)] px-2.5 py-1.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => onManualAction('bandage')}
                title="Băng bó cầm máu bằng Vải Băng Sạch (2.8s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <ShieldAlert className="h-3.5 w-3.5 stroke-[1.5] text-[#f2a3a6]" />
                <span>Băng bó ({bandageCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('disinfect')}
                title="Sát trùng vết thương bằng Rượu Thuốc (2.4s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5 stroke-[1.5] text-[#60a5fa]" />
                <span>Sát trùng ({alcoholCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('light_campfire')}
                title="Nhóm lửa trại dã chiến bằng Bó Củi Khô (3.4s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5 stroke-[1.5] text-[#fb923c]" />
                <span>Nhóm lửa ({firewoodCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('boil_water')}
                title="Đun sôi Nước Suối cạnh lửa trại/quán trọ (2.6s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <Droplets className="h-3.5 w-3.5 stroke-[1.5] text-[#7dd3fc]" />
                <span>Đun nước ({rawWaterCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('cook_meat')}
                title="Nướng thịt thú cạnh lửa trại/quán trọ (3.0s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <Utensils className="h-3.5 w-3.5 stroke-[1.5] text-[#fbbf24]" />
                <span>Nấu thịt ({rawMeatCount})</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('collect_water')}
                title="Múc nước tại hồ, suối hoặc giếng thành (2.0s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <Coffee className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" />
                <span>Múc nước</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('forage_wood')}
                title="Nhặt củi khô làm chất đốt (2.6s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#f5f2eb] hover:border-[#d4a853]/50 cursor-pointer"
              >
                <Trees className="h-3.5 w-3.5 stroke-[1.5] text-[#4cc38a]" />
                <span>Kiếm củi</span>
              </button>
              <button
                type="button"
                onClick={() => onManualAction('rest_sit')}
                title="Ngồi nghỉ thủ công hồi Thể Lực & giảm mệt mỏi (3.2s)"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2 py-1 text-[#4cc38a] hover:border-[#4cc38a]/55 cursor-pointer"
              >
                <BedDouble className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Ngồi nghỉ</span>
              </button>
            </div>
          )}

          <div className="sys-panel grimoire-frame pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-[14px] border border-[rgba(212,168,83,0.22)] px-3 py-2">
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
              const maxCd = sk ? getEffectiveSkillCooldown(sk.cooldown, meta.skillCdMult, derived.cooldownReduction) : 4;
              const isAiming = hudCds.aimingSlot === slotIdx;

              return (
                <button
                  type="button"
                  key={keyLabel}
                  onMouseDown={() => onBeginAim(slotIdx)}
                  onMouseUp={() => onReleaseAim(slotIdx)}
                  {...sysTipHandlers(sk ? buildSkillTooltip(sk, char, derived) : null, `hud_sk_${idx}`)}
                  onMouseLeave={() => {
                    if (isAiming) onCancelAim();
                    hideSystemTooltip(`hud_sk_${idx}`);
                  }}
                  className={`relative flex h-13 w-24 sm:w-28 xl:w-32 flex-col items-center justify-center rounded-[8px] border bg-[#1b1815] px-2 text-center hover:bg-[#25211c] transition-colors cursor-pointer overflow-hidden select-none ${
                    isAiming ? 'sys-aim-active' : ''
                  }`}
                  style={{ borderColor: isAiming ? '#d4a853' : 'rgba(239,233,222,0.14)' }}
                >
                  <span className="sys-keycap absolute left-1.5 top-1 text-[10px]">{keyLabel}</span>
                  <span className="text-xs font-medium text-[#efe9de] truncate w-full mt-3.5">
                    {sk?.name ?? 'Trống'}
                  </span>
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#12100e]">
                    <div className="h-full bg-[#d4a853]" style={{ width: `${mastPct}%` }} />
                  </div>
                  <CooldownOverlay cd={cd} maxCd={maxCd} color="#d4a853" />
                </button>
              );
            })}

            <button
              type="button"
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
              className={`relative flex h-13 w-24 sm:w-28 xl:w-32 flex-col items-center justify-center rounded-[8px] border bg-[#1b1815] px-2 text-center hover:bg-[#25211c] transition-colors cursor-pointer overflow-hidden select-none ${
                hudCds.aimingSlot === 'system' ? 'sys-aim-active' : ''
              }`}
              style={{ borderColor: hudCds.aimingSlot === 'system' ? '#d4a853' : `${sysDef.color}55` }}
            >
              <span className="sys-keycap absolute left-1.5 top-1 text-[10px]">Z</span>
              <span className="text-xs font-medium truncate w-full mt-3.5" style={{ color: sysDef.color }}>
                {sysDef.activeSkillName}
              </span>
              <CooldownOverlay
                cd={hudCds.systemCd}
                maxCd={getEffectiveSystemActiveCooldown(sysDef.activeCooldown, derived.cooldownReduction)}
                color={sysDef.color}
              />
            </button>

            <div className="h-8 w-px bg-[rgba(239,233,222,0.12)] mx-0.5" />

            {caps.appraisal.unlocked && (
              <button
                type="button"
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
                className="relative flex h-13 w-20 flex-col items-center justify-center rounded-[8px] border border-[#38bdf8]/40 bg-[#1b1815] px-1.5 hover:bg-[#25211c] transition-colors cursor-pointer overflow-hidden"
              >
                <span className="sys-keycap absolute left-1 top-1 text-[9px]">Tab</span>
                <Eye className="h-4 w-4 stroke-[1.5] text-[#38bdf8] mt-3" />
                <span className="text-[10px] font-medium text-[#efe9de]">Thẩm định</span>
                <CooldownOverlay cd={hudCds.appraisalCd} maxCd={3.5} color="#38bdf8" />
              </button>
            )}

            {caps.pets.unlocked && (
              <button
                type="button"
                onClick={onCapture}
                {...sysTipHandlers(
                  {
                    category: 'Ngự thú [C]',
                    title: 'Ném Ngự Thú Hoàn',
                    accentColor: '#4cc38a',
                    description: 'Ném về phía quái vật đang yếu máu để thu phục làm Linh Thú.',
                    bullets: [
                      { label: 'Ngự Thú Hoàn hiện có', value: `${orbCount} viên`, color: '#4cc38a' },
                      { label: 'Thưởng tỷ lệ bắt', value: `+${Math.round(derived.captureBonus * 100)}%`, color: '#d4a853' },
                    ],
                  },
                  'hud_capture'
                )}
                className="relative flex h-13 w-18 flex-col items-center justify-center rounded-[8px] border border-[#4cc38a]/40 bg-[#1b1815] px-1.5 hover:bg-[#25211c] transition-colors cursor-pointer overflow-hidden"
              >
                <span className="sys-keycap absolute left-1 top-1 text-[9px]">C</span>
                <Crosshair className="h-4 w-4 stroke-[1.5] text-[#4cc38a] mt-3" />
                <span className="font-mono-num tabular-nums text-[10px] font-medium text-[#efe9de]">
                  Bắt ({orbCount})
                </span>
                <CooldownOverlay cd={hudCds.captureCd} maxCd={2.0} color="#4cc38a" />
              </button>
            )}

            <button
              type="button"
              onClick={onDash}
              {...sysTipHandlers(
                {
                  category: 'Thân pháp [Space]',
                  title: 'Lướt nhanh (Dash)',
                  accentColor: '#5b9bd5',
                  description: 'Lướt theo hướng WASD (hỗ trợ 8 hướng) để né đòn và kéo giãn khoảng cách.',
                  bullets: [{ label: 'Hồi chiêu', value: `${derived.dashCooldown}s`, color: '#5b9bd5' }],
                },
                'hud_dash'
              )}
              className="relative flex h-13 w-16 flex-col items-center justify-center rounded-[8px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-1 hover:bg-[#25211c] transition-colors cursor-pointer overflow-hidden"
            >
              <span className="sys-keycap text-[9px]">Space</span>
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#efe9de]">
                <Wind className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" />
                <span>Lướt</span>
              </span>
              <CooldownOverlay cd={hudCds.dashCd} maxCd={derived.dashCooldown} color="#5b9bd5" />
            </button>

            <div className="h-8 w-px bg-[rgba(239,233,222,0.1)] mx-0.5" />

            {[
              {
                slot: 1 as const,
                key: '1',
                label: 'Máu',
                icon: <Heart className="h-4 w-4 stroke-[1.5] text-[#e5484d]" />,
                count: hpPotCount,
              },
              {
                slot: 2 as const,
                key: '2',
                label: 'Mana',
                icon: <Droplets className="h-4 w-4 stroke-[1.5] text-[#5b9bd5]" />,
                count: mpPotCount,
              },
              {
                slot: 3 as const,
                key: '3',
                label: 'Ăn/Uống',
                icon: <Utensils className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />,
                count: foodWaterCount,
              },
              {
                slot: 4 as const,
                key: '4',
                label: 'Giải độc',
                icon: <FlaskConical className="h-4 w-4 stroke-[1.5] text-[#4cc38a]" />,
                count: detoxCount,
              },
            ].map((btn) => (
              <button
                type="button"
                key={btn.slot}
                onClick={() => onQuickSurvival(btn.slot)}
                title={`Phím [${btn.key}] Dùng nhanh ${btn.label}`}
                aria-label={`Phím ${btn.key}: ${btn.label} (${btn.count})`}
                className="relative flex h-13 w-14 flex-col items-center justify-center rounded-[8px] border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-1 hover:bg-[#25211c] transition-colors cursor-pointer"
              >
                <span className="sys-keycap absolute left-1 top-1 text-[9px]">{btn.key}</span>
                <span className="mt-3">{btn.icon}</span>
                <span className="font-mono-num tabular-nums text-[10px] font-medium text-[#c4bdb2]">{btn.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
