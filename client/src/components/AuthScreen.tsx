import React, { useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  LogIn,
  Shield,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { HeroSprite } from './BattleSprites';
import { LandscapeBackdrop, Pavilion, Pine } from './Landscape';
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
    <div className="relative isolate min-h-dvh bg-page">
      <LandscapeBackdrop
        className="fixed inset-0 -z-10 h-full w-full"
        viewBox="0 0 1000 284"
        foreground={
          <g>
            <Pine x={306} y={258} s={1.15} leaf="#1c6b58" />
            <Pavilion x={352} y={258} s={0.78} />
            <g transform="translate(478 252) scale(0.5)">
              <HeroSprite avatar={{ cloakColor: '#c9362b', trimColor: '#f0b429', auraColor: '#f0b429' }} activePetsCount={0} />
            </g>
          </g>
        }
      />
      <div className="relative flex min-h-dvh flex-col gap-5 px-4 pb-8 pt-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:px-[7vw] lg:pt-0">
        <h1 className="font-display order-first text-[clamp(3rem,7.2vw,6.75rem)] font-extrabold leading-[1.1] text-azure-deep max-lg:text-center lg:self-start lg:pt-[9vh]">
          Vạn Giới
          <br />
          Hệ Thống
        </h1>
      <div className="sys-panel sys-unfold w-full max-w-[420px] rounded-lg p-5 max-lg:mx-auto sm:p-7">
        <div
          role="tablist"
          aria-label="Chế độ xác thực"
          className="lg-segmented mb-5 grid grid-cols-2 gap-1 rounded-md p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-sm px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2 ${
              mode === 'login'
                ? 'lg-btn-primary'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            <LogIn className="h-4 w-4 stroke-2" aria-hidden="true" />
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
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-sm px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-2 ${
              mode === 'register'
                ? 'lg-btn-primary'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            <UserPlus className="h-4 w-4 stroke-2" aria-hidden="true" />
            <span>Đăng ký</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label
              htmlFor="auth-username"
              className="mb-2 block text-xs font-medium text-ink-3"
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
              className="lg-input h-10 w-full rounded-md px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-2 block text-xs font-medium text-ink-3"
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
              className="lg-input h-10 w-full rounded-md px-3 text-sm"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-2 block text-xs font-medium text-ink-3"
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
                className="lg-input h-10 w-full rounded-md px-3 text-sm"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-cinnabar/40 bg-cinnabar-wash px-3 py-2 text-xs font-medium text-cinnabar-ink"
            >
              <AlertCircle className="h-4 w-4 shrink-0 stroke-2" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-seal mt-2 inline-flex h-12 text-base w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mode === 'login' ? (
              <KeyRound className="h-4 w-4 stroke-2" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4 stroke-2" aria-hidden="true" />
            )}
            <span>
              {busy ? 'Đang xác thực' : mode === 'login' ? 'Vào hệ thống' : 'Tạo tài khoản'}
            </span>
          </button>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin123');
                setError(null);
              }}
              className="lg-btn-ghost inline-flex h-9 w-full items-center justify-center gap-2 rounded-md px-4 text-xs font-medium text-ink-3 hover:text-ink cursor-pointer"
            >
              <Shield className="h-4 w-4 stroke-2 text-ink-3" aria-hidden="true" />
              <span>Điền tài khoản Admin thử nghiệm</span>
            </button>
          )}
        </form>
        <p className="mt-4 text-2xs text-ink-3">Mỗi tài khoản giữ được 3 nhân vật.</p>
      </div>
      </div>
    </div>
  );
};
