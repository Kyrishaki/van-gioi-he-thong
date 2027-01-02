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
          className="w-full max-w-md rounded-[6px] border border-[#c53a24]/40 bg-[#2b1511] p-5 text-center space-y-3 shadow-xl"
        >
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#c53a24]/40 bg-[#4a1a12] text-[#ffb7a3]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-[#f4ead6]">
            {this.props.fallbackTitle ?? 'Không thể hiển thị màn hình này'}
          </h2>
          <p className="text-xs leading-relaxed text-[#e3d3ba]">{this.state.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,234,214,0.18)] bg-[#40231c] px-3.5 py-2 text-xs font-medium text-[#f4ead6] hover:bg-[#4b2b22] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#e3b04b] px-3.5 py-2 text-xs font-semibold text-[#24110e] hover:brightness-105 cursor-pointer"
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
    className={`rounded-[6px] border border-[rgba(244,234,214,0.09)] bg-[#2b1511] ${
      compact ? 'p-4 space-y-3' : 'p-5 space-y-4'
    }`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-2 flex-1">
        <div className="skeleton-bar h-4 w-44 rounded-[6px]" />
        <div className="skeleton-bar h-3 w-72 max-w-[85%] rounded-[5px]" />
      </div>
      <div className="skeleton-bar h-8 w-20 rounded-[4px] shrink-0" />
    </div>

    <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'sm:grid-cols-3'}`}>
      <div className="skeleton-bar h-20 rounded-[6px]" />
      <div className="skeleton-bar h-20 rounded-[6px]" />
      {!compact && <div className="skeleton-bar h-20 rounded-[6px] hidden sm:block" />}
    </div>

    <div className="space-y-2">
      <div className="skeleton-bar h-11 rounded-[4px]" />
      <div className="skeleton-bar h-11 rounded-[4px]" />
      {!compact && <div className="skeleton-bar h-11 rounded-[4px]" />}
    </div>

    <div className="text-center text-[11px] font-medium text-[#cdb99c]">{label}</div>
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
  <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-[rgba(244,234,214,0.16)] bg-[#2b1511] px-5 py-8 text-center space-y-2">
    <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(244,234,214,0.12)] bg-[#311914] text-[#cdb99c]">
      {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
    </div>
    <div className="text-sm font-semibold text-[#f4ead6]">{title}</div>
    {description && <p className="max-w-md text-xs leading-relaxed text-[#cdb99c]">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 inline-flex items-center gap-1.5 rounded-[4px] border border-[#e3b04b]/45 bg-[#311914] px-3.5 py-1.5 text-xs font-medium text-[#e3b04b] hover:bg-[#40231c] cursor-pointer"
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
    className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#c53a24]/40 bg-[#4a1a12] px-4 py-3 text-xs"
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffb7a3]" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <div className="font-semibold text-[#f4ead6]">{title}</div>
        <div className="text-[#ffb7a3] break-words">{message}</div>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#e3b04b] px-3 py-1.5 font-semibold text-[#24110e] hover:brightness-105 cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Thử lại</span>
      </button>
      {secondaryLabel && onSecondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="rounded-[4px] border border-[rgba(244,234,214,0.18)] bg-[#40231c] px-3 py-1.5 font-medium text-[#f4ead6] hover:bg-[#4b2b22] cursor-pointer"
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
  <div className="rounded-[6px] border border-[#e3b04b]/35 bg-[#2b1511] p-6 text-center space-y-4">
    <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#e3b04b]/40 bg-[#311914] text-[#e3b04b]">
      <Lock className="h-5 w-5" aria-hidden="true" />
    </div>
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#e3b04b]">Tính năng chưa mở khóa</div>
      <h2 className="text-lg font-semibold text-[#f4ead6]">{featureName}</h2>
      <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#e3d3ba]">{requirementText}</p>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
      <button
        type="button"
        onClick={onGoProgression}
        className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#e3b04b] px-4 py-2 text-xs font-semibold text-[#24110e] hover:brightness-105 cursor-pointer"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        <span>Xem nhiệm vụ mở khóa</span>
      </button>
      <button
        type="button"
        onClick={onBackCombat}
        className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,234,214,0.16)] bg-[#40231c] px-4 py-2 text-xs font-medium text-[#f4ead6] hover:bg-[#4b2b22] cursor-pointer"
      >
        <Swords className="h-4 w-4" aria-hidden="true" />
        <span>Về Chiến đấu</span>
      </button>
    </div>
  </div>
);
