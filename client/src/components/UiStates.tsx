import React from 'react';
import { AlertTriangle, Flag, Inbox, Lock, RefreshCw, Swords } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Đã xảy ra lỗi hiển thị.';
    const isChunk = /dynamically imported module|Loading chunk|Failed to fetch/i.test(raw);
    return {
      hasError: true,
      message: isChunk
        ? 'Không thể tải mô-đun giao diện (mạng chậm hoặc bản cập nhật mới). Vui lòng thử lại hoặc tải lại trang.'
        : raw,
    };
  }

  componentDidCatch(error: Error) {
    // Keep console visibility for debugging app errors vs browser extensions
    console.error('[AppErrorBoundary]', error);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="flex min-h-[260px] w-full items-center justify-center p-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-[14px] border border-[#e5484d]/40 bg-[#1a1515] p-5 text-center space-y-3 shadow-xl"
        >
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e5484d]/40 bg-[#2a181a] text-[#f2a3a6]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-[#f5f2eb]">
            {this.props.fallbackTitle ?? 'Không thể hiển thị màn hình này'}
          </h2>
          <p className="text-xs leading-relaxed text-[#d6cfc3]">{this.state.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(239,233,222,0.18)] bg-[#25211c] px-3.5 py-2 text-xs font-medium text-[#f5f2eb] hover:bg-[#2f2923] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4a853] px-3.5 py-2 text-xs font-semibold text-[#12100e] hover:brightness-105 cursor-pointer"
            >
              <span>Tải lại trang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export const PanelSkeleton: React.FC<{ label?: string; compact?: boolean }> = ({
  label = 'Đang tải dữ liệu...',
  compact = false,
}) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={label}
    className={`rounded-[12px] border border-[rgba(239,233,222,0.09)] bg-[#161619] ${
      compact ? 'p-4 space-y-3' : 'p-5 space-y-4'
    }`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-2 flex-1">
        <div className="skeleton-bar h-4 w-44 rounded-[6px]" />
        <div className="skeleton-bar h-3 w-72 max-w-[85%] rounded-[5px]" />
      </div>
      <div className="skeleton-bar h-8 w-20 rounded-[8px] shrink-0" />
    </div>

    <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'sm:grid-cols-3'}`}>
      <div className="skeleton-bar h-20 rounded-[10px]" />
      <div className="skeleton-bar h-20 rounded-[10px]" />
      {!compact && <div className="skeleton-bar h-20 rounded-[10px] hidden sm:block" />}
    </div>

    <div className="space-y-2">
      <div className="skeleton-bar h-11 rounded-[8px]" />
      <div className="skeleton-bar h-11 rounded-[8px]" />
      {!compact && <div className="skeleton-bar h-11 rounded-[8px]" />}
    </div>

    <div className="text-center text-[11px] font-medium text-[#b0a89b]">{label}</div>
  </div>
);

interface EmptyStateCardProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[rgba(239,233,222,0.16)] bg-[#141417] px-5 py-8 text-center space-y-2">
    <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(239,233,222,0.12)] bg-[#1e1b18] text-[#b0a89b]">
      {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
    </div>
    <div className="text-sm font-semibold text-[#f5f2eb]">{title}</div>
    {description && <p className="max-w-md text-xs leading-relaxed text-[#b0a89b]">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 inline-flex items-center gap-1.5 rounded-[8px] border border-[#d4a853]/45 bg-[#201d17] px-3.5 py-1.5 text-xs font-medium text-[#d4a853] hover:bg-[#2a251c] cursor-pointer"
      >
        <span>{actionLabel}</span>
      </button>
    )}
  </div>
);

interface ErrorRetryBannerProps {
  title?: string;
  message: string;
  onRetry: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export const ErrorRetryBanner: React.FC<ErrorRetryBannerProps> = ({
  title = 'Không thể tải dữ liệu',
  message,
  onRetry,
  secondaryLabel,
  onSecondary,
}) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#e5484d]/40 bg-[#211416] px-4 py-3 text-xs"
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#f2a3a6]" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <div className="font-semibold text-[#f5f2eb]">{title}</div>
        <div className="text-[#f2c6c8] break-words">{message}</div>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4a853] px-3 py-1.5 font-semibold text-[#12100e] hover:brightness-105 cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Thử lại</span>
      </button>
      {secondaryLabel && onSecondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="rounded-[8px] border border-[rgba(239,233,222,0.18)] bg-[#25211c] px-3 py-1.5 font-medium text-[#f5f2eb] hover:bg-[#2f2923] cursor-pointer"
        >
          {secondaryLabel}
        </button>
      )}
    </div>
  </div>
);

interface LockedFeatureCardProps {
  featureName: string;
  requirementText: string;
  onGoProgression: () => void;
  onBackCombat: () => void;
}

export const LockedFeatureCard: React.FC<LockedFeatureCardProps> = ({
  featureName,
  requirementText,
  onGoProgression,
  onBackCombat,
}) => (
  <div className="rounded-[12px] border border-[#d4a853]/35 bg-[#161513] p-6 text-center space-y-4">
    <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#d4a853]/40 bg-[#231f16] text-[#d4a853]">
      <Lock className="h-5 w-5" aria-hidden="true" />
    </div>
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#d4a853]">Tính năng chưa mở khóa</div>
      <h2 className="text-lg font-semibold text-[#f5f2eb]">{featureName}</h2>
      <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#d6cfc3]">{requirementText}</p>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
      <button
        type="button"
        onClick={onGoProgression}
        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4a853] px-4 py-2 text-xs font-semibold text-[#12100e] hover:brightness-105 cursor-pointer"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        <span>Xem nhiệm vụ mở khóa</span>
      </button>
      <button
        type="button"
        onClick={onBackCombat}
        className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(239,233,222,0.16)] bg-[#25211c] px-4 py-2 text-xs font-medium text-[#f5f2eb] hover:bg-[#2f2923] cursor-pointer"
      >
        <Swords className="h-4 w-4" aria-hidden="true" />
        <span>Về Chiến đấu</span>
      </button>
    </div>
  </div>
);
