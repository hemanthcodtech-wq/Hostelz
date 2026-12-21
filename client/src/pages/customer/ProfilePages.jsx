import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Columns2,
  Compass,
  CreditCard,
  Edit3,
  FileText,
  Gift,
  GraduationCap,
  Headphones,
  Heart,
  HeartHandshake,
  History,
  Home,
  Info,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  MinusCircle,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { authService } from '../../services/auth.service';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { residentService } from '../../services/resident.service';
import { useAuthStore } from '../../store/useAuthStore';
import { EmptyState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, getErrorMessage } from '../../utils/format';

function maskEmail(email) {
  if (!email || !email.includes('@')) return 'Not added yet';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || ''}••••@${domain}`;
  return `${local[0]}•••••••@${domain}`;
}

function maskPhone(phone) {
  if (!phone) return 'Not verified';
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 6) return phone;
  return `${digits.slice(0, -7)}••• ••${digits.slice(-3)}`;
}

export function ProfilePage({ initialSection = 'overview' }) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, setAuth, clearAuth } = useAuthStore();
  const section = initialSection;
  const [editFullName, setEditFullName] = useState(null);
  const [editCity, setEditCity] = useState(null);
  const [occupation, setOccupation] = useState('student');
  const [college, setCollege] = useState('');
  const [company, setCompany] = useState('');
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({ label: 'Home', line1: '', city: '', state: '', pincode: '' });
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const fullName = editFullName ?? user?.fullName ?? '';
  const firstName = (fullName || 'Aarav').split(' ')[0];
  const preferredCity = editCity ?? user?.preferredCity ?? 'Hyderabad';

  const bookingsQuery = useQuery({ queryKey: ['bookings', 'ALL'], queryFn: () => bookingService.listMine('ALL') });
  const savedQuery = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });
  const stayQuery = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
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
    setLogoutModalOpen(false);
    clearAuth();
    navigate('/login');
  };

  const counts = bookingsQuery.data?.counts || {};
  const savedCount = savedQuery.data?.properties?.length || 0;
  const unreadNotifications = notifQuery.data?.unreadCount || 0;
  const activeStay = stayQuery.data?.activeStayDetails;
  const upcomingCount = counts.UPCOMING || stayQuery.data?.counts?.upcoming || 0;
  const completedCount = counts.COMPLETED || stayQuery.data?.counts?.past || 0;
  const totalStaysCount = counts.ALL || (activeStay ? 1 : 0) + upcomingCount + completedCount;

  const accountMenu = [
    { key: 'edit', label: 'Personal information', desc: 'Edit your profile and contact details.', to: '/profile/edit', icon: User },
    { key: 'privacy', label: 'Account & security', desc: 'Manage verification and account protection.', to: '/profile/privacy', icon: ShieldCheck },
    { key: 'addresses', label: 'Saved addresses', desc: 'Manage your saved locations.', to: '/profile/addresses', icon: MapPin },
    { key: 'payment-methods', label: 'Payment methods', desc: 'Manage supported payment preferences.', to: '/profile/payment-methods', icon: CreditCard },
  ];

  const preferencesMenu = [
    {
      label: 'Notifications',
      desc: unreadNotifications > 0 ? `${unreadNotifications} unread notification${unreadNotifications === 1 ? '' : 's'}.` : 'You are all caught up.',
      to: '/notifications',
      icon: Bell,
      badge: unreadNotifications,
    },
    { label: 'Settings & language', desc: 'Customize your app experience.', to: '/profile/settings', icon: SlidersHorizontal },
    { label: 'Privacy & active sessions', desc: 'Manage privacy and account access.', to: '/profile/privacy', icon: Lock },
  ];

  const careMenu = [
    { label: 'Help & support', desc: 'Hostelzzz Care.', to: '/support', icon: Headphones },
    { label: 'About Hostelzzz', desc: 'Get to know us.', to: '/about', icon: Info },
    { label: 'Share feedback', desc: 'Help us build a better experience.', to: '/support', icon: MessageSquare },
  ];

  const legalMenu = [
    { label: 'Terms & conditions', to: '/terms', icon: FileText },
    { label: 'Privacy policy', to: '/privacy', icon: ShieldCheck },
  ];

  const isMobileSubSection = section !== 'overview';
  const hasOwnerRole = user?.roles?.some((r) => ['OWNER', 'PROPERTY_MANAGER', 'WARDEN'].includes(r));
  const hasAdminRole = user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const logoutDialog = logoutModalOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-white border border-[#DEE5E1] rounded-2xl p-6 flex flex-col gap-4">
        <div className="space-y-1">
          <h3 id="logout-modal-title" className="font-headline text-lg font-semibold text-[#06281F]">
            Log out of Hostelzzz?
          </h3>
          <p className="text-xs text-[#52655F]">
            You can sign in again whenever you need to access your account.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => handleLogout(false)}
            className="w-full min-h-12 rounded-xl bg-[#B42318] text-white text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            Log out
          </button>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(false)}
            className="w-full min-h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] transition cursor-pointer"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );

  if (section === 'overview') {
    return (
      <div className="bg-white md:bg-[#F3FFF9] min-h-full">
        {/* 1. SIGNATURE PERSONALIZED PROFILE HEADER */}
        <header className="bg-[#06281F] text-white relative overflow-hidden pt-5 pb-6 md:pt-8 md:pb-8 rounded-b-[28px] md:rounded-b-none">
          <svg
            className="absolute -right-6 -top-4 w-48 h-48 md:w-72 md:h-72 text-[#2D4D42] opacity-40 pointer-events-none"
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
          >
            <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="90" cy="70" r="14" stroke="currentColor" strokeWidth="1.2" />
          </svg>

          <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8">
            {/* Mobile Top Navigation Row */}
            <div className="flex items-center justify-between gap-2 mb-4 md:hidden">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                  YOUR PERSONAL SPACE
                </span>
                <h1 className="font-headline text-2xl font-semibold text-white">My Profile</h1>
              </div>

              <Link
                to="/notifications"
                aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
                className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" />
                )}
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 lg:items-center">
              {/* 2. Personalized Editorial Headline */}
              <div className="lg:col-span-6 space-y-1">
                <span className="hidden md:inline-block text-[11px] font-medium uppercase tracking-[0.08em] text-[#02D8B4]">
                  YOUR PERSONAL SPACE
                </span>
                <h2 className="font-headline text-2xl md:text-3xl font-semibold text-white leading-snug">
                  Made for you,
                  <span className="block md:inline md:ml-1.5 text-[#02D8B4]">{firstName}.</span>
                </h2>
                <p className="text-xs md:text-sm text-[#ABCEC0]">
                  Your account, your preferences, your journey.
                </p>
              </div>

              {/* 3. Signature Personal Account Identity Card */}
              <div className="lg:col-span-6">
                <div className="bg-[#16362C] border border-[#2D4D42] rounded-2xl p-4 sm:p-5 relative overflow-hidden flex flex-col gap-3.5">
                  <svg
                    className="absolute right-0 bottom-0 w-28 h-28 text-[#2D4D42] opacity-30 pointer-events-none"
                    viewBox="0 0 120 120"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M18 112V54L64 18L110 54V112" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="48" y="68" width="32" height="44" stroke="currentColor" strokeWidth="1.2" />
                  </svg>

                  <div className="relative z-10 flex items-center gap-3.5 sm:gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#008B80] shrink-0 bg-[#E6F7F2] flex items-center justify-center">
                      {user?.avatarUrl ? (
                        <img src={user.avatarUrl} alt={fullName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-headline text-xl font-semibold text-[#06281F]">
                          {(fullName || 'AM').slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="font-headline text-lg font-semibold text-white truncate">{fullName || 'Guest User'}</h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#003732] border border-[#2D4D42] px-2 py-0.5 text-[11px] font-medium text-[#02D8B4] shrink-0">
                          <ShieldCheck className="w-3 h-3" /> Mobile verified
                        </span>
                      </div>
                      <span className="block text-xs text-[#ABCEC0] truncate">{maskEmail(user?.email)}</span>
                      <span className="block text-xs text-[#ABCEC0] tabular-nums">{maskPhone(user?.phone)}</span>
                    </div>
                  </div>

                  <div className="relative z-10 border-t border-[#2D4D42] pt-3">
                    <Link
                      to="/profile/edit"
                      className="min-h-10 flex items-center justify-between gap-2 text-[#02D8B4] text-xs font-medium hover:opacity-90 transition"
                    >
                      <span>Edit personal information</span>
                      <Edit3 className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 pt-6 pb-10 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-7 space-y-6">
              {/* 4. Accommodation Journey Statistics */}
              <section aria-labelledby="journey-heading" className="space-y-3">
                <div>
                  <h2 id="journey-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                    Your Hostelzzz journey
                  </h2>
                  <p className="text-xs text-[#52655F]">Every stay. Every possibility.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3 items-stretch">
                  {[
                    { label: 'Stay records', value: totalStaysCount, icon: Home, to: '/bookings' },
                    { label: 'Upcoming', value: upcomingCount, icon: CalendarCheck2, to: '/bookings' },
                    { label: 'Completed', value: completedCount, icon: History, to: '/my-stay/history' },
                    { label: 'Saved stays', value: savedCount, icon: Heart, to: '/saved-stays' },
                  ].map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <Link
                        key={stat.label}
                        to={stat.to}
                        className="bg-white border border-[#DEE5E1] rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 hover:bg-[#F3FFF9] hover:border-[#008B80] transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-9 h-9 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#81958E]" />
                        </div>
                        <div>
                          <span className="block font-headline text-2xl font-semibold text-[#06281F] tabular-nums">
                            {stat.value}
                          </span>
                          <span className="text-xs text-[#52655F]">{stat.label}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* 5. Flagship My Bookings Management Card */}
              <section aria-labelledby="bookings-section-heading" className="space-y-3">
                <h2 id="bookings-section-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  Manage your bookings
                </h2>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                      <CalendarDays className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">My Bookings</h3>
                      <p className="text-xs text-[#52655F]">All your bookings, requests and visits in one place.</p>
                    </div>
                  </div>

                  <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                    <CalendarCheck2 className="w-4 h-4 text-[#006A62] shrink-0" />
                    <span className="font-headline text-sm font-medium text-[#06281F] tabular-nums">
                      {upcomingCount} upcoming {upcomingCount === 1 ? 'stay' : 'stays'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
                    {[
                      { label: 'Booking requests', icon: Clock, to: '/bookings' },
                      { label: 'Property visits', icon: MapPin, to: '/bookings' },
                      { label: 'Confirmed bookings', icon: CheckCircle2, to: '/bookings' },
                    ].map((cat) => {
                      const Icon = cat.icon;
                      return (
                        <Link
                          key={cat.label}
                          to={cat.to}
                          className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 hover:bg-[#E6F7F2] transition"
                        >
                          <Icon className="w-4 h-4 text-[#006A62]" />
                          <span className="text-[11px] font-medium text-[#06281F] leading-tight">{cat.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  <Link
                    to="/bookings"
                    className="w-full min-h-12 rounded-xl bg-[#06281F] text-white px-4 flex items-center justify-center gap-2 text-sm font-medium hover:opacity-95 transition"
                  >
                    <span>View all bookings</span>
                    <ArrowRight className="w-4 h-4 text-[#02D8B4]" />
                  </Link>
                </div>
              </section>

              {/* 6. Signature Current Home Component */}
              <section aria-label="Your current home">
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={activeStay?.property?.images?.[0]?.url || '/images/room-lakeview.jpg'}
                        alt={activeStay?.property?.name || 'Your stay'}
                        className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#DEE5E1]"
                      />
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#006A62] block">
                          YOUR CURRENT HOME
                        </span>
                        <h3 className="font-headline text-base font-semibold text-[#06281F] truncate">
                          {activeStay?.property?.name || 'No active stay yet'}
                        </h3>
                        <span className="text-xs text-[#52655F] truncate block">
                          {activeStay?.property
                            ? `${activeStay.property.locality}, ${activeStay.property.city}`
                            : 'Explore verified stays near you'}
                        </span>
                      </div>
                    </div>

                    {activeStay && (
                      <span className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2.5 py-1 text-[11px] font-medium text-[#006A62] shrink-0">
                        Active stay
                      </span>
                    )}
                  </div>

                  <div className="border-t border-[#DEE5E1] pt-2.5">
                    <Link
                      to={activeStay ? '/my-stay' : '/explore'}
                      className="min-h-10 flex items-center justify-between gap-2 text-[#006A62] text-xs font-medium hover:opacity-80 transition"
                    >
                      <span>{activeStay ? 'Go to My Stay' : 'Explore stays'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </section>

              {/* 7. Signature Hostelzzz Benefits Component (Offers & Deals + Refer & Earn) */}
              <section aria-labelledby="benefits-heading" className="space-y-3">
                <h2 id="benefits-heading" className="font-headline text-lg sm:text-xl font-semibold text-[#06281F]">
                  More with Hostelzzz
                </h2>

                <div className="bg-[#06281F] text-white rounded-2xl p-5 relative overflow-hidden space-y-4">
                  <div className="flex items-center justify-between gap-3 relative z-10">
                    <div className="space-y-1 flex-1 min-w-0">
                      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                        DISCOVER MORE VALUE
                      </span>
                      <h3 className="font-headline text-xl font-semibold text-white leading-snug">
                        Your next stay.
                        <span className="block text-[#02D8B4]">Even better.</span>
                      </h3>
                      <p className="text-xs text-[#ABCEC0]">
                        Discover eligible offers and accommodation benefits.
                      </p>
                    </div>

                    <svg className="w-20 h-20 shrink-0" viewBox="0 0 88 88" fill="none" aria-hidden="true">
                      <circle cx="44" cy="44" r="36" stroke="#2D4D42" strokeWidth="1.2" strokeDasharray="4 4" />
                      <path
                        d="M16 32C16 28.6863 18.6863 26 22 26H66C69.3137 26 72 28.6863 72 32V38C68.6863 38 66 40.6863 66 44C66 47.3137 68.6863 50 72 50V56C72 59.3137 69.3137 62 66 62H22C18.6863 62 16 59.3137 16 56V50C19.3137 50 22 47.3137 22 44C22 40.6863 19.3137 38 16 38V32Z"
                        fill="#16362C"
                        stroke="#02D8B4"
                        strokeWidth="1.5"
                      />
                      <circle cx="37" cy="38" r="3.2" stroke="#E6F7F2" strokeWidth="1.5" />
                      <circle cx="51" cy="50" r="3.2" stroke="#02D8B4" strokeWidth="1.5" />
                      <path d="M51 36L37 52" stroke="#02D8B4" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </div>

                  <Link
                    to="/offers"
                    className="relative z-10 w-full min-h-12 rounded-xl bg-[#02D8B4] text-[#06281F] px-4 flex items-center justify-center gap-2 text-sm font-semibold hover:opacity-90 transition"
                  >
                    <span>Explore offers &amp; deals</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* 8. Refer & Earn */}
                <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-headline text-base font-semibold text-[#06281F]">Refer &amp; Earn</h3>
                      <p className="text-xs text-[#06281F]">Good stays are worth sharing.</p>
                      <p className="text-xs text-[#52655F]">Discover available referral benefits.</p>
                    </div>
                  </div>

                  <div className="border-t border-[#DEE5E1] pt-2.5">
                    <Link
                      to="/refer-earn"
                      className="min-h-10 flex items-center justify-between gap-2 text-[#006A62] text-xs font-medium hover:opacity-80 transition"
                    >
                      <span>View referral programme</span>
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN */}
            <div className="lg:col-span-5 space-y-6">
              {/* Role Portal Shortcuts */}
              {(hasOwnerRole || hasAdminRole) && (
                <section className="space-y-2.5">
                  <h2 className="font-headline text-lg font-semibold text-[#06281F]">Workspaces</h2>
                  <div className="grid grid-cols-1 gap-2.5">
                    {hasOwnerRole && (
                      <Link
                        to="/owner/dashboard"
                        className="p-3.5 rounded-2xl bg-[#06281F] text-white flex items-center justify-between gap-3 hover:opacity-95 transition"
                      >
                        <span className="flex items-center gap-3 text-sm font-medium">
                          <Building2 className="w-5 h-5 text-[#02D8B4]" />
                          Switch to Owner Portal
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#02D8B4]" />
                      </Link>
                    )}
                    {hasAdminRole && (
                      <Link
                        to="/admin/dashboard"
                        className="p-3.5 rounded-2xl bg-[#006A62] text-white flex items-center justify-between gap-3 hover:opacity-95 transition"
                      >
                        <span className="flex items-center gap-3 text-sm font-medium">
                          <ShieldCheck className="w-5 h-5 text-[#02D8B4]" />
                          Switch to Super Admin Portal
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#02D8B4]" />
                      </Link>
                    )}
                  </div>
                </section>
              )}

              {/* 9. Your Account */}
              <section aria-labelledby="account-section-heading" className="space-y-3">
                <div>
                  <h2 id="account-section-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                    Your account
                  </h2>
                  <p className="text-xs text-[#52655F]">Manage your personal information and account details.</p>
                </div>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {accountMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.key}
                        to={item.to}
                        className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="block font-headline text-sm font-medium text-[#06281F]">{item.label}</span>
                            <span className="block text-xs text-[#52655F] truncate">{item.desc}</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* 10. Make It Yours */}
              <section aria-labelledby="preferences-section-heading" className="space-y-3">
                <div>
                  <h2 id="preferences-section-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                    Make it yours
                  </h2>
                  <p className="text-xs text-[#52655F]">Personalize your Hostelzzz experience.</p>
                </div>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {preferencesMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="block font-headline text-sm font-medium text-[#06281F]">{item.label}</span>
                            <span className="block text-xs text-[#52655F] truncate">{item.desc}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.badge > 0 && (
                            <span className="rounded-full bg-[#E6F7F2] border border-[#D2E7DF] px-2 py-0.5 text-[11px] font-medium text-[#006A62] tabular-nums">
                              {item.badge}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-[#81958E]" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* 11. We're Here For You */}
              <section aria-labelledby="care-section-heading" className="space-y-3">
                <h2 id="care-section-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  We&apos;re here for you
                </h2>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {careMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="block font-headline text-sm font-medium text-[#06281F]">{item.label}</span>
                            <span className="block text-xs text-[#52655F] truncate">{item.desc}</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* 12. Legal & Policies */}
              <section aria-labelledby="legal-section-heading" className="space-y-3">
                <h2 id="legal-section-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  Legal &amp; policies
                </h2>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {legalMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <span className="font-headline text-sm font-medium text-[#06281F]">{item.label}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </section>

              {/* 14. Account Management */}
              <section aria-labelledby="account-mgmt-heading" className="space-y-3">
                <h2 id="account-mgmt-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  Account management
                </h2>

                <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setLogoutModalOpen(true)}
                    className="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] text-[#B42318] flex items-center justify-center shrink-0">
                        <LogOut className="w-5 h-5" />
                      </span>
                      <span className="font-headline text-sm font-medium text-[#B42318]">Log out</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#B42318] shrink-0" />
                  </button>

                  <Link
                    to="/profile/privacy"
                    className="min-h-14 px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                  >
                    <div className="min-w-0">
                      <span className="block font-headline text-sm font-medium text-[#06281F]">Manage or delete account</span>
                      <span className="block text-xs text-[#52655F]">Manage your account and personal data.</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#81958E] shrink-0" />
                  </Link>
                </div>
              </section>
            </div>
          </div>

          {/* 13. Signature Hostelzzz Brand Statement */}
          <section aria-label="Hostelzzz brand statement">
            <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-6 flex flex-col items-center text-center gap-2">
              <span className="w-11 h-11 rounded-full bg-white border border-[#D2E7DF] text-[#006A62] flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </span>
              <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                More than a place to stay.
                <span className="block text-[#006A62]">A place to belong.</span>
              </h3>
              <p className="text-xs text-[#52655F]">Your journey. Your home. Your Hostelzzz.</p>
            </div>
          </section>

          {/* 15. Minimalist Footer */}
          <footer className="pt-1 pb-2 flex flex-col items-center text-center gap-0.5">
            <span className="font-headline text-sm font-semibold text-[#06281F]">Hostelzzz</span>
            <span className="text-xs text-[#52655F]">Your personal living companion.</span>
          </footer>
        </div>

        {logoutDialog}
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-4 md:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar for Sub-Sections */}
        <aside className="hidden lg:block lg:col-span-4 space-y-3">
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#006A62] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Back to My Profile
          </Link>

          <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
            {accountMenu.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  className={`px-4 py-3 flex items-center justify-between text-sm transition ${
                    active ? 'bg-[#E6F7F2] text-[#06281F] font-semibold' : 'text-[#06281F] hover:bg-[#F3FFF9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-[#006A62]" />
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#81958E]" />
                </Link>
              );
            })}
            <Link
              to="/profile/settings"
              className={`px-4 py-3 flex items-center justify-between text-sm transition ${
                section === 'settings' ? 'bg-[#E6F7F2] text-[#06281F] font-semibold' : 'text-[#06281F] hover:bg-[#F3FFF9]'
              }`}
            >
              <span className="flex items-center gap-3">
                <SlidersHorizontal className="w-4 h-4 text-[#006A62]" />
                Settings &amp; language
              </span>
              <ChevronRight className="w-4 h-4 text-[#81958E]" />
            </Link>
          </div>
        </aside>

        {/* Sub-Section Content Panel */}
        <section className="lg:col-span-8 bg-white border border-[#DEE5E1] rounded-2xl p-5 sm:p-6 space-y-5">
          {isMobileSubSection && (
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-[#006A62] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to My Profile
            </button>
          )}

          {section === 'edit' && (() => {
            const nameValid = fullName.trim().length > 0;
            const isDirty =
              (editFullName !== null && editFullName.trim() !== (user?.fullName || '')) ||
              (editCity !== null && editCity !== (user?.preferredCity || 'Hyderabad')) ||
              college.trim().length > 0 ||
              company.trim().length > 0;
            const canSave = nameValid && (isDirty || updateProfileMut.isPending);

            return (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nameValid) return;
                  updateProfileMut.mutate({ fullName: fullName.trim(), preferredCity });
                }}
                className="space-y-6"
              >
                {/* 1. Signature Edit Profile Header + Personalization Hero */}
                <header className="bg-[#06281F] text-white relative overflow-hidden p-5 sm:p-6 rounded-2xl -mx-5 -mt-5 sm:mx-0 sm:mt-0">
                  <svg
                    className="absolute -right-6 -top-2 w-44 h-44 text-[#2D4D42] opacity-35 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="90" cy="70" r="14" stroke="currentColor" strokeWidth="1.2" />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2 md:hidden">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate('/profile')}
                          aria-label="Back to Profile"
                          className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 cursor-pointer"
                        >
                          <ArrowLeft className="w-5 h-5" />
                        </button>
                        <h1 className="font-headline text-xl font-semibold text-white">Edit Profile</h1>
                      </div>

                      <Link
                        to="/notifications"
                        aria-label="Notifications"
                        className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0"
                      >
                        <Bell className="w-5 h-5" />
                        {unreadNotifications > 0 && (
                          <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" />
                        )}
                      </Link>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                        MAKE IT PERSONAL
                      </span>
                      <h2 className="font-headline text-2xl sm:text-3xl font-semibold text-white leading-tight">
                        Your identity.
                        <span className="block sm:inline sm:ml-1.5 text-[#02D8B4]">Your way.</span>
                      </h2>
                      <p className="text-xs sm:text-sm text-[#ABCEC0]">
                        A little more you, in every Hostelzzz experience.
                      </p>
                    </div>
                  </div>
                </header>

                {/* 2. Profile Photograph Card */}
                <section className="bg-white border border-[#DEE5E1] rounded-2xl p-5 flex flex-col items-center text-center gap-3">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#008B80] bg-[#E6F7F2] flex items-center justify-center shrink-0">
                    {user?.avatarUrl ? (
                      <img src={user.avatarUrl} alt={fullName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-headline text-2xl font-semibold text-[#06281F]">
                        {(fullName || 'AM').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <h3 className="font-headline text-lg font-semibold text-[#06281F]">{fullName || 'Guest User'}</h3>
                    <button
                      type="button"
                      onClick={() => setPhotoSheetOpen(true)}
                      className="min-h-10 px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#006A62] hover:bg-[#E6F7F2] transition cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Change profile photo</span>
                    </button>
                    <p className="text-xs text-[#52655F]">Personalize how you appear on Hostelzzz.</p>
                  </div>
                </section>

                {/* 3. Personal Information */}
                <section className="space-y-3">
                  <div>
                    <h3 className="font-headline text-lg font-semibold text-[#06281F]">Personal information</h3>
                    <p className="text-xs text-[#52655F]">Keep your account details up to date.</p>
                  </div>

                  <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="edit-full-name" className="block text-xs font-medium text-[#06281F]">
                        Full name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#008B80] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="edit-full-name"
                          value={fullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          className="w-full h-12 pl-10 pr-10 rounded-xl bg-white border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#008B80]"
                        />
                        <Edit3 className="w-4 h-4 text-[#52655F] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      {!nameValid && <p className="text-xs text-[#B42318]">Please enter your full name.</p>}
                      <p className="text-xs text-[#52655F]">Your name helps personalize your account.</p>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="edit-pref-city" className="block text-xs font-medium text-[#06281F]">
                        Preferred city
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-[#008B80] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          id="edit-pref-city"
                          value={preferredCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#008B80]"
                        >
                          <option value="Hyderabad">Hyderabad</option>
                          <option value="Visakhapatnam">Visakhapatnam</option>
                          <option value="Vijayawada">Vijayawada</option>
                          <option value="Bengaluru">Bengaluru</option>
                          <option value="Chennai">Chennai</option>
                          <option value="Pune">Pune</option>
                        </select>
                      </div>
                      <p className="text-xs text-[#52655F]">Discover accommodation in your preferred city.</p>
                    </div>
                  </div>
                </section>

                {/* 4. Lifestyle Information */}
                <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#006A62] block">
                        MADE FOR YOUR LIFESTYLE
                      </span>
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">A little more about you</h3>
                      <p className="text-xs text-[#52655F]">Help Hostelzzz personalize relevant accommodation experiences.</p>
                    </div>
                    <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#06281F]">I am a...</span>
                      <span className="text-[#52655F]">Optional</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
                      {[
                        { key: 'student', label: 'Student', icon: GraduationCap },
                        { key: 'working', label: 'Working professional', icon: Briefcase },
                        { key: 'other', label: 'Other', icon: User },
                        { key: 'none', label: 'Prefer not to say', icon: MinusCircle },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = occupation === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setOccupation(opt.key)}
                            className={`min-h-24 rounded-xl p-3 flex flex-col justify-between gap-2 text-left transition cursor-pointer ${
                              active
                                ? 'bg-[#E6F7F2] border-2 border-[#008B80]'
                                : 'bg-white border border-[#DEE5E1] hover:border-[#008B80]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className={`w-9 h-9 rounded-lg flex items-center justify-center text-[#008B80] ${active ? 'bg-white' : 'bg-[#E6F7F2]'}`}>
                                <Icon className="w-4 h-4" />
                              </span>
                              {active ? (
                                <CheckCircle2 className="w-4 h-4 text-[#008B80]" />
                              ) : (
                                <span className="w-4 h-4 rounded-full border-2 border-[#DEE5E1]" />
                              )}
                            </div>
                            <span className="text-xs font-medium text-[#06281F] leading-snug">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {occupation === 'student' && (
                    <div className="pt-3 border-t border-[#DEE5E1] space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="edit-college" className="font-medium text-[#06281F]">College / University</label>
                        <span className="text-[#52655F]">Optional</span>
                      </div>
                      <input
                        id="edit-college"
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        placeholder="Enter your college name"
                        className="w-full h-12 px-4 rounded-xl bg-white border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#008B80]"
                      />
                    </div>
                  )}

                  {occupation === 'working' && (
                    <div className="pt-3 border-t border-[#DEE5E1] space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="edit-company" className="font-medium text-[#06281F]">Company / Organization</label>
                        <span className="text-[#52655F]">Optional</span>
                      </div>
                      <input
                        id="edit-company"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Enter your company name"
                        className="w-full h-12 px-4 rounded-xl bg-white border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#008B80]"
                      />
                    </div>
                  )}

                  <div className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-xl p-3 flex items-start gap-2.5 text-xs text-[#52655F]">
                    <ShieldCheck className="w-4 h-4 text-[#008B80] shrink-0 mt-0.5" />
                    <span>These details are optional and will not automatically appear on your Connect profile.</span>
                  </div>
                </section>

                {/* 5. Contact Information */}
                <section className="space-y-3">
                  <div>
                    <h3 className="font-headline text-lg font-semibold text-[#06281F]">Contact information</h3>
                    <p className="text-xs text-[#52655F]">Manage your registered contact details securely.</p>
                  </div>

                  <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                          <Phone className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs text-[#52655F]">Registered mobile number</span>
                          <span className="block text-sm font-medium text-[#06281F] tabular-nums">{maskPhone(user?.phone)}</span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    </div>

                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                          <Mail className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs text-[#52655F]">Registered email</span>
                          <span className="block text-sm font-medium text-[#06281F] truncate">{maskEmail(user?.email)}</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" />
                    </div>
                  </div>
                </section>

                {/* 6. Connect Profile */}
                <section className="space-y-3">
                  <h3 className="font-headline text-lg font-semibold text-[#06281F]">Connect profile</h3>
                  <Link
                    to="/my-stay/community"
                    className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">Manage social profile</span>
                        <span className="block text-xs text-[#52655F]">Display name, interests and discoverability.</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#008B80] shrink-0" />
                  </Link>
                </section>

                {/* 7. Privacy Card */}
                <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white text-[#008B80] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <div className="space-y-0.5">
                    <h4 className="font-headline text-sm font-semibold text-[#06281F]">Your information. Your control.</h4>
                    <p className="text-xs text-[#52655F]">
                      Manage your personal details with confidence. Your private contact information is not automatically shared with other residents on Connect.
                    </p>
                  </div>
                </div>

                {/* 8. Save Changes Action */}
                <div className="space-y-2 pt-1">
                  <button
                    type="submit"
                    disabled={!canSave}
                    className={`w-full h-14 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition ${
                      canSave
                        ? 'bg-[#02D8B4] text-[#06281F] hover:opacity-95 cursor-pointer'
                        : 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-5 h-5" />
                    <span>{updateProfileMut.isPending ? 'Saving...' : 'Save changes'}</span>
                  </button>
                  <p className="text-xs text-[#52655F] text-center">
                    {!nameValid ? 'Please enter a valid full name.' : isDirty ? 'You have unsaved changes' : 'No unsaved changes'}
                  </p>
                </div>

                {/* Photo Selection Sheet */}
                {photoSheetOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
                    onClick={() => setPhotoSheetOpen(false)}
                  >
                    <div
                      className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-2xl p-5 space-y-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" />
                      <h4 className="font-headline text-lg font-semibold text-[#06281F]">Profile photo</h4>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoSheetOpen(false);
                          toast.info('Gallery picker opened');
                        }}
                        className="w-full min-h-12 px-4 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] flex items-center gap-3 text-[#06281F] text-sm font-medium cursor-pointer"
                      >
                        <Camera className="w-5 h-5 text-[#008B80]" />
                        <span>Choose from gallery</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoSheetOpen(false)}
                        className="w-full min-h-12 px-4 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </form>
            );
          })()}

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
  const queryClient = useQueryClient();
  const [catTab, setCatTab] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('DEFAULT');
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const q = useQuery({ queryKey: ['saved-stays'], queryFn: propertyService.listSaved });
  const unsaveMut = useMutation({
    mutationFn: (id) => propertyService.toggleSave(id),
    onSuccess: () => {
      toast.info('Removed from Saved stays.');
      queryClient.invalidateQueries({ queryKey: ['saved-stays'] });
    },
  });

  const props = q.data?.properties || [];
  const filteredProps = (catTab === 'ALL' ? props : props.filter((p) => p.propertyType === catTab))
    .slice()
    .sort((a, b) => {
      if (sortOrder === 'PRICE_ASC') return (a.startingRentPaise || 0) - (b.startingRentPaise || 0);
      if (sortOrder === 'PRICE_DESC') return (b.startingRentPaise || 0) - (a.startingRentPaise || 0);
      return 0;
    });

  const activeCompareIds = compareIds.filter((id) => props.some((p) => p._id === id));
  const compareItems = props.filter((p) => activeCompareIds.includes(p._id));

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const catLabel = (type) =>
    type === 'CO_LIVING' ? 'Co-living' : type === 'HOSTEL' ? 'Hostel' : type === 'LONG_STAY' ? 'Long stay' : 'PG';

  const genderLabel = (g) => (g === 'BOYS' ? "Men's" : g === 'GIRLS' ? "Women's" : 'Co-ed');

  return (
    <div className="bg-white min-h-full">
      {/* 1. Stitch HZ-RES-017-V4 Deep Forest Saved Stays Header */}
      <header className="bg-[#06281F] text-white pt-5 pb-5 px-4 md:px-6 lg:px-8 rounded-b-[28px]">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-4">
          {/* Top Row */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                YOUR PERSONAL COLLECTION
              </span>
              <h1 className="font-heading text-2xl font-semibold text-white">Saved Stays</h1>
            </div>
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#02D8B4]" aria-hidden="true" />
            </Link>
          </div>

          {/* Personal Collection Hero + Geometric Illustration */}
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1 flex-1 min-w-0">
              <h2 className="font-heading text-xl font-semibold text-white leading-snug">
                Places you love.
                <span className="block text-[#02D8B4]">Possibilities await.</span>
              </h2>
              <p className="text-xs text-[#ABCEC0] max-w-md">
                Keep your favourite stays close until you&apos;re ready to call one home.
              </p>
            </div>
            <svg className="w-20 h-20 shrink-0" viewBox="0 0 88 88" fill="none" aria-hidden="true">
              <circle cx="44" cy="44" r="38" stroke="#2D4D42" strokeWidth="1.2" strokeDasharray="4 4" />
              <rect x="14" y="24" width="38" height="46" rx="8" fill="#003732" stroke="#008B80" strokeWidth="1.3" />
              <rect x="34" y="16" width="40" height="50" rx="8" fill="#16362C" stroke="#02D8B4" strokeWidth="1.5" />
              <path d="M44 46V35L54 27L64 35V46" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M51 46V40H57V46" stroke="#02D8B4" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M54 57.5s-4.5-2.8-5.8-5.5c-.9-2 .3-4.2 2.4-4.2 1.3 0 2.4.7 3.4 1.8 1-1.1 2.1-1.8 3.4-1.8 2.1 0 3.3 2.2 2.4 4.2-1.3 2.7-5.8 5.5-5.8 5.5z" fill="#02D8B4" />
            </svg>
          </div>

          {/* 2. Shortlist Summary & Comparison Bar */}
          <div className="bg-[#16362C] border border-[#2D4D42] rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-[#003732] border border-[#2D4D42] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 text-[#02D8B4]" />
              </span>
              <div className="min-w-0">
                <div className="font-heading text-sm sm:text-base font-semibold text-white truncate">
                  {props.length === 1 ? '1 saved stay' : `${props.length} saved stays`}
                </div>
                <div className="text-[11px] text-[#ABCEC0] truncate">Your accommodation shortlist</div>
              </div>
            </div>

            <button
              type="button"
              disabled={compareItems.length < 2}
              onClick={() => setCompareOpen((v) => !v)}
              className={`shrink-0 min-h-11 rounded-lg bg-[#02D8B4] text-[#06281F] px-3.5 inline-flex items-center gap-1.5 font-heading text-xs font-semibold transition ${
                compareItems.length < 2 ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90 cursor-pointer'
              }`}
            >
              <Columns2 className="w-4 h-4" />
              <span>{compareOpen ? 'Hide' : `Compare (${compareItems.length})`}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 pt-4 pb-10 space-y-5">
        {/* 3. Accommodation Category Filters */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist">
          {[
            { key: 'ALL', label: 'All stays' },
            { key: 'HOSTEL', label: 'Hostels' },
            { key: 'PG', label: 'PGs' },
            { key: 'CO_LIVING', label: 'Co-living' },
          ].map((tab) => {
            const active = catTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCatTab(tab.key)}
                className={`shrink-0 min-h-11 px-4 rounded-full text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#06281F] text-white'
                    : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F3FFF9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Comparison Drawer / Panel */}
        {compareOpen && compareItems.length >= 2 && (
          <div className="bg-[#F3FFF9] rounded-2xl border border-[#D2E7DF] p-4 overflow-x-auto space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-semibold text-sm text-[#06281F]">Compare shortlisted stays</h2>
              <button type="button" onClick={() => setCompareOpen(false)} className="text-xs font-medium text-[#006A62] cursor-pointer">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 min-w-[460px] text-xs">
              {compareItems.map((p) => (
                <div key={p._id} className="p-3.5 rounded-xl bg-white border border-[#DEE5E1] space-y-1.5">
                  <div className="font-heading font-semibold text-sm text-[#06281F] truncate">{p.name}</div>
                  <div className="text-[#52655F] truncate">{p.locality}, {p.city}</div>
                  <div className="font-semibold text-[#006A62] tabular-nums">
                    ₹{Math.round((p.startingRentPaise || 0) / 100).toLocaleString('en-IN')}/mo
                  </div>
                  <div className="text-[#52655F]">
                    Deposit: ₹{Math.round((p.securityDepositPaise || 0) / 100).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[#52655F]">
                    Food: {p.hasFood ? 'Included' : 'Optional'} • Wi-Fi: {p.hasWifi ? 'Yes' : 'No'}
                  </div>
                  <Link to={`/properties/${p.slug || p._id}`} className="inline-flex items-center gap-1 pt-1 text-[#006A62] font-medium hover:underline">
                    View stay <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Your Favourites Section Header */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-xl font-semibold text-[#06281F]">Your favourites</h2>
              <p className="text-xs text-[#52655F]">
                {props.length === 0
                  ? 'Tap the heart on stays you love to build your shortlist.'
                  : props.length === 1
                  ? 'One place worth coming back to.'
                  : `${props.length} places worth coming back to.`}
              </p>
            </div>
            <button
              type="button"
              aria-label="Sort saved stays"
              onClick={() =>
                setSortOrder((prev) => (prev === 'DEFAULT' ? 'PRICE_ASC' : prev === 'PRICE_ASC' ? 'PRICE_DESC' : 'DEFAULT'))
              }
              className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] text-[#06281F] flex items-center justify-center shrink-0 hover:bg-[#F3FFF9] cursor-pointer"
              title="Toggle rent sort"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>

          {q.isLoading ? (
            <PageSkeleton rows={3} />
          ) : filteredProps.length === 0 ? (
            <div className="bg-[#F3FFF9] border border-[#DEE5E1] rounded-xl p-6 text-center flex flex-col items-center gap-2.5">
              <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </span>
              <h3 className="font-heading text-base font-semibold text-[#06281F]">
                {catTab === 'ALL' ? 'No saved stays yet.' : `No saved ${catLabel(catTab)}s yet.`}
              </h3>
              <p className="text-xs text-[#52655F]">
                {catTab === 'ALL'
                  ? 'Explore verified stays and save the ones you like.'
                  : `Explore ${catLabel(catTab)}s and save the ones you like.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Link
                  to={catTab === 'ALL' ? '/explore' : `/explore?propertyType=${catTab}`}
                  className="min-h-11 rounded-lg bg-[#06281F] text-white px-4 inline-flex items-center justify-center text-xs font-medium"
                >
                  Explore {catTab === 'ALL' ? 'stays' : `${catLabel(catTab)}s`}
                </Link>
                {catTab !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setCatTab('ALL')}
                    className="min-h-11 rounded-lg bg-white border border-[#DEE5E1] text-[#06281F] px-4 text-xs font-medium cursor-pointer"
                  >
                    View all saved stays
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProps.map((p) => {
                const isSelectedForCompare = activeCompareIds.includes(p._id);
                const img = p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url || '/images/room-lakeview.jpg';
                return (
                  <article
                    key={p._id}
                    className="bg-white border border-[#DEE5E1] rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="relative h-52 bg-[#F3FFF9] overflow-hidden">
                      <img src={img} alt={p.name} className="w-full h-full object-cover" />
                      {p.isVerified && (
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-[#06281F] text-white rounded-full px-2.5 py-1 text-[11px] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#02D8B4]" />
                          Verified
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => unsaveMut.mutate(p._id)}
                        aria-label={`Remove ${p.name} from Saved Stays`}
                        className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-white border border-[#DEE5E1] flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] transition cursor-pointer"
                      >
                        <Heart className="w-5 h-5 fill-[#006A62]" />
                      </button>
                    </div>

                    <div className="p-4 flex flex-col gap-2.5 flex-1 justify-between">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium bg-[#E6F7F2] text-[#06281F] px-2.5 py-0.5 rounded-full">
                            {catLabel(p.propertyType)}
                          </span>
                          <span className="text-[11px] text-[#52655F]">
                            {genderLabel(p.genderEligibility)} · {p.sharingTypes?.[0] || '2 sharing'}
                          </span>
                        </div>
                        <h3 className="font-heading text-lg font-semibold text-[#06281F] truncate">{p.name}</h3>
                        <p className="flex items-center gap-1 text-xs text-[#52655F] truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                          <span className="truncate">{p.locality}, {p.city}</span>
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-[#DEE5E1]">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[11px] text-[#52655F] block">Listed rent from</span>
                            <p className="flex items-baseline gap-1">
                              <span className="font-heading text-lg font-semibold text-[#06281F] tabular-nums">
                                ₹{Math.round((p.startingRentPaise || 0) / 100).toLocaleString('en-IN')}
                              </span>
                              <span className="text-xs text-[#52655F]">/ person / month</span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleCompare(p._id)}
                            className={`min-h-10 rounded-full border px-3 inline-flex items-center gap-1.5 text-[11px] font-medium transition cursor-pointer ${
                              isSelectedForCompare
                                ? 'bg-[#E6F7F2] border-[#008B80] text-[#06281F]'
                                : 'bg-white border-[#DEE5E1] text-[#52655F]'
                            }`}
                          >
                            {isSelectedForCompare ? (
                              <CheckSquare className="w-3.5 h-3.5 text-[#006A62]" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                            Compare
                          </button>
                        </div>

                        <Link
                          to={`/properties/${p.slug || p._id}`}
                          className="w-full min-h-12 rounded-lg bg-[#06281F] hover:bg-[#003732] text-white text-xs font-medium px-4 flex items-center justify-center gap-2 transition"
                        >
                          <span>View stay</span>
                          <ArrowRight className="w-4 h-4 text-[#02D8B4]" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Continue-Discovery Component */}
        <section className="bg-[#E6F7F2] rounded-xl p-4 sm:p-5 flex flex-col items-start gap-2.5 border border-[#D2E7DF]">
          <span className="w-10 h-10 rounded-full bg-white text-[#006A62] flex items-center justify-center border border-[#D2E7DF]">
            <Compass className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-heading text-base font-semibold text-[#06281F]">Still exploring?</h2>
            <p className="text-xs text-[#52655F] mt-0.5">
              Your perfect place might be just around the corner.
            </p>
          </div>
          <Link
            to="/explore"
            className="min-h-11 rounded-lg bg-white border border-[#008B80] text-[#006A62] px-4 inline-flex items-center gap-2 text-xs font-medium hover:bg-[#F3FFF9] transition"
          >
            <span>Discover more stays</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>

        {/* 6. Signature Brand Footer */}
        <footer className="py-4 text-center flex flex-col items-center gap-1">
          <p className="font-heading text-sm font-semibold text-[#06281F]">Find a place to stay.</p>
          <p className="font-heading text-sm font-semibold text-[#006A62]">Find a place to belong.</p>
        </footer>
      </main>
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
