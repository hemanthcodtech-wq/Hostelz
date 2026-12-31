import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  Gem,
  LogOut,
  X,
} from 'lucide-react';
import HostelzzzLogo from '../common/HostelzzzLogo';
import { OwnerConfirmDialog } from '../owner/OwnerStitchUI';
import { getInitials } from '../../utils/format';

const BADGE_STYLE_MAP = {
  error: 'bg-[#FCEDEA] text-[#B42318]',
  warning: 'bg-[#FFF4DB] text-[#79510E]',
  mint: 'bg-[#E6F7F2] text-[#006A62]',
  active: 'bg-white text-[#006A62] border border-[#D2E7DF]',
};

export default function OwnerStitchDrawer({
  open,
  onClose,
  user,
  memberships = [],
  activeOrganizationId,
  activePropertyId,
  properties = [],
  onSelectOrganization,
  onSelectProperty,
  subscriptionPlanName = 'Owner Plan',
  subscriptionMeta = '',
  nextPlanCode = null,
  badges = {},
  portalSwitches = [],
  sections = [],
  onLogout,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const goTo = (path) => {
    onClose?.();
    navigate(path);
  };

  const isRouteActive = (item) => {
    if (item.exact) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  const activeProperty = properties.find((p) => p._id === activePropertyId);
  const scopeLabel = activeProperty
    ? activeProperty.name
    : `All properties (${properties.length})`;

  return (
    <>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              className="fixed inset-0 bg-[#06281F]/50"
            />

            <motion.aside
              aria-label="Owner navigation menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-[86%] max-w-[340px] h-full bg-[#F8FAF9] flex flex-col overflow-y-auto no-scrollbar border-r border-[#DEE5E1]"
            >
              {/* Deep Forest Straight-Bottom Header */}
              <header className="bg-[#06281F] text-white px-4 pt-6 pb-4 flex flex-col gap-4 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <Link to="/owner/dashboard" onClick={onClose} aria-label="Hostelzzz Owner Home">
                    <HostelzzzLogo theme="dark" size="sm" showTagline />
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close navigation drawer"
                    className="w-11 h-11 -mr-2 rounded-full inline-flex items-center justify-center text-white hover:bg-[#153D32] transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                </div>

                {/* Profile Block (no phone number in header per OW-NAV-01) */}
                <button
                  type="button"
                  onClick={() => goTo('/owner/settings')}
                  className="min-h-[68px] flex items-center justify-between gap-3 rounded-lg p-1.5 -mx-1.5 text-left hover:bg-[#153D32] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-14 h-14 rounded-full bg-[#153D32] border-2 border-[#31574B] text-[#02D8B4] font-heading font-semibold text-xl inline-flex items-center justify-center overflow-hidden shrink-0">
                      {user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getInitials(user?.fullName, 'OW')
                      )}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                      <span className="font-heading text-[17px] font-semibold text-white truncate leading-snug">
                        {user?.fullName || 'Hostelzzz Owner'}
                      </span>
                      <span className="text-xs text-[#ABCEC0] truncate">
                        {user?.email || ''}
                      </span>
                      <span className="mt-0.5 inline-flex items-center gap-1 h-6 bg-[#153D32] border border-[#31574B] text-[#02D8B4] text-[11px] font-medium px-2.5 rounded-full w-fit">
                        <BadgeCheck className="w-3 h-3" />
                        Owner
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#ABCEC0] shrink-0" strokeWidth={1.75} />
                </button>
              </header>

              {/* Drawer Body */}
              <div className="px-4 py-4 flex flex-col gap-4 flex-1">
                {/* Workspace Card */}
                <section
                  aria-label="Active organisation and property"
                  className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
                >
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="drawer-org-select" className="text-xs font-medium text-[#52655F]">
                      Organisation
                    </label>
                    <div className="relative">
                      <select
                        id="drawer-org-select"
                        value={activeOrganizationId || ''}
                        onChange={(e) => onSelectOrganization?.(e.target.value)}
                        className="w-full min-h-[44px] appearance-none bg-[#E6F7F2] rounded-lg border border-[#DEE5E1] pl-3 pr-9 py-2 text-sm font-medium text-[#06281F] focus:outline-none focus:border-[#006A62] cursor-pointer"
                      >
                        {memberships.map((m) => {
                          const orgId = m.organization?._id || m.organization;
                          const orgName = m.organization?.name || 'Organization';
                          return (
                            <option key={orgId} value={orgId}>
                              {orgName}
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#52655F] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="drawer-prop-select" className="text-xs font-medium text-[#52655F]">
                      Property
                    </label>
                    <div className="relative">
                      <select
                        id="drawer-prop-select"
                        value={activePropertyId || ''}
                        onChange={(e) => onSelectProperty?.(e.target.value || null)}
                        className="w-full min-h-[44px] appearance-none bg-[#E6F7F2] rounded-lg border border-[#DEE5E1] pl-3 pr-9 py-2 text-sm font-medium text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62] cursor-pointer"
                      >
                        <option value="">All properties ({properties.length})</option>
                        {properties.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#52655F] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>
                </section>

                {/* Subscription Plan Card */}
                <section
                  aria-label="Subscription plan summary"
                  className="bg-white border border-[#DEE5E1] rounded-xl p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#E6F7F2] inline-flex items-center justify-center shrink-0">
                      <Gem className="w-5 h-5 text-[#008B80]" strokeWidth={1.75} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {subscriptionPlanName || 'Owner Plan'}
                      </span>
                      <span className="text-xs text-[#52655F] truncate">{scopeLabel}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DEE5E1]">
                    <p className="text-xs text-[#52655F] tabular-nums truncate">
                      {subscriptionMeta || 'Manage plan limits & billing'}
                    </p>
                    <button
                      type="button"
                      onClick={() => goTo('/owner/subscription')}
                      className="text-xs font-medium text-[#006A62] hover:underline shrink-0 cursor-pointer py-1"
                    >
                      {nextPlanCode ? `Upgrade to ${nextPlanCode.charAt(0) + nextPlanCode.slice(1).toLowerCase()} →` : 'Manage →'}
                    </button>
                  </div>
                </section>

                {nextPlanCode && (
                  <button
                    type="button"
                    onClick={() => goTo('/owner/subscription')}
                    className="w-full rounded-xl bg-[#06281F] text-white p-3.5 flex items-center justify-between gap-2 text-left hover:opacity-95 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider text-[#02D8B4] font-semibold block">
                        Unlock more tools
                      </span>
                      <span className="font-heading text-sm font-semibold block truncate">
                        Upgrade to {nextPlanCode.charAt(0) + nextPlanCode.slice(1).toLowerCase()}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#02D8B4] shrink-0" />
                  </button>
                )}

                {/* Grouped Navigation Modules */}
                <nav aria-label="Owner modules" className="flex flex-col gap-4">
                  {sections.map((section) => (
                    <div key={section.title} className="flex flex-col gap-2">
                      <div className="flex items-center gap-2 px-1">
                        <span className="text-xs font-medium text-[#52655F]">
                          {section.title}
                        </span>
                        {section.sectionPill && (
                          <span className="text-[11px] font-medium bg-[#E6F7F2] text-[#006A62] px-2 py-0.5 rounded-full">
                            {section.sectionPill}
                          </span>
                        )}
                      </div>

                      <div className="bg-white rounded-xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
                        {section.items.map((item) => {
                          const Icon = item.icon;
                          const active = isRouteActive(item);
                          const badge = item.badgeKey ? badges[item.badgeKey] : null;
                          const badgeLabel = badge?.label ?? item.pill ?? null;
                          const badgeTone = active
                            ? 'active'
                            : badge?.tone || 'mint';

                          return (
                            <button
                              key={item.to}
                              type="button"
                              onClick={() => goTo(item.to)}
                              className={`w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#E6F7F2] text-[#006A62]'
                                  : 'bg-white hover:bg-[#F8FAF9] text-[#06281F]'
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <Icon className="w-[18px] h-[18px] text-[#008B80] shrink-0" strokeWidth={1.75} />
                                <span
                                  className={`text-sm truncate ${
                                    active ? 'font-semibold text-[#006A62]' : 'font-normal text-[#06281F]'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </span>

                              <span className="flex items-center gap-1.5 shrink-0">
                                {badgeLabel && (
                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                                      BADGE_STYLE_MAP[badgeTone] || BADGE_STYLE_MAP.mint
                                    }`}
                                  >
                                    {badgeLabel}
                                  </span>
                                )}
                                <ChevronRight className="w-4 h-4 text-[#52655F]" strokeWidth={1.75} />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </nav>

                {/* Drawer Footer */}
                <footer className="pt-1 flex flex-col gap-3">
                  {portalSwitches.length > 0 && (
                    <div className="bg-white rounded-xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
                      {portalSwitches.map((sw) => {
                        const Icon = sw.icon;
                        return (
                          <button
                            key={sw.to}
                            type="button"
                            onClick={() => goTo(sw.to)}
                            className="w-full min-h-[50px] px-3.5 py-2.5 hover:bg-[#F8FAF9] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <Icon className="w-[18px] h-[18px] text-[#008B80] shrink-0" strokeWidth={1.75} />
                              <span className="text-sm font-medium text-[#06281F] truncate">
                                {sw.label}
                              </span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" strokeWidth={1.75} />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => setConfirmLogoutOpen(true)}
                      className="w-full min-h-[48px] rounded-lg bg-white border border-[#B42318] text-[#B42318] text-sm font-medium px-4 inline-flex items-center justify-center gap-2 hover:bg-[#FCEDEA] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" strokeWidth={1.75} />
                      Log out
                    </button>
                  )}

                  <p className="text-xs text-[#52655F] text-center pb-3 tabular-nums">
                    Version 1.0.0
                  </p>
                </footer>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <OwnerConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        title="Log out of Hostelzzz?"
        message="You will need to sign in again to manage your properties and residents."
        confirmLabel="Log out"
        destructive
        onConfirm={() => {
          setConfirmLogoutOpen(false);
          onClose?.();
          onLogout?.();
        }}
      />
    </>
  );
}
