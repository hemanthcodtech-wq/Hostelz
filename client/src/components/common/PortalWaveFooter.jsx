import { Link } from 'react-router-dom';
import HostelzzzLogo from './HostelzzzLogo';

/**
 * Shared Customer-style Wavy Deep Forest-Teal Footer across portals on tablet & desktop.
 */
export default function PortalWaveFooter({
  description = 'Verified Hostels, PGs, Co-Living & Long Stays with bed-level booking, digital rent payments, and smart property management.',
  columns = [],
}) {
  return (
    <footer
      className="hidden md:block relative text-white/85 pt-14 pb-10 mt-auto overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #03262E 0%, #053E47 60%, #075960 100%)',
      }}
    >
      <svg
        viewBox="0 0 1440 44"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 w-full h-10 pointer-events-none"
      >
        <path d="M0 0 H1440 V20 C1080 46, 360 -4, 0 24 Z" fill="#F7FAFC" />
        <path d="M0 24 C360 -2, 1080 46, 1440 20 L1440 28 C1080 52, 360 4, 0 30 Z" fill="#19B84B" fillOpacity="0.65" />
      </svg>

      <div className="max-w-[1440px] mx-auto px-5 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
        <div>
          <HostelzzzLogo theme="dark" size="sm" />
          <p className="mt-3 text-xs text-white/70 leading-relaxed">{description}</p>
        </div>

        {columns.map((col) => (
          <div key={col.heading}>
            <h4 className="font-heading font-bold text-white mb-3">{col.heading}</h4>
            <ul className="space-y-2 text-xs">
              {col.links.map((lnk) => (
                <li key={lnk.to + lnk.label}>
                  <Link
                    to={lnk.to}
                    onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })}
                    className="hover:text-[#00CFC1] transition-colors"
                  >
                    {lnk.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
