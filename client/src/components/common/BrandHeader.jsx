import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bell, Menu, User } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import HostelzzzLogo from './HostelzzzLogo';

export default function BrandHeader({
  title,
  subtitle,
  illustration,
  unreadCount = 0,
  compact = false,
  waveColor = '#F7FAFC',
}) {
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const user = useAuthStore((s) => s.user);

  return (
    <header
      className="md:hidden relative text-white overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #03262E 0%, #053E47 55%, #085E65 100%)',
      }}
    >
      {/* Decorative subtle organic emerald/teal curves behind right graphic */}
      <svg
        viewBox="0 0 390 180"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
        aria-hidden="true"
      >
        <path d="M220 0 C280 40, 320 90, 390 55 L390 180 L170 180 C210 120, 250 80, 220 0 Z" fill="#0D7A7A" />
        <path d="M275 180 C305 115, 345 95, 390 110 L390 180 Z" fill="#19B84B" fillOpacity="0.45" />
      </svg>

      {/* Top Row: Hamburger | Centered Logo + Tagline | Bell + Profile */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="p-2 -ml-2 rounded-xl hover:bg-white/10 active:scale-95 transition cursor-pointer"
        >
          <Menu className="w-6 h-6 text-white stroke-[1.9]" />
        </button>

        <Link to="/" aria-label="Hostelzzz Home">
          <HostelzzzLogo theme="dark" size="sm" showTagline />
        </Link>

        <div className="flex items-center gap-1">
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative p-2 rounded-xl hover:bg-white/10 transition"
          >
            <Bell className="w-[22px] h-[22px] text-white stroke-[1.8]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-[#04323B]" />
            )}
          </Link>
          <Link
            to={user ? '/profile' : '/login'}
            aria-label="Profile"
            className="p-1.5 rounded-full hover:bg-white/10 transition"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="w-7 h-7 rounded-full object-cover border border-white/85"
              />
            ) : (
              <User className="w-[22px] h-[22px] text-white stroke-[1.8]" />
            )}
          </Link>
        </div>
      </div>

      {/* Hero Title + Subtitle + Right 3D Illustration */}
      {!compact && (title || illustration) && (
        <div className="relative z-10 px-4 pt-1 pb-8 flex items-center justify-between gap-2">
          <div className="max-w-[64%]">
            {title && (
              <h1 className="font-heading text-[24px] font-extrabold text-white leading-tight tracking-tight">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-[12px] text-white/90 mt-1 leading-snug">{subtitle}</p>
            )}
          </div>
          {illustration && <div className="shrink-0 -mb-2">{illustration}</div>}
        </div>
      )}

      {compact && <div className="h-5" />}

      {/* Exact Curved Wave Motion matching screenshot: High left -> Smooth center dip -> Cyan-Mint crescent rise on right */}
      <svg
        viewBox="0 0 390 38"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 right-0 w-full h-7 pointer-events-none"
      >
        <defs>
          <linearGradient id="headerWaveCyan" x1="120" y1="30" x2="390" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00CFC1" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#5EEAD4" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Animated subtle aqua/mint wave crescent */}
        <motion.path
          initial={{
            d: 'M0 8 C90 22, 185 32, 265 20 C315 12, 355 2, 390 4 L390 38 L0 38 Z',
          }}
          animate={{
            d: [
              'M0 8 C90 22, 185 32, 265 20 C315 12, 355 2, 390 4 L390 38 L0 38 Z',
              'M0 11 C95 25, 195 28, 275 16 C320 9, 358 5, 390 7 L390 38 L0 38 Z',
              'M0 8 C90 22, 185 32, 265 20 C315 12, 355 2, 390 4 L390 38 L0 38 Z',
            ],
          }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          fill="url(#headerWaveCyan)"
        />

        {/* Thin emerald/cyan highlight ribbon on left shoulder */}
        <path
          d="M0 4 C75 12, 130 22, 185 26 C140 24, 72 15, 0 8 Z"
          fill="#2DD4BF"
          fillOpacity="0.7"
        />

        {/* Crisp white/page surface foreground wave: high on left, sweeps smoothly across to right */}
        <path
          d="M0 7 C115 19, 245 30, 390 15 L390 38 L0 38 Z"
          fill={waveColor}
        />
      </svg>
    </header>
  );
}
