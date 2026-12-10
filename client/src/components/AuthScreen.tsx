import React, { useState } from 'react';
import { KeyRound, LogIn, Shield, ShieldCheck, UserPlus } from 'lucide-react';
import { api, setStoredAuthToken } from '../api/http';
import { useGameStore } from '../store/useGameStore';
import { sfx } from '../audio/sfx';

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setAuthUser = useGameStore((s) => s.setAuthUser);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && password !== confirmPw) {
      setError('Mật khẩu nhập lại không khớp');
      return;
    }

    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(username.trim(), password)
          : await api.register(username.trim(), password);
      setStoredAuthToken(res.token);
      setAuthUser(res.user);
      sfx.playSystemDing();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xác thực thất bại');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lg-backdrop h-screen w-full overflow-y-auto flex items-start sm:items-center justify-center px-6 py-12">
      <div className="sys-panel sys-unfold w-full max-w-md rounded-[16px] p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-medium tracking-tight text-[#efe9de]">
            Vạn Giới Hệ Thống
          </h1>
          <p className="mt-1.5 text-sm text-[#aaa398]">
            Lưu trữ tối đa 3 nhân vật trên mỗi tài khoản
          </p>
        </div>

        <div className="lg-segmented mb-5 grid grid-cols-2 gap-1 rounded-[10px] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-[8px] py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === 'login' ? 'lg-btn-primary' : 'text-[#aaa398] hover:text-[#efe9de]'
            }`}
          >
            <LogIn className="h-4 w-4 stroke-[1.5]" />
            <span>Đăng nhập</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-[8px] py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === 'register' ? 'lg-btn-primary' : 'text-[#aaa398] hover:text-[#efe9de]'
            }`}
          >
            <UserPlus className="h-4 w-4 stroke-[1.5]" />
            <span>Đăng ký</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#aaa398]">
              Tên tài khoản (3–20 ký tự)
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              required
              placeholder="Tên tài khoản"
              className="lg-input w-full rounded-[8px] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#aaa398]">
              Mật khẩu (tối thiểu 4 ký tự)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Mật khẩu"
              className="lg-input w-full rounded-[8px] px-3.5 py-2.5 text-sm"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#aaa398]">
                Xác nhận mật khẩu
              </label>
              <input
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
                placeholder="Nhập lại mật khẩu"
                className="lg-input w-full rounded-[8px] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {error && (
            <div className="rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-3.5 py-2.5 text-xs font-medium text-[#f2a3a6]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="lg-btn-primary mt-2 inline-flex w-full items-center justify-center gap-2 rounded-[8px] py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            {mode === 'login' ? (
              <KeyRound className="h-4 w-4 stroke-[1.5]" />
            ) : (
              <ShieldCheck className="h-4 w-4 stroke-[1.5]" />
            )}
            <span>{busy ? 'Đang xác thực' : mode === 'login' ? 'Vào hệ thống' : 'Tạo tài khoản'}</span>
          </button>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin123');
                setError(null);
              }}
              className="lg-btn-ghost mt-1 inline-flex w-full items-center justify-center gap-2 rounded-[8px] py-2 text-xs font-medium text-[#aaa398] cursor-pointer"
            >
              <Shield className="h-4 w-4 stroke-[1.5] text-[#8a847a]" />
              <span>Điền tài khoản Admin thử nghiệm</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
