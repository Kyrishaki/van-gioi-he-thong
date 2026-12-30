import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Coins,
  Compass,
  LogOut,
  Plus,
  RefreshCw,
  ScrollText,
  Shield,
  Skull,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import type { CharacterSummary } from '../../../shared/types';
import { SYSTEM_MAP } from '../../../shared/systems';
import { RACES } from '../../../shared/races';
import { getCharacterRank } from '../../../shared/ranks';
import { getRealmName } from '../../../shared/stats';
import { api } from '../api/http';
import { useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { PanelSkeleton } from './UiStates';

interface Props {
  onCreateNew: () => void;
}

export const CharacterSelect: React.FC<Props> = ({ onCreateNew }) => {
  const [list, setList] = useState<CharacterSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const authUser = useGameStore((s) => s.authUser);
  const setCharacter = useGameStore((s) => s.setCharacter);
  const logoutAccount = useGameStore((s) => s.logoutAccount);

  const loadList = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listCharacters();
      setList(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể tải danh sách nhân vật');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [authUser?.id]);

  const handleEnter = async (id: string) => {
    try {
      const res = await api.loadCharacter(id);
      setCharacter(res.character, res.unclaimedMailCount);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể vào game');
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteCharacter(id);
      setConfirmDeleteId(null);
      await loadList();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xóa nhân vật thất bại');
    } finally {
      setDeletingId(null);
    }
  };

  const maxSlots = authUser?.role === 'admin' ? 20 : 3;
  const atLimit = list.length >= maxSlots;

  return (
    <div className="lg-backdrop h-screen w-full overflow-y-auto px-6 py-8 pb-16">
      <div className="mx-auto max-w-5xl">
        {/* Top Account Bar */}
        <div className="sys-panel grimoire-frame mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[12px] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 text-[#b8b0a3]">
              <User className="h-4 w-4 stroke-[1.5] text-[#8a8275]" aria-hidden="true" />
              <span>Tài khoản</span>
              <span className="font-medium text-[#efe9de]">{authUser?.username}</span>
            </span>
            {authUser?.role === 'admin' && (
              <span className="inline-flex h-6 items-center gap-1 rounded-[4px] border border-[#d4a853]/35 bg-[#d4a853]/12 px-2 text-[11px] font-medium text-[#d4a853]">
                <Shield className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>Admin</span>
              </span>
            )}
            <span
              className={`font-mono-num inline-flex h-6 items-center rounded-[4px] border px-2 text-[11px] font-medium tabular-nums ${
                atLimit
                  ? 'border-[#e5484d]/35 bg-[#e5484d]/10 text-[#f2a3a6]'
                  : 'border-[#4cc38a]/35 bg-[#4cc38a]/10 text-[#7ed9ae]'
              }`}
            >
              {list.length} / {maxSlots} nhân vật
            </span>
          </div>

          <button
            type="button"
            onClick={logoutAccount}
            className="lg-btn-ghost inline-flex h-8 items-center gap-2 rounded-[8px] px-3 text-xs font-medium text-[#b8b0a3] hover:text-[#efe9de] cursor-pointer"
          >
            <LogOut className="h-4 w-4 stroke-[1.5] text-[#8a8275]" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>

        {/* Page Title & Actions */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-fantasy text-[36px] leading-[1.15] font-semibold tracking-tight text-[#efe9de]">
              Chọn nhân vật
            </h1>
            <p className="mt-2 text-sm text-[#b8b0a3]">
              Thế giới mở sinh tồn, thuần thục kỹ năng và chế độ một mạng sống
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadList}
              className="lg-btn-ghost inline-flex h-9 items-center gap-2 rounded-[8px] px-4 text-xs font-medium cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 stroke-[1.5] text-[#8a8275] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              disabled={atLimit}
              onClick={onCreateNew}
              className="lg-btn-primary inline-flex h-9 items-center gap-2 rounded-[8px] px-4 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              <span className="tabular-nums">
                {atLimit ? `Đã đủ ${maxSlots}/${maxSlots} ô` : 'Tạo nhân vật mới'}
              </span>
            </button>
          </div>
        </div>

        <div className="grimoire-divider my-6" aria-hidden="true" />

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2 rounded-[12px] border border-[#e5484d]/35 bg-[#e5484d]/10 p-4 text-sm text-[#f2a3a6]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {loading && list.length === 0 ? (
          <PanelSkeleton label="Đang tải danh sách nhân vật..." />
        ) : !loading && list.length === 0 ? (
          <div className="lg-card grimoire-frame rounded-[16px] p-12 text-center space-y-4">
            <div className="font-fantasy text-2xl font-semibold text-[#efe9de]">
              Tài khoản chưa có nhân vật
            </div>
            <p className="text-sm text-[#b8b0a3] max-w-md mx-auto">
              Bắt đầu tạo nhân vật để xác định xuất thân, tung{' '}
              <span className="font-mono-num tabular-nums text-[#efe9de]">80</span> đồng xu thuộc tính và thức tỉnh Hệ Thống
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onCreateNew}
                className="lg-btn-primary inline-flex h-10 items-center gap-2 rounded-[8px] px-5 text-sm font-medium cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>Tạo nhân vật mới</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => {
              const sys = SYSTEM_MAP[c.systemId];
              const race = c.raceId ? RACES[c.raceId] : undefined;
              const charRank = getCharacterRank(c.powerScore, c.level);
              const isConfirming = confirmDeleteId === c.id;

              return (
                <div
                  key={c.id}
                  className="lg-card flex flex-col justify-between rounded-[14px] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <RankBadge rank={charRank} size="xs" />
                          <h3 className="text-base font-medium text-[#efe9de] truncate">
                            {c.name}
                          </h3>
                        </div>
                        <p className="mt-1 font-mono-num text-xs text-[#b8b0a3] tabular-nums">
                          Cấp {c.level} · {getRealmName(c.level)}
                          {c.age ? ` · ${c.gender === 'female' ? 'Nữ' : 'Nam'}, ${c.age} tuổi` : ''}
                        </p>
                      </div>
                      <span className="font-mono-num inline-flex h-6 shrink-0 items-center rounded-[4px] border border-[#d4a853]/30 bg-[#d4a853]/10 px-2 text-xs font-medium text-[#d4a853] tabular-nums">
                        LC {c.powerScore.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-[#b8b0a3]">
                      {c.activeTitleName && (
                        <div className="flex items-center gap-2 text-[#d4a853]">
                          <Award className="h-4 w-4 shrink-0 stroke-[1.5]" aria-hidden="true" />
                          <span className="truncate">{c.activeTitleName}</span>
                        </div>
                      )}
                      {c.backgroundTitle && (
                        <div className="flex items-center gap-2">
                          <ScrollText
                            className="h-4 w-4 shrink-0 stroke-[1.5] text-[#8a8275]"
                            aria-hidden="true"
                          />
                          <span className="truncate">{c.backgroundTitle}</span>
                        </div>
                      )}
                      {race && (
                        <div className="flex items-center gap-2">
                          <User
                            className="h-4 w-4 shrink-0 stroke-[1.5] text-[#8a8275]"
                            aria-hidden="true"
                          />
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: race.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate font-medium text-[#efe9de]">{race.name}</span>
                        </div>
                      )}
                      {c.originName && (
                        <div className="flex items-center gap-2">
                          <BookOpen
                            className="h-4 w-4 shrink-0 stroke-[1.5] text-[#8a8275]"
                            aria-hidden="true"
                          />
                          <span className="truncate">{c.title ?? c.originName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#25211c] px-3 py-2 text-xs">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sys?.color ?? '#d4a853' }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#efe9de] truncate">
                        {sys?.name ?? c.systemId}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-[#b8b0a3] font-mono-num tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <Trophy
                          className="h-4 w-4 shrink-0 stroke-[1.5] text-[#8a8275]"
                          aria-hidden="true"
                        />
                        <span>
                          Elo {c.pvpRating} ({c.pvpWins}T/{c.pvpLosses}B)
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#d4a853]">
                        <Coins className="h-4 w-4 shrink-0 stroke-[1.5]" aria-hidden="true" />
                        <span>{c.gold.toLocaleString()} LT</span>
                      </span>
                    </div>

                    {c.adventurerRank && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-[#b8b0a3]">
                        <Compass
                          className="h-4 w-4 shrink-0 stroke-[1.5] text-[#4cc38a]"
                          aria-hidden="true"
                        />
                        <span>Mạo hiểm giả</span>
                        <RankBadge rank={c.adventurerRank} size="xs" />
                      </div>
                    )}

                    {c.isDead && (
                      <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#e5484d]/40 bg-[#e5484d]/10 px-3 py-2 text-xs font-medium text-[#f2a3a6]">
                        <Skull className="h-4 w-4 shrink-0 stroke-[1.5]" aria-hidden="true" />
                        <span className="truncate">Đã tử vong: {c.deathCause || 'Tử trận'}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-2">
                    {c.isDead && authUser?.role === 'admin' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminReviveCharacter(c.id);
                          await loadList();
                        }}
                        className="lg-btn-ghost inline-flex h-9 w-full items-center justify-center gap-2 rounded-[8px] px-4 text-xs font-medium text-[#d4a853] cursor-pointer"
                      >
                        <Shield className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        <span>Admin hồi sinh</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(c.isDead)}
                        onClick={() => handleEnter(c.id)}
                        className="lg-btn-primary inline-flex h-9 w-full items-center justify-center gap-2 rounded-[8px] px-4 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span>{c.isDead ? 'Đã tử vong vĩnh viễn' : 'Vào game'}</span>
                        {!c.isDead && <ArrowRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />}
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => handleDelete(c.id)}
                          className="h-8 flex-1 rounded-[8px] bg-[#e5484d] px-3 font-medium text-[#12100e] cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-2"
                        >
                          {deletingId === c.id ? 'Đang xóa' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="lg-btn-ghost h-8 rounded-[8px] px-3 text-xs text-[#b8b0a3] hover:text-[#efe9de] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-[8px] border border-[rgba(239,233,222,0.08)] px-3 text-xs font-medium text-[#8a8275] hover:border-[#e5484d]/35 hover:text-[#f2a3a6] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d4a853] focus-visible:outline-offset-2"
                      >
                        <Trash2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        <span>Xóa nhân vật</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
