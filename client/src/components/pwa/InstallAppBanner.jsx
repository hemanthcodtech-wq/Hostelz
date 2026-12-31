import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

const DISMISS_KEY = 'hz_pwa_install_dismissed_at';
const DISMISS_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function wasRecentlyDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_DAYS_MS;
  } catch {
    return false;
  }
}

export default function InstallAppBanner() {
  const { installed, canPrompt, isIos, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(() => wasRecentlyDismissed());

  if (installed || dismissed || (!canPrompt && !isIos)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="region"
      aria-label="Install Hostelzzz app"
      className="fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 md:max-w-sm z-40 rounded-2xl bg-[#06281F] text-white border border-[#244E42] p-3.5 shadow-xl flex items-center gap-3"
    >
      <img
        src="/images/hostelzzz-icon-192.png"
        alt=""
        className="w-11 h-11 rounded-xl shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="font-heading text-sm font-semibold text-white leading-tight">
          Install Hostelzzz
        </p>
        <p className="text-[11px] text-[#ABCEC0] mt-0.5 leading-snug">
          {canPrompt ? (
            'Add to your home screen for instant access & offline support.'
          ) : (
            <span className="inline-flex items-center gap-1 flex-wrap">
              Tap <Share className="w-3 h-3 inline text-[#02D8B4]" /> Share → Add to Home Screen
            </span>
          )}
        </p>
      </div>

      {canPrompt && (
        <button
          type="button"
          onClick={() => {
            promptInstall().then((accepted) => {
              if (!accepted) handleDismiss();
            });
          }}
          className="px-3 py-2 rounded-xl bg-[#02D8B4] text-[#06281F] text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-95 transition"
        >
          <Download className="w-3.5 h-3.5" />
          Install
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="p-1.5 rounded-lg text-[#ABCEC0] hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
