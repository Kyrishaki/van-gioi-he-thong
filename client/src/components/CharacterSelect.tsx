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
import { HeroSprite } from './BattleSprites';
import { LandscapeBackdrop, LandscapeScene } from './Landscape';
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
    <div className="relative isolate min-h-dvh w-full bg-page px-4 py-5 pb-16 sm:px-6">
      <LandscapeBackdrop className="fixed inset-0 -z-10 h-full w-full" />
      <div className="mx-auto max-w-5xl">
        {/* Top Account Bar */}
        <div className="mb-8 flex rounded-lg bg-panel flex-wrap items-center justify-between gap-4 rounded-lg px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2 text-ink-3">
              <User className="h-4 w-4 stroke-2 text-ink-3" aria-hidden="true" />
              <span>Tài khoản</span>
              <span className="font-medium text-ink">{authUser?.username}</span>
            </span>
            {authUser?.role === 'admin' && (
              <span className="inline-flex h-6 items-center gap-1 rounded-sm border border-gold/40 bg-gold-wash px-2 text-2xs font-medium text-gold-ink">
                <Shield className="h-4 w-4 stroke-2" aria-hidden="true" />
                <span>Admin</span>
              </span>
            )}
            <span
              className={`font-mono-num inline-flex h-6 items-center rounded-sm border px-2 text-2xs font-medium tabular-nums ${
                atLimit
                  ? 'border-cinnabar/40 bg-cinnabar-wash text-cinnabar-ink'
                  : 'border-jade/40 bg-jade-wash text-jade-ink'
              }`}
            >
              {list.length} / {maxSlots} nhân vật
            </span>
          </div>

          <button
            type="button"
            onClick={logoutAccount}
            className="lg-btn-ghost inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium text-ink-3 hover:text-ink cursor-pointer"
          >
            <LogOut className="h-4 w-4 stroke-2 text-ink-3" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>

        {/* Page Title & Actions */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.1] text-azure-deep">
              Chọn nhân vật
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              Thế giới mở sinh tồn, thuần thục kỹ năng và chế độ một mạng sống
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadList}
              className="lg-btn-ghost inline-flex h-9 items-center gap-2 rounded-md px-4 text-xs font-medium cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 stroke-2 text-ink-3 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              disabled={atLimit}
              onClick={onCreateNew}
              className="lg-btn-primary inline-flex h-9 items-center gap-2 rounded-md px-4 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-2" aria-hidden="true" />
              <span className="tabular-nums">
                {atLimit ? `Đã đủ ${maxSlots}/${maxSlots} ô` : 'Tạo nhân vật mới'}
              </span>
            </button>
          </div>
        </div>

        <div className="h-6" />

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2 rounded-lg border border-cinnabar/40 bg-cinnabar-wash p-4 text-sm text-cinnabar-ink"
          >
            <AlertCircle className="h-4 w-4 shrink-0 stroke-2" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {loading && list.length === 0 ? (
          <PanelSkeleton label="Đang tải danh sách nhân vật..." />
        ) : !loading && list.length === 0 ? (
          <div className="lg-card grimoire-frame rounded-lg p-12 text-center space-y-4">
            <div className="font-fantasy text-2xl font-semibold text-ink">
              Tài khoản chưa có nhân vật
            </div>
            <p className="text-sm text-ink-3 max-w-md mx-auto">
              Bắt đầu tạo nhân vật để xác định xuất thân, tung{' '}
              <span className="font-mono-num tabular-nums text-ink">80</span> đồng xu thuộc tính và thức tỉnh Hệ Thống
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onCreateNew}
                className="lg-btn-primary inline-flex h-10 items-center gap-2 rounded-md px-5 text-sm font-medium cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-2" aria-hidden="true" />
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
                  className="flex flex-col justify-between overflow-hidden rounded-lg border-2 border-azure-deep bg-panel"
                >
                  <svg viewBox="322 96 288 165" className={`block w-full bg-azure-wash ${c.isDead ? 'grayscale' : ''}`} aria-hidden="true">
                    <LandscapeScene mode="mountain" uid={`card-${c.id}`} figures={false} />
                    <g transform="translate(470 236) scale(1.2)">
                      <HeroSprite avatar={c.avatar ?? { cloakColor: '#17608f', trimColor: '#f0b429', auraColor: '#f0b429' }} activePetsCount={0} uid={c.id} />
                    </g>
                  </svg>
                  <div className="p-5 pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <RankBadge rank={charRank} size="xs" />
                          <h3 className="text-lg font-semibold text-ink truncate">
                            {c.name}
                          </h3>
                        </div>
                        <p className="mt-1 font-mono-num text-xs text-ink-3 tabular-nums">
                          Cấp {c.level} · {getRealmName(c.level)}
                          {c.age ? ` · ${c.gender === 'female' ? 'Nữ' : 'Nam'}, ${c.age} tuổi` : ''}
                        </p>
                      </div>
                      <span className="font-mono-num inline-flex h-6 shrink-0 items-center rounded-sm border border-gold/40 bg-gold-wash px-2 text-xs font-medium text-gold-ink tabular-nums">
                        LC {c.powerScore.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-ink-3">
                      {c.activeTitleName && (
                        <div className="flex items-center gap-2 text-gold-ink">
                          <Award className="h-4 w-4 shrink-0 stroke-2" aria-hidden="true" />
                          <span className="truncate">{c.activeTitleName}</span>
                        </div>
                      )}
                      {c.backgroundTitle && (
                        <div className="flex items-center gap-2">
                          <ScrollText
                            className="h-4 w-4 shrink-0 stroke-2 text-ink-3"
                            aria-hidden="true"
                          />
                          <span className="truncate">{c.backgroundTitle}</span>
                        </div>
                      )}
                      {race && (
                        <div className="flex items-center gap-2">
                          <User
                            className="h-4 w-4 shrink-0 stroke-2 text-ink-3"
                            aria-hidden="true"
                          />
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: race.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate font-medium text-ink">{race.name}</span>
                        </div>
                      )}
                      {c.originName && (
                        <div className="flex items-center gap-2">
                          <BookOpen
                            className="h-4 w-4 shrink-0 stroke-2 text-ink-3"
                            aria-hidden="true"
                          />
                          <span className="truncate">{c.title ?? c.originName}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 rounded-md border border-line bg-raise px-3 py-2 text-xs">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sys?.color ?? '#b57a00' }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-ink truncate">
                        {sys?.name ?? c.systemId}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-ink-3 font-mono-num tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <Trophy
                          className="h-4 w-4 shrink-0 stroke-2 text-ink-3"
                          aria-hidden="true"
                        />
                        <span>
                          Elo {c.pvpRating} ({c.pvpWins}T/{c.pvpLosses}B)
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-gold-ink">
                        <Coins className="h-4 w-4 shrink-0 stroke-2" aria-hidden="true" />
                        <span>{c.gold.toLocaleString()} LT</span>
                      </span>
                    </div>

                    {c.adventurerRank && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-ink-3">
                        <Compass
                          className="h-4 w-4 shrink-0 stroke-2 text-jade-ink"
                          aria-hidden="true"
                        />
                        <span>Mạo hiểm giả</span>
                        <RankBadge rank={c.adventurerRank} size="xs" />
                      </div>
                    )}

                    {c.isDead && (
                      <div className="mt-3 flex items-center gap-2 rounded-md border border-cinnabar/40 bg-cinnabar-wash px-3 py-2 text-xs font-medium text-cinnabar-ink">
                        <Skull className="h-4 w-4 shrink-0 stroke-2" aria-hidden="true" />
                        <span className="truncate">Đã tử vong: {c.deathCause || 'Tử trận'}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-2 px-5 pb-5">
                    {c.isDead && authUser?.role === 'admin' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminReviveCharacter(c.id);
                          await loadList();
                        }}
                        className="lg-btn-ghost inline-flex h-9 w-full items-center justify-center gap-2 rounded-md px-4 text-xs font-medium text-gold-ink cursor-pointer"
                      >
                        <Shield className="h-4 w-4 stroke-2" aria-hidden="true" />
                        <span>Admin hồi sinh</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(c.isDead)}
                        onClick={() => handleEnter(c.id)}
                        className="btn-seal inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span>{c.isDead ? 'Đã tử vong vĩnh viễn' : 'Vào game'}</span>
                        {!c.isDead && <ArrowRight className="h-4 w-4 stroke-2" aria-hidden="true" />}
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => handleDelete(c.id)}
                          className="h-8 flex-1 rounded-md bg-cinnabar px-3 font-medium text-white cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
                        >
                          {deletingId === c.id ? 'Đang xóa' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="lg-btn-ghost h-8 rounded-md px-3 text-xs text-ink-3 hover:text-ink cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-md border border-line px-3 text-xs font-medium text-ink-3 hover:border-cinnabar/40 hover:text-cinnabar-ink transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2"
                      >
                        <Trash2 className="h-4 w-4 stroke-2" aria-hidden="true" />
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
