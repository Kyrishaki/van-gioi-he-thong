import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    cls: 'bg-[#2b2418] text-[#e5be73] border-[#d4a853]/55',
    title: 'Xu Dương (+2 điểm)',
  },
  yin: {
    label: '+1',
    cls: 'bg-[#1c1a18] text-[#c4bdb2] border-[rgba(239,233,222,0.18)]',
    title: 'Xu Âm (+1 điểm)',
  },
  supreme: {
    label: '+5',
    cls: 'bg-[#d4a853] text-[#12110f] border-[#efe9de]/80 font-semibold',
    title: 'Xu Thiên Kim (+5 điểm)',
  },
  dark: {
    label: 'Ma',
    cls: 'bg-[#26171b] text-[#eba0a6] border-[#e5484d]/50',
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
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[#9c958a]" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="lg-input w-full rounded-[8px] py-2 pl-9 pr-8 text-xs"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Xóa tìm kiếm"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[#9c958a] hover:text-[#efe9de] cursor-pointer"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
          </button>
        )}
      </div>
      <span className="font-mono-num text-xs text-[#9c958a]">
        {filteredCount}/{totalCount} mục
      </span>
    </div>

    <div className="flex flex-wrap items-center gap-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => onRankChange('all')}
        className={`rounded-[6px] border px-2.5 py-1 transition-colors cursor-pointer ${
          rankFilter === 'all'
            ? 'border-[#efe9de]/60 bg-[#efe9de] text-[#12110f]'
            : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#c4bdb2] hover:border-[rgba(239,233,222,0.2)]'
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
            className={`font-mono-num rounded-[6px] border px-2.5 py-1 transition-colors cursor-pointer ${
              active
                ? 'border-[#d4a853] bg-[#d4a853] text-[#12110f] font-semibold'
                : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#c4bdb2] hover:border-[rgba(239,233,222,0.2)]'
            }`}
          >
            {rk} <span className={active ? 'text-[#12110f]/75' : 'text-[#9c958a]'}>{cnt}</span>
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
    <div ref={scrollContainerRef} className="lg-backdrop h-dvh w-full overflow-y-auto px-3 py-3 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {isAdmin && (
          <div className="sys-panel sys-panel-gold flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[#d4a853]">
              <Shield className="h-4 w-4 stroke-[1.5]" />
              <span>Admin · Tối đa 20 nhân vật</span>
            </span>
            <button
              type="button"
              onClick={() => setAdminManualMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1 font-medium transition-colors cursor-pointer ${
                adminManualMode
                  ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#efe9de]'
                  : 'lg-btn-ghost text-[#c4bdb2]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Chọn thủ công: {adminManualMode ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>
        )}

        {/* Ledger Top Header & 4-Step Progress Bar */}
        <div className="sys-panel rounded-[16px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60"
              >
                <ArrowLeft className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
                <span>Quay lại</span>
              </button>
              <div>
                <div className="text-xs font-medium text-[#d4a853]">Sổ Khởi Tạo Ký Chủ</div>
                <h1 className="font-fantasy text-xl sm:text-2xl font-semibold text-[#efe9de] tracking-tight">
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
              className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#c4bdb2] hover:text-[#efe9de] cursor-pointer"
            >
              <BarChart3 className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Bảng tỉ lệ RNG</span>
            </button>
          </div>

          <div className="grimoire-divider h-px w-full bg-[rgba(212,168,83,0.22)]" />

          {/* 4-Step Progress Bar */}
          <nav aria-label="Tiến trình khởi tạo" className="grid grid-cols-4 gap-1.5 sm:gap-2">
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
                  className={`flex flex-col items-center gap-1.5 rounded-[10px] border px-1.5 py-2 text-center transition-colors sm:flex-row sm:gap-3 sm:px-3 sm:py-2.5 sm:text-left ${
                    isCurrent
                      ? 'border-[#d4a853]/70 bg-[#262421] text-[#efe9de]'
                      : isDone
                        ? 'border-[#4cc38a]/35 bg-[#1c1a18] text-[#c4bdb2] hover:border-[#4cc38a]/60 cursor-pointer'
                        : 'border-[rgba(239,233,222,0.08)] bg-[#161513] text-[#9c958a] cursor-default'
                  }`}
                >
                  <span
                    className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border text-xs font-semibold ${
                      isCurrent
                        ? 'border-[#d4a853] bg-[#d4a853] text-[#12110f]'
                        : isDone
                          ? 'border-[#4cc38a]/50 bg-[#4cc38a]/15 text-[#4cc38a]'
                          : 'border-[rgba(239,233,222,0.14)] bg-[#1c1a18] text-[#9c958a]'
                    }`}
                  >
                    {isDone ? <Check className="h-4 w-4 stroke-[1.75]" /> : item.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[11px] text-[#9c958a] truncate hidden sm:block">{item.sub}</div>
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
              <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-[#efe9de]">
                      Chương I · Lập Đạo Hiệu & Lai Lịch
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9c958a]">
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
                    className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-xs font-medium text-[#efe9de] cursor-pointer"
                  >
                    <Dices className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                    <span>Gieo lại cả 3</span>
                  </button>
                </div>

                {/* Name & Cloak Color */}
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#c4bdb2]">
                      Đạo hiệu (2–24 ký tự)
                    </label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={24}
                      placeholder="Nhập tên ký chủ..."
                      className="lg-input w-full rounded-[10px] px-4 py-2.5 text-sm font-medium"
                    />
                    {(nameStatus.checking || name.trim().length > 0) && (
                      <div className="mt-1.5 text-xs">
                        {nameStatus.checking && (
                          <span className="text-[#5b9bd5]">Đang kiểm tra tên...</span>
                        )}
                        {!nameStatus.checking && nameStatus.available && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#4cc38a]">
                            <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>Đạo hiệu hợp lệ</span>
                          </span>
                        )}
                        {!nameStatus.checking && !nameStatus.available && name.trim().length > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#e5484d]">
                            <XCircle className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>{nameStatus.reason}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#c4bdb2]">
                      Sắc áo choàng
                    </label>
                    <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#161513] px-3 py-2">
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
                                ? 'border-[#efe9de] ring-2 ring-[#d4a853]'
                                : 'border-[rgba(239,233,222,0.2)] hover:border-[#efe9de]/60'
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
                  <label className="mb-1.5 block text-xs font-medium text-[#c4bdb2]">Giới tính</label>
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
                          className={`rounded-[12px] border px-4 py-3 text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#d4a853] bg-[#262421]'
                              : 'border-[rgba(239,233,222,0.1)] bg-[#1c1a18] hover:border-[rgba(239,233,222,0.22)]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-medium">
                            <span className="inline-flex items-center gap-2 text-sm" style={{ color: gd.color }}>
                              <User className="h-4 w-4 stroke-[1.5]" />
                              <span>{gd.label}</span>
                            </span>
                            <span className="font-mono-num text-[11px] text-[#c4bdb2]">
                              {gk === 'male' ? '+ATK · +VIT · -AGI' : '+AGI · +CHA · -ATK'}
                            </span>
                          </div>
                          {showFull && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#9c958a]">{gd.summary}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background & Age (105 items) */}
                <div
                  {...sysTipHandlers(buildBackgroundTooltip(curBgDef), `bio_bg_${curBgDef.id}`)}
                  className={`rounded-[12px] border p-4 space-y-3 text-xs ${
                    curBgDef.rank === 'F'
                      ? 'border-[#e5484d]/35 bg-[#1c1a18]'
                      : curBgDef.isSupreme
                        ? 'border-[#d4a853]/60 bg-[#221f1a]'
                        : 'border-[rgba(239,233,222,0.1)] bg-[#1c1a18]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ScrollText className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                      <span className="text-sm font-medium text-[#efe9de]">Bối cảnh & Tuổi</span>
                      <RankBadge rank={curBgDef.rank} size="sm" />
                      <span className="font-mono-num text-xs text-[#c4bdb2]">{bio.age} tuổi</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStatsTab('backgrounds');
                          setStatsOpen(true);
                        }}
                        title="Xem tỉ lệ Bối cảnh"
                        className="lg-btn-ghost inline-flex items-center rounded-[8px] px-2.5 py-1.5 text-xs text-[#c4bdb2] cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setBio(rollRandomCharacterBio(gender));
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBgLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
                        <span className="font-mono-num">
                          {showBgLibrary ? 'Ẩn thư viện' : `Thư viện (${BACKGROUND_POOL.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] px-3.5 py-2.5 space-y-1">
                    <div className="font-medium text-sm" style={{ color: RANK_META[curBgDef.rank].color }}>
                      {bio.backgroundTitle}
                    </div>
                    {showFull && (
                      <div className="text-xs text-[#c4bdb2] leading-relaxed">
                        {bio.ageStageLabel} · {bio.birthplace} · {bio.traitNote} ·{' '}
                        <span className="text-[#4cc38a]">{getAgeStage(bio.age).desc}</span>
                      </div>
                    )}
                  </div>

                  {isAdmin && adminManualMode && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[rgba(239,233,222,0.08)] pt-2.5 text-xs">
                      <span className="text-[#d4a853] font-medium">Tuổi (Admin):</span>
                      <input
                        type="number"
                        min={14}
                        max={80}
                        value={bio.age}
                        onChange={(e) => {
                          const a = Math.max(14, Math.min(80, Number(e.target.value) || 20));
                          setBio((prev) => ({ ...prev, age: a, ageStageLabel: getAgeStage(a).label }));
                        }}
                        className="lg-input font-mono-num w-20 rounded-[8px] px-2.5 py-1 text-xs"
                      />
                      <span className="text-[#9c958a]">Mở thư viện để chọn bối cảnh</span>
                    </div>
                  )}

                  {(showBgLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-[rgba(239,233,222,0.08)] pt-3">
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
                        <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] py-6 text-center text-xs text-[#9c958a]">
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
                                className={`rounded-[8px] border px-3 py-2 text-left text-xs transition-colors ${
                                  canPick ? 'cursor-pointer' : 'cursor-help'
                                } ${
                                  picked
                                    ? 'border-[#d4a853] bg-[#262421] text-[#efe9de]'
                                    : 'border-[rgba(239,233,222,0.08)] bg-[#161513] text-[#c4bdb2] hover:border-[rgba(239,233,222,0.2)]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 font-medium">
                                  <span className="truncate" style={{ color: RANK_META[b.rank].color }}>
                                    {b.title}
                                  </span>
                                  <RankBadge rank={b.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate text-[11px] text-[#9c958a]">{b.birthplace}</div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Race Selection (105 items) */}
                <div className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#efe9de]">Tộc hệ</span>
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
                        className="lg-btn-ghost inline-flex items-center rounded-[8px] px-2.5 py-1.5 text-xs text-[#c4bdb2] cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setRaceId(rollRandomRace());
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRaceLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
                        <span className="font-mono-num">
                          {showRaceLibrary ? 'Ẩn thư viện' : `Thư viện (${RACE_ORDER.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div
                    {...sysTipHandlers(buildRaceTooltip(curRace), `selected_race_${curRace.id}`)}
                    className={`rounded-[8px] border px-3.5 py-2.5 text-xs cursor-help ${
                      curRace.isSupreme
                        ? 'border-[#d4a853]/60 bg-[#262421]'
                        : curRace.rank === 'F'
                          ? 'border-[#e5484d]/35 bg-[#e5484d]/5'
                          : 'border-[rgba(239,233,222,0.1)] bg-[#161513]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sm" style={{ color: curRace.color }}>
                        {curRace.name}
                      </span>
                      <span className="font-mono-num text-xs text-[#c4bdb2]">
                        Chiêu: {SKILL_MAP[curRace.signatureSkillId]?.name ?? curRace.signatureSkillId} · {curRace.homeZones.length} vùng
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#9c958a] leading-snug">{curRace.shortDesc}</div>
                  </div>

                  {(showRaceLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-[rgba(239,233,222,0.08)] pt-3">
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
                        <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] py-6 text-center text-xs text-[#9c958a]">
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
                                className={`rounded-[8px] border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#d4a853] bg-[#262421]'
                                    : 'border-[rgba(239,233,222,0.08)] bg-[#161513] hover:border-[rgba(239,233,222,0.2)]'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-2" style={{ color: r.color }}>
                                  <span className="truncate">{r.shortName}</span>
                                  <RankBadge rank={r.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate text-[11px] text-[#9c958a]">{r.title}</div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Origin Selection (105 items) */}
                <div className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#efe9de]">Xuất thân</span>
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
                        className="lg-btn-ghost inline-flex items-center rounded-[8px] px-2.5 py-1.5 text-xs text-[#c4bdb2] cursor-pointer"
                      >
                        <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playCardReveal();
                          setOriginId(rollRandomOrigin().id);
                        }}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                        <span>Đổi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOriginLibrary((v) => !v)}
                        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
                        <span className="font-mono-num">
                          {showOriginLibrary ? 'Ẩn thư viện' : `Thư viện (${CHARACTER_ORIGINS.length})`}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div
                    {...sysTipHandlers(buildOriginTooltip(curOrg), `selected_org_${curOrg.id}`)}
                    className={`rounded-[8px] border px-3.5 py-2.5 text-xs cursor-help ${
                      curOrg.isSupreme
                        ? 'border-[#d4a853]/60 bg-[#262421]'
                        : curOrg.rank === 'F'
                          ? 'border-[#e5484d]/35 bg-[#e5484d]/5'
                          : 'border-[rgba(239,233,222,0.1)] bg-[#161513]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-sm" style={{ color: curOrg.color }}>
                        {curOrg.name}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-medium ${
                          curOrg.rank === 'F' ? 'text-[#e5484d]' : 'text-[#4cc38a]'
                        }`}
                      >
                        {curOrg.bonusSummary}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#9c958a] leading-snug">{curOrg.shortTag}</div>
                  </div>

                  {(showOriginLibrary || (isAdmin && adminManualMode)) && (
                    <div className="space-y-3 border-t border-[rgba(239,233,222,0.08)] pt-3">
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
                        <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] py-6 text-center text-xs text-[#9c958a]">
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
                                className={`rounded-[8px] border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#d4a853] bg-[#262421]'
                                    : 'border-[rgba(239,233,222,0.08)] bg-[#161513] hover:border-[rgba(239,233,222,0.2)]'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-2" style={{ color: org.color }}>
                                  <span className="truncate">{org.name}</span>
                                  <RankBadge rank={org.rank} size="sm" />
                                </div>
                                <div className="mt-1 truncate font-mono-num text-[11px] text-[#9c958a]">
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

                <div className="sticky -bottom-3 z-10 sm:-bottom-6 -mx-5 -mb-5 flex items-center justify-between gap-3 rounded-b-[16px] border-t border-[rgba(239,233,222,0.1)] bg-[#1b1815] px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
                  <span className="min-w-0 text-xs text-[#b0a89b]">
                    {nameStatus.available ? 'Bối cảnh, tộc hệ và xuất thân đã được gieo sẵn.' : 'Nhập đạo hiệu để tiếp tục.'}
                  </span>
                  <button
                    type="button"
                    disabled={!nameStatus.available}
                    onClick={() => {
                      sfx.playCoinFlip();
                      setStep(2);
                    }}
                    className="lg-btn-primary inline-flex shrink-0 items-center gap-2 rounded-[10px] px-5 py-2.5 text-sm font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <span>Tiếp tục: Tung đồng xu</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: COIN FLIP STAT ROLLING */}
            {step === 2 && (
              <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-[#efe9de]">
                      Chương II · Tung 80 Đồng Xu Căn Cốt
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9c958a]">
                      +2 Dương · +1 Âm · +5 Thiên Kim · Ma Xu (+1% Hút máu & +0.8% Bạo)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-num rounded-[8px] border border-[#d4a853]/35 bg-[#d4a853]/10 px-3 py-1.5 text-xs font-medium text-[#d4a853]">
                      Tổng điểm: {totalStatsSum}
                    </span>
                    {isAdmin && adminManualMode ? (
                      <div className="flex flex-wrap gap-1.5">
                        {[20, 40, 80, 200].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              setManualStats({ atk: v, def: v, int: v, agi: v, vit: v, luk: v, spi: v, cha: v })
                            }
                            className="lg-btn-ghost font-mono-num rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#d4a853] cursor-pointer"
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
                        className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3.5 py-2 text-xs font-medium text-[#efe9de] disabled:opacity-40 cursor-pointer"
                      >
                        <Coins className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                        <span className="font-mono-num">Tung lại tất cả ({rerollsLeft})</span>
                      </button>
                    )}
                  </div>
                </div>

                {!(isAdmin && adminManualMode) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#d4a853]/30 bg-[#1a1712] px-3.5 py-2 text-xs text-[#d6cfc3]">
                    <span>
                      <b className="text-[#f5f2eb]">Còn {rerollsLeft} lượt tung lại</b> · Có thể quay lại Bước 1 mà không mất kết quả đã gieo.
                    </span>
                    <span className="text-[#eba0a6]">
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
                          className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="text-sm font-medium" style={{ color: meta.color }}>
                              {meta.name}
                            </span>
                            <p className="text-xs text-[#9c958a]">{meta.desc}</p>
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
                            className="lg-input font-mono-num w-24 rounded-[8px] px-3 py-2 text-right text-base font-medium"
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
                          className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-4 transition-colors hover:border-[rgba(239,233,222,0.2)]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium" style={{ color: meta.color }}>
                                  {meta.name}
                                </span>
                                {prevRoll && delta !== 0 && (
                                  <span
                                    className={`font-mono-num inline-flex items-center rounded-[5px] border px-1.5 py-0.5 text-[11px] font-medium ${
                                      delta > 0
                                        ? 'border-[#4cc38a]/40 bg-[#122019] text-[#7ed9ae]'
                                        : 'border-[#e5484d]/40 bg-[#241517] text-[#f2a3a6]'
                                    }`}
                                  >
                                    {prevRoll.total} → {roll.total} ({delta > 0 ? `+${delta}` : delta})
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[#b0a89b]">{meta.desc}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num text-2xl font-semibold text-[#efe9de]">
                                {roll.total}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRerollSingleCoin(key)}
                                disabled={rerollsLeft <= 0}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#b0a89b] hover:text-[#d4a853] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3 stroke-[1.5]" />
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
                                  className={`font-mono-num inline-flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-medium ${badge.cls} ${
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

                <div className="sticky -bottom-3 z-10 sm:-bottom-6 -mx-5 -mb-5 flex items-center justify-between gap-3 rounded-b-[16px] border-t border-[rgba(239,233,222,0.1)] bg-[#1b1815] px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="lg-btn-ghost inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 sm:px-4 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playCardReveal();
                      setStep(3);
                    }}
                    className="lg-btn-primary inline-flex shrink-0 items-center gap-2 rounded-[10px] px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <span>Tiếp tục: Rút 3 thiên phú</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: 3 RANDOM TALENTS (112 items) */}
            {step === 3 && (
              <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-[#efe9de]">
                      Chương III · Rút 3 Thiên Phú ({TALENTS.length})
                    </h2>
                    {showFull && (
                      <p className="mt-0.5 text-xs text-[#9c958a] font-mono-num">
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
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                    >
                      <BarChart3 className="h-4 w-4 stroke-[1.5]" />
                      <span>Tỉ lệ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTalentCatalog((v) => !v)}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4 stroke-[1.5]" />
                      <span className="font-mono-num">
                        {showTalentCatalog ? `Ẩn kho (${TALENTS.length})` : `Kho thiên phú (${TALENTS.length})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRerollTalents}
                      disabled={talentRerolls <= 0}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3.5 py-2 text-xs font-medium text-[#d4a853] disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="h-4 w-4 stroke-[1.5]" />
                      <span className="font-mono-num">Đổi ({talentRerolls})</span>
                    </button>
                  </div>
                </div>

                {(showTalentCatalog || (isAdmin && adminManualMode)) && (
                  <div className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#161513] p-4 space-y-3">
                    {isAdmin && adminManualMode && (
                      <div className="flex items-center justify-between text-xs font-medium text-[#d4a853]">
                        <span className="font-mono-num">Chế độ Admin chọn ({talents.length}/5)</span>
                        <button
                          type="button"
                          onClick={() => setTalents([])}
                          className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs text-[#c4bdb2] cursor-pointer"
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
                      <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1c1a18] py-6 text-center text-xs text-[#9c958a]">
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
                              className={`rounded-[8px] border px-3 py-2 text-left text-xs transition-colors ${
                                isAdmin && adminManualMode ? 'cursor-pointer' : 'cursor-help'
                              } ${
                                active
                                  ? 'border-[#d4a853] bg-[#262421] text-[#efe9de]'
                                  : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#c4bdb2] hover:border-[rgba(239,233,222,0.18)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-medium">
                                <span className="truncate">{t.name}</span>
                                <RankBadge rank={trk} size="sm" />
                              </div>
                              <div className="mt-1 truncate text-[11px] text-[#9c958a]">{t.description}</div>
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
                        className={`rounded-[12px] border p-4 cursor-help ${
                          t.isSupreme ? 'bg-[#262421]' : 'bg-[#1c1a18]'
                        }`}
                        style={{ borderColor: trk === 'F' ? 'rgba(229,72,77,0.4)' : `${rankMeta.color}55` }}
                      >
                        <div className="flex items-center justify-between">
                          <RankBadge rank={trk} size="sm" />
                          <span
                            className={`text-xs font-medium ${
                              t.isSupreme ? 'text-[#d4a853]' : trk === 'F' ? 'text-[#e5484d]' : 'text-[#9c958a]'
                            }`}
                          >
                            {t.isSupreme ? 'Chí tôn SSS' : trk === 'F' ? 'Phế vật' : t.category}
                          </span>
                        </div>
                        <h3 className="mt-3 text-base font-medium text-[#efe9de]">{t.name}</h3>
                        <p className={`mt-1.5 text-xs leading-relaxed text-[#c4bdb2] ${showFull ? '' : 'line-clamp-2'}`}>
                          {t.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="sticky -bottom-3 z-10 sm:-bottom-6 -mx-5 -mb-5 flex items-center justify-between gap-3 rounded-b-[16px] border-t border-[rgba(239,233,222,0.1)] bg-[#1b1815] px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="lg-btn-ghost inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 sm:px-4 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playSystemDing();
                      setStep(4);
                    }}
                    className="lg-btn-primary inline-flex shrink-0 items-center gap-2 rounded-[10px] px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <span>Tiếp tục: Thức tỉnh Hệ Thống</span>
                    <ArrowRight className="h-4 w-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: WEBNOVEL SYSTEMS ROULETTE (108 items) */}
            {step === 4 && (
              <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-fantasy text-xl font-semibold text-[#efe9de]">
                      Chương IV · Thức Tỉnh Hệ Thống ({SYSTEMS.length})
                    </h2>
                    {showFull && (
                      <p className="mt-0.5 text-xs text-[#9c958a] font-mono-num">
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
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                    >
                      <BarChart3 className="h-4 w-4 stroke-[1.5]" />
                      <span>Tỉ lệ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEncyclopedia((v) => !v)}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#c4bdb2] cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4 stroke-[1.5]" />
                      <span className="font-mono-num">
                        {showEncyclopedia ? `Ẩn kho (${SYSTEMS.length})` : `Kho hệ thống (${SYSTEMS.length})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSpinSystem}
                      disabled={systemRerolls <= 0 || systemRolling}
                      className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3.5 py-2 text-xs font-medium text-[#d4a853] disabled:opacity-40 cursor-pointer"
                    >
                      <Dices className="h-4 w-4 stroke-[1.5]" />
                      <span className="font-mono-num">Rút lại ({systemRerolls})</span>
                    </button>
                  </div>
                </div>

                {/* Selected System Focus Card */}
                <div
                  className="rounded-[12px] border p-5 bg-[#1c1a18] space-y-4"
                  style={{ borderColor: RANK_META[system.rank].border }}
                  {...sysTipHandlers(buildSystemTooltip(system), `active_sys_${system.id}`)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RankBadge rank={system.rank} size="md" />
                      <span
                        className="rounded-[4px] px-2 py-0.5 text-xs font-medium"
                        style={{
                          backgroundColor: `${SYSTEM_GENRE_META[system.genre].color}18`,
                          color: SYSTEM_GENRE_META[system.genre].color,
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
                      className="text-xs font-medium text-[#d4a853] cursor-help underline decoration-dotted"
                    >
                      Chiêu riêng: {SKILL_MAP[system.signatureSkillId]?.name ?? system.signatureSkillId}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-fantasy text-2xl font-semibold" style={{ color: system.color }}>
                      {system.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#c4bdb2]">{system.tagline}</p>
                  </div>

                  {/* Buff & Debuff Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {system.buffChips.map((b, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 px-2.5 py-1 text-xs font-medium text-[#4cc38a]"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[1.5]" />
                        <span>{b}</span>
                      </span>
                    ))}
                    {system.debuffs.length === 0 ? (
                      <span className="rounded-[6px] border border-[rgba(239,233,222,0.12)] bg-[#262421] px-2.5 py-1 text-xs font-medium text-[#c4bdb2]">
                        0 debuff
                      </span>
                    ) : (
                      system.debuffs.map((d, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-2.5 py-1 text-xs font-medium text-[#f2a3a6]"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5]" />
                          <span>{d.label}</span>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                      <div className="font-medium text-[#efe9de] mb-1">Nội tại</div>
                      <p className="text-[#c4bdb2] leading-relaxed">{system.passiveDesc}</p>
                    </div>
                    <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                      <div className="font-medium text-[#d4a853] mb-1 font-mono-num">
                        Chủ động [Q]: {system.activeSkillName} ({getEffectiveSystemActiveCooldown(system.activeCooldown)}s)
                      </div>
                      <p className="text-[#c4bdb2] leading-relaxed">{system.activeSkillDesc}</p>
                    </div>
                  </div>
                </div>

                {(showEncyclopedia || (isAdmin && adminManualMode)) && (
                  <div className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#161513] p-4 space-y-3">
                    {isAdmin && adminManualMode && (
                      <div className="text-xs font-medium text-[#d4a853]">
                        Chế độ Admin: nhấn trực tiếp vào Hệ thống bên dưới để chọn
                      </div>
                    )}

                    {/* Genre Filter Strip */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGenreFilter('all')}
                        className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          genreFilter === 'all'
                            ? 'border-[#efe9de]/60 bg-[#efe9de] text-[#12110f]'
                            : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#c4bdb2]'
                        }`}
                      >
                        Mọi thể loại ({SYSTEMS.length})
                      </button>
                      {(Object.keys(SYSTEM_GENRE_META) as SystemGenre[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGenreFilter(g)}
                          className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                            genreFilter === g
                              ? 'border-[#efe9de]/60 bg-[#efe9de] text-[#12110f]'
                              : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#c4bdb2]'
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
                      <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#1c1a18] py-6 text-center text-xs text-[#9c958a]">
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
                              className={`rounded-[8px] border px-3 py-2.5 text-xs transition-colors ${
                                isAdmin && adminManualMode ? 'cursor-pointer' : 'cursor-help'
                              } ${
                                isPicked
                                  ? 'border-[#d4a853] bg-[#262421]'
                                  : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] hover:border-[rgba(239,233,222,0.18)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium truncate" style={{ color: s.color }}>
                                  {s.name}
                                </span>
                                <RankBadge rank={s.rank} />
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {s.buffChips.slice(0, 2).map((b, i) => (
                                  <span
                                    key={i}
                                    className="rounded-[4px] bg-[#4cc38a]/10 px-1.5 py-0.5 text-[11px] text-[#4cc38a]"
                                  >
                                    +{b}
                                  </span>
                                ))}
                                {s.debuffs.slice(0, 1).map((d, i) => (
                                  <span
                                    key={i}
                                    className="rounded-[4px] bg-[#e5484d]/10 px-1.5 py-0.5 text-[11px] text-[#f2a3a6]"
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
                  <div className="rounded-[8px] border border-[#e5484d]/40 bg-[#e5484d]/10 p-3 text-xs text-[#f2a3a6]">
                    {submitErr}
                  </div>
                )}

                <div className="sticky -bottom-3 z-10 sm:-bottom-6 -mx-5 -mb-5 flex items-center justify-between gap-3 rounded-b-[16px] border-t border-[rgba(239,233,222,0.1)] bg-[#1b1815] px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="lg-btn-ghost inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-2 sm:px-4 text-xs font-medium cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting || systemRolling}
                    onClick={handleFinish}
                    className="lg-btn-primary inline-flex shrink-0 items-center gap-2 rounded-[10px] px-6 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 stroke-[1.5]" />
                    <span>{submitting ? 'Đang khai sinh...' : 'Bước vào Vạn Giới'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Live Host Profile Dossier Summary */}
          <aside className="sys-panel rounded-[16px] p-5 space-y-4 lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#d4a853]/50 text-[#efe9de]"
                  style={{ backgroundColor: cloakColor }}
                >
                  <User className="h-4 w-4 stroke-[1.5]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] text-[#9c958a]">Hồ sơ ký chủ</div>
                  <div className="font-fantasy text-base font-semibold text-[#efe9de] truncate">
                    {name.trim() || 'Chưa lập đạo hiệu'}
                  </div>
                </div>
              </div>
              <span className="font-mono-num rounded-[6px] border border-[rgba(239,233,222,0.12)] bg-[#1c1a18] px-2 py-1 text-[11px] text-[#c4bdb2]">
                {curGender.shortLabel} · {bio.age}t
              </span>
            </div>

            <div className="h-px w-full bg-[rgba(239,233,222,0.08)]" />

            {/* Background, Race, Origin */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9c958a]">Bối cảnh</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium text-[#efe9de]">{bio.backgroundTitle}</span>
                  <RankBadge rank={curBgDef.rank} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9c958a]">Tộc hệ</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium" style={{ color: curRace.color }}>
                    {curRace.shortName}
                  </span>
                  <RankBadge rank={curRace.rank} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9c958a]">Xuất thân</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium" style={{ color: curOrg.color }}>
                    {curOrg.name}
                  </span>
                  <RankBadge rank={curOrg.rank} />
                </div>
              </div>
            </div>

            <div className="h-px w-full bg-[rgba(239,233,222,0.08)]" />

            {/* Base Stats Snapshot */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9c958a]">Căn cốt cơ bản</span>
                <span className="font-mono-num font-semibold text-[#d4a853]">Tổng {totalStatsSum}</span>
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
                      className="rounded-[6px] border border-[rgba(239,233,222,0.08)] bg-[#161513] px-2 py-1.5 text-center"
                    >
                      <div className="text-[11px] text-[#9c958a]">{STAT_META[key].short}</div>
                      <div className="font-mono-num text-xs font-semibold text-[#efe9de]">{val}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="h-px w-full bg-[rgba(239,233,222,0.08)]" />

            {/* Talents Snapshot (only revealed from Step 3+) */}
            {step >= 3 && (
              <>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9c958a]">Thiên phú ({talents.length})</span>
                    <span className="font-mono-num text-[11px] text-[#d4a853]">Đã định</span>
                  </div>
                  <div className="space-y-1.5">
                    {talents.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-[6px] border border-[rgba(239,233,222,0.08)] bg-[#161513] px-2.5 py-1.5"
                      >
                        <span className="truncate text-[#efe9de]">{t.name}</span>
                        <RankBadge rank={getTalentRank(t)} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="h-px w-full bg-[rgba(239,233,222,0.08)]" />
              </>
            )}

            {/* System Snapshot (only revealed on Step 4) */}
            {step >= 4 ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9c958a]">Hệ thống</span>
                  <RankBadge rank={system.rank} />
                </div>
                <div className="rounded-[8px] border border-[rgba(239,233,222,0.1)] bg-[#161513] px-3 py-2">
                  <div className="font-medium truncate" style={{ color: system.color }}>
                    {system.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9c958a] truncate">
                    {SYSTEM_GENRE_META[system.genre].label} · {system.debuffs.length} debuff
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[8px] border border-[rgba(239,233,222,0.06)] bg-[#141311] px-3 py-2 text-[11px] text-[#9c968c]">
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
