import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, IndianRupee, Plus, Trash2 } from 'lucide-react';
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
import { toast } from 'sonner';
import { adminService } from '../../services/admin.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import {
  AdminConfirmDialog,
  AdminSheet,
  AdminStatusBadge,
} from '../../components/superadmin/SuperAdminStitchUI';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';

const CATEGORY_LABELS = {
  HOSTING_AWS: 'Hosting / AWS',
  SMS_EMAIL: 'SMS & Email',
  MARKETING: 'Marketing',
  SALARIES: 'Salaries',
  SOFTWARE_TOOLS: 'Software & Tools',
  OFFICE_LEGAL: 'Office & Legal',
  OTHER: 'Other',
};

const EMPTY_FORM = {
  title: '',
  category: 'HOSTING_AWS',
  amountRupees: '',
  expenseDate: new Date().toISOString().slice(0, 10),
  note: '',
};

export default function AdminExpensesAndProfitPage() {
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const q = useQuery({
    queryKey: ['admin', 'platform-expenses', categoryFilter],
    queryFn: () =>
      adminService.listPlatformExpenses(
        categoryFilter ? { category: categoryFilter } : undefined
      ),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'platform-expenses'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
  };

  const createMut = useMutation({
    mutationFn: adminService.createPlatformExpense,
    onSuccess: () => {
      toast.success('Expense recorded');
      setSheetOpen(false);
      setForm(EMPTY_FORM);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => adminService.updatePlatformExpense(id, payload),
    onSuccess: () => {
      toast.success('Expense updated');
      setSheetOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: adminService.deletePlatformExpense,
    onSuccess: () => {
      toast.success('Expense deleted');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const { expenses = [], summary = {}, monthlySeries = [], categories = Object.keys(CATEGORY_LABELS) } =
    q.data || {};

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, expenseDate: new Date().toISOString().slice(0, 10) });
    setSheetOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      title: item.title || '',
      category: item.category || 'OTHER',
      amountRupees: String(Math.round((item.amountPaise || 0) / 100)),
      expenseDate: item.expenseDate ? new Date(item.expenseDate).toISOString().slice(0, 10) : '',
      note: item.note || '',
    });
    setSheetOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const amountPaise = Math.round(Number(form.amountRupees || 0) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      toast.error('Enter an amount greater than ₹0.');
      return;
    }
    const payload = {
      title: form.title.trim(),
      category: form.category,
      amountPaise,
      expenseDate: form.expenseDate,
      note: form.note.trim(),
    };
    if (editing) {
      updateMut.mutate({ id: editing._id, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  const profitThisMonth = summary.profitThisMonthPaise ?? 0;
  const profitTotal = summary.profitTotalPaise ?? 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F] flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-[#006A62]" /> Expenses &amp; profit
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Track Hostelzzz&apos;s own operating expenses. Profit = plan money collected minus expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="ml-auto min-h-[42px] px-4 rounded-full bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add expense
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#52655F]">Plan money collected</div>
          <div className="font-heading text-2xl font-bold text-[#006A62] tabular-nums">
            {formatINR(summary.planRevenueThisMonthPaise || 0)}
          </div>
          <div className="text-[11px] text-[#52655F] tabular-nums">
            This month · Total {formatINR(summary.planRevenueTotalPaise || 0)}
          </div>
        </div>

        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#52655F]">Hostelzzz expenses</div>
          <div className="font-heading text-2xl font-bold text-[#06281F] tabular-nums">
            {formatINR(summary.expensesThisMonthPaise || 0)}
          </div>
          <div className="text-[11px] text-[#52655F] tabular-nums">
            This month · Total {formatINR(summary.expensesTotalPaise || 0)}
          </div>
        </div>

        <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#52655F]">Net profit</span>
            <AdminStatusBadge tone={profitThisMonth < 0 ? 'error' : 'mint'}>
              {profitThisMonth < 0 ? 'Loss' : 'Profit'}
            </AdminStatusBadge>
          </div>
          <div
            className={`font-heading text-2xl font-bold tabular-nums ${
              profitThisMonth < 0 ? 'text-[#B42318]' : 'text-[#006A62]'
            }`}
          >
            {profitThisMonth < 0
              ? `−${formatINR(Math.abs(profitThisMonth))}`
              : formatINR(profitThisMonth)}
          </div>
          <div className="text-[11px] text-[#52655F] tabular-nums">
            This month · Total{' '}
            {profitTotal < 0 ? `−${formatINR(Math.abs(profitTotal))}` : formatINR(profitTotal)}
          </div>
        </div>
      </div>

      {/* Monthly Profit Chart */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">
          Plan revenue vs expenses (last 6 months)
        </h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DEE5E1" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#52655F' }} />
              <YAxis tick={{ fontSize: 11, fill: '#52655F' }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="planRevenueRupees" name="Plan collected (₹)" fill="#006A62" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expensesRupees" name="Expenses (₹)" fill="#06281F" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto border-t border-[#DEE5E1] pt-3">
          <table className="w-full text-left text-xs">
            <thead className="text-[#52655F]">
              <tr>
                <th className="py-1.5 pr-3 font-medium">Month</th>
                <th className="py-1.5 px-3 font-medium">Plan collected</th>
                <th className="py-1.5 px-3 font-medium">Expenses</th>
                <th className="py-1.5 pl-3 font-medium text-right">Profit / loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEE5E1]">
              {monthlySeries.map((row) => (
                <tr key={row.monthKey}>
                  <td className="py-2 pr-3 font-medium text-[#06281F]">{row.month}</td>
                  <td className="py-2 px-3 tabular-nums text-[#006A62]">
                    {formatINR(row.planRevenuePaise)}
                  </td>
                  <td className="py-2 px-3 tabular-nums">{formatINR(row.expensesPaise)}</td>
                  <td
                    className={`py-2 pl-3 tabular-nums font-semibold text-right ${
                      row.profitPaise < 0 ? 'text-[#B42318]' : 'text-[#006A62]'
                    }`}
                  >
                    {row.profitPaise < 0
                      ? `−${formatINR(Math.abs(row.profitPaise))}`
                      : formatINR(row.profitPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filter & Expense Ledger */}
      <section className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#DEE5E1] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Expense entries</h2>
          <select
            aria-label="Filter expenses by type"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[38px] px-3 rounded-full border border-[#DEE5E1] bg-[#F8FAF9] text-xs font-medium text-[#06281F]"
          >
            <option value="">All types</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat] || cat}
              </option>
            ))}
          </select>
        </div>

        {expenses.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#52655F]">
            No platform expenses recorded yet. Click &ldquo;Add expense&rdquo; to track AWS, SMS, marketing, or staff costs.
          </div>
        ) : (
          <div className="divide-y divide-[#DEE5E1]">
            {expenses.map((exp) => (
              <div
                key={exp._id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#06281F]">{exp.title}</span>
                    <AdminStatusBadge tone="neutral">
                      {CATEGORY_LABELS[exp.category] || exp.category}
                    </AdminStatusBadge>
                  </div>
                  <div className="text-[#52655F] mt-0.5 tabular-nums">
                    {formatDateIN(exp.expenseDate)}
                    {exp.note ? ` · ${exp.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-heading text-sm font-bold text-[#06281F] tabular-nums">
                    {formatINR(exp.amountPaise)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit ${exp.title}`}
                    onClick={() => openEdit(exp)}
                    className="w-9 h-9 rounded-lg border border-[#DEE5E1] hover:bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${exp.title}`}
                    onClick={() => setDeleteTarget(exp)}
                    className="w-9 h-9 rounded-lg border border-[#DEE5E1] hover:bg-[#FCEDEA] text-[#B42318] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Expense Sheet */}
      <AdminSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit expense' : 'Add platform expense'}
        maxWidth="max-w-md"
      >
        {sheetOpen && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-xs">
            <label className="block">
              <span className="font-medium text-[#06281F]">Description *</span>
              <input
                required
                placeholder="e.g. AWS EC2 & S3 monthly bill"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="font-medium text-[#06281F]">Type *</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat] || cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-[#06281F]">Amount (₹) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  step="any"
                  value={form.amountRupees}
                  onChange={(e) => setForm({ ...form, amountRupees: e.target.value })}
                  className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums"
                />
              </label>
            </div>
            <label className="block">
              <span className="font-medium text-[#06281F]">Date *</span>
              <input
                required
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className="mt-1 w-full min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-medium text-[#06281F]">Note (optional)</span>
              <textarea
                rows={3}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Invoice reference or details"
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={createMut.isPending || updateMut.isPending}
              className="min-h-[44px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {editing ? 'Save changes' : 'Record expense'}
            </button>
          </form>
        )}
      </AdminSheet>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.title || 'expense'}?`}
        message="This expense will be removed from monthly profit calculations."
        confirmLabel="Delete"
        destructive
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}
