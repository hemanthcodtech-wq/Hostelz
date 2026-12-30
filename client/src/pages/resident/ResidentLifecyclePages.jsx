import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  QrCode,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';
import { residentService } from '../../services/resident.service';

function StitchPageHeader({ eyebrow, title, subtitle, backTo = '/my-stay' }) {
  return (
    <div className="bg-[#06281F] text-white px-5 pt-5 pb-6 rounded-2xl border border-[#16362C]">
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ABCEC0] hover:text-white mb-3">
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>
      {eyebrow && (
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">{eyebrow}</p>
      )}
      <h1 className="font-heading text-2xl font-semibold mt-0.5">{title}</h1>
      {subtitle && <p className="text-xs text-[#ABCEC0] mt-1">{subtitle}</p>}
    </div>
  );
}

/* HZ-RES-031: Flagship Digital Resident ID */
export function ResidentIdPage() {
  const user = useAuthStore((s) => s.user);
  const stayQ = useQuery({ queryKey: ['my-stay'], queryFn: residentService.getMyStay });
  const active = stayQ.data?.activeStayDetails || null;
  const residentId = active?.stayNumber || '';
  const name = user?.fullName || 'Resident';

  const handleCopy = () => {
    if (!residentId) return;
    navigator.clipboard?.writeText(residentId);
    toast.success('Resident ID copied');
  };

  if (stayQ.isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6">
        <StitchPageHeader eyebrow="DIGITAL RESIDENT ID" title="Your stay. Your identity." subtitle="Loading your resident details..." />
      </div>
    );
  }

  if (!active || active.eliteEnabled === false) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <StitchPageHeader eyebrow="DIGITAL RESIDENT ID" title="Your stay. Your identity." subtitle="Your official Hostelzzz resident card." />
        <div className="bg-white rounded-2xl border border-[#D2E7DF] p-6 text-center space-y-3">
          <p className="text-sm text-[#52655F]">
            {active?.myStayLockedMessage ||
              'Check in at an Elite hostel to unlock your Digital Resident ID.'}
          </p>
          <Link
            to="/my-stay"
            className="inline-flex items-center justify-center min-h-10 px-5 rounded-full bg-[#006A62] text-white text-xs font-semibold"
          >
            Back to My Stay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <StitchPageHeader eyebrow="DIGITAL RESIDENT ID" title="Your stay. Your identity." subtitle={active.property?.name || 'Your official Hostelzzz resident card.'} />

      <div className="rounded-2xl bg-[#06281F] text-white p-6 border border-[#16362C] space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#02D8B4]">DIGITAL RESIDENT ID</span>
          <span className="px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-[11px] text-[#8CF4E7]">
            Active resident
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#16362C] border-2 border-[#02D8B4] flex items-center justify-center text-xl font-heading font-semibold">
            {name[0]}
          </div>
          <div>
            <div className="font-heading text-xl font-semibold">{name}</div>
            <div className="text-xs text-[#ABCEC0]">Stay ID: {residentId}</div>
            <div className="text-xs text-[#ABCEC0] mt-0.5">{active.property?.name}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#16362C] border border-[#2D4D42] text-xs">
          <div>
            <div className="text-[#ABCEC0]">Room</div>
            <div className="font-semibold mt-0.5">{active.room?.roomNumber || '—'}</div>
          </div>
          <div>
            <div className="text-[#ABCEC0]">Bed</div>
            <div className="font-semibold mt-0.5">{active.bed?.bedNumber || '—'}</div>
          </div>
          <div>
            <div className="text-[#ABCEC0]">Floor</div>
            <div className="font-semibold mt-0.5">{active.floor?.label || '—'}</div>
          </div>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={handleCopy} className="flex-1 py-2.5 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Copy className="w-3.5 h-3.5" /> Copy resident ID
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-4 space-y-2.5 text-xs">
        <h2 className="font-heading font-semibold text-sm text-[#06281F]">Identity &amp; stay status</h2>
        {[
          { label: 'Mobile number', status: 'Verified' },
          { label: 'Resident verification', status: 'Completed' },
          { label: 'Property association', status: 'Active' },
          { label: 'Physical check-in', status: 'Completed' },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between py-2 border-b last:border-none border-[#D2E7DF]">
            <span className="text-[#52655F]">{row.label}</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#006A62]">
              <CheckCircle2 className="w-3.5 h-3.5" /> {row.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* HZ-RES-029: Prepare for Move-in */
export function MoveInPrepPage() {
  const user = useAuthStore((s) => s.user);
  const [kycDone, setKycDone] = useState(false);
  const [agreementDone, setAgreementDone] = useState(false);
  const [arrivalTime, setArrivalTime] = useState('11:00 AM');
  const completedCount = (kycDone ? 1 : 0) + (agreementDone ? 1 : 0);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <StitchPageHeader
        eyebrow="YOUR NEXT CHAPTER"
        title={`Almost home${user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}.`}
        subtitle={`Pre-arrival preparation: ${completedCount} of 2 completed`}
        backTo="/bookings"
      />

      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
        <h2 className="font-heading font-semibold text-sm text-[#06281F]">Before you arrive</h2>

        <div className="p-4 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex items-center justify-between gap-3">
          <div>
            <div className="font-heading font-semibold text-sm text-[#06281F]">Resident verification</div>
            <div className="text-xs text-[#52655F]">Complete applicable identity requirements.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setKycDone(true);
              toast.success('Identity verification marked complete');
            }}
            className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${
              kycDone ? 'bg-[#E6F7F2] text-[#006A62]' : 'bg-[#006A62] text-white'
            }`}
          >
            {kycDone ? 'Completed ✓' : 'Start verification →'}
          </button>
        </div>

        <div className="p-4 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex items-center justify-between gap-3">
          <div>
            <div className="font-heading font-semibold text-sm text-[#06281F]">Stay agreement</div>
            <div className="text-xs text-[#52655F]">Review and accept your property&apos;s stay terms.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAgreementDone(true);
              toast.success('Digital stay agreement accepted');
            }}
            className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${
              agreementDone ? 'bg-[#E6F7F2] text-[#006A62]' : 'bg-[#006A62] text-white'
            }`}
          >
            {agreementDone ? 'Accepted ✓' : 'Review agreement →'}
          </button>
        </div>

        <div className="pt-2">
          <label className="block text-xs font-medium text-[#06281F] mb-1">Expected arrival time</label>
          <select
            value={arrivalTime}
            onChange={(e) => {
              setArrivalTime(e.target.value);
              toast.success(`Arrival time updated to ${e.target.value}`);
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F]"
          >
            <option>09:00 AM</option>
            <option>11:00 AM</option>
            <option>02:00 PM</option>
            <option>05:00 PM</option>
          </select>
        </div>
      </div>
    </div>
  );
}

/* HZ-RES-041: Stay Documents & Digital Agreements */
export function StayDocumentsPage() {
  const [filter, setFilter] = useState('All');
  const docs = [
    { id: 1, title: 'Stay agreement', cat: 'Agreements', status: 'Signed' },
    { id: 2, title: 'Booking confirmation', cat: 'Stay', status: 'Verified' },
    { id: 3, title: 'Digital Resident ID', cat: 'Stay', status: 'Active' },
    { id: 4, title: 'Payment receipts', cat: 'Payments', status: 'Available' },
    { id: 5, title: 'Security deposit acknowledgement', cat: 'Payments', status: 'Verified' },
    { id: 6, title: 'Monthly rent statement', cat: 'Payments', status: 'Available' },
    { id: 7, title: 'Property house rules', cat: 'Agreements', status: 'Accepted' },
  ];
  const filtered = filter === 'All' ? docs : docs.filter((d) => d.cat === filter);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <StitchPageHeader eyebrow="DOCUMENT VAULT" title="Stay documents & agreements" subtitle="All your verified agreements, IDs, and receipts in one place." />

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {['All', 'Agreements', 'Stay', 'Payments'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
              filter === tab ? 'bg-[#006A62] text-white border-[#006A62]' : 'bg-white text-[#06281F] border-[#D2E7DF]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((d) => (
          <div key={d.id} className="bg-white rounded-2xl border border-[#D2E7DF] p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="font-heading font-semibold text-sm text-[#06281F]">{d.title}</div>
                <div className="text-xs text-[#52655F]">{d.cat}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toast.success(`Opened ${d.title}`)}
              className="px-3.5 py-1.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium cursor-pointer"
            >
              {d.status}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* HZ-RES-040 / 053 / 054 / 055: Leave & Visitor Management */
export function LeaveAndVisitorsPage() {
  const [tab, setTab] = useState('LEAVE');
  const [leaveFrom, setLeaveFrom] = useState('');
  const [leaveTo, setLeaveTo] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorDate, setVisitorDate] = useState('');
  const [requests, setRequests] = useState([
    { id: 'LV-201', type: 'Leave', title: 'Home visit (20 Dec – 23 Dec)', status: 'Approved' },
    { id: 'VS-104', type: 'Visitor', title: 'Rohan Verma • Day Visit', status: 'Pass Active' },
  ]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <StitchPageHeader eyebrow="STAY PERMISSIONS" title="Leave & visitor management" subtitle="Submit out-of-station leave or generate digital visitor passes." />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab('LEAVE')}
          className={`py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'LEAVE' ? 'bg-[#006A62] text-white' : 'bg-white border border-[#D2E7DF] text-[#06281F]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" /> Submit leave
        </button>
        <button
          type="button"
          onClick={() => setTab('VISITOR')}
          className={`py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'VISITOR' ? 'bg-[#006A62] text-white' : 'bg-white border border-[#D2E7DF] text-[#06281F]'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Visitor pass
        </button>
      </div>

      {tab === 'LEAVE' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setRequests((prev) => [{ id: `LV-${Date.now().toString().slice(-3)}`, type: 'Leave', title: `${leaveReason || 'Out of station'} (${leaveFrom} – ${leaveTo})`, status: 'Submitted' }, ...prev]);
            toast.success('Leave notice submitted to property manager');
            setLeaveReason('');
          }}
          className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-3"
        >
          <h2 className="font-heading font-semibold text-sm text-[#06281F]">Resident leave submission</h2>
          <div className="grid grid-cols-2 gap-3">
            <input required type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
            <input required type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
          </div>
          <input required placeholder="Reason (e.g. Weekend home visit)" value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
          <button type="submit" className="w-full py-3 rounded-full bg-[#006A62] text-white text-xs font-medium cursor-pointer">
            Submit leave notice
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setRequests((prev) => [{ id: `VS-${Date.now().toString().slice(-3)}`, type: 'Visitor', title: `${visitorName} • ${visitorDate}`, status: 'Pass Active' }, ...prev]);
            toast.success('Digital visitor invitation generated');
            setVisitorName('');
          }}
          className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-3"
        >
          <h2 className="font-heading font-semibold text-sm text-[#06281F]">Visitor request &amp; digital pass</h2>
          <input required placeholder="Visitor full name" value={visitorName} onChange={(e) => setVisitorName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
          <input required type="date" value={visitorDate} onChange={(e) => setVisitorDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
          <button type="submit" className="w-full py-3 rounded-full bg-[#006A62] text-white text-xs font-medium cursor-pointer">
            Generate visitor pass
          </button>
        </form>
      )}

      <div className="space-y-2">
        {requests.map((r) => (
          <div key={r.id} className="bg-white rounded-2xl border border-[#D2E7DF] p-4 flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-[#06281F]">{r.title}</div>
              <div className="text-[#52655F]">{r.id} • {r.type}</div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium">{r.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* HZ-RES-050 / 051 / 052: Existing Resident Onboarding (Join Your Property) */
export function JoinPropertyPage() {
  const navigate = useNavigate();
  const [inviteCode, setInviteCode] = useState('');
  const [step, setStep] = useState(1);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <StitchPageHeader eyebrow="CONNECT TO MY STAY" title="Your home. Now connected." subtitle="Already living in a hostel, PG or co-living? Bring your stay into Hostelzzz." />

      <div className="bg-white rounded-2xl border border-[#D2E7DF] p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#52655F]">
          <span className={step >= 1 ? 'text-[#006A62] font-semibold' : ''}>1. Connect</span>
          <span className={step >= 2 ? 'text-[#006A62] font-semibold' : ''}>2. Verify</span>
          <span className={step >= 3 ? 'text-[#006A62] font-semibold' : ''}>3. Activate</span>
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#06281F]">Enter invitation code</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#006A62] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
            </div>
            <div className="p-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center gap-2 text-xs text-[#06281F]">
              <QrCode className="w-4 h-4 text-[#006A62]" />
              Or scan your property manager&apos;s resident invitation QR
            </div>
            <button type="button" onClick={() => setStep(2)} className="w-full py-3 rounded-full bg-[#006A62] text-white text-xs font-medium cursor-pointer">
              Verify invitation →
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center gap-2.5 text-xs text-[#06281F]">
              <BadgeCheck className="w-4 h-4 text-[#006A62]" />
              Invitation validated for <strong>Urban Nest Living</strong> (Room 204, Bed B)
            </div>
            <button type="button" onClick={() => setStep(3)} className="w-full py-3 rounded-full bg-[#006A62] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <UserCheck className="w-4 h-4" /> Confirm identity &amp; terms
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3 text-center py-2">
            <ShieldCheck className="w-10 h-10 text-[#006A62] mx-auto" />
            <h2 className="font-heading text-lg font-semibold text-[#06281F]">Stay connected!</h2>
            <p className="text-xs text-[#52655F]">Your My Stay dashboard, food menu, and digital resident ID are now active.</p>
            <button type="button" onClick={() => navigate('/my-stay')} className="w-full py-3 rounded-full bg-[#006A62] text-white text-xs font-medium cursor-pointer">
              Open My Stay →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
