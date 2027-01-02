import React from 'react';
import { LogOut, RotateCcw, Skull } from 'lucide-react';
import { getRealmName } from '../../../shared/stats';
import { useGameStore } from '../store/useGameStore';

export const PermadeathOverlay: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const authUser = useGameStore((s) => s.authUser);
  const logoutCharacter = useGameStore((s) => s.logoutCharacter);
  const adminReviveCurrentCharacter = useGameStore((s) => s.adminReviveCurrentCharacter);

  if (!char?.isDead) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-md p-4">
      <div className="sys-panel max-w-md w-full rounded-lg border border-cinnabar/40 p-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-cinnabar/40 bg-cinnabar-wash text-cinnabar-ink">
          <Skull className="h-9 w-9" />
        </div>
        <div className="text-2xs font-semibold text-cinnabar-ink">
          Sinh mệnh đã chấm dứt · Quy tắc 1 mạng
        </div>
        <h2 className="mt-1 font-display text-3xl font-semibold text-ink">
          {char.name} Đã Tử Vong
        </h2>
        <p className="mt-2.5 rounded-lg border border-cinnabar/40 bg-cinnabar-wash px-3.5 py-2 text-xs font-semibold text-cinnabar-ink">
          Nguyên nhân: {char.deathCause || 'Kiệt sức nơi chiến trường sinh tồn'}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="lg-card rounded-lg p-2.5">
            <div className="text-2xs text-ink-3">Cảnh Giới</div>
            <div className="font-mono-num font-semibold text-ink">Lv.{char.level}</div>
            <div className="text-2xs text-ink-3 truncate">{getRealmName(char.level)}</div>
          </div>
          <div className="lg-card rounded-lg p-2.5">
            <div className="text-2xs text-ink-3">Chiến Tích</div>
            <div className="font-mono-num font-semibold text-gold-ink">{char.kills} Quái</div>
            <div className="text-2xs text-ink-3">{char.bossKills} Boss</div>
          </div>
          <div className="lg-card rounded-lg p-2.5">
            <div className="text-2xs text-ink-3">Hồi Sinh Dùng</div>
            <div className="font-mono-num font-semibold text-ink">{char.revivesUsed ?? 0} Lần</div>
            <div className="text-2xs text-ink-3">Hết Bảo Vật</div>
          </div>
        </div>

        <p className="mt-4 text-2xs leading-relaxed text-ink-3">
          Nhân vật đã hết toàn bộ Bùa Thế Mạng / Bảo Vật Hồi Sinh nên không thể tiếp tục chiến đấu. Hãy quay lại chọn hoặc tạo nhân vật mới!
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            onClick={logoutCharacter}
            className="lg-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Về Màn Hình Chọn Nhân Vật
          </button>

          {authUser?.role === 'admin' && (
            <button
              onClick={adminReviveCurrentCharacter}
              className="lg-btn-ghost inline-flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold text-gold-ink cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" /> Admin Hồi Sinh Nhân Vật Này
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
