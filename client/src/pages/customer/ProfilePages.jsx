import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  ChevronDown,
  ChevronRight,
  Clock,
  Columns2,
  Compass,
  CreditCard,
  Edit3,
  FileText,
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
  Monitor,
  MoreVertical,
  Phone,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Square,
  Ticket,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { authService } from '../../services/auth.service';
import { propertyService } from '../../services/property.service';
import { bookingService } from '../../services/booking.service';
import { residentService } from '../../services/resident.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useAppStore } from '../../store/useAppStore';
import ContactEditSection from '../../components/profile/ContactEditSection';
import PushNotificationCard from '../../components/pwa/PushNotificationCard';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { EmptyState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, getErrorMessage, getInitials, isRealPropertyPhoto, resolveMediaUrl } from '../../utils/format';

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
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { user, setAuth, clearAuth } = useAuthStore();
  const section = initialSection;

  const handleContactUpdated = (updatedUser) => {
    setAuth({ user: updatedUser });
    queryClient.invalidateQueries({ queryKey: ['auth-me'] });
    queryClient.invalidateQueries({ queryKey: ['my-stay'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
    queryClient.invalidateQueries({ queryKey: ['connect-profile'] });
    navigate('/profile/edit', { replace: true });
  };
  const [editFullName, setEditFullName] = useState(null);
  const [editCity, setEditCity] = useState(null);
  const [occupation, setOccupation] = useState('student');
  const [college, setCollege] = useState('');
  const [company, setCompany] = useState('');
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(() => searchParams.get('action') === 'delete');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const fullName = editFullName ?? user?.fullName ?? '';
  const firstName = fullName.split(' ')[0] || 'Welcome';
  const preferredCity = editCity ?? user?.preferredCity ?? 'Visakhapatnam';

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
    useAppStore.getState().resetOnboarding();
    navigate('/login');
  };

  const deleteAccountMut = useMutation({
    mutationFn: () => authService.deleteMyAccount(),
    onSuccess: () => {
      setDeleteModalOpen(false);
      setDeleteConfirmText('');
      clearAuth();
      useAppStore.getState().resetOnboarding();
      toast.success('Your account has been deleted.');
      navigate('/', { replace: true });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Could not delete account. Please try again.'));
    },
  });

  const counts = bookingsQuery.data?.counts || {};
  const savedCount = savedQuery.data?.properties?.length || 0;
  const unreadNotifications = notifQuery.data?.unreadCount || 0;
  const activeStay = stayQuery.data?.activeStayDetails;
  const upcomingCount = counts.UPCOMING || stayQuery.data?.counts?.upcoming || 0;
  const completedCount = counts.COMPLETED || stayQuery.data?.counts?.past || 0;
  const totalStaysCount = counts.ALL || (activeStay ? 1 : 0) + upcomingCount + completedCount;

  const accountMenu = [
    { key: 'edit', label: 'Personal information', desc: 'Edit your profile and contact details.', to: '/profile/edit', icon: User },
    { key: 'privacy', label: 'Account & security', desc: 'Manage active devices and account protection.', to: '/profile/privacy', icon: ShieldCheck },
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

  const deleteAccountDialog = deleteModalOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-modal-title"
      className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-4"
      onClick={() => {
        if (!deleteAccountMut.isPending) {
          setDeleteModalOpen(false);
          setDeleteConfirmText('');
        }
      }}
    >
      <div
        className="w-full max-w-sm bg-white border border-[#DEE5E1] rounded-2xl p-6 flex flex-col gap-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <h3 id="delete-account-modal-title" className="font-headline text-lg font-semibold text-[#B42318]">
            Delete your account?
          </h3>
          <p className="text-xs text-[#52655F] leading-relaxed">
            This permanently anonymizes your profile and signs you out on all devices. Accounts with an active stay or active bed hold cannot be deleted until resolved.
          </p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="delete-confirm-input" className="block text-xs font-medium text-[#06281F]">
            Type <span className="font-bold text-[#B42318]">DELETE</span> to confirm
          </label>
          <input
            id="delete-confirm-input"
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
            className="w-full h-11 px-3.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#B42318]"
          />
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={deleteConfirmText.trim() !== 'DELETE' || deleteAccountMut.isPending}
            onClick={() => deleteAccountMut.mutate()}
            className="w-full min-h-12 rounded-xl bg-[#B42318] text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {deleteAccountMut.isPending ? 'Deleting account...' : 'Permanently delete account'}
          </button>
          <button
            type="button"
            disabled={deleteAccountMut.isPending}
            onClick={() => {
              setDeleteModalOpen(false);
              setDeleteConfirmText('');
            }}
            className="w-full min-h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] transition cursor-pointer"
          >
            Cancel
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
                  {t('profile.personalSpace')}
                </span>
                <h2 className="font-headline text-2xl md:text-3xl font-semibold text-white leading-snug">
                  {t('profile.madeForYou')}{' '}
                  <span className="block md:inline text-[#02D8B4]">{firstName}.</span>
                </h2>
                <p className="text-xs md:text-sm text-[#ABCEC0]">
                  {t('profile.subtitle')}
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
                          {getInitials(fullName, 'HZ')}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="font-headline text-lg font-semibold text-white truncate">{fullName || 'Guest User'}</h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#003732] border border-[#2D4D42] px-2 py-0.5 text-[11px] font-medium text-[#02D8B4] shrink-0">
                          <ShieldCheck className="w-3 h-3" /> {user?.isPhoneVerified ? 'Mobile verified' : 'Mobile pending'}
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
                      {isRealPropertyPhoto(activeStay?.property?.images?.[0]?.url) ? (
                        <img
                          src={resolveMediaUrl(activeStay.property.images[0].url, '')}
                          alt={activeStay?.property?.name || 'Your stay'}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#DEE5E1]"
                        />
                      ) : (
                        <span className="w-14 h-14 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 border border-[#DEE5E1]">
                          <Building2 className="w-6 h-6" />
                        </span>
                      )}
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
                    <span>View hostel owner offers</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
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

                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(true)}
                    className="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FCEDEA]/50 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="block font-headline text-sm font-medium text-[#B42318]">Manage or delete account</span>
                      <span className="block text-xs text-[#52655F]">Permanently remove your profile and personal data.</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#B42318] shrink-0" />
                  </button>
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
        {deleteAccountDialog}
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-0 lg:px-8 py-0 lg:py-8">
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
              const active =
                section === item.key ||
                (item.key === 'edit' && (section === 'edit-mobile' || section === 'edit-email'));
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
        <section className="lg:col-span-8 lg:bg-white lg:border lg:border-[#DEE5E1] lg:rounded-2xl lg:p-6 space-y-5">
          {isMobileSubSection && !['privacy', 'addresses', 'payment-methods', 'settings', 'edit', 'edit-mobile', 'edit-email'].includes(section) && (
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
              (editCity !== null && editCity !== (user?.preferredCity || 'Visakhapatnam')) ||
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
                className="space-y-6 px-4 lg:px-0 pb-24 lg:pb-0"
              >
                {/* 1. Signature Edit Profile Header + Personalization Hero */}
                <header className="bg-[#06281F] text-white relative overflow-hidden p-5 sm:p-6 rounded-b-[28px] lg:rounded-2xl -mx-4 lg:mx-0">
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
                        {getInitials(fullName, 'HZ')}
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
                    <Link
                      to="/profile/edit/mobile"
                      aria-label="Edit registered mobile number"
                      className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] active:bg-[#E6F7F2] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                          <Phone className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs text-[#52655F]">Registered mobile number</span>
                          <span className="block text-sm font-medium text-[#06281F] tabular-nums">{maskPhone(user?.phone)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${user?.isPhoneVerified ? 'text-[#006A62]' : 'text-[#52655F]'}`}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> {user?.isPhoneVerified ? 'Verified' : 'Pending'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#52655F]" />
                      </div>
                    </Link>

                    <Link
                      to="/profile/edit/email"
                      aria-label="Edit registered email address"
                      className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] active:bg-[#E6F7F2] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                          <Mail className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs text-[#52655F]">Registered email</span>
                          <span className="block text-sm font-medium text-[#06281F] truncate">{maskEmail(user?.email)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {user?.isEmailVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#006A62]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#52655F]" />
                      </div>
                    </Link>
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

          {section === 'edit-mobile' && (
            <ContactEditSection
              mode="mobile"
              user={user}
              onUpdated={handleContactUpdated}
              onCancel={() => navigate('/profile/edit')}
            />
          )}

          {section === 'edit-email' && (
            <ContactEditSection
              mode="email"
              user={user}
              onUpdated={handleContactUpdated}
              onCancel={() => navigate('/profile/edit')}
            />
          )}

          {section === 'addresses' && (
            <SavedAddressesSection
              initialAddresses={user?.savedAddresses}
              onAddAddress={(payload) => addAddressMut.mutate(payload)}
              onDeleteAddress={(id) => deleteAddressMut.mutate(id)}
            />
          )}

          {section === 'payment-methods' && <PaymentMethodsSection />}

          {section === 'settings' && (
            <AppSettingsSection
              currentLanguage={i18n.language}
              onChangeLanguage={(lang) => {
                i18n.changeLanguage(lang);
                localStorage.setItem('hz_lang', lang);
                updateProfileMut.mutate({ preferredLanguage: lang });
              }}
            />
          )}

          {section === 'privacy' && <ActiveSessionsSection />}
        </section>
      </div>
    </div>
  );
}

function SavedAddressesSection({ initialAddresses, onAddAddress, onDeleteAddress }) {
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState(() => {
    if (Array.isArray(initialAddresses) && initialAddresses.length > 0) {
      return initialAddresses.map((a, idx) => ({
        ...a,
        _id: a._id || `addr-${idx}`,
        area: a.area || '',
        isDefault: Boolean(a.isDefault ?? idx === 0),
      }));
    }
    return [];
  });

  const [menuAddressId, setMenuAddressId] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    label: 'Home',
    line1: '',
    area: '',
    pincode: '',
    city: '',
    state: '',
    isDefault: false,
  });

  const openAddSheet = () => {
    if (addresses.length >= 5) {
      toast.error('You can save up to 5 addresses.');
      return;
    }
    setEditingId(null);
    setForm({
      label: 'Home',
      line1: '',
      area: '',
      pincode: '',
      city: '',
      state: '',
      isDefault: addresses.length === 0,
    });
    setSheetOpen(true);
  };

  const openEditSheet = (addr) => {
    setMenuAddressId(null);
    setEditingId(addr._id);
    setForm({
      label: addr.label || 'Home',
      line1: addr.line1 || '',
      area: addr.area || '',
      pincode: addr.pincode || '',
      city: addr.city || '',
      state: addr.state || '',
      isDefault: Boolean(addr.isDefault),
    });
    setSheetOpen(true);
  };

  const handleSetDefault = (id) => {
    setMenuAddressId(null);
    setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a._id === id })));
    toast.success('Default address updated');
  };

  const handleRequestDelete = (addr) => {
    setMenuAddressId(null);
    if (addr.isDefault && addresses.length > 1) {
      toast.error('Set another address as default before deleting this one.');
      return;
    }
    setDeleteTarget(addr);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const id = deleteTarget._id;
    setAddresses((prev) => prev.filter((a) => a._id !== id));
    if (!id.startsWith('demo-')) {
      onDeleteAddress?.(id);
    } else {
      toast.success('Address removed');
    }
    setDeleteTarget(null);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.line1.trim() || !form.city.trim() || !form.state.trim() || !form.pincode.trim()) {
      toast.error('Please fill all required address fields.');
      return;
    }

    if (editingId) {
      setAddresses((prev) =>
        prev.map((a) => {
          if (a._id === editingId) {
            return { ...a, ...form };
          }
          return form.isDefault ? { ...a, isDefault: false } : a;
        })
      );
      toast.success('Address updated');
    } else {
      const newId = `demo-addr-${Date.now()}`;
      setAddresses((prev) => {
        const base = form.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
        return [...base, { _id: newId, ...form }];
      });
      onAddAddress?.({
        label: form.label,
        line1: form.line1,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
      });
    }
    setSheetOpen(false);
  };

  const getAddressIcon = (label) => {
    const lower = (label || '').toLowerCase();
    if (lower === 'home') return Home;
    if (lower === 'work') return Briefcase;
    if (lower === 'billing') return FileText;
    return MapPin;
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24 lg:pb-8">
      {/* Stitch PRF-ADR-01 Deep Forest Header */}
      <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] lg:rounded-3xl mb-4">
        <div className="flex items-center justify-between gap-3 min-w-0">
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
              Saved Addresses
            </h1>
          </div>
          {addresses.length < 5 && (
            <button
              type="button"
              onClick={openAddSheet}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#02D8B4] hover:bg-[#003732] transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          )}
        </div>
      </header>

      <div className="px-5 sm:px-0 max-w-2xl space-y-4">
        <p className="text-xs text-[#52655F]">
          Used for booking forms, emergency contacts and billing.
        </p>

        {addresses.length === 0 ? (
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6 text-center space-y-2">
            <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mx-auto">
              <MapPin className="w-5 h-5" />
            </span>
            <h2 className="font-headline text-base font-semibold text-[#06281F]">No saved addresses yet</h2>
            <p className="text-xs text-[#52655F]">
              Add your home, work, or billing address for faster booking checkouts.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {addresses.map((addr) => {
              const Icon = getAddressIcon(addr.label);
              const isMenuOpen = menuAddressId === addr._id;
              return (
                <div
                  key={addr._id}
                  className="bg-white border border-[#DEE5E1] rounded-2xl p-4 relative"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#06281F]">{addr.label}</span>
                          {addr.isDefault && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#06281F] leading-relaxed">
                          {addr.line1}
                          {addr.area ? `, ${addr.area}` : ''}
                        </p>
                        <p className="text-xs text-[#52655F]">
                          {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMenuAddressId(isMenuOpen ? null : addr._id)}
                      aria-label={`Actions for ${addr.label}`}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] transition cursor-pointer shrink-0"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {isMenuOpen && (
                    <div className="mt-3 pt-3 border-t border-[#DEE5E1] flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditSheet(addr)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#006A62]" /> Edit
                      </button>
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr._id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D2E7DF] bg-[#E6F7F2] text-xs font-medium text-[#006A62] hover:bg-[#DDF3EA] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Set as default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRequestDelete(addr)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#B42318]/20 bg-white text-xs font-medium text-[#B42318] hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-1 space-y-2">
          <button
            type="button"
            onClick={openAddSheet}
            disabled={addresses.length >= 5}
            className="w-full py-3.5 px-4 rounded-xl bg-[#06281F] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#0D1F1A] disabled:opacity-50 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#02D8B4]" />
            Add new address
          </button>
          <p className="text-center text-xs text-[#52655F]">
            You can save up to 5 addresses ({addresses.length}/5 used).
          </p>
        </div>
      </div>

      {/* Add / Edit Address Bottom Sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit address' : 'Add new address'}
        >
          <form
            onSubmit={handleSave}
            className="bg-white w-full sm:max-w-lg rounded-t-[28px] sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                {editingId ? 'Edit address' : 'Add new address'}
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-[#F4F8F6] text-[#06281F] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52655F] mb-2">Address label</label>
              <div className="flex flex-wrap gap-2">
                {['Home', 'Work', 'Billing', 'Other'].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setForm({ ...form, label: lbl })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                      form.label === lbl
                        ? 'bg-[#06281F] text-white border-[#06281F]'
                        : 'bg-white text-[#06281F] border-[#DEE5E1] hover:bg-[#F4F8F6]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#52655F] mb-1">
                  Street / House / Flat *
                </label>
                <input
                  required
                  value={form.line1}
                  onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  placeholder="e.g. Flat 302, Sai Nilayam"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52655F] mb-1">
                  Area / Locality
                </label>
                <input
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="e.g. MVP Colony, Sector 4"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52655F] mb-1">Pincode *</label>
                  <input
                    required
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                    placeholder="530017"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52655F] mb-1">City *</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Visakhapatnam"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52655F] mb-1">State *</label>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="Andhra Pradesh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#06281F] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                className="w-4 h-4 rounded accent-[#006A62]"
              />
              Set as default address
            </label>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="flex-1 py-3 rounded-xl border border-[#DEE5E1] text-sm font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#06281F] text-white text-sm font-medium hover:bg-[#0D1F1A] cursor-pointer"
              >
                Save address
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete address confirmation"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                Delete {deleteTarget.label} address?
              </h3>
              <p className="text-xs text-[#52655F]">
                This saved address will be removed from your Hostelzzz profile.
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#DEE5E1] text-sm font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-[#B42318] text-white text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentMethodsSection() {
  const navigate = useNavigate();
  const [methods, setMethods] = useState([]);
  const [removeTarget, setRemoveTarget] = useState(null);

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    setMethods((prev) => prev.filter((m) => m.id !== removeTarget.id));
    toast.success('Payment method removed');
    setRemoveTarget(null);
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24 lg:pb-8">
      {/* Stitch PRF-PAY-01 Deep Forest Header */}
      <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] lg:rounded-3xl mb-4">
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
            Payment Methods
          </h1>
        </div>
      </header>

      <div className="px-5 sm:px-0 max-w-2xl space-y-4">
        {/* Soft Mint Razorpay Security Banner */}
        <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-3.5 flex items-start gap-3">
          <span className="w-9 h-9 rounded-full bg-white text-[#006A62] flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </span>
          <div className="text-xs text-[#06281F] leading-relaxed">
            <span className="font-semibold">Secured by Razorpay.</span> Hostelzzz never stores raw credit/debit card numbers or CVV codes.
          </div>
        </div>

        {/* Saved Payment Methods */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DEE5E1] flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F]">
              Saved payment methods
            </h2>
            <span className="text-[11px] font-medium text-[#006A62]">{methods.length} saved</span>
          </div>

          {methods.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mx-auto">
                <CreditCard className="w-5 h-5" />
              </span>
              <p className="text-sm font-semibold text-[#06281F]">No saved payment methods</p>
              <p className="text-xs text-[#52655F]">
                UPI IDs and tokenized cards saved during Razorpay checkout will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#DEE5E1]">
              {methods.map((m) => {
                const Icon = m.type === 'UPI' ? Smartphone : CreditCard;
                return (
                  <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#06281F] truncate">{m.title}</div>
                        <div className="text-xs text-[#52655F] truncate">{m.subtitle}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRemoveTarget(m)}
                      className="px-3 py-1.5 rounded-xl border border-[#DEE5E1] text-xs font-medium text-[#B42318] hover:bg-rose-50 transition cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Info Note */}
        <div className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-[#52655F]">
          <Info className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
          <span>
            For PCI-DSS compliance, all online UPI, Card, and Netbanking payments are processed directly via Razorpay Checkout.
          </span>
        </div>

        {/* Quick Links */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl divide-y divide-[#DEE5E1] overflow-hidden">
          <Link
            to="/my-stay/payments"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <History className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-medium text-[#06281F]">Rent &amp; deposit records</div>
                <div className="text-xs text-[#52655F]">View receipts recorded directly by your hostel owner</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#81958E]" />
          </Link>
          <Link
            to="/bookings"
            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-medium text-[#06281F]">My Holds</div>
                <div className="text-xs text-[#52655F]">View your active, expired, and cancelled bed holds</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#81958E]" />
          </Link>
        </div>
      </div>

      {/* Remove Confirmation Modal */}
      {removeTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Remove payment method"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                Remove payment method?
              </h3>
              <p className="text-xs text-[#52655F]">
                {removeTarget.title} will be unlinked from quick checkout. You can add it again anytime.
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#DEE5E1] text-sm font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="flex-1 py-2.5 rounded-xl bg-[#B42318] text-white text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AppSettingsSection({ currentLanguage, onChangeLanguage }) {
  const navigate = useNavigate();
  const { installed, canPrompt, isIos, promptInstall } = usePwaInstall();
  const [pendingLang, setPendingLang] = useState(null);
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem('hz_notif_prefs');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      myStay: true,
      complaints: true,
      connect: true,
      offers: false,
    };
  });

  const LANGUAGES = [
    { code: 'en', label: 'English', native: 'English (Default)' },
    { code: 'te', label: 'Telugu', native: 'తెలుగు' },
    { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  ];

  const togglePref = (key) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('hz_notif_prefs', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    toast.success('Notification preference saved');
  };

  const confirmLanguageChange = () => {
    if (!pendingLang) return;
    onChangeLanguage(pendingLang.code);
    toast.success(`Language switched to ${pendingLang.label}`);
    setPendingLang(null);
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24 lg:pb-8">
      {/* Stitch PRF-SET-01 Deep Forest Header */}
      <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] lg:rounded-3xl mb-4">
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
            App Settings
          </h1>
        </div>
      </header>

      <div className="px-5 sm:px-0 max-w-2xl space-y-4">
        {/* Language Card */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DEE5E1]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F]">
              Language
            </h2>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {LANGUAGES.map((lang) => {
              const selected = (currentLanguage || 'en').startsWith(lang.code);
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    if (!selected) setPendingLang(lang);
                  }}
                  className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition cursor-pointer ${
                    selected ? 'bg-[#F3FFF9]' : 'hover:bg-[#F4F8F6]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[#06281F]">{lang.native}</div>
                    <div className="text-xs text-[#52655F]">{lang.label}</div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selected ? 'border-[#006A62] bg-[#006A62]' : 'border-[#81958E]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notifications Card */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DEE5E1]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F]">
              Notifications
            </h2>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {/* Locked ON row */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-[#F3FFF9]/60">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#06281F]">
                  Holds &amp; alerts
                  <Lock className="w-3.5 h-3.5 text-[#006A62]" />
                </div>
                <div className="text-xs text-[#52655F]">
                  Required for bed hold confirmations and expiry reminders
                </div>
              </div>
              <span
                aria-label="Always enabled"
                className="w-11 h-6 rounded-full bg-[#006A62]/70 flex items-center justify-end px-1 shrink-0"
              >
                <span className="w-4 h-4 rounded-full bg-white" />
              </span>
            </div>

            {[
              { key: 'myStay', title: 'My Stay updates', desc: 'Food menu cutoffs, notices, and rent reminders' },
              { key: 'complaints', title: 'Complaints', desc: 'Status updates on your service requests' },
              { key: 'connect', title: 'Connect', desc: 'Resident messages, polls, and group invites' },
              { key: 'offers', title: 'Offers & promotions', desc: 'Cashback deals and seasonal hostel discounts' },
            ].map((item) => {
              const enabled = Boolean(prefs[item.key]);
              return (
                <div key={item.key} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#06281F]">{item.title}</div>
                    <div className="text-xs text-[#52655F]">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => togglePref(item.key)}
                    className={`w-11 h-6 rounded-full flex items-center px-1 transition cursor-pointer shrink-0 ${
                      enabled ? 'bg-[#006A62] justify-end' : 'bg-[#DEE5E1] justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Push Alerts & Install App Card */}
        <PushNotificationCard />

        {!installed && (canPrompt || isIos) && (
          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/images/hostelzzz-icon-192.png"
                alt=""
                className="w-10 h-10 rounded-xl shrink-0"
              />
              <div className="min-w-0">
                <p className="font-heading text-sm font-semibold text-[#06281F]">
                  Install Hostelzzz App
                </p>
                <p className="text-xs text-[#52655F]">
                  {canPrompt
                    ? 'Get full-screen app mode, offline fallback, and quick shortcuts.'
                    : 'On iPhone/iPad: tap Share → Add to Home Screen.'}
                </p>
              </div>
            </div>
            {canPrompt && (
              <button
                type="button"
                onClick={() => promptInstall()}
                className="h-9 px-3.5 rounded-xl bg-[#02D8B4] text-[#06281F] text-xs font-bold shrink-0 cursor-pointer hover:opacity-95"
              >
                Install
              </button>
            )}
          </div>
        )}

        {/* Permissions Card */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DEE5E1]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F]">
              Permissions
            </h2>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            {[
              { label: 'Location access', value: 'While using app' },
              {
                label: 'Push notifications',
                value:
                  typeof Notification === 'undefined'
                    ? 'Not supported'
                    : Notification.permission === 'granted'
                      ? 'Allowed'
                      : Notification.permission === 'denied'
                        ? 'Blocked'
                        : 'Not asked yet',
              },
              { label: 'Camera & photos', value: 'Ask every time' },
            ].map((perm) => (
              <div key={perm.label} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-[#06281F]">{perm.label}</span>
                <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                  {perm.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* About Card */}
        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DEE5E1]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F]">
              About
            </h2>
          </div>
          <div className="divide-y divide-[#DEE5E1]">
            <Link
              to="/terms"
              className="px-4 py-3.5 flex items-center justify-between text-sm font-medium text-[#06281F] hover:bg-[#F3FFF9] transition"
            >
              <span>Terms &amp; Conditions</span>
              <ChevronRight className="w-4 h-4 text-[#81958E]" />
            </Link>
            <Link
              to="/privacy"
              className="px-4 py-3.5 flex items-center justify-between text-sm font-medium text-[#06281F] hover:bg-[#F3FFF9] transition"
            >
              <span>Privacy Policy</span>
              <ChevronRight className="w-4 h-4 text-[#81958E]" />
            </Link>
            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="font-medium text-[#06281F]">App version</span>
              <span className="text-xs text-[#52655F] tabular-nums">1.0.0 (100)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Language Switch Confirmation Modal */}
      {pendingLang && (
        <div
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change language confirmation"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                Switch language to {pendingLang.label}?
              </h3>
              <p className="text-xs text-[#52655F]">
                The app interface will update to {pendingLang.native}. You can switch back anytime in App Settings.
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingLang(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#DEE5E1] text-sm font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLanguageChange}
                className="flex-1 py-2.5 rounded-xl bg-[#06281F] text-white text-sm font-medium hover:bg-[#0D1F1A] cursor-pointer"
              >
                Switch language
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ActiveSessionsSection() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [confirmTarget, setConfirmTarget] = useState(null); // null | 'all' | sessionObj

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authService.listSessions,
    enabled: Boolean(user),
  });

  const revokeMut = useMutation({
    mutationFn: (sessionId) => authService.revokeSession(sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast.success('Device signed out');
      setConfirmTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not sign out that device.')),
  });

  const logoutOthersMut = useMutation({
    mutationFn: () => authService.logoutOtherSessions(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      const count = res?.revokedCount || 0;
      toast.success(
        count > 0 ? `Signed out of ${count} other ${count === 1 ? 'device' : 'devices'}.` : 'No other active devices.'
      );
      setConfirmTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not sign out other devices.')),
  });

  const sessions = sessionsQuery.data?.sessions || [];
  const currentSession = sessions.find((s) => s.isCurrent) || sessions[0] || null;
  const otherSessions = sessions.filter((s) => (currentSession ? s._id !== currentSession._id : true));

  const formatLastUsed = (value) => {
    if (!value) return 'Recently active';
    try {
      return `Last active ${new Date(value).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    } catch {
      return formatDateIN(value);
    }
  };

  const isDesktopLabel = (label = '') => /Windows|macOS|Linux|Desktop/i.test(String(label));

  const handleConfirm = () => {
    if (confirmTarget === 'all') {
      logoutOthersMut.mutate();
    } else if (confirmTarget?._id) {
      revokeMut.mutate(confirmTarget._id);
    }
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24 lg:pb-8">
      {/* Header */}
      <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] lg:rounded-3xl mb-4">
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
            Active Sessions
          </h1>
        </div>
      </header>

      <div className="px-5 sm:px-0 max-w-2xl space-y-4">
        {/* Soft Mint Security Notice */}
        <section className="bg-[#E6F7F2] rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
          <p className="text-sm text-[#16362C]">
            These are the devices signed in to your account. If you don&apos;t recognise one, sign
            it out and change your login details.
          </p>
        </section>

        {sessionsQuery.isLoading ? (
          <PageSkeleton rows={2} />
        ) : (
          <>
            {/* This Device */}
            <section className="space-y-2">
              <h2 className="font-headline font-semibold text-lg text-[#06281F]">This device</h2>
              <div className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                    {isDesktopLabel(currentSession?.deviceLabel) ? (
                      <Monitor className="w-5 h-5" />
                    ) : (
                      <Smartphone className="w-5 h-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="font-headline font-semibold text-base text-[#06281F] truncate">
                      {currentSession?.deviceLabel || 'Current Browser / Device'}
                    </p>
                    <p className="text-xs text-[#52655F]">
                      {currentSession?.ipAddress ? `IP ${currentSession.ipAddress}` : 'Current Hostelzzz session'}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium shrink-0">
                  Active now
                </span>
              </div>
            </section>

            {/* Other Devices */}
            <section className="space-y-2">
              <h2 className="font-headline font-semibold text-lg text-[#06281F]">Other devices</h2>
              {otherSessions.length === 0 ? (
                <div className="bg-white border border-[#DEE5E1] rounded-3xl p-5 text-center">
                  <p className="text-sm text-[#52655F]">No other active sessions</p>
                </div>
              ) : (
                <div className="bg-white border border-[#DEE5E1] rounded-3xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {otherSessions.map((sess) => (
                    <div key={sess._id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-11 h-11 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 mt-0.5">
                          {isDesktopLabel(sess.deviceLabel) ? (
                            <Monitor className="w-5 h-5" />
                          ) : (
                            <Smartphone className="w-5 h-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="font-headline font-semibold text-base text-[#06281F] truncate">
                            {sess.deviceLabel || 'Signed-in device'}
                          </p>
                          {sess.ipAddress && <p className="text-xs text-[#52655F]">IP {sess.ipAddress}</p>}
                          <p className="text-xs text-[#52655F] tabular-nums mt-0.5">
                            {formatLastUsed(sess.lastUsedAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(sess)}
                        className="min-h-10 px-3 rounded-2xl border border-[#DEE5E1] bg-white text-[#B42318] text-xs font-medium shrink-0 hover:bg-[#F4F8F6] cursor-pointer"
                      >
                        Sign out
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {otherSessions.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmTarget('all')}
                className="w-full min-h-12 rounded-2xl bg-white border-[1.5px] border-[#B42318] text-[#B42318] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F4F8F6] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out of all other devices</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-5"
          onClick={() => setConfirmTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl border border-[#DEE5E1] p-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-lg font-semibold text-[#06281F]">
              {confirmTarget === 'all'
                ? `Sign out of ${otherSessions.length} other ${
                    otherSessions.length === 1 ? 'device' : 'devices'
                  }?`
                : `Sign out ${confirmTarget.deviceLabel || 'this device'}?`}
            </h2>
            <p className="text-sm text-[#52655F]">
              {confirmTarget === 'all'
                ? "You'll stay signed in on this device."
                : 'This device will be signed out of your Hostelzzz account immediately.'}
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-sm font-medium text-[#06281F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revokeMut.isPending || logoutOthersMut.isPending}
                onClick={handleConfirm}
                className="flex-1 min-h-12 rounded-2xl border border-[#B42318] bg-white text-sm font-medium text-[#B42318] hover:bg-[#F4F8F6] cursor-pointer disabled:opacity-50"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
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

        {/* Detailed Side-by-Side Comparison Matrix */}
        {compareOpen && compareItems.length >= 2 && (() => {
          const minRent = Math.min(...compareItems.map((c) => c.startingRentPaise || Infinity));
          const comparisonRows = [
            {
              label: 'Monthly rent',
              render: (p) => (
                <div className="space-y-0.5">
                  <div className="font-heading text-sm font-semibold text-[#06281F] tabular-nums">
                    ₹{Math.round((p.startingRentPaise || 0) / 100).toLocaleString('en-IN')}/mo
                  </div>
                  {p.startingRentPaise === minRent && (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold">
                      Lowest rent
                    </span>
                  )}
                </div>
              ),
            },
            {
              label: 'Security deposit',
              render: (p) => (
                <span className="font-medium text-[#06281F] tabular-nums">
                  ₹{Math.round((p.securityDepositPaise || p.startingRentPaise || 0) / 100).toLocaleString('en-IN')}
                </span>
              ),
            },
            {
              label: 'Stay type',
              render: (p) => (
                <span className="text-[#06281F] font-medium">
                  {catLabel(p.propertyType)} · {genderLabel(p.genderEligibility)}
                </span>
              ),
            },
            {
              label: 'Room sharing',
              render: (p) => (
                <span className="text-[#52655F]">
                  {p.sharingTypes?.length ? p.sharingTypes.join(', ') : '1, 2 & 3 sharing'}
                </span>
              ),
            },
            {
              label: 'Meals & food',
              render: (p) => (
                <span className={`inline-flex items-center gap-1 font-medium ${p.hasFood ? 'text-[#006A62]' : 'text-[#52655F]'}`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 ${p.hasFood ? 'text-[#006A62]' : 'text-[#81958E]'}`} />
                  {p.hasFood ? 'Included (3 meals/day)' : 'Optional / Self'}
                </span>
              ),
            },
            {
              label: 'Wi-Fi & power',
              render: (p) => (
                <span className="text-[#06281F]">
                  {p.hasWifi !== false ? 'High-speed Wi-Fi + Backup' : 'Standard'}
                </span>
              ),
            },
            {
              label: 'AC & rooms',
              render: (p) => (
                <span className="text-[#52655F]">
                  {p.hasAc ? 'AC & Non-AC rooms' : 'Ventilated Non-AC'}
                </span>
              ),
            },
            {
              label: 'Laundry & cleaning',
              render: () => <span className="text-[#52655F]">Housekeeping + Laundry</span>,
            },
            {
              label: 'Safety & CCTV',
              render: (p) => (
                <span className="text-[#006A62] font-medium">
                  {p.isVerified ? 'Verified · 24/7 CCTV' : '24/7 CCTV & Warden'}
                </span>
              ),
            },
          ];

          return (
            <div className="bg-white rounded-2xl border border-[#DEE5E1] overflow-hidden">
              <div className="bg-[#06281F] text-white px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#02D8B4] block">
                    SIDE-BY-SIDE COMPARISON
                  </span>
                  <h2 className="font-heading font-semibold text-base text-white">
                    Comparing {compareItems.length} shortlisted stays
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  className="px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#02D8B4] hover:bg-[#003732] transition cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#DEE5E1] bg-[#F3FFF9]">
                      <th className="sticky left-0 z-10 bg-[#F3FFF9] px-3.5 py-3 w-32 sm:w-44 align-bottom font-semibold text-[#52655F] border-r border-[#DEE5E1]">
                        Property details
                      </th>
                      {compareItems.map((p) => {
                        const rawThumb = p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url || '';
                        const hasThumb = isRealPropertyPhoto(rawThumb);
                        return (
                          <th key={p._id} className="p-3.5 min-w-[185px] sm:min-w-[220px] align-top border-r border-[#DEE5E1] last:border-r-0">
                            <div className="space-y-2 font-normal">
                              <div className="relative h-24 rounded-xl overflow-hidden bg-[#E6F7F2] border border-[#D2E7DF]">
                                {hasThumb ? (
                                  <img src={resolveMediaUrl(rawThumb, '')} alt={p.name} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[11px] text-[#52655F]">
                                    No photo yet
                                  </div>
                                )}
                                {p.isVerified && (
                                  <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#06281F]/90 text-white text-[10px] font-medium">
                                    <CheckCircle2 className="w-3 h-3 text-[#02D8B4]" />
                                    Verified
                                  </span>
                                )}
                              </div>
                              <div>
                                <div className="font-heading font-semibold text-sm text-[#06281F] truncate">{p.name}</div>
                                <div className="text-[11px] text-[#52655F] truncate flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3 h-3 text-[#006A62] shrink-0" />
                                  {p.locality}, {p.city}
                                </div>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DEE5E1]">
                    {comparisonRows.map((row) => (
                      <tr key={row.label} className="hover:bg-[#F3FFF9]/60 transition-colors">
                        <td className="sticky left-0 z-10 bg-[#F3FFF9] px-3.5 py-3 font-semibold text-[#52655F] border-r border-[#DEE5E1]">
                          {row.label}
                        </td>
                        {compareItems.map((p) => (
                          <td key={p._id} className="px-3.5 py-3 border-r border-[#DEE5E1] last:border-r-0 align-middle">
                            {row.render(p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="bg-[#F4F8F6]">
                      <td className="sticky left-0 z-10 bg-[#F3FFF9] px-3.5 py-3 font-semibold text-[#52655F] border-r border-[#DEE5E1]">
                        Next step
                      </td>
                      {compareItems.map((p) => (
                        <td key={p._id} className="p-3.5 border-r border-[#DEE5E1] last:border-r-0">
                          <div className="flex flex-col gap-1.5">
                            <Link
                              to={`/properties/${p.slug || p._id}`}
                              className="w-full py-2 px-3 rounded-xl bg-[#06281F] text-white text-xs font-medium inline-flex items-center justify-center gap-1 hover:bg-[#0D1F1A] transition"
                            >
                              View stay <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                              to={`/booking/${p._id}/select-bed`}
                              className="w-full py-1.5 px-3 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] text-[11px] font-medium inline-flex items-center justify-center hover:bg-[#E6F7F2] transition"
                            >
                              Select bed
                            </Link>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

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
                const rawImg = p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url || '';
                const hasImg = isRealPropertyPhoto(rawImg);
                return (
                  <article
                    key={p._id}
                    className="bg-white border border-[#DEE5E1] rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="relative h-52 bg-[#F3FFF9] overflow-hidden">
                      {hasImg ? (
                        <img src={resolveMediaUrl(rawImg, '')} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#52655F]">
                          No photo yet
                        </div>
                      )}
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
                        className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-white border border-[#DEE5E1] flex items-center justify-center text-[#EF4444] hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Heart className="w-5 h-5 fill-[#EF4444] text-[#EF4444]" />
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('ALL');
  const [localReadIds, setLocalReadIds] = useState(() => new Set());
  const [allMarkedRead, setAllMarkedRead] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const q = useQuery({ queryKey: ['notifications'], queryFn: authService.listNotifications });
  const readMut = useMutation({
    mutationFn: (id) => authService.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const apiList = q.data?.notifications || [];
  const rawList = apiList;

  const normalizedList = rawList.map((n) => {
    const isRead = allMarkedRead || Boolean(n.isRead) || localReadIds.has(n._id);
    const category =
      n.category ||
      (n.type === 'COMMUNITY'
        ? 'CONNECT'
        : n.type === 'STAY' || n.type === 'FOOD' || n.type === 'COMPLAINT'
          ? 'MY_STAY'
          : 'BOOKINGS');
    const isToday =
      n.group === 'TODAY' ||
      (n.createdAt && nowMs - new Date(n.createdAt).getTime() < 24 * 60 * 60 * 1000);

    return {
      ...n,
      isRead,
      category,
      group: isToday ? 'TODAY' : 'EARLIER',
      timeLabel: n.timeLabel || formatDateIN(n.createdAt),
    };
  });

  const unreadCount = normalizedList.filter((n) => !n.isRead).length;

  const filtered = normalizedList.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'BOOKINGS') return n.category === 'BOOKINGS';
    if (filter === 'MY_STAY') return n.category === 'MY_STAY';
    if (filter === 'CONNECT') return n.category === 'CONNECT';
    return true;
  });

  const todayItems = filtered.filter((n) => n.group === 'TODAY');
  const earlierItems = filtered.filter((n) => n.group === 'EARLIER');

  const handleMarkRead = (item) => {
    if (item.isRead) return;
    setLocalReadIds((prev) => new Set(prev).add(item._id));
    if (!String(item._id).startsWith('demo-')) {
      readMut.mutate(item._id);
    }
  };

  const handleMarkAllRead = () => {
    setAllMarkedRead(true);
    if (apiList.length > 0) {
      readMut.mutate('all');
    }
    toast.success('All notifications marked as read');
  };

  const getCategoryIcon = (category) => {
    if (category === 'MY_STAY') return Home;
    if (category === 'CONNECT') return MessageSquare;
    return CalendarCheck2;
  };

  const renderCard = (n) => {
    const Icon = getCategoryIcon(n.category);
    return (
      <div
        key={n._id}
        onClick={() => handleMarkRead(n)}
        className={`rounded-2xl border p-4 cursor-pointer transition ${
          n.isRead
            ? 'bg-white border-[#DEE5E1]'
            : 'bg-[#E6F7F2] border-[#006A62]/30'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              n.isRead ? 'bg-[#F4F8F6] text-[#006A62]' : 'bg-white text-[#006A62]'
            }`}
          >
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {!n.isRead && (
                  <span className="w-2 h-2 rounded-full bg-[#02D8B4] shrink-0" aria-label="Unread" />
                )}
                <h3 className="font-headline font-semibold text-sm text-[#06281F] truncate">
                  {n.title}
                </h3>
              </div>
              <span className="text-[11px] text-[#52655F] shrink-0">{n.timeLabel}</span>
            </div>
            <p className="text-xs text-[#52655F] leading-relaxed">{n.message}</p>
            {n.actionTo && (
              <div className="pt-1">
                <Link
                  to={n.actionTo}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#006A62] hover:underline"
                >
                  {n.actionLabel || 'View details'} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#F4F8F6] min-h-screen pb-24">
      <div className="max-w-3xl mx-auto md:px-6 md:pt-6 space-y-4">
        {/* Stitch NTF-01 Deep Forest Header */}
        <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-3xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  Notifications
                </h1>
                <p className="text-xs text-[#ABCEC0]">
                  {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
                </p>
              </div>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="px-3.5 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#02D8B4] hover:bg-[#003732] transition cursor-pointer shrink-0"
              >
                Mark all read
              </button>
            )}
          </div>
        </header>

        <div className="px-4 md:px-0 space-y-4">
          <PushNotificationCard compact />

          {/* Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'UNREAD', label: `Unread (${unreadCount})` },
              { key: 'BOOKINGS', label: 'Bookings' },
              { key: 'MY_STAY', label: 'My Stay' },
              { key: 'CONNECT', label: 'Connect' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition cursor-pointer ${
                  filter === tab.key
                    ? 'bg-[#06281F] text-white border-[#06281F]'
                    : 'bg-white text-[#06281F] border-[#D2E7DF] hover:bg-[#F3FFF9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {q.isLoading ? (
            <PageSkeleton rows={3} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              description={
                filter === 'ALL'
                  ? 'You are all caught up on your stays and updates.'
                  : 'Try switching filters to see other notifications.'
              }
            />
          ) : (
            <div className="space-y-5">
              {todayItems.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F] px-1">
                    Today
                  </h2>
                  <div className="space-y-2.5">{todayItems.map(renderCard)}</div>
                </section>
              )}

              {earlierItems.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52655F] px-1">
                    Earlier
                  </h2>
                  <div className="space-y-2.5">{earlierItems.map(renderCard)}</div>
                </section>
              )}
            </div>
          )}

          {/* Footer Notification Settings Link */}
          <Link
            to="/profile/settings"
            className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-[#F3FFF9] transition"
          >
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-medium text-[#06281F]">Notification settings</div>
                <div className="text-xs text-[#52655F]">Manage My Stay, Connect, and offer alerts</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#81958E]" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function SupportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const SUPPORT_CATEGORIES = [
    { key: 'BOOKING', label: 'Booking / Bed hold' },
    { key: 'ACCOUNT', label: 'Account & Login' },
    { key: 'APP_ISSUE', label: 'App Issue' },
    { key: 'OTHER', label: 'Other help' },
  ];

  const [category, setCategory] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [relatedBooking, setRelatedBooking] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [errors, setErrors] = useState({});
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [convTicket, setConvTicket] = useState(null);

  const user = useAuthStore((s) => s.user);
  const q = useQuery({
    queryKey: ['support-tickets'],
    queryFn: authService.listSupportTickets,
    enabled: Boolean(user),
  });

  const createMut = useMutation({
    mutationFn: (payload) => authService.createSupportTicket(payload),
    onSuccess: (res) => {
      const id = res?.ticket?.ticketNumber || 'new ticket';
      toast.success(`Ticket ${id} created. We'll update you here and by notification.`);
      setCategory('');
      setCategoryLabel('');
      setRelatedBooking('');
      setSubject('');
      setDescription('');
      setAttachments([]);
      setErrors({});
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    onError: () => toast.error('Could not submit ticket. Please try again.'),
  });

  const tickets = q.data?.tickets || [];
  const filteredTickets = tickets.filter((t) => {
    const s = String(t.status || '').toUpperCase();
    if (filterStatus === 'OPEN') return s !== 'RESOLVED' && s !== 'CLOSED';
    if (filterStatus === 'RESOLVED') return s === 'RESOLVED' || s === 'CLOSED';
    return true;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!category) nextErrors.category = 'Please choose a category';
    if (subject.trim().length < 5) nextErrors.subject = 'Subject must be at least 5 characters';
    if (description.trim().length < 20)
      nextErrors.description = 'Description must be at least 20 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    createMut.mutate({
      subject: subject.trim(),
      description: description.trim(),
      category,
      relatedBooking: relatedBooking || undefined,
    });
  };

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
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
                  Help &amp; Support
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">We usually reply within 24 hours</p>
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
          {/* LEFT COLUMN */}
          <div className="lg:col-span-5 space-y-4">
            {/* A) Routing Info Card */}
            <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <p className="text-sm text-[#06281F]">
                  Facing a problem inside your hostel (Wi-Fi, water, cleaning)?
                </p>
                <Link
                  to="/my-stay/complaints"
                  className="inline-flex items-center gap-1 font-semibold text-sm text-[#006A62] hover:underline w-fit"
                >
                  <span>Raise a complaint in My Stay</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </section>

            {/* B) Contact Options Row */}
            <section aria-label="Direct support contact options" className="grid grid-cols-3 gap-2.5">
              <a
                href="tel:+914048009900"
                className="min-h-14 px-2 py-2.5 rounded-2xl bg-white border border-[#DEE5E1] flex flex-col items-center justify-center gap-1 text-center hover:bg-[#E6F7F2] transition"
              >
                <Phone className="w-5 h-5 text-[#006A62]" />
                <span className="font-medium text-xs text-[#06281F]">Call support</span>
              </a>
              <a
                href="mailto:support@hostelzzz.in"
                className="min-h-14 px-2 py-2.5 rounded-2xl bg-white border border-[#DEE5E1] flex flex-col items-center justify-center gap-1 text-center hover:bg-[#E6F7F2] transition"
              >
                <Mail className="w-5 h-5 text-[#006A62]" />
                <span className="font-medium text-xs text-[#06281F]">Email us</span>
              </a>
              <a
                href="https://wa.me/914048009900"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-14 px-2 py-2.5 rounded-2xl bg-white border border-[#DEE5E1] flex flex-col items-center justify-center gap-1 text-center hover:bg-[#E6F7F2] transition"
              >
                <MessageSquare className="w-5 h-5 text-[#006A62]" />
                <span className="font-medium text-xs text-[#06281F]">WhatsApp</span>
              </a>
            </section>

            {/* C) Submit a Support Ticket */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62] shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                  Submit a Support Ticket
                </h2>
              </div>

              {!user ? (
                <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-5 text-center space-y-3">
                  <p className="text-sm text-[#06281F] font-medium">
                    Sign in to submit and track support tickets.
                  </p>
                  <p className="text-xs text-[#52655F]">
                    You can still call, email, or message us on WhatsApp directly above without signing in.
                  </p>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center min-h-11 px-5 rounded-2xl bg-[#006A62] text-white text-sm font-semibold hover:bg-[#06281F] transition"
                  >
                    Sign in to continue
                  </Link>
                </div>
              ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                {/* Category */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[#06281F]">
                    Category <span className="text-[#B42318]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setCategorySheetOpen(true)}
                    className={`w-full min-h-12 px-3.5 rounded-2xl border bg-white flex items-center justify-between gap-2 text-left cursor-pointer ${
                      errors.category ? 'border-[#B42318]' : 'border-[#DEE5E1]'
                    }`}
                  >
                    <span
                      className={`text-sm truncate ${
                        categoryLabel ? 'text-[#06281F] font-medium' : 'text-[#52655F]'
                      }`}
                    >
                      {categoryLabel || 'Select a category'}
                    </span>
                    <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0" />
                  </button>
                  {errors.category && <p className="text-xs text-[#B42318]">{errors.category}</p>}
                </div>

                {/* Conditional Related Booking */}
                {(category === 'BOOKING' || category === 'PAYMENT') && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="related-booking" className="text-xs font-medium text-[#06281F]">
                      Related hold / booking <span className="font-normal text-[#52655F]">(optional)</span>
                    </label>
                    <input
                      id="related-booking"
                      type="text"
                      value={relatedBooking}
                      onChange={(e) => setRelatedBooking(e.target.value)}
                      placeholder="Enter hold or booking reference (if any)"
                      className="w-full min-h-12 px-3.5 rounded-2xl border border-[#DEE5E1] bg-white text-sm text-[#06281F] focus:border-[#006A62] focus:outline-none"
                    />
                  </div>
                )}

                {/* Subject */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sup-subject" className="text-xs font-medium text-[#06281F]">
                      Subject <span className="text-[#B42318]">*</span>
                    </label>
                    <span className="text-xs text-[#52655F] tabular-nums">{subject.length}/80</span>
                  </div>
                  <input
                    id="sup-subject"
                    type="text"
                    maxLength={80}
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (e.target.value.trim().length >= 5) {
                        setErrors((prev) => ({ ...prev, subject: undefined }));
                      }
                    }}
                    placeholder="e.g. Need GST invoice for my rent"
                    className={`w-full min-h-12 px-3.5 rounded-2xl border bg-white text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:outline-none ${
                      errors.subject ? 'border-[#B42318]' : 'border-[#DEE5E1]'
                    }`}
                  />
                  {errors.subject && <p className="text-xs text-[#B42318]">{errors.subject}</p>}
                </div>

                {/* Description */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sup-desc" className="text-xs font-medium text-[#06281F]">
                      Description <span className="text-[#B42318]">*</span>
                    </label>
                    <span className="text-xs text-[#52655F] tabular-nums">
                      {description.length}/1000
                    </span>
                  </div>
                  <textarea
                    id="sup-desc"
                    rows={4}
                    maxLength={1000}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (e.target.value.trim().length >= 20) {
                        setErrors((prev) => ({ ...prev, description: undefined }));
                      }
                    }}
                    placeholder="Explain the issue with dates, amounts or booking details."
                    className={`w-full min-h-32 p-3.5 rounded-2xl border bg-white text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:outline-none resize-y ${
                      errors.description ? 'border-[#B42318]' : 'border-[#DEE5E1]'
                    }`}
                  />
                  <p className="text-xs text-[#52655F]">Never share OTPs, passwords or card details.</p>
                  {errors.description && (
                    <p className="text-xs text-[#B42318]">{errors.description}</p>
                  )}
                </div>

                {/* Attachment */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#06281F]">
                    Attachment{' '}
                    <span className="font-normal text-[#52655F]">(optional, max 3 images)</span>
                  </span>
                  <label className="min-h-14 px-4 py-3 rounded-2xl border border-dashed border-[#DEE5E1] bg-[#F4F8F6] flex items-center justify-center gap-2 cursor-pointer hover:bg-[#E6F7F2] transition">
                    <Camera className="w-4 h-4 text-[#006A62]" />
                    <span className="font-medium text-sm text-[#06281F]">Add screenshot</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        const list = Array.from(e.target.files || [])
                          .slice(0, 3)
                          .map((f) => f.name);
                        setAttachments(list);
                      }}
                    />
                  </label>
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {attachments.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center px-3 py-1 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={createMut.isPending}
                  className="w-full min-h-12 px-5 py-3 rounded-2xl bg-[#006A62] text-white font-semibold text-sm flex items-center justify-center hover:bg-[#06281F] disabled:opacity-60 transition cursor-pointer"
                >
                  {createMut.isPending ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </form>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Your Tickets + Legal Footer */}
          <div className="lg:col-span-7 space-y-4">
            <section className="flex flex-col gap-3">
              <h2 className="font-headline text-xl font-semibold text-[#06281F]">Your Tickets</h2>

              <div
                role="tablist"
                aria-label="Filter support tickets by status"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar"
              >
                {[
                  { key: 'ALL', label: 'All' },
                  { key: 'OPEN', label: 'Open' },
                  { key: 'RESOLVED', label: 'Resolved' },
                ].map((chip) => {
                  const active = filterStatus === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilterStatus(chip.key)}
                      className={`min-h-11 px-4 rounded-2xl text-sm font-medium shrink-0 transition cursor-pointer ${
                        active
                          ? 'bg-[#006A62] text-white'
                          : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {!user ? (
                <div className="bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col items-center text-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62]">
                    <Ticket className="w-6 h-6" />
                  </div>
                  <h3 className="font-headline font-semibold text-base text-[#06281F]">
                    Sign in to view your tickets
                  </h3>
                  <p className="text-xs text-[#52655F]">
                    Once signed in, your tickets and replies from our team will appear here.
                  </p>
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col items-center text-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62]">
                    <Ticket className="w-6 h-6" />
                  </div>
                  <h3 className="font-headline font-semibold text-base text-[#06281F]">
                    No support tickets yet
                  </h3>
                  <p className="text-xs text-[#52655F]">
                    Your tickets and replies from our team will appear here.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredTickets.map((t) => {
                    const isResolved =
                      String(t.status || '').toUpperCase() === 'RESOLVED' ||
                      String(t.status || '').toUpperCase() === 'CLOSED';
                    return (
                      <article
                        key={t._id}
                        className="bg-white border border-[#DEE5E1] rounded-3xl p-4 shadow-sm flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-[#006A62] tabular-nums">
                            {t.ticketNumber} · {t.category}
                          </span>
                          {isResolved ? (
                            <span className="h-7 px-2.5 rounded-full bg-[#F4F8F6] text-[#52655F] border border-[#DEE5E1] inline-flex items-center gap-1 shrink-0 text-[11px] font-medium">
                              <Check className="w-3.5 h-3.5 text-[#006A62]" />
                              <span>Resolved</span>
                            </span>
                          ) : (
                            <span
                              style={{ backgroundColor: '#FFF4DB', color: '#79510E' }}
                              className="h-7 px-2.5 rounded-full inline-flex items-center shrink-0 text-[11px] font-medium"
                            >
                              Open
                            </span>
                          )}
                        </div>

                        <h3 className="font-headline font-semibold text-base text-[#06281F] line-clamp-2">
                          {t.subject}
                        </h3>

                        {t.description && (
                          <p className="text-sm text-[#52655F] line-clamp-2">{t.description}</p>
                        )}

                        {t.reply && (
                          <div className="bg-[#E6F7F2] rounded-2xl p-3 border border-[#D2E7DF]">
                            <p className="text-xs text-[#06281F]">
                              <span className="font-semibold">Hostelzzz Support:</span> {t.reply}
                            </p>
                          </div>
                        )}

                        <div className="border-t border-[#DEE5E1] pt-2.5">
                          <button
                            type="button"
                            onClick={() => setConvTicket(t)}
                            className="inline-flex items-center gap-1 font-semibold text-sm text-[#006A62] hover:underline cursor-pointer"
                          >
                            <span>View conversation</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* E) Footer Legal Links */}
            <section
              aria-label="Legal and company information"
              className="bg-white border border-[#DEE5E1] rounded-3xl divide-y divide-[#DEE5E1] overflow-hidden shadow-sm"
            >
              {[
                { label: 'Terms & Conditions', to: '/terms' },
                { label: 'Privacy Policy', to: '/privacy' },
                { label: 'About Hostelzzz', to: '/about' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="w-full min-h-14 px-4 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8F6] transition"
                >
                  <span className="font-medium text-sm text-[#06281F]">{item.label}</span>
                  <ChevronRight className="w-5 h-5 text-[#52655F]" />
                </Link>
              ))}
            </section>
          </div>
        </div>
      </div>

      {/* Category Picker Bottom Sheet */}
      {categorySheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setCategorySheetOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                Select a category
              </h2>
              <button
                type="button"
                aria-label="Close category picker"
                onClick={() => setCategorySheetOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-col divide-y divide-[#DEE5E1]">
              {SUPPORT_CATEGORIES.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setCategory(opt.key);
                    setCategoryLabel(opt.label);
                    setErrors((prev) => ({ ...prev, category: undefined }));
                    setCategorySheetOpen(false);
                  }}
                  className="min-h-12 px-2 flex items-center justify-between text-left text-sm text-[#06281F] hover:bg-[#E6F7F2] rounded-xl cursor-pointer"
                >
                  <span>{opt.label}</span>
                  {category === opt.key && <Check className="w-4 h-4 text-[#006A62]" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Ticket Conversation Bottom Sheet */}
      {convTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setConvTicket(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-xs text-[#006A62] tabular-nums">
                  {convTicket.ticketNumber}
                </span>
                <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                  {convTicket.subject}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close conversation"
                onClick={() => setConvTicket(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#F4F8F6] border border-[#DEE5E1] rounded-2xl p-3.5 text-sm text-[#06281F]">
              {convTicket.reply
                ? `Hostelzzz Support: ${convTicket.reply}`
                : 'Your ticket is in our queue. Our support team usually replies within 24 hours.'}
            </div>
            <button
              type="button"
              onClick={() => setConvTicket(null)}
              className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
