import { Outlet } from 'react-router-dom';
import HostelzzzLogo from '../components/common/HostelzzzLogo';

export default function AuthLayout() {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-12">
      {/* Desktop Split-Screen Branded Visual Left Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-[#06281F] text-white flex-col justify-between p-12 overflow-hidden">
        <div className="relative z-10">
          <HostelzzzLogo theme="dark" size="lg" showTagline showCategories flankTagline />
        </div>

        <div className="relative z-10 max-w-xl my-auto">
          <div className="rounded-2xl overflow-hidden border border-[#2D4D42] mb-8">
            <img
              src="/images/room-lakeview.jpg"
              alt="Modern Hostelzzz Room"
              className="w-full h-72 object-cover"
            />
          </div>
          <h1 className="font-heading text-3xl font-semibold leading-tight">
            Find your stay. Feel at home.
          </h1>
          <p className="mt-3 text-sm text-[#ABCEC0] leading-relaxed">
            Real-time bed selection, verified properties, digital rent &amp; receipts, daily meal RSVPs, and transparent stay management.
          </p>
        </div>

        <div className="relative z-10 text-xs text-white/65">
          © {new Date().getFullYear()} Hostelzzz • Book • Stay • Manage
        </div>
      </div>

      {/* Auth Form Area */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col min-h-dvh bg-white">
        <Outlet />
      </div>
    </div>
  );
}
