import { AlertCircle, Inbox, RefreshCw, ShieldAlert } from 'lucide-react';

export function PropertyCardSkeleton() {
  return (
    <div className="hz-card overflow-hidden animate-pulse p-0">
      <div className="h-36 bg-slate-200" />
      <div className="p-3.5 space-y-2.5">
        <div className="h-4 bg-slate-200 rounded w-3/4" />
        <div className="h-3 bg-slate-200 rounded w-1/2" />
        <div className="h-4 bg-slate-200 rounded w-2/3" />
      </div>
    </div>
  );
}

export function PageSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-4 animate-pulse py-4">
      <div className="h-28 rounded-[20px] bg-slate-200" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-24 rounded-[20px] bg-slate-200" />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, actionLabel, onAction }) {
  return (
    <div className="hz-card p-8 text-center flex flex-col items-center justify-center max-w-md mx-auto">
      <div className="w-14 h-14 rounded-2xl bg-[#EAF9F6] text-[#007F80] flex items-center justify-center mb-3">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="font-heading text-lg font-bold text-[#101820]">{title}</h3>
      {description && <p className="text-sm text-[#64748B] mt-1.5">{description}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-5 py-2.5 rounded-[14px] hz-primary-gradient text-white text-sm font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ title = 'Could not load data', message, onRetry }) {
  return (
    <div className="hz-card p-6 text-center border-red-100 bg-red-50/40 max-w-md mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-red-100 text-[#DC2626] flex items-center justify-center mx-auto mb-3">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="font-heading text-base font-bold text-[#101820]">{title}</h3>
      {message && <p className="text-sm text-[#64748B] mt-1">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-[12px] bg-[#063B49] text-white text-sm font-medium hover:bg-[#007F80] transition cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      )}
    </div>
  );
}

export function IntegrationNotice({ title, message }) {
  return (
    <div className="rounded-[16px] border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-left">
      <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-amber-900">{title}</p>
        <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
