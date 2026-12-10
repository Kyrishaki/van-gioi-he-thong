import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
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
import { getRealmName } from '../../../shared/stats';
import { api } from '../api/http';
import { useGameStore } from '../store/useGameStore';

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
        <div className="sys-panel mb-8 flex flex-wrap items-center justify-between gap-3 rounded-[12px] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 text-[#aaa398]">
              <User className="h-4 w-4 stroke-[1.5] text-[#8a847a]" />
              <span>Tài khoản</span>
              <span className="font-medium text-[#efe9de]">{authUser?.username}</span>
            </span>
            {authUser?.role === 'admin' && (
              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#d4a853]/35 bg-[#d4a853]/10 px-2 py-0.5 text-[11px] font-medium text-[#d4a853]">
                <Shield className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Admin</span>
              </span>
            )}
            <span
              className={`font-mono-num rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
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
            className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#aaa398] hover:text-[#efe9de] cursor-pointer"
          >
            <LogOut className="h-4 w-4 stroke-[1.5] text-[#8a847a]" />
            <span>Đăng xuất</span>
          </button>
        </div>

        {/* Page Title & Actions */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(239,233,222,0.08)] pb-6">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight text-[#efe9de]">
              Chọn nhân vật
            </h1>
            <p className="mt-1.5 text-sm text-[#aaa398]">
              Thế giới mở sinh tồn, thuần thục kỹ năng và chế độ một mạng sống
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={loadList}
              className="lg-btn-ghost inline-flex items-center gap-2 rounded-[8px] px-4 py-2 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 stroke-[1.5] text-[#8a847a] ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
            <button
              disabled={atLimit}
              onClick={onCreateNew}
              className="lg-btn-primary inline-flex items-center gap-2 rounded-[8px] px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" />
              <span>{atLimit ? `Đã đủ ${maxSlots}/${maxSlots} ô` : 'Tạo nhân vật mới'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-[12px] border border-[#e5484d]/35 bg-[#e5484d]/10 p-4 text-sm text-[#f2a3a6]">
            {error}
          </div>
        )}

        {!loading && list.length === 0 ? (
          <div className="lg-card rounded-[16px] p-12 text-center space-y-2">
            <div className="text-base font-medium text-[#efe9de]">Tài khoản chưa có nhân vật</div>
            <p className="text-sm text-[#aaa398]">
              Nhấn Tạo nhân vật mới để xác định xuất thân, tung 80 đồng xu thuộc tính và thức tỉnh Hệ Thống
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => {
              const sys = SYSTEM_MAP[c.systemId];
              const isConfirming = confirmDeleteId === c.id;
              return (
                <div
                  key={c.id}
                  className="lg-card flex flex-col justify-between rounded-[14px] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-medium text-[#efe9de] truncate">{c.name}</h3>
                        <p className="mt-0.5 font-mono-num text-xs text-[#aaa398]">
                          Cấp {c.level} · {getRealmName(c.level)}
                          {c.age ? ` · ${c.gender === 'female' ? 'Nữ' : 'Nam'}, ${c.age} tuổi` : ''}
                        </p>
                      </div>
                      <span className="font-mono-num shrink-0 rounded-[4px] border border-[#d4a853]/30 bg-[#d4a853]/10 px-2 py-0.5 text-xs font-medium text-[#d4a853]">
                        LC {c.powerScore.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-[#aaa398]">
                      {c.activeTitleName && (
                        <div className="flex items-center gap-2 text-[#d4a853]">
                          <Award className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                          <span className="truncate">{c.activeTitleName}</span>
                        </div>
                      )}
                      {c.backgroundTitle && (
                        <div className="flex items-center gap-2">
                          <ScrollText className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[#8a847a]" />
                          <span className="truncate">{c.backgroundTitle}</span>
                        </div>
                      )}
                      {c.raceId && RACES[c.raceId] && (
                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[#8a847a]" />
                          <span className="truncate font-medium" style={{ color: RACES[c.raceId].color }}>
                            {RACES[c.raceId].name}
                          </span>
                        </div>
                      )}
                      {c.originName && (
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-[#8a847a]" />
                          <span className="truncate">{c.title ?? c.originName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#262421] px-3 py-2 text-xs">
                      <div className="font-medium truncate" style={{ color: sys?.color ?? '#efe9de' }}>
                        {sys?.name ?? c.systemId}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-[#aaa398] font-mono-num">
                      <span className="inline-flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
                        <span>
                          Elo {c.pvpRating} ({c.pvpWins}T/{c.pvpLosses}B)
                        </span>
                      </span>
                      <span className="font-medium text-[#d4a853]">{c.gold.toLocaleString()} LT</span>
                    </div>

                    {c.adventurerRank && (
                      <div className="mt-2 text-xs text-[#4cc38a]">
                        Mạo hiểm giả hạng {c.adventurerRank}
                      </div>
                    )}

                    {c.isDead && (
                      <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#e5484d]/40 bg-[#e5484d]/10 px-3 py-2 text-xs font-medium text-[#f2a3a6]">
                        <Skull className="h-4 w-4 shrink-0 stroke-[1.5]" />
                        <span className="truncate">Đã tử vong: {c.deathCause || 'Tử trận'}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-2">
                    {c.isDead && authUser?.role === 'admin' ? (
                      <button
                        onClick={async () => {
                          await api.adminReviveCharacter(c.id);
                          await loadList();
                        }}
                        className="lg-btn-ghost inline-flex w-full items-center justify-center gap-2 rounded-[8px] py-2 text-xs font-medium text-[#d4a853] cursor-pointer"
                      >
                        <Shield className="h-4 w-4 stroke-[1.5]" />
                        <span>Admin hồi sinh</span>
                      </button>
                    ) : (
                      <button
                        disabled={Boolean(c.isDead)}
                        onClick={() => handleEnter(c.id)}
                        className="lg-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[8px] py-2 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span>{c.isDead ? 'Đã tử vong vĩnh viễn' : 'Vào game'}</span>
                        {!c.isDead && <ArrowRight className="h-4 w-4 stroke-[1.5]" />}
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex gap-2 text-xs">
                        <button
                          disabled={deletingId === c.id}
                          onClick={() => handleDelete(c.id)}
                          className="flex-1 rounded-[8px] bg-[#e5484d] py-1.5 font-medium text-[#12110f] cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === c.id ? 'Đang xóa' : 'Xác nhận xóa'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="lg-btn-ghost rounded-[8px] px-3 py-1.5 text-xs text-[#aaa398] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-[rgba(239,233,222,0.08)] py-1.5 text-xs font-medium text-[#8a847a] hover:border-[#e5484d]/35 hover:text-[#f2a3a6] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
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
