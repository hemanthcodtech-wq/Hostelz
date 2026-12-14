export default function HostelzzzLogo({
  theme = 'dark', // 'dark' (white text on dark teal) | 'light' (dark text on white)
  size = 'md', // 'sm' | 'md' | 'lg'
  showTagline = true,
  showCategories = false,
  flankTagline = false,
}) {
  const sizes = {
    sm: { icon: 34, title: 'text-[22px]', tag: 'text-[10px]', cat: 'text-[9px]' },
    md: { icon: 42, title: 'text-2xl', tag: 'text-[11px]', cat: 'text-[10px]' },
    lg: { icon: 56, title: 'text-4xl sm:text-[42px]', tag: 'text-xs sm:text-sm', cat: 'text-xs' },
  };
  const s = sizes[size] || sizes.md;
  const mainTextColor = theme === 'dark' ? 'text-white' : 'text-[#063B49]';
  const strokeWallColor = theme === 'dark' ? '#FFFFFF' : '#063B49';
  const tagTextColor = theme === 'dark' ? 'text-white/95' : 'text-[#64748B]';

  return (
    <div className="inline-flex flex-col items-center select-none">
      <div className="inline-flex items-center gap-2">
        <svg
          width={s.icon}
          height={s.icon}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="shrink-0 drop-shadow-sm"
        >
          {/* Crisp white house roof */}
          <path
            d="M8 31L32 11L56 31"
            stroke={strokeWallColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Cyan chimney accent matching screenshot */}
          <path d="M47 13V23" stroke="#00E5D1" strokeWidth="5" strokeLinecap="round" />
          {/* House walls & bed frame */}
          <path
            d="M15 29V49C15 51 16.5 52 18.5 52H22V44H42V52H45.5C47.5 52 49 51 49 49V29"
            stroke={strokeWallColor}
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Sleeping person head & blanket */}
          <circle cx="24" cy="36" r="3.4" fill={strokeWallColor} />
          <path
            d="M29.5 39C31.5 34.5 37.5 34 41.5 38.5V41H29.5V39Z"
            fill="#19B84B"
          />
          {/* zZZ */}
          <text
            x="29"
            y="29"
            fill="#00E5D1"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="800"
            fontSize="10.5"
            letterSpacing="-0.5"
          >
            zZZ
          </text>
        </svg>

        <div className="relative inline-flex items-baseline">
          <span className={`font-heading font-extrabold tracking-tight leading-none ${s.title} ${mainTextColor}`}>
            Hostel
          </span>
          <span className={`font-heading font-extrabold tracking-tight leading-none ${s.title} text-[#00E5D1]`}>
            zzz
          </span>
          {size === 'lg' && (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="-mt-4 -ml-0.5 text-[#00E5D1]"
              aria-hidden="true"
            >
              <path d="M4 12L8 4M10 14L17 8M12 18L21 17" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          )}
        </div>
      </div>

      {showTagline && (
        <div className={`mt-0.5 flex items-center gap-2 font-medium tracking-wide ${s.tag} ${tagTextColor}`}>
          {flankTagline && <span className="h-[2px] w-7 rounded-full bg-[#00E5D1]/80" />}
          <span>Book • Stay • Manage</span>
          {flankTagline && <span className="h-[2px] w-7 rounded-full bg-[#00E5D1]/80" />}
        </div>
      )}

      {showCategories && (
        <div className={`mt-1.5 font-semibold tracking-[0.18em] uppercase ${s.cat} ${theme === 'dark' ? 'text-white/95' : 'text-[#007F80]'}`}>
          HOSTELS | PGs | CO-LIVINGS
        </div>
      )}
    </div>
  );
}
