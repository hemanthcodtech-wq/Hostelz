import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Globe,
  Headphones,
  Heart,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  Trash2,
  User,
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
  const [section, setSection] = useState(initialSection);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [preferredCity, setPreferredCity] = useState(user?.preferredCity || 'Hyderabad');
  const [addrForm, setAddrForm] = useState({ label: 'Home', line1: '', city: '', state: '', pincode: '' });

  const bookingsQuery = useQuery({ queryKey: ['bookings', 'ALL'], queryFn: () => bookingService.listMine('ALL') });
  const savedQuery = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });

  const updateProfileMut = useMutation({
    mutationFn: (payload) => authService.updateProfile(payload),
    onSuccess: (res) => {
      setAuth({ user: res.user });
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

  const MENU = [
    { key: 'overview', label: 'Profile Overview', icon: User },
    { key: 'edit', label: 'Edit Profile', icon: Settings },
    { key: 'addresses', label: 'Saved Addresses', icon: MapPin },
    { key: 'payment-methods', label: 'Payment Methods', icon: CreditCard },
    { key: 'settings', label: 'Settings & Language', icon: Globe },
    { key: 'privacy', label: 'Privacy & Security', icon: ShieldCheck },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-5 md:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Profile Navigation Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="hz-header-gradient text-white rounded-[24px] p-5 shadow-md">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-full border-2 border-white overflow-hidden bg-[#007F80] flex items-center justify-center shrink-0">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-heading text-xl font-bold">{user?.fullName?.slice(0, 2)}</span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-heading text-xl font-extrabold truncate">{user?.fullName}</h1>
                <p className="text-xs text-white/85 truncate">{user?.email}</p>
                <p className="text-xs text-white/85 truncate">{user?.phone}</p>
                {user?.isEmailVerified && (
                  <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#063B49] text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3 text-[#19B84B]" /> Verified
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 mt-5 pt-4 border-t border-white/15 text-center">
              <div>
                <div className="font-heading text-lg font-extrabold">{counts.ALL || 0}</div>
                <div className="text-[10px] text-white/75">Total Stays</div>
              </div>
              <div>
                <div className="font-heading text-lg font-extrabold">{counts.UPCOMING || 0}</div>
                <div className="text-[10px] text-white/75">Upcoming</div>
              </div>
              <div>
                <div className="font-heading text-lg font-extrabold">{counts.COMPLETED || 0}</div>
                <div className="text-[10px] text-white/75">Completed</div>
              </div>
              <div>
                <div className="font-heading text-lg font-extrabold">{savedCount}</div>
                <div className="text-[10px] text-white/75">Saved</div>
              </div>
            </div>
          </div>

          <div className="hz-card overflow-hidden divide-y divide-slate-100">
            {MENU.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSection(m.key)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-sm font-medium cursor-pointer ${
                    section === m.key ? 'bg-[#EAF9F6] text-[#063B49] font-bold' : 'text-[#101820] hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#007F80]" /> {m.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              );
            })}
            <Link to="/bookings" className="flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-slate-50">
              <span className="flex items-center gap-2.5"><CalendarCheck2 className="w-4 h-4 text-[#007F80]" /> My Bookings</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
            <Link to="/saved-stays" className="flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-slate-50">
              <span className="flex items-center gap-2.5"><Heart className="w-4 h-4 text-rose-500" /> Saved Stays</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
            <Link to="/notifications" className="flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-slate-50">
              <span className="flex items-center gap-2.5"><Bell className="w-4 h-4 text-amber-500" /> Notifications</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
            <Link to="/support" className="flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-slate-50">
              <span className="flex items-center gap-2.5"><Headphones className="w-4 h-4 text-[#19B84B]" /> Help & Support</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => handleLogout(false)}
            className="w-full py-3 rounded-2xl bg-[#EAF9F6] text-[#DC2626] font-bold text-sm flex items-center justify-center gap-2 border border-emerald-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </aside>

        {/* Right Content Panel */}
        <section className="lg:col-span-8 hz-card p-6 space-y-5">
          {section === 'overview' && (
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-xl text-[#101820]">Account Overview</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-2xl bg-[#F7FAFC]">
                  <div className="text-xs text-[#64748B]">Preferred City</div>
                  <div className="font-bold text-[#101820] mt-0.5">{user?.preferredCity || 'Hyderabad'}</div>
                </div>
                <div className="p-4 rounded-2xl bg-[#F7FAFC]">
                  <div className="text-xs text-[#64748B]">Referral Code</div>
                  <div className="font-bold text-[#007F80] mt-0.5">{user?.referralCode || 'HZUSER'}</div>
                </div>
              </div>
              {user?.roles?.some((r) => ['OWNER', 'PROPERTY_MANAGER', 'WARDEN'].includes(r)) && (
                <Link
                  to="/owner/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#063B49] text-white text-xs font-bold"
                >
                  <Building2 className="w-4 h-4" /> Open Owner SaaS Dashboard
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
              className="space-y-4 max-w-md"
            >
              <h2 className="font-heading font-bold text-xl">Edit Profile</h2>
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">Full Name</label>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">Preferred City</label>
                <select value={preferredCity} onChange={(e) => setPreferredCity(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm">
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Pune">Pune</option>
                  <option value="Chennai">Chennai</option>
                </select>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold cursor-pointer">
                Save Changes
              </button>
            </form>
          )}

          {section === 'addresses' && (
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-xl">Saved Addresses</h2>
              <div className="space-y-2.5">
                {(user?.savedAddresses || []).map((a) => (
                  <div key={a._id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm text-[#101820]">{a.label}</div>
                      <div className="text-xs text-[#64748B]">{a.line1}, {a.city}, {a.state} - {a.pincode}</div>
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
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer">
                  + Add Address
                </button>
              </form>
            </div>
          )}

          {section === 'payment-methods' && (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl">Payment Methods</h2>
              <p className="text-sm text-[#64748B]">
                For PCI-DSS security compliance, Hostelzzz never stores raw credit/debit card numbers or CVV codes. All online UPI, Card, and Netbanking payments are processed directly via Razorpay Checkout.
              </p>
            </div>
          )}

          {section === 'settings' && (
            <div className="space-y-4 max-w-md">
              <h2 className="font-heading font-bold text-xl">App Language & Settings</h2>
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">Language</label>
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
              <p className="text-sm text-[#64748B]">
                Your refresh tokens are stored as HttpOnly rotated cookies. You can revoke every active session across all phones and browsers below.
              </p>
              <button
                type="button"
                onClick={() => handleLogout(true)}
                className="px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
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
  const q = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });
  const unsaveMut = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-stays'] }),
  });

  const props = q.data?.properties || [];
  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-4">
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Saved Stays</h1>
      {q.isLoading ? (
        <PageSkeleton rows={3} />
      ) : props.length === 0 ? (
        <EmptyState icon={Heart} title="No saved stays yet" description="Tap the heart icon on any property to save it here." actionLabel="Explore Stays" onAction={() => navigate('/explore')} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {props.map((p) => (
            <PropertyCard key={p._id} property={p} onToggleSave={(id) => unsaveMut.mutate(id)} showBedsBadge />
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['notifications'], queryFn: authService.listNotifications });
  const readMut = useMutation({
    mutationFn: (id) => authService.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const list = q.data?.notifications || [];
  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Notifications</h1>
        {list.length > 0 && (
          <button type="button" onClick={() => readMut.mutate('all')} className="text-xs font-bold text-[#007F80] cursor-pointer">
            Mark All Read
          </button>
        )}
      </div>
      {q.isLoading ? (
        <PageSkeleton rows={3} />
      ) : list.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up!" description="You have no notifications." />
      ) : (
        <div className="space-y-2.5">
          {list.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.isRead && readMut.mutate(n._id)}
              className={`hz-card p-4 cursor-pointer border-l-4 ${n.isRead ? 'border-l-slate-200 opacity-80' : 'border-l-[#19B84B]'}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-[#101820]">{n.title}</h3>
                <span className="text-[11px] text-[#64748B]">{formatDateIN(n.createdAt)}</span>
              </div>
              <p className="text-xs text-[#64748B] mt-1">{n.message}</p>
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
      <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Help & Support</h1>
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
        <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          Submit Ticket
        </button>
      </form>

      <div className="space-y-3">
        {tickets.map((t) => (
          <div key={t._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#007F80]">{t.ticketNumber} • {t.category}</div>
              <div className="font-heading font-bold text-sm text-[#101820]">{t.subject}</div>
              <div className="text-xs text-[#64748B]">{t.description}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#EAF9F6] text-[#063B49] text-xs font-bold">{t.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
