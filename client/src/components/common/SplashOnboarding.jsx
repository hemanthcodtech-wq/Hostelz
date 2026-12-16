import { useEffect, useState } from 'react';
import HostelzzzLogo from './HostelzzzLogo';
import StitchCustomerAuthFlow from '../auth/StitchCustomerAuthFlow';

export default function SplashOnboarding({ onComplete }) {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 bg-[#06281F] text-white flex flex-col items-center justify-between px-6 py-10 overflow-hidden">
        <div className="h-4" />

        <div className="flex flex-col items-center text-center">
          <HostelzzzLogo theme="dark" size="lg" showTagline showCategories flankTagline />
          <div className="mt-8 w-44">
            <div className="h-1 w-full rounded-full bg-[#16362C] overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-[#02D8B4] animate-pulse" />
            </div>
            <p className="mt-2.5 text-[11px] font-medium tracking-wide text-[#ABCEC0]">
              Initializing Hostelzzz
            </p>
          </div>
        </div>

        {/* Subtle architectural outline at bottom (HZ-RES-001-V2) */}
        <svg
          viewBox="0 0 390 64"
          className="w-full max-w-md h-14 text-[#16362C] opacity-70 pointer-events-none"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 64V26H52V64M68 64V14H124V64M140 64V30H194V64M210 64V10H268V64M284 64V22H338V64M348 64V36H382V64"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    );
  }

  return <StitchCustomerAuthFlow initialStep="welcome" onComplete={onComplete} />;
}
