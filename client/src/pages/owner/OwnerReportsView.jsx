import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  List,
  Lock,
  Receipt,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';
import { OwnerSheet, OwnerStatusBadge } from '../../components/owner/OwnerStitchUI';

const PERIOD_TABS = ['Month', 'Quarter', 'Year', 'Custom'];

function formatPeriodLabel(tab, offset) {
  const now = new Date();
  if (tab === 'Quarter') {
    const baseQ = Math.floor(now.getMonth() / 3) + offset;
    const year = now.getFullYear() + Math.floor(baseQ / 4);
    const q = ((baseQ % 4) + 4) % 4;
    const months = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];
    return `Q${q + 1} ${year} (${months[q]})`;
  }
  if (tab === 'Year') return String(now.getFullYear() + offset);
  if (tab === 'Custom') return 'Current portfolio ledger';
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export default function OwnerReportsView() {
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [periodTab, setPeriodTab] = useState('Month');
  const [periodOffset, setPeriodOffset] = useState(0);
  const [activeTab, setActiveTab] = useState('residents');
  const [searchText, setSearchText] = useState('');

  const [downloadTarget, setDownloadTarget] = useState(null);
  const [format, setFormat] = useState('xlsx');
  const [includePhones, setIncludePhones] = useState(false);
  const [recentDownloads, setRecentDownloads] = useState([]);

  const residentsQ = useQuery({
    queryKey: ['owner', 'residents', activeOrganizationId, 'report'],
    queryFn: () => ownerService.listResidents(),
    enabled: Boolean(activeOrganizationId),
  });
  const rentQ = useQuery({
    queryKey: ['owner', 'rent', activeOrganizationId, 'report'],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: Boolean(activeOrganizationId),
  });
  const bookingsQ = useQuery({
    queryKey: ['owner', 'bookings', activeOrganizationId, 'report'],
    queryFn: () => ownerService.listBookings(),
    enabled: Boolean(activeOrganizationId),
  });
  const propsQ = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId, 'report'],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });
  const expensesQ = useQuery({
    queryKey: ['owner', 'expenses', activeOrganizationId, 'report'],
    queryFn: ownerService.listExpenses,
    enabled: Boolean(activeOrganizationId),
  });
  const depositsQ = useQuery({
    queryKey: ['owner', 'deposits', activeOrganizationId, 'report'],
    queryFn: ownerService.listDeposits,
    enabled: Boolean(activeOrganizationId),
  });
  const commQ = useQuery({
    queryKey: ['owner', 'subscription', activeOrganizationId, 'report'],
    queryFn: ownerService.getSubscriptionAndCommissions,
    enabled: Boolean(activeOrganizationId),
  });

  const propMatch = (item) =>
    !activePropertyId || (item.property?._id || item.property) === activePropertyId;

  const stays = (residentsQ.data?.stays || []).filter(propMatch);
  const invoices = (rentQ.data?.invoices || []).filter(propMatch);
  const payments = (rentQ.data?.payments || []).filter(propMatch);
  const bookings = (bookingsQ.data?.bookings || []).filter(propMatch);
  const props = (propsQ.data?.properties || []).filter(
    (p) => !activePropertyId || p._id === activePropertyId
  );
  const expenses = (expensesQ.data?.expenses || []).filter(propMatch);
  const deposits = (depositsQ.data?.deposits || []).filter(propMatch);
  const comms = (commQ.data?.commissions || []).filter(propMatch);

  const activeStaysCount = stays.filter((s) => s.status === 'ACTIVE').length;
  const checkedOutCount = stays.filter((s) => s.status === 'COMPLETED').length;
  const totalBilled = invoices.reduce((a, b) => a + (b.totalAmountPaise || 0), 0);
  const totalCollected = invoices.reduce((a, b) => a + (b.paidAmountPaise || 0), 0);
  const totalDue = invoices.reduce((a, b) => a + (b.balanceAmountPaise || 0), 0);
  const dueCount = invoices.filter((i) => (i.balanceAmountPaise || 0) > 0).length;
  const totalDepositsHeld = deposits
    .filter((d) => d.status === 'HELD')
    .reduce((a, d) => a + (d.amountHeldPaise || 0), 0);
  const totalSpend = expenses.reduce((a, e) => a + (e.amountPaise || 0), 0);
  const expenseCats = new Set(expenses.map((e) => e.category)).size;
  const totalBeds = props.reduce((a, p) => a + (p.totalBedsCount ?? p.totalBeds ?? 0), 0);
  const freeBeds = props.reduce((a, p) => a + (p.availableBedsCount ?? p.availableBeds ?? 0), 0);
  const occBeds = Math.max(0, totalBeds - freeBeds);
  const occPct = totalBeds ? Math.round((occBeds / totalBeds) * 100) : 0;
  const totalPayIn = payments
    .filter((p) => p.status !== 'REFUNDED')
    .reduce((a, p) => a + (p.amountPaise || 0), 0);

  const catalogue = [
    {
      key: 'residents',
      exportKey: 'residents',
      title: 'Resident register',
      subtitle: 'Stay dates, bed, rent and status',
      metric: `${activeStaysCount} active · ${checkedOutCount} checked out`,
      icon: Users,
      personalData: true,
    },
    {
      key: 'rent',
      exportKey: 'rent-collection',
      title: 'Rent collection',
      subtitle: 'Monthly billed vs collected rent',
      metric: `Billed ${formatINR(totalBilled)} · Collected ${formatINR(totalCollected)}`,
      icon: Wallet,
      personalData: false,
    },
    {
      key: 'dues',
      exportKey: 'outstanding-rent',
      title: 'Dues & overdue',
      subtitle: 'Pending invoices and overdue balances',
      metric: `${formatINR(totalDue)} due · ${dueCount} invoice${dueCount === 1 ? '' : 's'}`,
      icon: AlertCircle,
      personalData: false,
    },
    {
      key: 'deposits',
      exportKey: 'deposits',
      title: 'Security deposits',
      subtitle: 'Refundable deposits held in trust',
      metric: `${formatINR(totalDepositsHeld)} held`,
      icon: ShieldCheck,
      personalData: false,
    },
    {
      key: 'expenses',
      exportKey: 'expenses',
      title: 'Expenses',
      subtitle: 'Property expenses by category',
      metric: `${formatINR(totalSpend)} · ${expenseCats} categor${expenseCats === 1 ? 'y' : 'ies'}`,
      icon: Receipt,
      personalData: false,
    },
    {
      key: 'occupancy',
      exportKey: 'occupancy',
      title: 'Occupancy',
      subtitle: 'Bed occupancy across properties',
      metric: `${occBeds}/${totalBeds} beds · ${occPct}%`,
      icon: BedDouble,
      personalData: false,
    },
    {
      key: 'payments',
      exportKey: 'payments',
      title: 'Payments ledger',
      subtitle: 'All recorded rent and deposit entries',
      metric: `${payments.length} payment${payments.length === 1 ? '' : 's'} · In ${formatINR(totalPayIn)}`,
      icon: List,
      personalData: false,
    },
    {
      key: 'bookings',
      exportKey: 'bookings',
      title: 'Bookings ledger',
      subtitle: 'Marketplace requests, holds & check-ins',
      metric: `${bookings.length} booking${bookings.length === 1 ? '' : 's'}`,
      icon: CalendarCheck2,
      personalData: false,
    },
    {
      key: 'commissions',
      exportKey: 'commissions',
      title: 'Commissions',
      subtitle: 'First-month rent marketplace commissions',
      metric: `${comms.length} record${comms.length === 1 ? '' : 's'}`,
      icon: FileSpreadsheet,
      personalData: false,
    },
  ];

  const triggerDownload = (report, chosenFormat, withPhones) => {
    const extra =
      report.exportKey === 'residents' && !withPhones ? '&includePhones=false' : '';
    const url = ownerService.getExportUrl(report.exportKey, chosenFormat, extra);
    window.open(url, '_blank', 'noopener,noreferrer');
    setRecentDownloads((prev) => [
      {
        id: `${Date.now()}`,
        title: report.title,
        format: chosenFormat.toUpperCase(),
        period: formatPeriodLabel(periodTab, periodOffset),
        url,
        at: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
      },
      ...prev.slice(0, 4),
    ]);
    toast.success(`${report.title} (${chosenFormat.toUpperCase()}) download started`);
    setDownloadTarget(null);
  };

  const needle = searchText.trim().toLowerCase();
  const matches = (vals) =>
    !needle || vals.some((v) => String(v || '').toLowerCase().includes(needle));

  let previewRows = [];
  if (activeTab === 'residents') {
    previewRows = stays
      .filter((s) => matches([s.stayNumber, s.resident?.fullName, s.property?.name, s.bed?.bedNumber, s.status]))
      .map((s) => ({
        id: s._id,
        title: s.resident?.fullName || 'Resident',
        sub: `${s.stayNumber} · ${s.property?.name || ''}`,
        metric: `${formatINR(s.monthlyRentPaise)}/mo`,
        status: s.status,
        date: formatDateIN(s.checkInDate),
      }));
  } else if (activeTab === 'rent' || activeTab === 'dues') {
    const src = activeTab === 'dues' ? invoices.filter((i) => (i.balanceAmountPaise || 0) > 0) : invoices;
    previewRows = src
      .filter((i) => matches([i.invoiceNumber, i.resident?.fullName, i.property?.name, i.billingMonth, i.status]))
      .map((i) => ({
        id: i._id,
        title: i.invoiceNumber,
        sub: `${i.resident?.fullName || 'Resident'} · ${i.billingMonth}`,
        metric: `Bal ${formatINR(i.balanceAmountPaise)}`,
        status: i.status,
        date: formatDateIN(i.dueDate),
      }));
  } else if (activeTab === 'deposits') {
    previewRows = deposits
      .filter((d) => matches([d.resident?.fullName, d.property?.name, d.status]))
      .map((d) => ({
        id: d._id,
        title: d.resident?.fullName || 'Resident',
        sub: `${d.property?.name || 'Property'} · ${d.stay?.stayNumber || ''}`,
        metric: formatINR(d.amountHeldPaise),
        status: d.status,
        date: formatDateIN(d.createdAt),
      }));
  } else if (activeTab === 'expenses') {
    previewRows = expenses
      .filter((e) => matches([e.title, e.category, e.property?.name]))
      .map((e) => ({
        id: e._id,
        title: e.title,
        sub: `${e.category} · ${e.property?.name || 'Property'}`,
        metric: formatINR(e.amountPaise),
        status: e.paymentMethod,
        date: formatDateIN(e.expenseDate || e.createdAt),
      }));
  } else if (activeTab === 'occupancy') {
    previewRows = props
      .filter((p) => matches([p.name, p.city, p.locality]))
      .map((p) => {
        const tb = p.totalBedsCount ?? p.totalBeds ?? 0;
        const ab = p.availableBedsCount ?? p.availableBeds ?? 0;
        return {
          id: p._id,
          title: p.name,
          sub: `${p.locality}, ${p.city}`,
          metric: `${tb - ab}/${tb} beds`,
          status: p.isVerified ? 'VERIFIED' : p.verificationStatus,
          date: formatDateIN(p.createdAt),
        };
      });
  } else if (activeTab === 'payments') {
    previewRows = payments
      .filter((p) => matches([p.paymentReference, p.resident?.fullName, p.user?.fullName, p.method]))
      .map((p) => ({
        id: p._id,
        title: p.paymentReference || p._id,
        sub: `${p.resident?.fullName || p.user?.fullName || 'Resident'} · ${p.method}`,
        metric: formatINR(p.amountPaise),
        status: p.status,
        date: formatDateIN(p.paidAt || p.createdAt),
      }));
  } else if (activeTab === 'bookings') {
    previewRows = bookings
      .filter((b) => matches([b.bookingNumber, b.residentDetails?.fullName, b.property?.name, b.status]))
      .map((b) => ({
        id: b._id,
        title: b.bookingNumber,
        sub: `${b.residentDetails?.fullName || 'Guest'} · ${b.property?.name || ''}`,
        metric: formatINR(b.pricing?.monthlyRentPaise),
        status: b.status,
        date: formatDateIN(b.moveInDate),
      }));
  } else {
    previewRows = comms
      .filter((c) => matches([c.commissionNumber, c.property?.name, c.status]))
      .map((c) => ({
        id: c._id,
        title: c.commissionNumber,
        sub: `${c.property?.name || 'Property'} · ${c.commissionRatePercent}%`,
        metric: formatINR(c.netCommissionPaise),
        status: c.status,
        date: formatDateIN(c.createdAt),
      }));
  }

  const initialLoading = residentsQ.isLoading && rentQ.isLoading && propsQ.isLoading;
  if (initialLoading) return <PageSkeleton rows={4} />;

  const activeMeta = catalogue.find((c) => c.key === activeTab) || catalogue[0];

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Reports &amp; downloads</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Preview live records and download Excel or CSV ledgers across your properties
        </p>
      </div>

      {/* A) Period Selector Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-3 flex flex-col gap-2.5 max-w-xl">
        <div
          role="tablist"
          aria-label="Report period"
          className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-4 gap-1"
        >
          {PERIOD_TABS.map((t) => {
            const active = periodTab === t;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPeriodTab(t);
                  setPeriodOffset(0);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-white'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            disabled={periodTab === 'Custom'}
            aria-label="Previous period"
            onClick={() => setPeriodOffset((o) => o - 1)}
            className="w-10 h-10 rounded-xl border border-[#DEE5E1] inline-flex items-center justify-center text-[#06281F] hover:bg-[#F8FAF9] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-heading text-sm font-semibold text-[#06281F] tabular-nums">
            {formatPeriodLabel(periodTab, periodOffset)}
          </span>
          <button
            type="button"
            disabled={periodTab === 'Custom'}
            aria-label="Next period"
            onClick={() => setPeriodOffset((o) => o + 1)}
            className="w-10 h-10 rounded-xl border border-[#DEE5E1] inline-flex items-center justify-center text-[#06281F] hover:bg-[#F8FAF9] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* B) Report Catalogue */}
      <section aria-label="Available reports" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {catalogue.map((rep) => {
          const Icon = rep.icon;
          const selected = activeTab === rep.key;
          return (
            <article
              key={rep.key}
              className={`bg-white rounded-2xl p-4 flex flex-col gap-3 transition-colors ${
                selected ? 'border-2 border-[#006A62]' : 'border border-[#DEE5E1]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <h2 className="font-heading text-sm font-semibold text-[#06281F]">
                    {rep.title}
                  </h2>
                  <p className="text-xs text-[#52655F]">{rep.subtitle}</p>
                  {rep.personalData && (
                    <span className="w-fit inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] text-[11px] font-medium mt-0.5">
                      <Lock className="w-3 h-3" />
                      Contains personal data
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#DEE5E1]">
                <span className="text-xs font-semibold text-[#06281F] tabular-nums">
                  {rep.metric}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab(rep.key)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#DEE5E1] text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium cursor-pointer"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadTarget(rep);
                      setFormat('xlsx');
                      setIncludePhones(false);
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-[#006A62] text-[#006A62] hover:bg-[#E6F7F2] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* C) Recent Downloads Card */}
      {recentDownloads.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2">
          <h2 className="font-heading text-sm font-semibold text-[#06281F]">Recent downloads</h2>
          <div className="divide-y divide-[#DEE5E1]">
            {recentDownloads.map((dl) => (
              <div key={dl.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#06281F] truncate">
                      {dl.title} · {dl.period}
                    </p>
                    <p className="text-[11px] text-[#52655F] tabular-nums">
                      {dl.format} · {dl.at}
                    </p>
                  </div>
                </div>
                <a
                  href={dl.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Re-download ${dl.title}`}
                  className="w-9 h-9 rounded-xl border border-[#DEE5E1] text-[#006A62] inline-flex items-center justify-center hover:bg-[#E6F7F2] shrink-0"
                >
                  <Download className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* D) Live Inline Preview */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Preview: {activeMeta.title}
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#52655F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter rows..."
                className="pl-8 pr-3 h-9 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] text-xs focus:outline-none focus:border-[#006A62]"
              />
            </div>
            <span className="text-xs text-[#52655F] tabular-nums">{previewRows.length} rows</span>
          </div>
        </div>

        {previewRows.length > 0 ? (
          <div className="divide-y divide-[#DEE5E1] border-t border-[#DEE5E1]">
            {previewRows.slice(0, 20).map((row) => (
              <div key={row.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#06281F] truncate">{row.title}</p>
                  <p className="text-[#52655F] truncate">{row.sub}</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-semibold text-[#006A62] tabular-nums">{row.metric}</span>
                  <OwnerStatusBadge tone="mint">{row.status}</OwnerStatusBadge>
                  <span className="hidden sm:inline text-[#52655F] tabular-nums w-24 text-right">
                    {row.date}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F] py-4 text-center">No matching records found.</p>
        )}
      </section>

      {/* Download Format Sheet */}
      <OwnerSheet
        open={Boolean(downloadTarget)}
        onClose={() => setDownloadTarget(null)}
        title={downloadTarget?.title || 'Download report'}
        subtitle={formatPeriodLabel(periodTab, periodOffset)}
        maxWidth="max-w-sm"
      >
        {downloadTarget && (
          <div className="flex flex-col gap-3.5 text-xs">
            <div className="flex flex-col gap-2">
              <span className="font-medium text-[#06281F]">Format</span>
              {[
                { key: 'xlsx', label: 'Excel (.xlsx)' },
                { key: 'csv', label: 'CSV (.csv)' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer ${
                    format === opt.key
                      ? 'border-[#006A62] bg-[#E6F7F2]'
                      : 'border-[#DEE5E1] bg-white'
                  }`}
                >
                  <span className="font-medium text-[#06281F]">{opt.label}</span>
                  <input
                    type="radio"
                    name="export-format"
                    value={opt.key}
                    checked={format === opt.key}
                    onChange={() => setFormat(opt.key)}
                    className="w-4 h-4 accent-[#006A62]"
                  />
                </label>
              ))}
            </div>

            {downloadTarget.personalData && (
              <div className="flex flex-col gap-1.5 pt-1">
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] cursor-pointer">
                  <span className="font-medium text-[#06281F]">Include phone numbers</span>
                  <input
                    type="checkbox"
                    checked={includePhones}
                    onChange={(e) => setIncludePhones(e.target.checked)}
                    className="w-4 h-4 accent-[#006A62]"
                  />
                </label>
                <p className="text-[11px] text-[#52655F]">
                  KYC documents are never included in exports.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => triggerDownload(downloadTarget, format, includePhones)}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer"
            >
              Download {format.toUpperCase()}
            </button>
          </div>
        )}
      </OwnerSheet>
    </div>
  );
}
