import React, { useState } from 'react';
import { Award, CheckCircle2, ScrollText, Shield } from 'lucide-react';
import {
  ADVENTURER_RANK_THRESHOLDS,
  createInitialAdventurerState,
  getPeriodKeys,
  GUILD_QUESTS,
  QUEST_NPC_MAP,
  QUEST_NPCS,
} from '../../../shared/quests';
import { createStaticItem, LIFE_ARTIFACT_IDS, STATIC_ITEMS } from '../../../shared/items';
import { scaleStrictGoldReward } from '../../../shared/economyConfig';
import { RANK_META, RANK_ORDER } from '../../../shared/ranks';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { sfx } from '../audio/sfx';
import { sysTipHandlers } from './SystemTooltip';
import {
  createInitialHiddenQuestState,
  createInitialTutorialState,
  HIDDEN_QUESTS,
  TUTORIAL_QUESTS,
} from '../../../shared/progression';
import { TITLE_MAP } from '../../../shared/titles';
import { buildTitleTooltip } from '../utils/tooltipBuilders';

type GuildTab = 'tutorial' | 'hidden' | 'daily' | 'monthly' | 'one_time' | 'npcs' | 'artifacts';

export const AdventurerGuildPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const showFull = useShowFullDetails();

  const [tab, setTab] = useState<GuildTab>(() => {
    const tut = useGameStore.getState().character?.tutorial;
    return (tut?.claimedIds.length ?? 0) < TUTORIAL_QUESTS.length ? 'tutorial' : 'daily';
  });
  const [selectedNpcId, setSelectedNpcId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'ready' | 'done'>('all');

  if (!char || !derived) return null;

  const adv = char.adventurer ?? createInitialAdventurerState();
  const { dailyKey, monthlyKey } = getPeriodKeys(Date.now());
  const curRank = adv.rank ?? 'F';
  const curIdx = RANK_ORDER.indexOf(curRank);
  const nextRank = curIdx < RANK_ORDER.length - 1 ? RANK_ORDER[curIdx + 1] : null;
  const nextThreshold = nextRank ? ADVENTURER_RANK_THRESHOLDS[nextRank] : ADVENTURER_RANK_THRESHOLDS.SSS;
  const curThreshold = ADVENTURER_RANK_THRESHOLDS[curRank];
  const progressPct = nextRank
    ? Math.min(100, Math.round(((adv.points - curThreshold) / Math.max(1, nextThreshold - curThreshold)) * 100))
    : 100;

  const dailyDoneSet = new Set(adv.lastDailyKey === dailyKey ? adv.dailyCompletedIds : []);
  const monthlyDoneSet = new Set(adv.lastMonthlyKey === monthlyKey ? adv.monthlyCompletedIds : []);
  const oneTimeDoneSet = new Set(adv.oneTimeCompletedIds ?? []);

  const filteredQuests = GUILD_QUESTS.filter((q) => {
    if (tab === 'daily' && q.frequency !== 'daily') return false;
    if (tab === 'monthly' && q.frequency !== 'monthly') return false;
    if (tab === 'one_time' && q.frequency !== 'one_time') return false;
    if (selectedNpcId !== 'all' && q.npcId !== selectedNpcId) return false;
    if (statusFilter !== 'all') {
      const periodKey = q.frequency === 'daily' ? dailyKey : q.frequency === 'monthly' ? monthlyKey : 'once';
      const active = (adv.activeQuests ?? []).find(
        (aq) => aq.questId === q.id && aq.periodKey === periodKey && !aq.claimed
      );
      const isClaimed =
        (q.frequency === 'daily' && dailyDoneSet.has(q.id)) ||
        (q.frequency === 'monthly' && monthlyDoneSet.has(q.id)) ||
        (q.frequency === 'one_time' && oneTimeDoneSet.has(q.id));
      if (statusFilter === 'done' && !isClaimed) return false;
      if (statusFilter === 'ready' && !(active?.completed && !isClaimed)) return false;
      if (statusFilter === 'active' && !(active && !active.completed && !isClaimed)) return false;
    }
    return true;
  });

  const artifactTotalCount = LIFE_ARTIFACT_IDS.reduce(
    (sum, id) => sum + store.countTemplateInInventory(id),
    0
  );

  return (
    <ModalShell
      title="Công Hội Mạo Hiểm Giả & NPC Ủy Thác"
      subtitle={`Thành tích: ${adv.points} điểm • Hạng ${curRank} • Hoàn thành ${adv.completedCount} nhiệm vụ`}
      accent="#34d399"
    >
      {/* Registration / Adventurer Card Banner */}
      {!adv.registered ? (
        <div className="mb-4 rounded-2xl border-2 border-emerald-400/60 bg-emerald-950/30 p-5 text-center space-y-3">
          <div className="text-3xl">📜</div>
          <h3 className="text-lg font-black text-emerald-200">
            Đăng Ký Thẻ Mạo Hiểm Giả Công Hội Vạn Giới
          </h3>
          <p className="mx-auto max-w-xl text-xs text-slate-300">
            Mọi người chơi muốn nhận nhiệm vụ Ngày, nhiệm vụ Tháng, hay ủy thác Săn Boss 1 lần đều phải đăng ký thành viên Công Hội. Điểm thành tích giúp thăng cấp bậc Mạo Hiểm Giả (F → SSS) và kiếm Bảo Vật Hồi Sinh!
          </p>
          <button
            onClick={store.registerAdventurerGuild}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-2.5 text-sm font-black text-slate-950 shadow-lg cursor-pointer hover:brightness-110"
          >
            <ScrollText className="h-4 w-4" /> Ký Khế Ước Gia Nhập Công Hội (Miễn Phí)
          </button>
        </div>
      ) : (
        <div className="mb-4 grid gap-3 sm:grid-cols-12 rounded-2xl border border-emerald-500/40 bg-slate-950 p-3.5 text-xs">
          <div className="sm:col-span-7 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <RankBadge rank={curRank} size="md" />
              <span className="text-sm font-black text-white">
                Mạo Hiểm Giả {char.name}
              </span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                ✓ Đã Đăng Ký
              </span>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] font-bold">
                <span className="text-cyan-300">
                  Thành tích: {adv.points.toLocaleString()} điểm • Hoàn thành {adv.completedCount} NV
                </span>
                <span className="text-amber-300">
                  {nextRank ? `Mốc ${nextRank}: ${nextThreshold}đ` : 'ĐẠT ĐỈNH SSS'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="sm:col-span-5 flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-rose-300">💀 Chế Độ 1 Mạng Sống</span>
              <span className="font-extrabold text-amber-300">
                🛡️ Bảo Vật Hộ Mệnh: {artifactTotalCount}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-slate-400">
              {artifactTotalCount > 0
                ? 'Bạn đang có Bùa Thế Mạng / Bảo Vật Hồi Sinh trong túi đồ — sẽ tự kích hoạt bảo vệ khi cận tử hoặc HP chạm 0!'
                : 'Cẩn thận! Không còn Bảo Vật Hồi Sinh: chết là mất nhân vật vĩnh viễn!'}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tutorial', label: `Tân thủ (${(char.tutorial?.claimedIds.length ?? 0)}/${TUTORIAL_QUESTS.length})` },
            { id: 'hidden', label: `Nhiệm vụ ẩn (${(char.hiddenQuests?.discoveredIds.length ?? 0)}/${HIDDEN_QUESTS.length})` },
            { id: 'daily', label: 'Hàng ngày (6)' },
            { id: 'monthly', label: 'Hàng tháng (5)' },
            { id: 'one_time', label: 'Ủy thác / Boss (7)' },
            { id: 'npcs', label: 'NPC giao việc (6)' },
            { id: 'artifacts', label: 'Bảo vật hộ mệnh' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as GuildTab)}
              className={`rounded-[8px] border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id
                  ? 'border-[#d4a853] bg-[#241f15] text-[#f0cb78]'
                  : 'border-[rgba(244,242,238,0.1)] bg-[#19191d] text-[#d6cfc3] hover:text-[#f5f2eb]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(tab === 'daily' || tab === 'monthly' || tab === 'one_time') && (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Lọc trạng thái nhiệm vụ"
              className="lg-input rounded-[8px] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="active">Đang làm</option>
              <option value="ready">Sẵn sàng nhận</option>
              <option value="done">Đã hoàn thành</option>
            </select>
            <select
              value={selectedNpcId}
              onChange={(e) => setSelectedNpcId(e.target.value)}
              aria-label="Lọc theo NPC"
              className="lg-input rounded-[8px] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Tất cả NPC</option>
              {QUEST_NPCS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* QUEST LIST TABS */}
      {(tab === 'daily' || tab === 'monthly' || tab === 'one_time') && (
        <div className="grid gap-2.5 sm:grid-cols-2 max-h-[50vh] overflow-y-auto pr-1 text-xs">
          {filteredQuests.length === 0 ? (
            <div className="col-span-full rounded-[10px] border border-dashed border-[rgba(244,242,238,0.14)] bg-[#141417] p-6 text-center text-xs text-[#b0a89b]">
              Không có nhiệm vụ nào khớp bộ lọc hiện tại.
            </div>
          ) : filteredQuests.map((q) => {
            const npc = QUEST_NPC_MAP[q.npcId];
            const periodKey = q.frequency === 'daily' ? dailyKey : q.frequency === 'monthly' ? monthlyKey : 'once';
            const active = (adv.activeQuests ?? []).find(
              (aq) => aq.questId === q.id && aq.periodKey === periodKey && !aq.claimed
            );
            const isClaimed =
              (q.frequency === 'daily' && dailyDoneSet.has(q.id)) ||
              (q.frequency === 'monthly' && monthlyDoneSet.has(q.id)) ||
              (q.frequency === 'one_time' && oneTimeDoneSet.has(q.id));

            return (
              <div
                key={q.id}
                {...sysTipHandlers(
                  {
                    category: 'NHIỆM VỤ CÔNG HỘI',
                    title: q.title,
                    subtitle: npc ? `Phát bởi: ${npc.icon} ${npc.name}` : undefined,
                    badge: `Hạng ${q.rank}`,
                    badgeColor: RANK_META[q.rank]?.color,
                    accentColor: npc?.color ?? '#38bdf8',
                    description: q.desc,
                    bullets: [
                      { label: 'Mục tiêu', value: `${active?.progress ?? 0} / ${q.target}`, color: '#fbbf24' },
                      {
                        label: 'Phần thưởng',
                        value: `+${scaleStrictGoldReward(q.rewardGold, 'quest')} LT • +${q.rewardExp} EXP • +${q.rewardAdvPoints} Thành Tích`,
                        color: '#4ade80',
                      },
                    ],
                  },
                  `quest_${q.id}`
                )}
                className={`flex flex-col justify-between rounded-2xl border p-3 ${
                  isClaimed
                    ? 'border-slate-800 bg-slate-950/60 opacity-65'
                    : active?.completed
                      ? 'border-amber-400 bg-amber-950/25'
                      : 'border-slate-800 bg-slate-950'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-white flex items-center gap-1.5">
                      <RankBadge rank={q.rank} size="sm" />
                      <span>{q.title}</span>
                    </span>
                    <span className="text-[10px] font-bold text-emerald-300">+{q.rewardAdvPoints} Thành Tích</span>
                  </div>

                  {npc && (
                    <div className="mt-1 text-[10px] font-bold" style={{ color: npc.color }}>
                      {npc.icon} Phát bởi: {npc.name}
                    </div>
                  )}
                  <p className="mt-1 text-[11px] text-slate-300 leading-snug">{q.desc}</p>

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-yellow-300">+{scaleStrictGoldReward(q.rewardGold, 'quest')} LT</span>
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">+{q.rewardExp} EXP</span>
                    {(q.rewardItemIds ?? []).map((rw) => (
                      <span key={rw.id} className="rounded bg-purple-500/15 px-1.5 py-0.5 text-purple-200">
                        {STATIC_ITEMS[rw.id]?.icon} {rw.qty}x {STATIC_ITEMS[rw.id]?.name ?? rw.id}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3">
                  {isClaimed ? (
                    <div className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-1.5 font-extrabold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Đã Hoàn Thành & Nhận Thưởng
                    </div>
                  ) : active ? (
                    active.completed ? (
                      <button
                        onClick={() => store.claimGuildQuest(q.id)}
                        className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-1.5 font-black text-slate-950 cursor-pointer"
                      >
                        🎁 Trả Nhiệm Vụ ({active.progress}/{q.target})
                      </button>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-cyan-300">
                          <span>Đang thực hiện</span>
                          <span>
                            {active.progress}/{q.target}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-cyan-400"
                            style={{ width: `${Math.min(100, Math.round((active.progress / q.target) * 100))}%` }}
                          />
                        </div>
                      </div>
                    )
                  ) : (
                    <button
                      disabled={!adv.registered}
                      onClick={() => store.acceptGuildQuest(q.id)}
                      className="w-full rounded-xl border border-emerald-400/60 bg-emerald-500/15 py-1.5 font-extrabold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer"
                    >
                      {adv.registered ? '📜 Nhận Nhiệm Vụ' : 'Đăng ký Công Hội trước'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: 6 QUEST NPCS */}
      {tab === 'npcs' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {QUEST_NPCS.map((n) => (
            <div key={n.id} className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl border text-xl"
                  style={{ borderColor: `${n.color}66`, backgroundColor: `${n.color}18` }}
                >
                  {n.icon}
                </div>
                <div>
                  <div className="font-extrabold text-sm" style={{ color: n.color }}>
                    {n.name}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400">{n.title}</div>
                </div>
              </div>
              <p className="text-[11px] text-slate-300">{n.desc}</p>
              <button
                onClick={() => {
                  setSelectedNpcId(n.id);
                  setTab('daily');
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-1.5 font-bold text-cyan-300 hover:border-cyan-400 cursor-pointer"
              >
                Xem Ủy Thác Của {n.name}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: LIFE-SAVING & REVIVAL ARTIFACTS EXCHANGE */}
      {tab === 'artifacts' && (
        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 p-3 font-bold text-rose-200">
            🛡️ Vì mỗi nhân vật chỉ có <span className="text-amber-300">1 MẠNG SỐNG DUY NHẤT</span>, hãy luôn mang theo Bảo Vật Hộ Mệnh (kích hoạt khi HP ≤ 20–25%) hoặc Bảo Vật Hồi Sinh (tự hồi sinh khi HP chạm 0)!
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LIFE_ARTIFACT_IDS.map((id) => {
              const def = STATIC_ITEMS[id];
              if (!def) return null;
              const owned = store.countTemplateInInventory(id);
              const price = Math.max(50, Math.round(def.basePrice * derived.tradeBuyMult));
              const isRevive = Boolean(def.effect?.reviveHpPct);
              return (
                <div key={id} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-white flex items-center gap-1.5">
                        <RankBadge rank={RANK_META[def.rarity === 'mythic' ? 'SSS' : def.rarity === 'legendary' ? 'S' : def.rarity === 'epic' ? 'B' : 'D'].tier} size="sm" />
                        <span>
                          {def.icon} {def.name}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-emerald-300">Có x{owned}</span>
                    </div>
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-black ${
                          isRevive ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        {isRevive ? <Award className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                        {isRevive ? 'HỒI SINH KHI CHẾT' : 'BẢO VỆ CẬN TỬ'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-300">{def.description}</p>
                  </div>
                  <button
                    disabled={char.gold < price}
                    onClick={() => {
                      if (!store.spendGold(price, `Mua ${def.name}`)) return;
                      store.addItemToInventory(createStaticItem(id, 1));
                      sfx.playTrade();
                      store.pushToast('Mua Bảo Vật Thành Công!', `Đã cất [${def.name}] vào túi đồ.`, 'loot');
                    }}
                    className="mt-3 rounded-xl bg-amber-400 py-1.5 font-black text-slate-950 disabled:opacity-40 cursor-pointer"
                  >
                    Mua Bảo Vật ({price.toLocaleString()} LT)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: BEGINNER TUTORIAL QUESTS */}
      {tab === 'tutorial' && (() => {
        const tut = char.tutorial ?? createInitialTutorialState();
        const doneSet = new Set(tut.completedIds);
        const claimedSet = new Set(tut.claimedIds);
        return (
          <div className="space-y-3 text-xs">
            <div className="lg-card rounded-2xl p-3.5 text-slate-200">
              <b>🎓 Lộ Trình Tân Thủ Vạn Giới (8 Bước):</b> Làm lần lượt hoặc tùy ý để làm quen toàn bộ chiến đấu, nghề nghiệp, sinh tồn, chợ và mở khóa danh hiệu khởi đầu.
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {TUTORIAL_QUESTS.map((tq) => {
                const done = doneSet.has(tq.id);
                const claimed = claimedSet.has(tq.id);
                const tDef = tq.rewardTitleId ? TITLE_MAP[tq.rewardTitleId] : null;
                return (
                  <div
                    key={tq.id}
                    className={`lg-card rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${
                      claimed ? 'opacity-65' : done ? '!border-amber-300/60 bg-amber-300/10' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white text-sm">
                          Bước {tq.step}: {tq.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            claimed
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : done
                                ? 'bg-amber-400/25 text-amber-200'
                                : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {claimed ? '✓ Đã Nhận' : done ? 'Sẵn Sàng Nhận!' : 'Đang Thực Hiện'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300 leading-snug">{tq.desc}</p>
                      <div className="mt-1.5 text-[10px] text-amber-200/90">💡 Mẹo: {tq.guideHint}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-yellow-200">+{scaleStrictGoldReward(tq.rewardGold, 'quest')} LT</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">+{tq.rewardExp} EXP</span>
                        {tq.rewardSkillPoints && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">+{tq.rewardSkillPoints} SP</span>
                        )}
                        {tDef && (
                          <span
                            {...sysTipHandlers(buildTitleTooltip(tDef, false, false), `tut_tl_${tDef.id}`)}
                            className="rounded bg-purple-500/20 px-1.5 py-0.5 text-purple-200 cursor-help"
                          >
                            🏅 {tDef.name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {!done && !claimed && tq.quickModal && (
                        <button
                          onClick={() => store.setActiveModal(tq.quickModal!)}
                          className="lg-btn-ghost flex-1 rounded-xl py-1.5 text-[11px] font-semibold cursor-pointer"
                        >
                          Mở Tính Năng →
                        </button>
                      )}
                      {done && !claimed && (
                        <button
                          onClick={() => store.claimTutorialReward(tq.id)}
                          className="lg-btn-primary flex-1 rounded-xl py-1.5 text-[11px] font-bold cursor-pointer"
                        >
                          🎁 Nhận Thưởng Tân Thủ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* TAB: HIDDEN QUESTS */}
      {tab === 'hidden' && (() => {
        const hs = char.hiddenQuests ?? createInitialHiddenQuestState();
        const discSet = new Set(hs.discoveredIds);
        const claimedSet = new Set(hs.claimedIds);
        return (
          <div className="space-y-3 text-xs">
            <div className="lg-card rounded-2xl p-3.5 text-slate-200">
              <b>🕵️ Nhiệm Vụ Ẩn Vạn Giới (10 Bí Mật):</b> Khám phá tự nhiên trong quá trình chơi (săn đêm, thoát chết, chợ đen, viếng mộ bia, đại phú hào...). Mỗi nhiệm vụ ẩn mở khóa một <b>Danh Hiệu đặc biệt</b>!
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {HIDDEN_QUESTS.map((hq) => {
                const discovered = discSet.has(hq.id);
                const claimed = claimedSet.has(hq.id);
                const tDef = TITLE_MAP[hq.rewardTitleId];
                return (
                  <div
                    key={hq.id}
                    className={`lg-card rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${
                      claimed
                        ? 'opacity-70'
                        : discovered
                          ? '!border-amber-300/60 bg-amber-300/10'
                          : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-white flex items-center gap-1.5">
                          <RankBadge rank={hq.rank} size="sm" />
                          <span>{discovered ? hq.title : '??? Bí Ẩn Chưa Khai Mở'}</span>
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {claimed ? '✓ Đã Nhận' : discovered ? '✨ Đã Khai Mở!' : 'Ẩn'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-300 italic">
                        {discovered ? hq.desc : `Manh mối: “${hq.riddleHint}”`}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-yellow-200">+{scaleStrictGoldReward(hq.rewardGold, 'quest')} LT</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">+{hq.rewardExp} EXP</span>
                        {tDef && (
                          <span
                            {...sysTipHandlers(buildTitleTooltip(tDef, claimed, char.activeTitleId === tDef.id), `hq_tl_${hq.id}`)}
                            className="rounded border border-amber-300/35 bg-amber-300/15 px-1.5 py-0.5 text-amber-200 cursor-help"
                          >
                            🏅 Danh hiệu: {discovered ? tDef.name : '???'}
                          </span>
                        )}
                      </div>
                    </div>
                    {discovered && !claimed && (
                      <button
                        onClick={() => store.claimHiddenQuestReward(hq.id)}
                        className="lg-btn-primary w-full rounded-xl py-1.5 text-[11px] font-bold cursor-pointer"
                      >
                        🎁 Nhận Thưởng & Mở Danh Hiệu
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </ModalShell>
  );
};
