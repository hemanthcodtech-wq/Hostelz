import { useEffect } from 'react';
import { X } from 'lucide-react';

export function AdminSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Dialog'}
        className={`w-full ${maxWidth} bg-white rounded-t-[28px] sm:rounded-2xl border border-[#DEE5E1] flex flex-col max-h-[88dvh] overflow-hidden`}
      >
        <div className="pt-2.5 sm:pt-4 px-5 pb-3 border-b border-[#DEE5E1] shrink-0">
          <div className="sm:hidden w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto mb-3" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {title && (
                <h2 className="font-heading text-lg font-semibold text-[#06281F] leading-snug">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[#52655F] mt-0.5 leading-snug">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 -mr-1.5 rounded-full inline-flex items-center justify-center text-[#52655F] hover:bg-[#F8FAF9] hover:text-[#06281F] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  onClose,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Confirmation'}
        className="w-full max-w-sm bg-white rounded-2xl border border-[#DEE5E1] p-5 flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <h2 className="font-heading text-lg font-semibold text-[#06281F] leading-snug">
            {title}
          </h2>
          {message && (
            <p className="text-sm text-[#52655F] leading-relaxed">{message}</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-[#06281F] text-sm font-medium hover:bg-[#F8FAF9] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`min-h-[44px] px-3 rounded-lg text-sm font-medium disabled:opacity-60 transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#B42318] text-white hover:opacity-90'
                : 'bg-[#006A62] text-white hover:bg-[#005142]'
            }`}
          >
            {loading ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const BADGE_TONES = {
  mint: { wrap: 'bg-[#E6F7F2] text-[#006A62]', dot: 'bg-[#008B80]' },
  success: { wrap: 'bg-[#E6F7F2] text-[#006B58]', dot: 'bg-[#006B58]' },
  warning: { wrap: 'bg-[#FFF4DB] text-[#79510E]', dot: 'bg-[#B45309]' },
  error: { wrap: 'bg-[#FCEDEA] text-[#B42318]', dot: 'bg-[#B42318]' },
  neutral: { wrap: 'bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F]', dot: 'bg-[#52655F]' },
  forest: { wrap: 'bg-[#06281F] text-[#02D8B4]', dot: 'bg-[#02D8B4]' },
};

export function AdminStatusBadge({ tone = 'mint', dot = false, children, className = '' }) {
  const styles = BADGE_TONES[tone] || BADGE_TONES.mint;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap tabular-nums shrink-0 ${styles.wrap} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function AdminFilterChips({
  items = [],
  activeKey,
  onChange,
  ariaLabel = 'Filter options',
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(item.key)}
            className={`min-h-[40px] px-4 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 tabular-nums transition-colors cursor-pointer ${
              active
                ? 'bg-[#006A62] text-white'
                : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className={active ? 'text-white/85' : 'text-[#52655F]'}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function AdminSegmentedTabs({
  items = [],
  activeKey,
  onChange,
  ariaLabel = 'Section tabs',
}) {
  const colsClass =
    items.length === 2
      ? 'grid-cols-2'
      : items.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-3';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`bg-white border border-[#DEE5E1] rounded-full p-1 grid ${colsClass} gap-1`}
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(item.key)}
            className={`min-h-[40px] px-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1 tabular-nums transition-colors cursor-pointer truncate ${
              active
                ? 'bg-[#006A62] text-white'
                : 'text-[#52655F] hover:bg-[#F8FAF9] hover:text-[#06281F]'
            }`}
          >
            <span className="truncate">{item.label}</span>
            {typeof item.count === 'number' && (
              <span className={active ? 'text-white/90' : 'text-[#52655F]'}>
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
