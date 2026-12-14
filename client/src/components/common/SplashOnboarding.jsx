import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, BedDouble, Building2, Users } from 'lucide-react';
import HostelzzzLogo from './HostelzzzLogo';

const SLIDES = [
  {
    key: 'hostels',
    title: 'Book Verified Hostels, PGs & Co-Living',
    description:
      'Browse real-time bed availability, transparent monthly rent, food & Wi-Fi details with zero brokerage.',
    highlightPin: 'PGs',
  },
  {
    key: 'pgs',
    title: 'Select Your Exact Bed Like Seat Booking',
    description:
      'Inspect every building, floor, room and bed status live — lock your bed securely with instant owner updates.',
    highlightPin: 'Hostels',
  },
  {
    key: 'coliving',
    title: 'Manage Rent, Food RSVP & My Stay Effortlessly',
    description:
      'Pay rent online, download PDF receipts, RSVP daily meals before cutoff, and chat with verified residents.',
    highlightPin: 'Co-Living',
  },
];

function PinBadge({ icon: Icon, label, active }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full rounded-bl-none -rotate-45 flex items-center justify-center shadow-xl transition-transform duration-300 ${
          active
            ? 'bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white scale-110 ring-4 ring-[#A3E635]/40'
            : 'bg-white text-[#19B84B] scale-95'
        }`}
      >
        <div className="rotate-45 flex flex-col items-center justify-center text-center px-1">
          <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${active ? 'text-white' : 'text-[#19B84B]'}`} />
          <span
            className={`text-[10px] sm:text-[11px] font-bold mt-0.5 leading-none ${
              active ? 'text-white' : 'text-[#101820]'
            }`}
          >
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function SplashOnboarding({ onComplete }) {
  const [slideIndex, setSlideIndex] = useState(0);
  const currentSlide = SLIDES[slideIndex];

  const handleNext = () => {
    if (slideIndex < SLIDES.length - 1) {
      setSlideIndex((i) => i + 1);
    } else {
      onComplete?.();
    }
  };

  return (
    <div className="fixed inset-0 z-50 hz-splash-gradient text-white flex flex-col justify-between overflow-hidden">
      {/* Top-Left Teal-to-Lime Ribbon Curve (matching Reference Image 1) */}
      <svg
        viewBox="0 0 260 120"
        className="absolute top-0 left-0 w-56 sm:w-80 pointer-events-none"
        fill="none"
      >
        <defs>
          <linearGradient id="topRibbonGrad" x1="0" y1="120" x2="220" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00CFC1" />
            <stop offset="100%" stopColor="#84CC16" />
          </linearGradient>
        </defs>
        <path
          d="M0 0 H210 C150 45, 75 75, 0 110 Z"
          fill="url(#topRibbonGrad)"
          fillOpacity="0.92"
        />
        <path d="M0 0 H175 C115 35, 55 58, 0 84 Z" fill="#064E5C" fillOpacity="0.35" />
      </svg>

      {/* Top Skip Action */}
      <div className="relative z-20 flex justify-end px-5 pt-4 sm:px-8 sm:pt-6">
        <button
          type="button"
          onClick={onComplete}
          className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-semibold text-white/90 backdrop-blur-sm transition cursor-pointer"
        >
          Skip
        </button>
      </div>

      {/* Main Centered Visual Stack */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 max-w-4xl mx-auto w-full">
        {/* Brand Logo + Tagline */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="text-center mb-5 sm:mb-7"
        >
          <HostelzzzLogo theme="dark" size="lg" showTagline showCategories flankTagline />
        </motion.div>

        {/* Interconnected Teardrop Pins (Hostels | PGs | Co-Living) */}
        <div className="relative flex items-end justify-center gap-6 sm:gap-12 mb-3 sm:mb-5">
          {/* Dotted Arc & Signal Rings Behind Pins */}
          <svg
            viewBox="0 0 280 95"
            className="absolute -top-2 w-64 sm:w-80 h-24 pointer-events-none opacity-65"
            fill="none"
          >
            <path
              d="M35 50 Q140 -8 245 50"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeDasharray="4 5"
            />
            <path d="M85 88 Q140 52 195 88" stroke="#00CFC1" strokeWidth="1.5" strokeOpacity="0.55" />
            <path d="M62 94 Q140 40 218 94" stroke="#00CFC1" strokeWidth="1.2" strokeOpacity="0.35" />
          </svg>

          <div className="translate-y-2">
            <PinBadge
              icon={BedDouble}
              label="Hostels"
              active={currentSlide.highlightPin === 'Hostels'}
            />
          </div>
          <div className="-translate-y-4">
            <PinBadge
              icon={Building2}
              label="PGs"
              active={currentSlide.highlightPin === 'PGs'}
            />
          </div>
          <div className="translate-y-2">
            <PinBadge
              icon={Users}
              label="Co-Living"
              active={currentSlide.highlightPin === 'Co-Living'}
            />
          </div>
        </div>

        {/* Building Showcase Card + Copy */}
        <div className="relative w-full max-w-md sm:max-w-lg flex flex-col items-center">
          <div className="relative w-full max-w-[340px] sm:max-w-[400px] rounded-[24px] overflow-hidden shadow-2xl border-2 border-white/25 bg-[#EAF9F6]">
            <img
              src="/images/building-hero.jpg"
              alt="Hostelzzz Modern Building"
              className="w-full h-40 sm:h-52 object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/35 to-transparent" />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="text-center mt-4 px-2 max-w-md"
            >
              <h2 className="font-heading text-lg sm:text-xl font-bold text-white leading-snug">
                {currentSlide.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/80 mt-1.5 leading-relaxed">
                {currentSlide.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Dual Lime-Teal Curve + White Strip with Dots & CTA */}
      <div className="relative bg-white text-[#101820] pt-5 pb-6 px-5 sm:px-8">
        <svg
          viewBox="0 0 390 42"
          preserveAspectRatio="none"
          className="absolute -top-9 left-0 right-0 w-full h-10 pointer-events-none"
        >
          <path d="M0 12 C120 44, 270 36, 390 6 L390 42 L0 42 Z" fill="#84CC16" />
          <path d="M0 20 C140 42, 260 18, 390 14 L390 42 L0 42 Z" fill="#00CFC1" />
          <path d="M0 28 C145 45, 255 28, 390 24 L390 42 L0 42 Z" fill="#FFFFFF" />
        </svg>

        <div className="max-w-md mx-auto flex items-center justify-between gap-4">
          {/* Pagination Dots */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Onboarding slides">
            {SLIDES.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIndex(idx)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIndex
                    ? 'w-6 bg-[#19B84B]'
                    : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="px-6 py-2.5 rounded-full hz-primary-gradient text-white font-semibold text-sm inline-flex items-center gap-2 shadow-md hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            <span>{slideIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
