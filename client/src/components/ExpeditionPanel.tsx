import { scaleActivityExp } from '../../../shared/leveling';
import React, { useCallback, useEffect, useState } from 'react';
import { inkOf } from '../utils/tone';
import {
  CheckCircle2,
  Compass,
  Crown,
  Gift,
  Heart,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Users,
  Wrench,
} from 'lucide-react';
import { COMBAT_CLASS_MAP } from '../../../shared/classes';
import { AI_COMPANION_PRESETS, EXPEDITIONS } from '../../../shared/expeditions';
import { PROFESSION_MAP } from '../../../shared/professions';
import type { ExpeditionRoomSummary } from '../../../shared/types';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';
import { EmptyStateCard, ErrorRetryBanner, PanelSkeleton } from './UiStates';

export const ExpeditionPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const pendingJoinId = useGameStore((s) => s.pendingJoinExpeditionId);
  const store = useGameStore();

  const [rooms, setRooms] = useState<ExpeditionRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<ExpeditionRoomSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedRewardText, setClaimedRewardText] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listExpeditions();
      setRooms(res.rooms);
      if (char) {
        const mine = res.rooms.find((r) => r.members.some((m) => m.charId === char.id));
        if (mine) setActiveRoom(mine);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách phòng Thám hiểm.');
    } finally {
      setLoading(false);
    }
  }, [char?.id]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  // Listen to real-time WebSocket updates for the active room
  useEffect(() => {
    const unsub = wsClient.subscribe((msg) => {
      if (msg.type === 'expedition:update') {
        setRooms((prev) => {
          const exists = prev.some((r) => r.id === msg.room.id);
          return exists ? prev.map((r) => (r.id === msg.room.id ? msg.room : r)) : [msg.room, ...prev];
        });
        setActiveRoom((cur) => {
          if (cur && cur.id === msg.room.id) return msg.room;
          if (char && msg.room.members.some((m) => m.charId === char.id)) return msg.room;
          return cur;
        });
      }
    });
    return unsub;
  }, [char?.id]);

  // Auto-join when clicking "Tham gia ngay" from global invite banner
  useEffect(() => {
    if (!pendingJoinId || !char) return;
    store.setPendingJoinExpeditionId(null);
    setBusy(true);
    api
      .joinExpedition(pendingJoinId, { charId: char.id, classId: char.classId ?? null })
      .then((res) => {
        setActiveRoom(res.room);
        setClaimedRewardText(null);
        store.pushToast('Đã gia nhập tổ đội', res.room.expeditionName, 'system');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Không thể tham gia phòng.');
      })
      .finally(() => setBusy(false));
  }, [pendingJoinId, char?.id]);

  if (!char) return null;

  const myClassDef = char.classId ? COMBAT_CLASS_MAP[char.classId] : null;
  const myMember = activeRoom?.members.find((m) => m.charId === char.id) ?? null;
  const isLeader = activeRoom?.leaderCharId === char.id;
  const alreadyClaimed = Boolean(activeRoom?.claimedBy.includes(char.id));

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Thám Hiểm Đội (Co-op 1–4 người)"
      subtitle="Phối hợp 6 Class chuyên biệt & 6 Nghề nghiệp vượt 3 chặng thử thách"
      accent="#b57a00"
    >
      <div className="space-y-3 text-xs">
        {error && <ErrorRetryBanner message={error} onRetry={loadRooms} />}

        {/* Current Class & Professions Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Shield className="h-4 w-4 text-gold-ink" />
            {myClassDef ? (
              <span
                className="rounded-sm border px-2 py-0.5 text-2xs font-semibold"
                style={{
                  borderColor: `${myClassDef.color}66`,
                  color: myClassDef.color,
                  backgroundColor: `${myClassDef.color}18`,
                }}
              >
                {myClassDef.name} · {myClassDef.roleLabel}
              </span>
            ) : (
              <span className="text-gold-ink">Chưa chọn Class chuyên biệt (chọn miễn phí lần đầu)</span>
            )}
            <span className="text-ink-3">
              · Nghề đã mở: <b className="text-ink">{(char.unlockedProfessions ?? []).length}/6</b>
            </span>
          </div>
          <button
            type="button"
            onClick={() => store.openProfessionsTab()}
            className="rounded-sm border border-gold/70 bg-well px-3 py-1 text-2xs font-medium text-gold-ink hover:bg-gold-wash cursor-pointer"
          >
            {myClassDef ? 'Xem / Đổi Class' : 'Chọn Class ngay'}
          </button>
        </div>

        {/* ACTIVE ROOM VIEW */}
        {activeRoom ? (
          <div className="space-y-3">
            {/* Room Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/40 bg-well px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <RankBadge rank={activeRoom.rank} size="sm" />
                <span className="text-sm font-semibold text-ink truncate">{activeRoom.expeditionName}</span>
                <span className="rounded bg-raise px-2 py-0.5 text-2xs text-gold-ink font-mono-num">
                  Chặng {activeRoom.stage}/{activeRoom.totalStages}
                </span>
                <span className="text-2xs text-ink-3">
                  {activeRoom.status === 'recruiting'
                    ? 'Đang tuyển đội'
                    : activeRoom.status === 'in_progress'
                      ? 'Đang giao tranh'
                      : activeRoom.status === 'completed'
                        ? 'Hoàn tất'
                        : 'Thất bại'}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await api.leaveExpedition(activeRoom.id, char.id);
                    setActiveRoom(null);
                    setClaimedRewardText(null);
                    await loadRooms();
                  })
                }
                className="inline-flex items-center gap-1 rounded-sm border border-cinnabar/40 bg-cinnabar-wash px-2.5 py-1 text-2xs text-cinnabar-ink hover:bg-cinnabar-wash cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Rời phòng</span>
              </button>
            </div>

            {/* Active Co-op Synergy Badges */}
            <div className="rounded-md border border-line bg-well p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <Sparkles className="h-3.5 w-3.5 text-gold-ink" />
                  <span>Cộng hưởng Tổ đội & Nghề nghiệp ({activeRoom.synergy.activeSynergies.length})</span>
                </span>
                <span className="font-mono-num text-2xs text-jade-ink">
                  +{activeRoom.synergy.atkBonusPct}% Công · -{activeRoom.synergy.defReductionPct}% ST · +{activeRoom.synergy.expBonusPct}% EXP · +{activeRoom.synergy.lootBonusPct + activeRoom.lootBonusRunPct}% Rơi đồ
                </span>
              </div>
              {activeRoom.synergy.activeSynergies.length === 0 ? (
                <div className="text-2xs text-ink-3">
                  Chọn Class hoặc mời thêm đồng đội / đồng hành AI để kích hoạt cộng hưởng đội hình.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeRoom.synergy.activeSynergies.map((sy) => (
                    <span
                      key={sy.id}
                      title={sy.desc}
                      className={`rounded-sm border px-2 py-0.5 text-2xs font-medium cursor-help ${
                        sy.source === 'class'
                          ? 'border-gold/40 bg-well text-gold-ink'
                          : 'border-jade/40 bg-jade-wash text-jade-ink'
                      }`}
                    >
                      {sy.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Party Roster (1-4 slots) */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {activeRoom.members.map((m) => {
                const cDef = m.classId ? COMBAT_CLASS_MAP[m.classId] : null;
                const hpPct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
                return (
                  <div
                    key={m.charId}
                    className={`rounded-md border p-2.5 space-y-1.5 ${
                      m.hp <= 0
                        ? 'border-cinnabar/40 bg-well opacity-75'
                        : m.charId === char.id
                          ? 'border-gold/70 bg-well'
                          : 'border-line bg-panel'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-ink truncate">
                        {m.name} {m.isAi && <span className="text-2xs text-ink-3">(AI)</span>}
                      </span>
                      <span className="font-mono-num text-2xs text-gold-ink">Lv.{m.level}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {cDef ? (
                        <span
                          className="rounded px-1.5 py-0.5 text-2xs font-medium"
                          style={{ color: inkOf(cDef.color), backgroundColor: `${cDef.color}20` }}
                        >
                          {cDef.name}
                        </span>
                      ) : (
                        <span className="rounded bg-raise px-1.5 py-0.5 text-2xs text-ink-3">Chưa chọn Class</span>
                      )}
                      {m.professions.slice(0, 2).map((pid) => (
                        <span key={pid} className="rounded bg-well px-1.5 py-0.5 text-2xs text-jade-ink">
                          {PROFESSION_MAP[pid]?.name.split(' ')[0] ?? pid}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex justify-between font-mono-num text-2xs">
                        <span className="text-ink-3">HP</span>
                        <span className="text-ink">{m.hp}/{m.maxHp}</span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-well overflow-hidden">
                        <div className="h-full bg-jade" style={{ width: `${hpPct}%` }} />
                      </div>
                    </div>
                    <div className="font-mono-num text-2xs text-ink-3">Đóng góp: {m.contribution.toLocaleString()}</div>
                  </div>
                );
              })}
            </div>

            {/* Recruiting Controls: Invite Online + Add AI Allies + Start */}
            {activeRoom.status === 'recruiting' && (
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-md border border-line bg-well p-3 space-y-2">
                  <div className="flex items-center justify-between font-semibold text-ink">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-jade-ink" />
                      <span>Mời người chơi online</span>
                    </span>
                  </div>
                  {onlinePlayers.filter((p) => p.charId !== char.id && !activeRoom.members.some((m) => m.charId === p.charId)).length === 0 ? (
                    <div className="text-2xs text-ink-3">Chưa có người chơi khác online. Bạn có thể thêm đồng hành AI bên cạnh.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {onlinePlayers
                        .filter((p) => p.charId !== char.id && !activeRoom.members.some((m) => m.charId === p.charId))
                        .map((p) => (
                          <button
                            key={p.charId}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(async () => {
                                await api.inviteExpedition(activeRoom.id, { charId: char.id, targetCharId: p.charId });
                                store.pushToast('Đã gửi lời mời', `Đã mời ${p.name} vào tổ đội`, 'system');
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-sm border border-jade/70 bg-jade-wash px-2.5 py-1 text-2xs text-jade-ink cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>{p.name} (Lv.{p.level})</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {isLeader && activeRoom.members.length < 4 && (
                  <div className="rounded-md border border-line bg-well p-3 space-y-2">
                    <div className="font-semibold text-ink">Bổ sung đồng hành AI (tối đa 4 người)</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AI_COMPANION_PRESETS.map((pr) => {
                        const already = activeRoom.members.some((m) => m.isAi && m.classId === pr.classId);
                        return (
                          <button
                            key={pr.presetId}
                            type="button"
                            disabled={busy || already}
                            onClick={() =>
                              runAction(async () => {
                                const res = await api.addExpeditionAlly(activeRoom.id, { charId: char.id, presetId: pr.presetId });
                                setActiveRoom(res.room);
                              })
                            }
                            className="rounded-sm border border-line bg-well px-2.5 py-1.5 text-left hover:border-gold/70 disabled:opacity-40 cursor-pointer"
                          >
                            <div className="font-medium text-ink">{pr.name}</div>
                            <div className="text-2xs text-ink-3">{pr.roleHint}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isLeader && (
                  <div className="lg:col-span-2 flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.startExpedition(activeRoom.id, char.id);
                          setActiveRoom(res.room);
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-md bg-gold px-5 py-2.5 text-xs font-semibold text-ink hover:brightness-105 cursor-pointer"
                    >
                      <Play className="h-4 w-4" />
                      <span>Xuất phát Chặng 1</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* In-Progress Combat Arena */}
            {activeRoom.status === 'in_progress' && (
              <div className="grid gap-3 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-md border border-gold/40 bg-well p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-2xs text-gold-ink font-medium">{activeRoom.stageName}</div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                        {activeRoom.enemyIsBoss && <Crown className="h-4 w-4 text-gold-ink" />}
                        <span>{activeRoom.enemyName}</span>
                      </div>
                    </div>
                    <span className="font-mono-num text-2xs text-cinnabar-ink">ATK {activeRoom.enemyAtk}</span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono-num text-2xs">
                      <span className="text-ink-3">HP mục tiêu</span>
                      <span className="text-ink">{activeRoom.enemyHp}/{activeRoom.enemyMaxHp}</span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-well overflow-hidden border border-cinnabar/40">
                      <div
                        className="h-full bg-cinnabar"
                        style={{ width: `${Math.max(0, Math.min(100, (activeRoom.enemyHp / Math.max(1, activeRoom.enemyMaxHp)) * 100))}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-2xs">
                    {activeRoom.armorBreakTurns > 0 && (
                      <span className="rounded border border-cinnabar/40 bg-cinnabar-wash px-2 py-0.5 text-cinnabar-ink">
                        Phá giáp ({activeRoom.armorBreakTurns}L)
                      </span>
                    )}
                    {activeRoom.partyShieldTurns > 0 && (
                      <span className="rounded border border-azure/40 bg-azure-wash px-2 py-0.5 text-azure-ink">
                        Khiên đội -45% ({activeRoom.partyShieldTurns}L)
                      </span>
                    )}
                    {activeRoom.bossWeakenedTurns > 0 && (
                      <span className="rounded border border-gold/40 bg-gold-wash px-2 py-0.5 text-gold-ink">
                        Yếu công -25% ({activeRoom.bossWeakenedTurns}L)
                      </span>
                    )}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3 pt-1">
                    <button
                      type="button"
                      disabled={busy || !myMember || myMember.hp <= 0}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.actExpedition(activeRoom.id, { charId: char.id, action: 'attack' });
                          setActiveRoom(res.room);
                        })
                      }
                      className="rounded-md border border-gold/70 bg-well p-2.5 text-left hover:bg-gold-wash disabled:opacity-40 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-ink">
                        <Swords className="h-3.5 w-3.5 text-gold-ink" />
                        <span>Tấn công</span>
                      </div>
                      <div className="mt-0.5 text-2xs text-ink-3">Đánh thường + phối công</div>
                    </button>

                    <button
                      type="button"
                      disabled={busy || !myMember || myMember.hp <= 0 || myMember.roleSkillCd > 0}
                      title={myClassDef?.roleSkillDesc ?? 'Kỹ năng vai trò đội hình'}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.actExpedition(activeRoom.id, { charId: char.id, action: 'role_skill' });
                          setActiveRoom(res.room);
                        })
                      }
                      className="rounded-md border border-azure/70 bg-azure-wash p-2.5 text-left hover:bg-azure-wash disabled:opacity-40 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-ink truncate">
                        <Shield className="h-3.5 w-3.5 text-azure-ink shrink-0" />
                        <span className="truncate">{myClassDef?.roleSkillName ?? 'Phá Giáp'}</span>
                      </div>
                      <div className="mt-0.5 text-2xs text-azure-ink">
                        {myMember && myMember.roleSkillCd > 0 ? `Hồi ${myMember.roleSkillCd} lượt` : 'Chiêu Class'}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={busy || !myMember || myMember.hp <= 0 || myMember.supplyCd > 0}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.actExpedition(activeRoom.id, { charId: char.id, action: 'supply_share' });
                          setActiveRoom(res.room);
                        })
                      }
                      className="rounded-md border border-jade/70 bg-jade-wash p-2.5 text-left hover:bg-jade-wash disabled:opacity-40 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-ink">
                        <Wrench className="h-3.5 w-3.5 text-jade-ink" />
                        <span>Tiếp tế nghề</span>
                      </div>
                      <div className="mt-0.5 text-2xs text-jade-ink">
                        {myMember && myMember.supplyCd > 0 ? `Hồi ${myMember.supplyCd} lượt` : 'Hồi máu / Buff toàn đội'}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Synced Combat Log */}
                <div className="lg:col-span-5 rounded-md border border-line bg-well p-3 space-y-2">
                  <div className="font-semibold text-ink">Diễn biến tổ đội</div>
                  <div className="max-h-[200px] overflow-y-auto space-y-1 pr-1 text-2xs text-ink-2">
                    {activeRoom.log.map((line, i) => (
                      <div key={i} className="rounded bg-well px-2 py-1">{line}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Completed / Reward Claim */}
            {activeRoom.status === 'completed' && (
              <div className="rounded-lg border border-jade/70 bg-jade-wash p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-jade-ink">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Vượt ải thành công!</span>
                  </div>
                  <div className="text-2xs text-ink-2">
                    {claimedRewardText ?? 'Nhận thưởng Linh Thạch, EXP, Rương và nguyên liệu nghề (đã cộng cộng hưởng đội).'}
                  </div>
                </div>
                {alreadyClaimed ? (
                  <span className="rounded-md border border-jade/40 bg-jade-wash px-3 py-1.5 font-semibold text-jade-ink">
                    Đã nhận thưởng
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        const res = await api.claimExpeditionReward(activeRoom.id, char.id);
                        store.applyExpeditionReward(res.reward);
                        setActiveRoom(res.room);
                        setClaimedRewardText(`+${res.reward.gold} LT · +${res.reward.exp} EXP · Rương ${res.reward.chestRank}`);
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-jade px-4 py-2 font-semibold text-white hover:brightness-105 cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    <span>Nhận Chiến Lợi Phẩm</span>
                  </button>
                )}
              </div>
            )}

            {activeRoom.status === 'failed' && (
              <div className="rounded-lg border border-cinnabar/70 bg-cinnabar-wash p-4 flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-cinnabar-ink font-medium">
                  <Heart className="h-4 w-4" />
                  <span>Toàn đội đã gục ngã. Rời phòng để hồi phục và chọn đội hình phù hợp hơn.</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* LOBBY VIEW */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-ink inline-flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-gold-ink" />
                <span>Chọn tuyến thám hiểm ({EXPEDITIONS.length})</span>
              </h3>
              <button
                type="button"
                onClick={loadRooms}
                className="inline-flex items-center gap-1 rounded-sm border border-line bg-panel px-2.5 py-1 text-2xs text-ink-2 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {EXPEDITIONS.map((ex) => {
                const locked = char.level < ex.minLevel;
                return (
                  <div
                    key={ex.id}
                    className={`rounded-md border p-3 flex flex-col justify-between gap-2.5 ${
                      locked
                        ? 'border-line bg-well opacity-65'
                        : 'border-line bg-panel'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <RankBadge rank={ex.rank} size="sm" />
                        <span className="font-mono-num text-2xs text-gold-ink">Lv.{ex.minLevel}+</span>
                      </div>
                      <div className="text-sm font-semibold text-ink">{ex.name}</div>
                      <div className="text-2xs text-ink-3 leading-snug">{ex.desc}</div>
                      <div className="font-mono-num text-2xs text-jade-ink pt-0.5">
                        +{ex.rewardGold} LT · +{scaleActivityExp(ex.rewardExp, char.level).toLocaleString()} EXP · Rương {ex.chestRank}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.createExpedition({
                            charId: char.id,
                            expeditionId: ex.id,
                            classId: char.classId ?? null,
                          });
                          setActiveRoom(res.room);
                          setClaimedRewardText(null);
                        })
                      }
                      className="w-full rounded-md bg-gold py-1.5 font-semibold text-ink hover:brightness-105 disabled:opacity-40 cursor-pointer"
                    >
                      {locked ? `Cần Lv.${ex.minLevel}` : 'Tạo phòng'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-ink">Phòng đang tuyển thành viên ({rooms.filter((r) => r.status === 'recruiting').length})</h3>
              {loading && rooms.length === 0 ? (
                <PanelSkeleton compact label="Đang tải danh sách phòng..." />
              ) : rooms.filter((r) => r.status === 'recruiting').length === 0 ? (
                <EmptyStateCard
                  title="Chưa có phòng nào đang mở"
                  description="Tạo phòng ở phía trên để mời người chơi online hoặc đi cùng đồng hành AI."
                />
              ) : (
                <div className="space-y-2">
                  {rooms
                    .filter((r) => r.status === 'recruiting')
                    .map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel px-3.5 py-2.5"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 font-semibold text-ink">
                            <RankBadge rank={r.rank} size="sm" />
                            <span>{r.expeditionName}</span>
                            <span className="font-mono-num text-2xs text-ink-3">
                              ({r.members.length}/4 · {ZONES[r.zoneId]?.name ?? r.zoneId})
                            </span>
                          </div>
                          <div className="text-2xs text-ink-3">
                            Đội hình: {r.members.map((m) => `${m.name}${m.classId ? ` [${COMBAT_CLASS_MAP[m.classId].name}]` : ''}`).join(' · ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy || r.members.length >= 4 || char.level < r.minLevel}
                          onClick={() =>
                            runAction(async () => {
                              const res = await api.joinExpedition(r.id, { charId: char.id, classId: char.classId ?? null });
                              setActiveRoom(res.room);
                            })
                          }
                          className="rounded-md border border-jade/70 bg-jade-wash px-3.5 py-1.5 font-medium text-jade-ink disabled:opacity-40 cursor-pointer"
                        >
                          Tham gia
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
