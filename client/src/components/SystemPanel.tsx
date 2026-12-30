import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  BookOpen,
  Check,
  Coins,
  Library,
  ScrollText,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import type { RankTier, SystemGenre } from '../../../shared/types';
import { getSystemCheatConfig } from '../../../shared/systemCheats';
import { getSystemSkillPreview } from '../../../shared/numericCombat';
import { getDebuffScale, SYSTEM_GENRE_META, SYSTEM_MAP, SYSTEMS } from '../../../shared/systems';
import { STAT_KEYS, STAT_META } from '../../../shared/stats';
import { RANK_ORDER } from '../../../shared/ranks';
import { SKILL_MAP, SKILLS } from '../../../shared/skills';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { sysTipHandlers } from './SystemTooltip';
import { buildSkillTooltip, buildSystemTooltip } from '../utils/tooltipBuilders';

export const SystemPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const [tab, setTab] = useState<'my' | 'story' | 'all'>('my');
  const [genreFilter, setGenreFilter] = useState<'all' | SystemGenre>('all');
  const [rankFilter, setRankFilter] = useState<'all' | RankTier>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  if (!char || !derived) return null;
  const sysDef = SYSTEM_MAP[char.systemId];
  const cheatCfg = getSystemCheatConfig(char.systemId);
  const st = char.systemState;
  const cheatCdLeft = Math.max(0, Math.ceil(((st.cheatCooldownUntil ?? 0) - now) / 1000));
  const noHungerLeft = Math.max(0, Math.ceil(((st.cheatNoHungerUntil ?? 0) - now) / 1000));
  const isSleeping = Boolean(st.isSleeping);
  const ver = st.systemVersion ?? 1;
  const debuffScale = getDebuffScale(ver);
  const genreMeta = SYSTEM_GENRE_META[sysDef.genre];

  const missionProg = st.missionProgress ?? 0;
  const missionDone = missionProg >= sysDef.missionTarget;
  const missionPct = Math.min(100, Math.round((missionProg / Math.max(1, sysDef.missionTarget)) * 100));

  const nextVerPts = 40 * ver;
  const nextVerGold = 180 * ver;

  return (
    <ModalShell title={sysDef.name} subtitle={sysDef.tagline} accent={sysDef.color}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'my', label: `Điều khiển (v${ver}.0)`, icon: <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" /> },
            { id: 'story', label: 'Cốt truyện riêng', icon: <BookOpen className="h-4 w-4 stroke-[1.5]" /> },
            { id: 'all', label: `Bách khoa (${SYSTEMS.length})`, icon: <Library className="h-4 w-4 stroke-[1.5]" /> },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#d4a853]/60 bg-[#262421] text-[#efe9de]'
                    : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] text-[#aaa398] hover:text-[#efe9de]'
                }`}
              >
                <span className={active ? 'text-[#d4a853]' : 'text-[#8a847a]'}>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-num inline-flex items-center gap-1.5 rounded-[6px] border border-[rgba(239,233,222,0.12)] bg-[#1c1a18] px-3 py-1.5 text-xs font-medium text-[#d4a853]">
          <Coins className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Điểm hệ thống: {st.systemPoints ?? 0}</span>
        </span>
      </div>

      {tab === 'story' ? (
        <div className="space-y-4 text-xs">
          {char.story ? (
            <>
              <div className="lg-card rounded-[12px] p-4 space-y-2">
                <div className="text-base font-medium text-[#efe9de]">
                  {char.story.originName} · Danh hiệu [{char.story.title}]
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-[#aaa398]">
                  <span>
                    Kẻ thù truyền kiếp: <span className="font-medium text-[#f2a3a6]">{char.story.nemesisName}</span>
                  </span>
                  <span>
                    Bảo vật thất lạc: <span className="font-medium text-[#d4a853]">{char.story.relicName}</span>
                  </span>
                </div>
                {showFull && (
                  <p className="text-xs leading-relaxed text-[#aaa398] border-t border-[rgba(239,233,222,0.08)] pt-2">
                    {char.story.prologue}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                {char.story.chapters.map((ch) => {
                  const isCurrent = ch.index === char.story!.currentChapter;
                  const pct = Math.min(100, Math.round((ch.progress / Math.max(1, ch.objectiveTarget)) * 100));
                  const awaitingChoice = ch.completed && !ch.chosenOptionId;
                  return (
                    <div
                      key={ch.index}
                      className={`rounded-[12px] border p-4 ${
                        awaitingChoice
                          ? 'border-[#d4a853]/60 bg-[#262421]'
                          : isCurrent
                            ? 'border-[rgba(239,233,222,0.18)] bg-[#1c1a18]'
                            : ch.chosenOptionId
                              ? 'border-[#4cc38a]/35 bg-[#1c1a18]'
                              : 'border-[rgba(239,233,222,0.06)] bg-[#161513] opacity-70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-sm text-[#efe9de]">{ch.title}</span>
                        <span className="font-mono-num text-xs font-medium text-[#d4a853]">
                          {ch.chosenOptionId
                            ? 'Đã chọn nhánh'
                            : ch.completed
                              ? 'Sẵn sàng chọn nhánh'
                              : `${ch.progress}/${ch.objectiveTarget}`}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#aaa398]">
                        {ch.objectiveLabel}: {ch.summary}
                      </div>
                      {showFull && <p className="mt-1 text-xs text-[#8a847a]">{ch.lore}</p>}
                      <div className="mt-2.5 h-1.5 w-full rounded-[4px] bg-[#12110f] overflow-hidden">
                        <div className="h-full bg-[#4cc38a]" style={{ width: `${pct}%` }} />
                      </div>

                      {awaitingChoice && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {ch.choices.map((opt) => (
                            <button
                              key={opt.id}
                              onClick={() => store.claimStoryChoice(ch.index, opt.id)}
                              className="rounded-[8px] border border-[#d4a853]/45 bg-[#1c1a18] p-3 text-left hover:bg-[#262421] transition-colors cursor-pointer"
                            >
                              <div className="font-medium text-[#d4a853]">{opt.label}</div>
                              {showFull && <div className="text-xs text-[#aaa398] mt-0.5">{opt.desc}</div>}
                              <div className="text-xs font-medium text-[#4cc38a] mt-1">Thưởng: {opt.rewardSummary}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {char.story.journal.length > 0 && (
                <div className="lg-card rounded-[12px] p-3.5 space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-medium text-[#efe9de]">
                    <ScrollText className="h-4 w-4 stroke-[1.5] text-[#8a847a]" />
                    <span>Nhật ký hành trình</span>
                  </div>
                  {char.story.journal.slice(-6).map((line, i) => (
                    <div key={i} className="text-xs text-[#aaa398]">{line}</div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-[#8a847a]">Chưa có dữ liệu cốt truyện</div>
          )}
        </div>
      ) : tab === 'all' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setGenreFilter('all')}
              className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
                genreFilter === 'all' ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
              }`}
            >
              Tất cả ({SYSTEMS.length})
            </button>
            {(Object.keys(SYSTEM_GENRE_META) as SystemGenre[]).map((g) => (
              <button
                key={g}
                onClick={() => setGenreFilter(g)}
                className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  genreFilter === g ? 'bg-[#efe9de] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                }`}
              >
                {SYSTEM_GENRE_META[g].label}
              </button>
            ))}
            <div className="flex flex-wrap gap-1 ml-auto">
              <button
                onClick={() => setRankFilter('all')}
                className={`rounded-[4px] px-2 py-1 text-xs font-medium cursor-pointer ${
                  rankFilter === 'all' ? 'bg-[#d4a853] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                }`}
              >
                Tất cả
              </button>
              {RANK_ORDER.map((rk) => (
                <button
                  key={rk}
                  onClick={() => setRankFilter(rk)}
                  className={`rounded-[4px] px-2 py-1 text-xs font-medium cursor-pointer ${
                    rankFilter === rk ? 'bg-[#d4a853] text-[#12110f]' : 'bg-[#262421] text-[#aaa398]'
                  }`}
                >
                  {rk}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 max-h-[56vh] overflow-y-auto pr-1">
            {SYSTEMS.filter((s) => (genreFilter === 'all' || s.genre === genreFilter) && (rankFilter === 'all' || s.rank === rankFilter)).map((s) => (
              <div
                key={s.id}
                {...sysTipHandlers(buildSystemTooltip(s), `sys_enc_${s.id}`)}
                className={`rounded-[12px] border p-3.5 text-xs ${
                  s.id === char.systemId
                    ? 'border-[#d4a853]/60 bg-[#262421]'
                    : 'border-[rgba(239,233,222,0.08)] bg-[#1c1a18] hover:border-[rgba(239,233,222,0.16)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm" style={{ color: s.color }}>
                    {s.name}
                  </span>
                  <RankBadge rank={s.rank} />
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {s.buffChips.map((b, i) => (
                    <span key={i} className="rounded-[4px] bg-[#4cc38a]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#4cc38a]">
                      +{b}
                    </span>
                  ))}
                  {s.debuffs.length === 0 ? (
                    <span className="rounded-[4px] bg-[#262421] px-1.5 py-0.5 text-[11px] text-[#aaa398]">
                      0 debuff
                    </span>
                  ) : (
                    s.debuffs.map((d, i) => (
                      <span key={i} className="rounded-[4px] bg-[#e5484d]/10 px-1.5 py-0.5 text-[11px] text-[#f2a3a6]">
                        {d.label}
                      </span>
                    ))
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-[#8a847a]">
                  [Q] {s.activeSkillName} · {SKILL_MAP[s.signatureSkillId]?.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-4">
          {/* SYSTEM CHEAT ENGINE CONSOLE ("BÀN TAY VÀNG") */}
          <div className="rounded-[12px] border border-[#d4a853]/50 bg-[#1c1914] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d4a853]">
                  <Zap className="h-3.5 w-3.5" />
                  <span>Bảng Cheat Hệ Thống (Bàn Tay Vàng)</span>
                </div>
                <div className="mt-0.5 text-base font-bold text-[#efe9de]">{cheatCfg.cheatCodeName}</div>
              </div>
              <span className="rounded-[6px] border border-[#d4a853]/40 bg-[#d4a853]/15 px-2.5 py-1 text-xs font-bold text-[#fde68a]">
                {cheatCfg.cheatBadge}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#cfc6b6]">{cheatCfg.cheatSummary}</p>

            <div className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#141210] p-2.5 space-y-1">
              <div className="text-[11px] font-semibold text-[#aaa398]">Quy tắc sinh tồn Hardcore bị Hack:</div>
              {cheatCfg.rulesBroken.map((r, i) => (
                <div key={i} className="flex items-start gap-1.5 text-xs text-[#4cc38a]">
                  <span>✓</span>
                  <span>{r}</span>
                </div>
              ))}
            </div>

            {/* Active Cheat Charges / Buffs */}
            {((st.cheatHundredCritCharges ?? 0) > 0 ||
              (st.cheatGuaranteedCraftCharges ?? 0) > 0 ||
              (st.cheatExecuteCharges ?? 0) > 0 ||
              noHungerLeft > 0 ||
              isSleeping) && (
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num">
                {isSleeping && (
                  <span className="rounded-[6px] border border-[#d4a853]/50 bg-[#d4a853]/20 px-2 py-0.5 font-bold text-[#fde68a]">
                    🛌 Đang Nằm Ngủ (Zzz)
                  </span>
                )}
                {(st.cheatHundredCritCharges ?? 0) > 0 && (
                  <span className="rounded-[6px] border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2 py-0.5 font-bold text-[#fcd34d]">
                    💥 Hack Bách Bội: {st.cheatHundredCritCharges} lượt
                  </span>
                )}
                {(st.cheatGuaranteedCraftCharges ?? 0) > 0 && (
                  <span className="rounded-[6px] border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2 py-0.5 font-bold text-[#7dd3fc]">
                    ⚒️ Hack 100% Rèn: {st.cheatGuaranteedCraftCharges} lượt
                  </span>
                )}
                {(st.cheatExecuteCharges ?? 0) > 0 && (
                  <span className="rounded-[6px] border border-[#e5484d]/40 bg-[#e5484d]/15 px-2 py-0.5 font-bold text-[#fda4af]">
                    ⚔️ Nhất Đao / Bắt 100%: {st.cheatExecuteCharges} lượt
                  </span>
                )}
                {noHungerLeft > 0 && (
                  <span className="rounded-[6px] border border-[#4cc38a]/40 bg-[#4cc38a]/15 px-2 py-0.5 font-bold text-[#4cc38a]">
                    🛡️ Miễn Đói Khát: {noHungerLeft}s
                  </span>
                )}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                onClick={store.triggerSystemCheatAction}
                disabled={cheatCdLeft > 0}
                className="lg-btn-primary flex flex-col items-start gap-0.5 rounded-[10px] px-3.5 py-2.5 text-left disabled:opacity-45 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <Zap className="h-3.5 w-3.5" />
                  <span>{cheatCdLeft > 0 ? `Chờ hồi Cheat (${cheatCdLeft}s)` : cheatCfg.activeCheatLabel}</span>
                </span>
                <span className="text-[11px] font-normal opacity-85">{cheatCfg.activeCheatDesc}</span>
              </button>

              <button
                onClick={() => store.toggleSleepMode()}
                className={`flex flex-col items-start gap-0.5 rounded-[10px] border px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                  isSleeping
                    ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#fde68a]'
                    : 'border-[rgba(239,233,222,0.14)] bg-[#141210] text-[#efe9de] hover:border-[#d4a853]/50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <BedDouble className="h-3.5 w-3.5 text-[#d4a853]" />
                  <span>
                    {isSleeping
                      ? 'Zzz ĐANG NẰM NGỦ — Bấm Để Thức Dậy'
                      : cheatCfg.supportsOfflineSleep
                        ? '🛌 Bật Nằm Ngủ / Nằm Không Lên Cấp'
                        : '🛌 Bật Nghỉ Ngơi (Hồi Sinh Tồn)'}
                  </span>
                </span>
                <span className="text-[11px] text-[#aaa398]">
                  {cheatCfg.supportsOfflineSleep
                    ? `Hack +${cheatCfg.sleepExpPerMin} EXP/phút & +${cheatCfg.sleepGoldPerMin} LT/phút (Tắt game đi ngủ vẫn tính EXP thật!)`
                    : `Hồi nhanh HP / MP / Thể lực (+${Math.round(cheatCfg.sleepExpPerMin * 0.35)} EXP/phút khi offline)`}
                </span>
              </button>
            </div>
          </div>

          {/* System Mission */}
          <div className="lg-card rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-center justify-between font-medium">
                <span className="text-[#efe9de]">Nhiệm vụ hệ thống: {sysDef.missionLabel}</span>
                <span className="font-mono-num text-[#d4a853]">{missionProg}/{sysDef.missionTarget}</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-[4px] bg-[#12110f]">
                <div className="h-full bg-[#d4a853] transition-[width] duration-150" style={{ width: `${missionPct}%` }} />
              </div>
            </div>
            <button
              disabled={!missionDone}
              onClick={store.claimSystemMission}
              className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium disabled:opacity-35 cursor-pointer"
            >
              Nhận (+25 điểm)
            </button>
          </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
          {/* Status, Buffs, Debuffs & System Version Upgrade */}
          <div className="lg-card rounded-[12px] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RankBadge rank={sysDef.rank} size="md" />
                <span
                  className="rounded-[4px] px-2 py-0.5 text-xs font-medium"
                  style={{ backgroundColor: `${genreMeta.color}18`, color: genreMeta.color }}
                >
                  {genreMeta.label}
                </span>
                <span className="font-mono-num rounded-[4px] bg-[#262421] px-2 py-0.5 text-xs font-medium text-[#efe9de]">
                  Phiên bản v{ver}.0
                </span>
              </div>

              {sysDef.debuffs.length > 0 && (
                <button
                  disabled={ver >= 5}
                  onClick={store.upgradeSystemVersion}
                  className="lg-btn-primary font-mono-num rounded-[8px] px-3 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  {ver >= 5
                    ? 'Đã hóa giải 100% debuff'
                    : `Nâng cấp v${ver + 1}.0 (-25% debuff): ${nextVerPts} điểm + ${nextVerGold} LT + ${ver} đá`}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {sysDef.buffChips.map((b, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-[4px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 px-2.5 py-1 text-xs font-medium text-[#4cc38a]">
                  <Check className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>{b}</span>
                </span>
              ))}
              {sysDef.debuffs.length === 0 ? (
                <span className="rounded-[4px] border border-[rgba(239,233,222,0.1)] bg-[#262421] px-2.5 py-1 text-xs font-medium text-[#c4bdb2]">
                  Hệ thống cao cấp: 0 debuff
                </span>
              ) : (
                sysDef.debuffs.map((d, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-xs font-medium font-mono-num ${
                      debuffScale === 0
                        ? 'border-[rgba(239,233,222,0.08)] bg-[#161513] text-[#9c958a] line-through'
                        : 'border-[#e5484d]/35 bg-[#e5484d]/10 text-[#f2a3a6]'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>{d.label} ({Math.round(debuffScale * 100)}%)</span>
                  </span>
                ))
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-[8px] border border-[rgba(239,233,222,0.1)] bg-[#161513] p-3 text-[#c4bdb2]">
                <div className="font-semibold text-[#efe9de] mb-1">Nội tại hệ thống</div>
                <p className="leading-relaxed">{sysDef.passiveDesc}</p>
              </div>
              <div className="rounded-[8px] border border-[rgba(239,233,222,0.1)] bg-[#161513] p-3 text-[#c4bdb2]">
                <div className="font-semibold text-[#d4a853] mb-1 font-mono-num">
                  {(() => {
                    const prev = getSystemSkillPreview(char, derived);
                    return `[Z] ${sysDef.activeSkillName} (CD ${prev.cdTurns} lượt · ${prev.mpCost} MP · +${prev.healAmt} HP)`;
                  })()}
                </div>
                <p className="leading-relaxed">Gây sát thương toàn bộ mục tiêu và hồi lại 12% HP tối đa. Có hồi chiêu theo lượt trong giao tranh.</p>
              </div>
            </div>
          </div>
          </div>

          <div className="lg:col-span-12 space-y-4">

          {/* System-specific widgets */}
          {char.systemId === 'debt_curse' && (
            <div className="lg-card rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="text-sm font-medium text-[#f2a3a6] font-mono-num">
                  Dư nợ âm phủ: {(st.debtBalance ?? 0).toLocaleString()} LT
                </div>
                <p className="text-[#aaa398]">Vay 400 LT nhận +35 ATK; trả nợ nhận +20 Điểm hệ thống</p>
              </div>
              <div className="flex gap-2">
                <button onClick={store.borrowHellDebt} className="lg-btn-ghost rounded-[8px] px-4 py-2 font-medium text-[#f2a3a6] cursor-pointer">
                  Vay +400 LT
                </button>
                <button
                  disabled={(st.debtBalance ?? 0) <= 0}
                  onClick={store.repayHellDebt}
                  className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium disabled:opacity-35 cursor-pointer"
                >
                  Trả nợ (+20 điểm)
                </button>
              </div>
            </div>
          )}

          {(char.systemId === 'live_stream' || char.systemId === 'superstar') && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-sm font-medium text-[#efe9de] font-mono-num">Người xem: {st.viewers ?? 0}</div>
                <p className="text-[#aaa398]">Hạ quái để tăng người xem, quy đổi 1 người = 3 LT + Điểm hệ thống</p>
              </div>
              <button onClick={store.claimLivestreamDonate} className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium cursor-pointer">
                Rút thưởng
              </button>
            </div>
          )}

          {char.systemId === 'study_god' && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-sm font-medium text-[#efe9de]">Học bá đốn ngộ (30 MP)</div>
                <p className="text-[#aaa398]">Cộng +25 thuần thục cho cả 4 kỹ năng [1/2/3/4]</p>
              </div>
              <button onClick={store.useStudyInsight} className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium cursor-pointer">
                Giải đề
              </button>
            </div>
          )}

          {(char.systemId === 'cleaner' || char.systemId === 'scavenger') && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-sm font-medium text-[#efe9de]">Tái chế phế liệu (40 LT)</div>
                <p className="text-[#aaa398]">Đổi phế liệu lấy khoáng hiếm, đá ngộ đạo hoặc rương D</p>
              </div>
              <button onClick={store.scavengeScrap} className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium cursor-pointer">
                Tái chế
              </button>
            </div>
          )}

          {char.systemId === 'world_creator' && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between text-xs">
              <div>
                <div className="text-sm font-medium text-[#efe9de]">Sản lượng tiểu thế giới (45s)</div>
                <p className="text-[#aaa398]">Thu hoạch +240 LT, +1 Đá ngộ đạo và +1 Rương B</p>
              </div>
              <button onClick={store.claimWorldCreatorYield} className="lg-btn-primary rounded-[8px] px-4 py-2 font-medium cursor-pointer">
                Thu hoạch
              </button>
            </div>
          )}

          {char.systemId === 'signin' && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between">
              <div className="text-xs font-medium text-[#efe9de] font-mono-num">
                Điểm danh: {st.signInCount} lần · {st.signedZones.length} vùng đất
              </div>
              <button onClick={store.performSignIn} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                Điểm danh
              </button>
            </div>
          )}

          {char.systemId === 'devour' && (
            <div className="lg-card rounded-[12px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-[#efe9de] font-mono-num">
                  Tinh hồn: {st.devourEssence} (Đã nuốt {st.devourCount})
                </div>
                <button onClick={store.devourMonsterSouls} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                  Luyện hóa tinh hồn
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 max-h-48 overflow-y-auto">
                {char.inventory.map((it) => (
                  <div key={it.uid} className="flex items-center justify-between rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-2.5 text-xs">
                    <span className="truncate text-[#efe9de]">{it.name} x{it.quantity}</span>
                    <button onClick={() => store.devourItem(it.uid)} className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer">
                      Thôn phệ
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {char.systemId === 'gacha' && (
            <div className="lg-card rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-[#efe9de] font-mono-num">
                Vé quay: {st.gachaTickets} · Đã quay: {st.gachaSpins}
              </div>
              <div className="flex gap-2">
                <button onClick={() => store.spinSystemGacha(1)} className="lg-btn-ghost rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                  Quay x1
                </button>
                <button onClick={() => store.spinSystemGacha(10)} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                  Quay x10
                </button>
              </div>
            </div>
          )}

          {char.systemId === 'idle_max' && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between">
              <div className="text-xs font-medium text-[#efe9de] font-mono-num">Điểm tu vi treo máy: {st.idlePoints}</div>
              <button onClick={store.breakthroughIdle} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                Đột phá (tối thiểu 30)
              </button>
            </div>
          )}

          {char.systemId === 'life_sim' && (
            <div className="lg-card rounded-[12px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-[#efe9de] font-mono-num">Đã mô phỏng: {st.lifeSimCount} kiếp</div>
                <button onClick={store.triggerLifeSim} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                  Mô phỏng 10 năm (80 LT)
                </button>
              </div>
              {st.pendingLifeSim && (
                <div className="space-y-2 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-3">
                  <div className="space-y-1 text-xs text-[#aaa398]">
                    {st.pendingLifeSim.events.map((ev, i) => <div key={i}>{ev}</div>)}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {st.pendingLifeSim.rewards.map((rw) => (
                      <button key={rw.id} onClick={() => store.claimLifeSimReward(rw.id)} className="rounded-[8px] border border-[#d4a853]/45 bg-[#262421] p-2.5 text-left text-xs cursor-pointer">
                        <div className="font-medium text-[#d4a853]">{rw.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {char.systemId === 'god_choice' && (
            <div className="lg-card rounded-[12px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#d4a853]">Thần cấp lựa chọn</span>
                {!st.pendingGodChoice && (
                  <button onClick={store.triggerNewGodChoice} className="lg-btn-primary rounded-[8px] px-4 py-1.5 text-xs font-medium cursor-pointer">
                    Kích hoạt sự kiện
                  </button>
                )}
              </div>
              {st.pendingGodChoice && (
                <div className="space-y-2">
                  <p className="text-xs text-[#efe9de] font-medium">{st.pendingGodChoice.prompt}</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {st.pendingGodChoice.options.map((opt) => (
                      <button key={opt.id} onClick={() => store.chooseGodOption(opt.id)} className="lg-card rounded-[8px] p-2.5 text-left text-xs cursor-pointer">
                        <div className="text-[11px] font-medium text-[#aaa398]">{opt.risk}</div>
                        <div className="font-medium text-[#efe9de]">{opt.label}</div>
                        <div className="text-xs text-[#d4a853]">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {char.systemId === 'fate_dice' && (
            <div className="lg-card rounded-[12px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-[#efe9de] font-mono-num">Xúc xắc hiện tại: {st.lastDiceRoll} nút</div>
                <button onClick={store.rollFateDice} className="lg-btn-primary rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer">
                  Tung xúc xắc
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STAT_KEYS.map((k) => (
                  <button key={k} onClick={() => store.rerollStatCoinSystem(k)} className="lg-btn-ghost rounded-[6px] px-2.5 py-1 text-xs font-medium font-mono-num cursor-pointer">
                    Xu {STAT_META[k].short} ({char.baseStats[k]})
                  </button>
                ))}
              </div>
            </div>
          )}

          {char.systemId === 'chat_group' && (
            <div className="lg-card rounded-[12px] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#efe9de]">Vạn Giới Chat Group</span>
                <button onClick={store.refreshChatGroup} className="lg-btn-ghost rounded-[8px] px-3 py-1 text-xs font-medium cursor-pointer">
                  Làm mới
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {st.chatGroupFeed.map((entry) => (
                  <div key={entry.id} className="rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] p-2.5 text-xs">
                    <div className="font-medium text-[#d4a853]">{entry.sender}</div>
                    <p className="text-[#aaa398]">{entry.message}</p>
                    {entry.redEnvelope && (
                      <button
                        disabled={entry.redEnvelope.claimed}
                        onClick={() => store.claimChatGroupEnvelope(entry.id)}
                        className="lg-btn-primary mt-1.5 rounded-[6px] px-3 py-1 text-xs font-medium disabled:opacity-40 cursor-pointer"
                      >
                        {entry.redEnvelope.claimed ? 'Đã nhận' : `Nhận lì xì (${entry.redEnvelope.gold} LT)`}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {char.systemId === 'mutation' && (
            <div className="lg-card rounded-[12px] p-4 space-y-2.5">
              <div className="text-xs font-medium text-[#efe9de] font-mono-num">
                Đột biến: {st.mutationCharge}% · Sở hữu {st.mutations.length}
              </div>
              {st.pendingMutations && (
                <div className="grid gap-2 sm:grid-cols-3">
                  {st.pendingMutations.map((m) => (
                    <button key={m.id} onClick={() => store.pickMutationOption(m.id)} className="lg-card rounded-[8px] p-2.5 text-left text-xs cursor-pointer">
                      <div className="font-medium text-[#d4a853]">{m.name}</div>
                      <div className="text-[#aaa398]">{m.desc}</div>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {st.mutations.map((m, idx) => (
                  <span key={idx} className="rounded-[4px] border border-[rgba(239,233,222,0.12)] bg-[#262421] px-2 py-0.5 text-xs text-[#efe9de]">
                    {m.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {char.systemId === 'formation' && (
            <div className="lg-card rounded-[12px] p-4 flex gap-2">
              {(['heal', 'thunder', 'void'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => store.setActiveFormation(m)}
                  className={`rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer ${
                    st.activeFormation === m ? 'lg-btn-primary' : 'lg-btn-ghost text-[#aaa398]'
                  }`}
                >
                  {m === 'heal' ? 'Trận Hồi Linh' : m === 'thunder' ? 'Trận Cửu Lôi' : 'Trận Hư Không'}
                </button>
              ))}
            </div>
          )}

          {(char.systemId === 'merchant' || char.systemId === 'stock_god') && (
            <div className="lg-card rounded-[12px] p-4 grid gap-2 sm:grid-cols-3 text-xs">
              {[
                { idx: 0, label: '2x Thập Toàn Đại Bổ Đan', price: 90 },
                { idx: 1, label: '2x Thần Thú Bảo Châu', price: 160 },
                { idx: 2, label: '1x Trang Bị Cấp A/S', price: 240 },
              ].map((offer) => {
                const bought = st.secretShopBoughtIds.includes(`${st.secretShopSeed}_${offer.idx}`);
                return (
                  <button
                    key={offer.idx}
                    disabled={bought}
                    onClick={() => store.buySecretShopItem(offer.idx)}
                    className="rounded-[8px] border border-[rgba(239,233,222,0.1)] bg-[#161513] p-3 text-left disabled:opacity-40 cursor-pointer hover:bg-[#262421]"
                  >
                    <div className="font-medium text-[#efe9de]">{offer.label}</div>
                    <div className="font-mono-num text-[#d4a853] font-medium mt-1">{bought ? 'Đã mua' : `${offer.price} LT`}</div>
                  </button>
                );
              })}
            </div>
          )}

          {char.systemId === 'villain' && (
            <div className="lg-card rounded-[12px] p-4 space-y-2">
              <div className="text-xs font-medium text-[#f2a3a6] font-mono-num">Điểm oán niệm: {st.grievancePoints}</div>
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                {SKILLS.filter((s) => s.archetype === 'Cấm Thuật/Dị Năng' && !char.unlockedSkills.includes(s.id)).slice(0, 4).map((sk) => (
                  <button
                    key={sk.id}
                    onClick={() => store.buyVillainSkill(sk.id, 30)}
                    {...sysTipHandlers(buildSkillTooltip(sk, char, derived), `vil_sk_${sk.id}`)}
                    className="rounded-[8px] border border-[#e5484d]/30 bg-[#161513] p-2.5 text-left cursor-pointer hover:bg-[#262421]"
                  >
                    <div className="font-medium text-[#efe9de]">Đổi {sk.name} (30 oán niệm)</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(char.systemId === 'sci_tech' || char.systemId === 'mecha_pilot') && (
            <div className="lg-card rounded-[12px] p-4 flex items-center justify-between text-xs">
              <div className="font-medium text-[#efe9de] font-mono-num">Cấp pháo đài / cơ giáp: Lv.{st.turretLevel}</div>
              <button onClick={store.upgradeTurretSystem} className="lg-btn-primary font-mono-num rounded-[8px] px-4 py-2 font-medium cursor-pointer">
                Nâng cấp ({100 + st.turretLevel * 70} LT)
              </button>
            </div>
          )}
          </div>
        </div>
      )}
    </ModalShell>
  );
};
