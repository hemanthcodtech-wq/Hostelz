import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ChevronRight,
  Eye,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import HostelzzzLogo from '../common/HostelzzzLogo';
import { adminService } from '../../services/admin.service';
import {
  AdminConfirmDialog,
  AdminSheet,
} from '../superadmin/SuperAdminStitchUI';
import { getInitials } from '../../utils/format';

const BADGE_STYLE_MAP = {
  error: 'bg-[#FCEDEA] text-[#B42318]',
  warning: 'bg-[#FFF4DB] text-[#79510E]',
  mint: 'bg-[#E6F7F2] text-[#006A62]',
  active: 'bg-white text-[#006A62] border border-[#D2E7DF]',
};

export default function SuperAdminStitchDrawer({
  open,
  onClose,
  user,
  owners = [],
  badges = {},
  sections = [],
  onLogout,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [ownerPickerOpen, setOwnerPickerOpen] = useState(false);

  const goTo = (path) => {
    onClose?.();
    navigate(path);
  };

  const isRouteActive = (item) => {
    if (item.exact) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  const handlePreviewOwner = async (org) => {
    try {
      await adminService.logAuditAction({
        action: 'VIEW_AS_OWNER_READONLY',
        resourceType: 'Organization',
        resourceId: org._id,
        description: `Opened read-only owner view preview for ${org.name}`,
      });
    } catch {
      // non-blocking audit call
    }
    setOwnerPickerOpen(false);
    onClose?.();
    toast.success(`Opening ${org.name} · read-only preview logged`);
    navigate(`/admin/owners?inspect=${org._id}`);
  };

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
              aria-label="Super Admin navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-[86%] max-w-[340px] h-full bg-[#F8FAF9] flex flex-col overflow-y-auto no-scrollbar border-r border-[#DEE5E1]"
            >
              {/* Solid Deep Forest Green Straight-Bottom Header */}
              <header className="bg-[#06281F] text-white px-4 pt-5 pb-4 flex flex-col gap-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <Link to="/admin/dashboard" onClick={onClose} aria-label="Hostelzzz Admin Overview">
                    <HostelzzzLogo theme="dark" size="sm" showTagline />
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close admin menu"
                    className="w-11 h-11 -mr-2 rounded-full inline-flex items-center justify-center text-white hover:bg-[#153D32] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                </div>

                {/* Admin Profile Row */}
                <button
                  type="button"
                  onClick={() => goTo('/admin/settings')}
                  className="min-h-[68px] flex items-center justify-between gap-3 rounded-lg p-1.5 -mx-1.5 text-left hover:bg-[#153D32] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-12 h-12 rounded-full bg-[#153D32] border-2 border-[#31574B] text-[#02D8B4] font-heading font-semibold text-base inline-flex items-center justify-center shrink-0">
                      {getInitials(user?.fullName, 'SA')}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                      <span className="font-heading text-base font-semibold text-white truncate leading-snug">
                        {user?.fullName || 'Super Admin'}
                      </span>
                      <span className="text-xs text-[#C4DDD6] truncate">
                        {user?.email || 'admin@hostelzzz.in'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 h-5 bg-[#153D32] border border-[#31574B] text-[#02D8B4] text-[10px] font-medium px-2 rounded-full">
                          <ShieldCheck className="w-3 h-3" />
                          Super admin
                        </span>
                        {user?.mfaEnabled && (
                          <span className="inline-flex items-center h-5 bg-[#153D32] border border-[#31574B] text-[#C4DDD6] text-[10px] font-medium px-2 rounded-full">
                            2-step on
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#C4DDD6] shrink-0" strokeWidth={1.75} />
                </button>
              </header>

              {/* Drawer Body */}
              <div className="px-4 py-4 flex flex-col gap-4 flex-1">
                <nav aria-label="Super Admin modules" className="flex flex-col gap-4">
                  {sections.map((section) => (
                    <div key={section.title} className="flex flex-col gap-2">
                      <h2 className="text-xs font-medium text-[#52655F] px-1">
                        {section.title}
                      </h2>
                      <div className="bg-white rounded-xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
                        {section.items.map((item) => {
                          const Icon = item.icon;
                          const active = isRouteActive(item);
                          const badge = item.badgeKey ? badges[item.badgeKey] : null;
                          const badgeTone = active ? 'active' : badge?.tone || 'mint';

                          return (
                            <button
                              key={item.to}
                              type="button"
                              onClick={() => goTo(item.to)}
                              className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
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
                                {badge?.label && (
                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                                      BADGE_STYLE_MAP[badgeTone] || BADGE_STYLE_MAP.mint
                                    }`}
                                  >
                                    {badge.label}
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
                  <div className="bg-white rounded-xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => goTo('/')}
                      className="w-full min-h-[48px] px-3.5 py-2.5 hover:bg-[#F8FAF9] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <ArrowLeftRight className="w-[18px] h-[18px] text-[#008B80] shrink-0" strokeWidth={1.75} />
                        <span className="text-sm font-medium text-[#06281F] truncate">
                          View customer app
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOwnerPickerOpen(true)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 hover:bg-[#F8FAF9] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Eye className="w-[18px] h-[18px] text-[#008B80] shrink-0" strokeWidth={1.75} />
                        <span className="text-sm font-medium text-[#06281F] truncate">
                          View as owner · read-only
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" strokeWidth={1.75} />
                    </button>
                  </div>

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

      {/* View as owner (read-only) picker sheet */}
      <AdminSheet
        open={ownerPickerOpen}
        onClose={() => setOwnerPickerOpen(false)}
        title="View as owner · read-only"
        subtitle="All write actions disabled · Session logged in audit log"
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-2">
          {owners.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-xs text-[#52655F]">
              No owner organizations loaded yet. Visit the Owners directory to inspect an organization.
            </div>
          ) : (
            owners.slice(0, 10).map((org) => (
              <button
                key={org._id}
                type="button"
                onClick={() => handlePreviewOwner(org)}
                className="w-full min-h-[56px] p-3 rounded-xl bg-white border border-[#DEE5E1] hover:bg-[#E6F7F2] hover:border-[#006A62] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#06281F] truncate">
                    {org.ownerUser?.fullName || org.name}
                  </div>
                  <div className="text-xs text-[#52655F] truncate">
                    {org.name} · {org.city || org.address?.city || 'India'} · {org.propertiesCount ?? 0} properties
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium shrink-0">
                  Open
                </span>
              </button>
            ))
          )}
        </div>
      </AdminSheet>

      <AdminConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        title="Log out of Hostelzzz admin?"
        message="Your current admin session will be revoked and you will need to sign back in."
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
