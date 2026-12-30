import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Headphones,
  Home,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { propertyService } from '../../services/property.service';
import { formatINR, getErrorMessage } from '../../utils/format';

export function StaticInfoPage({ slug, title, subtitle, sections }) {
  const navigate = useNavigate();
  const [showTop, setShowTop] = useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);

  const cmsQuery = useQuery({
    queryKey: ['public', 'content', slug],
    queryFn: () => propertyService.getContentPage(slug),
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
    retry: false,
  });

  const livePage = cmsQuery.data?.page || null;
  const effectiveTitle = livePage?.title || title;
  const effectiveSubtitle = livePage?.subtitle || subtitle;
  const effectiveSections =
    Array.isArray(livePage?.sections) && livePage.sections.length > 0
      ? livePage.sections
      : sections || [];
  const isDraft = Boolean(livePage?.isDraftForLegalReview || livePage?.status === 'DRAFT');
  const updatedLabel = livePage?.updatedAt
    ? new Date(livePage.updatedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '30 Dec 2026';

  const isAbout = /about/i.test(effectiveTitle || '');
  const isPrivacy = /privacy/i.test(effectiveTitle || '');

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // PRF-ABT-01: About Hostelzzz
  if (isAbout) {
    const handleCopyVersion = async () => {
      try {
        await navigator.clipboard.writeText('1.0.0 (100)');
      } catch {
        // clipboard fallback ignored
      }
      toast.success('Copied version 1.0.0 (100)');
    };

    return (
      <div className="bg-[#F4F8F6] min-h-full pb-24">
        <div className="max-w-3xl mx-auto px-0 md:px-6 pt-0 md:pt-6 space-y-4">
          <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
            <svg
              className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
              viewBox="0 0 180 180"
              fill="none"
              aria-hidden="true"
            >
              <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  aria-label="Back to Profile"
                  className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  About Hostelzzz
                </h1>
              </div>
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" />
              </Link>
            </div>
          </header>

          <div className="px-5 md:px-0 space-y-4">
            {/* Brand Intro Card */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-6 shadow-sm flex flex-col items-center text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-[#06281F] flex items-center justify-center text-[#02D8B4] shrink-0">
                <svg className="w-9 h-9" viewBox="0 0 36 36" fill="none">
                  <path d="M6 16.5L18 7L30 16.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M11 16V28M25 16V28M11 22H25" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline font-bold text-xl text-[#06281F]">Hostelzzz</h2>
                <p className="text-sm text-[#52655F]">
                  Discover, book, and manage your stay with confidence.
                </p>
              </div>
            </section>

            {/* Our Mission */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                  {effectiveSections[0]?.heading || 'Our Mission'}
                </h2>
                {isDraft && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] text-[11px] font-semibold">
                    Draft — pending legal review
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-[#52655F]">
                {effectiveSections[0]?.body ||
                  'Hostelzzz makes discovering and running hostels, PGs, and co-living spaces simple, transparent, and trustworthy — with free 3-hour bed holds, direct owner settlements, and nearby adult Connect.'}
              </p>
            </section>

            {/* What we offer */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden shadow-sm">
              <div className="px-5 pt-5 pb-2">
                <h2 className="font-headline text-lg font-semibold text-[#06281F]">What we offer</h2>
              </div>
              <div className="divide-y divide-[#DEE5E1]">
                {[
                  {
                    Icon: ShieldCheck,
                    title: 'Verified Properties',
                    desc: 'Verified hostels pass owner KYC, real photo checks, mobile OTP verification, and admin checklists.',
                  },
                  {
                    Icon: Home,
                    title: 'Free 3-Hour Holds & Direct Rent',
                    desc: 'Hold a bed free for 3 hours (8 AM–9 PM IST). Customers and owners settle rent, advance, and deposit directly.',
                  },
                  {
                    Icon: Users,
                    title: 'Hostelzzz Connect (Adults 18+)',
                    desc: 'Connect is for all nearby adult users who opt into discovery — not restricted to a single hostel.',
                  },
                ].map((item) => (
                  <div key={item.title} className="px-5 py-4 flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                      <item.Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <h3 className="font-headline font-semibold text-base text-[#06281F]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#52655F]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                to="/explore"
                className="w-full min-h-12 px-5 py-3 rounded-2xl bg-[#006A62] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#06281F] transition"
              >
                <span>Explore Stays</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/support"
                className="w-full min-h-12 px-5 py-3 rounded-2xl border border-[#006A62] bg-white text-[#006A62] font-semibold text-sm flex items-center justify-center hover:bg-[#E6F7F2] transition"
              >
                <span>Contact Support</span>
              </Link>
            </div>

            {/* Links List */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl divide-y divide-[#DEE5E1] overflow-hidden shadow-sm">
              <Link
                to="/terms"
                className="w-full min-h-14 px-4 flex items-center justify-between gap-3 hover:bg-[#F4F8F6] transition"
              >
                <span className="font-medium text-sm text-[#06281F]">Terms &amp; Conditions</span>
                <ChevronRight className="w-5 h-5 text-[#52655F]" />
              </Link>
              <Link
                to="/privacy"
                className="w-full min-h-14 px-4 flex items-center justify-between gap-3 hover:bg-[#F4F8F6] transition"
              >
                <span className="font-medium text-sm text-[#06281F]">Privacy Policy</span>
                <ChevronRight className="w-5 h-5 text-[#52655F]" />
              </Link>
              <button
                type="button"
                onClick={() => toast.info('Opening Hostelzzz on the app store')}
                className="w-full min-h-14 px-4 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8F6] transition cursor-pointer"
              >
                <span className="font-medium text-sm text-[#06281F]">Rate Hostelzzz</span>
                <ChevronRight className="w-5 h-5 text-[#52655F]" />
              </button>
            </section>

            {/* Footer Meta */}
            <footer className="flex flex-col items-center text-center gap-1 py-2">
              <button
                type="button"
                onClick={handleCopyVersion}
                className="text-xs text-[#52655F] tabular-nums px-2 py-1 rounded-lg hover:bg-white cursor-pointer"
              >
                Version 1.0.0 (100)
              </button>
              <p className="text-xs text-[#52655F]">© 2026 Hostelzzz</p>
            </footer>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="top" className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-4">
        {/* 1. Deep Forest Green Header */}
        <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <svg
            className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
          >
            <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                aria-label="Back to Profile"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  {effectiveTitle}
                </h1>
                <p className="text-xs text-[#ABCEC0] tabular-nums truncate">
                  Last updated {updatedLabel}{isDraft ? ' · Draft for legal review' : ''}
                </p>
              </div>
            </div>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" />
            </Link>
          </div>
        </header>

        <div className="px-5 md:px-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Summary + On This Page TOC */}
          <div className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
            {/* Summary Card */}
            <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                  {isPrivacy ? <ShieldCheck className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <p className="text-sm text-[#06281F]">
                    {livePage?.summary || effectiveSubtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#52655F] tabular-nums">
                      Version {livePage?.version || '1.0'}
                    </span>
                    {isDraft && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] text-[10px] font-semibold">
                        Draft — for lawyer review
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isPrivacy && (
                <ul className="flex flex-col gap-2 pl-1 text-xs text-[#06281F]">
                  {[
                    "We collect only what's needed for bookings and stays",
                    'KYC documents are visible only to authorised staff of your property',
                    'You can request access to or deletion of your data',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* On this page */}
            <nav
              aria-label="On this page"
              className="bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden shadow-sm"
            >
              <div className="px-5 pt-4 pb-2 border-b border-[#DEE5E1]">
                <h2 className="font-headline font-semibold text-base text-[#06281F]">
                  On this page
                </h2>
              </div>
              <ol className="divide-y divide-[#DEE5E1]">
                {effectiveSections.map((s, idx) => (
                  <li key={s.heading}>
                    <a
                      href={`#section-${idx + 1}`}
                      className="min-h-12 px-5 py-2.5 flex items-center justify-between gap-3 text-sm text-[#06281F] hover:bg-[#E6F7F2] transition"
                    >
                      <span className="truncate">
                        {idx + 1}. {s.heading}
                      </span>
                      <ArrowDown className="w-4 h-4 text-[#006A62] shrink-0" />
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          {/* RIGHT: Sections + Privacy Actions / Help Card */}
          <div className="lg:col-span-8 space-y-4">
            <article className="bg-white border border-[#DEE5E1] rounded-3xl p-5 sm:p-6 shadow-sm divide-y divide-[#DEE5E1]">
              {effectiveSections.map((s, idx) => (
                <section
                  key={s.heading}
                  id={`section-${idx + 1}`}
                  className="py-5 first:pt-0 last:pb-0 scroll-mt-6 flex flex-col gap-2.5"
                >
                  <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                    {idx + 1}. {s.heading}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#52655F]">{s.body}</p>
                  {isPrivacy && idx === 0 && (
                    <div className="overflow-x-auto rounded-2xl border border-[#DEE5E1] mt-1">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#F4F8F6] text-[#06281F] border-b border-[#DEE5E1]">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Data type</th>
                            <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Purpose</th>
                            <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Retention</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DEE5E1] text-[#52655F]">
                          <tr>
                            <td className="px-3 py-2.5 font-medium text-[#06281F]">Account &amp; phone</td>
                            <td className="px-3 py-2.5">Login &amp; alerts</td>
                            <td className="px-3 py-2.5">Active account</td>
                          </tr>
                          <tr>
                            <td className="px-3 py-2.5 font-medium text-[#06281F]">KYC ID proof</td>
                            <td className="px-3 py-2.5">Stay verification</td>
                            <td className="px-3 py-2.5">Legal mandate</td>
                          </tr>
                          <tr>
                            <td className="px-3 py-2.5 font-medium text-[#06281F]">Payment refs</td>
                            <td className="px-3 py-2.5">Rent &amp; receipts</td>
                            <td className="px-3 py-2.5">Tax records</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              ))}
            </article>

            {/* Manage Your Privacy (PRF-PRV-01 only) */}
            {isPrivacy && (
              <section className="bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden shadow-sm">
                <div className="px-5 pt-4 pb-2 border-b border-[#DEE5E1]">
                  <h2 className="font-headline font-semibold text-base text-[#06281F]">
                    Manage your privacy
                  </h2>
                </div>
                <div className="divide-y divide-[#DEE5E1]">
                  <Link
                    to="/notifications"
                    className="w-full min-h-14 px-5 flex items-center justify-between gap-3 hover:bg-[#F4F8F6] transition"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Bell className="w-5 h-5 text-[#006A62] shrink-0" />
                      <span className="font-medium text-sm text-[#06281F] truncate">
                        Notification &amp; communication preferences
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
                  </Link>
                  <Link
                    to="/my-stay/community"
                    className="w-full min-h-14 px-5 flex items-center justify-between gap-3 hover:bg-[#F4F8F6] transition"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Eye className="w-5 h-5 text-[#006A62] shrink-0" />
                      <span className="font-medium text-sm text-[#06281F] truncate">
                        Connect profile visibility
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toast.success('Data export request REQ-2026-419 submitted.')}
                    className="w-full min-h-14 px-5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8F6] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Download className="w-5 h-5 text-[#006A62] shrink-0" />
                      <span className="font-medium text-sm text-[#06281F] truncate">
                        Request a copy of my data
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteSheetOpen(true)}
                    className="w-full min-h-14 px-5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8F6] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Trash2 className="w-5 h-5 text-[#B42318] shrink-0" />
                      <span className="font-medium text-sm text-[#B42318] truncate">
                        Delete my account
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-[#B42318] shrink-0" />
                  </button>
                </div>
              </section>
            )}

            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline font-semibold text-base text-[#06281F]">
                  {isPrivacy ? 'Grievance & contact' : 'Questions about these terms?'}
                </h2>
                <p className="text-sm text-[#52655F]">
                  {isPrivacy ? 'Grievance Officer' : 'Our support team can help.'}
                </p>
                {isPrivacy && (
                  <a
                    href="mailto:privacy@hostelzzz.in"
                    className="font-medium text-sm text-[#006A62] underline w-fit hover:text-[#06281F]"
                  >
                    privacy@hostelzzz.in
                  </a>
                )}
              </div>
              <Link
                to="/support"
                className="w-full sm:w-fit min-h-12 px-5 rounded-2xl border border-[#006A62] bg-white text-[#006A62] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#E6F7F2] transition"
              >
                <Headphones className="w-4 h-4" />
                <span>Contact Support</span>
              </Link>
            </section>
          </div>
        </div>
      </div>

      {/* Delete Account Sheet (PRF-PRV-01) */}
      {deleteSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setDeleteSheetOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <h2 className="font-headline text-lg font-semibold text-[#06281F]">Delete account?</h2>
            <p className="text-sm text-[#52655F]">
              Account deletion is handled in a dedicated verification step. Active stays or unpaid
              rent balances must be settled before deletion can proceed.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteSheetOpen(false)}
                className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-[#06281F] font-semibold text-sm hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <Link
                to="/profile?action=delete"
                className="flex-1 min-h-12 rounded-2xl bg-[#B42318] text-white font-semibold text-sm flex items-center justify-center hover:opacity-90"
              >
                Continue
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Floating Back to Top */}
      {showTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 right-5 z-30 w-12 h-12 rounded-full bg-white border border-[#DEE5E1] text-[#006A62] shadow-md flex items-center justify-center hover:bg-[#E6F7F2] transition cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

export function PartnerWithUsPage() {
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();
  const [billingCycle, setBillingCycle] = useState('MONTHLY');
  const plansQuery = useQuery({ queryKey: ['public-plans'], queryFn: propertyService.listPlans });

  const onSubmit = async (values) => {
    try {
      const res = await authService.submitPartnerLead({
        ...values,
        propertyCount: Number(values.propertyCount || 1),
        totalBedsEstimate: Number(values.totalBedsEstimate || 20),
      });
      toast.success(res.message);
      reset();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const plans = plansQuery.data?.plans || [];
  const isYearly = billingCycle === 'ANNUAL';

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-10">
      <div className="hz-header-gradient text-white rounded-[28px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-[#02D8B4]">
            <Building2 className="w-4 h-4" /> Hostelzzz Partner + Marketplace
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold">
            Digitize Your Hostel, PG or Co-Living Chain
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Manage rooms & bed-level inventory, automate monthly rent invoices, capture meal RSVPs before cooking, track staff attendance & expenses, and receive verified bookings.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/owner/register" className="px-5 py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm shadow-md">
              Start free for 3 months
            </Link>
            <Link to="/owner/login" className="px-5 py-3 rounded-xl bg-white/15 text-white font-bold text-sm">
              Owner Portal Login
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-5 bg-white text-[#06281F] rounded-2xl p-5 space-y-3 shadow-xl">
          <h2 className="font-heading font-bold text-lg">Request Partner Onboarding</h2>
          <input required placeholder="Your Full Name" {...register('name')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          <input required type="email" placeholder="Business Email" {...register('email')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Phone" {...register('phone')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input required placeholder="City" {...register('city')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Properties Count" {...register('propertyCount')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input type="number" placeholder="Approx Total Beds" {...register('totalBedsEstimate')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl hz-primary-gradient text-white font-bold text-sm cursor-pointer"
          >
            {isSubmitting ? 'Submitting...' : 'Request Demo & Callback'}
          </button>
        </form>
      </div>

      {/* Partner Subscription Plans */}
      <div className="space-y-5">
        <div className="text-center space-y-2">
          <h2 className="font-heading text-2xl font-extrabold text-[#06281F]">
            Simple Per-Hostel Plans · Start Free for 3 Months
          </h2>
          <p className="text-xs sm:text-sm text-[#52655F]">
            {isYearly ? '3 months free + 12 months = 15 months' : '3 months free + 1 month'} · Prices exclude GST
          </p>
          <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#DEE5E1] mt-2">
            <button
              type="button"
              onClick={() => setBillingCycle('MONTHLY')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                !isYearly ? 'bg-[#06281F] text-white' : 'text-[#52655F] hover:text-[#06281F]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('ANNUAL')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                isYearly ? 'bg-[#06281F] text-white' : 'text-[#52655F] hover:text-[#06281F]'
              }`}
            >
              Yearly (Save more)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const monthlyPaise = plan.billingCycles?.monthlyPaise || 0;
            const annualPaise = plan.billingCycles?.annualPaise || 0;
            const displayMonthlyPaise = isYearly ? Math.round(annualPaise / 12) : monthlyPaise;
            const isFree = displayMonthlyPaise === 0;
            return (
              <div
                key={plan._id}
                className={`hz-card p-5 flex flex-col justify-between ${
                  plan.isFeatured ? 'ring-2 ring-[#006A62]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading font-bold text-lg text-[#06281F]">{plan.name}</h3>
                    {plan.isFeatured && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-bold">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#52655F] mt-1">{plan.tagline || plan.description}</p>

                  <div className="mt-4 space-y-0.5">
                    {plan.showListPrice && plan.listMonthlyPaise > 0 && (
                      <div className="text-xs line-through text-[#52655F] tabular-nums">
                        {formatINR(plan.listMonthlyPaise)}/mo
                      </div>
                    )}
                    <div className="font-heading text-3xl font-extrabold text-[#06281F] tabular-nums">
                      {formatINR(displayMonthlyPaise)}
                      <span className="text-xs font-medium text-[#52655F]">/month</span>
                    </div>
                    <div className="text-[11px] text-[#006A62] font-medium">
                      {isFree
                        ? 'Free forever per hostel'
                        : isYearly
                          ? `Billed ${formatINR(annualPaise)}/yr · 3 months free + 12 months = 15 months`
                          : '3 months free + 1 month · excl. GST'}
                    </div>
                  </div>

                  <ul className="mt-4 space-y-1.5 text-xs text-[#06281F]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                      <span>1 hostel per plan (add unlimited hostels)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                      <span>
                        {plan.extraBedPaisePerDay > 0
                          ? `Up to 100 beds included (+${plan.extraBedPaisePerDay}p/extra bed/day)`
                          : 'Listing, phone, directions & hostel offers'}
                      </span>
                    </li>
                    {plan.entitlements?.leads && (
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" /> Leads, alerts &amp; bed vacancy
                      </li>
                    )}
                    {plan.entitlements?.requestHold && (
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" /> 3-hr Hold, residents, rent &amp; reports
                      </li>
                    )}
                    {plan.entitlements?.myStay && (
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" /> My Stay, food RSVP, Wi-Fi &amp; community
                      </li>
                    )}
                  </ul>
                </div>
                <Link
                  to="/owner/register"
                  className="mt-5 block text-center py-2.5 rounded-xl bg-[#06281F] text-white font-bold text-xs hover:bg-[#006A62] transition"
                >
                  {isFree ? 'Start free' : `Start 3 months free (${plan.name})`}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
