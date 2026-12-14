export function CalendarHeaderArt() {
  return (
    <svg width="96" height="76" viewBox="0 0 120 94" fill="none" aria-hidden="true" className="drop-shadow-lg">
      {/* Decorative Green Leaves */}
      <path d="M18 68 C8 54, 12 36, 24 30 C26 44, 26 56, 20 68 Z" fill="#22C55E" />
      <path d="M12 72 C2 64, 2 50, 12 44 C18 54, 18 64, 14 72 Z" fill="#4ADE80" />
      <path d="M100 68 C110 54, 108 36, 95 28 C93 42, 92 56, 98 68 Z" fill="#22C55E" />
      <path d="M106 72 C116 64, 116 50, 106 42 C100 52, 100 64, 104 72 Z" fill="#4ADE80" />

      {/* 3D Tilted Calendar Body */}
      <g transform="rotate(-6 60 48)">
        <rect x="24" y="16" width="72" height="62" rx="12" fill="#F8FAFC" />
        <rect x="24" y="16" width="72" height="20" rx="10" fill="url(#calTopGrad)" />
        <rect x="24" y="28" width="72" height="8" fill="url(#calTopGrad)" />

        {/* Calendar Rings */}
        <rect x="38" y="9" width="7" height="14" rx="3.5" fill="#E2E8F0" />
        <rect x="57" y="9" width="7" height="14" rx="3.5" fill="#E2E8F0" />
        <rect x="75" y="9" width="7" height="14" rx="3.5" fill="#E2E8F0" />

        {/* Calendar Grid Cells */}
        <rect x="33" y="42" width="12" height="10" rx="3" fill="#E2E8F0" />
        <rect x="50" y="42" width="12" height="10" rx="3" fill="#BAE6FD" />
        <rect x="67" y="42" width="12" height="10" rx="3" fill="#E2E8F0" />
        <rect x="33" y="57" width="12" height="10" rx="3" fill="#BAE6FD" />
        <rect x="50" y="57" width="12" height="10" rx="3" fill="#E2E8F0" />
        <path d="M53 47 L55.5 49.5 L60 44.5" stroke="#007F80" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Emerald Checkmark Badge */}
      <circle cx="80" cy="64" r="15" fill="#FFFFFF" />
      <circle cx="80" cy="64" r="12.5" fill="#19B84B" />
      <path d="M74.5 64.2 L78.2 67.8 L86 60" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      <defs>
        <linearGradient id="calTopGrad" x1="24" y1="16" x2="96" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#00E5D1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function BuildingHeaderArt() {
  return (
    <div className="w-28 h-[72px] rounded-2xl overflow-hidden border border-white/25 shadow-lg bg-[#04262E]">
      <img src="/images/building-hero.jpg" alt="Hostelzzz Properties" className="w-full h-full object-cover" />
    </div>
  );
}

export function MyStayHeaderArt() {
  return (
    <div className="w-28 h-[72px] rounded-2xl overflow-hidden border border-white/25 shadow-lg bg-[#04262E]">
      <img src="/images/room-mystay.jpg" alt="My Stay" className="w-full h-full object-cover" />
    </div>
  );
}

export function ShieldCheckHeaderArt() {
  return (
    <svg width="88" height="72" viewBox="0 0 96 78" fill="none" aria-hidden="true" className="drop-shadow-lg">
      <circle cx="48" cy="39" r="32" fill="#00E5D1" fillOpacity="0.16" />
      <path d="M48 10 L74 20 V40 C74 56 62 67 48 72 C34 67 22 56 22 40 V20 L48 10 Z" fill="url(#shieldGrad)" stroke="#FFFFFF" strokeWidth="2.2" />
      <path d="M37 40 L44.5 47.5 L59 32" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <defs>
        <linearGradient id="shieldGrad" x1="22" y1="10" x2="74" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#19B84B" />
          <stop offset="100%" stopColor="#007F80" />
        </linearGradient>
      </defs>
    </svg>
  );
}
