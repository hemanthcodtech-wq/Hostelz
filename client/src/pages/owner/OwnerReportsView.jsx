import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  CalendarCheck2,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Receipt,
  Search,
  UserCheck,
} from 'lucide-react';
import { ownerService } from '../../services/owner.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR } from '../../utils/format';

const REPORT_TABS = [
  { key: 'residents', exportKey: 'residents', label: 'Residents & Stays', icon: UserCheck },
  { key: 'rent', exportKey: 'rent-collection', label: 'Rent & Collections', icon: IndianRupee },
  { key: 'bookings', exportKey: 'bookings', label: 'Bookings Ledger', icon: CalendarCheck2 },
  { key: 'occupancy', exportKey: 'occupancy', label: 'Property Occupancy', icon: BedDouble },
  { key: 'expenses', exportKey: 'expenses', label: 'Operating Expenses', icon: Receipt },
  { key: 'commissions', exportKey: 'commissions', label: 'Commissions', icon: FileSpreadsheet },
];

export default function OwnerReportsView() {
  const [activeTab, setActiveTab] = useState('residents');
  const [searchText, setSearchText] = useState('');

  const residentsQ = useQuery({
    queryKey: ['owner', 'residents', 'report'],
    queryFn: () => ownerService.listResidents(),
    enabled: activeTab === 'residents',
  });
  const rentQ = useQuery({
    queryKey: ['owner', 'rent', 'report'],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: activeTab === 'rent',
  });
  const bookingsQ = useQuery({
    queryKey: ['owner', 'bookings', 'report'],
    queryFn: () => ownerService.listBookings(),
    enabled: activeTab === 'bookings',
  });
  const propsQ = useQuery({
    queryKey: ['owner', 'properties', 'report'],
    queryFn: ownerService.listProperties,
    enabled: activeTab === 'occupancy',
  });
  const expensesQ = useQuery({
    queryKey: ['owner', 'expenses', 'report'],
    queryFn: ownerService.listExpenses,
    enabled: activeTab === 'expenses',
  });
  const commQ = useQuery({
    queryKey: ['owner', 'subscription', 'report'],
    queryFn: ownerService.getSubscriptionAndCommissions,
    enabled: activeTab === 'commissions',
  });

  const currentTabMeta = REPORT_TABS.find((t) => t.key === activeTab) || REPORT_TABS[0];
  const isLoading =
    (activeTab === 'residents' && residentsQ.isLoading) ||
    (activeTab === 'rent' && rentQ.isLoading) ||
    (activeTab === 'bookings' && bookingsQ.isLoading) ||
    (activeTab === 'occupancy' && propsQ.isLoading) ||
    (activeTab === 'expenses' && expensesQ.isLoading) ||
    (activeTab === 'commissions' && commQ.isLoading);

  const needle = searchText.trim().toLowerCase();
  const matches = (vals) => !needle || vals.some((v) => String(v || '').toLowerCase().includes(needle));

  let rows;
  let summaryCards;

  if (activeTab === 'residents') {
    const stays = residentsQ.data?.stays || [];
    const filtered = stays.filter((s) =>
      matches([s.stayNumber, s.resident?.fullName, s.resident?.phone, s.property?.name, s.bed?.bedNumber, s.status])
    );
    summaryCards = [
      { label: 'Stay Records', value: stays.length },
      { label: 'Active Residents', value: stays.filter((s) => s.status === 'ACTIVE').length },
      { label: 'Monthly Rent Roll', value: formatINR(stays.filter((s) => s.status === 'ACTIVE').reduce((a, b) => a + (b.monthlyRentPaise || 0), 0)) },
      { label: 'Deposits Held', value: formatINR(stays.filter((s) => s.status === 'ACTIVE').reduce((a, b) => a + (b.securityDepositPaise || 0), 0)) },
    ];
    rows = filtered.map((s) => ({
      id: s._id,
      col1Title: s.resident?.fullName || 'Resident',
      col1Sub: `${s.stayNumber} • ${s.resident?.residentCode || 'RES'}`,
      col2Title: s.property?.name || 'Property',
      col2Sub: `Room ${s.room?.roomNumber || '—'} • Bed ${s.bed?.bedNumber || '—'}`,
      col3Title: s.resident?.phone || '—',
      col3Sub: s.resident?.occupation || s.resident?.kycStatus || 'VERIFIED KYC',
      metric: `${formatINR(s.monthlyRentPaise)}/mo`,
      status: s.status,
      date: formatDateIN(s.checkInDate),
    }));
  } else if (activeTab === 'rent') {
    const invoices = rentQ.data?.invoices || [];
    const filtered = invoices.filter((i) =>
      matches([i.invoiceNumber, i.resident?.fullName, i.property?.name, i.billingMonth, i.status])
    );
    const totalBilled = invoices.reduce((a, b) => a + (b.totalAmountPaise || 0), 0);
    const totalCollected = invoices.reduce((a, b) => a + (b.paidAmountPaise || 0), 0);
    const totalBalance = invoices.reduce((a, b) => a + (b.balanceAmountPaise || 0), 0);
    summaryCards = [
      { label: 'Total Invoices', value: invoices.length },
      { label: 'Total Billed', value: formatINR(totalBilled) },
      { label: 'Collected', value: formatINR(totalCollected) },
      { label: 'Outstanding Dues', value: formatINR(totalBalance) },
    ];
    rows = filtered.map((i) => ({
      id: i._id,
      col1Title: i.invoiceNumber,
      col1Sub: `Billing ${i.billingMonth}`,
      col2Title: i.resident?.fullName || 'Resident',
      col2Sub: i.property?.name || 'Property',
      col3Title: `Paid: ${formatINR(i.paidAmountPaise || 0)}`,
      col3Sub: `Balance: ${formatINR(i.balanceAmountPaise || 0)}`,
      metric: formatINR(i.totalAmountPaise),
      status: i.status,
      date: formatDateIN(i.dueDate || i.createdAt),
    }));
  } else if (activeTab === 'bookings') {
    const bookings = bookingsQ.data?.bookings || [];
    const filtered = bookings.filter((b) =>
      matches([b.bookingNumber, b.residentDetails?.fullName, b.residentDetails?.phone, b.property?.name, b.status])
    );
    summaryCards = [
      { label: 'Total Bookings', value: bookings.length },
      { label: 'Checked-In', value: bookings.filter((b) => b.status === 'CHECKED_IN').length },
      { label: 'Upcoming Confirmed', value: bookings.filter((b) => ['CONFIRMED', 'APPROVED'].includes(b.status)).length },
      { label: 'Monthly Rent Value', value: formatINR(bookings.reduce((a, b) => a + (b.pricing?.monthlyRentPaise || 0), 0)) },
    ];
    rows = filtered.map((b) => ({
      id: b._id,
      col1Title: b.bookingNumber,
      col1Sub: `Move-in ${formatDateIN(b.moveInDate)}`,
      col2Title: b.residentDetails?.fullName || 'Guest',
      col2Sub: b.residentDetails?.phone || '',
      col3Title: b.property?.name || 'Property',
      col3Sub: `Room ${b.room?.roomNumber || '—'} • Bed ${b.bed?.bedNumber || '—'}`,
      metric: formatINR(b.pricing?.monthlyRentPaise),
      status: `${b.status} • ${b.paymentStatus}`,
      date: formatDateIN(b.createdAt),
    }));
  } else if (activeTab === 'occupancy') {
    const props = propsQ.data?.properties || [];
    const filtered = props.filter((p) => matches([p.name, p.city, p.locality, p.propertyType]));
    const totalBeds = props.reduce((a, p) => a + (p.totalBedsCount ?? p.totalBeds ?? 0), 0);
    const freeBeds = props.reduce((a, p) => a + (p.availableBedsCount ?? p.availableBeds ?? 0), 0);
    summaryCards = [
      { label: 'Properties', value: props.length },
      { label: 'Total Beds', value: totalBeds },
      { label: 'Occupied Beds', value: Math.max(0, totalBeds - freeBeds) },
      { label: 'Available Beds', value: freeBeds },
    ];
    rows = filtered.map((p) => {
      const tb = p.totalBedsCount ?? p.totalBeds ?? 0;
      const ab = p.availableBedsCount ?? p.availableBeds ?? 0;
      const occPct = tb ? Math.round(((tb - ab) / tb) * 100) : 0;
      return {
        id: p._id,
        col1Title: p.name,
        col1Sub: `${p.locality}, ${p.city}`,
        col2Title: p.propertyType,
        col2Sub: p.genderEligibility,
        col3Title: `${tb - ab}/${tb} Occupied`,
        col3Sub: `${occPct}% Occupancy`,
        metric: `${formatINR(p.startingRentPaise)}/mo`,
        status: p.isVerified ? 'VERIFIED' : p.verificationStatus,
        date: formatDateIN(p.createdAt),
      };
    });
  } else if (activeTab === 'expenses') {
    const expenses = expensesQ.data?.expenses || [];
    const filtered = expenses.filter((e) => matches([e.title, e.category, e.paymentMethod]));
    summaryCards = [
      { label: 'Expense Entries', value: expenses.length },
      { label: 'Total Spend', value: formatINR(expenses.reduce((a, e) => a + (e.amountPaise || 0), 0)) },
      { label: 'Top Category', value: expenses[0]?.category || '—' },
      { label: 'Avg Expense', value: expenses.length ? formatINR(Math.round(expenses.reduce((a, e) => a + (e.amountPaise || 0), 0) / expenses.length)) : '₹0' },
    ];
    rows = filtered.map((e) => ({
      id: e._id,
      col1Title: e.title,
      col1Sub: e.category,
      col2Title: e.paymentMethod || 'UPI',
      col2Sub: e.property?.name || 'Organization-wide',
      col3Title: 'Recorded Expense',
      col3Sub: e.notes || 'Approved ledger entry',
      metric: formatINR(e.amountPaise),
      status: 'RECORDED',
      date: formatDateIN(e.expenseDate || e.createdAt),
    }));
  } else {
    const comms = commQ.data?.commissions || [];
    const filtered = comms.filter((c) => matches([c.commissionNumber, c.property?.name, c.status]));
    summaryCards = [
      { label: 'Commission Records', value: comms.length },
      { label: 'Total Commission', value: formatINR(comms.reduce((a, c) => a + (c.netCommissionPaise || 0), 0)) },
      { label: 'Invoiced', value: comms.filter((c) => c.status === 'INVOICED').length },
      { label: 'Accrued Pending', value: comms.filter((c) => c.status === 'ACCRUED').length },
    ];
    rows = filtered.map((c) => ({
      id: c._id,
      col1Title: c.commissionNumber,
      col1Sub: c.property?.name || 'Property',
      col2Title: `Booking ${c.booking?.bookingNumber || '—'}`,
      col2Sub: `Base ${formatINR(c.baseAmountPaise)} @ ${c.commissionRatePercent}%`,
      col3Title: 'First-month commission',
      col3Sub: 'Recurring rent exempt',
      metric: formatINR(c.netCommissionPaise),
      status: c.status,
      date: formatDateIN(c.createdAt),
    }));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">
            Operations Reports & Resident Records
          </h1>
          <p className="text-xs text-[#64748B]">
            Inspect live resident, booking, rent collection & expense ledgers or download CSV/Excel sheets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={ownerService.getExportUrl(currentTabMeta.exportKey, 'csv')}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-[#EAF9F6] text-[#063B49] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
          <a
            href={ownerService.getExportUrl(currentTabMeta.exportKey, 'xlsx')}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Excel
          </a>
        </div>
      </div>

      {/* Interactive Report Selector Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#063B49] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-[#64748B] hover:border-[#007F80]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <PageSkeleton rows={4} />
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {summaryCards.map((c) => (
              <div key={c.label} className="hz-card p-4">
                <div className="text-[11px] font-semibold text-[#64748B]">{c.label}</div>
                <div className="font-heading text-xl font-extrabold text-[#101820] mt-1">{c.value}</div>
              </div>
            ))}
          </div>

          {/* Search Bar */}
          <div className="hz-card p-3 flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={`Filter ${currentTabMeta.label.toLowerCase()} records...`}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-[#F7FAFC]"
              />
            </div>
            <span className="text-xs font-semibold text-[#64748B]">
              {rows.length} record{rows.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Desktop Structured Table */}
          <div className="hidden md:block hz-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[#64748B] uppercase">
                <tr>
                  <th className="p-3.5">Record</th>
                  <th className="p-3.5">Property / Resident</th>
                  <th className="p-3.5">Details</th>
                  <th className="p-3.5">Amount / Rate</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="font-bold text-[#063B49]">{r.col1Title}</div>
                      <div className="text-[11px] text-[#64748B]">{r.col1Sub}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[#101820]">{r.col2Title}</div>
                      <div className="text-[11px] text-[#64748B]">{r.col2Sub}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="text-[#101820]">{r.col3Title}</div>
                      <div className="text-[11px] text-[#64748B]">{r.col3Sub}</div>
                    </td>
                    <td className="p-3.5 font-bold text-[#19B84B]">{r.metric}</td>
                    <td className="p-3.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] text-[11px] font-bold">
                        {r.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right text-[#64748B]">{r.date}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#64748B]">
                      No matching records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {rows.map((r) => (
              <div key={r.id} className="hz-card p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[#063B49]">{r.col1Title}</div>
                    <div className="text-[11px] text-[#64748B]">{r.col1Sub}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAF9F6] text-[#063B49] text-[10px] font-bold shrink-0">
                    {r.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[10px] text-[#64748B] uppercase">Entity</div>
                    <div className="font-semibold text-[#101820]">{r.col2Title}</div>
                    <div className="text-[11px] text-[#64748B]">{r.col2Sub}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#64748B] uppercase">Metric</div>
                    <div className="font-bold text-[#19B84B]">{r.metric}</div>
                    <div className="text-[11px] text-[#64748B]">{r.date}</div>
                  </div>
                </div>
                <div className="text-[11px] text-[#64748B]">
                  {r.col3Title} {r.col3Sub ? `• ${r.col3Sub}` : ''}
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <div className="hz-card p-6 text-center text-xs text-[#64748B]">
                No matching records found.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
