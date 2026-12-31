import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Flag,
  MoreHorizontal,
  RefreshCw,
  Shield,
  Sparkles,
  Utensils,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { residentService } from '../../services/resident.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, getErrorMessage } from '../../utils/format';

const COMPLAINT_CATEGORIES = [
  { key: 'Wi-Fi', icon: Wifi },
  { key: 'Electricity', icon: Zap },
  { key: 'Water Supply', icon: Droplets },
  { key: 'Plumbing', icon: Wrench },
  { key: 'Housekeeping', icon: Sparkles },
  { key: 'Food & Mess', icon: Utensils },
  { key: 'Furniture & Fixtures', icon: Armchair },
  { key: 'Security', icon: Shield },
  { key: 'Other', icon: MoreHorizontal },
];

const PRIORITY_OPTIONS = [
  { key: 'LOW', label: 'Low' },
  { key: 'MEDIUM', label: 'Medium' },
  { key: 'HIGH', label: 'High' },
];

function normalizeStatus(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'RESOLVED' || s === 'CLOSED') return 'RESOLVED';
  if (s === 'IN_PROGRESS' || s === 'ASSIGNED' || s === 'IN PROGRESS') return 'IN_PROGRESS';
  return 'OPEN';
}

export function ComplaintsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(true);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoCount, setPhotoCount] = useState(0);
  const [errors, setErrors] = useState({});
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detailTicket, setDetailTicket] = useState(null);

  const stayQ = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay, staleTime: 60000 });
  const q = useQuery({ queryKey: ['complaints'], queryFn: residentService.listComplaints });

  const createMut = useMutation({
    mutationFn: residentService.createComplaint,
    onSuccess: () => {
      toast.success('Complaint submitted. The hostel team has been notified.');
      setCategory('');
      setPriority('MEDIUM');
      setTitle('');
      setDescription('');
      setPhotoCount(0);
      setErrors({});
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const complaints = useMemo(() => q.data?.complaints || [], [q.data]);

  const counts = useMemo(() => {
    const c = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 };
    complaints.forEach((item) => {
      c[normalizeStatus(item.status)] += 1;
    });
    return c;
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    if (statusFilter === 'ALL') return complaints;
    return complaints.filter((item) => normalizeStatus(item.status) === statusFilter);
  }, [complaints, statusFilter]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!category) nextErrors.category = 'Please select a category';
    if (title.trim().length < 5) nextErrors.title = 'Title must be at least 5 characters';
    if (description.trim().length < 20)
      nextErrors.description = 'Description must be at least 20 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    createMut.mutate({
      category,
      priority,
      title: title.trim(),
      description: description.trim(),
    });
  };

  const getStatusMeta = (status) => {
    const norm = normalizeStatus(status);
    if (norm === 'IN_PROGRESS') {
      return {
        label: 'In Progress',
        Icon: RefreshCw,
        cls: 'bg-[#E6F7F2] text-[#006A62]',
        style: undefined,
      };
    }
    if (norm === 'RESOLVED') {
      return {
        label: 'Resolved',
        Icon: CheckCircle2,
        cls: 'bg-[#F4F8F6] text-[#52655F] border border-[#DEE5E1]',
        style: undefined,
      };
    }
    return {
      label: 'Open',
      Icon: Clock,
      cls: '',
      style: { backgroundColor: '#FFF4DB', color: '#79510E' },
    };
  };

  const formatPriority = (p) => {
    const s = String(p || 'MEDIUM').toUpperCase();
    if (s === 'LOW') return 'Low';
    if (s === 'HIGH' || s === 'URGENT') return 'High';
    return 'Medium';
  };

  if (q.isLoading || stayQ.isLoading) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <PageSkeleton rows={4} />
      </div>
    );
  }

  if (
    stayQ.data?.activeStayDetails?.eliteEnabled === false ||
    q.error?.response?.data?.code === 'ELITE_PLAN_REQUIRED'
  ) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-xl font-semibold text-[#06281F]">
            Complaints &amp; requests require Elite
          </h1>
          <p className="text-sm text-[#52655F] max-w-md mx-auto">
            {stayQ.data?.activeStayDetails?.myStayLockedMessage ||
              'Complaints and maintenance tracking are available only for hostels on the Elite plan.'}
          </p>
          <Link
            to="/my-stay"
            className="inline-flex items-center justify-center min-h-11 px-5 rounded-full bg-[#006A62] text-white text-sm font-semibold hover:bg-[#06281F] transition"
          >
            Back to My Stay
          </Link>
        </div>
      </div>
    );
  }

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
                onClick={() => navigate('/my-stay')}
                aria-label="Back to My Stay"
                className="w-12 h-12 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">
                  Complaints
                </h1>
                <p className="text-xs text-[#ABCEC0] truncate">Raise and track hostel service requests</p>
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
          {/* LEFT COLUMN: Summary + Collapsible Form */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
            {/* A) Summary Strip */}
            <section
              aria-label="Complaint summary"
              className="bg-white border border-[#DEE5E1] rounded-3xl p-4 grid grid-cols-3 divide-x divide-[#DEE5E1] shadow-sm"
            >
              <div className="flex flex-col items-center justify-center gap-0.5 px-2">
                <span className="font-semibold text-lg text-[#06281F] tabular-nums">
                  {counts.OPEN}
                </span>
                <span className="text-xs text-[#52655F]">Open</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-0.5 px-2">
                <span className="font-semibold text-lg text-[#06281F] tabular-nums">
                  {counts.IN_PROGRESS}
                </span>
                <span className="text-xs text-[#52655F]">In Progress</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-0.5 px-2">
                <span className="font-semibold text-lg text-[#06281F] tabular-nums">
                  {counts.RESOLVED}
                </span>
                <span className="text-xs text-[#52655F]">Resolved</span>
              </div>
            </section>

            {/* B) Raise New Complaint Card */}
            <section
              aria-labelledby="raise-complaint-heading"
              className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col gap-4"
            >
              <button
                type="button"
                aria-expanded={formOpen}
                onClick={() => setFormOpen((v) => !v)}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#E6F7F2] flex items-center justify-center text-[#006A62] shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <h2
                    id="raise-complaint-heading"
                    className="font-headline font-semibold text-base text-[#06281F] truncate"
                  >
                    Raise New Complaint
                  </h2>
                </div>
                {formOpen ? (
                  <ChevronUp className="w-5 h-5 text-[#52655F] shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#52655F] shrink-0" />
                )}
              </button>

              {formOpen && (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                  {/* 1. Category* */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[#06281F]">
                      Category <span className="text-[#B42318]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setCategorySheetOpen(true)}
                      className="w-full min-h-12 px-3.5 rounded-2xl border border-[#DEE5E1] bg-white flex items-center justify-between gap-2 text-left hover:border-[#006A62] transition cursor-pointer"
                    >
                      <span
                        className={`text-sm truncate ${
                          category ? 'text-[#06281F]' : 'text-[#52655F]'
                        }`}
                      >
                        {category || 'Select category'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#52655F] shrink-0" />
                    </button>
                    {errors.category && (
                      <p className="text-xs text-[#B42318]">{errors.category}</p>
                    )}
                  </div>

                  {/* 2. Priority* */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#06281F]">
                      Priority <span className="text-[#B42318]">*</span>
                    </span>
                    <div role="radiogroup" aria-label="Complaint priority" className="grid grid-cols-3 gap-2">
                      {PRIORITY_OPTIONS.map((opt) => {
                        const active = priority === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setPriority(opt.key)}
                            className={`min-h-11 rounded-2xl text-sm font-medium transition cursor-pointer ${
                              active
                                ? 'bg-[#006A62] text-white'
                                : 'border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#E6F7F2]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[#52655F]">
                      Use High only for safety, water or power outages.
                    </p>
                  </div>

                  {/* 3. Title* */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="cmp-title" className="text-xs font-medium text-[#06281F]">
                        Title <span className="text-[#B42318]">*</span>
                      </label>
                      <span className="text-xs text-[#52655F] tabular-nums">
                        {title.length}/60
                      </span>
                    </div>
                    <input
                      id="cmp-title"
                      type="text"
                      maxLength={60}
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        if (e.target.value.trim().length >= 5) {
                          setErrors((prev) => ({ ...prev, title: undefined }));
                        }
                      }}
                      placeholder="e.g. Wi-Fi not working in my room"
                      className="w-full min-h-12 px-3.5 rounded-2xl border border-[#DEE5E1] bg-white text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:outline-none"
                    />
                    {errors.title && <p className="text-xs text-[#B42318]">{errors.title}</p>}
                  </div>

                  {/* 4. Description* */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="cmp-desc" className="text-xs font-medium text-[#06281F]">
                        Description <span className="text-[#B42318]">*</span>
                      </label>
                      <span className="text-xs text-[#52655F] tabular-nums">
                        {description.length}/500
                      </span>
                    </div>
                    <textarea
                      id="cmp-desc"
                      rows={4}
                      maxLength={500}
                      value={description}
                      onChange={(e) => {
                        setDescription(e.target.value);
                        if (e.target.value.trim().length >= 20) {
                          setErrors((prev) => ({ ...prev, description: undefined }));
                        }
                      }}
                      placeholder="Describe what's happening, when it started and where in your room/hostel."
                      className="w-full min-h-[120px] px-3.5 py-3 rounded-2xl border border-[#DEE5E1] bg-white text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:outline-none resize-none"
                    />
                    {errors.description && (
                      <p className="text-xs text-[#B42318]">{errors.description}</p>
                    )}
                  </div>

                  {/* 5. Attach Photos (optional) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#06281F]">
                        Attach photos (optional)
                      </span>
                      <span className="text-xs text-[#52655F] tabular-nums">{photoCount}/3</span>
                    </div>
                    <label className="w-full min-h-12 px-4 py-3 rounded-2xl border border-dashed border-[#DEE5E1] bg-[#F4F8F6] flex items-center justify-center gap-2 cursor-pointer hover:border-[#006A62] hover:bg-[#E6F7F2] transition">
                      <Camera className="w-4 h-4 text-[#006A62]" />
                      <span className="text-sm font-medium text-[#06281F]">Add up to 3 photos</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          setPhotoCount(Math.min((e.target.files || []).length, 3));
                        }}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={createMut.isPending}
                    className="w-full min-h-[52px] rounded-2xl bg-[#006A62] text-white font-semibold text-base flex items-center justify-center hover:bg-[#06281F] disabled:opacity-60 transition cursor-pointer"
                  >
                    {createMut.isPending ? 'Submitting...' : 'Submit Complaint'}
                  </button>
                </form>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Your Complaints */}
          <section className="lg:col-span-7 flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold text-[#06281F]">
              Your Complaints
            </h2>

            {/* Filter Chips */}
            <div
              role="tablist"
              aria-label="Filter complaints by status"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar"
            >
              {[
                { key: 'ALL', label: 'All' },
                { key: 'OPEN', label: 'Open' },
                { key: 'IN_PROGRESS', label: 'In Progress' },
                { key: 'RESOLVED', label: 'Resolved' },
              ].map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(chip.key)}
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

            {/* Ticket Cards */}
            {filteredComplaints.length === 0 ? (
              <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#006A62] mx-auto" />
                <h3 className="font-headline font-semibold text-base text-[#06281F]">
                  No complaints in this tab
                </h3>
                <p className="text-xs text-[#52655F]">
                  Raise a new complaint using the form whenever something needs attention.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {filteredComplaints.map((c) => {
                  const meta = getStatusMeta(c.status);
                  const StatusIcon = meta.Icon;
                  return (
                    <article
                      key={c._id}
                      className="bg-white border border-[#DEE5E1] rounded-3xl p-4 shadow-sm flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-[#006A62] tabular-nums truncate">
                          {c.ticketNumber} · {c.category}
                        </span>
                        <span
                          style={meta.style}
                          className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 shrink-0 text-[11px] font-medium ${meta.cls}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <h3 className="font-headline font-semibold text-base text-[#06281F]">
                        {c.title}
                      </h3>

                      {c.description && (
                        <p className="text-sm text-[#52655F] line-clamp-2">{c.description}</p>
                      )}

                      <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-[#52655F] text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Flag className="w-3.5 h-3.5 text-[#006A62]" />
                          <span>{formatPriority(c.priority)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-[#006A62]" />
                          <span>Raised {formatDateIN(c.createdAt)}</span>
                        </span>
                        {c.resolvedAt && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62]" />
                            <span>Resolved {formatDateIN(c.resolvedAt)}</span>
                          </span>
                        )}
                      </div>

                      {c.resolutionNotes && (
                        <div className="rounded-2xl bg-[#E6F7F2] p-3 flex flex-col gap-1">
                          <p className="text-xs text-[#06281F]">
                            <span className="font-semibold">Hostel update:</span>{' '}
                            {c.resolutionNotes}
                          </p>
                        </div>
                      )}

                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setDetailTicket(c)}
                          className="min-h-9 px-2 font-headline font-semibold text-xs text-[#006A62] inline-flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <span>View details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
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
            className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3 max-h-[75vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                Select Category
              </h2>
              <button
                type="button"
                aria-label="Close category picker"
                onClick={() => setCategorySheetOpen(false)}
                className="w-10 h-10 rounded-full hover:bg-[#F4F8F6] flex items-center justify-center text-[#52655F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex flex-col gap-1 pr-1">
              {COMPLAINT_CATEGORIES.map(({ key, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setCategory(key);
                    setErrors((prev) => ({ ...prev, category: undefined }));
                    setCategorySheetOpen(false);
                  }}
                  className="min-h-12 px-3.5 rounded-2xl hover:bg-[#E6F7F2] flex items-center gap-3 text-left text-sm text-[#06281F] transition cursor-pointer"
                >
                  <Icon className="w-5 h-5 text-[#006A62]" />
                  <span>{key}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Ticket Detail Modal */}
      {detailTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-4"
          onClick={() => setDetailTicket(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[#006A62]">
                  {detailTicket.ticketNumber} · {detailTicket.category}
                </span>
                <h3 className="font-headline font-semibold text-lg text-[#06281F] mt-0.5">
                  {detailTicket.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setDetailTicket(null)}
                className="w-9 h-9 rounded-full hover:bg-[#F4F8F6] flex items-center justify-center text-[#52655F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#52655F]">{detailTicket.description}</p>
            <div className="flex items-center gap-4 text-xs text-[#52655F]">
              <span>Priority: {formatPriority(detailTicket.priority)}</span>
              <span>Raised: {formatDateIN(detailTicket.createdAt)}</span>
            </div>
            {detailTicket.resolutionNotes && (
              <div className="rounded-2xl bg-[#E6F7F2] p-3 text-xs text-[#06281F]">
                <strong>Hostel update:</strong> {detailTicket.resolutionNotes}
              </div>
            )}
            <button
              type="button"
              onClick={() => setDetailTicket(null)}
              className="w-full min-h-11 rounded-2xl bg-[#006A62] text-white font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ServiceRequestPage({ defaultType = 'LAUNDRY', pageTitle = 'Service Requests' }) {
  const queryClient = useQueryClient();
  const [serviceType, setServiceType] = useState(defaultType);
  const [title, setTitle] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('Morning 9 AM - 12 PM');
  const [notes, setNotes] = useState('');

  const q = useQuery({ queryKey: ['service-requests'], queryFn: residentService.listServiceRequests });
  const createMut = useMutation({
    mutationFn: residentService.createServiceRequest,
    onSuccess: () => {
      toast.success('Service request submitted!');
      setTitle('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['service-requests'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const requests = (q.data?.requests || []).filter(
    (r) => !defaultType || r.serviceType === defaultType || true
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
      <h1 className="font-heading text-2xl font-extrabold text-[#06281F] flex items-center gap-2">
        <Wrench className="w-6 h-6 text-[#008B80]" /> {pageTitle}
      </h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({ serviceType, title, preferredSlot, notes });
        }}
        className="hz-card p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          >
            <option value="LAUNDRY">Laundry</option>
            <option value="HOUSEKEEPING">Housekeeping</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="OTHER">Other</option>
          </select>
          <input
            required
            placeholder="Request title (e.g. Room deep clean)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            placeholder="Preferred slot"
            value={preferredSlot}
            onChange={(e) => setPreferredSlot(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <input
          placeholder="Additional notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer"
        >
          Submit Request
        </button>
      </form>

      <div className="space-y-3">
        {requests.map((r) => (
          <div key={r._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#008B80]">
                {r.requestNumber} • {r.serviceType}
              </div>
              <div className="font-heading font-bold text-sm text-[#06281F]">{r.title}</div>
              <div className="text-xs text-[#52655F]">
                {r.preferredSlot} {r.notes && `• ${r.notes}`}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">
              {r.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
