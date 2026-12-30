import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Landmark,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

const ADMIN_REPORT_TABS = [
  { key: 'customers', label: 'Customers Report', icon: Users },
  { key: 'owners', label: 'Owners Report', icon: Building2 },
  { key: 'residents', label: 'Residents Report', icon: UserCheck },
  { key: 'properties', label: 'Properties & Occupancy', icon: BedDouble },
  { key: 'bookings', label: 'Holds & Bookings', icon: BedDouble },
  { key: 'subscriptions', label: 'Subscriptions Report', icon: CreditCard },
];

const REPORT_CITIES = ['Visakhapatnam', 'Hyderabad', 'Bengaluru', 'Pune', 'Chennai'];

function maskEmail(email) {
  if (!email || !email.includes('@')) return '—';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(Math.max(local.length - 2, 3), 6))}@${domain}`;
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '—';
  const last4 = digits.slice(-4);
  return `••••••${last4}`;
}

export default function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState('customers');
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [revealedIds, setRevealedIds] = useState({});
  const [revealingId, setRevealingId] = useState(null);

  const query = useQuery({
    queryKey: ['admin', 'resource', activeTab],
    queryFn: () => adminService.listResource(activeTab),
  });

  const handleToggleReveal = async (rowId, recordLabel) => {
    if (revealedIds[rowId]) {
      setRevealedIds((prev) => ({ ...prev, [rowId]: false }));
      return;
    }
    setRevealingId(rowId);
    try {
      await adminService.logAuditAction({
        action: 'ADMIN_REVEAL_REPORT_PII',
        resourceType: activeTab.toUpperCase(),
        resourceId: rowId,
        description: `Revealed masked contact details for ${recordLabel || rowId} in ${activeTab} report`,
        metadata: { tab: activeTab },
      });
      setRevealedIds((prev) => ({ ...prev, [rowId]: true }));
      toast.success('Contact revealed (logged in audit trail)');
    } catch {
      toast.error('Could not record audit log to reveal contact details');
    } finally {
      setRevealingId(null);
    }
  };

  const allItems = Array.isArray(query.data?.items) ? query.data.items : [];
  const needle = searchText.trim().toLowerCase();

  const normalizedRows = allItems.map((r) => {
    const isRevealed = Boolean(revealedIds[r._id]);
    if (activeTab === 'customers') {
      return {
        id: r._id,
        hasPii: Boolean(r.email || r.phone),
        avatar: (r.fullName || 'US').slice(0, 2).toUpperCase(),
        title: r.fullName || 'Customer',
        subTitle: `Referral: ${r.referralCode || 'HZUSER'}`,
        contactTitle: isRevealed ? (r.email || '—') : maskEmail(r.email),
        contactSub: isRevealed ? (r.phone || '—') : maskPhone(r.phone),
        groupTitle: (r.roles || ['CUSTOMER']).join(', '),
        groupSub: `Preferred City: ${r.preferredCity || 'Visakhapatnam'}`,
        metric: r.isEmailVerified ? 'Email Verified' : 'Unverified',
        metricSub: r.isPhoneVerified ? 'Phone Verified' : 'Phone Pending',
        status: r.status || 'ACTIVE',
        date: formatDateIN(r.createdAt),
        searchRaw: `${r.email || ''} ${r.phone || ''}`,
      };
    }
    if (activeTab === 'owners') {
      const ownerEmail = r.ownerUser?.email || '';
      const ownerPhone = r.ownerUser?.phone || '';
      return {
        id: r._id,
        hasPii: Boolean(ownerEmail || ownerPhone),
        avatar: (r.name || 'CL').slice(0, 2).toUpperCase(),
        title: r.name || 'Owner Org',
        subTitle: r.legalName || r.city || 'Partner Organization',
        contactTitle: r.ownerUser?.fullName || 'Primary Owner',
        contactSub: `${isRevealed ? (ownerEmail || '—') : maskEmail(ownerEmail)} • ${isRevealed ? (ownerPhone || '—') : maskPhone(ownerPhone)}`,
        groupTitle: r.planName || 'Partner Plan',
        groupSub: `${r.city || 'India'} • ${r.propertiesCount ?? 0} Properties`,
        metric: r.subscriptionStatus || r.verificationStatus || 'ACTIVE',
        metricSub: `KYC: ${r.verificationStatus || 'VERIFIED'}`,
        status: r.status || 'ACTIVE',
        date: formatDateIN(r.createdAt),
        searchRaw: `${ownerEmail} ${ownerPhone}`,
      };
    }
    if (activeTab === 'residents') {
      const name = r.resident?.fullName || r.fullName || 'Resident';
      const phone = r.resident?.phone || r.phone || '';
      return {
        id: r._id,
        hasPii: Boolean(phone),
        avatar: name.slice(0, 2).toUpperCase(),
        title: name,
        subTitle: r.stayNumber || r.residentCode || 'RESIDENT',
        contactTitle: r.property?.name || 'Property',
        contactSub: `Bed ${r.bed?.bedNumber || 'Allocated'}`,
        groupTitle: isRevealed ? (phone || '—') : maskPhone(phone),
        groupSub: r.occupation || r.kycStatus || 'VERIFIED',
        metric: r.monthlyRentPaise ? `${formatINR(r.monthlyRentPaise)}/mo` : 'Active Stay',
        metricSub: `KYC: ${r.kycStatus || r.resident?.kycStatus || 'VERIFIED'}`,
        status: r.status || 'ACTIVE',
        date: formatDateIN(r.createdAt || r.checkInDate),
        searchRaw: phone,
      };
    }
    if (activeTab === 'bookings') {
      const guest = r.residentDetails?.fullName || r.customer?.fullName || 'Customer';
      const phone = r.residentDetails?.phone || r.customer?.phone || '';
      return {
        id: r._id,
        hasPii: Boolean(phone),
        avatar: guest.slice(0, 2).toUpperCase(),
        title: r.bookingNumber || r._id,
        subTitle: `${guest} (${isRevealed ? (phone || '—') : maskPhone(phone)})`,
        contactTitle: r.property?.name || 'Property',
        contactSub: `Room ${r.room?.roomNumber || '—'} • Bed ${r.bed?.bedNumber || '—'}`,
        groupTitle: `Move-in ${formatDateIN(r.moveInDate)}`,
        groupSub: r.source || 'MARKETPLACE',
        metric: formatINR(r.pricing?.monthlyRentPaise),
        metricSub: 'Direct to owner',
        status: r.status || 'PENDING',
        date: formatDateIN(r.createdAt),
        searchRaw: phone,
      };
    }
    if (activeTab === 'properties') {
      return {
        id: r._id,
        hasPii: false,
        avatar: (r.name || 'PR').slice(0, 2).toUpperCase(),
        title: r.name,
        subTitle: `${r.locality || ''}, ${r.city || ''} • ${r.propertyType}`,
        city: r.city || '',
        contactTitle: r.organization?.name || 'Owner Org',
        contactSub: `${r.totalBeds ?? 0} Total Beds • ${r.availableBeds ?? 0} Free`,
        groupTitle: `${r.startingRentPaise ? formatINR(r.startingRentPaise) : '—'}/mo`,
        groupSub: r.isPublished ? 'Published Marketplace' : 'Draft Listing',
        metric: `${r.totalBeds ? Math.round(((r.totalBeds - (r.availableBeds || 0)) / r.totalBeds) * 100) : 0}% Occ`,
        metricSub: r.isFeatured ? 'Featured Listing' : 'Standard',
        status: r.verificationStatus || 'PENDING',
        date: formatDateIN(r.createdAt),
        searchRaw: '',
      };
    }
    // subscriptions
    return {
      id: r._id,
      hasPii: false,
      avatar: (r.organization?.name || 'SB').slice(0, 2).toUpperCase(),
      title: r.organization?.name || 'Partner Org',
      subTitle: `Cycle: ${r.billingCycle || 'MONTHLY'}`,
      city: r.organization?.city || '',
      contactTitle: r.plan?.name || 'Partner Plan',
      contactSub: `Ends ${formatDateIN(r.currentPeriodEnd)}`,
      groupTitle: formatINR(r.pricePaise ?? r.amountPaise),
      groupSub: `AutoPay: ${r.autoPayStatus || 'NONE'}`,
      metric: formatINR(r.pricePaise ?? r.amountPaise),
      metricSub: r.billingCycle || 'MONTHLY',
      status: r.status || 'ACTIVE',
      date: formatDateIN(r.createdAt),
      searchRaw: '',
    };
  });

  const statusOptions = ['ALL', ...Array.from(new Set(normalizedRows.map((x) => x.status).filter(Boolean)))];

  const rows = normalizedRows.filter((r) => {
    const statusOk = statusFilter === 'ALL' || r.status === statusFilter;
    const cityOk = !cityFilter || [r.city, r.groupSub, r.subTitle].some((v) => String(v || '').toLowerCase().includes(cityFilter.toLowerCase()));
    const textOk =
      !needle ||
      [r.title, r.subTitle, r.contactTitle, r.contactSub, r.groupTitle, r.groupSub, r.metric, r.status, r.searchRaw]
        .some((v) => String(v || '').toLowerCase().includes(needle));
    return statusOk && cityOk && textOk;
  });

  let summaryCards;
  if (activeTab === 'customers') {
    summaryCards = [
      { label: 'Total Customers', value: allItems.length, icon: Users },
      { label: 'Verified Emails', value: allItems.filter((u) => u.isEmailVerified).length, icon: CheckCircle2 },
      { label: 'Active Residents', value: allItems.filter((u) => u.roles?.includes('RESIDENT')).length, icon: UserCheck },
      { label: 'Active Status', value: allItems.filter((u) => u.status === 'ACTIVE').length, icon: CreditCard },
    ];
  } else if (activeTab === 'owners') {
    summaryCards = [
      { label: 'Owner Orgs', value: allItems.length, icon: Building2 },
      { label: 'Verified Orgs', value: allItems.filter((o) => o.verificationStatus === 'VERIFIED').length, icon: CheckCircle2 },
      { label: 'Total Properties', value: allItems.reduce((a, o) => a + (o.propertiesCount || 0), 0), icon: BedDouble },
      { label: 'Active Status', value: allItems.filter((o) => o.status === 'ACTIVE').length, icon: CreditCard },
    ];
  } else if (activeTab === 'residents') {
    summaryCards = [
      { label: 'Resident Records', value: allItems.length, icon: UserCheck },
      { label: 'Active Stays', value: allItems.filter((r) => r.status === 'ACTIVE').length, icon: CheckCircle2 },
      { label: 'KYC Verified', value: allItems.filter((r) => (r.kycStatus || r.resident?.kycStatus) === 'VERIFIED').length, icon: Building2 },
      { label: 'Monthly Rent Roll', value: formatINR(allItems.reduce((a, r) => a + (r.monthlyRentPaise || 0), 0)), icon: Landmark },
    ];
  } else if (activeTab === 'properties') {
    const totalBeds = allItems.reduce((a, p) => a + (p.totalBeds || 0), 0);
    const freeBeds = allItems.reduce((a, p) => a + (p.availableBeds || 0), 0);
    summaryCards = [
      { label: 'Properties', value: allItems.length, icon: Building2 },
      { label: 'Published Live', value: allItems.filter((p) => p.isPublished).length, icon: CheckCircle2 },
      { label: 'Total Bed Stock', value: totalBeds, icon: BedDouble },
      { label: 'Vacant Beds', value: freeBeds, icon: Users },
    ];
  } else if (activeTab === 'bookings') {
    summaryCards = [
      { label: 'Holds & Bookings', value: allItems.length, icon: BedDouble },
      { label: 'Checked-In', value: allItems.filter((b) => b.status === 'CHECKED_IN').length, icon: UserCheck },
      { label: 'Active Holds', value: allItems.filter((b) => ['HOLD', 'PENDING_APPROVAL'].includes(b.status)).length, icon: CheckCircle2 },
      { label: 'Monthly Rent Value', value: formatINR(allItems.reduce((a, b) => a + (b.pricing?.monthlyRentPaise || 0), 0)), icon: Landmark },
    ];
  } else {
    summaryCards = [
      { label: 'Subscriptions', value: allItems.length, icon: CreditCard },
      { label: 'Active Plans', value: allItems.filter((s) => s.status === 'ACTIVE').length, icon: CheckCircle2 },
      { label: 'AutoPay Active', value: allItems.filter((s) => s.autoPayStatus === 'ACTIVE').length, icon: Building2 },
      { label: 'Billing Total', value: formatINR(allItems.reduce((a, s) => a + (s.pricePaise ?? s.amountPaise ?? 0), 0)), icon: Landmark },
    ];
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Reports &amp; analytics
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Directory reports across customers, owners, residents, properties, holds &amp; bookings, and subscriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => adminService.downloadExport(activeTab, 'csv')}
            className="min-h-[38px] px-3.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download CSV
          </button>
          <button
            type="button"
            onClick={() => adminService.downloadExport(activeTab, 'xlsx')}
            className="min-h-[38px] px-3.5 rounded-full bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download Excel
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-xs text-[#06281F]">
        Emails and phone numbers are masked by default. Every row reveal and export is recorded in the audit log.
      </div>

      {/* Report Dataset Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {ADMIN_REPORT_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setStatusFilter('ALL');
                setRevealedIds({});
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#006A62] text-white'
                  : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {query.isLoading ? (
        <PageSkeleton rows={4} />
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {summaryCards.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className="hz-card p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">{c.label}</div>
                    <div className="font-heading text-xl font-extrabold text-[#101820] mt-1">{c.value}</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#008B80] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Search & Status Filters */}
          <div className="hz-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search by name, company, city..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-[#F3FFF9]"
              />
            </div>

            <select
              aria-label="Filter report by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#06281F] bg-[#F3FFF9]"
            >
              <option value="">All Cities</option>
              {REPORT_CITIES.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1.5">
              {statusOptions.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    statusFilter === st ? 'bg-[#008B80] text-white' : 'bg-[#F3FFF9] text-[#64748B] border border-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Rich Records Table */}
          <div className="hidden md:block hz-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
                <tr>
                  <th className="p-3.5">{activeTab === 'owners' ? 'Owner Organization' : 'Account / Record'}</th>
                  <th className="p-3.5">{activeTab === 'owners' ? 'Primary Contact' : 'Contact / Location'}</th>
                  <th className="p-3.5">{activeTab === 'owners' ? 'Plan & City' : 'Roles & Segment'}</th>
                  <th className="p-3.5">{activeTab === 'bookings' ? 'Amount' : 'Verification / Metric'}</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Date &amp; Privacy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#E6F7F2] text-[#008B80] font-bold flex items-center justify-center shrink-0">
                          {r.avatar}
                        </div>
                        <div>
                          <div className="font-bold text-[#06281F]">{r.title}</div>
                          <div className="text-[11px] text-[#64748B]">{r.subTitle}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[#101820]">{r.contactTitle}</div>
                      <div className="text-[11px] text-[#64748B]">{r.contactSub}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[#06281F]">{r.groupTitle}</div>
                      <div className="text-[11px] text-[#64748B]">{r.groupSub}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-[#006A62]">{r.metric}</div>
                      <div className="text-[11px] text-[#64748B]">{r.metricSub}</div>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          ['ACTIVE', 'VERIFIED', 'CHECKED_IN', 'PAID', 'INVOICED'].includes(r.status)
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#E6F7F2] text-[#06281F]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right text-[#64748B]">
                      <div>{r.date}</div>
                      {r.hasPii && (
                        <button
                          type="button"
                          disabled={revealingId === r.id}
                          onClick={() => handleToggleReveal(r.id, r.title)}
                          className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {revealedIds[r.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          {revealedIds[r.id] ? 'Hide' : 'Reveal'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#64748B]">
                      No records match your search filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Records List */}
          <div className="md:hidden space-y-3">
            {rows.map((r) => (
              <div key={r.id} className="hz-card p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#E6F7F2] text-[#008B80] font-bold flex items-center justify-center shrink-0">
                      {r.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#06281F] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{r.subTitle}</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-[10px] font-bold shrink-0">
                    {r.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[10px] text-[#64748B] uppercase">Contact</div>
                    <div className="font-semibold text-[#101820] truncate">{r.contactTitle}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{r.contactSub}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#64748B] uppercase">Details</div>
                    <div className="font-bold text-[#006A62]">{r.metric}</div>
                    <div className="text-[11px] text-[#64748B]">{r.groupTitle}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>{r.groupSub}</span>
                  <div className="flex items-center gap-2">
                    {r.hasPii && (
                      <button
                        type="button"
                        disabled={revealingId === r.id}
                        onClick={() => handleToggleReveal(r.id, r.title)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {revealedIds[r.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {revealedIds[r.id] ? 'Hide' : 'Reveal'}
                      </button>
                    )}
                    <span>{r.date}</span>
                  </div>
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <div className="hz-card p-6 text-center text-xs text-[#64748B]">
                No records match your search filters.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
