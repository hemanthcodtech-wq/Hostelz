import { Outlet } from 'react-router-dom';
import HostelzzzLogo from '../components/common/HostelzzzLogo';

export default function AuthLayout() {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-12">
      {/* Desktop Split-Screen Branded Visual Left Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative hz-splash-gradient text-white flex-col justify-between p-12 overflow-hidden">
        <div className="relative z-10">
          <HostelzzzLogo theme="dark" size="lg" showTagline showCategories flankTagline />
        </div>

        <div className="relative z-10 max-w-xl my-auto">
          <div className="rounded-[26px] overflow-hidden shadow-2xl border border-white/20 mb-8">
            <img
              src="/images/room-lakeview.jpg"
              alt="Modern Hostelzzz Room"
              className="w-full h-72 object-cover"
            />
          </div>
          <h1 className="font-heading text-3xl font-extrabold leading-tight">
            One platform to discover, book, stay & manage modern shared living.
          </h1>
          <p className="mt-3 text-sm text-white/80 leading-relaxed">
            Real-time bed selection, verified properties, digital rent & receipts, daily meal RSVPs, and transparent multi-property SaaS operations.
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
