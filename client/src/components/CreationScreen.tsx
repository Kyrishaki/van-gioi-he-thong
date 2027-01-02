import React, { useEffect, useMemo, useRef, useState } from 'react';
import { inkOf } from '../utils/tone';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Coins,
  Dices,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CharacterBio,
  CharacterGender,
  CharacterOriginId,
  CharacterStats,
  CoinFace,
  CoinStatRoll,
  RaceId,
  RankTier,
  StatKey,
  SystemDef,
  SystemGenre,
  TalentDef,
} from '../../../shared/types';
import { BACKGROUND_MAP, BACKGROUND_POOL, GENDER_DEFS, getAgeStage, rollRandomCharacterBio } from '../../../shared/bio';
import { CHARACTER_ORIGINS, ORIGIN_TIER_WEIGHTS, rollRandomOrigin } from '../../../shared/story';
import { RACE_ORDER, RACE_TIER_WEIGHTS, RACES, rollRandomRace } from '../../../shared/races';
import { rollAllStatsWithCoins, rollStatWithCoins, STAT_KEYS, STAT_META } from '../../../shared/stats';
import { getTalentRank, rollRandomTalents, TALENT_TIER_WEIGHTS, TALENTS } from '../../../shared/talents';
import { rollRandomSystem, SYSTEM_GENRE_META, SYSTEM_TIER_WEIGHTS, SYSTEMS } from '../../../shared/systems';
import { RANK_META, RANK_ORDER } from '../../../shared/ranks';
import type { RngCategoryId } from '../../../shared/rngStats';
import { getEffectiveSystemActiveCooldown } from '../../../shared/alchemy';
import { SKILL_MAP } from '../../../shared/skills';
import { RankBadge } from './RankBadge';
import { RngStatsModal } from './RngStatsModal';
import { api } from '../api/http';
import { sfx } from '../audio/sfx';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { hideSystemTooltip, sysTipHandlers } from './SystemTooltip';
import {
  buildBackgroundTooltip,
  buildOriginTooltip,
  buildRaceTooltip,
  buildSkillTooltip,
  buildStatTooltip,
  buildSystemTooltip,
  buildTalentTooltip,
} from '../utils/tooltipBuilders';

interface Props {
  onCancel: () => void;
}

const CLOAK_COLORS = ['#2d5a8c', '#9c3232', '#5b4482', '#2d6e53', '#a87424', '#2a6f7f', '#8a355b'];

const COIN_BADGE: Record<CoinFace, { label: string; cls: string; title: string }> = {
  yang: {
    label: '+2',
    cls: 'bg-gold-wash text-gold-ink border-gold/70',
    title: 'Xu Dương (+2 điểm)',
  },
  yin: {
    label: '+1',
    cls: 'bg-panel text-ink-2 border-line-2',
    title: 'Xu Âm (+1 điểm)',
  },
  supreme: {
    label: '+5',
    cls: 'bg-gold text-ink border-azure font-semibold',
    title: 'Xu Thiên Kim (+5 điểm)',
  },
  dark: {
    label: 'Ma',
    cls: 'bg-cinnabar-wash text-cinnabar-ink border-cinnabar/70',
    title: 'Xu Hắc Ám (+0 điểm nhưng +1% Hút Máu & +0.8% Bạo)',
  },
};

const STEP_META = [
  { num: 1 as const, label: 'Danh tính', sub: 'Đạo hiệu, tộc & xuất thân' },
  { num: 2 as const, label: 'Đồng xu', sub: 'Gieo 80 đồng xu căn cốt' },
  { num: 3 as const, label: 'Thiên phú', sub: 'Rút 3 thiên phú khởi đầu' },
  { num: 4 as const, label: 'Hệ thống', sub: 'Thức tỉnh hệ thống ký chủ' },
];

function normalizeVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

interface CatalogFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder: string;
  rankFilter: 'all' | RankTier;
  onRankChange: (val: 'all' | RankTier) => void;
  rankCounts: Record<RankTier, number>;
  totalCount: number;
  filteredCount: number;
  tierWeights?: Record<RankTier, number>;
}

const CatalogFilterBar: React.FC<CatalogFilterBarProps> = ({
  search,
  onSearchChange,
  searchPlaceholder,
  rankFilter,
  onRankChange,
  rankCounts,
  totalCount,
  filteredCount,
  tierWeights,
}) => (
  <div className="space-y-2.5">
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-2 text-ink-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="lg-input w-full rounded-md py-2 pl-9 pr-8 text-xs"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Xóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-ink-3 hover:text-ink cursor-pointer"
          >
            <X className="h-3.5 w-3.5 stroke-2" />
          </button>
        )}
      </div>
      <span className="font-mono-num text-xs text-ink-3">
        {filteredCount}/{totalCount} mục
      </span>
    </div>

    <div className="flex flex-wrap items-center gap-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => onRankChange('all')}
        className={`rounded-sm border px-2.5 py-1 transition-colors cursor-pointer ${
          rankFilter === 'all'
            ? 'border-azure bg-azure text-white'
            : 'border-line bg-panel text-ink-2 hover:border-line-2'
        }`}
      >
        Tất cả ({totalCount})
      </button>
      {RANK_ORDER.map((rk) => {
        const cnt = rankCounts[rk];
        const weight = tierWeights ? ` · Tỉ lệ ${tierWeights[rk]}%` : '';
        const active = rankFilter === rk;
        return (
          <button
            key={rk}
            type="button"
            title={`${cnt} mục hạng ${rk}${weight}`}
            onClick={() => onRankChange(rk)}
            className={`font-mono-num rounded-sm border px-2.5 py-1 transition-colors cursor-pointer ${
              active
                ? 'border-gold bg-gold text-ink font-semibold'
                : 'border-line bg-panel text-ink-2 hover:border-line-2'
            }`}
          >
            {rk} <span className={active ? 'text-ink' : 'text-ink-3'}>{cnt}</span>
          </button>
        );
      })}
    </div>
  </div>
);

export const CreationScreen: React.FC<Props> = ({ onCancel }) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);
  const [name, setName] = useState('');
  const [nameStatus, setNameStatus] = useState<{ checking: boolean; available: boolean; reason?: string }>({
    checking: false,
    available: false,
  });
  const [cloakColor, setCloakColor] = useState(CLOAK_COLORS[0]);
  const [originId, setOriginId] = useState<CharacterOriginId>(() => rollRandomOrigin().id);
  const [raceId, setRaceId] = useState<RaceId>(() => rollRandomRace());
  const [gender, setGender] = useState<CharacterGender>(() => (Math.random() < 0.5 ? 'male' : 'female'));
  const [bio, setBio] = useState<CharacterBio>(() => rollRandomCharacterBio(gender));
  const authUser = useGameStore((s) => s.authUser);
  const isAdmin = authUser?.role === 'admin';
  const [adminManualMode, setAdminManualMode] = useState<boolean>(isAdmin);
  const [manualStats, setManualStats] = useState<CharacterStats>({
    atk: 30,
    def: 30,
    int: 30,
    agi: 30,
    vit: 30,
    luk: 30,
    spi: 30,
    cha: 30,
  });

  const [rolls, setRolls] = useState<CoinStatRoll[]>(() => rollAllStatsWithCoins().rolls);
  const [prevRolls, setPrevRolls] = useState<CoinStatRoll[] | null>(null);
  const [rerollsLeft, setRerollsLeft] = useState(3);
  const [flippingStat, setFlippingStat] = useState<StatKey | 'all' | null>(null);

  const [talents, setTalents] = useState<TalentDef[]>(() => rollRandomTalents(3));
  const [talentRerolls, setTalentRerolls] = useState(2);

  const [system, setSystem] = useState<SystemDef>(() => rollRandomSystem());
  const [systemRolling, setSystemRolling] = useState(false);
  const [systemRerolls, setSystemRerolls] = useState(2);

  const [showBgLibrary, setShowBgLibrary] = useState(false);
  const [showRaceLibrary, setShowRaceLibrary] = useState(false);
  const [showOriginLibrary, setShowOriginLibrary] = useState(false);
  const [showTalentCatalog, setShowTalentCatalog] = useState(false);
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);

  const [bgRankFilter, setBgRankFilter] = useState<'all' | RankTier>('all');
  const [raceRankFilter, setRaceRankFilter] = useState<'all' | RankTier>('all');
  const [originRankFilter, setOriginRankFilter] = useState<'all' | RankTier>('all');
  const [talentRankFilter, setTalentRankFilter] = useState<'all' | RankTier>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | SystemGenre>('all');
  const [rankFilter, setRankFilter] = useState<'all' | RankTier>('all');

  const [bgSearch, setBgSearch] = useState('');
  const [raceSearch, setRaceSearch] = useState('');
  const [originSearch, setOriginSearch] = useState('');
  const [talentSearch, setTalentSearch] = useState('');
  const [systemSearch, setSystemSearch] = useState('');

  const [statsOpen, setStatsOpen] = useState(false);
  const [statsTab, setStatsTab] = useState<'all' | RngCategoryId | 'coins'>('all');

  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const setCharacter = useGameStore((s) => s.setCharacter);
  const showFull = useShowFullDetails();

  useEffect(() => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameStatus({ checking: false, available: false, reason: 'Nhập tối thiểu 2 ký tự' });
      return;
    }
    setNameStatus({ checking: true, available: false });
    const t = window.setTimeout(async () => {
      try {
        const res = await api.checkName(trimmed);
        setNameStatus({ checking: false, available: res.available, reason: res.reason });
      } catch {
        setNameStatus({ checking: false, available: false, reason: 'Lỗi kết nối kiểm tra tên' });
      }
    }, 280);
    return () => clearTimeout(t);
  }, [name]);

  useEffect(() => {
    hideSystemTooltip();
  }, [step]);

  const bgRankCounts = useMemo(() => {
    const counts = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<RankTier, number>;
    for (const b of BACKGROUND_POOL) counts[b.rank] = (counts[b.rank] ?? 0) + 1;
    return counts;
  }, []);

  const raceRankCounts = useMemo(() => {
    const counts = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<RankTier, number>;
    for (const rid of RACE_ORDER) counts[RACES[rid].rank] = (counts[RACES[rid].rank] ?? 0) + 1;
    return counts;
  }, []);

  const originRankCounts = useMemo(() => {
    const counts = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<RankTier, number>;
    for (const o of CHARACTER_ORIGINS) counts[o.rank] = (counts[o.rank] ?? 0) + 1;
    return counts;
  }, []);

  const talentRankCounts = useMemo(() => {
    const counts = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<RankTier, number>;
    for (const t of TALENTS) {
      const rk = getTalentRank(t);
      counts[rk] = (counts[rk] ?? 0) + 1;
    }
    return counts;
  }, []);

  const systemRankCounts = useMemo(() => {
    const counts = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SSS: 0 } as Record<RankTier, number>;
    for (const s of SYSTEMS) {
      if (genreFilter === 'all' || s.genre === genreFilter) {
        counts[s.rank] = (counts[s.rank] ?? 0) + 1;
      }
    }
    return counts;
  }, [genreFilter]);

  const filteredBackgrounds = useMemo(() => {
    const q = normalizeVi(bgSearch);
    return BACKGROUND_POOL.filter((b) => {
      if (bgRankFilter !== 'all' && b.rank !== bgRankFilter) return false;
      if (!q) return true;
      return normalizeVi(`${b.title} ${b.birthplace} ${b.traitNote} ${b.storyHook}`).includes(q);
    });
  }, [bgRankFilter, bgSearch]);

  const filteredRaces = useMemo(() => {
    const q = normalizeVi(raceSearch);
    return RACE_ORDER.filter((rid) => {
      const r = RACES[rid];
      if (raceRankFilter !== 'all' && r.rank !== raceRankFilter) return false;
      if (!q) return true;
      const skillName = SKILL_MAP[r.signatureSkillId]?.name ?? '';
      return normalizeVi(`${r.name} ${r.shortName} ${r.title} ${r.shortDesc} ${skillName}`).includes(q);
    });
  }, [raceRankFilter, raceSearch]);

  const filteredOrigins = useMemo(() => {
    const q = normalizeVi(originSearch);
    return CHARACTER_ORIGINS.filter((o) => {
      if (originRankFilter !== 'all' && o.rank !== originRankFilter) return false;
      if (!q) return true;
      return normalizeVi(`${o.name} ${o.shortTag} ${o.bonusSummary}`).includes(q);
    });
  }, [originRankFilter, originSearch]);

  const filteredTalents = useMemo(() => {
    const q = normalizeVi(talentSearch);
    return TALENTS.filter((t) => {
      if (talentRankFilter !== 'all' && getTalentRank(t) !== talentRankFilter) return false;
      if (!q) return true;
      return normalizeVi(`${t.name} ${t.category} ${t.description}`).includes(q);
    });
  }, [talentRankFilter, talentSearch]);

  const filteredSystems = useMemo(() => {
    const q = normalizeVi(systemSearch);
    return SYSTEMS.filter((s) => {
      if (genreFilter !== 'all' && s.genre !== genreFilter) return false;
      if (rankFilter !== 'all' && s.rank !== rankFilter) return false;
      if (!q) return true;
      return normalizeVi(`${s.name} ${s.shortName} ${s.tagline} ${s.passiveDesc} ${s.activeSkillName}`).includes(q);
    });
  }, [genreFilter, rankFilter, systemSearch]);

  const handleRerollAllCoins = () => {
    if (rerollsLeft <= 0) return;
    setPrevRolls(rolls);
    setRerollsLeft((n) => n - 1);
    setFlippingStat('all');
    sfx.playCoinFlip();
    const next = rollAllStatsWithCoins().rolls;
    if (next.some((r) => r.supremeCount > 0)) {
      window.setTimeout(() => sfx.playSupremeCoin(), 220);
    }
    setRolls(next);
    window.setTimeout(() => setFlippingStat(null), 650);
  };

  const handleRerollSingleCoin = (stat: StatKey) => {
    if (rerollsLeft <= 0) return;
    setPrevRolls(rolls);
    setRerollsLeft((n) => n - 1);
    setFlippingStat(stat);
    const rolled = rollStatWithCoins(stat);
    if (rolled.supremeCount > 0) sfx.playSupremeCoin();
    else sfx.playCoinFlip();
    setRolls((prev) => prev.map((r) => (r.stat === stat ? rolled : r)));
    window.setTimeout(() => setFlippingStat(null), 650);
  };

  const handleRerollTalents = () => {
    if (talentRerolls <= 0) return;
    setTalentRerolls((n) => n - 1);
    sfx.playCardReveal();
    setTalents(rollRandomTalents(3));
  };

  const handleSpinSystem = () => {
    if (systemRerolls <= 0 || systemRolling) return;
    setSystemRerolls((n) => n - 1);
    setSystemRolling(true);
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks++;
      setSystem(rollRandomSystem());
      sfx.playCoinFlip();
      if (ticks >= 12) {
        clearInterval(iv);
        setSystem(rollRandomSystem());
        setSystemRolling(false);
        sfx.playSystemDing();
      }
    }, 85);
  };

  const handleFinish = async () => {
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const created = await api.createCharacter({
        name: name.trim(),
        avatar: {
          cloakColor,
          trimColor: '#d4a853',
          auraColor: system.color,
        },
        coinRolls: rolls,
        manualBaseStats: isAdmin && adminManualMode ? manualStats : undefined,
        talents: talents.map((t) => t.id),
        systemId: system.id,
        originId,
        raceId,
        gender,
        age: bio.age,
        backgroundId: bio.backgroundId,
      });
      sfx.playLevelUp();
      setCharacter(created, 0);
    } catch (e) {
      setSubmitErr(e instanceof Error ? e.message : 'Tạo nhân vật thất bại');
      setSubmitting(false);
    }
  };

  const totalStatsSum =
    isAdmin && adminManualMode
      ? STAT_KEYS.reduce((s, k) => s + (manualStats[k] ?? 0), 0)
      : rolls.reduce((s, r) => s + r.total, 0);

  const curBgDef = BACKGROUND_MAP[bio.backgroundId] ?? BACKGROUND_POOL[0];
  const curRace = RACES[raceId];
  const curOrg = CHARACTER_ORIGINS.find((o) => o.id === originId) ?? CHARACTER_ORIGINS[0];
  const curGender = GENDER_DEFS[gender];

  return (
    <div ref={scrollContainerRef} className="lg-backdrop h-dvh w-full overflow-y-auto px-4 py-6 pb-16">
      <div className="mx-auto max-w-6xl space-y-5">
        {isAdmin && (
          <div className="sys-panel sys-panel-gold flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-gold-ink">
              <Shield className="h-4 w-4 stroke-2" />
              <span>Admin · Tối đa 20 nhân vật</span>
            </span>
            <button
              type="button"
              onClick={() => setAdminManualMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 font-medium transition-colors cursor-pointer ${
                adminManualMode
                  ? 'border-gold/70 bg-gold-wash text-ink'
                  : 'lg-btn-ghost text-ink-2'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-2" />
              <span>Chọn thủ công: {adminManualMode ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>
        )}

        {/* Ledger Top Header & 4-Step Progress Bar */}
        <div className="sys-panel rounded-lg p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="lg-btn-ghost inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <ArrowLeft className="h-4 w-4 stroke-2 text-ink-3" />
                <span>Quay lại</span>
              </button>
              <div>
                <div className="text-xs font-medium text-gold-ink">Sổ Khởi Tạo Ký Chủ</div>
                <h1 className="font-fantasy text-xl sm:text-2xl font-semibold text-ink ">
                  Biên Niên Ký Khai Sinh
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setStatsTab(step === 2 ? 'coins' : step === 3 ? 'talents' : step === 4 ? 'systems' : 'all');
                setStatsOpen(true);
              }}
              className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-ink-2 hover:text-ink cursor-pointer"
            >
              <BarChart3 className="h-4 w-4 stroke-2 text-gold-ink" />
              <span>Bảng tỉ lệ RNG</span>
            </button>
          </div>

          <div className="grimoire-divider h-px w-full bg-gold-wash" />

          {/* 4-Step Progress Bar */}
          <nav aria-label="Tiến trình khởi tạo" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STEP_META.map((item) => {
              const isCurrent = step === item.num;
              const isDone = step > item.num;
              const canJump = isDone;
              return (
                <button
                  key={item.num}
                  type="button"
                  disabled={!canJump && !isCurrent}
                  onClick={() => canJump && setStep(item.num)}
                  className={`flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    isCurrent
                      ? 'border-gold bg-gold-wash text-ink'
                      : isDone
                        ? 'border-jade/40 bg-panel text-ink-2 hover:border-jade/70 cursor-pointer'
                        : 'border-line bg-panel text-ink-3 cursor-default'
                  }`}
                >
                  <span
                    className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                      isCurrent
                        ? 'border-gold bg-gold text-ink'
                        : isDone
                          ? 'border-jade/70 bg-jade-wash text-jade-ink'
                          : 'border-line bg-panel text-ink-3'
                    }`}
                  >
                    {isDone ? <Check className="h-4 w-4 stroke-[1.75]" /> : item.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-2xs text-ink-3 truncate hidden sm:block">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Main 2-Column Ledger Layout */}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* LEFT: Active Step Panel */}
          <div className="min-w-0">
            {/* STEP 1: IDENTITY, BIO, RACE & ORIGIN */}
            {step === 1 && (
              <div className="sys-panel sys-unfold rounded-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-ink">
                      Chương I · Lập Đạo Hiệu & Lai Lịch
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-3">
                      Ghi danh tên gọi, bối cảnh xuất thân và huyết mạch bẩm sinh
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playCardReveal();
                      setBio(rollRandomCharacterBio(gender));
                      setRaceId(rollRandomRace());
                      setOriginId(rollRandomOrigin().id);
                    }}
                    className="lg-btn-ghost inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-ink cursor-pointer"
                  >
                    <Dices className="h-4 w-4 stroke-2 text-gold-ink" />
                    <span>Gieo lại cả 3</span>
                  </button>
                </div>

                {/* Name & Cloak Color */}
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-2">
                      Đạo hiệu (2–24 ký tự)
                    </label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={24}
                      placeholder="Nhập tên ký chủ..."
                      className="lg-input w-full rounded-md px-4 py-2.5 text-sm font-medium"
                    />
                    {(nameStatus.checking || name.trim().length > 0) && (
                      <div className="mt-1.5 text-xs">
                        {nameStatus.checking && (
                          <span className="text-azure-ink">Đang kiểm tra tên...</span>
                        )}
                        {!nameStatus.checking && nameStatus.available && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-jade-ink">
                            <CheckCircle2 className="h-3.5 w-3.5 stroke-2" />
                            <span>Đạo hiệu hợp lệ</span>
                          </span>
                        )}
                        {!nameStatus.checking && !nameStatus.available && name.trim().length > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-cinnabar-ink">
                            <XCircle className="h-3.5 w-3.5 stroke-2" />
                            <span>{nameStatus.reason}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-2">
                      Sắc áo choàng
                    </label>
                    <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-panel px-3 py-2">
                      {CLOAK_COLORS.map((col) => {
                        const picked = cloakColor === col;
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setCloakColor(col)}
                            aria-label={`Chọn màu áo ${col}`}
                            className={`h-6 w-6 rounded-full border transition-colors cursor-pointer ${
                              picked
                                ? 'border-azure ring-2 ring-gold'
                                : 'border-line-2 hover:border-azure'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Gender */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink-2">Giới tính</label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(['male', 'female'] as CharacterGender[]).map((gk) => {
                      const gd = GENDER_DEFS[gk];
                      const selected = gender === gk;
                      return (
                        <button
                          key={gk}
                          type="button"
                          onClick={() => {
                            setGender(gk);
                            setBio((prev) => ({ ...prev, gender: gk }));
                          }}
                          {...sysTipHandlers(
                            {
                              category: 'GIỚI TÍNH',
                              title: gd.label,
                              accentColor: gd.color,
                              description: gd.summary,
                              hint: 'Nam thiên về sức mạnh; Nữ thiên về thân pháp & mị lực.',
                            },
                            `gender_${gk}`
                          )}
                          className={`rounded-lg border px-4 py-3 text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? 'border-gold bg-gold-wash'
                              : 'border-line bg-panel hover:border-line-2'
                          }`}
                        >
                          <div className="flex items-center justify-between font-medium">
                            <span className="inline-flex items-center gap-2 text-sm" style={{ color: inkOf(gd.color) }}>
                              <User className="h-4 w-4 stroke-2" />
                              <span>{gd.label}</span>
                            </span>
                            <span className="font-mono-num text-2xs text-ink-2">
                              {gk === 'male' ? '+ATK · +VIT · -AGI' : '+AGI · +CHA · -ATK'}
                            </span>
                          </div>
                          {showFull && (
                            <p className="mt-1.5 text-xs leading-relaxed text-ink-3">{gd.summary}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background & Age (105 items) */}
                <div
                  {...sysTipHandlers(buildBackgroundTooltip(curBgDef), `bio_bg_${curBgDef.id}`)}
                  className={`rounded-lg border p-4 space-y-3 text-xs ${
                    curBgDef.rank === 'F'
                      ? 'border-cinnabar/40 bg-panel'
                      : curBgDef.isSupreme
                        ? 'border-gold/70 bg-well'
                        : 'border-line bg-panel'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ScrollText className="h-4 w-4 stroke-2 text-gold-ink" />
                      <span className="text-sm font-medium text-ink">Bối cảnh & Tuổi</span>
                      <RankBadge rank={curBgDef.rank} size="sm" />
                      <span className="font-mono-num text-xs text-ink-2">{bio.age} tuổi</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStatsTab('backgrounds');
                          setStatsOpen(true);
                        }}
                        title="Xem tỉ lệ Bối cảnh"
                        className="lg-btn-ghost inline-flex items-center rounded-md px-2.5 py-1.5 text-xs text-ink-2 cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-2" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setBio(rollRandomCharacterBio(gender));
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBgLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-2 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-2 text-ink-3" />
                        <span className="font-mono-num">
                          {showBgLibrary ? 'Ẩn thư viện' : `Thư viện (${BACKGROUND_POOL.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-md border border-line bg-panel px-3.5 py-2.5 space-y-1">
                    <div className="font-medium text-sm" style={{ color: inkOf(RANK_META[curBgDef.rank].color) }}>
                      {bio.backgroundTitle}
                    </div>
                    {showFull && (
                      <div className="text-xs text-ink-2 leading-relaxed">
                        {bio.ageStageLabel} · {bio.birthplace} · {bio.traitNote} ·{' '}
                        <span className="text-jade-ink">{getAgeStage(bio.age).desc}</span>
                      </div>
                    )}
                  </div>

                  {isAdmin && adminManualMode && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5 text-xs">
                      <span className="text-gold-ink font-medium">Tuổi (Admin):</span>
                      <input
                        type="number"
                        min={14}
                        max={80}
                        value={bio.age}
                        onChange={(e) => {
                          const a = Math.max(14, Math.min(80, Number(e.target.value) || 20));
                          setBio((prev) => ({ ...prev, age: a, ageStageLabel: getAgeStage(a).label }));
                        }}
                        className="lg-input font-mono-num w-20 rounded-md px-2.5 py-1 text-xs"
                      />
                      <span className="text-ink-3">Mở thư viện để chọn bối cảnh</span>
                    </div>
                  )}

                  {(showBgLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-line pt-3">
                      <CatalogFilterBar
                        search={bgSearch}
                        onSearchChange={setBgSearch}
                        searchPlaceholder="Tìm bối cảnh, nơi sinh, đặc điểm..."
                        rankFilter={bgRankFilter}
                        onRankChange={setBgRankFilter}
                        rankCounts={bgRankCounts}
                        totalCount={BACKGROUND_POOL.length}
                        filteredCount={filteredBackgrounds.length}
                      />
                      {filteredBackgrounds.length === 0 ? (
                        <div className="rounded-md border border-line bg-panel py-6 text-center text-xs text-ink-3">
                          Không tìm thấy bối cảnh phù hợp
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto overscroll-contain grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pr-1">
                          {filteredBackgrounds.map((b) => {
                            const picked = bio.backgroundId === b.id;
                            const canPick = isAdmin && adminManualMode;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  if (!canPick) return;
                                  setBio(rollRandomCharacterBio(gender, { age: bio.age, backgroundId: b.id }));
                                }}
                                {...sysTipHandlers(buildBackgroundTooltip(b), `bg_${b.id}`)}
                                className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                                  canPick ? 'cursor-pointer' : 'cursor-help'
                                } ${
                                  picked
                                    ? 'border-gold bg-gold-wash text-ink'
                                    : 'border-line bg-panel text-ink-2 hover:border-line-2'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 font-medium">
                                  <span className="truncate" style={{ color: inkOf(RANK_META[b.rank].color) }}>
                                    {b.title}
                                  </span>
                                  <RankBadge rank={b.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate text-2xs text-ink-3">{b.birthplace}</div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Race Selection (105 items) */}
                <div className="rounded-lg border border-line bg-panel p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink">Tộc hệ</span>
                      <RankBadge rank={curRace.rank} size="sm" />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStatsTab('races');
                          setStatsOpen(true);
                        }}
                        title="Xem tỉ lệ Tộc hệ"
                        className="lg-btn-ghost inline-flex items-center rounded-md px-2.5 py-1.5 text-xs text-ink-2 cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-2" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setRaceId(rollRandomRace());
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRaceLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-2 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-2 text-ink-3" />
                        <span className="font-mono-num">
                          {showRaceLibrary ? 'Ẩn thư viện' : `Thư viện (${RACE_ORDER.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div
                    {...sysTipHandlers(buildRaceTooltip(curRace), `selected_race_${curRace.id}`)}
                    className={`rounded-md border px-3.5 py-2.5 text-xs cursor-help ${
                      curRace.isSupreme
                        ? 'border-gold bg-gold-wash'
                        : curRace.rank === 'F'
                          ? 'border-cinnabar/40 bg-cinnabar-wash'
                          : 'border-line bg-panel'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sm" style={{ color: inkOf(curRace.color) }}>
                        {curRace.name}
                      </span>
                      <span className="font-mono-num text-xs text-ink-2">
                        Chiêu: {SKILL_MAP[curRace.signatureSkillId]?.name ?? curRace.signatureSkillId} · {curRace.homeZones.length} vùng
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-ink-3 leading-snug">{curRace.shortDesc}</div>
                  </div>

                  {(showRaceLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-line pt-3">
                      <CatalogFilterBar
                        search={raceSearch}
                        onSearchChange={setRaceSearch}
                        searchPlaceholder="Tìm tộc hệ, chiêu thức, đặc tính..."
                        rankFilter={raceRankFilter}
                        onRankChange={setRaceRankFilter}
                        rankCounts={raceRankCounts}
                        totalCount={RACE_ORDER.length}
                        filteredCount={filteredRaces.length}
                        tierWeights={RACE_TIER_WEIGHTS}
                      />

                      {filteredRaces.length === 0 ? (
                        <div className="rounded-md border border-line bg-panel py-6 text-center text-xs text-ink-3">
                          Không tìm thấy tộc hệ phù hợp
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto overscroll-contain grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pr-1">
                          {filteredRaces.map((rid) => {
                            const r = RACES[rid];
                            const selected = raceId === rid;
                            return (
                              <button
                                key={rid}
                                type="button"
                                onClick={() => setRaceId(rid)}
                                {...sysTipHandlers(buildRaceTooltip(r), `race_${rid}`)}
                                className={`rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-gold bg-gold-wash'
                                    : 'border-line bg-panel hover:border-line-2'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-2" style={{ color: inkOf(r.color) }}>
                                  <span className="truncate">{r.shortName}</span>
                                  <RankBadge rank={r.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate text-2xs text-ink-3">{r.title}</div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Origin Selection (105 items) */}
                <div className="rounded-lg border border-line bg-panel p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink">Xuất thân</span>
                      <RankBadge rank={curOrg.rank} size="sm" />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStatsTab('origins');
                          setStatsOpen(true);
                        }}
                        title="Xem tỉ lệ Xuất thân"
                        className="lg-btn-ghost inline-flex items-center rounded-md px-2.5 py-1.5 text-xs text-ink-2 cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-2" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setOriginId(rollRandomOrigin().id);
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOriginLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-2 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-2 text-ink-3" />
                        <span className="font-mono-num">
                          {showOriginLibrary ? 'Ẩn thư viện' : `Thư viện (${CHARACTER_ORIGINS.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div
                    {...sysTipHandlers(buildOriginTooltip(curOrg), `selected_org_${curOrg.id}`)}
                    className={`rounded-md border px-3.5 py-2.5 text-xs cursor-help ${
                      curOrg.isSupreme
                        ? 'border-gold bg-gold-wash'
                        : curOrg.rank === 'F'
                          ? 'border-cinnabar/40 bg-cinnabar-wash'
                          : 'border-line bg-panel'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sm" style={{ color: inkOf(curOrg.color) }}>
                        {curOrg.name}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-medium ${
                          curOrg.rank === 'F' ? 'text-cinnabar-ink' : 'text-jade-ink'
                        }`}
                      >
                        {curOrg.bonusSummary}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-ink-3 leading-snug">{curOrg.shortTag}</div>
                  </div>

                  {(showOriginLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-line pt-3">
                      <CatalogFilterBar
                        search={originSearch}
                        onSearchChange={setOriginSearch}
                        searchPlaceholder="Tìm xuất thân, thưởng chỉ số..."
                        rankFilter={originRankFilter}
                        onRankChange={setOriginRankFilter}
                        rankCounts={originRankCounts}
                        totalCount={CHARACTER_ORIGINS.length}
                        filteredCount={filteredOrigins.length}
                        tierWeights={ORIGIN_TIER_WEIGHTS}
                      />

                      {filteredOrigins.length === 0 ? (
                        <div className="rounded-md border border-line bg-panel py-6 text-center text-xs text-ink-3">
                          Không tìm thấy xuất thân phù hợp
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto overscroll-contain grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pr-1">
                          {filteredOrigins.map((org) => {
                            const selected = originId === org.id;
                            return (
                              <button
                                key={org.id}
                                type="button"
                                onClick={() => setOriginId(org.id)}
                                {...sysTipHandlers(buildOriginTooltip(org), `org_${org.id}`)}
                                className={`rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-gold bg-gold-wash'
                                    : 'border-line bg-panel hover:border-line-2'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-2" style={{ color: inkOf(org.color) }}>
                                  <span className="truncate">{org.name}</span>
                                  <RankBadge rank={org.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate font-mono-num text-2xs text-ink-3">
                                  {org.bonusSummary}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={!nameStatus.available}
                    onClick={() => {
                      sfx.playCoinFlip();
                      setStep(2);
                    }}
                    className="lg-btn-primary inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <span>Tiếp tục: Tung đồng xu</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: COIN FLIP STAT ROLLING */}
            {step === 2 && (
              <div className="sys-panel sys-unfold rounded-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-ink">
                      Chương II · Tung 80 Đồng Xu Căn Cốt
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-3">
                      +2 Dương · +1 Âm · +5 Thiên Kim · Ma Xu (+1% Hút máu & +0.8% Bạo)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-num rounded-md border border-gold/40 bg-gold-wash px-3 py-1.5 text-xs font-medium text-gold-ink">
                      Tổng điểm: {totalStatsSum}
                    </span>
                    {!(isAdmin && adminManualMode) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/40 bg-well px-3.5 py-2 text-xs text-ink-2">
                    <span>
                      <b className="text-ink">Còn {rerollsLeft} lượt tung lại</b> · Có thể quay lại Bước 1 mà không mất kết quả đã gieo.
                    </span>
                    <span className="text-cinnabar-ink">
                      Tác dụng phụ Ma Xu: +0 điểm nhưng +1% Hút máu và +0.8% Bạo kích mỗi xu.
                    </span>
                  </div>
                )}

                {isAdmin && adminManualMode ? (
                      <div className="flex flex-wrap gap-1.5">
                        {[20, 40, 80, 200].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              setManualStats({ atk: v, def: v, int: v, agi: v, vit: v, luk: v, spi: v, cha: v })
                            }
                            className="lg-btn-ghost font-mono-num rounded-md px-2.5 py-1.5 text-xs font-medium text-gold-ink cursor-pointer"
                          >
                            Mức {v}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRerollAllCoins}
                        disabled={rerollsLeft <= 0}
                        className="lg-btn-ghost inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium text-ink disabled:opacity-40 cursor-pointer"
                      >
                        <Coins className="h-4 w-4 stroke-2 text-gold-ink" />
                        <span className="font-mono-num">Tung lại tất cả ({rerollsLeft})</span>
                      </button>
                    )}
                  </div>
                </div>

                {!(isAdmin && adminManualMode) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/40 bg-well px-3.5 py-2 text-xs text-ink-2">
                    <span>
                      <b className="text-ink">Còn {rerollsLeft} lượt tung lại</b> · Có thể quay lại Bước 1 mà không mất kết quả đã gieo.
                    </span>
                    <span className="text-cinnabar-ink">
                      Tác dụng phụ Ma Xu: +0 điểm nhưng +1% Hút máu và +0.8% Bạo kích mỗi xu.
                    </span>
                  </div>
                )}

                {isAdmin && adminManualMode ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {STAT_KEYS.map((key) => {
                      const meta = STAT_META[key];
                      return (
                        <div
                          key={key}
                          className="rounded-lg border border-line bg-panel p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="text-sm font-medium" style={{ color: inkOf(meta.color) }}>
                              {meta.name}
                            </span>
                            <p className="text-xs text-ink-3">{meta.desc}</p>
                          </div>
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            value={manualStats[key]}
                            onChange={(e) =>
                              setManualStats((prev) => ({
                                ...prev,
                                [key]: Math.max(1, Math.min(9999, Number(e.target.value) || 1)),
                              }))
                            }
                            className="lg-input font-mono-num w-24 rounded-md px-3 py-2 text-right text-base font-medium"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {STAT_KEYS.map((key) => {
                      const roll = rolls.find((r) => r.stat === key)!;
                      const prevRoll = prevRolls?.find((r) => r.stat === key) ?? null;
                      const delta = prevRoll ? roll.total - prevRoll.total : 0;
                      const meta = STAT_META[key];
                      const isFlipping = flippingStat === 'all' || flippingStat === key;
                      return (
                        <div
                          key={key}
                          {...sysTipHandlers(buildStatTooltip(key, roll.total), `roll_stat_${key}`)}
                          className="rounded-lg border border-line bg-panel p-4 transition-colors hover:border-line-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium" style={{ color: inkOf(meta.color) }}>
                                  {meta.name}
                                </span>
                                {prevRoll && delta !== 0 && (
                                  <span
                                    className={`font-mono-num inline-flex items-center rounded-sm border px-1.5 py-0.5 text-2xs font-medium ${
                                      delta > 0
                                        ? 'border-jade/40 bg-jade-wash text-jade-ink'
                                        : 'border-cinnabar/40 bg-cinnabar-wash text-cinnabar-ink'
                                    }`}
                                  >
                                    {prevRoll.total} → {roll.total} ({delta > 0 ? `+${delta}` : delta})
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-ink-3">{meta.desc}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num text-2xl font-semibold text-ink">
                                {roll.total}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRerollSingleCoin(key)}
                                disabled={rerollsLeft <= 0}
                                className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-gold-ink disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3 stroke-2" />
                                <span>{rerollsLeft > 0 ? `Tung lại (${rerollsLeft})` : 'Hết lượt'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {roll.coins.map((face, i) => {
                              const badge = COIN_BADGE[face];
                              return (
                                <span
                                  key={i}
                                  title={badge.title}
                                  className={`font-mono-num inline-flex h-7 w-7 items-center justify-center rounded-full border text-2xs font-medium ${badge.cls} ${
                                    isFlipping ? 'coin-flip-anim' : ''
                                  }`}
                                >
                                  {badge.label}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-2" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playCardReveal();
                      setStep(3);
                    }}
                    className="lg-btn-primary inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <span>Tiếp tục: Rút 3 thiên phú</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: 3 RANDOM TALENTS (112 items) */}
            {step === 3 && (
              <div className="sys-panel sys-unfold rounded-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-ink">
                      Chương III · Rút 3 Thiên Phú ({TALENTS.length})
                    </h2>
                    {showFull && (
                      <p className="mt-0.5 text-xs text-ink-3 font-mono-num">
                        Phân hạng từ F ({TALENT_TIER_WEIGHTS.F}%) đến SSS ({TALENT_TIER_WEIGHTS.SSS}%)
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStatsTab('talents');
                        setStatsOpen(true);
                      }}
                      title="Xem tỉ lệ Thiên phú"
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-ink-2 cursor-pointer"
                    >
                      <BarChart3 className="h-4 w-4 stroke-2" />
                      <span>Tỉ lệ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTalentCatalog((v) => !v)}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-ink-2 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4 stroke-2" />
                      <span className="font-mono-num">
                        {showTalentCatalog ? `Ẩn kho (${TALENTS.length})` : `Kho thiên phú (${TALENTS.length})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRerollTalents}
                      disabled={talentRerolls <= 0}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium text-gold-ink disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="h-4 w-4 stroke-2" />
                      <span className="font-mono-num">Đổi ({talentRerolls})</span>
                    </button>
                  </div>
                </div>

                {(showTalentCatalog || (isAdmin && adminManualMode)) && (
                  <div className="rounded-lg border border-line bg-panel p-4 space-y-3">
                    {isAdmin && adminManualMode && (
                      <div className="flex items-center justify-between text-xs font-medium text-gold-ink">
                        <span className="font-mono-num">Chế độ Admin chọn ({talents.length}/5)</span>
                        <button
                          type="button"
                          onClick={() => setTalents([])}
                          className="lg-btn-ghost rounded-sm px-2.5 py-1 text-xs text-ink-2 cursor-pointer"
                        >
                          Bỏ chọn hết
                        </button>
                      </div>
                    )}

                    <CatalogFilterBar
                      search={talentSearch}
                      onSearchChange={setTalentSearch}
                      searchPlaceholder="Tìm thiên phú, hiệu ứng, nhóm..."
                      rankFilter={talentRankFilter}
                      onRankChange={setTalentRankFilter}
                      rankCounts={talentRankCounts}
                      totalCount={TALENTS.length}
                      filteredCount={filteredTalents.length}
                      tierWeights={TALENT_TIER_WEIGHTS}
                    />

                    {filteredTalents.length === 0 ? (
                      <div className="rounded-md border border-line bg-panel py-6 text-center text-xs text-ink-3">
                        Không tìm thấy thiên phú phù hợp
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto overscroll-contain grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pr-1">
                        {filteredTalents.map((t) => {
                          const trk = getTalentRank(t);
                          const active = talents.some((x) => x.id === t.id);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                if (!(isAdmin && adminManualMode)) return;
                                setTalents((prev) =>
                                  active
                                    ? prev.filter((x) => x.id !== t.id)
                                    : prev.length < 5
                                      ? [...prev, t]
                                      : prev
                                );
                              }}
                              {...sysTipHandlers(buildTalentTooltip(t), `adm_tal_${t.id}`)}
                              className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                                isAdmin && adminManualMode ? 'cursor-pointer' : 'cursor-help'
                              } ${
                                active
                                  ? 'border-gold bg-gold-wash text-ink'
                                  : 'border-line bg-panel text-ink-2 hover:border-line-2'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-medium">
                                <span className="truncate">{t.name}</span>
                                <RankBadge rank={trk} size="sm" />
                              </div>
                              <div className="mt-1 truncate text-2xs text-ink-3">{t.description}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-3">
                  {talents.map((t) => {
                    const trk = getTalentRank(t);
                    const rankMeta = RANK_META[trk];
                    return (
                      <div
                        key={t.id}
                        {...sysTipHandlers(buildTalentTooltip(t), `picked_tal_${t.id}`)}
                        className={`rounded-lg border p-4 cursor-help ${
                          t.isSupreme ? 'bg-raise' : 'bg-panel'
                        }`}
                        style={{ borderColor: trk === 'F' ? 'rgba(229,72,77,0.4)' : `${rankMeta.color}55` }}
                      >
                        <div className="flex items-center justify-between">
                          <RankBadge rank={trk} size="sm" />
                          <span
                            className={`text-xs font-medium ${
                              t.isSupreme ? 'text-gold-ink' : trk === 'F' ? 'text-cinnabar-ink' : 'text-ink-3'
                            }`}
                          >
                            {t.isSupreme ? 'Chí tôn SSS' : trk === 'F' ? 'Phế vật' : t.category}
                          </span>
                        </div>
                        <h3 className="mt-3 text-base font-medium text-ink">{t.name}</h3>
                        <p className={`mt-1.5 text-xs leading-relaxed text-ink-2 ${showFull ? '' : 'line-clamp-2'}`}>
                          {t.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-2" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playSystemDing();
                      setStep(4);
                    }}
                    className="lg-btn-primary inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <span>Tiếp tục: Thức tỉnh Hệ Thống</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: WEBNOVEL SYSTEMS ROULETTE (108 items) */}
            {step === 4 && (
              <div className="sys-panel sys-unfold rounded-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-ink">
                      Chương IV · Thức Tỉnh Hệ Thống ({SYSTEMS.length})
                    </h2>
                    {showFull && (
                      <p className="mt-0.5 text-xs text-ink-3 font-mono-num">
                        Hạng F ({SYSTEM_TIER_WEIGHTS.F}%) mang 3 debuff nặng · S + SSS chỉ{' '}
                        {SYSTEM_TIER_WEIGHTS.S + SYSTEM_TIER_WEIGHTS.SSS}%
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStatsTab('systems');
                        setStatsOpen(true);
                      }}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-ink-2 cursor-pointer"
                    >
                      <BarChart3 className="h-4 w-4 stroke-2" />
                      <span>Tỉ lệ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEncyclopedia((v) => !v)}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-ink-2 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4 stroke-2" />
                      <span className="font-mono-num">
                        {showEncyclopedia ? `Ẩn kho (${SYSTEMS.length})` : `Kho hệ thống (${SYSTEMS.length})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSpinSystem}
                      disabled={systemRerolls <= 0 || systemRolling}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium text-gold-ink disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="h-4 w-4 stroke-2" />
                      <span className="font-mono-num">Rút lại ({systemRerolls})</span>
                    </button>
                  </div>
                </div>

                {/* Selected System Focus Card */}
                <div
                  className="rounded-lg border p-5 bg-panel space-y-4"
                  style={{ borderColor: RANK_META[system.rank].border }}
                  {...sysTipHandlers(buildSystemTooltip(system), `active_sys_${system.id}`)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RankBadge rank={system.rank} size="md" />
                      <span
                        className="rounded-sm px-2 py-0.5 text-xs font-medium"
                        style={{
                          backgroundColor: `${SYSTEM_GENRE_META[system.genre].color}18`,
                          color: inkOf(SYSTEM_GENRE_META[system.genre].color),
                        }}
                      >
                        {SYSTEM_GENRE_META[system.genre].label}
                      </span>
                    </div>
                    <span
                      {...sysTipHandlers(
                        SKILL_MAP[system.signatureSkillId]
                          ? buildSkillTooltip(SKILL_MAP[system.signatureSkillId])
                          : null,
                        'active_sys_sig_skill'
                      )}
                      className="text-xs font-medium text-gold-ink cursor-help underline decoration-dotted"
                    >
                      Chiêu riêng: {SKILL_MAP[system.signatureSkillId]?.name ?? system.signatureSkillId}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-fantasy text-2xl font-semibold" style={{ color: inkOf(system.color) }}>
                      {system.name}
                    </h3>
                    <p className="mt-1 text-xs text-ink-2">{system.tagline}</p>
                  </div>

                  {/* Buff & Debuff Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {system.buffChips.map((b, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-sm border border-jade/40 bg-jade-wash px-2.5 py-1 text-xs font-medium text-jade-ink"
                      >
                        <Check className="h-3.5 w-3.5 stroke-2" />
                        <span>{b}</span>
                      </span>
                    ))}
                    {system.debuffs.length === 0 ? (
                      <span className="rounded-sm border border-line bg-raise px-2.5 py-1 text-xs font-medium text-ink-2">
                        0 debuff
                      </span>
                    ) : (
                      system.debuffs.map((d, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-sm border border-cinnabar/40 bg-cinnabar-wash px-2.5 py-1 text-xs font-medium text-cinnabar-ink"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 stroke-2" />
                          <span>{d.label}</span>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-md border border-line bg-panel p-3">
                      <div className="font-medium text-ink mb-1">Nội tại</div>
                      <p className="text-ink-2 leading-relaxed">{system.passiveDesc}</p>
                    </div>
                    <div className="rounded-md border border-line bg-panel p-3">
                      <div className="font-medium text-gold-ink mb-1 font-mono-num">
                        Chủ động [Q]: {system.activeSkillName} ({getEffectiveSystemActiveCooldown(system.activeCooldown)}s)
                      </div>
                      <p className="text-ink-2 leading-relaxed">{system.activeSkillDesc}</p>
                    </div>
                  </div>
                </div>

                {(showEncyclopedia || (isAdmin && adminManualMode)) && (
                  <div className="rounded-lg border border-line bg-panel p-4 space-y-3">
                    {isAdmin && adminManualMode && (
                      <div className="text-xs font-medium text-gold-ink">
                        Chế độ Admin: nhấn trực tiếp vào Hệ thống bên dưới để chọn
                      </div>
                    )}

                    {/* Genre Filter Strip */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGenreFilter('all')}
                        className={`rounded-sm border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          genreFilter === 'all'
                            ? 'border-azure bg-azure text-white'
                            : 'border-line bg-panel text-ink-2'
                        }`}
                      >
                        Mọi thể loại ({SYSTEMS.length})
                      </button>
                      {(Object.keys(SYSTEM_GENRE_META) as SystemGenre[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGenreFilter(g)}
                          className={`rounded-sm border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                            genreFilter === g
                              ? 'border-azure bg-azure text-white'
                              : 'border-line bg-panel text-ink-2'
                          }`}
                        >
                          {SYSTEM_GENRE_META[g].label}
                        </button>
                      ))}
                    </div>

                    <CatalogFilterBar
                      search={systemSearch}
                      onSearchChange={setSystemSearch}
                      searchPlaceholder="Tìm hệ thống, nội tại, chiêu thức..."
                      rankFilter={rankFilter}
                      onRankChange={setRankFilter}
                      rankCounts={systemRankCounts}
                      totalCount={SYSTEMS.length}
                      filteredCount={filteredSystems.length}
                      tierWeights={SYSTEM_TIER_WEIGHTS}
                    />

                    {filteredSystems.length === 0 ? (
                      <div className="rounded-md border border-line bg-panel py-6 text-center text-xs text-ink-3">
                        Không tìm thấy hệ thống phù hợp
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto overscroll-contain grid gap-2 sm:grid-cols-2 pr-1">
                        {filteredSystems.map((s) => {
                          const isPicked = system.id === s.id;
                          return (
                            <div
                              key={s.id}
                              onClick={() => {
                                if (isAdmin && adminManualMode) {
                                  setSystem(s);
                                  sfx.playSystemDing();
                                }
                              }}
                              {...sysTipHandlers(buildSystemTooltip(s), `enc_sys_${s.id}`)}
                              className={`rounded-md border px-3 py-2.5 text-xs transition-colors ${
                                isAdmin && adminManualMode ? 'cursor-pointer' : 'cursor-help'
                              } ${
                                isPicked
                                  ? 'border-gold bg-gold-wash'
                                  : 'border-line bg-panel hover:border-line-2'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium truncate" style={{ color: inkOf(s.color) }}>
                                  {s.name}
                                </span>
                                <RankBadge rank={s.rank} />
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {s.buffChips.slice(0, 2).map((b, i) => (
                                  <span
                                    key={i}
                                    className="rounded-sm bg-jade-wash px-1.5 py-0.5 text-2xs text-jade-ink"
                                  >
                                    +{b}
                                  </span>
                                ))}
                                {s.debuffs.slice(0, 1).map((d, i) => (
                                  <span
                                    key={i}
                                    className="rounded-sm bg-cinnabar-wash px-1.5 py-0.5 text-2xs text-cinnabar-ink"
                                  >
                                    {d.label}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {submitErr && (
                  <div className="rounded-md border border-cinnabar/40 bg-cinnabar-wash p-3 text-xs text-cinnabar-ink">
                    {submitErr}
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-2" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting || systemRolling}
                    onClick={handleFinish}
                    className="lg-btn-primary inline-flex items-center gap-2 rounded-md px-6 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 stroke-2" />
                    <span>{submitting ? 'Đang khai sinh...' : 'Bước vào Vạn Giới'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Live Host Profile Dossier Summary */}
          <aside className="sys-panel rounded-lg p-5 space-y-4 lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-gold/70 text-ink"
                  style={{ backgroundColor: cloakColor }}
                >
                  <User className="h-4 w-4 stroke-2" />
                </span>
                <div className="min-w-0">
                  <div className="text-2xs text-ink-3">Hồ sơ ký chủ</div>
                  <div className="font-fantasy text-base font-semibold text-ink truncate">
                    {name.trim() || 'Chưa lập đạo hiệu'}
                  </div>
                </div>
              </div>
              <span className="font-mono-num rounded-sm border border-line bg-panel px-2 py-1 text-2xs text-ink-2">
                {curGender.shortLabel} · {bio.age}t
              </span>
            </div>

            <div className="h-px w-full bg-well" />

            {/* Background, Race, Origin */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-3">Bối cảnh</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium text-ink">{bio.backgroundTitle}</span>
                  <RankBadge rank={curBgDef.rank} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-3">Tộc hệ</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium" style={{ color: inkOf(curRace.color) }}>
                    {curRace.shortName}
                  </span>
                  <RankBadge rank={curRace.rank} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-3">Xuất thân</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium" style={{ color: inkOf(curOrg.color) }}>
                    {curOrg.name}
                  </span>
                  <RankBadge rank={curOrg.rank} />
                </div>
              </div>
            </div>

            <div className="h-px w-full bg-well" />

            {/* Base Stats Snapshot */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-3">Căn cốt cơ bản</span>
                <span className="font-mono-num font-semibold text-gold-ink">Tổng {totalStatsSum}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {STAT_KEYS.map((key) => {
                  const val =
                    isAdmin && adminManualMode
                      ? manualStats[key]
                      : rolls.find((r) => r.stat === key)?.total ?? 0;
                  return (
                    <div
                      key={key}
                      className="rounded-sm border border-line bg-panel px-2 py-1.5 text-center"
                    >
                      <div className="text-2xs text-ink-3">{STAT_META[key].short}</div>
                      <div className="font-mono-num text-xs font-semibold text-ink">{val}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="h-px w-full bg-well" />

            {/* Talents Snapshot (only revealed from Step 3+) */}
            {step >= 3 && (
              <>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-3">Thiên phú ({talents.length})</span>
                    <span className="font-mono-num text-2xs text-gold-ink">Đã định</span>
                  </div>
                  <div className="space-y-1.5">
                    {talents.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-sm border border-line bg-panel px-2.5 py-1.5"
                      >
                        <span className="truncate text-ink">{t.name}</span>
                        <RankBadge rank={getTalentRank(t)} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="h-px w-full bg-well" />
              </>
            )}

            {/* System Snapshot (only revealed on Step 4) */}
            {step >= 4 ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-3">Hệ thống</span>
                  <RankBadge rank={system.rank} />
                </div>
                <div className="rounded-md border border-line bg-panel px-3 py-2">
                  <div className="font-medium truncate" style={{ color: inkOf(system.color) }}>
                    {system.name}
                  </div>
                  <div className="mt-0.5 text-2xs text-ink-3 truncate">
                    {SYSTEM_GENRE_META[system.genre].label} · {system.debuffs.length} debuff
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-line bg-well px-3 py-2 text-2xs text-ink-3">
                {step < 3 ? 'Thiên phú & Hệ thống sẽ thức tỉnh ở Bước 3 và 4.' : 'Hệ thống sẽ thức tỉnh ở Bước 4.'}
              </div>
            )}
          </aside>
        </div>
      </div>

      <RngStatsModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        initialTab={statsTab}
      />
    </div>
  );
};
