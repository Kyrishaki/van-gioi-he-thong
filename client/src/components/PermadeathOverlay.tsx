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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="sys-panel max-w-md w-full rounded-3xl border border-rose-400/35 p-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/15 text-rose-300">
          <Skull className="h-9 w-9" />
        </div>
        <div className="text-[11px] font-semibold text-rose-300">
          Sinh mệnh đã chấm dứt · Quy tắc 1 mạng
        </div>
        <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
          {char.name} Đã Tử Vong
        </h2>
        <p className="mt-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/12 px-3.5 py-2 text-xs font-semibold text-rose-200">
          Nguyên nhân: {char.deathCause || 'Kiệt sức nơi chiến trường sinh tồn'}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="lg-card rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Cảnh Giới</div>
            <div className="font-mono-num font-bold text-white">Lv.{char.level}</div>
            <div className="text-[10px] text-slate-400 truncate">{getRealmName(char.level)}</div>
          </div>
          <div className="lg-card rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Chiến Tích</div>
            <div className="font-mono-num font-bold text-amber-200">{char.kills} Quái</div>
            <div className="text-[10px] text-slate-400">{char.bossKills} Boss</div>
          </div>
          <div className="lg-card rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Hồi Sinh Dùng</div>
            <div className="font-mono-num font-bold text-slate-200">{char.revivesUsed ?? 0} Lần</div>
            <div className="text-[10px] text-slate-400">Hết Bảo Vật</div>
          </div>
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
          Nhân vật đã hết toàn bộ Bùa Thế Mạng / Bảo Vật Hồi Sinh nên không thể tiếp tục chiến đấu. Hãy quay lại chọn hoặc tạo nhân vật mới!
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            onClick={logoutCharacter}
            className="lg-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-bold cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Về Màn Hình Chọn Nhân Vật
          </button>

          {authUser?.role === 'admin' && (
            <button
              onClick={adminReviveCurrentCharacter}
              className="lg-btn-ghost inline-flex w-full items-center justify-center gap-2 rounded-2xl py-2 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" /> 🛡️ Admin Hồi Sinh Nhân Vật Này
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
