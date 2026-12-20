import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BedDouble,
  Bell,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileText,
  Headphones,
  Heart,
  Home,
  Info,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { authService } from '../../services/auth.service';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { useAuthStore } from '../../store/useAuthStore';
import PropertyCard from '../../components/cards/PropertyCard';
import { EmptyState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, getErrorMessage } from '../../utils/format';

export function ProfilePage({ initialSection = 'overview' }) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, setAuth, clearAuth } = useAuthStore();
  const section = initialSection;
  const [editFullName, setEditFullName] = useState(null);
  const [editCity, setEditCity] = useState(null);
  const [addrForm, setAddrForm] = useState({ label: 'Home', line1: '', city: '', state: '', pincode: '' });

  const fullName = editFullName ?? user?.fullName ?? '';
  const preferredCity = editCity ?? user?.preferredCity ?? 'Hyderabad';

  const bookingsQuery = useQuery({ queryKey: ['bookings', 'ALL'], queryFn: () => bookingService.listMine('ALL') });
  const savedQuery = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });
  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: authService.listNotifications,
    enabled: Boolean(user),
  });

  const updateProfileMut = useMutation({
    mutationFn: (payload) => authService.updateProfile(payload),
    onSuccess: (res) => {
      setAuth({ user: res.user });
      setEditFullName(null);
      setEditCity(null);
      toast.success('Profile updated!');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addAddressMut = useMutation({
    mutationFn: (payload) => authService.addAddress(payload),
    onSuccess: async () => {
      const ctx = await authService.me();
      setAuth({ user: ctx.user, memberships: ctx.memberships });
      setAddrForm({ label: 'Home', line1: '', city: '', state: '', pincode: '' });
      toast.success('Address saved!');
    },
  });

  const deleteAddressMut = useMutation({
    mutationFn: (id) => authService.deleteAddress(id),
    onSuccess: async () => {
      const ctx = await authService.me();
      setAuth({ user: ctx.user, memberships: ctx.memberships });
      toast.success('Address removed');
    },
  });

  const handleLogout = async (allDevices = false) => {
    try {
      await authService.logout(allDevices);
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/login');
  };

  const counts = bookingsQuery.data?.counts || {};
  const savedCount = savedQuery.data?.properties?.length || 0;
  const unreadNotifications = notifQuery.data?.unreadCount || 0;

  const primaryMenu = [
    { label: 'Home', to: '/', icon: Home, color: 'text-[#006A62]', highlight: true },
    { label: 'My Bookings', to: '/bookings', icon: CalendarCheck2, color: 'text-[#008B80]' },
    { label: 'My Stay', to: '/my-stay', icon: BedDouble, color: 'text-[#008B80]' },
    { label: 'Saved Stays', to: '/saved-stays', icon: Heart, color: 'text-rose-500' },
    {
      label: 'Notifications',
      to: '/notifications',
      icon: Bell,
      color: 'text-amber-500',
      badgeCount: unreadNotifications,
    },
  ];

  const secondaryMenu = [
    { label: 'Offers & Deals', to: '/offers', icon: Tag, color: 'text-amber-500', pill: 'New' },
    { label: 'Refer & Earn', to: '/refer-earn', icon: Users, color: 'text-[#008B80]' },
    { label: 'Help & Support', to: '/support', icon: Headphones, color: 'text-[#006A62]' },
    { label: 'About Us', to: '/about', icon: Info, color: 'text-sky-600' },
    { label: 'Terms & Conditions', to: '/terms', icon: FileText, color: 'text-[#008B80]' },
    { label: 'Privacy Policy', to: '/privacy', icon: ShieldCheck, color: 'text-[#006A62]' },
  ];

  const accountMenu = [
    { key: 'edit', label: 'Edit Profile', to: '/profile/edit', icon: User },
    { key: 'addresses', label: 'Saved Addresses', to: '/profile/addresses', icon: MapPin },
    { key: 'payment-methods', label: 'Payment Methods', to: '/profile/payment-methods', icon: CreditCard },
    { key: 'settings', label: 'Settings & Language', to: '/profile/settings', icon: Settings },
    { key: 'privacy', label: 'Privacy & Active Sessions', to: '/profile/privacy', icon: ShieldCheck },
  ];

  const isMobileSubSection = section !== 'overview';

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-4 md:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Profile Navigation Panel (matching Reference Profile Drawer Design) */}
        <aside className={`lg:col-span-4 space-y-3.5 ${isMobileSubSection ? 'hidden lg:block' : 'block'}`}>
          {/* Deep Forest User Header Card */}
          <div className="rounded-2xl overflow-hidden bg-white border border-[#D2E7DF]">
            <div className="bg-[#06281F] text-white px-5 pt-5 pb-8 relative overflow-hidden">
              <button
                type="button"
                onClick={() => navigate('/profile/edit')}
                className="w-full flex items-center gap-3.5 text-left group relative z-10 cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full border-2 border-white/95 overflow-hidden bg-[#008B80] flex items-center justify-center shrink-0 shadow-md">
                  {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-heading text-xl font-bold">{user?.fullName?.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-heading text-xl font-extrabold truncate">{user?.fullName}</h1>
                  <p className="text-xs text-white/85 truncate">{user?.email}</p>
                  <p className="text-xs text-white/85 truncate">{user?.phone}</p>
                  {(user?.isIdentityVerified || user?.isEmailVerified) && (
                    <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#06281F] text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3 text-[#006A62]" /> Verified
                    </span>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 text-white/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Green-to-Aqua Layered Wave */}
              <svg
                viewBox="0 0 340 28"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 right-0 w-full h-6 pointer-events-none"
              >
                <path d="M0 16 C90 2, 210 26, 340 8 L340 28 L0 28 Z" fill="#006A62" fillOpacity="0.48" />
                <path d="M0 20 C110 8, 220 28, 340 12 L340 28 L0 28 Z" fill="#FFFFFF" />
              </svg>
            </div>

            {/* Stay Counters Strip */}
            <div className="grid grid-cols-4 gap-2 px-4 py-3 text-center bg-white">
              <div>
                <div className="font-heading text-base font-extrabold text-[#06281F]">{counts.ALL || 0}</div>
                <div className="text-[10px] font-medium text-[#52655F]">Total Stays</div>
              </div>
              <div>
                <div className="font-heading text-base font-extrabold text-[#008B80]">{counts.UPCOMING || 0}</div>
                <div className="text-[10px] font-medium text-[#52655F]">Upcoming</div>
              </div>
              <div>
                <div className="font-heading text-base font-extrabold text-[#006A62]">{counts.COMPLETED || 0}</div>
                <div className="text-[10px] font-medium text-[#52655F]">Completed</div>
              </div>
              <div>
                <div className="font-heading text-base font-extrabold text-rose-500">{savedCount}</div>
                <div className="text-[10px] font-medium text-[#52655F]">Saved</div>
              </div>
            </div>
          </div>

          {/* Card Group 1: Home, My Bookings, My Stay, Saved Stays, Notifications */}
          <div className="hz-card overflow-hidden divide-y divide-slate-100">
            {primaryMenu.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center justify-between px-4 py-3 text-sm transition ${
                    item.highlight
                      ? 'bg-[#D1FAE5]/55 text-[#06281F] font-semibold'
                      : 'text-[#06281F] font-medium hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${item.color}`} />
                    {item.label}
                  </span>
                  <span className="flex items-center gap-2">
                    {item.badgeCount > 0 && (
                      <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#B42318] text-white text-[11px] font-bold flex items-center justify-center">
                        {item.badgeCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Card Group 2: Offers & Deals, Refer & Earn, Help & Support, About Us, Terms, Privacy */}
          <div className="hz-card overflow-hidden divide-y divide-slate-100">
            {secondaryMenu.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between px-4 py-3 text-sm font-medium text-[#06281F] hover:bg-slate-50 transition"
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${item.color}`} />
                    {item.label}
                  </span>
                  <span className="flex items-center gap-2">
                    {item.pill && (
                      <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#15803D] text-[11px] font-bold">
                        {item.pill}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Card Group 3: Account Management Sub-screens */}
          <div className="hz-card overflow-hidden divide-y divide-slate-100">
            <div className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#52655F] bg-slate-50/70">
              Account Preferences
            </div>
            {accountMenu.map((m) => {
              const Icon = m.icon;
              const active = section === m.key;
              return (
                <Link
                  key={m.key}
                  to={m.to}
                  className={`flex items-center justify-between px-4 py-3 text-sm transition ${
                    active ? 'bg-[#E6F7F2] text-[#06281F] font-bold' : 'text-[#06281F] font-medium hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-[#008B80]" /> {m.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
              );
            })}
          </div>

          {/* Bottom Logout Pill Button */}
          <button
            type="button"
            onClick={() => handleLogout(false)}
            className="w-full py-3.5 rounded-full bg-[#E6F7F2] hover:bg-red-50 text-[#B42318] font-medium text-sm flex items-center justify-center gap-2 border border-[#D2E7DF] transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </aside>

        {/* Right Content Panel (shown on Desktop, and on Mobile when visiting /profile/* sub-routes) */}
        <section className={`lg:col-span-8 hz-card p-5 sm:p-6 space-y-5 ${!isMobileSubSection ? 'hidden lg:block' : 'block'}`}>
          {isMobileSubSection && (
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-bold text-[#008B80] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Profile Menu
            </button>
          )}
          {section === 'overview' && (
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-xl text-[#06281F]">Account Overview</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-2xl bg-[#F3FFF9]">
                  <div className="text-xs text-[#52655F]">Preferred City</div>
                  <div className="font-bold text-[#06281F] mt-0.5">{user?.preferredCity || 'Hyderabad'}</div>
                </div>
                <div className="p-4 rounded-2xl bg-[#F3FFF9]">
                  <div className="text-xs text-[#52655F]">Referral Code</div>
                  <div className="font-bold text-[#008B80] mt-0.5">{user?.referralCode || 'HZUSER'}</div>
                </div>
              </div>
              {user?.roles?.some((r) => ['OWNER', 'PROPERTY_MANAGER', 'WARDEN'].includes(r)) && (
                <Link
                  to="/owner/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06281F] text-white text-xs font-bold"
                >
                  <Building2 className="w-4 h-4" /> Open Owner Portal Dashboard
                </Link>
              )}
              {user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_')) && (
                <Link
                  to="/admin/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold ml-2"
                >
                  <ShieldCheck className="w-4 h-4" /> Open Super Admin Portal
                </Link>
              )}
            </div>
          )}

          {section === 'edit' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateProfileMut.mutate({ fullName, preferredCity });
              }}
              className="space-y-5"
            >
              {/* Stitch HZ-RES-046-V6 Deep Forest Header */}
              <div className="bg-[#06281F] text-white rounded-2xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                    EDIT PROFILE
                  </p>
                  <h2 className="font-heading text-2xl font-semibold mt-0.5">
                    Your identity. <span className="text-[#02D8B4]">Your way.</span>
                  </h2>
                  <p className="text-xs text-[#ABCEC0] mt-1">
                    Keep your Hostelzzz profile accurate for bookings &amp; stay records.
                  </p>
                </div>
                <div className="w-14 h-14 rounded-full bg-[#16362C] border-2 border-[#02D8B4] text-[#02D8B4] font-heading text-xl font-semibold flex items-center justify-center shrink-0">
                  {(fullName || 'A')[0]?.toUpperCase()}
                </div>
              </div>

              <div className="space-y-4 max-w-lg">
                <div className="space-y-3">
                  <h3 className="font-heading font-semibold text-sm text-[#06281F]">Personal information</h3>
                  <div>
                    <label className="block text-xs font-medium text-[#52655F] mb-1">Full name</label>
                    <input
                      value={fullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52655F] mb-1">Preferred city</label>
                    <select
                      value={preferredCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                    >
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Visakhapatnam">Visakhapatnam</option>
                      <option value="Vijayawada">Vijayawada</option>
                      <option value="Bengaluru">Bengaluru</option>
                      <option value="Chennai">Chennai</option>
                      <option value="Pune">Pune</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#D2E7DF]">
                  <h3 className="font-heading font-semibold text-sm text-[#06281F]">Contact information</h3>
                  <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-between text-xs">
                    <span className="text-[#06281F]">{user?.phone || '+91 98••• ••210'}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#006A62]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex items-center justify-between text-xs">
                    <span className="text-[#06281F]">{user?.email || 'No email linked'}</span>
                    <span className="text-[#52655F]">Account email</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#06281F] hover:bg-[#006A62] text-white text-sm font-medium transition cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </form>
          )}

          {section === 'addresses' && (
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-xl">Saved Addresses</h2>
              <div className="space-y-2.5">
                {(user?.savedAddresses || []).map((a) => (
                  <div key={a._id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm text-[#06281F]">{a.label}</div>
                      <div className="text-xs text-[#52655F]">{a.line1}, {a.city}, {a.state} - {a.pincode}</div>
                    </div>
                    <button type="button" onClick={() => deleteAddressMut.mutate(a._id)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAddressMut.mutate(addrForm);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100"
              >
                <input required placeholder="Label (Home / Parents)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <input required placeholder="Address Line" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <input required placeholder="Pincode" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#06281F] text-white text-xs font-bold cursor-pointer">
                  + Add Address
                </button>
              </form>
            </div>
          )}

          {section === 'payment-methods' && (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl">Payment Methods</h2>
              <p className="text-sm text-[#52655F]">
                For PCI-DSS security compliance, Hostelzzz never stores raw credit/debit card numbers or CVV codes. All online UPI, Card, and Netbanking payments are processed directly via Razorpay Checkout.
              </p>
            </div>
          )}

          {section === 'settings' && (
            <div className="space-y-4 max-w-md">
              <h2 className="font-heading font-bold text-xl">App Language & Settings</h2>
              <div>
                <label className="block text-xs font-semibold text-[#52655F] mb-1">Language</label>
                <select
                  value={i18n.language}
                  onChange={(e) => {
                    i18n.changeLanguage(e.target.value);
                    localStorage.setItem('hz_lang', e.target.value);
                    updateProfileMut.mutate({ preferredLanguage: e.target.value });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="te">తెలుగు (Telugu)</option>
                </select>
              </div>
            </div>
          )}

          {section === 'privacy' && (
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-xl">Privacy & Active Sessions</h2>
              <p className="text-sm text-[#52655F]">
                Your refresh tokens are stored as HttpOnly rotated cookies. You can revoke every active session across all phones and browsers below.
              </p>
              <button
                type="button"
                onClick={() => handleLogout(true)}
                className="px-4 py-2.5 rounded-xl bg-[#B42318] text-white text-xs font-bold cursor-pointer"
              >
                Logout From All Devices
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function SavedStaysPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [catTab, setCatTab] = useState('ALL');
  const [compareOpen, setCompareOpen] = useState(false);
  const q = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });
  const unsaveMut = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-stays'] }),
  });

  const props = q.data?.properties || [];
  const filteredProps = catTab === 'ALL' ? props : props.filter((p) => p.propertyType === catTab);
  const compareItems = filteredProps.slice(0, 3);

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#006A62]">YOUR PERSONAL COLLECTION</p>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Saved stays</h1>
        </div>
        <div className="flex items-center gap-2">
          {compareItems.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen((v) => !v)}
              className="px-3.5 py-1.5 rounded-full bg-[#06281F] text-white text-xs font-medium cursor-pointer"
            >
              {compareOpen ? 'Close compare' : `Compare (${compareItems.length})`}
            </button>
          )}
          {props.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium">
              {props.length} saved
            </span>
          )}
        </div>
      </div>

      {/* HZ-RES-017 Category Filter Tabs */}
      {props.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { key: 'ALL', label: 'All stays' },
            { key: 'HOSTEL', label: 'Hostels' },
            { key: 'PG', label: 'PGs' },
            { key: 'CO_LIVING', label: 'Co-livings' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCatTab(tab.key)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap cursor-pointer transition ${
                catTab === tab.key
                  ? 'bg-[#006A62] text-white border-[#006A62]'
                  : 'bg-white text-[#06281F] border-[#D2E7DF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* HZ-RES-018 Side-by-Side Comparison Strip */}
      {compareOpen && compareItems.length >= 2 && (
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-4 overflow-x-auto">
          <h2 className="font-heading font-semibold text-sm text-[#06281F] mb-3">Compare saved stays</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 min-w-[480px] text-xs">
            {compareItems.map((p) => (
              <div key={p._id} className="p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] space-y-1.5">
                <div className="font-heading font-semibold text-sm text-[#06281F] truncate">{p.name}</div>
                <div className="text-[#52655F] truncate">{p.locality}, {p.city}</div>
                <div className="font-semibold text-[#006A62]">₹{Math.round((p.startingRentPaise || 0) / 100).toLocaleString('en-IN')}/mo</div>
                <div className="text-[#52655F]">Deposit: ₹{Math.round((p.securityDepositPaise || 0) / 100).toLocaleString('en-IN')}</div>
                <div className="text-[#52655F]">Food: {p.hasFood ? 'Included' : 'Optional'} • Wi-Fi: {p.hasWifi ? 'Yes' : 'No'}</div>
                <Link to={`/properties/${p.slug || p._id}`} className="inline-block mt-1 text-[#006A62] font-medium hover:underline">
                  View stay →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {q.isLoading ? (
        <PageSkeleton rows={3} />
      ) : filteredProps.length === 0 ? (
        <EmptyState icon={Heart} title="No saved stays yet" description="Tap the heart icon on any property to save it here." actionLabel="Explore Stays" onAction={() => navigate('/explore')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProps.map((p) => (
            <PropertyCard key={p._id} property={p} onToggleSave={(id) => unsaveMut.mutate(id)} showBedsBadge />
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('ALL');
  const q = useQuery({ queryKey: ['notifications'], queryFn: authService.listNotifications });
  const readMut = useMutation({
    mutationFn: (id) => authService.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const list = q.data?.notifications || [];
  const unreadCount = list.filter((n) => !n.isRead).length;
  const filtered = filter === 'UNREAD' ? list.filter((n) => !n.isRead) : list;

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 md:py-6 space-y-4">
      {/* Stitch HZ-RES-047-V5 Deep Forest Header */}
      <div className="bg-[#06281F] text-white rounded-2xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
              NOTIFICATIONS
            </p>
            <h1 className="font-heading text-2xl font-semibold mt-0.5">
              What matters. <span className="text-[#02D8B4]">When it matters.</span>
            </h1>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => readMut.mutate('all')}
              className="px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-[11px] font-medium text-[#8CF4E7] cursor-pointer shrink-0"
            >
              Mark all read
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-[#16362C] border border-[#2D4D42]">
            <div className="font-heading text-lg font-semibold text-white tabular-nums">{unreadCount}</div>
            <div className="text-[11px] text-[#ABCEC0]">Unread updates</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#16362C] border border-[#2D4D42]">
            <div className="font-heading text-lg font-semibold text-[#02D8B4] tabular-nums">{list.length}</div>
            <div className="text-[11px] text-[#ABCEC0]">Total alerts</div>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        {[
          { key: 'ALL', label: 'All' },
          { key: 'UNREAD', label: `Unread (${unreadCount})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
              filter === t.key ? 'bg-[#06281F] text-white border-[#06281F]' : 'bg-white text-[#06281F] border-[#D2E7DF]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <PageSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up!" description="You have no notifications here." />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.isRead && readMut.mutate(n._id)}
              className={`bg-white rounded-2xl border p-4 cursor-pointer transition ${
                n.isRead ? 'border-[#D2E7DF] opacity-80' : 'border-[#006A62] bg-[#F3FFF9]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading font-semibold text-sm text-[#06281F]">{n.title}</h3>
                <span className="text-[11px] text-[#52655F] shrink-0">{formatDateIN(n.createdAt)}</span>
              </div>
              <p className="text-xs text-[#52655F] mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SupportPage() {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('BOOKING');
  const q = useQuery({ queryKey: ['support-tickets'], queryFn: authService.listSupportTickets });
  const createMut = useMutation({
    mutationFn: (payload) => authService.createSupportTicket(payload),
    onSuccess: () => {
      toast.success('Support ticket submitted!');
      setSubject('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });

  const tickets = q.data?.tickets || [];
  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Help &amp; Support</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({ subject, description, category });
        }}
        className="hz-card p-5 space-y-3"
      >
        <h2 className="font-heading font-bold text-base">Submit a Support Ticket</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
            <option value="BOOKING">Booking</option>
            <option value="PAYMENT">Payment / Refund</option>
            <option value="ACCOUNT">Account</option>
            <option value="OTHER">Other</option>
          </select>
          <input required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <textarea required rows={3} placeholder="Describe your issue..." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" className="px-5 py-2.5 rounded-full bg-[#006A62] hover:bg-[#005049] text-white text-xs font-medium cursor-pointer transition">
          Submit Ticket
        </button>
      </form>

      <div className="space-y-3">
        {tickets.map((t) => (
          <div key={t._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#008B80]">{t.ticketNumber} • {t.category}</div>
              <div className="font-heading font-bold text-sm text-[#06281F]">{t.subject}</div>
              <div className="text-xs text-[#52655F]">{t.description}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">{t.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
