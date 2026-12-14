import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Building2,
  CreditCard,
  Landmark,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminService } from '../../services/admin.service';
import { ErrorState, PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR } from '../../utils/format';

export default function AdminDashboardPage() {
  const q = useQuery({ queryKey: ['admin', 'overview'], queryFn: adminService.getOverview });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  if (q.isError) return <ErrorState message="Could not load Super Admin overview." onRetry={() => q.refetch()} />;

  const m = q.data?.metrics || {};
  const series = q.data?.charts?.revenueSeries || [];

  const cards = [
    { label: 'Total Users', value: m.totalUsers ?? 0, sub: `${m.activeCustomers ?? 0} Customers • ${m.activeResidents ?? 0} Active Residents`, icon: Users },
    { label: 'Owner Orgs & Subscriptions', value: m.totalOwners ?? 0, sub: `${m.activeSubscriptions ?? 0} Active Subscriptions`, icon: CreditCard },
    { label: 'Verified Properties', value: m.verifiedProperties ?? 0, sub: `${m.pendingVerifications ?? 0} Pending Verification`, icon: Building2 },
    { label: 'Marketplace Bookings', value: m.totalMarketplaceBookings ?? 0, sub: `Conversion: ${m.bookingConversionRate ?? 0}% • Occ: ${m.platformOccupancyPercent ?? 0}%`, icon: TrendingUp },
    { label: 'Subscription Revenue', value: formatINR(m.subscriptionRevenuePaise), sub: `Platform Total: ${formatINR(m.monthlyPlatformRevenuePaise)}`, icon: ShieldCheck },
    { label: 'Commission Revenue', value: formatINR(m.commissionRevenuePaise), sub: `Outstanding: ${formatINR(m.outstandingCommissionsPaise)} • Refunds: ${formatINR(m.refundsTotalPaise)}`, icon: Landmark },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Platform Executive Overview</h1>
          <p className="text-xs text-[#64748B]">Real-time governance across marketplaces, owners, subscriptions & settlements</p>
        </div>
        <Link
          to="/admin/verifications"
          className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <BadgeCheck className="w-4 h-4" /> Review Verifications ({m.pendingVerifications ?? 0})
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="hz-card p-4 flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold text-[#64748B]">{c.label}</div>
                <div className="font-heading text-2xl font-extrabold text-[#101820] mt-1">{c.value}</div>
                <div className="text-[11px] text-[#64748B] mt-1">{c.sub}</div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#EAF9F6] text-[#007F80] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="hz-card p-5 space-y-3">
        <h2 className="font-heading font-bold text-base text-[#101820]">Platform Revenue Streams (INR)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="subscriptionRupees" name="SaaS Subscriptions (₹)" fill="#063B49" radius={[6, 6, 0, 0]} />
              <Bar dataKey="commissionRupees" name="First-Month Commissions (₹)" fill="#19B84B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
