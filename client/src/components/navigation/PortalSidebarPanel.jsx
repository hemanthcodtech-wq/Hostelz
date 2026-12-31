import { Link, NavLink } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { getInitials } from '../../utils/format';

/**
 * Customer-Profile-style Desktop Collapsible Left Sidebar Panel for Owner Portal & Super Admin.
 * Uses the exact Curved Teal User Header Card + Counters Strip + Mint Portal Switcher +
 * Grouped White Rounded Navigation Cards with colored icons, active emerald pill highlight, and chevrons.
 */
export default function PortalSidebarPanel({
  collapsed = false,
  onToggleCollapse,
  user = null,
  portalRoleLabel = 'Verified',
  profileTo = '/',
  stats = [],
  portalSwitches = [],
  extraBanner = null,
  sections = [],
  onLogout,
}) {
  if (collapsed) {
    return (
      <aside className="hidden lg:flex flex-col w-[76px] shrink-0 sticky top-[96px] max-h-[calc(100dvh-116px)] space-y-3">
        <div className="rounded-[24px] bg-white border border-slate-100 shadow-sm overflow-hidden flex flex-col items-center py-3 px-2 gap-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand navigation"
            className="w-11 h-11 rounded-2xl bg-[#06281F] text-[#02D8B4] flex items-center justify-center shadow-sm cursor-pointer hover:bg-[#0D1F1A] transition"
          >
            <PanelLeftOpen className="w-5 h-5" />
          </button>

          <div className="w-full h-px bg-[#DEE5E1] my-1" />

          <div className="w-full overflow-y-auto no-scrollbar max-h-[calc(100dvh-290px)] flex flex-col items-center gap-1">
            {sections.flatMap((s) => s.items).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.exact}
                  title={item.label}
                  className={({ isActive }) =>
                    `w-11 h-11 rounded-xl flex items-center justify-center transition shrink-0 ${
                      isActive
                        ? 'bg-[#E6F7F2] text-[#006A62] ring-1 ring-[#D2E7DF]'
                        : 'text-[#52655F] hover:bg-[#F3FFF9] hover:text-[#06281F]'
                    }`
                  }
                >
                  <Icon className={`w-5 h-5 ${item.color || ''}`} />
                </NavLink>
              );
            })}
          </div>

          {onLogout && (
            <>
              <div className="w-full h-px bg-[#DEE5E1] my-1" />
              <button
                type="button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
                className="w-11 h-11 rounded-xl bg-[#F4F8F6] hover:bg-rose-50 text-[#B42318] flex items-center justify-center cursor-pointer transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden lg:flex flex-col w-72 shrink-0 sticky top-[96px] max-h-[calc(100dvh-116px)] space-y-3.5">
      {/* Stitch Deep Forest Profile Card */}
      <div className="rounded-2xl overflow-hidden bg-white border border-[#DEE5E1] shrink-0">
        <div className="bg-[#06281F] text-white px-4 pt-4 pb-5 relative overflow-hidden">
          <div className="flex items-start justify-between gap-2 relative z-10">
            <Link to={profileTo} className="flex items-center gap-3 min-w-0 flex-1 group">
              <div className="w-12 h-12 rounded-full border-2 border-[#02D8B4] overflow-hidden bg-[#16362C] flex items-center justify-center shrink-0">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-heading text-base font-bold text-[#02D8B4]">
                    {getInitials(user?.fullName, 'HZ')}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-heading text-sm font-semibold truncate text-white group-hover:text-[#02D8B4] transition">
                  {user?.fullName || 'Hostelzzz Team'}
                </div>
                <div className="text-[11px] text-[#ABCEC0] truncate">{user?.email || ''}</div>
                <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-[#02D8B4] text-[10px] font-semibold">
                  <CheckCircle2 className="w-3 h-3 text-[#02D8B4]" />
                  {portalRoleLabel}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse navigation"
              className="p-1.5 rounded-xl bg-[#16362C] border border-[#2D4D42] hover:bg-[#003732] text-white transition cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {stats.length > 0 && (
          <div
            className="grid gap-1 px-3 py-2.5 text-center bg-white border-t border-[#DEE5E1]"
            style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
          >
            {stats.map((st) => (
              <div key={st.label}>
                <div className={`font-heading text-sm font-semibold tabular-nums ${st.color || 'text-[#06281F]'}`}>
                  {st.value}
                </div>
                <div className="text-[10px] font-medium text-[#52655F] truncate">{st.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Navigation Sections in Stitch Grouped White Cards */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-0.5 pb-2">
        {portalSwitches.length > 0 && (
          <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-1.5 space-y-1">
            {portalSwitches.map((sw) => {
              const Icon = sw.icon;
              return (
                <Link
                  key={sw.to}
                  to={sw.to}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#06281F] hover:bg-white transition"
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${sw.iconColor || 'text-[#006A62]'}`} />
                    {sw.label}
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 ${sw.iconColor || 'text-[#006A62]'}`} />
                </Link>
              );
            })}
          </div>
        )}

        {extraBanner}

        {sections.map((sec, idx) => (
          <div key={sec.title || idx} className="space-y-1.5">
            {sec.title && (
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#52655F]">
                {sec.title}
              </div>
            )}
            <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
              {sec.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3.5 py-2.5 text-[13px] transition ${
                        isActive
                          ? 'bg-[#E6F7F2] text-[#06281F] font-semibold'
                          : 'hover:bg-[#F3FFF9] text-[#06281F] font-medium'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${item.color || 'text-[#006A62]'}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.pill && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold">
                              {item.pill}
                            </span>
                          )}
                          <ChevronRight className={`w-3.5 h-3.5 ${isActive ? 'text-[#006A62]' : 'text-[#81958E]'}`} />
                        </span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2.5 rounded-2xl bg-white hover:bg-rose-50 text-[#B42318] font-semibold text-xs flex items-center justify-center gap-2 border border-[#DEE5E1] transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        )}
      </div>
    </aside>
  );
}
