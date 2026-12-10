import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Coins,
  Dices,
  Shield,
  SlidersHorizontal,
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
import { ZONES } from '../../../shared/zones';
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

const CLOAK_COLORS = ['#2563eb', '#dc2626', '#7c3aed', '#059669', '#d97706', '#0891b2', '#be185d'];

const COIN_BADGE: Record<CoinFace, { label: string; cls: string; title: string }> = {
  yang: { label: '+2', cls: 'bg-amber-400 text-slate-950 border-amber-200', title: 'Xu Dương (+2 điểm)' },
  yin: { label: '+1', cls: 'bg-slate-700 text-slate-200 border-slate-500', title: 'Xu Âm (+1 điểm)' },
  supreme: { label: '+5', cls: 'bg-gradient-to-br from-yellow-300 to-rose-500 text-slate-950 border-yellow-100 shadow-md shadow-amber-400/50', title: 'Xu Thiên Kim (+5 điểm!)' },
  dark: { label: 'Ma', cls: 'bg-purple-950 text-purple-300 border-purple-400', title: 'Xu Hắc Ám (+0 điểm nhưng +1% Hút Máu & +0.8% Bạo)' },
};

export const CreationScreen: React.FC<Props> = ({ onCancel }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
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
  const [rerollsLeft, setRerollsLeft] = useState(3);
  const [flippingStat, setFlippingStat] = useState<StatKey | 'all' | null>(null);

  const [talents, setTalents] = useState<TalentDef[]>(() => rollRandomTalents(3));
  const [talentRerolls, setTalentRerolls] = useState(2);

  const [system, setSystem] = useState<SystemDef>(() => rollRandomSystem());
  const [systemRolling, setSystemRolling] = useState(false);
  const [systemRerolls, setSystemRerolls] = useState(2);
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [showTalentCatalog, setShowTalentCatalog] = useState(false);
  const [genreFilter, setGenreFilter] = useState<'all' | SystemGenre>('all');
  const [rankFilter, setRankFilter] = useState<'all' | RankTier>('all');
  const [raceRankFilter, setRaceRankFilter] = useState<'all' | RankTier>('all');
  const [originRankFilter, setOriginRankFilter] = useState<'all' | RankTier>('all');
  const [talentRankFilter, setTalentRankFilter] = useState<'all' | RankTier>('all');
  const [showRaceLibrary, setShowRaceLibrary] = useState(false);
  const [showOriginLibrary, setShowOriginLibrary] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsTab, setStatsTab] = useState<'all' | RngCategoryId | 'coins'>('all');

  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const setCharacter = useGameStore((s) => s.setCharacter);
  const showFull = useShowFullDetails();

  useEffect(() => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameStatus({ checking: false, available: false, reason: 'Nhập tối thiểu 2 ký tự.' });
      return;
    }
    setNameStatus({ checking: true, available: false });
    const t = window.setTimeout(async () => {
      try {
        const res = await api.checkName(trimmed);
        setNameStatus({ checking: false, available: res.available, reason: res.reason });
      } catch {
        setNameStatus({ checking: false, available: false, reason: 'Lỗi kết nối kiểm tra tên.' });
      }
    }, 280);
    return () => clearTimeout(t);
  }, [name]);

  useEffect(() => {
    hideSystemTooltip();
  }, [step]);

  const handleRerollAllCoins = () => {
    if (rerollsLeft <= 0) return;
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
          trimColor: '#f5b942',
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

  return (
    <div className="lg-backdrop h-screen w-full overflow-y-auto px-4 py-6 pb-16">
      <div className="mx-auto max-w-4xl">
        {isAdmin && (
          <div className="sys-panel sys-panel-gold mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[#d4a853]">
              <Shield className="h-4 w-4 stroke-[1.5]" />
              <span>Admin · Tối đa 20 nhân vật</span>
            </span>
            <button
              type="button"
              onClick={() => setAdminManualMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1 font-medium cursor-pointer ${
                adminManualMode
                  ? 'border-[#d4a853]/60 bg-[#d4a853]/15 text-[#efe9de]'
                  : 'lg-btn-ghost text-[#aaa398]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Chọn thủ công: {adminManualMode ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>
        )}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onCancel}
            className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3.5 py-2 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5] text-[#8a847a]" />
            <span>Quay lại</span>
          </button>

          <div className="lg-segmented flex flex-wrap items-center gap-1 rounded-[10px] p-1 text-xs font-medium">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`rounded-[8px] px-3 py-1 transition-colors ${
                  step === n
                    ? 'lg-btn-primary'
                    : step > n
                      ? 'bg-[#4cc38a]/15 text-[#7ed9ae]'
                      : 'text-[#8a847a]'
                }`}
              >
                {n}. {n === 1 ? 'Đạo hiệu' : n === 2 ? 'Đồng xu' : n === 3 ? 'Thiên phú' : 'Hệ thống'}
              </span>
            ))}
            <button
              type="button"
              onClick={() => {
                setStatsTab(step === 2 ? 'coins' : step === 3 ? 'talents' : step === 4 ? 'systems' : 'all');
                setStatsOpen(true);
              }}
              className="rounded-[8px] px-2.5 py-1 text-xs font-medium text-[#aaa398] hover:text-[#efe9de] hover:bg-[#262421] cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <BarChart3 className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
              <span>Tỉ lệ</span>
            </button>
          </div>
        </div>

        {/* STEP 1: UNIQUE NAME & APPEARANCE */}
        {step === 1 && (
          <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-medium text-[#efe9de]">Bước 1: Lập đạo hiệu</h2>
              <button
                type="button"
                onClick={() => {
                  sfx.playCardReveal();
                  setBio(rollRandomCharacterBio(gender));
                  setRaceId(rollRandomRace());
                  setOriginId(rollRandomOrigin().id);
                }}
                className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#efe9de] cursor-pointer"
              >
                <Dices className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                <span>Quay nhanh cả 3</span>
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Đạo Hiệu (2–24 ký tự)</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  placeholder="Nhập tên nhân vật..."
                  className="lg-input w-full rounded-xl px-4 py-2.5 text-base font-semibold"
                />
                {(nameStatus.checking || name.trim().length > 0) && (
                  <div className="mt-1.5 text-xs">
                    {nameStatus.checking && <span className="text-cyan-300">Đang kiểm tra...</span>}
                    {!nameStatus.checking && nameStatus.available && (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                      </span>
                    )}
                    {!nameStatus.checking && !nameStatus.available && name.trim().length > 0 && (
                      <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                        <XCircle className="h-3.5 w-3.5" /> {nameStatus.reason}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Giới Tính</label>
                <div className="grid gap-2 sm:grid-cols-2">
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
                            title: `${gd.icon} ${gd.label}`,
                            accentColor: gd.color,
                            description: gd.summary,
                            hint: 'Nam thiên về sức mạnh; Nữ thiên về thân pháp & mị lực.',
                          },
                          `gender_${gk}`
                        )}
                        className={`lg-card rounded-2xl px-3.5 py-2.5 text-left text-xs cursor-pointer ${
                          selected ? '!border-amber-300/70 bg-amber-300/10' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold" style={{ color: gd.color }}>
                          <span>{gd.icon} {gd.label}</span>
                          <span className="text-[10px] font-medium text-slate-300">
                            {gk === 'male' ? '+ATK · +VIT · -AGI' : '+AGI · +CHA · -ATK'}
                          </span>
                        </div>
                        {showFull && (
                          <p className="mt-1 text-[11px] leading-snug text-slate-300">{gd.summary}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const bgDef = BACKGROUND_MAP[bio.backgroundId] ?? BACKGROUND_POOL[0];
                const bgRank = bgDef.rank;
                const bgRankMeta = RANK_META[bgRank];
                return (
                  <div
                    {...sysTipHandlers(buildBackgroundTooltip(bgDef), `bio_bg_${bgDef.id}`)}
                    className={`lg-card rounded-2xl px-4 py-3 text-xs space-y-2 ${
                      bgRank === 'F'
                        ? '!border-rose-500/40 bg-rose-950/15'
                        : bgDef.isSupreme
                          ? '!border-amber-400/70 bg-amber-950/20'
                          : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-bold text-white">
                          <span>📜 Bối Cảnh & Tuổi</span>
                          <RankBadge rank={bgRank} size="sm" />
                          <span className="text-slate-300 font-medium">
                            {bio.age} tuổi · <b style={{ color: bgRankMeta.color }}>{bio.backgroundTitle}</b>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStatsTab('backgrounds');
                            setStatsOpen(true);
                          }}
                          title="Xem tỉ lệ Bối Cảnh"
                          className="lg-btn-ghost inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-xs font-medium text-[#aaa398] cursor-pointer"
                        >
                          <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playCardReveal();
                            setBio(rollRandomCharacterBio(gender));
                          }}
                          className="lg-btn-ghost inline-flex items-center gap-1.5 shrink-0 rounded-[8px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                        >
                          <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                          <span>Đổi</span>
                        </button>
                      </div>
                    </div>
                    {showFull && (
                      <div className="text-xs text-[#aaa398] leading-snug">
                        {bio.ageStageLabel} ({bio.birthplace}) · {bio.traitNote} ·{' '}
                        <span className="text-[#4cc38a]">{getAgeStage(bio.age).desc}</span>
                      </div>
                    )}
                    {isAdmin && adminManualMode && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[rgba(239,233,222,0.08)] text-xs">
                        <span className="text-[#d4a853] font-medium">Tuổi:</span>
                        <input
                          type="number"
                          min={14}
                          max={80}
                          value={bio.age}
                          onChange={(e) => {
                            const a = Math.max(14, Math.min(80, Number(e.target.value) || 20));
                            setBio((prev) => ({ ...prev, age: a, ageStageLabel: getAgeStage(a).label }));
                          }}
                          className="lg-input w-16 rounded-lg px-2 py-1 text-xs"
                        />
                        <select
                          value={bio.backgroundId}
                          onChange={(e) => setBio(rollRandomCharacterBio(gender, { age: bio.age, backgroundId: e.target.value }))}
                          className="lg-input rounded-lg px-2 py-1 text-xs max-w-xs"
                        >
                          {BACKGROUND_POOL.map((b) => (
                            <option key={b.id} value={b.id}>
                              [{b.rank}] {b.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs font-semibold text-slate-300">Màu Áo:</label>
                <div className="flex flex-wrap gap-2">
                  {CLOAK_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setCloakColor(col)}
                      className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                        cloakColor === col ? 'scale-110 border-amber-300 ring-2 ring-amber-400/50' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              {(() => {
                const curRace = RACES[raceId];
                return (
                  <div className="lg-card rounded-[12px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-sm font-medium text-[#efe9de] flex items-center gap-2">
                        <span>Tộc hệ</span>
                        <RankBadge rank={curRace.rank} size="sm" />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStatsTab('races');
                            setStatsOpen(true);
                          }}
                          title="Xem tỉ lệ Tộc Hệ"
                          className="lg-btn-ghost inline-flex items-center rounded-[8px] px-2.5 py-1 text-xs text-[#aaa398] cursor-pointer"
                        >
                          <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playCardReveal();
                            setRaceId(rollRandomRace());
                          }}
                          className="lg-btn-ghost inline-flex items-center gap-1.5 shrink-0 rounded-[8px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                        >
                          <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                          <span>Đổi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRaceLibrary((v) => !v)}
                          className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium text-[#aaa398] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                          <span>{showRaceLibrary ? 'Ẩn thư viện' : `Thư viện (${RACE_ORDER.length})`}</span>
                        </button>
                      </div>
                    </div>

                    {/* Single Focused Result Card */}
                    <div
                      {...sysTipHandlers(buildRaceTooltip(curRace), `selected_race_${curRace.id}`)}
                      className={`rounded-[8px] border px-3.5 py-2.5 text-xs cursor-help ${
                        curRace.isSupreme
                          ? 'border-[#d4a853]/60 bg-[#262421]'
                          : curRace.rank === 'F'
                            ? 'border-[#e5484d]/35 bg-[#e5484d]/5'
                            : 'border-[rgba(239,233,222,0.12)] bg-[#161513]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-sm" style={{ color: curRace.color }}>
                          {curRace.name}
                        </span>
                        <span className="font-mono-num text-xs text-[#aaa398]">
                          Chiêu: {SKILL_MAP[curRace.signatureSkillId]?.name ?? curRace.signatureSkillId} · {curRace.homeZones.length} vùng
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#aaa398] leading-snug">{curRace.shortDesc}</div>
                    </div>

                    {(showRaceLibrary || (isAdmin && adminManualMode)) && (
                      <>
                        <div className="flex flex-wrap gap-1 text-xs font-medium pt-1">
                          <button
                            type="button"
                            onClick={() => setRaceRankFilter('all')}
                            className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                              raceRankFilter === 'all' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                            }`}
                          >
                            Tất cả
                          </button>
                          {RANK_ORDER.map((rk) => {
                            const cnt = RACE_ORDER.filter((id) => RACES[id].rank === rk).length;
                            return (
                              <button
                                key={rk}
                                type="button"
                                title={`${cnt} tộc · Tỉ lệ ${RACE_TIER_WEIGHTS[rk]}%`}
                                onClick={() => setRaceRankFilter(rk)}
                                className={`rounded-[6px] px-2.5 py-1 cursor-pointer border ${
                                  raceRankFilter === rk
                                    ? 'bg-[#d4a853] text-[#12110f] border-[#d4a853]'
                                    : 'bg-[#262421] text-[#aaa398] border-[rgba(239,233,222,0.08)]'
                                }`}
                              >
                                {rk}
                              </button>
                            );
                          })}
                        </div>

                        <div className="max-h-52 overflow-y-auto grid gap-2 sm:grid-cols-2 lg:grid-cols-4 pr-1">
                          {RACE_ORDER.filter((rid) => raceRankFilter === 'all' || RACES[rid].rank === raceRankFilter).map((rid) => {
                            const r = RACES[rid];
                            const selected = raceId === rid;
                            return (
                              <button
                                key={rid}
                                type="button"
                                onClick={() => setRaceId(rid)}
                                {...sysTipHandlers(buildRaceTooltip(r), `race_${rid}`)}
                                className={`rounded-[8px] border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#d4a853] bg-[#262421]'
                                    : 'border-[rgba(239,233,222,0.08)] bg-[#161513] hover:border-[rgba(239,233,222,0.18)]'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-1" style={{ color: r.color }}>
                                  <span className="truncate">{r.shortName}</span>
                                  <RankBadge rank={r.rank} size="sm" />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              {(() => {
                const curOrg = CHARACTER_ORIGINS.find((o) => o.id === originId) ?? CHARACTER_ORIGINS[0];
                return (
                  <div className="lg-card rounded-[12px] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-sm font-medium text-[#efe9de] flex items-center gap-2">
                        <span>Xuất thân</span>
                        <RankBadge rank={curOrg.rank} size="sm" />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStatsTab('origins');
                            setStatsOpen(true);
                          }}
                          title="Xem tỉ lệ Xuất Thân"
                          className="lg-btn-ghost inline-flex items-center rounded-[8px] px-2.5 py-1 text-xs text-[#aaa398] cursor-pointer"
                        >
                          <BarChart3 className="h-3.5 w-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playCardReveal();
                            setOriginId(rollRandomOrigin().id);
                          }}
                          className="lg-btn-ghost inline-flex items-center gap-1.5 shrink-0 rounded-[8px] px-2.5 py-1 text-xs font-medium cursor-pointer"
                        >
                          <Dices className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                          <span>Đổi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowOriginLibrary((v) => !v)}
                          className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium text-[#aaa398] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                          <span>{showOriginLibrary ? 'Ẩn thư viện' : `Thư viện (${CHARACTER_ORIGINS.length})`}</span>
                        </button>
                      </div>
                    </div>

                    {/* Single Focused Result Card */}
                    <div
                      {...sysTipHandlers(buildOriginTooltip(curOrg), `selected_org_${curOrg.id}`)}
                      className={`rounded-[8px] border px-3.5 py-2.5 text-xs cursor-help ${
                        curOrg.isSupreme
                          ? 'border-[#d4a853]/60 bg-[#262421]'
                          : curOrg.rank === 'F'
                            ? 'border-[#e5484d]/35 bg-[#e5484d]/5'
                            : 'border-[rgba(239,233,222,0.12)] bg-[#161513]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-sm" style={{ color: curOrg.color }}>
                          {curOrg.name}
                        </span>
                        <span className={`font-mono-num text-xs font-medium ${curOrg.rank === 'F' ? 'text-[#e5484d]' : 'text-[#4cc38a]'}`}>
                          {curOrg.bonusSummary}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#aaa398] leading-snug">{curOrg.shortTag}</div>
                    </div>

                    {(showOriginLibrary || (isAdmin && adminManualMode)) && (
                      <>
                        <div className="flex flex-wrap gap-1 text-xs font-medium pt-1">
                          <button
                            type="button"
                            onClick={() => setOriginRankFilter('all')}
                            className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                              originRankFilter === 'all' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                            }`}
                          >
                            Tất cả
                          </button>
                          {RANK_ORDER.map((rk) => {
                            const cnt = CHARACTER_ORIGINS.filter((o) => o.rank === rk).length;
                            return (
                              <button
                                key={rk}
                                type="button"
                                title={`${cnt} xuất thân · Tỉ lệ ${ORIGIN_TIER_WEIGHTS[rk]}%`}
                                onClick={() => setOriginRankFilter(rk)}
                                className={`rounded-[6px] px-2.5 py-1 cursor-pointer border ${
                                  originRankFilter === rk
                                    ? 'bg-[#d4a853] text-[#12110f] border-[#d4a853]'
                                    : 'bg-[#262421] text-[#aaa398] border-[rgba(239,233,222,0.08)]'
                                }`}
                              >
                                {rk}
                              </button>
                            );
                          })}
                        </div>

                        <div className="max-h-52 overflow-y-auto grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pr-1">
                          {CHARACTER_ORIGINS.filter((o) => originRankFilter === 'all' || o.rank === originRankFilter).map((org) => {
                            const selected = originId === org.id;
                            return (
                              <button
                                key={org.id}
                                type="button"
                                onClick={() => setOriginId(org.id)}
                                {...sysTipHandlers(buildOriginTooltip(org), `org_${org.id}`)}
                                className={`rounded-[8px] border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#d4a853] bg-[#262421]'
                                    : 'border-[rgba(239,233,222,0.08)] bg-[#161513] hover:border-[rgba(239,233,222,0.18)]'
                                }`}
                              >
                                <div className="font-medium flex items-center justify-between gap-1" style={{ color: org.color }}>
                                  <span className="truncate">{org.name}</span>
                                  <RankBadge rank={org.rank} size="sm" />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                disabled={!nameStatus.available}
                onClick={() => {
                  sfx.playCoinFlip();
                  setStep(2);
                }}
                className="lg-btn-primary rounded-2xl px-6 py-2.5 text-sm font-bold disabled:opacity-40 cursor-pointer"
              >
                Tiếp Tục: Tung Đồng Xu →
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: COIN FLIP STAT ROLLING */}
        {step === 2 && (
          <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#efe9de]">Bước 2: Tung 80 đồng xu</h2>
                <p className="mt-1 text-xs text-[#aaa398]">+2 Dương · +1 Âm · +5 Thiên Kim · Ma Xu</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-num rounded-[6px] border border-[#d4a853]/30 bg-[#d4a853]/10 px-3 py-1.5 text-xs font-medium text-[#d4a853]">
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
                        Tất cả {v}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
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

            {isAdmin && adminManualMode ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {STAT_KEYS.map((key) => {
                  const meta = STAT_META[key];
                  return (
                    <div key={key} className="lg-card rounded-[12px] p-4 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-sm font-medium" style={{ color: meta.color }}>
                          {meta.name}
                        </span>
                        <p className="text-xs text-[#aaa398]">{meta.desc}</p>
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
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {STAT_KEYS.map((key) => {
                  const roll = rolls.find((r) => r.stat === key)!;
                  const meta = STAT_META[key];
                  const isFlipping = flippingStat === 'all' || flippingStat === key;
                  return (
                    <div
                      key={key}
                      {...sysTipHandlers(buildStatTooltip(key, roll.total), `roll_stat_${key}`)}
                      className="lg-card rounded-[12px] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium" style={{ color: meta.color }}>
                            {meta.name}
                          </span>
                          {showFull && <p className="text-xs text-[#aaa398]">{meta.desc}</p>}
                        </div>
                        <div className="text-right">
                          <div className="font-mono-num text-2xl font-medium text-[#efe9de]">{roll.total}</div>
                          <button
                            onClick={() => handleRerollSingleCoin(key)}
                            disabled={rerollsLeft <= 0}
                            className="text-xs font-medium text-[#aaa398] hover:text-[#d4a853] disabled:opacity-30 cursor-pointer"
                          >
                            Tung lại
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

            <div className="mt-6 flex justify-between">
              <button onClick={() => setStep(1)} className="lg-btn-ghost rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                Quay lại
              </button>
              <button
                onClick={() => {
                  sfx.playCardReveal();
                  setStep(3);
                }}
                className="lg-btn-primary rounded-[8px] px-5 py-2 text-sm font-medium cursor-pointer"
              >
                Tiếp tục: Rút 3 thiên phú
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: 3 RANDOM TALENTS */}
        {step === 3 && (
          <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#efe9de]">
                  Bước 3: Rút 3 thiên phú ({TALENTS.length})
                </h2>
                {showFull && (
                  <p className="mt-1 text-xs text-[#aaa398]">
                    Mỗi ô phân hạng F ({TALENT_TIER_WEIGHTS.F}%) đến SSS ({TALENT_TIER_WEIGHTS.SSS}%)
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
                  title="Xem tỉ lệ Thiên Phú"
                  className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#aaa398] cursor-pointer"
                >
                  <BarChart3 className="h-4 w-4 stroke-[1.5]" />
                  <span>Tỉ lệ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTalentCatalog((v) => !v)}
                  className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#aaa398] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 stroke-[1.5]" />
                  <span>{showTalentCatalog ? `Ẩn kho (${TALENTS.length})` : `Kho thiên phú (${TALENTS.length})`}</span>
                </button>
                <button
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
              <div className="mt-4 rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#12110f] p-4 space-y-3">
                {isAdmin && adminManualMode && (
                  <div className="flex items-center justify-between text-xs font-medium text-[#d4a853]">
                    <span className="font-mono-num">Admin chọn ({talents.length}/5)</span>
                    <button
                      type="button"
                      onClick={() => setTalents([])}
                      className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs text-[#aaa398] cursor-pointer"
                    >
                      Bỏ chọn hết
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-1 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setTalentRankFilter('all')}
                    className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                      talentRankFilter === 'all' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                    }`}
                  >
                    Tất cả
                  </button>
                  {RANK_ORDER.map((rk) => {
                    const cnt = TALENTS.filter((t) => getTalentRank(t) === rk).length;
                    return (
                      <button
                        key={rk}
                        type="button"
                        title={`${cnt} thiên phú · ${TALENT_TIER_WEIGHTS[rk]}%`}
                        onClick={() => setTalentRankFilter(rk)}
                        className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                          talentRankFilter === rk ? 'bg-[#d4a853] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                        }`}
                      >
                        {rk}
                      </button>
                    );
                  })}
                </div>
                <div className="max-h-52 overflow-y-auto grid gap-2 sm:grid-cols-3 pr-1">
                  {TALENTS.filter((t) => talentRankFilter === 'all' || getTalentRank(t) === talentRankFilter).map((t) => {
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
                        className={`rounded-[8px] border px-2.5 py-2 text-left text-xs transition-colors ${
                          isAdmin && adminManualMode ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          active
                            ? 'border-[#d4a853] bg-[#262421] text-[#efe9de]'
                            : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#aaa398] hover:border-[rgba(239,233,222,0.16)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-medium">
                          <span className="truncate">{t.name}</span>
                          <RankBadge rank={trk} size="sm" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {talents.map((t) => {
                const trk = getTalentRank(t);
                const rankMeta = RANK_META[trk];
                return (
                  <div
                    key={t.id}
                    {...sysTipHandlers(buildTalentTooltip(t), `picked_tal_${t.id}`)}
                    className={`rounded-[12px] border p-4 ${
                      t.isSupreme
                        ? 'bg-[#262421]'
                        : trk === 'F'
                          ? 'bg-[#1c1a18]'
                          : 'bg-[#1c1a18]'
                    }`}
                    style={{ borderColor: trk === 'F' ? 'rgba(229,72,77,0.4)' : `${rankMeta.color}66` }}
                  >
                    <div className="flex items-center justify-between">
                      <RankBadge rank={trk} size="sm" />
                      <span
                        className={`text-xs font-medium ${
                          t.isSupreme ? 'text-[#d4a853]' : trk === 'F' ? 'text-[#e5484d]' : 'text-[#8a847a]'
                        }`}
                      >
                        {t.isSupreme ? 'Chí tôn SSS' : trk === 'F' ? 'Phế vật' : t.category}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-medium text-[#efe9de]">{t.name}</h3>
                    <p className={`mt-1.5 text-xs leading-relaxed text-[#aaa398] ${showFull ? '' : 'line-clamp-2'}`}>
                      {t.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-between">
              <button onClick={() => setStep(2)} className="lg-btn-ghost rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                Quay lại
              </button>
              <button
                onClick={() => {
                  sfx.playSystemDing();
                  setStep(4);
                }}
                className="lg-btn-primary rounded-[8px] px-5 py-2 text-sm font-medium cursor-pointer"
              >
                Tiếp tục: Thức tỉnh Hệ Thống
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: WEBNOVEL SYSTEMS ROULETTE */}
        {step === 4 && (
          <div className="sys-panel sys-unfold rounded-[16px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#efe9de]">
                  Bước 4: Thức tỉnh Hệ Thống ({SYSTEMS.length})
                </h2>
                {showFull && (
                  <p className="mt-1 text-xs text-[#aaa398]">
                    Hạng F ({SYSTEM_TIER_WEIGHTS.F}%) mang 3 debuff nặng, S+SSS chỉ {SYSTEM_TIER_WEIGHTS.S + SYSTEM_TIER_WEIGHTS.SSS}%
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
                  className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#aaa398] cursor-pointer"
                >
                  <BarChart3 className="h-4 w-4 stroke-[1.5]" />
                  <span>Tỉ lệ</span>
                </button>
                <button
                  onClick={() => setShowEncyclopedia((v) => !v)}
                  className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-medium text-[#aaa398] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 stroke-[1.5]" />
                  <span>{showEncyclopedia ? `Ẩn kho (${SYSTEMS.length})` : `Kho hệ thống (${SYSTEMS.length})`}</span>
                </button>
                <button
                  onClick={handleSpinSystem}
                  disabled={systemRerolls <= 0 || systemRolling}
                  className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3.5 py-2 text-xs font-medium text-[#d4a853] disabled:opacity-40 cursor-pointer"
                >
                  <Dices className="h-4 w-4 stroke-[1.5]" />
                  <span className="font-mono-num">Rút lại ({systemRerolls})</span>
                </button>
              </div>
            </div>

            <div
              className="mt-5 rounded-[12px] border p-5 bg-[#1c1a18]"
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

              <h3 className="mt-3 text-2xl font-medium" style={{ color: system.color }}>
                {system.name}
              </h3>

              {/* Buff & Debuff Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {system.buffChips.map((b, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 rounded-[4px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 px-2 py-1 text-xs font-medium text-[#4cc38a]">
                    <Check className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>{b}</span>
                  </span>
                ))}
                {system.debuffs.length === 0 ? (
                  <span className="rounded-[4px] border border-[rgba(239,233,222,0.12)] bg-[#262421] px-2 py-1 text-xs font-medium text-[#aaa398]">
                    0 debuff
                  </span>
                ) : (
                  system.debuffs.map((d, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1 rounded-[4px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-2 py-1 text-xs font-medium text-[#f2a3a6]">
                      <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>{d.label}</span>
                    </span>
                  ))
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                  <div className="font-medium text-[#efe9de] mb-1">Nội tại</div>
                  <p className="text-[#aaa398] leading-relaxed">{system.passiveDesc}</p>
                </div>
                <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                  <div className="font-medium text-[#d4a853] mb-1 font-mono-num">
                    Chủ động [Q]: {system.activeSkillName} ({getEffectiveSystemActiveCooldown(system.activeCooldown)}s)
                  </div>
                  <p className="text-[#aaa398] leading-relaxed">{system.activeSkillDesc}</p>
                </div>
              </div>
            </div>

            {(showEncyclopedia || (isAdmin && adminManualMode)) && (
              <div className="mt-4 rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#12110f] p-4 space-y-3">
                {isAdmin && adminManualMode && (
                  <div className="text-xs font-medium text-[#d4a853]">
                    Chế độ Admin: nhấn trực tiếp vào Hệ Thống bên dưới để chọn
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setGenreFilter('all')}
                    className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${genreFilter === 'all' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'}`}
                  >
                    Tất cả ({SYSTEMS.length})
                  </button>
                  {(Object.keys(SYSTEM_GENRE_META) as SystemGenre[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => setGenreFilter(g)}
                      className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${genreFilter === g ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'}`}
                    >
                      {SYSTEM_GENRE_META[g].label}
                    </button>
                  ))}
                  <div className="flex flex-wrap gap-1 ml-auto">
                    <button
                      onClick={() => setRankFilter('all')}
                      className={`rounded-[4px] px-2 py-1 text-xs font-medium cursor-pointer ${rankFilter === 'all' ? 'bg-[#d4a853] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'}`}
                    >
                      Tất cả
                    </button>
                    {RANK_ORDER.map((rk) => (
                      <button
                        key={rk}
                        title={`Tỉ lệ ${SYSTEM_TIER_WEIGHTS[rk]}%`}
                        onClick={() => setRankFilter(rk)}
                        className={`rounded-[4px] px-2 py-1 text-xs font-medium cursor-pointer ${rankFilter === rk ? 'bg-[#d4a853] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'}`}
                      >
                        {rk}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto grid gap-2 sm:grid-cols-2 pr-1">
                  {SYSTEMS.filter((s) => (genreFilter === 'all' || s.genre === genreFilter) && (rankFilter === 'all' || s.rank === rankFilter)).map((s) => {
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
                      className={`rounded-[8px] border px-3 py-2 text-xs ${
                        isAdmin && adminManualMode ? 'cursor-pointer' : ''
                      } ${
                        isPicked ? 'border-[#d4a853] bg-[#262421]' : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] hover:border-[rgba(239,233,222,0.16)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate" style={{ color: s.color }}>{s.name}</span>
                        <RankBadge rank={s.rank} />
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {s.buffChips.slice(0, 2).map((b, i) => (
                          <span key={i} className="rounded-[4px] bg-[#4cc38a]/10 px-1.5 py-0.5 text-[11px] text-[#4cc38a]">+{b}</span>
                        ))}
                        {s.debuffs.slice(0, 1).map((d, i) => (
                          <span key={i} className="rounded-[4px] bg-[#e5484d]/10 px-1.5 py-0.5 text-[11px] text-[#f2a3a6]">{d.label}</span>
                        ))}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}

            {submitErr && (
              <div className="mt-4 rounded-[8px] border border-[#e5484d]/40 bg-[#e5484d]/10 p-3 text-xs text-[#f2a3a6]">
                {submitErr}
              </div>
            )}

            <div className="mt-6 flex justify-between">
              <button onClick={() => setStep(3)} className="lg-btn-ghost rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                Quay lại
              </button>
              <button
                disabled={submitting || systemRolling}
                onClick={handleFinish}
                className="lg-btn-primary rounded-[8px] px-6 py-2.5 text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang khai sinh' : 'Bước vào Vạn Giới'}
              </button>
            </div>
          </div>
        )}
      </div>
      <RngStatsModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        initialTab={statsTab}
      />
    </div>
  );
};
