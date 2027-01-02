import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  KeyRound,
  LogIn,
  Shield,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { MoonGate } from './MoonGate';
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
    <div className="realm-login">
      <MoonGate />
      <div className="sys-panel grimoire-frame sys-unfold w-full max-w-[420px] rounded-[6px] p-6 sm:p-8">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#e3b04b]">
            <BookOpen className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span>Khế ước Ký chủ</span>
          </div>
          <h1 className="font-fantasy mt-2 text-[32px] leading-[1.15] font-semibold tracking-tight text-[#f4ead6]">
            Vạn Giới Hệ Thống
          </h1>
          <p className="mt-2 text-sm text-[#cdb99c]">
            Lưu trữ tối đa <span className="font-mono-num tabular-nums text-[#f4ead6]">3</span> nhân vật trên mỗi tài khoản
          </p>
        </div>

        <div className="grimoire-divider my-6" aria-hidden="true" />

        <div
          role="tablist"
          aria-label="Chế độ xác thực"
          className="lg-segmented mb-5 grid grid-cols-2 gap-1 rounded-[4px] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-[6px] px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e3b04b] focus-visible:outline-offset-2 ${
              mode === 'login'
                ? 'lg-btn-primary'
                : 'text-[#cdb99c] hover:text-[#f4ead6]'
            }`}
          >
            <LogIn className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span>Đăng nhập</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-[6px] px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e3b04b] focus-visible:outline-offset-2 ${
              mode === 'register'
                ? 'lg-btn-primary'
                : 'text-[#cdb99c] hover:text-[#f4ead6]'
            }`}
          >
            <UserPlus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span>Đăng ký</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label
              htmlFor="auth-username"
              className="mb-2 block text-xs font-medium text-[#cdb99c]"
            >
              Tên tài khoản (3–20 ký tự)
            </label>
            <input
              id="auth-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              required
              autoComplete="username"
              placeholder="Tên tài khoản"
              className="lg-input h-10 w-full rounded-[4px] px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-2 block text-xs font-medium text-[#cdb99c]"
            >
              Mật khẩu (tối thiểu 4 ký tự)
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Mật khẩu"
              className="lg-input h-10 w-full rounded-[4px] px-3 text-sm"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-2 block text-xs font-medium text-[#cdb99c]"
              >
                Xác nhận mật khẩu
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                className="lg-input h-10 w-full rounded-[4px] px-3 text-sm"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[4px] border border-[#c53a24]/40 bg-[#c53a24]/10 px-3 py-2 text-xs font-medium text-[#ffb7a3]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="lg-btn-primary mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[4px] px-4 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mode === 'login' ? (
              <KeyRound className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            )}
            <span>
              {busy ? 'Đang xác thực' : mode === 'login' ? 'Vào hệ thống' : 'Tạo tài khoản'}
            </span>
          </button>

          {import.meta.env.DEV && mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin123');
                setError(null);
              }}
              className="lg-btn-ghost inline-flex h-9 w-full items-center justify-center gap-2 rounded-[4px] px-4 text-xs font-medium text-[#cdb99c] hover:text-[#f4ead6] cursor-pointer"
            >
              <Shield className="h-4 w-4 stroke-[1.5] text-[#bda68a]" aria-hidden="true" />
              <span>Điền tài khoản Admin thử nghiệm</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
