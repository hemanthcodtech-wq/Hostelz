import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BedDouble,
  Building2,
  CalendarCheck2,
  FileText,
  Headphones,
  Heart,
  Home,
  Info,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { appEnv } from '../../config/env';
import { useAppStore } from '../../store/useAppStore';
import { authService } from '../../services/auth.service';
import PortalDrawer from './PortalDrawer';

export default function CustomerDrawer({ unreadNotifications = 0 }) {
  const navigate = useNavigate();
  const drawerOpen = useAppStore((s) => s.drawerOpen);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const { user, clearAuth } = useAuthStore();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local auth even if server session already expired
    }
    clearAuth();
    useAppStore.getState().resetOnboarding();
    setDrawerOpen(false);
    navigate('/login');
  };

  const hasOwnerRole = appEnv.standaloneDemo || user?.roles?.some((r) =>
    ['OWNER', 'PROPERTY_MANAGER', 'WARDEN', 'ACCOUNTANT', 'KITCHEN_STAFF', 'HOUSEKEEPING_STAFF', 'MAINTENANCE_STAFF'].includes(r)
  );
  const hasAdminRole = appEnv.standaloneDemo || user?.roles?.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'));

  const portalSwitches = [
    ...(hasOwnerRole
      ? [{ label: 'Switch to Owner Portal', to: '/owner/dashboard', icon: Building2, iconColor: 'text-[#007F80]' }]
      : []),
    ...(hasAdminRole
      ? [{ label: 'Switch to Super Admin Portal', to: '/admin/dashboard', icon: ShieldCheck, iconColor: 'text-[#19B84B]' }]
      : []),
  ];

  const sections = [
    {
      items: [
        { label: 'Explore', to: '/', exact: true, icon: Home, color: 'text-[#006A62]' },
        { label: 'My Bookings', to: '/bookings', icon: CalendarCheck2, color: 'text-[#008B80]' },
        { label: 'My Stay', to: '/my-stay', icon: BedDouble, color: 'text-[#006A62]' },
        { label: 'Saved Stays', to: '/saved-stays', icon: Heart, color: 'text-[#BA1A1A]' },
        {
          label: 'Notifications',
          to: '/notifications',
          icon: Bell,
          color: 'text-amber-500',
          badgeCount: unreadNotifications,
        },
      ],
    },
    {
      items: [
        { label: 'Offers & Deals', to: '/offers', icon: Tag, color: 'text-amber-500', pill: 'New' },
        { label: 'Refer & Earn', to: '/refer-earn', icon: Users, color: 'text-[#007F80]' },
        { label: 'Partner With Us', to: '/partner-with-us', icon: Building2, color: 'text-[#06281F]' },
        { label: 'Help & Support', to: '/support', icon: Headphones, color: 'text-[#006A62]' },
        { label: 'About Us', to: '/about', icon: Info, color: 'text-[#008B80]' },
        { label: 'Terms & Conditions', to: '/terms', icon: FileText, color: 'text-[#006A62]' },
        { label: 'Privacy Policy', to: '/privacy', icon: ShieldCheck, color: 'text-[#006A62]' },
      ],
    },
  ];

  return (
    <PortalDrawer
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      user={user}
      onLogout={handleLogout}
      profilePath="/profile"
      loginPath="/login"
      portalSwitches={portalSwitches}
      sections={sections}
    />
  );
}
