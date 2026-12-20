import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MessageSquareWarning, Wrench } from 'lucide-react';
import { residentService } from '../../services/resident.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, getErrorMessage } from '../../utils/format';

const CATEGORIES = ['Electrical', 'Plumbing', 'Wi-Fi', 'Cleaning', 'Food', 'Laundry', 'Furniture', 'Security', 'Other'];

export function ComplaintsPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('Wi-Fi');
  const [priority, setPriority] = useState('MEDIUM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const q = useQuery({ queryKey: ['complaints'], queryFn: residentService.listComplaints });
  const createMut = useMutation({
    mutationFn: residentService.createComplaint,
    onSuccess: () => {
      toast.success('Complaint submitted to property team');
      setTitle('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <div className="max-w-4xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  const complaints = q.data?.complaints || [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#06281F]">Complaints & Issue Tracker</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate({ category, priority, title, description });
        }}
        className="hz-card p-5 space-y-3"
      >
        <h2 className="font-heading font-bold text-base flex items-center gap-2">
          <MessageSquareWarning className="w-5 h-5 text-[#008B80]" /> Raise New Complaint
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
            {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => <option key={p} value={p}>{p} Priority</option>)}
          </select>
          <input required placeholder="Short Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <textarea required rows={3} placeholder="Describe the issue..." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" disabled={createMut.isPending} className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          Submit Complaint
        </button>
      </form>

      <div className="space-y-3">
        {complaints.map((c) => (
          <div key={c._id} className="hz-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#008B80]">{c.ticketNumber} • {c.category}</span>
                <h3 className="font-heading font-bold text-base text-[#06281F]">{c.title}</h3>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">
                {c.status}
              </span>
            </div>
            <p className="text-xs text-[#52655F]">{c.description}</p>
            {c.resolutionNotes && (
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-xs text-[#06281F]">
                <strong>Resolution:</strong> {c.resolutionNotes}
              </div>
            )}
            <div className="text-[11px] text-[#52655F]">Created {formatDateIN(c.createdAt)}</div>
          </div>
        ))}
      </div>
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

  const requests = (q.data?.requests || []).filter((r) => !defaultType || r.serviceType === defaultType || true);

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
          <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
            <option value="LAUNDRY">Laundry</option>
            <option value="HOUSEKEEPING">Housekeeping</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="OTHER">Other</option>
          </select>
          <input required placeholder="Request title (e.g. Room deep clean)" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
          <input placeholder="Preferred slot" value={preferredSlot} onChange={(e) => setPreferredSlot(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
        </div>
        <input placeholder="Additional notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm" />
        <button type="submit" className="px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-xs font-bold cursor-pointer">
          Submit Request
        </button>
      </form>

      <div className="space-y-3">
        {requests.map((r) => (
          <div key={r._id} className="hz-card p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-[#008B80]">{r.requestNumber} • {r.serviceType}</div>
              <div className="font-heading font-bold text-sm text-[#06281F]">{r.title}</div>
              <div className="text-xs text-[#52655F]">{r.preferredSlot} {r.notes && `• ${r.notes}`}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-bold">{r.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
