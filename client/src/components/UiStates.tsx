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
          className="w-full max-w-md rounded-lg border border-cinnabar/40 bg-well p-5 text-center space-y-3 "
        >
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-cinnabar/40 bg-cinnabar-wash text-cinnabar-ink">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-ink">
            {this.props.fallbackTitle ?? 'Không thể hiển thị màn hình này'}
          </h2>
          <p className="text-xs leading-relaxed text-ink-2">{this.state.message}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-2 bg-raise px-3.5 py-2 text-xs font-medium text-ink hover:bg-gold-wash cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-ink hover:brightness-105 cursor-pointer"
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
    className={`rounded-lg border border-line bg-panel ${
      compact ? 'p-4 space-y-3' : 'p-5 space-y-4'
    }`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-2 flex-1">
        <div className="skeleton-bar h-4 w-44 rounded-sm" />
        <div className="skeleton-bar h-3 w-72 max-w-[85%] rounded-sm" />
      </div>
      <div className="skeleton-bar h-8 w-20 rounded-md shrink-0" />
    </div>

    <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'sm:grid-cols-3'}`}>
      <div className="skeleton-bar h-20 rounded-md" />
      <div className="skeleton-bar h-20 rounded-md" />
      {!compact && <div className="skeleton-bar h-20 rounded-md hidden sm:block" />}
    </div>

    <div className="space-y-2">
      <div className="skeleton-bar h-11 rounded-md" />
      <div className="skeleton-bar h-11 rounded-md" />
      {!compact && <div className="skeleton-bar h-11 rounded-md" />}
    </div>

    <div className="text-center text-2xs font-medium text-ink-3">{label}</div>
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
  <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line-2 bg-panel px-5 py-8 text-center space-y-2">
    <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-well text-ink-3">
      {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
    </div>
    <div className="text-sm font-semibold text-ink">{title}</div>
    {description && <p className="max-w-md text-xs leading-relaxed text-ink-3">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-gold/70 bg-well px-3.5 py-1.5 text-xs font-medium text-gold-ink hover:bg-gold-wash cursor-pointer"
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
    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-cinnabar/40 bg-cinnabar-wash px-4 py-3 text-xs"
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-cinnabar-ink" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <div className="font-semibold text-ink">{title}</div>
        <div className="text-cinnabar-ink break-words">{message}</div>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3 py-1.5 font-semibold text-ink hover:brightness-105 cursor-pointer"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Thử lại</span>
      </button>
      {secondaryLabel && onSecondary && (
        <button
          type="button"
          onClick={onSecondary}
          className="rounded-md border border-line-2 bg-raise px-3 py-1.5 font-medium text-ink hover:bg-gold-wash cursor-pointer"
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
  <div className="rounded-lg border border-gold/40 bg-panel p-6 text-center space-y-4">
    <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-gold-wash text-gold-ink">
      <Lock className="h-5 w-5" aria-hidden="true" />
    </div>
    <div className="space-y-1.5">
      <div className="text-2xs font-medium text-gold-ink">Tính năng chưa mở khóa</div>
      <h2 className="text-lg font-semibold text-ink">{featureName}</h2>
      <p className="mx-auto max-w-lg text-xs leading-relaxed text-ink-2">{requirementText}</p>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
      <button
        type="button"
        onClick={onGoProgression}
        className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-ink hover:brightness-105 cursor-pointer"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        <span>Xem nhiệm vụ mở khóa</span>
      </button>
      <button
        type="button"
        onClick={onBackCombat}
        className="inline-flex items-center gap-1.5 rounded-md border border-line-2 bg-raise px-4 py-2 text-xs font-medium text-ink hover:bg-gold-wash cursor-pointer"
      >
        <Swords className="h-4 w-4" aria-hidden="true" />
        <span>Về Chiến đấu</span>
      </button>
    </div>
  </div>
);
