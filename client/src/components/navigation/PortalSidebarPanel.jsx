import { Link, NavLink } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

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
            className="w-11 h-11 rounded-2xl hz-header-gradient text-white flex items-center justify-center shadow-sm cursor-pointer hover:opacity-95 transition"
          >
            <PanelLeftOpen className="w-5 h-5" />
          </button>

          <div className="w-full h-px bg-slate-100 my-1" />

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
                        ? 'bg-[#D1FAE5]/70 text-[#063B49] shadow-xs ring-1 ring-[#19B84B]/30'
                        : 'text-[#64748B] hover:bg-slate-50 hover:text-[#063B49]'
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
              <div className="w-full h-px bg-slate-100 my-1" />
              <button
                type="button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
                className="w-11 h-11 rounded-xl bg-[#EAF9F6] hover:bg-red-50 text-[#DC2626] flex items-center justify-center cursor-pointer transition"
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
      {/* Curved Teal Header Profile Card (matching Customer Profile Left Sidebar) */}
      <div className="rounded-[24px] overflow-hidden shadow-md bg-white border border-slate-100 shrink-0">
        <div
          className="text-white px-4 pt-4 pb-7 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #03262E 0%, #053E47 55%, #085E65 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2 relative z-10">
            <Link to={profileTo} className="flex items-center gap-3 min-w-0 flex-1 group">
              <div className="w-12 h-12 rounded-full border-2 border-white/90 overflow-hidden bg-[#007F80] flex items-center justify-center shrink-0 shadow">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-heading text-base font-bold text-white">
                    {user?.fullName?.slice(0, 2).toUpperCase() || 'HZ'}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-heading text-sm font-extrabold truncate text-white group-hover:text-[#A7F3D0] transition">
                  {user?.fullName || 'Hostelzzz Team'}
                </div>
                <div className="text-[11px] text-white/80 truncate">{user?.email || ''}</div>
                <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#063B49] text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-[#19B84B]" />
                  {portalRoleLabel}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse navigation"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* Green-to-Aqua Layered Wave */}
          <svg
            viewBox="0 0 340 28"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 w-full h-5 pointer-events-none"
          >
            <path d="M0 16 C90 2, 210 26, 340 8 L340 28 L0 28 Z" fill="#19B84B" fillOpacity="0.48" />
            <path d="M0 20 C110 8, 220 28, 340 12 L340 28 L0 28 Z" fill="#FFFFFF" />
          </svg>
        </div>

        {stats.length > 0 && (
          <div
            className="grid gap-1 px-3 py-2.5 text-center bg-white"
            style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
          >
            {stats.map((st) => (
              <div key={st.label}>
                <div className={`font-heading text-sm font-extrabold ${st.color || 'text-[#063B49]'}`}>
                  {st.value}
                </div>
                <div className="text-[10px] font-medium text-[#64748B] truncate">{st.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Navigation Sections in Customer Grouped White Cards */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-0.5 pb-2">
        {portalSwitches.length > 0 && (
          <div className="bg-[#EAF9F6] border border-[#00CFC1]/40 rounded-2xl p-1.5 space-y-1">
            {portalSwitches.map((sw) => {
              const Icon = sw.icon;
              return (
                <Link
                  key={sw.to}
                  to={sw.to}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#063B49] hover:bg-white transition"
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${sw.iconColor || 'text-[#007F80]'}`} />
                    {sw.label}
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 ${sw.iconColor || 'text-[#007F80]'}`} />
                </Link>
              );
            })}
          </div>
        )}

        {sections.map((sec, idx) => (
          <div key={sec.title || idx} className="space-y-1.5">
            {sec.title && (
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                {sec.title}
              </div>
            )}
            <div className="hz-card overflow-hidden divide-y divide-slate-100">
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
                          ? 'bg-[#D1FAE5]/55 text-[#063B49] font-semibold'
                          : 'hover:bg-slate-50 text-[#101820] font-medium'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${item.color || 'text-[#007F80]'}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.pill && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                              {item.pill}
                            </span>
                          )}
                          <ChevronRight className={`w-3.5 h-3.5 ${isActive ? 'text-[#063B49]' : 'text-slate-400'}`} />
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
            className="w-full py-2.5 rounded-2xl bg-[#EAF9F6] hover:bg-red-50 text-[#DC2626] font-semibold text-xs flex items-center justify-center gap-2 border border-emerald-100 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        )}
      </div>
    </aside>
  );
}
