import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Ban,
  Bell,
  BellOff,
  BookOpen,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Clock,
  Compass,
  EyeOff,
  FileText,
  Film,
  Flag,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  MoreVertical,
  Mountain,
  Music,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  SquarePen,
  Trophy,
  Upload,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  UserSearch,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/useAuthStore';

const INITIAL_MEMBERS = [
  { id: 'u-arjun', name: 'Arjun Kumar', room: 'Room 204', role: 'Connected', initials: 'AK', active: true },
  { id: 'u-priya', name: 'Priya Reddy', room: 'Room 108', role: 'Connected', initials: 'PR', active: true },
  { id: 'u-rahul', name: 'Rahul Verma', room: 'Room 302', role: 'Connected', initials: 'RV', active: true },
  { id: 'u-sneha', name: 'Sneha Nair', room: 'Room 205', role: 'Connected', initials: 'SN', active: false },
  { id: 'u-kiran', name: 'Kiran Patel', room: 'Room 301', role: 'Connected', initials: 'KP', active: true },
  { id: 'u-neha', name: 'Neha Sharma', room: 'Room 102', role: 'Connected', initials: 'NS', active: true },
  { id: 'u-rohan', name: 'Rohan Sharma', room: 'Room 401', role: 'Connected', initials: 'RS', active: false },
];

const INITIAL_POLLS = [
  {
    id: 'poll-cricket',
    threadId: 'lakeview-community',
    question: 'What time should we play cricket tomorrow?',
    subtitle: 'Lakeview Community • Active poll',
    multiple: false,
    anonymous: false,
    closed: false,
    totalVoters: 22,
    myVotes: ['opt-7am'],
    options: [
      { id: 'opt-6am', label: '6:00 AM', votes: 4 },
      { id: 'opt-7am', label: '7:00 AM', votes: 15 },
      { id: 'opt-8am', label: '8:00 AM', votes: 3 },
    ],
  },
  {
    id: 'poll-movie',
    threadId: 'avengers-group',
    question: 'Which showtime works for everyone?',
    subtitle: 'Avengers Movie Plan • 11 members',
    multiple: false,
    anonymous: false,
    closed: false,
    totalVoters: 10,
    myVotes: ['opt-sat'],
    options: [
      { id: 'opt-fri', label: 'Fri, 25 Dec • 7:20 PM', votes: 2 },
      { id: 'opt-sat', label: 'Sat, 26 Dec • 4:00 PM', votes: 6 },
      { id: 'opt-sun', label: 'Sun, 27 Dec • 6:30 PM', votes: 2 },
    ],
  },
];

const INITIAL_THREADS = [
  {
    id: 'lakeview-community',
    type: 'COMMUNITY',
    title: 'Lakeview Community',
    subtitle: 'Official Hostel Community • 78 residents',
    badge: 'Verified',
    unread: 2,
    pinned: true,
    membersCount: 78,
    description: 'Meet your fellow residents, share everyday updates, organize activities and make your stay feel like home.',
    lastTime: '10:15 AM',
    messages: [
      { id: 'm1', senderId: 'u-arjun', senderName: 'Arjun Kumar', body: 'Hey everyone! Who is up for cricket at the turf tomorrow morning?', time: '09:42 AM' },
      { id: 'm2', senderId: 'u-priya', senderName: 'Priya Reddy', body: 'I’m in! Let’s create a poll and decide the timing.', time: '09:48 AM' },
      { id: 'm3', senderId: 'u-rahul', senderName: 'Rahul Verma', body: '7 AM works best for me. I will bring the bat and tennis balls.', time: '10:15 AM' },
    ],
  },
  {
    id: 'avengers-group',
    type: 'GROUP',
    title: 'Avengers Movie Plan',
    subtitle: 'Weekend movie outing • 11 members',
    unread: 1,
    pinned: false,
    membersCount: 11,
    description: 'Movie nights, weekend plans, good food and great company. Created through Lakeview Hostel Connect.',
    lastTime: 'Yesterday',
    messages: [
      { id: 'g1', senderId: 'u-sneha', senderName: 'Sneha Nair', body: 'Saturday afternoon show has good seats left in row H!', time: '06:20 PM' },
      { id: 'g2', senderId: 'me', senderName: 'You', body: 'Let’s lock it in once everyone votes on the poll.', time: '06:25 PM' },
    ],
  },
  {
    id: 'dm-arjun',
    type: 'DIRECT',
    title: 'Arjun Kumar',
    subtitle: 'Room 204 • Online',
    unread: 0,
    pinned: false,
    membersCount: 2,
    lastTime: '11:02 AM',
    messages: [
      { id: 'd1', senderId: 'u-arjun', senderName: 'Arjun Kumar', body: 'Hey! Are you joining dinner today? It’s paneer curry.', time: '10:55 AM' },
      { id: 'd2', senderId: 'me', senderName: 'You', body: 'Yep, already marked YES in Meal RSVP!', time: '11:02 AM' },
    ],
  },
  {
    id: 'dm-priya',
    type: 'DIRECT',
    title: 'Priya Reddy',
    subtitle: 'Room 108',
    unread: 0,
    pinned: false,
    membersCount: 2,
    lastTime: 'Mon',
    messages: [
      { id: 'd3', senderId: 'u-priya', senderName: 'Priya Reddy', body: 'Thanks for sharing the Wi-Fi speed tip earlier!', time: 'Mon' },
    ],
  },
];

export default function CommunityPage() {
  const user = useAuthStore((s) => s.user);
  const myName = user?.fullName || 'Aarav Mehta';
  const { setHideMobileNav } = useOutletContext() || {};

  // View state mirrors all Stitch HZ-CON screens (001–017)
  const [view, setView] = useState('LIST');

  useEffect(() => {
    setHideMobileNav?.(view !== 'LIST');
    return () => setHideMobileNav?.(false);
  }, [view, setHideMobileNav]);
  const [noActiveStay] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('stay') === 'none'
  );
  const [newResidentMode, setNewResidentMode] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('state') === 'new'
  );
  const [eligibilityState, setEligibilityState] = useState('empty'); // 'empty' | 'loading' | 'error'
  const [filterTab, setFilterTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [threads, setThreads] = useState(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState('lakeview-community');
  const [polls, setPolls] = useState(INITIAL_POLLS);
  const [activePollId, setActivePollId] = useState('poll-cricket');
  const [draft, setDraft] = useState('');
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [connectionsCount, setConnectionsCount] = useState(15);
  const [pendingCount, setPendingCount] = useState(10);
  const [joinedCommunity, setJoinedCommunity] = useState(false);
  const [requests, setRequests] = useState([
    { id: 'req-rahul', name: 'Rahul Varma', hostel: 'Lakeview Hostel', initials: 'RV' },
    { id: 'req-sneha', name: 'Sneha Nair', hostel: 'Lakeview Hostel', initials: 'SN' },
  ]);
  const [sentCount, setSentCount] = useState(5);
  const [sentRequests, setSentRequests] = useState([
    { id: 'u-dev', name: 'Dev Sharma', hostel: 'Lakeview Hostel', initials: 'DS' },
  ]);
  const [requestsTab, setRequestsTab] = useState('received');
  const [requestsSearch, setRequestsSearch] = useState('');
  const [requestsPrevView, setRequestsPrevView] = useState('LIST');
  const [cancelRequestTarget, setCancelRequestTarget] = useState(null);
  const [requestsFeedback, setRequestsFeedback] = useState(null);

  // My Connections state (HZ-CON-005)
  const [myConnectionsList, setMyConnectionsList] = useState([
    { id: 'u-arjun', name: 'Arjun Kumar', hostel: 'Lakeview Hostel', initials: 'AK', recent: true },
    { id: 'u-priya', name: 'Priya Reddy', hostel: 'Lakeview Hostel', initials: 'PR', recent: false },
  ]);
  const [connectionsSearch, setConnectionsSearch] = useState('');
  const [connectionsFilter, setConnectionsFilter] = useState('all');
  const [connectionsPrevView, setConnectionsPrevView] = useState('LIST');
  const [connectionsMenuId, setConnectionsMenuId] = useState(null);
  const [removeConnectionTarget, setRemoveConnectionTarget] = useState(null);
  const [connectionsFeedback, setConnectionsFeedback] = useState(null);

  const openConnectionsView = (fromView = view) => {
    setConnectionsPrevView(fromView);
    setConnectionsSearch('');
    setConnectionsFilter('all');
    setConnectionsMenuId(null);
    setRemoveConnectionTarget(null);
    setConnectionsFeedback(null);
    setView('CONNECTIONS');
  };

  // Social Privacy & Safety state (HZ-CON-015)
  const [privacyPrefs, setPrivacyPrefs] = useState({
    discoverable: false,
    showBio: false,
    showInterests: false,
    showPhoto: false,
  });
  const [privacyStatus, setPrivacyStatus] = useState(null); // null | 'saving' | 'saved'
  const [privacyPrevView, setPrivacyPrevView] = useState('LIST');

  const openPrivacyView = (fromView = view) => {
    setPrivacyPrevView(fromView);
    setPrivacyStatus(null);
    setView('PRIVACY');
  };

  const togglePrivacyPref = (key) => {
    if (privacyStatus === 'saving') return;
    setPrivacyStatus('saving');
    window.setTimeout(() => {
      setPrivacyPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
      setPrivacyStatus('saved');
    }, 250);
  };

  // Report & Block Resident state (HZ-CON-016)
  const [rbTarget, setRbTarget] = useState({ id: 'selected-resident', name: 'Selected Resident' });
  const [rbTab, setRbTab] = useState('report'); // 'report' | 'block'
  const [rbPrevView, setRbPrevView] = useState('PRIVACY');
  const [rbReason, setRbReason] = useState('');
  const [rbValidation, setRbValidation] = useState(false);
  const [rbDetails, setRbDetails] = useState('');
  const [rbFileName, setRbFileName] = useState('No file selected');
  const [rbReportSubmitted, setRbReportSubmitted] = useState(false);
  const [rbBlockModalOpen, setRbBlockModalOpen] = useState(false);
  const [rbBlockSubmitted, setRbBlockSubmitted] = useState(false);

  const openReportBlockView = (person, mode = 'report', fromView = view) => {
    setRbTarget({ id: person?.id || 'selected-resident', name: person?.name || 'Selected Resident' });
    setRbTab(mode);
    setRbPrevView(fromView);
    setRbReason('');
    setRbValidation(false);
    setRbDetails('');
    setRbFileName('No file selected');
    setRbReportSubmitted(false);
    setRbBlockModalOpen(false);
    setRbBlockSubmitted(false);
    setView('REPORT_BLOCK');
  };

  const openRequestsView = (tab = 'received', fromView = view) => {
    setRequestsTab(tab);
    setRequestsPrevView(fromView);
    setRequestsSearch('');
    setRequestsFeedback(null);
    setCancelRequestTarget(null);
    setView('REQUESTS');
  };

  // Create Group state (HZ-CON-009 & HZ-CON-010)
  const [selectedMemberIds, setSelectedMemberIds] = useState(['u-arjun', 'u-priya', 'u-rahul']);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [prevSelectedBackup, setPrevSelectedBackup] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [isPrivateGroup] = useState(true);
  const [membersCanInvite, setMembersCanInvite] = useState(false);
  const [membersCanPoll, setMembersCanPoll] = useState(true);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [permSheetOpen, setPermSheetOpen] = useState(false);
  const [communityMemberSearch, setCommunityMemberSearch] = useState('');
  const [sentConnectIds, setSentConnectIds] = useState([]);
  const [discoverSearch, setDiscoverSearch] = useState('');
  const [discoverFilter, setDiscoverFilter] = useState('ALL');

  // Resident Social Profile state (HZ-CON-003)
  const [activeProfileResident, setActiveProfileResident] = useState({
    id: 'u-dev',
    name: 'Dev Sharma',
    initials: 'DS',
    hostel: 'Lakeview Hostel · Kondapur',
    bio: 'Always up for a game or a good movie.',
    interests: ['Cricket', 'Movies'],
    status: 'not_connected',
  });
  const [profilePrevView, setProfilePrevView] = useState('DISCOVER');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [safetyModalMode, setSafetyModalMode] = useState(null); // null | 'report' | 'block'
  const [reportReason, setReportReason] = useState('inappropriate');
  const [blockedResidentIds, setBlockedResidentIds] = useState([]);
  const [profileSending, setProfileSending] = useState(false);
  const [profileConnectError, setProfileConnectError] = useState(false);
  const [profileConnectionStates, setProfileConnectionStates] = useState({});

  const openResidentProfile = (person, fromView = view) => {
    setActiveProfileResident({
      id: person.id,
      name: person.name,
      initials: person.initials || person.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase(),
      hostel: person.hostel || 'Lakeview Hostel · Kondapur',
      bio: person.bio || 'Happy to connect with fellow residents at Lakeview Hostel.',
      interests: person.interests || ['Community'],
      status: person.status || 'not_connected',
    });
    setProfilePrevView(fromView);
    setProfileMenuOpen(false);
    setProfileConnectError(false);
    setSafetyModalMode(null);
    setView('RESIDENT_PROFILE');
  };

  // Create Poll state (HZ-CON-013 / CN-POLL-01)
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollMultiple, setPollMultiple] = useState(false);
  const [pollAnonymous, setPollAnonymous] = useState(false);
  const [pollEnds, setPollEnds] = useState('No end time');
  const [expirySheetOpen, setExpirySheetOpen] = useState(false);
  const [discardPollOpen, setDiscardPollOpen] = useState(false);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0],
    [threads, activeThreadId]
  );
  const activePoll = useMemo(
    () => polls.find((p) => p.id === activePollId) || polls[0],
    [polls, activePollId]
  );
  const threadPolls = useMemo(
    () => polls.filter((p) => p.threadId === activeThread?.id),
    [polls, activeThread]
  );

  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      const matchTab =
        filterTab === 'ALL' ||
        (filterTab === 'GROUP' ? t.type === 'GROUP' || t.type === 'COMMUNITY' : t.type === filterTab);
      const matchSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
      return matchTab && matchSearch;
    });
  }, [threads, filterTab, searchQuery]);

  const handleAcceptRequest = (req) => {
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
    setConnectionsCount((c) => c + 1);
    setPendingCount((c) => Math.max(0, c - 1));
    toast.success(`You are now connected with ${req.name}!`);
  };

  const handleDeclineRequest = (req) => {
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
    setPendingCount((c) => Math.max(0, c - 1));
    toast.info(`Declined request from ${req.name}`);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!draft.trim() || !activeThread) return;
    const msg = {
      id: `msg-${Date.now()}`,
      senderId: 'me',
      senderName: myName,
      body: draft.trim(),
      time: 'Just now',
    };
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [...t.messages, msg], lastTime: 'Just now', unread: 0 }
          : t
      )
    );
    setDraft('');
  };

  const handleVote = (pollId, optionId) => {
    setPolls((prev) =>
      prev.map((p) => {
        if (p.id !== pollId || p.closed) return p;
        const already = p.myVotes.includes(optionId);
        let nextVotes;
        let nextOpts = p.options.map((o) => ({ ...o }));
        if (p.multiple) {
          if (already) {
            nextVotes = p.myVotes.filter((id) => id !== optionId);
            nextOpts = nextOpts.map((o) => (o.id === optionId ? { ...o, votes: Math.max(0, o.votes - 1) } : o));
          } else {
            nextVotes = [...p.myVotes, optionId];
            nextOpts = nextOpts.map((o) => (o.id === optionId ? { ...o, votes: o.votes + 1 } : o));
          }
        } else {
          if (already) return p;
          nextOpts = nextOpts.map((o) => {
            if (p.myVotes.includes(o.id)) return { ...o, votes: Math.max(0, o.votes - 1) };
            if (o.id === optionId) return { ...o, votes: o.votes + 1 };
            return o;
          });
          nextVotes = [optionId];
        }
        return { ...p, options: nextOpts, myVotes: nextVotes };
      })
    );
    toast.success('Vote recorded!');
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    const title = groupName.trim() || 'New Resident Group';
    const newThread = {
      id: `grp-${Date.now()}`,
      type: 'GROUP',
      title,
      subtitle: `${groupDesc.trim() || 'Hostel Connect group'} • ${selectedMemberIds.length + 1} members`,
      unread: 0,
      pinned: false,
      membersCount: selectedMemberIds.length + 1,
      description: groupDesc.trim() || 'Created with Hostelzzz Connect.',
      lastTime: 'Just now',
      messages: [
        {
          id: `gm-${Date.now()}`,
          senderId: 'me',
          senderName: myName,
          body: `Created "${title}" with ${selectedMemberIds.length} residents!`,
          time: 'Just now',
        },
      ],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setGroupName('');
    setGroupDesc('');
    setView('CHAT');
    toast.success(`Group "${title}" created!`);
  };

  const handleCreatePoll = (e) => {
    e.preventDefault();
    const q = pollQuestion.trim();
    const validOpts = pollOptions.map((s) => s.trim()).filter(Boolean);
    if (!q || validOpts.length < 2) {
      toast.error('Enter a question and at least 2 options.');
      return;
    }
    const newPoll = {
      id: `poll-${Date.now()}`,
      threadId: activeThread.id,
      question: q,
      subtitle: `${activeThread.title} • Active poll`,
      multiple: pollMultiple,
      anonymous: pollAnonymous,
      closed: false,
      totalVoters: 1,
      myVotes: [],
      options: validOpts.map((label, idx) => ({ id: `opt-${idx}-${Date.now()}`, label, votes: 0 })),
    };
    setPolls((prev) => [newPoll, ...prev]);
    setActivePollId(newPoll.id);
    setPollQuestion('');
    setPollOptions(['', '']);
    setView('POLL_DETAIL');
    toast.success('Poll published to chat!');
  };

  const openThread = (id) => {
    setActiveThreadId(id);
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)));
    setView('CHAT');
  };

  const toggleMember = (id) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const renderPollCard = (poll) => {
    const totalVotes = Math.max(1, poll.options.reduce((sum, o) => sum + o.votes, 0));
    const hasVoted = poll.myVotes.length > 0;
    return (
      <article
        key={poll.id}
        className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
      >
        {/* Poll Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#006A62] min-w-0">
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[11px] font-medium uppercase tracking-wider truncate">
              {poll.closed ? 'Closed poll' : 'Community poll'}
            </span>
          </div>
          <span className="text-[11px] font-medium bg-[#E6F7F2] text-[#006A62] rounded-full px-2.5 py-0.5 shrink-0">
            {poll.closed ? 'Closed' : 'Open'}
          </span>
        </div>

        {/* Poll Question */}
        <div className="space-y-0.5">
          <h4 className="font-headline font-semibold text-sm sm:text-base text-[#06281F] leading-snug">
            {poll.question}
          </h4>
          <p className="text-xs text-[#52655F]">
            {poll.multiple ? 'Select one or more options.' : 'Choose one option.'}
          </p>
        </div>

        {/* Poll Options with Progress Bars */}
        <div className="flex flex-col gap-2">
          {poll.options.map((opt) => {
            const pct = Math.round((opt.votes / totalVotes) * 100);
            const selected = poll.myVotes.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => handleVote(poll.id, opt.id)}
                className={`w-full rounded-xl p-3 flex flex-col gap-2 text-left transition cursor-pointer ${
                  selected
                    ? 'bg-[#E6F7F2] border-2 border-[#008B80]'
                    : 'bg-white border border-[#DEE5E1] hover:border-[#008B80]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    {selected ? (
                      <CheckCircle2 className="w-4 h-4 text-[#006A62] shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border-2 border-[#DEE5E1] shrink-0" aria-hidden="true" />
                    )}
                    <span className={`text-xs sm:text-sm ${selected ? 'font-headline font-semibold text-[#06281F]' : 'font-medium text-[#06281F]'}`}>
                      {opt.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs">
                    <span className="text-[#52655F] tabular-nums">{opt.votes} vote{opt.votes === 1 ? '' : 's'}</span>
                    <span className="font-headline font-semibold text-[#06281F] tabular-nums">{pct}%</span>
                  </div>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${selected ? 'bg-white' : 'bg-[#F3FFF9]'}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${selected ? 'bg-[#008B80]' : 'bg-[#D2E7DF]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Poll Footer */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className={`inline-flex items-center gap-1 font-medium ${hasVoted ? 'text-[#006A62]' : 'text-[#52655F]'}`}>
            {hasVoted && <CheckCircle2 className="w-3.5 h-3.5" />}
            {hasVoted ? 'You voted' : 'Tap an option to vote'}
          </span>
          <span className="text-[#52655F] tabular-nums">{poll.totalVoters} votes</span>
        </div>

        <div className="border-t border-[#DEE5E1] pt-2.5 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setActivePollId(poll.id);
              setView('POLL_DETAIL');
            }}
            className="font-medium text-[#006A62] hover:underline cursor-pointer"
          >
            View results
          </button>
          <span className="text-[#52655F]">{poll.anonymous ? 'Anonymous' : 'Public poll'}</span>
        </div>
      </article>
    );
  };

  // HZ-CON-017: Connect – No Active Hostel Stay (accessible via ?stay=none)
  if (noActiveStay) {
    const handleRetryEligibility = () => {
      setEligibilityState('loading');
      window.setTimeout(() => {
        setEligibilityState('empty');
      }, 450);
    };

    return (
      <div className="bg-white md:bg-[#F3FFF9] min-h-full">
        <div className="max-w-md mx-auto bg-white md:my-6 md:rounded-[28px] md:border md:border-[#DEE5E1] md:overflow-hidden flex flex-col min-h-[80vh] pb-24 md:pb-6">
          {/* 1. Deep Forest Header */}
          <header className="bg-[#06281F] text-white relative overflow-hidden pt-5 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
            <svg
              className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
              viewBox="0 0 180 180"
              fill="none"
              aria-hidden="true"
            >
              <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">Connect</h1>
                <p className="text-xs text-[#ABCEC0] truncate">Same-hostel resident network</p>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col justify-center gap-5 pt-6 pb-4 px-4">
            {eligibilityState === 'loading' && (
              <section
                aria-live="polite"
                className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center justify-center text-center gap-4 my-auto"
              >
                <div
                  className="w-12 h-12 rounded-full border-4 border-[#E6F7F2] border-t-[#006A62] animate-spin"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline font-semibold text-base text-[#06281F]">
                    Checking stay eligibility
                  </h2>
                  <p className="text-xs text-[#52655F]">Verifying your active hostel stay...</p>
                </div>
              </section>
            )}

            {eligibilityState === 'error' && (
              <section
                role="alert"
                className="bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col items-center text-center gap-4 my-auto"
              >
                <div className="w-14 h-14 rounded-full bg-[#F4F8F6] border border-[#DEE5E1] flex items-center justify-center text-[#B42318]">
                  <RefreshCw className="w-7 h-7" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <h2 className="font-headline text-lg font-semibold text-[#06281F]">
                    Couldn&apos;t check your stay status.
                  </h2>
                  <p className="text-sm text-[#52655F]">Please try again.</p>
                </div>
                <button
                  type="button"
                  onClick={handleRetryEligibility}
                  className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#06281F] transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
              </section>
            )}

            {eligibilityState === 'empty' && (
              <div className="flex flex-col gap-5">
                {/* 2. Empty-State Illustration */}
                <div className="flex items-center justify-center pt-1" aria-hidden="true">
                  <svg className="w-64 h-44" viewBox="0 0 260 176" fill="none">
                    <circle cx="130" cy="92" r="72" fill="#E6F7F2" />
                    <circle cx="130" cy="92" r="56" stroke="#D2E7DF" strokeWidth="1.5" strokeDasharray="4 4" />
                    <rect x="96" y="34" width="68" height="62" rx="12" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                    <path d="M90 42L130 16L170 42" stroke="#06281F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="110" y="48" width="12" height="12" rx="3" fill="#E6F7F2" stroke="#008B80" strokeWidth="1.5" />
                    <rect x="138" y="48" width="12" height="12" rx="3" fill="#E6F7F2" stroke="#008B80" strokeWidth="1.5" />
                    <rect x="122" y="70" width="16" height="26" rx="4" fill="#06281F" />
                    <path d="M62 110C82 88 178 88 198 110" stroke="#02D8B4" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 4" />
                    <rect x="174" y="26" width="38" height="24" rx="12" fill="#02D8B4" />
                    <circle cx="186" cy="38" r="2" fill="#06281F" />
                    <circle cx="193" cy="38" r="2" fill="#06281F" />
                    <circle cx="200" cy="38" r="2" fill="#06281F" />
                    <circle cx="56" cy="116" r="22" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                    <circle cx="56" cy="110" r="6.5" fill="#008B80" />
                    <path d="M44 128C46.5 121.5 51 119 56 119C61 119 65.5 121.5 68 128" stroke="#06281F" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="130" cy="126" r="24" fill="#FFFFFF" stroke="#06281F" strokeWidth="2" />
                    <circle cx="130" cy="119" r="7" fill="#06281F" />
                    <path d="M117 139C119.8 132 124.5 129 130 129C135.5 129 140.2 132 143 139" stroke="#008B80" strokeWidth="2.2" strokeLinecap="round" />
                    <circle cx="204" cy="116" r="22" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                    <circle cx="204" cy="110" r="6.5" fill="#02D8B4" />
                    <path d="M192 128C194.5 121.5 199 119 204 119C209 119 213.5 121.5 216 128" stroke="#06281F" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>

                {/* 3. Main Message */}
                <section className="flex flex-col items-center text-center gap-2.5 px-1">
                  <h2 className="font-headline text-xl font-semibold text-[#06281F]">
                    Your next connections start with a stay.
                  </h2>
                  <p className="text-sm text-[#52655F]">
                    Connect helps you meet residents staying at the same hostel. Once you have an
                    eligible active stay, you can discover residents and build your Hostelzzz network.
                  </p>
                </section>

                {/* 4. Primary & Secondary Actions */}
                <div className="flex flex-col items-center gap-2">
                  <Link
                    to="/explore"
                    className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#06281F] transition"
                  >
                    Explore Hostels
                  </Link>
                  <Link
                    to="/my-stay"
                    className="min-h-12 px-5 rounded-2xl text-[#006A62] font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#E6F7F2] transition"
                  >
                    View My Stay
                  </Link>
                </div>

                {/* 5. What You'll Unlock */}
                <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-3xl p-5 flex flex-col gap-3.5">
                  <h3 className="font-headline font-semibold text-base text-[#06281F]">
                    What you&apos;ll unlock
                  </h3>

                  <ul className="flex flex-col gap-3">
                    <li className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-headline font-semibold text-sm text-[#06281F]">
                          Discover residents
                        </span>
                        <span className="text-xs text-[#52655F]">
                          Find eligible residents staying at your hostel.
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-headline font-semibold text-sm text-[#06281F]">
                          Build connections
                        </span>
                        <span className="text-xs text-[#52655F]">
                          Send and receive connection requests.
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                        <MessageSquare className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-headline font-semibold text-sm text-[#06281F]">
                          Chat privately
                        </span>
                        <span className="text-xs text-[#52655F]">
                          Message residents after you both accept the connection.
                        </span>
                      </div>
                    </li>
                  </ul>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>
    );
  }

  // HZ-CON-018: New Resident – No Connections Yet (accessible via ?state=new)
  if (newResidentMode) {
    return (
      <div className="bg-white md:bg-[#F3FFF9] min-h-full">
        <div className="max-w-md mx-auto bg-white md:my-6 md:rounded-[28px] md:border md:border-[#DEE5E1] md:overflow-hidden flex flex-col min-h-[80vh] pb-24 md:pb-6">
          {/* 1. Deep Forest Header */}
          <header className="bg-[#06281F] text-white relative overflow-hidden pt-5 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
            <svg
              className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
              viewBox="0 0 180 180"
              fill="none"
              aria-hidden="true"
            >
              <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-xl font-semibold text-white truncate">Connect</h1>
                <p className="text-xs text-[#ABCEC0] truncate">Meet residents. Build connections.</p>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col gap-5 pt-5 pb-4 px-4">
            {/* 2. Empty-State Illustration */}
            <div className="flex items-center justify-center pt-1" aria-hidden="true">
              <svg className="w-64 h-44" viewBox="0 0 260 176" fill="none">
                <circle cx="130" cy="90" r="72" fill="#E6F7F2" />
                <circle cx="130" cy="90" r="56" stroke="#D2E7DF" strokeWidth="1.5" strokeDasharray="4 4" />
                <path d="M68 62L130 92L192 62" stroke="#008B80" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
                <path d="M74 128L130 92L186 128" stroke="#02D8B4" strokeWidth="2" strokeLinecap="round" />
                <rect x="108" y="22" width="44" height="24" rx="12" fill="#06281F" />
                <circle cx="122" cy="34" r="2" fill="#02D8B4" />
                <circle cx="130" cy="34" r="2" fill="#02D8B4" />
                <circle cx="138" cy="34" r="2" fill="#02D8B4" />
                <rect x="184" y="92" width="32" height="20" rx="10" fill="#02D8B4" />
                <path d="M194 102H206" stroke="#06281F" strokeWidth="2" strokeLinecap="round" />
                <circle cx="66" cy="60" r="20" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                <circle cx="66" cy="54" r="6" fill="#008B80" />
                <path d="M55 71C57.2 65.5 61.2 63 66 63C70.8 63 74.8 65.5 77 71" stroke="#06281F" strokeWidth="2" strokeLinecap="round" />
                <circle cx="194" cy="60" r="20" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                <circle cx="194" cy="54" r="6" fill="#02D8B4" />
                <path d="M183 71C185.2 65.5 189.2 63 194 63C198.8 63 202.8 65.5 205 71" stroke="#06281F" strokeWidth="2" strokeLinecap="round" />
                <circle cx="130" cy="92" r="25" fill="#FFFFFF" stroke="#06281F" strokeWidth="2.2" />
                <circle cx="130" cy="85" r="7.5" fill="#06281F" />
                <path d="M116 106C118.8 98.8 123.8 96 130 96C136.2 96 141.2 98.8 144 106" stroke="#008B80" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="72" cy="130" r="18" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                <circle cx="72" cy="125" r="5.5" fill="#06281F" />
                <path d="M62 140C64 135 67.6 133 72 133C76.4 133 80 135 82 140" stroke="#008B80" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="188" cy="130" r="18" fill="#FFFFFF" stroke="#006A62" strokeWidth="2" />
                <circle cx="188" cy="125" r="5.5" fill="#008B80" />
                <path d="M178 140C180 135 183.6 133 188 133C192.4 133 196 135 198 140" stroke="#06281F" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>

            {/* 3. Main Message */}
            <section className="flex flex-col items-center text-center gap-2.5 px-1">
              <h2 className="font-headline text-xl font-semibold text-[#06281F]">
                Your Hostelzzz circle starts here.
              </h2>
              <p className="text-sm text-[#52655F]">
                You&apos;re all set to meet residents at your hostel. Discover people with shared
                interests and send your first connection request.
              </p>
            </section>

            {/* 4. Primary & Secondary Actions */}
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setNewResidentMode(false);
                  setView('DISCOVER');
                }}
                className="w-full min-h-12 rounded-2xl bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#06281F] transition cursor-pointer"
              >
                <Compass className="w-5 h-5" />
                <span>Discover Residents</span>
              </button>

              <div className="flex flex-col items-center text-center gap-0.5 pt-0.5">
                <Link
                  to="/profile/edit"
                  className="min-h-12 px-4 rounded-2xl text-[#006A62] font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#E6F7F2] transition"
                >
                  Complete My Social Profile
                </Link>
                <p className="text-xs text-[#52655F] px-4">
                  Add a short bio and interests to help residents get to know you.
                </p>
              </div>
            </div>

            {/* 5. How Connect works */}
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
              <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                How Connect works
              </h3>

              <ol className="flex flex-col">
                <li className="flex items-stretch gap-3.5">
                  <div className="flex flex-col items-center shrink-0">
                    <div className="w-10 h-10 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62]">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div className="w-0.5 flex-1 bg-[#D2E7DF] my-1.5" />
                  </div>
                  <div className="flex flex-col gap-0.5 pb-4 min-w-0">
                    <span className="font-headline font-semibold text-sm text-[#06281F]">
                      01 – Discover
                    </span>
                    <span className="text-xs text-[#52655F]">
                      Find eligible residents staying at your hostel.
                    </span>
                  </div>
                </li>

                <li className="flex items-stretch gap-3.5">
                  <div className="flex flex-col items-center shrink-0">
                    <div className="w-10 h-10 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62]">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div className="w-0.5 flex-1 bg-[#D2E7DF] my-1.5" />
                  </div>
                  <div className="flex flex-col gap-0.5 pb-4 min-w-0">
                    <span className="font-headline font-semibold text-sm text-[#06281F]">
                      02 – Connect
                    </span>
                    <span className="text-xs text-[#52655F]">
                      Send a request to someone you&apos;d like to know.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0 pt-0.5">
                    <span className="font-headline font-semibold text-sm text-[#06281F]">
                      03 – Chat
                    </span>
                    <span className="text-xs text-[#52655F]">
                      Start a private conversation after you both accept the connection.
                    </span>
                  </div>
                </li>
              </ol>
            </section>

            {/* 6. Your Hostel Community Entry Card */}
            <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-3xl p-5 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <h3 className="font-headline font-semibold text-base text-[#06281F]">
                    Your Hostel Community
                  </h3>
                  <p className="text-xs text-[#52655F]">
                    Join the official resident community to take part in shared conversations.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewResidentMode(false);
                  setActiveThreadId('lakeview-community');
                  setView('INFO');
                }}
                className="w-full min-h-12 rounded-2xl bg-white border border-[#D2E7DF] text-[#006A62] font-headline font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F4F8F6] transition cursor-pointer"
              >
                <span>View Community</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white md:bg-[#F3FFF9] min-h-full">
      <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-0 md:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 items-start">
          {/* LEFT COLUMN: HZ-CON-001 Flagship Connect Hub */}
          <aside
            className={`lg:col-span-5 bg-white md:rounded-2xl md:border md:border-[#DEE5E1] flex flex-col overflow-hidden ${
              view === 'LIST' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* 1. Signature Connect Header */}
            <header className="bg-[#06281F] text-white relative overflow-hidden pt-5 pb-5 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
              <svg
                className="absolute -right-6 -top-4 w-44 h-44 text-[#2D4D42] opacity-35 pointer-events-none"
                viewBox="0 0 180 180"
                fill="none"
                aria-hidden="true"
              >
                <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="90" cy="70" r="14" stroke="currentColor" strokeWidth="1.2" />
              </svg>

              <div className="relative z-10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                      GOOD STAYS. GREAT CONNECTIONS.
                    </span>
                    <h1 className="font-headline text-2xl font-semibold text-white">Connect</h1>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPrivacyView('LIST')}
                      aria-label="Privacy & Safety settings"
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ShieldCheck className="w-5 h-5 text-[#02D8B4]" />
                    </button>
                    <Link
                      to="/notifications"
                      aria-label="Notifications"
                      className="relative w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition md:hidden"
                    >
                      <Bell className="w-5 h-5" />
                      <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#02D8B4]" />
                    </Link>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-headline text-xl font-semibold text-white leading-snug">
                    Find your people.
                    <span className="block text-[#02D8B4]">Feel more at home.</span>
                  </h2>
                  <div className="flex items-center gap-1.5 text-xs text-[#ABCEC0]">
                    <Building2 className="w-4 h-4 text-[#02D8B4] shrink-0" />
                    <span>Lakeview Hostel · Hyderabad</span>
                  </div>
                </div>

                {/* 2. Universal Connect Search */}
                <div className="bg-white rounded-xl min-h-12 px-3.5 flex items-center gap-2.5">
                  <Search className="w-4 h-4 text-[#52655F] shrink-0" />
                  <input
                    type="search"
                    aria-label="Search people, chats or groups"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search people, chats or groups"
                    className="w-full bg-transparent border-0 p-0 text-sm text-[#06281F] placeholder:text-[#52655F] focus:ring-0 focus:outline-none"
                  />
                </div>

                {/* 3. Social Network Summary */}
                <div className="grid grid-cols-2 gap-2.5 items-stretch">
                  <button
                    type="button"
                    onClick={() => openConnectionsView('LIST')}
                    className="bg-[#16362C] border border-[#2D4D42] rounded-xl p-3.5 flex flex-col justify-between gap-2 text-left hover:bg-[#003732] transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#ABCEC0]">
                        MY CONNECTIONS
                      </span>
                      <Users className="w-4 h-4 text-[#02D8B4] shrink-0" />
                    </div>
                    <div>
                      <span className="block font-headline text-2xl font-semibold text-white tabular-nums">
                        {connectionsCount}
                      </span>
                      <span className="text-xs text-[#ABCEC0]">My connections</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openRequestsView('received', 'LIST')}
                    className="bg-[#02D8B4] rounded-xl p-3.5 flex flex-col justify-between gap-2 text-[#06281F] text-left hover:bg-[#E6F7F2] transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#06281F]">
                        REQUESTS
                      </span>
                      <UserPlus className="w-4 h-4 text-[#06281F] shrink-0" />
                    </div>
                    <div>
                      <span className="block font-headline text-2xl font-semibold text-[#06281F] tabular-nums">
                        {pendingCount}
                      </span>
                      <span className="text-xs text-[#06281F]">Pending requests</span>
                    </div>
                  </button>
                </div>
              </div>
            </header>

            <div className="flex flex-col gap-6 pt-5 pb-6 px-4 sm:px-5">
              {/* 4. Two Primary Social Actions */}
              <section aria-label="Social actions" className="grid grid-cols-2 gap-2.5 items-stretch">
                <button
                  type="button"
                  onClick={() => setView('DISCOVER')}
                  className="min-h-16 bg-[#06281F] text-white rounded-xl px-3 py-2.5 flex items-center gap-2.5 hover:opacity-95 transition cursor-pointer text-left"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#16362C] border border-[#2D4D42] text-[#02D8B4] flex items-center justify-center shrink-0">
                    <UserSearch className="w-4 h-4" />
                  </span>
                  <span className="font-headline text-xs sm:text-sm font-medium leading-tight">Discover people</span>
                </button>

                <button
                  type="button"
                  onClick={() => setView('CREATE_GROUP_1')}
                  className="min-h-16 bg-white border border-[#DEE5E1] text-[#06281F] rounded-xl px-3 py-2.5 flex items-center gap-2.5 hover:bg-[#F3FFF9] transition cursor-pointer text-left"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </span>
                  <span className="font-headline text-xs sm:text-sm font-medium leading-tight">Create group</span>
                </button>
              </section>

              {/* 5. Connection Requests Preview */}
              <section aria-labelledby="requests-heading" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="requests-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                    Connection requests
                  </h2>
                  <button
                    type="button"
                    onClick={() => openRequestsView('received', 'LIST')}
                    className="text-xs font-medium text-[#006A62] tabular-nums hover:underline cursor-pointer"
                  >
                    View all ({pendingCount})
                  </button>
                </div>

                <div className="bg-white border border-[#DEE5E1] rounded-xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {requests.length === 0 ? (
                    <div className="p-4 text-xs text-[#52655F]">No pending connection requests right now.</div>
                  ) : (
                    requests.map((req) => (
                      <div key={req.id} className="p-3.5 flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-sm font-semibold flex items-center justify-center shrink-0">
                            {req.initials}
                          </span>
                          <div className="min-w-0">
                            <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                              {req.name}
                            </span>
                            <span className="block text-xs text-[#52655F] truncate">{req.hostel}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAcceptRequest(req)}
                            className="min-h-10 px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] text-xs font-medium hover:bg-[#02D8B4] hover:text-[#06281F] transition cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            aria-label={`Decline ${req.name}`}
                            onClick={() => handleDeclineRequest(req)}
                            className="w-10 h-10 rounded-lg bg-white border border-[#DEE5E1] text-[#52655F] flex items-center justify-center hover:bg-[#F3FFF9] transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}

                  <button
                    type="button"
                    onClick={() => openRequestsView('sent', 'LIST')}
                    className="w-full min-h-11 px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-[#006A62] bg-[#F3FFF9] hover:bg-[#E6F7F2] transition cursor-pointer"
                  >
                    <span className="tabular-nums">Sent requests · {sentCount} pending</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>

              {/* 6. Signature Hostel Community Card */}
              <section aria-labelledby="community-heading" className="space-y-2.5">
                <h2 id="community-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                  Your hostel community
                </h2>

                <div className="bg-[#06281F] text-white rounded-2xl p-4 sm:p-5 relative overflow-hidden space-y-3.5">
                  <div className="flex items-center justify-between gap-3 relative z-10">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#02D8B4] block">
                        ONE HOME. MANY STORIES.
                      </span>
                      <h3 className="font-headline text-lg font-semibold text-white">Lakeview Community</h3>
                      <span className="block text-xs text-[#02D8B4] tabular-nums">100 residents at your hostel</span>
                    </div>

                    <svg className="w-20 h-20 shrink-0" viewBox="0 0 88 88" fill="none" aria-hidden="true">
                      <circle cx="44" cy="44" r="38" stroke="#2D4D42" strokeWidth="1.2" strokeDasharray="4 4" />
                      <path d="M22 64V30L44 16L66 30V64H22Z" fill="#16362C" stroke="#008B80" strokeWidth="1.4" strokeLinejoin="round" />
                      <circle cx="34" cy="44" r="4" stroke="#E6F7F2" strokeWidth="1.4" />
                      <path d="M28 56C28 52.7 30.7 50 34 50C37.3 50 40 52.7 40 56" stroke="#E6F7F2" strokeWidth="1.4" strokeLinecap="round" />
                      <circle cx="44" cy="40" r="4.5" fill="#02D8B4" />
                      <path d="M37 56C37 52.1 40.1 49 44 49C47.9 49 51 52.1 51 56" stroke="#02D8B4" strokeWidth="1.6" strokeLinecap="round" />
                      <circle cx="54" cy="44" r="4" stroke="#E6F7F2" strokeWidth="1.4" />
                      <path d="M48 56C48 52.7 50.7 50 54 50C57.3 50 60 52.7 60 56" stroke="#E6F7F2" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  </div>

                  <p className="text-xs text-[#ABCEC0] relative z-10">
                    Meet neighbours, share ideas, plan activities and be part of hostel life.
                  </p>

                  <div className="flex items-center gap-3 flex-wrap relative z-10 text-xs text-[#E6F7F2]">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5 text-[#02D8B4]" /> Community chat
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BarChart3 className="w-3.5 h-3.5 text-[#02D8B4]" /> Polls
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#02D8B4]" /> Plans
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setJoinedCommunity(true);
                      openThread('lakeview-community');
                    }}
                    className="relative z-10 w-full min-h-12 rounded-xl bg-[#02D8B4] text-[#06281F] px-4 flex items-center justify-center gap-2 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <span>{joinedCommunity ? 'Open community' : 'Join your hostel community'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>

              {/* 7. Signature Conversations Section */}
              <section aria-labelledby="conversations-heading" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="conversations-heading" className="font-headline text-lg font-semibold text-[#06281F]">
                    Conversations
                  </h2>
                  <button
                    type="button"
                    aria-label="New message"
                    onClick={() => setView('CREATE_GROUP_1')}
                    className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center hover:bg-[#02D8B4] hover:text-[#06281F] transition cursor-pointer"
                  >
                    <SquarePen className="w-4 h-4" />
                  </button>
                </div>

                {/* Filter Capsules */}
                <div className="flex items-center gap-2" role="tablist" aria-label="Filter conversations">
                  {[
                    { key: 'ALL', label: 'All chats' },
                    { key: 'DIRECT', label: 'Personal' },
                    { key: 'GROUP', label: 'Groups' },
                  ].map((item) => {
                    const selected = filterTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setFilterTab(item.key)}
                        className={`min-h-10 px-4 rounded-full text-xs font-medium transition cursor-pointer ${
                          selected
                            ? 'bg-[#06281F] text-white'
                            : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#F3FFF9]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Conversation List */}
                <div className="bg-white border border-[#DEE5E1] rounded-xl divide-y divide-[#DEE5E1] overflow-hidden">
                  {filteredThreads.map((t) => {
                    const active = t.id === activeThreadId && view === 'CHAT';
                    const isGroupLike = t.type === 'GROUP' || t.type === 'COMMUNITY';
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openThread(t.id)}
                        className={`w-full p-3.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                          active ? 'bg-[#E6F7F2]' : 'hover:bg-[#F3FFF9]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {t.id === 'avengers-group' ? (
                            <span className="w-11 h-11 rounded-xl bg-[#06281F] text-[#02D8B4] flex items-center justify-center shrink-0">
                              <Clapperboard className="w-5 h-5" />
                            </span>
                          ) : t.type === 'COMMUNITY' ? (
                            <span className="w-11 h-11 rounded-xl bg-[#06281F] text-[#02D8B4] flex items-center justify-center shrink-0">
                              <Users className="w-5 h-5" />
                            </span>
                          ) : t.type === 'GROUP' ? (
                            <span className="w-11 h-11 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                              <Mountain className="w-5 h-5" />
                            </span>
                          ) : (
                            <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-sm font-semibold flex items-center justify-center shrink-0">
                              {t.title.slice(0, 2).toUpperCase()}
                            </span>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-headline text-sm font-semibold text-[#06281F] truncate">
                                {t.title}
                              </span>
                              {isGroupLike && (
                                <span className="rounded-full bg-[#E6F7F2] px-2 py-0.5 text-[10px] font-medium text-[#006A62] tabular-nums shrink-0">
                                  Group · {t.membersCount}
                                </span>
                              )}
                            </div>
                            <span className="block text-xs text-[#52655F] truncate mt-0.5">
                              {t.messages?.[t.messages.length - 1]?.body || t.subtitle}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className={`text-[10px] font-medium tabular-nums ${t.unread > 0 ? 'text-[#006A62]' : 'text-[#52655F]'}`}>
                            {t.lastTime}
                          </span>
                          {t.unread > 0 && (
                            <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#006A62] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                              {t.unread}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 8. Signature Social Brand Footer */}
              <footer className="pt-2 pb-2 flex flex-col items-center text-center gap-1.5">
                <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                  <HeartHandshake className="w-5 h-5" />
                </span>
                <span className="font-headline text-sm font-semibold text-[#06281F]">
                  Strangers today. Friends tomorrow.
                </span>
                <span className="text-xs text-[#006A62]">A place to belong.</span>
              </footer>
            </div>
          </aside>

          {/* RIGHT COLUMN: Dynamic Connect Sub-Screens (HZ-CON-006..014) */}
          <section
            className={`lg:col-span-7 bg-white md:rounded-2xl md:border md:border-[#DEE5E1] flex flex-col overflow-hidden ${
              view === 'LIST' ? 'hidden lg:flex' : 'flex'
            } min-h-[calc(100dvh-100px)] lg:sticky lg:top-20 lg:h-[calc(100dvh-110px)]`}
          >
            {/* Desktop placeholder when view === 'LIST' */}
            {view === 'LIST' && activeThread && (
              <div className="hidden lg:flex flex-col items-center justify-center h-full p-8 text-center bg-[#F3FFF9] gap-4">
                <span className="w-16 h-16 rounded-2xl bg-[#06281F] text-[#02D8B4] flex items-center justify-center">
                  <MessageSquare className="w-8 h-8" />
                </span>
                <div className="max-w-sm space-y-1">
                  <h3 className="font-headline text-xl font-semibold text-[#06281F]">Hostelzzz Connect</h3>
                  <p className="text-sm text-[#52655F]">
                    Pick any conversation on the left, join Lakeview Community, or start a group chat with your roommates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openThread('lakeview-community')}
                  className="min-h-11 px-5 rounded-xl bg-[#06281F] text-white text-sm font-medium inline-flex items-center gap-2 hover:opacity-95 transition cursor-pointer"
                >
                  Open Lakeview Community <ArrowRight className="w-4 h-4 text-[#02D8B4]" />
                </button>
              </div>
            )}
          {/* HZ-CON-006 & HZ-CON-007: Personal & Community Chat */}
          {view === 'CHAT' && activeThread && (
            <>
              <header className="bg-[#06281F] text-white sticky top-0 z-30 shrink-0 relative">
                <div className="px-2 sm:px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setView('LIST')}
                      aria-label="Back to Connect"
                      className="lg:hidden w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0 hover:bg-[#16362C] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setView('INFO')}
                      className="flex items-center gap-3 min-w-0 flex-1 rounded-xl py-1 pr-2 text-left hover:bg-[#16362C]/60 transition cursor-pointer"
                    >
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 font-headline font-semibold text-sm border ${
                          activeThread.type === 'COMMUNITY'
                            ? 'bg-[#16362C] border-[#02D8B4]/30 text-[#02D8B4]'
                            : 'bg-[#E6F7F2] border-[#02D8B4]/40 text-[#06281F]'
                        }`}
                      >
                        {activeThread.type === 'COMMUNITY' ? (
                          <Building2 className="w-5 h-5" />
                        ) : (
                          activeThread.title.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <h2 className="font-headline font-semibold text-base text-white leading-tight truncate inline-flex items-center gap-1">
                          {activeThread.title}
                          {activeThread.badge && <ShieldCheck className="w-4 h-4 text-[#02D8B4] shrink-0" />}
                        </h2>
                        <span className="text-xs text-[#ABCEC0] truncate">
                          {activeThread.type === 'DIRECT'
                            ? 'Lakeview Hostel'
                            : `${activeThread.membersCount} members · Lakeview Hostel`}
                        </span>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 relative">
                    {activeThread.type !== 'DIRECT' && (
                      <button
                        type="button"
                        onClick={() => setView('CREATE_POLL')}
                        className="px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-[11px] font-medium text-[#02D8B4] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" /> Poll
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Conversation options"
                      aria-expanded={optionsMenuOpen}
                      onClick={() => setOptionsMenuOpen((v) => !v)}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-[#16362C] transition cursor-pointer"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>

                    {optionsMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Conversation options"
                        className="absolute top-12 right-0 z-50 w-56 bg-white border border-[#DEE5E1] rounded-2xl shadow-lg py-1.5 flex flex-col"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsMenuOpen(false);
                            setView('INFO');
                          }}
                          className="w-full min-h-11 px-4 flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] text-left cursor-pointer"
                        >
                          <User className="w-4 h-4 text-[#52655F]" />
                          <span>{activeThread.type === 'DIRECT' ? 'View profile' : 'Community info'}</span>
                        </button>
                        {activeThread.type !== 'DIRECT' && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOptionsMenuOpen(false);
                              setView('INFO');
                            }}
                            className="w-full min-h-11 px-4 flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] text-left cursor-pointer"
                          >
                            <Users className="w-4 h-4 text-[#52655F]" />
                            <span>View members</span>
                          </button>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsMenuOpen(false);
                            toast.info('Search in conversation coming soon');
                          }}
                          className="w-full min-h-11 px-4 flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] text-left cursor-pointer"
                        >
                          <Search className="w-4 h-4 text-[#52655F]" />
                          <span>Search in conversation</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsMenuOpen(false);
                            toast.info('Notifications muted for this chat');
                          }}
                          className="w-full min-h-11 px-4 flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] text-left cursor-pointer"
                        >
                          <BellOff className="w-4 h-4 text-[#52655F]" />
                          <span>Mute notifications</span>
                        </button>
                        {activeThread.type === 'DIRECT' && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOptionsMenuOpen(false);
                              toast.info('Connection removed');
                            }}
                            className="w-full min-h-11 px-4 flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] text-left cursor-pointer"
                          >
                            <UserMinus className="w-4 h-4 text-[#52655F]" />
                            <span>Remove connection</span>
                          </button>
                        )}
                        <div className="border-t border-[#DEE5E1] my-1" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsMenuOpen(false);
                            toast.info('Block preference updated');
                          }}
                          className="w-full min-h-11 px-4 flex items-center gap-3 text-[#B42318] text-sm font-medium hover:bg-[#B42318]/10 text-left cursor-pointer"
                        >
                          <ShieldBan className="w-4 h-4" />
                          <span>Block resident</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOptionsMenuOpen(false);
                            toast.success('Message reported to moderation');
                          }}
                          className="w-full min-h-11 px-4 flex items-center gap-3 text-[#B42318] text-sm font-medium hover:bg-[#B42318]/10 text-left cursor-pointer"
                        >
                          <Flag className="w-4 h-4" />
                          <span>Report</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Connected / Official Community Status Strip */}
                <div className="bg-[#16362C] border-t border-[#2D4D42] px-4 py-2 flex items-center justify-between gap-3 text-xs text-[#E6F7F2]">
                  <div className="flex items-center gap-2 min-w-0">
                    {activeThread.type === 'DIRECT' ? (
                      <UserCheck className="w-4 h-4 text-[#02D8B4] shrink-0" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-[#02D8B4] shrink-0" />
                    )}
                    <span className="truncate">
                      {activeThread.type === 'DIRECT'
                        ? "You're connected on Hostelzzz"
                        : activeThread.type === 'COMMUNITY'
                          ? 'Official hostel community'
                          : `${activeThread.membersCount} members · Private group`}
                    </span>
                  </div>

                  {activeThread.type !== 'DIRECT' && (
                    <button
                      type="button"
                      onClick={() => setView('INFO')}
                      className="inline-flex items-center gap-0.5 text-[#02D8B4] font-medium shrink-0 hover:opacity-90 cursor-pointer"
                    >
                      <span>Members</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </header>

              {/* 3. Pinned Message Preview (Community / Group) */}
              {activeThread.type !== 'DIRECT' && (
                <button
                  type="button"
                  onClick={() => setView('INFO')}
                  className="bg-[#E6F7F2] border-b border-[#D2E7DF] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#E6F7F2]/80 transition cursor-pointer shrink-0"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Pin className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-[#006A62]">
                        PINNED MESSAGE
                      </span>
                      <span className="block font-headline text-xs sm:text-sm font-semibold text-[#06281F] truncate">
                        Welcome to {activeThread.title}!
                      </span>
                      <span className="block text-xs text-[#52655F] truncate">
                        Please follow our community guidelines.
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#006A62] shrink-0" />
                </button>
              )}

              {/* 3. Scrollable Conversation History on subtle Hostelzzz chat background */}
              <div
                className="flex-1 overflow-y-auto relative px-4 py-4 flex flex-col gap-3 bg-[#F4F8F6]"
                onClick={() => optionsMenuOpen && setOptionsMenuOpen(false)}
              >
                <svg
                  className="absolute inset-0 w-full h-full text-[#06281F] opacity-[0.04] pointer-events-none"
                  viewBox="0 0 390 660"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <path d="M36 90V52L64 30L92 52V90H36Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  <path d="M298 135a24 18 0 1 1-14-16l-10 4 4-9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="195" cy="240" r="22" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 4" />
                  <path d="M44 370a22 16 0 1 1 18 15l8 5-4-9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  <path d="M294 460V422L324 398L354 422V460H294Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  <rect x="165" y="540" width="54" height="36" rx="14" stroke="currentColor" strokeWidth="1.2" />
                </svg>

                <div className="relative z-10 flex flex-col gap-3">
                  {/* Date Separator */}
                  <div className="flex justify-center py-1">
                    <span className="text-xs font-medium text-[#52655F] bg-white border border-[#DEE5E1] rounded-full px-3.5 py-1">
                      Today, 21 December
                    </span>
                  </div>

                  {/* Connection / Community Welcome Message */}
                  <div className="flex flex-col items-center text-center gap-1.5 py-2 px-4">
                    <span className="w-10 h-10 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] flex items-center justify-center">
                      <HeartHandshake className="w-5 h-5" />
                    </span>
                    <p className="font-headline text-sm font-medium text-[#06281F]">
                      {activeThread.type === 'DIRECT'
                        ? 'Every friendship starts with a hello.'
                        : 'One home. Many stories.'}
                    </p>
                    <p className="text-xs text-[#52655F]">
                      {activeThread.type === 'DIRECT'
                        ? `You and ${activeThread.title.split(' ')[0]} are now connected.`
                        : `You joined ${activeThread.title}.`}
                    </p>
                  </div>

                  {activeThread.messages.map((m) => {
                    const mine = m.senderId === 'me';
                    const showAvatar = !mine && activeThread.type !== 'DIRECT';
                    const bubble = (
                      <article
                        aria-label={mine ? 'Message from you' : `Message from ${m.senderName}`}
                        className={`px-3.5 py-2.5 rounded-2xl flex flex-col gap-1 border ${
                          mine
                            ? 'bg-[#DDF3EA] border-[#D2E7DF] rounded-tr-sm'
                            : 'bg-white border-[#DEE5E1] rounded-tl-sm'
                        }`}
                      >
                        {showAvatar && (
                          <div className="font-headline font-semibold text-xs text-[#006A62]">{m.senderName}</div>
                        )}
                        <p className="text-sm text-[#06281F] leading-relaxed">{m.body}</p>
                        <div className="flex items-center justify-end gap-1">
                          <time className="text-[11px] text-[#52655F] tabular-nums">{m.time}</time>
                          {mine && (
                            m.time === 'Just now' ? (
                              <Check className="w-3.5 h-3.5 text-[#52655F]" aria-label="Sent" />
                            ) : (
                              <CheckCheck className="w-3.5 h-3.5 text-[#006A62]" aria-label="Read" />
                            )
                          )}
                        </div>
                      </article>
                    );

                    if (showAvatar) {
                      return (
                        <div key={m.id} className="flex items-start gap-2 max-w-[88%] self-start">
                          <span className="w-8 h-8 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                            {m.senderName.slice(0, 2).toUpperCase()}
                          </span>
                          {bubble}
                        </div>
                      );
                    }
                    return (
                      <div key={m.id} className={`max-w-[80%] ${mine ? 'self-end' : 'self-start'}`}>
                        {bubble}
                      </div>
                    );
                  })}

                  {threadPolls.map(renderPollCard)}
                </div>
              </div>

              {/* 7. Signature Fixed White Message Composer */}
              <div className="bg-white border-t border-[#DEE5E1] px-3 pt-2 pb-2.5 flex flex-col gap-2 shrink-0">
                {activeThread.type !== 'DIRECT' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setView('CREATE_POLL')}
                      className="min-h-8 px-3 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] inline-flex items-center gap-1.5 text-xs font-medium hover:bg-[#02D8B4]/20 transition cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Create poll</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toast.info('Photo picker opened')}
                      className="min-h-8 px-3 rounded-full bg-[#F4F7F5] border border-[#DEE5E1] text-[#06281F] inline-flex items-center gap-1.5 text-xs font-medium hover:bg-[#E6F7F2] transition cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#006A62]" />
                      <span>Photo</span>
                    </button>
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Attach media or document"
                    onClick={() => setAttachSheetOpen(true)}
                    className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 hover:bg-[#02D8B4]/20 transition cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>

                  <div className="flex-1 min-h-11 bg-[#F4F7F5] border border-[#DEE5E1] rounded-full pl-4 pr-1.5 py-1 flex items-center gap-1 focus-within:border-[#008B80]">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={activeThread.type === 'DIRECT' ? 'Message...' : 'Message community...'}
                      aria-label="Message input"
                      className="flex-1 bg-transparent border-0 p-0 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:ring-0"
                    />
                    <button
                      type="button"
                      aria-label="Insert emoji"
                      onClick={() => setDraft((d) => `${d} 😊`)}
                      className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center hover:text-[#06281F] hover:bg-white transition cursor-pointer shrink-0"
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label="Send message"
                    className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition ${
                      draft.trim()
                        ? 'bg-[#02D8B4] text-[#06281F] hover:opacity-90 cursor-pointer'
                        : 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </form>
              </div>

              {/* Attachment Sheet */}
              {attachSheetOpen && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="attach-sheet-title"
                  className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end justify-center p-0 sm:p-4 sm:items-center"
                  onClick={() => setAttachSheetOpen(false)}
                >
                  <div
                    className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-2xl p-5 pb-7 space-y-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto mb-1 sm:hidden" />
                    <h3 id="attach-sheet-title" className="font-headline text-lg font-semibold text-[#06281F]">
                      Share in chat
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachSheetOpen(false);
                        toast.info('Photo picker opened');
                      }}
                      className="w-full min-h-12 px-4 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#E6F7F2] cursor-pointer"
                    >
                      <ImageIcon className="w-5 h-5 text-[#006A62]" />
                      <span>Photo gallery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachSheetOpen(false);
                        toast.info('Camera opened');
                      }}
                      className="w-full min-h-12 px-4 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#E6F7F2] cursor-pointer"
                    >
                      <Camera className="w-5 h-5 text-[#006A62]" />
                      <span>Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachSheetOpen(false);
                        toast.info('Document picker opened');
                      }}
                      className="w-full min-h-12 px-4 rounded-xl bg-[#F3FFF9] border border-[#DEE5E1] flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#E6F7F2] cursor-pointer"
                    >
                      <FileText className="w-5 h-5 text-[#006A62]" />
                      <span>Document</span>
                    </button>
                    {activeThread.type !== 'DIRECT' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachSheetOpen(false);
                          setView('CREATE_POLL');
                        }}
                        className="w-full min-h-12 px-4 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] flex items-center gap-3 text-[#06281F] text-sm font-medium cursor-pointer"
                      >
                        <BarChart3 className="w-5 h-5 text-[#006A62]" />
                        <span>Create poll</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAttachSheetOpen(false)}
                      className="w-full min-h-12 px-4 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* HZ-CON-008 & HZ-CON-012: Community Info & Group Info */}
          {view === 'INFO' && activeThread && (() => {
            const isDirect = activeThread.type === 'DIRECT';
            const isCommunity = activeThread.type === 'COMMUNITY';
            const topPoll = threadPolls[0];
            const topPollTotal = topPoll
              ? Math.max(1, topPoll.options.reduce((s, o) => s + o.votes, 0))
              : 1;
            const leadingOpt = topPoll
              ? topPoll.options.slice().sort((a, b) => b.votes - a.votes)[0]
              : null;
            const leadingPct = leadingOpt ? Math.round((leadingOpt.votes / topPollTotal) * 100) : 0;

            return (
              <div className="flex-1 overflow-y-auto bg-white">
                {/* 1. Signature Deep Forest Group Information Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-30 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setView('CHAT')}
                          aria-label="Back to chat"
                          className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                        >
                          <ArrowLeft className="w-5 h-5" />
                        </button>
                        <h2 className="font-headline text-xl font-semibold text-white">
                          {isDirect ? 'Resident info' : isCommunity ? 'Community info' : 'Group info'}
                        </h2>
                      </div>
                      <button
                        type="button"
                        aria-label="Options menu"
                        onClick={() => toast.info('Group options opened')}
                        className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Centered Identity */}
                    <div className="flex flex-col items-center text-center gap-2.5">
                      <div className="w-24 h-24 rounded-full bg-[#16362C] border-2 border-[#2D4D42] flex items-center justify-center text-[#02D8B4] font-headline text-2xl font-semibold">
                        {isCommunity ? (
                          <Building2 className="w-10 h-10" />
                        ) : isDirect ? (
                          activeThread.title.slice(0, 2).toUpperCase()
                        ) : (
                          <Clapperboard className="w-10 h-10" />
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1">
                        <h3 className="font-headline text-2xl font-semibold text-white leading-tight">
                          {activeThread.title}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-[#ABCEC0]">
                          {!isDirect && <Lock className="w-3.5 h-3.5" />}
                          <span>
                            {isDirect
                              ? activeThread.subtitle
                              : `${isCommunity ? 'Official community' : 'Private group'} · ${activeThread.membersCount} members`}
                          </span>
                        </div>
                      </div>

                      {!isDirect && (
                        <>
                          {isCommunity ? (
                            <>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-[#02D8B4] text-xs font-medium">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Official hostel community</span>
                              </span>
                              <p className="text-xs text-[#ABCEC0]">Lakeview Hostel · Kondapur, Hyderabad</p>
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                                <CheckCircle2 className="w-4 h-4 text-[#02D8B4]" />
                                <span>You&apos;re a member</span>
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-[#02D8B4] text-xs font-medium">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>You&apos;re an admin</span>
                              </span>
                              <p className="text-xs text-[#ABCEC0]">Created through Lakeview Hostel Connect</p>
                            </>
                          )}
                        </>
                      )}
                    </div>

                    {/* 4 Quick Actions */}
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {[
                        { label: 'Chat', icon: MessageSquare, onClick: () => setView('CHAT') },
                        {
                          label: isCommunity ? 'Members' : 'Invite',
                          icon: isCommunity ? Users : UserPlus,
                          onClick: () => (isCommunity ? toast.info(`${activeThread.membersCount} residents in community`) : setView('CREATE_GROUP_1')),
                        },
                        { label: 'Search', icon: Search, onClick: () => toast.info('Search messages opened') },
                        { label: 'Mute', icon: BellOff, onClick: () => toast.info('Notifications muted') },
                      ].map((act) => {
                        const Icon = act.icon;
                        return (
                          <button
                            key={act.label}
                            type="button"
                            onClick={act.onClick}
                            className="min-h-16 rounded-2xl bg-[#16362C] border border-[#2D4D42] py-2.5 px-1 flex flex-col items-center justify-center gap-1.5 hover:bg-[#003732] transition cursor-pointer"
                          >
                            <Icon className="w-5 h-5 text-[#02D8B4]" />
                            <span className="text-[11px] font-medium text-white">{act.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 space-y-6">
                  {/* 2. About Card */}
                  <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        {isCommunity && (
                          <span className="block text-[10px] font-medium uppercase tracking-wider text-[#006A62] mb-0.5">
                            ONE HOME. MANY STORIES.
                          </span>
                        )}
                        <h3 className="font-headline text-sm font-semibold text-[#06281F]">
                          {isDirect ? 'About' : isCommunity ? 'About our community' : 'About this group'}
                        </h3>
                      </div>
                      {!isDirect && !isCommunity && (
                        <button
                          type="button"
                          aria-label="Edit group details"
                          onClick={() => setView('CREATE_GROUP_2')}
                          className="w-9 h-9 rounded-full text-[#006A62] flex items-center justify-center hover:bg-[#E6F7F2] transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#06281F]">
                      {activeThread.description || 'Verified Hostelzzz Connect conversation.'}
                    </p>
                    <div className="pt-3 border-t border-[#DEE5E1] flex items-center gap-2 text-xs text-[#52655F]">
                      <Building2 className="w-4 h-4 text-[#006A62] shrink-0" />
                      <span>
                        {isCommunity
                          ? 'Exclusively for eligible Lakeview Hostel residents.'
                          : 'Created through Lakeview Hostel Connect'}
                      </span>
                    </div>
                  </section>

                  {/* 3. Participation Overview (Community Ring) or Activity Summary (Group 3 Tiles) */}
                  {isCommunity && (
                    <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-4">
                      <h3 className="font-headline text-sm font-semibold text-[#06281F]">Our growing community</h3>
                      <div className="flex items-center gap-5">
                        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center" role="img" aria-label="78 percent joined">
                          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                            <circle cx="48" cy="48" r="40" fill="none" stroke="#DEE5E1" strokeWidth="8" />
                            <circle
                              cx="48"
                              cy="48"
                              r="40"
                              fill="none"
                              stroke="#008B80"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray="251.33"
                              strokeDashoffset="55.29"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="font-headline font-semibold text-lg text-[#06281F] tabular-nums leading-none">
                              78%
                            </span>
                            <span className="text-[10px] text-[#52655F] mt-0.5">Joined</span>
                          </div>
                        </div>

                        <div className="flex-1 flex flex-col gap-2.5 min-w-0">
                          <div>
                            <span className="block font-headline font-semibold text-lg text-[#06281F] tabular-nums leading-tight">
                              {activeThread.membersCount}
                            </span>
                            <span className="text-xs text-[#52655F]">Community members</span>
                          </div>
                          <div className="border-t border-[#DEE5E1]" />
                          <div>
                            <span className="block font-headline font-semibold text-lg text-[#06281F] tabular-nums leading-tight">
                              100
                            </span>
                            <span className="text-xs text-[#52655F]">Total hostel residents</span>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[#52655F] pt-2 border-t border-[#DEE5E1]">
                        Community participation is voluntary.
                      </p>
                    </section>
                  )}

                  {!isDirect && !isCommunity && (
                    <section className="grid grid-cols-3 gap-2.5">
                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3 flex flex-col items-center text-center gap-1">
                        <Users className="w-5 h-5 text-[#006A62]" />
                        <span className="font-headline font-semibold text-lg text-[#06281F] tabular-nums">
                          {activeThread.membersCount}
                        </span>
                        <span className="text-[11px] text-[#52655F]">Members</span>
                      </div>
                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3 flex flex-col items-center text-center gap-1">
                        <Mail className="w-5 h-5 text-[#006A62]" />
                        <span className="font-headline font-semibold text-lg text-[#06281F] tabular-nums">0</span>
                        <span className="text-[11px] text-[#52655F]">Pending invites</span>
                      </div>
                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-3 flex flex-col items-center text-center gap-1">
                        <BarChart3 className="w-5 h-5 text-[#006A62]" />
                        <span className="font-headline font-semibold text-lg text-[#06281F] tabular-nums">
                          {threadPolls.length}
                        </span>
                        <span className="text-[11px] text-[#52655F]">Active poll{threadPolls.length === 1 ? '' : 's'}</span>
                      </div>
                    </section>
                  )}

                  {/* 4. Meet Your Neighbours (Community) or Group Members (Group) */}
                  {isCommunity && (() => {
                    const neighbours = [
                      { id: 'u-arjun', name: 'Arjun Kumar', initials: 'AK', status: 'connected', threadId: 'dm-arjun' },
                      { id: 'u-priya', name: 'Priya Reddy', initials: 'PR', status: 'connected', threadId: 'dm-priya' },
                      { id: 'u-dev', name: 'Dev Sharma', initials: 'DS', status: 'connect' },
                      { id: 'u-anjali', name: 'Anjali Rao', initials: 'AR', status: 'connect' },
                      { id: 'u-rishi', name: 'Rishi Menon', initials: 'RM', status: 'pending' },
                    ].filter((n) => !communityMemberSearch.trim() || n.name.toLowerCase().includes(communityMemberSearch.trim().toLowerCase()));

                    return (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-headline text-lg font-semibold text-[#06281F]">Meet your neighbours</h3>
                          <span className="text-xs font-medium text-[#006A62] tabular-nums">
                            View all ({activeThread.membersCount})
                          </span>
                        </div>

                        <div className="relative">
                          <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={communityMemberSearch}
                            onChange={(e) => setCommunityMemberSearch(e.target.value)}
                            placeholder="Search community members..."
                            className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-11 pr-10 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                          />
                          {communityMemberSearch && (
                            <button
                              type="button"
                              aria-label="Clear search"
                              onClick={() => setCommunityMemberSearch('')}
                              className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                          <div className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-full bg-[#06281F] text-[#02D8B4] font-headline text-xs font-semibold flex items-center justify-center shrink-0">
                                {myName.slice(0, 2).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                                  {myName} (You)
                                </span>
                                <span className="block text-xs text-[#52655F]">Member</span>
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium shrink-0">
                              You
                            </span>
                          </div>

                          {neighbours.map((n) => {
                            const isPending = n.status === 'pending' || sentConnectIds.includes(n.id);
                            return (
                              <div key={n.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-xs font-semibold flex items-center justify-center shrink-0">
                                    {n.initials}
                                  </span>
                                  <div className="min-w-0">
                                    <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                                      {n.name}
                                    </span>
                                    <span className="block text-xs text-[#52655F]">
                                      {n.status === 'connected'
                                        ? 'Connected'
                                        : isPending
                                          ? 'Invitation to connect sent'
                                          : 'Community member'}
                                    </span>
                                  </div>
                                </div>
                                {n.status === 'connected' ? (
                                  <button
                                    type="button"
                                    onClick={() => openThread(n.threadId)}
                                    className="min-h-9 px-3.5 rounded-full bg-[#E6F7F2] text-[#06281F] text-xs font-medium hover:bg-[#F3FFF9] transition cursor-pointer shrink-0"
                                  >
                                    Message
                                  </button>
                                ) : isPending ? (
                                  <span className="min-h-9 px-3 rounded-full bg-[#F4F8F6] border border-[#DEE5E1] text-[#52655F] text-[11px] font-medium inline-flex items-center shrink-0">
                                    Pending
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSentConnectIds((prev) => [...prev, n.id]);
                                      toast.success(`Connection request sent to ${n.name}!`);
                                    }}
                                    className="min-h-9 px-3.5 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-medium hover:bg-[#E6F7F2] transition cursor-pointer shrink-0"
                                  >
                                    Connect
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })()}

                  {!isDirect && !isCommunity && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">Group members</h3>
                        <span className="text-xs font-medium text-[#006A62] tabular-nums">
                          View all ({activeThread.membersCount})
                        </span>
                      </div>

                      <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                        <button
                          type="button"
                          onClick={() => setView('CREATE_GROUP_1')}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                              <UserPlus className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <span className="block font-headline text-sm font-semibold text-[#06281F]">Invite members</span>
                              <span className="block text-xs text-[#52655F]">Choose from your connections</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#006A62] shrink-0" />
                        </button>

                        {/* Current User Admin Row */}
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-full bg-[#06281F] text-[#02D8B4] font-headline text-xs font-semibold flex items-center justify-center shrink-0">
                              {myName.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                                {myName} (You)
                              </span>
                              <span className="block text-xs text-[#52655F]">Group creator</span>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium shrink-0">
                            Admin
                          </span>
                        </div>

                        {INITIAL_MEMBERS.slice(0, 4).map((m) => (
                          <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-xs font-semibold flex items-center justify-center shrink-0">
                                {m.initials}
                              </span>
                              <div className="min-w-0">
                                <span className="block font-headline text-sm font-semibold text-[#06281F] truncate">
                                  {m.name}
                                </span>
                                <span className="block text-xs text-[#52655F]">{m.role}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Manage ${m.name}`}
                              onClick={() => toast.info(`Manage ${m.name}`)}
                              className="w-9 h-9 rounded-full text-[#52655F] flex items-center justify-center hover:bg-[#F3FFF9] cursor-pointer shrink-0"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 5. Group Polls Section */}
                  {!isDirect && topPoll && (
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">Group polls</h3>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePollId(topPoll.id);
                            setView('POLL_DETAIL');
                          }}
                          className="text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
                        >
                          View all
                        </button>
                      </div>

                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#006A62]">
                            <BarChart3 className="w-4 h-4" /> ACTIVE POLL
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                            {topPoll.closed ? 'Closed' : 'Open'}
                          </span>
                        </div>

                        <h4 className="font-headline text-sm font-semibold text-[#06281F]">{topPoll.question}</h4>

                        {leadingOpt && (
                          <div className="bg-[#E6F7F2] rounded-xl p-3 space-y-2">
                            <span className="text-[11px] text-[#52655F]">Currently leading</span>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-headline text-sm font-semibold text-[#06281F]">
                                {leadingOpt.label}
                              </span>
                              <span className="font-headline text-lg font-semibold text-[#006A62] tabular-nums">
                                {leadingPct}%
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                              <div className="h-full rounded-full bg-[#008B80]" style={{ width: `${leadingPct}%` }} />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="text-[#52655F] tabular-nums">
                            {topPoll.totalVoters} votes · {topPoll.anonymous ? 'Anonymous' : 'Public'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActivePollId(topPoll.id);
                              setView('POLL_DETAIL');
                            }}
                            className="font-medium text-[#006A62] hover:underline cursor-pointer"
                          >
                            View results
                          </button>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* 6. Shared Content */}
                  <section className="space-y-3">
                    <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                      {isDirect ? 'Shared in this chat' : 'Shared in this group'}
                    </h3>
                    <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                      {[
                        { label: 'Photos & media', sub: 'No shared media yet', icon: ImageIcon },
                        { label: 'Pinned messages', sub: isDirect ? 'No pinned messages' : `1 pinned message · Welcome to ${activeThread.title}`, icon: Pin },
                        { label: 'Shared files', sub: 'No shared files yet', icon: FileText },
                      ].map((row) => {
                        const Icon = row.icon;
                        return (
                          <button
                            key={row.label}
                            type="button"
                            onClick={() => toast.info(`${row.label} opened`)}
                            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                                <Icon className="w-5 h-5" />
                              </span>
                              <div className="min-w-0">
                                <span className="block font-headline text-sm font-semibold text-[#06281F]">{row.label}</span>
                                <span className="block text-xs text-[#52655F] truncate">{row.sub}</span>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* 7. Group Privacy Card */}
                  <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
                    <span className="w-10 h-10 rounded-lg bg-white text-[#006A62] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <h4 className="font-headline text-sm font-semibold text-[#06281F]">A space for your people.</h4>
                      <p className="text-xs text-[#52655F]">
                        This conversation is accessible only to authorized members, subject to safety policies.
                      </p>
                    </div>
                  </div>

                  {/* 8. Safety & Membership */}
                  <section className="space-y-3">
                    <h3 className="font-headline text-lg font-semibold text-[#06281F]">Safety &amp; membership</h3>
                    <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                      <button
                        type="button"
                        onClick={() => toast.success('Report submitted to moderation')}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#B42318]/5 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-lg bg-[#B42318]/10 text-[#B42318] flex items-center justify-center shrink-0">
                            <Flag className="w-5 h-5" />
                          </span>
                          <div>
                            <span className="block font-headline text-sm font-semibold text-[#B42318]">
                              {isDirect ? 'Report resident' : 'Report group'}
                            </span>
                            <span className="block text-xs text-[#52655F]">Report inappropriate activity</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#52655F]" />
                      </button>

                      {!isDirect && (
                        <button
                          type="button"
                          onClick={() => {
                            toast.info(`Left ${activeThread.title}`);
                            setView('LIST');
                          }}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#B42318]/5 transition cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-10 h-10 rounded-lg bg-[#B42318]/10 text-[#B42318] flex items-center justify-center shrink-0">
                              <LogOut className="w-5 h-5" />
                            </span>
                            <div>
                              <span className="block font-headline text-sm font-semibold text-[#B42318]">Leave group</span>
                              <span className="block text-xs text-[#52655F]">Leave this private conversation</span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#52655F]" />
                        </button>
                      )}
                    </div>
                  </section>

                  <footer className="pt-1 pb-2 text-center text-xs text-[#52655F]">
                    Hostelzzz Connect · Lakeview Hostel
                  </footer>
                </div>
              </div>
            );
          })()}

          {/* HZ-CON-009: Create Group — Step 1: Select Members */}
          {view === 'CREATE_GROUP_1' && (() => {
            const selectedMembers = INITIAL_MEMBERS.filter((m) => selectedMemberIds.includes(m.id));
            const filteredMembers = INITIAL_MEMBERS.filter((m) => {
              const matchFilter = memberFilter === 'ALL' || selectedMemberIds.includes(m.id);
              const q = memberSearch.trim().toLowerCase();
              const matchSearch = !q || m.name.toLowerCase().includes(q) || m.room.toLowerCase().includes(q);
              return matchFilter && matchSearch;
            });
            const canContinue = selectedMemberIds.length >= 2;

            return (
              <div className="flex-1 flex flex-col bg-white overflow-hidden">
                <div className="flex-1 overflow-y-auto">
                  {/* 1. Signature Compact Deep Forest Create Group Header */}
                  <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
                    <svg
                      className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-30 pointer-events-none"
                      viewBox="0 0 180 180"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>

                    <div className="relative z-10 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setView('LIST')}
                            aria-label="Back to Connect"
                            className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                          >
                            <ArrowLeft className="w-5 h-5" />
                          </button>
                          <h2 className="font-headline text-xl font-semibold text-white">Create group</h2>
                        </div>
                        <span className="text-xs font-medium text-[#ABCEC0] shrink-0">Step 1 of 2</span>
                      </div>

                      {/* Two-segment progress indicator */}
                      <div className="grid grid-cols-2 gap-2" role="progressbar" aria-valuenow={1} aria-valuemin={1} aria-valuemax={2}>
                        <div className="h-1.5 rounded-full bg-[#02D8B4]" />
                        <div className="h-1.5 rounded-full bg-[#2D4D42]" />
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="space-y-1 min-w-0 flex-1">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                            GOOD TIMES START TOGETHER
                          </span>
                          <h3 className="font-headline text-2xl font-semibold text-white leading-tight">
                            Your people.
                            <span className="block text-[#02D8B4]">Your circle.</span>
                          </h3>
                          <p className="text-xs text-[#ABCEC0]">Bring your favourite connections together.</p>
                        </div>

                        <svg className="w-20 h-20 sm:w-24 sm:h-24 shrink-0" viewBox="0 0 96 96" fill="none" aria-hidden="true">
                          <circle cx="48" cy="48" r="38" stroke="#2D4D42" strokeWidth="1.25" strokeDasharray="4 4" />
                          <circle cx="48" cy="48" r="24" stroke="#008B80" strokeWidth="1.2" opacity="0.65" />
                          <circle cx="28" cy="46" r="6" fill="#16362C" stroke="#008B80" strokeWidth="1.5" />
                          <path d="M19 63C19 57.5 23 54 28 54C33 54 37 57.5 37 63" fill="#16362C" stroke="#008B80" strokeWidth="1.5" strokeLinecap="round" />
                          <circle cx="68" cy="46" r="6" fill="#16362C" stroke="#008B80" strokeWidth="1.5" />
                          <path d="M59 63C59 57.5 63 54 68 54C73 54 77 57.5 77 63" fill="#16362C" stroke="#008B80" strokeWidth="1.5" strokeLinecap="round" />
                          <circle cx="48" cy="39" r="7.5" fill="#16362C" stroke="#02D8B4" strokeWidth="1.75" />
                          <path d="M36 60C36 53.5 41.2 49.5 48 49.5C54.8 49.5 60 53.5 60 60" fill="#16362C" stroke="#02D8B4" strokeWidth="1.75" strokeLinecap="round" />
                          <circle cx="74" cy="22" r="10.5" fill="#02D8B4" />
                          <path d="M69.5 22L72.5 25L78.5 19" stroke="#06281F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                    </div>
                  </header>

                  <div className="p-4 sm:p-5 space-y-4">
                    {/* 2. Selected Connections Summary Card */}
                    <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-headline text-base font-semibold text-[#06281F] tabular-nums">
                            {selectedMemberIds.length} selected
                          </h4>
                          <p className="text-xs text-[#52655F]">
                            From your {INITIAL_MEMBERS.length} connections
                          </p>
                        </div>
                        {selectedMemberIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPrevSelectedBackup(selectedMemberIds);
                              setSelectedMemberIds([]);
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#006A62] hover:bg-white/60 transition cursor-pointer"
                          >
                            Clear all
                          </button>
                        )}
                      </div>

                      {selectedMembers.length === 0 ? (
                        <div className="flex items-center gap-3 bg-white/80 border border-[#D2E7DF] rounded-xl p-3">
                          <span className="w-10 h-10 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Users className="w-5 h-5" />
                          </span>
                          <div>
                            <span className="block font-headline text-xs font-semibold text-[#06281F]">Choose your people.</span>
                            <span className="block text-[11px] text-[#52655F]">Select at least 2 connections to continue.</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
                          {selectedMembers.map((m) => (
                            <div key={m.id} className="flex flex-col items-center gap-1 shrink-0 w-13">
                              <div className="relative">
                                <span className="w-11 h-11 rounded-full bg-white border border-[#D2E7DF] text-[#06281F] font-headline text-xs font-semibold flex items-center justify-center">
                                  {m.initials}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${m.name}`}
                                  onClick={() => toggleMember(m.id)}
                                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#06281F] text-white border border-white flex items-center justify-center hover:bg-[#008B80] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="text-[11px] text-[#06281F] truncate w-full text-center">
                                {m.name.split(' ')[0]}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {prevSelectedBackup && selectedMemberIds.length === 0 && (
                        <div className="flex items-center justify-between gap-2 bg-white border border-[#D2E7DF] rounded-xl px-3 py-2 text-xs">
                          <span className="text-[#06281F]">Draft selections cleared.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMemberIds(prevSelectedBackup);
                              setPrevSelectedBackup(null);
                            }}
                            className="font-medium text-[#006A62] hover:underline cursor-pointer"
                          >
                            Undo
                          </button>
                        </div>
                      )}

                      <div className="pt-2.5 border-t border-[#D2E7DF] flex items-center gap-2 text-xs text-[#06281F]">
                        <Users className="w-4 h-4 text-[#006A62] shrink-0" />
                        <span>{selectedMemberIds.length + 1} potential group members, including you.</span>
                      </div>
                    </section>

                    {/* 3. Connection Search Field */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search your connections..."
                        className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-11 pr-10 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                      />
                      {memberSearch && (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => setMemberSearch('')}
                          className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 hover:bg-[#F3FFF9] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* 4. Filter Capsules & Connections List */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-headline text-base font-semibold text-[#06281F]">My connections</h4>
                        <span className="text-xs text-[#52655F] tabular-nums">{INITIAL_MEMBERS.length} people</span>
                      </div>

                      <div className="flex items-center gap-2" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={memberFilter === 'ALL'}
                          onClick={() => setMemberFilter('ALL')}
                          className={`min-h-9 px-4 rounded-full text-xs font-medium transition cursor-pointer ${
                            memberFilter === 'ALL'
                              ? 'bg-[#06281F] text-white'
                              : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                          }`}
                        >
                          All connections
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={memberFilter === 'SELECTED'}
                          onClick={() => setMemberFilter('SELECTED')}
                          className={`min-h-9 px-4 rounded-full text-xs font-medium transition tabular-nums cursor-pointer ${
                            memberFilter === 'SELECTED'
                              ? 'bg-[#06281F] text-white'
                              : 'bg-white border border-[#DEE5E1] text-[#06281F]'
                          }`}
                        >
                          Selected ({selectedMemberIds.length})
                        </button>
                      </div>

                      <div className="space-y-2">
                        {filteredMembers.map((m) => {
                          const selected = selectedMemberIds.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              role="checkbox"
                              aria-checked={selected}
                              onClick={() => {
                                toggleMember(m.id);
                                setPrevSelectedBackup(null);
                              }}
                              className={`w-full min-h-16 rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                                selected
                                  ? 'border-[#008B80]/50 bg-[#F3FFF9]'
                                  : 'border-[#DEE5E1] bg-white hover:border-[#008B80]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-sm font-semibold flex items-center justify-center shrink-0">
                                  {m.initials}
                                </span>
                                <div className="min-w-0">
                                  <span className="block text-sm font-semibold text-[#06281F] truncate">{m.name}</span>
                                  <span className="block text-xs text-[#52655F] truncate">
                                    {m.room} · <span className="text-[#006A62]">Connected</span>
                                  </span>
                                </div>
                              </div>
                              {selected ? (
                                <span className="w-6 h-6 rounded-full bg-[#008B80] text-white flex items-center justify-center shrink-0">
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              ) : (
                                <span className="w-6 h-6 rounded-full border-2 border-[#DEE5E1] bg-white shrink-0" />
                              )}
                            </button>
                          );
                        })}
                        {filteredMembers.length === 0 && (
                          <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6 text-center text-xs text-[#52655F]">
                            No matching connections found.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 6. Privacy Note */}
                    <div className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-2xl p-3.5 flex items-start gap-3">
                      <span className="w-9 h-9 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="font-headline text-xs font-semibold text-[#06281F]">Your group, your choice.</h4>
                        <p className="text-[11px] text-[#52655F]">
                          Only selected connections will receive invitations. They can choose whether to join.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 7. Contextual Deep Forest Bottom Action Dock */}
                <div className="bg-[#06281F] rounded-t-[24px] md:rounded-t-none px-4 py-4 border-t border-[#2D4D42] space-y-3 shrink-0">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="block font-headline text-sm font-semibold text-white tabular-nums">
                        {selectedMemberIds.length} connection{selectedMemberIds.length === 1 ? '' : 's'} selected
                      </span>
                      <span className="block text-xs text-[#ABCEC0]">Step 1 of 2 · Select members</span>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-[#02D8B4] shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!canContinue}
                    onClick={() => setView('CREATE_GROUP_2')}
                    className={`w-full min-h-12 rounded-2xl font-headline text-sm font-semibold inline-flex items-center justify-center gap-2 transition ${
                      canContinue
                        ? 'bg-[#02D8B4] text-[#06281F] hover:bg-[#E6F7F2] cursor-pointer'
                        : 'bg-[#16362C] text-[#ABCEC0] cursor-not-allowed'
                    }`}
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* HZ-CON-010: Create Group — Step 2: Name, Photo & Settings */}
          {view === 'CREATE_GROUP_2' && (() => {
            const selectedMembers = INITIAL_MEMBERS.filter((m) => selectedMemberIds.includes(m.id));
            const nameValid = groupName.trim().length > 0;

            return (
              <form onSubmit={handleCreateGroup} className="flex-1 flex flex-col bg-white overflow-hidden">
                <div className="flex-1 overflow-y-auto">
                  {/* 1. Signature Compact Deep Forest Header */}
                  <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
                    <svg
                      className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-30 pointer-events-none"
                      viewBox="0 0 180 180"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>

                    <div className="relative z-10 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setView('CREATE_GROUP_1')}
                            aria-label="Back to select members"
                            className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                          >
                            <ArrowLeft className="w-5 h-5" />
                          </button>
                          <h2 className="font-headline text-xl font-semibold text-white">Create group</h2>
                        </div>
                        <span className="text-xs font-medium text-[#ABCEC0] shrink-0">Step 2 of 2</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2" role="progressbar" aria-valuenow={2} aria-valuemin={1} aria-valuemax={2}>
                        <div className="h-1.5 rounded-full bg-[#02D8B4]" />
                        <div className="h-1.5 rounded-full bg-[#02D8B4]" />
                      </div>

                      <div className="space-y-1 pt-1">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                          GIVE YOUR CIRCLE AN IDENTITY
                        </span>
                        <h3 className="font-headline text-2xl font-semibold text-white leading-tight">
                          Make it <span className="text-[#02D8B4]">yours.</span>
                        </h3>
                        <p className="text-xs text-[#ABCEC0]">
                          Every great group deserves its own little identity.
                        </p>
                      </div>
                    </div>
                  </header>

                  <div className="p-4 sm:p-5 space-y-5">
                    {/* 2. Premium Group Avatar Card */}
                    <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col items-center text-center gap-3">
                      <div className="w-24 h-24 rounded-full bg-[#06281F] border-4 border-[#E6F7F2] flex items-center justify-center shrink-0">
                        <div className="w-20 h-20 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center">
                          <Clapperboard className="w-9 h-9 text-[#02D8B4]" />
                        </div>
                      </div>

                      <div className="flex flex-col items-center gap-1">
                        <h4 className="font-headline text-sm font-semibold text-[#06281F]">Group photo</h4>
                        <button
                          type="button"
                          onClick={() => setPhotoSheetOpen(true)}
                          className="min-h-10 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium text-[#006A62] hover:bg-[#E6F7F2] transition cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Change group photo</span>
                        </button>
                        <p className="text-[11px] text-[#52655F]">Optional · Choose a photo or keep an icon.</p>
                      </div>
                    </section>

                    {/* 3. Group Details Section */}
                    <section className="space-y-3">
                      <h4 className="font-headline text-lg font-semibold text-[#06281F]">Group details</h4>

                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-4">
                        <div className="space-y-1.5">
                          <label htmlFor="group-name-input" className="block text-xs font-medium text-[#06281F]">
                            Group name <span className="text-[#B42318]">*</span>
                          </label>
                          <div className="relative">
                            <Users className="w-4 h-4 text-[#52655F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="group-name-input"
                              required
                              value={groupName}
                              onChange={(e) => setGroupName(e.target.value)}
                              placeholder="e.g. Avengers Movie Plan"
                              className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-10 pr-10 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                            />
                            {nameValid && (
                              <CheckCircle2 className="w-4 h-4 text-[#006A62] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            )}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label htmlFor="group-desc-input" className="font-medium text-[#06281F]">Description</label>
                            <span className="text-[#52655F]">Optional</span>
                          </div>
                          <textarea
                            id="group-desc-input"
                            rows={3}
                            value={groupDesc}
                            onChange={(e) => setGroupDesc(e.target.value)}
                            placeholder="Tell everyone what this group is about..."
                            className="w-full rounded-2xl bg-white border border-[#DEE5E1] p-3.5 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80] resize-none"
                          />
                          <p className="text-[11px] text-[#52655F]">Tell your friends what this group is all about.</p>
                        </div>
                      </div>
                    </section>

                    {/* 4. Selected Members Review */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-headline text-lg font-semibold text-[#06281F]">Selected members</h4>
                        <button
                          type="button"
                          onClick={() => setView('CREATE_GROUP_1')}
                          className="px-2 py-1 text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>

                      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-4">
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <UserPlus className="w-5 h-5" />
                          </span>
                          <div>
                            <span className="block font-headline text-sm font-semibold text-[#06281F] tabular-nums">
                              {selectedMembers.length} connection{selectedMembers.length === 1 ? '' : 's'}
                            </span>
                            <span className="block text-xs text-[#52655F]">Ready to invite</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-y-3 gap-x-2">
                          {selectedMembers.map((m) => (
                            <div key={m.id} className="flex flex-col items-center gap-1 min-w-0">
                              <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-xs font-semibold flex items-center justify-center">
                                {m.initials}
                              </span>
                              <span className="text-[11px] text-[#06281F] truncate w-full text-center">
                                {m.name.split(' ')[0]}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="pt-3 border-t border-[#DEE5E1] flex items-center gap-2 text-xs text-[#52655F]">
                          <Users className="w-4 h-4 text-[#006A62] shrink-0" />
                          <span>{selectedMembers.length + 1} potential members, including you.</span>
                        </div>
                      </div>
                    </section>

                    {/* 5. Group Settings Section */}
                    <section className="space-y-3">
                      <h4 className="font-headline text-lg font-semibold text-[#06281F]">Group settings</h4>

                      <div className="bg-white border border-[#DEE5E1] rounded-2xl overflow-hidden divide-y divide-[#DEE5E1]">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 mt-0.5">
                              <Lock className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <span className="block font-headline text-sm font-semibold text-[#06281F]">Private group</span>
                              <span className="block text-xs text-[#52655F]">
                                Only invited and joined members can access the group.
                              </span>
                            </div>
                          </div>
                          <Lock className="w-4 h-4 text-[#52655F] shrink-0" />
                        </div>

                        <button
                          type="button"
                          onClick={() => setPermSheetOpen(true)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 mt-0.5">
                              <UserPlus className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <span className="block font-headline text-sm font-semibold text-[#06281F]">Who can invite members?</span>
                              <span className="block text-xs font-medium text-[#006A62]">
                                {membersCanInvite ? 'All members' : 'Admins only'}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#52655F] shrink-0" />
                        </button>

                        <label className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F3FFF9] transition">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-lg bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0 mt-0.5">
                              <BarChart3 className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <span className="block font-headline text-sm font-semibold text-[#06281F]">Create polls</span>
                              <span className="block text-xs text-[#52655F]">
                                {membersCanPoll ? 'All joined members' : 'Admins only'}
                              </span>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={membersCanPoll}
                            onChange={(e) => setMembersCanPoll(e.target.checked)}
                            className="w-4 h-4 accent-[#006A62] shrink-0"
                          />
                        </label>
                      </div>
                    </section>

                    {/* 6. Consent-Based Invitation Privacy Info */}
                    <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
                      <span className="w-10 h-10 rounded-lg bg-white text-[#006A62] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </span>
                      <div className="space-y-0.5">
                        <h4 className="font-headline text-sm font-semibold text-[#06281F]">
                          Good connections start with consent.
                        </h4>
                        <p className="text-xs text-[#52655F]">
                          Your selected connections will receive invitations. They can accept or decline before joining.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 7. Final Group Creation Action Dock */}
                <div className="bg-[#06281F] rounded-t-[24px] md:rounded-t-none px-4 py-4 border-t border-[#2D4D42] space-y-3 shrink-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="block font-headline text-sm font-semibold text-white truncate">
                        Ready to bring everyone together?
                      </span>
                      <span className="block text-xs text-[#ABCEC0]">
                        {isPrivateGroup ? 'Private group' : 'Group'} · {selectedMembers.length} invitation{selectedMembers.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-[#02D8B4] shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={!nameValid}
                    className={`w-full min-h-12 rounded-2xl font-headline text-sm font-semibold inline-flex items-center justify-center gap-2 transition ${
                      nameValid
                        ? 'bg-[#02D8B4] text-[#06281F] hover:bg-[#E6F7F2] cursor-pointer'
                        : 'bg-[#16362C] text-[#ABCEC0] cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Create group &amp; invite</span>
                  </button>
                </div>

                {/* Photo Selection Sheet */}
                {photoSheetOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
                    onClick={() => setPhotoSheetOpen(false)}
                  >
                    <div
                      className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-2xl p-5 space-y-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" />
                      <h4 className="font-headline text-lg font-semibold text-[#06281F]">Group photo</h4>
                      <div className="flex flex-col gap-2">
                        {[
                          { label: 'Choose from gallery', icon: ImageIcon },
                          { label: 'Take a photo', icon: Camera },
                        ].map((opt) => {
                          const Icon = opt.icon;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                setPhotoSheetOpen(false);
                                toast.info(`${opt.label} opened`);
                              }}
                              className="w-full min-h-12 px-4 rounded-xl border border-[#DEE5E1] flex items-center gap-3 text-[#06281F] text-sm font-medium hover:bg-[#F3FFF9] cursor-pointer"
                            >
                              <Icon className="w-5 h-5 text-[#006A62]" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setPhotoSheetOpen(false)}
                          className="w-full min-h-12 rounded-xl bg-[#F3FFF9] text-[#06281F] text-sm font-medium mt-1 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Invitation Permission Sheet */}
                {permSheetOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
                    onClick={() => setPermSheetOpen(false)}
                  >
                    <div
                      className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-2xl p-5 space-y-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" />
                      <h4 className="font-headline text-lg font-semibold text-[#06281F]">Who can invite members?</h4>
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMembersCanInvite(false);
                            setPermSheetOpen(false);
                          }}
                          className={`w-full p-3.5 rounded-xl text-left flex flex-col gap-0.5 cursor-pointer ${
                            !membersCanInvite
                              ? 'border-2 border-[#008B80] bg-[#F3FFF9]'
                              : 'border border-[#DEE5E1] bg-white'
                          }`}
                        >
                          <span className="font-headline font-semibold text-sm text-[#06281F]">Admins only</span>
                          <span className="text-xs text-[#52655F]">Only authorized group administrators can send invitations.</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMembersCanInvite(true);
                            setPermSheetOpen(false);
                          }}
                          className={`w-full p-3.5 rounded-xl text-left flex flex-col gap-0.5 cursor-pointer ${
                            membersCanInvite
                              ? 'border-2 border-[#008B80] bg-[#F3FFF9]'
                              : 'border border-[#DEE5E1] bg-white'
                          }`}
                        >
                          <span className="font-headline font-semibold text-sm text-[#06281F]">All members</span>
                          <span className="text-xs text-[#52655F]">Joined members can invite their eligible accepted connections.</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </form>
            );
          })()}

          {/* CN-POLL-01 / HZ-CON-013: Create Poll */}
          {view === 'CREATE_POLL' && (() => {
            const trimmedQ = pollQuestion.trim();
            const nonEmpty = pollOptions.map((o) => o.trim()).filter(Boolean);
            const hasEmpty = pollOptions.some((o) => o.trim().length === 0);
            const uniqueCount = new Set(nonEmpty.map((o) => o.toLowerCase())).size;
            const isValid =
              trimmedQ.length >= 5 &&
              nonEmpty.length >= 2 &&
              !hasEmpty &&
              uniqueCount === nonEmpty.length;
            const isDirty = trimmedQ.length > 0 || nonEmpty.length > 0;

            return (
              <div className="flex-1 flex flex-col bg-[#F4F8F6] overflow-hidden">
                {/* 1. Solid Deep Forest Header */}
                <header className="bg-[#06281F] text-white pt-4 pb-5 px-5 rounded-b-[28px] md:rounded-b-none">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => (isDirty ? setDiscardPollOpen(true) : setView('CHAT'))}
                      aria-label={`Back to ${activeThread.title}`}
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline text-xl font-semibold text-white truncate">
                        Create Poll
                      </h2>
                      <div className="flex items-center gap-1.5 text-[#ABCEC0] min-w-0">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <p className="text-xs truncate">
                          Posting to {activeThread.title} · {activeThread.membersCount || 8} members
                        </p>
                      </div>
                    </div>
                  </div>
                </header>

                {/* 2. Form Card */}
                <form
                  id="cn-create-poll-form"
                  onSubmit={handleCreatePoll}
                  noValidate
                  className="flex-1 overflow-y-auto px-4 sm:px-5 pt-4 pb-6"
                >
                  <div className="bg-white border border-[#DEE5E1] rounded-3xl p-5 shadow-sm flex flex-col gap-5 max-w-xl mx-auto">
                    {/* Question */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="cn-poll-q" className="text-xs font-medium text-[#06281F]">
                        Your question <span className="text-[#B42318]">*</span>
                      </label>
                      <textarea
                        id="cn-poll-q"
                        rows={2}
                        maxLength={150}
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        placeholder="Which showtime works for everyone?"
                        className="w-full min-h-14 max-h-32 p-3.5 rounded-2xl border border-[#DEE5E1] bg-white text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:outline-none resize-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        {trimmedQ.length > 0 && trimmedQ.length < 5 ? (
                          <p className="text-xs text-[#B42318]">
                            Enter a question (at least 5 characters)
                          </p>
                        ) : (
                          <span />
                        )}
                        <span className="text-xs text-[#52655F] tabular-nums">
                          {pollQuestion.length}/150
                        </span>
                      </div>
                    </div>

                    {/* Options */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#06281F]">Options</span>
                        <span className="text-xs text-[#52655F]">Add 2 to 10 options</span>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {pollOptions.map((opt, idx) => (
                          <div
                            key={idx}
                            className="min-h-12 px-3 py-2 rounded-2xl border border-[#DEE5E1] bg-white flex items-center gap-2.5 focus-within:border-[#006A62]"
                          >
                            <span className="w-7 h-7 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              maxLength={60}
                              value={opt}
                              onChange={(e) => {
                                const next = [...pollOptions];
                                next[idx] = e.target.value;
                                setPollOptions(next);
                              }}
                              placeholder={`Option ${idx + 1}`}
                              aria-label={`Option ${idx + 1}`}
                              className="flex-1 min-w-0 border-0 bg-transparent p-0 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none"
                            />
                            {pollOptions.length > 2 && (
                              <button
                                type="button"
                                aria-label={`Remove option ${idx + 1}`}
                                onClick={() =>
                                  setPollOptions(pollOptions.filter((_, i) => i !== idx))
                                }
                                className="w-9 h-9 rounded-full flex items-center justify-center text-[#52655F] hover:text-[#B42318] cursor-pointer shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {nonEmpty.length >= 2 && uniqueCount !== nonEmpty.length && (
                        <p className="text-xs text-[#B42318]">Each option must be different</p>
                      )}

                      {pollOptions.length < 10 ? (
                        <button
                          type="button"
                          onClick={() => setPollOptions([...pollOptions, ''])}
                          className="min-h-10 px-1 inline-flex items-center gap-1.5 font-semibold text-sm text-[#006A62] hover:underline w-fit cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add option</span>
                        </button>
                      ) : (
                        <p className="text-xs text-[#52655F]">Maximum 10 options reached</p>
                      )}
                    </div>

                    {/* Poll Settings */}
                    <div className="flex flex-col gap-2">
                      <div className="rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
                        <div className="min-h-14 px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="font-medium text-sm text-[#06281F]">
                              Allow multiple answers
                            </span>
                            <span className="text-xs text-[#52655F]">
                              Members can pick more than one option
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={pollMultiple}
                            onClick={() => setPollMultiple((v) => !v)}
                            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                              pollMultiple ? 'bg-[#006A62]' : 'bg-[#DEE5E1]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                                pollMultiple ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="min-h-14 px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="font-medium text-sm text-[#06281F]">
                              Anonymous voting
                            </span>
                            <span className="text-xs text-[#52655F]">
                              Members see vote counts, but not who voted for what
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={pollAnonymous}
                            onClick={() => setPollAnonymous((v) => !v)}
                            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                              pollAnonymous ? 'bg-[#006A62]' : 'bg-[#DEE5E1]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                                pollAnonymous ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpirySheetOpen(true)}
                          className="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8F6] transition cursor-pointer"
                        >
                          <span className="font-medium text-sm text-[#06281F]">Poll ends</span>
                          <span className="flex items-center gap-1 text-[#52655F] shrink-0 text-sm">
                            <span>{pollEnds}</span>
                            <ChevronRight className="w-4 h-4" />
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 px-1 text-[#52655F]">
                        <Info className="w-4 h-4 shrink-0" />
                        <p className="text-xs">
                          Settings can&apos;t be changed after the poll is created.
                        </p>
                      </div>
                    </div>
                  </div>
                </form>

                {/* Sticky Action Bar */}
                <div className="bg-white border-t border-[#DEE5E1] px-5 py-3">
                  <button
                    type="submit"
                    form="cn-create-poll-form"
                    disabled={!isValid}
                    className={`w-full max-w-xl mx-auto min-h-12 px-5 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center transition ${
                      isValid
                        ? 'bg-[#006A62] text-white hover:bg-[#06281F] cursor-pointer'
                        : 'bg-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                    }`}
                  >
                    Create Poll
                  </button>
                </div>

                {/* Poll End Time Bottom Sheet */}
                {expirySheetOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center sm:p-4"
                    onClick={() => setExpirySheetOpen(false)}
                  >
                    <div
                      className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-[#DEE5E1] p-5 pb-8 sm:pb-5 flex flex-col gap-3 shadow-xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="w-10 h-1 rounded-full bg-[#DEE5E1] mx-auto sm:hidden" aria-hidden="true" />
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          Poll ends
                        </h3>
                        <button
                          type="button"
                          aria-label="Close picker"
                          onClick={() => setExpirySheetOpen(false)}
                          className="w-10 h-10 rounded-full flex items-center justify-center text-[#52655F] hover:bg-[#F4F8F6] cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                      <div className="flex flex-col divide-y divide-[#DEE5E1]">
                        {['No end time', '1 hour', '24 hours', '3 days', 'Custom date & time'].map(
                          (opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setPollEnds(opt);
                                setExpirySheetOpen(false);
                              }}
                              className="min-h-12 px-2 flex items-center justify-between text-left text-sm text-[#06281F] hover:bg-[#E6F7F2] rounded-xl cursor-pointer"
                            >
                              <span>{opt}</span>
                              {pollEnds === opt && <Check className="w-4 h-4 text-[#006A62]" />}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Discard Poll Dialog */}
                {discardPollOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-5"
                    onClick={() => setDiscardPollOpen(false)}
                  >
                    <div
                      className="w-full max-w-sm bg-white rounded-3xl border border-[#DEE5E1] p-5 flex flex-col gap-3 shadow-xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                        Discard this poll?
                      </h3>
                      <p className="text-sm text-[#52655F]">
                        Your question and options haven&apos;t been posted yet.
                      </p>
                      <div className="flex items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setDiscardPollOpen(false)}
                          className="flex-1 min-h-12 rounded-2xl border border-[#DEE5E1] bg-white text-[#06281F] font-semibold text-sm hover:bg-[#F4F8F6] cursor-pointer"
                        >
                          Keep editing
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDiscardPollOpen(false);
                            setPollQuestion('');
                            setPollOptions(['', '']);
                            setView('CHAT');
                          }}
                          className="flex-1 min-h-12 rounded-2xl border border-[#B42318] bg-white text-[#B42318] font-semibold text-sm hover:bg-[#F4F8F6] cursor-pointer"
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* HZ-CON-014: Poll Voting & Results */}
          {view === 'POLL_DETAIL' && activePoll && (() => {
            const totalVotes = activePoll.options.reduce((sum, o) => sum + o.votes, 0);
            const maxVotes = Math.max(0, ...activePoll.options.map((o) => o.votes));
            const pollThread = threads.find((t) => t.id === activePoll.threadId) || activeThread;
            const totalMembers = Math.max(pollThread?.membersCount || 11, totalVotes);
            const participationPct = Math.min(100, Math.round((totalVotes / Math.max(1, totalMembers)) * 100));
            const yetToVote = Math.max(0, totalMembers - totalVotes);

            return (
              <div className="flex-1 flex flex-col bg-white overflow-hidden">
                <div className="flex-1 overflow-y-auto">
                  {/* 1. Signature Deep Forest Poll Results Header */}
                  <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
                    <svg
                      className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-30 pointer-events-none"
                      viewBox="0 0 180 180"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>

                    <div className="relative z-10 flex flex-col gap-4">
                      {/* Top Navigation Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setView('CHAT')}
                            aria-label="Back to group chat"
                            className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                          >
                            <ArrowLeft className="w-5 h-5" />
                          </button>
                          <h2 className="font-headline text-xl font-semibold text-white">Poll results</h2>
                        </div>

                        <span className="px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#02D8B4] inline-flex items-center gap-1.5 shrink-0">
                          <span className={`w-2 h-2 rounded-full ${activePoll.closed ? 'bg-[#ABCEC0]' : 'bg-[#02D8B4]'}`} />
                          <span>{activePoll.closed ? 'Closed' : 'Live poll'}</span>
                        </span>
                      </div>

                      {/* Group Context Row */}
                      <div className="flex items-center justify-between gap-3 bg-[#16362C] border border-[#2D4D42] rounded-xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-[#06281F] text-[#02D8B4] flex items-center justify-center shrink-0">
                            {pollThread?.type === 'COMMUNITY' ? (
                              <Building2 className="w-4 h-4" />
                            ) : (
                              <Clapperboard className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span className="block font-headline text-sm font-semibold text-white truncate">
                              {pollThread?.title}
                            </span>
                            <span className="block text-xs text-[#ABCEC0]">
                              {pollThread?.type === 'COMMUNITY' ? 'Official community' : 'Private group'} · {totalMembers} members
                            </span>
                          </div>
                        </div>
                        <Lock className="w-4 h-4 text-[#ABCEC0] shrink-0" />
                      </div>

                      {/* Poll Question */}
                      <div className="space-y-1.5 pt-0.5">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                          {pollThread?.type === 'COMMUNITY' ? 'COMMUNITY POLL' : 'GROUP POLL'}
                        </span>
                        <h3 className="font-headline text-xl sm:text-2xl font-semibold text-white leading-snug">
                          {activePoll.question}
                        </h3>
                        <p className="text-xs text-[#ABCEC0]">
                          {activePoll.multiple ? 'Multiple choice' : 'Single choice'} · {activePoll.anonymous ? 'Anonymous voting' : 'Public voting'}
                        </p>
                      </div>
                    </div>
                  </header>

                  <div className="p-4 sm:p-5 space-y-5">
                    {/* 2. Participation Summary Card */}
                    <section className="bg-[#F3FFF9] border border-[#D2E7DF] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="font-headline text-sm font-semibold text-[#06281F]">Participation</h4>
                          <p className="text-xs text-[#52655F]">
                            {totalVotes} of {totalMembers} members voted · {yetToVote} yet to vote
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] font-headline text-sm font-semibold text-[#006A62] tabular-nums shrink-0">
                          {participationPct}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#E6F7F2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#008B80] transition-all duration-300"
                          style={{ width: `${participationPct}%` }}
                        />
                      </div>
                    </section>

                    {/* 3. Interactive Poll Options & Live Results */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-headline text-lg font-semibold text-[#06281F]">Live results</h4>
                        <span className="text-xs font-medium text-[#52655F] tabular-nums">
                          {totalVotes} total votes
                        </span>
                      </div>

                      <div className="space-y-3">
                        {activePoll.options.map((opt) => {
                          const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                          const isSelected = activePoll.myVotes.includes(opt.id);
                          const isLeading = opt.votes === maxVotes && opt.votes > 0;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={activePoll.closed}
                              onClick={() => handleVote(activePoll.id, opt.id)}
                              className={`w-full text-left rounded-2xl p-4 flex flex-col gap-2.5 transition ${
                                isSelected
                                  ? 'border-2 border-[#008B80] bg-[#F3FFF9]'
                                  : 'border border-[#DEE5E1] bg-white hover:border-[#008B80]'
                              } ${activePoll.closed ? 'opacity-90 cursor-default' : 'cursor-pointer'}`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {isSelected ? (
                                    <span className="w-5 h-5 rounded-full bg-[#008B80] text-white flex items-center justify-center shrink-0">
                                      <Check className="w-3.5 h-3.5" />
                                    </span>
                                  ) : (
                                    <span className="w-5 h-5 rounded-full border-2 border-[#DEE5E1] shrink-0" />
                                  )}
                                  <span className="font-headline text-sm font-semibold text-[#06281F]">
                                    {opt.label}
                                  </span>
                                </div>
                                <span className={`font-headline text-sm font-semibold tabular-nums shrink-0 ${isSelected ? 'text-[#006A62]' : 'text-[#06281F]'}`}>
                                  {pct}%
                                </span>
                              </div>

                              <div className={`w-full h-2 rounded-full overflow-hidden ${isSelected ? 'bg-[#E6F7F2]' : 'bg-[#F4F8F6]'}`}>
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${isSelected ? 'bg-[#008B80]' : 'bg-[#52655F]/40'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-[#52655F] tabular-nums">
                                  {opt.votes} vote{opt.votes === 1 ? '' : 's'}
                                </span>
                                <span className="flex items-center gap-1.5">
                                  {isLeading && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                                      Leading
                                    </span>
                                  )}
                                  {isSelected && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#06281F] text-white text-[11px] font-medium">
                                      Your vote
                                    </span>
                                  )}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* 4. Privacy Card */}
                    <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-start gap-3">
                      <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </span>
                      <div className="space-y-0.5">
                        <h4 className="font-headline text-sm font-semibold text-[#06281F]">
                          {activePoll.anonymous ? 'Anonymous voting' : 'Community transparency'}
                        </h4>
                        <p className="text-xs text-[#52655F]">
                          {activePoll.anonymous
                            ? 'Individual votes are hidden. Only total counts and percentages are visible to members.'
                            : 'Counts update live as members vote.'}
                        </p>
                      </div>
                    </section>

                    {/* 5. Manage Poll Card */}
                    <section className="bg-white border border-[#DEE5E1] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-headline text-sm font-semibold text-[#06281F]">Manage poll</h4>
                        <span className="text-[11px] text-[#52655F]">Creator controls</span>
                      </div>

                      <div className="flex items-center gap-2.5 py-2 border-t border-[#DEE5E1] text-xs">
                        <Clock className="w-4 h-4 text-[#52655F] shrink-0" />
                        <div>
                          <span className="block text-[#52655F]">Deadline</span>
                          <span className="font-medium text-[#06281F]">
                            {activePoll.closed ? 'Closed · Final results locked' : 'No deadline · Manual closure'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPolls((prev) => prev.map((p) => (p.id === activePoll.id ? { ...p, closed: !p.closed } : p)));
                          toast.info(activePoll.closed ? 'Poll reopened' : 'Poll closed');
                        }}
                        className={`w-full min-h-12 rounded-full border text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                          activePoll.closed
                            ? 'border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F3FFF9]'
                            : 'border-[#B42318]/30 bg-white text-[#B42318] hover:bg-[#B42318]/5'
                        }`}
                      >
                        <Lock className="w-4 h-4" />
                        <span>{activePoll.closed ? 'Reopen poll' : 'Close poll'}</span>
                      </button>
                    </section>
                  </div>
                </div>

                {/* 6. Deep Forest Bottom Action Dock */}
                <div className="bg-[#06281F] rounded-t-[24px] md:rounded-t-none px-4 py-4 border-t border-[#2D4D42] shrink-0">
                  <button
                    type="button"
                    onClick={() => setView('CHAT')}
                    className="w-full min-h-12 rounded-full bg-[#02D8B4] text-[#06281F] font-headline text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#E6F7F2] transition cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Back to group chat</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* HZ-CON-002: Discover Residents */}
          {view === 'DISCOVER' && (() => {
            const discoverPeople = [
              {
                id: 'u-dev',
                name: 'Dev Sharma',
                initials: 'DS',
                bio: 'Always up for a game or a good movie.',
                interests: ['Cricket', 'Movies'],
                tags: ['SHARED', 'SIMILAR'],
              },
              {
                id: 'u-anjali',
                name: 'Anjali Rao',
                initials: 'AR',
                bio: 'Enjoys creativity, books and photography.',
                interests: ['Photography', 'Reading'],
                tags: ['SHARED', 'LANGUAGE'],
              },
              {
                id: 'u-nikhil',
                name: 'Nikhil Rao',
                initials: 'NR',
                bio: 'Music enthusiast and weekend explorer.',
                interests: ['Music', 'Travel'],
                tags: ['LANGUAGE', 'SIMILAR'],
              },
              {
                id: 'u-meera',
                name: 'Meera Iyer',
                initials: 'MI',
                bio: 'Interested in learning and meeting new people.',
                interests: ['Reading', 'Learning'],
                tags: ['SHARED', 'LANGUAGE', 'SIMILAR'],
              },
            ].filter((p) => {
              if (blockedResidentIds.includes(p.id)) return false;
              const q = discoverSearch.trim().toLowerCase();
              const matchSearch =
                !q ||
                p.name.toLowerCase().includes(q) ||
                p.interests.some((i) => i.toLowerCase().includes(q));
              const matchFilter = discoverFilter === 'ALL' || p.tags.includes(discoverFilter);
              return matchSearch && matchFilter;
            });

            return (
              <div className="flex-1 overflow-y-auto bg-white">
                {/* 1. Compact Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-6 px-4 sm:px-5 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-30 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setView('LIST')}
                        aria-label="Back to Hostelzzz Connect"
                        className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <h2 className="font-headline text-xl font-semibold text-white truncate">Discover residents</h2>
                      <button
                        type="button"
                        aria-label="Discovery preferences"
                        onClick={() => openPrivacyView('DISCOVER')}
                        className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                      >
                        <SlidersHorizontal className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#02D8B4] block">
                        GOOD STAYS. GREAT CONNECTIONS.
                      </span>
                      <h3 className="font-headline text-2xl font-semibold text-white leading-tight">
                        Find your <span className="text-[#02D8B4]">people.</span>
                      </h3>
                      <p className="text-xs text-[#ABCEC0]">
                        Discover residents, share interests and build meaningful connections at your hostel.
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs text-white">
                      <Building2 className="w-4 h-4 text-[#02D8B4]" />
                      <span>Lakeview Hostel · Kondapur</span>
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 space-y-4">
                  {/* 2. Discovery Navigation Tabs */}
                  <nav className="bg-white border border-[#DEE5E1] rounded-2xl p-1.5 grid grid-cols-3 gap-1">
                    <span className="min-h-10 px-2 rounded-xl bg-[#02D8B4] text-[#06281F] font-semibold text-xs flex items-center justify-center">
                      Discover
                    </span>
                    <button
                      type="button"
                      onClick={() => openRequestsView('received', 'DISCOVER')}
                      className="min-h-10 px-2 rounded-xl text-[#52655F] text-xs font-medium flex items-center justify-center gap-1 hover:bg-[#F3FFF9] hover:text-[#06281F] cursor-pointer"
                    >
                      <span>Requests</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] tabular-nums">
                        {pendingCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openConnectionsView('DISCOVER')}
                      className="min-h-10 px-2 rounded-xl text-[#52655F] text-xs font-medium flex items-center justify-center gap-1 hover:bg-[#F3FFF9] hover:text-[#06281F] cursor-pointer"
                    >
                      <span className="truncate">Connections</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#F4F8F6] text-[#52655F] text-[10px] tabular-nums">
                        {connectionsCount}
                      </span>
                    </button>
                  </nav>

                  {/* 3. Search */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={discoverSearch}
                      onChange={(e) => setDiscoverSearch(e.target.value)}
                      placeholder="Search residents by name..."
                      className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-11 pr-10 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                    />
                    {discoverSearch && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setDiscoverSearch('')}
                        className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* 4. Filter Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5" role="tablist">
                    {[
                      { key: 'ALL', label: 'All' },
                      { key: 'SHARED', label: 'Shared interests' },
                      { key: 'LANGUAGE', label: 'Same language' },
                      { key: 'SIMILAR', label: 'Similar interests' },
                    ].map((chip) => {
                      const active = discoverFilter === chip.key;
                      return (
                        <button
                          key={chip.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setDiscoverFilter(chip.key)}
                          className={`min-h-9 px-4 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                            active
                              ? 'bg-[#06281F] text-white'
                              : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:border-[#008B80]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 5. Header */}
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div>
                      <h4 className="font-headline text-base font-semibold text-[#06281F]">Residents you may know</h4>
                      <p className="text-xs text-[#52655F]">
                        People from your hostel who are open to making new connections.
                      </p>
                    </div>
                  </div>

                  {/* 6. Resident Cards */}
                  {discoverPeople.length === 0 ? (
                    <div className="bg-white border border-[#DEE5E1] rounded-2xl p-6 flex flex-col items-center text-center gap-2.5">
                      <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                        <UserSearch className="w-6 h-6" />
                      </span>
                      <h5 className="font-headline text-sm font-semibold text-[#06281F]">No residents found.</h5>
                      <p className="text-xs text-[#52655F]">Try another name or adjust your filters.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setDiscoverSearch('');
                          setDiscoverFilter('ALL');
                        }}
                        className="mt-1 min-h-9 px-4 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {discoverPeople.map((p) => {
                        const sent = sentConnectIds.includes(p.id);
                        return (
                          <article
                            key={p.id}
                            className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex items-start justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => openResidentProfile(p, 'DISCOVER')}
                              className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B80] rounded-xl"
                            >
                              <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#06281F] font-headline text-sm font-semibold flex items-center justify-center shrink-0">
                                {p.initials}
                              </span>
                              <div className="space-y-1 min-w-0">
                                <h5 className="font-headline text-sm font-semibold text-[#06281F] group-hover:text-[#006A62] transition-colors">
                                  {p.name}
                                </h5>
                                <p className="text-xs text-[#52655F]">{p.bio}</p>
                                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                  {p.interests.map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </button>

                            {sent ? (
                              <span className="min-h-9 px-3 rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] text-xs font-medium inline-flex items-center gap-1 shrink-0">
                                <Clock className="w-3.5 h-3.5" /> Sent
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSentConnectIds((prev) => [...prev, p.id]);
                                  toast.success(`Connection request sent to ${p.name}!`);
                                }}
                                className="min-h-9 px-3.5 rounded-xl bg-[#02D8B4] text-[#06281F] text-xs font-semibold hover:bg-[#E6F7F2] transition cursor-pointer shrink-0"
                              >
                                Connect
                              </button>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* 7. Connection Requests Shortcut */}
                  <button
                    type="button"
                    onClick={() => openRequestsView('received', 'DISCOVER')}
                    className="w-full bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-white text-[#006A62] flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-xs text-[#52655F]">Already received requests?</span>
                        <span className="block font-headline text-sm font-semibold text-[#06281F]">
                          Review your connection requests
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#006A62] shrink-0" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* HZ-CON-003: Resident Social Profile */}
          {view === 'RESIDENT_PROFILE' && (() => {
            const person = activeProfileResident;
            const resolvedState =
              profileConnectionStates[person.id] ||
              (sentConnectIds.includes(person.id) ? 'outgoing_pending' : person.status || 'not_connected');

            const getInterestIcon = (label) => {
              const key = label.toLowerCase();
              if (key.includes('cricket') || key.includes('sport')) return Trophy;
              if (key.includes('movie') || key.includes('film')) return Film;
              if (key.includes('photo')) return Camera;
              if (key.includes('read') || key.includes('learn') || key.includes('book')) return BookOpen;
              if (key.includes('music')) return Music;
              if (key.includes('travel')) return Compass;
              return Sparkles;
            };

            const handleProfileConnect = () => {
              if (resolvedState === 'connected') {
                const existingDm = threads.find((t) => t.type === 'DIRECT' && t.title === person.name);
                if (existingDm) {
                  setActiveThreadId(existingDm.id);
                }
                setView('CHAT');
                return;
              }
              if (resolvedState === 'incoming_pending') {
                openRequestsView('received', 'RESIDENT_PROFILE');
                return;
              }
              if (resolvedState !== 'not_connected') return;

              setProfileConnectError(false);
              setProfileSending(true);
              window.setTimeout(() => {
                setProfileSending(false);
                setProfileConnectionStates((prev) => ({ ...prev, [person.id]: 'outgoing_pending' }));
                setSentConnectIds((prev) => (prev.includes(person.id) ? prev : [...prev, person.id]));
                toast.success(`Connection request sent to ${person.name}!`);
              }, 350);
            };

            const handleConfirmSafety = () => {
              if (safetyModalMode === 'report') {
                toast.success(`Report submitted for ${person.name}. Moderation will review it.`);
              } else if (safetyModalMode === 'block') {
                setBlockedResidentIds((prev) => (prev.includes(person.id) ? prev : [...prev, person.id]));
                toast.info(`${person.name} has been blocked.`);
                setSafetyModalMode(null);
                setView(profilePrevView || 'DISCOVER');
                return;
              }
              setSafetyModalMode(null);
            };

            return (
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* 1. Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-40 h-40 text-[#2D4D42] opacity-25 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setView(profilePrevView || 'DISCOVER');
                      }}
                      aria-label="Back to Discover Residents"
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <h2 className="font-headline text-xl font-semibold text-white text-center truncate">
                      Resident Profile
                    </h2>
                    <div className="w-11 h-11 shrink-0" aria-hidden="true" />
                  </div>
                </header>

                <div className="p-4 sm:p-5 max-w-xl mx-auto flex flex-col gap-5 pt-6">
                  {/* 2. Profile Introduction Card */}
                  <section
                    aria-label="Resident profile introduction"
                    className="bg-white border border-[#DEE5E1] rounded-3xl p-6 relative flex flex-col items-center text-center gap-4"
                  >
                    {/* More Options Menu */}
                    <div className="absolute top-4 right-4">
                      <button
                        type="button"
                        aria-label={`More options for ${person.name}`}
                        aria-haspopup="menu"
                        aria-expanded={profileMenuOpen}
                        onClick={() => setProfileMenuOpen((v) => !v)}
                        className="w-11 h-11 rounded-full text-[#52655F] flex items-center justify-center hover:bg-[#F3FFF9] hover:text-[#06281F] transition cursor-pointer"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>

                      {profileMenuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 mt-1 w-48 bg-white border border-[#DEE5E1] rounded-2xl shadow-lg py-1.5 z-30 text-left"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              openReportBlockView(person, 'report', 'RESIDENT_PROFILE');
                            }}
                            className="w-full min-h-11 px-4 flex items-center gap-2.5 text-sm text-[#06281F] hover:bg-[#F3FFF9] transition cursor-pointer"
                          >
                            <Flag className="w-4 h-4 text-[#52655F]" />
                            <span>Report Resident</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              openReportBlockView(person, 'block', 'RESIDENT_PROFILE');
                            }}
                            className="w-full min-h-11 px-4 flex items-center gap-2.5 text-sm text-[#B42318] hover:bg-[#F3FFF9] transition cursor-pointer"
                          >
                            <Ban className="w-4 h-4 text-[#B42318]" />
                            <span>Block Resident</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Large Circular Initials Avatar */}
                    <div className="w-24 h-24 rounded-full bg-[#E6F7F2] border-2 border-[#D2E7DF] flex items-center justify-center text-[#06281F] font-headline font-bold text-3xl select-none mt-2">
                      {person.initials}
                    </div>

                    {/* Name & Hostel Context */}
                    <div className="flex flex-col items-center gap-1.5">
                      <h3 className="font-headline text-2xl font-semibold text-[#06281F]">{person.name}</h3>
                      <div className="inline-flex items-center gap-1.5 text-[#52655F]">
                        <Building2 className="w-4 h-4 text-[#006A62]" />
                        <span className="text-sm">{person.hostel}</span>
                      </div>
                    </div>

                    {/* Short Voluntarily Shared Bio */}
                    <p className="text-sm text-[#06281F] max-w-xs leading-relaxed">
                      &ldquo;{person.bio}&rdquo;
                    </p>
                  </section>

                  {/* 3. Interests Section */}
                  <section
                    aria-labelledby="resident-profile-interests"
                    className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-3"
                  >
                    <h4
                      id="resident-profile-interests"
                      className="font-headline font-semibold text-base text-[#06281F]"
                    >
                      Interests
                    </h4>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {(person.interests || []).map((interest) => {
                        const IconComp = getInterestIcon(interest);
                        return (
                          <span
                            key={interest}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] font-medium text-sm"
                          >
                            <IconComp className="w-4 h-4" />
                            <span>{interest}</span>
                          </span>
                        );
                      })}
                    </div>
                  </section>

                  {/* 4. Connection Action */}
                  <section aria-label="Connection action" className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={profileSending || resolvedState === 'outgoing_pending'}
                      onClick={handleProfileConnect}
                      className={`w-full min-h-14 px-6 rounded-2xl font-headline font-semibold text-base flex items-center justify-center gap-2 transition ${
                        resolvedState === 'outgoing_pending'
                          ? 'bg-[#F4F8F6] border border-[#DEE5E1] text-[#52655F] cursor-not-allowed'
                          : resolvedState === 'connected'
                          ? 'bg-[#06281F] text-white hover:bg-[#16362C] cursor-pointer'
                          : resolvedState === 'incoming_pending'
                          ? 'bg-[#02D8B4] text-[#06281F] hover:bg-[#E6F7F2] cursor-pointer'
                          : 'bg-[#006A62] text-white hover:bg-[#06281F] cursor-pointer'
                      }`}
                    >
                      {resolvedState === 'outgoing_pending' ? (
                        <Clock className="w-5 h-5" />
                      ) : resolvedState === 'connected' ? (
                        <MessageSquare className="w-5 h-5" />
                      ) : resolvedState === 'incoming_pending' ? (
                        <Mail className="w-5 h-5" />
                      ) : (
                        <UserPlus className="w-5 h-5" />
                      )}
                      <span>
                        {profileSending
                          ? 'Sending...'
                          : resolvedState === 'outgoing_pending'
                          ? 'Request Sent'
                          : resolvedState === 'connected'
                          ? 'Message'
                          : resolvedState === 'incoming_pending'
                          ? 'Respond to Request'
                          : 'Connect'}
                      </span>
                    </button>

                    {profileConnectError && (
                      <div
                        role="alert"
                        className="rounded-2xl bg-white border border-[#B42318] p-3.5 flex items-center justify-between gap-3"
                      >
                        <p className="text-xs text-[#B42318]">
                          Unable to send connection request. Please try again.
                        </p>
                        <button
                          type="button"
                          onClick={handleProfileConnect}
                          className="min-h-9 px-3 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </section>

                  {/* 5. Privacy Notice */}
                  <aside
                    aria-label="Privacy notice"
                    className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3"
                  >
                    <Info className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#06281F] leading-relaxed">
                      You&apos;re viewing information this resident has chosen to share. Personal contact and
                      accommodation details stay private.
                    </p>
                  </aside>
                </div>

                {/* Report / Block Safety Modal */}
                {safetyModalMode && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-4"
                    onClick={() => setSafetyModalMode(null)}
                  >
                    <div
                      className="w-full max-w-md bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col gap-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-headline text-xl font-semibold text-[#06281F]">
                          {safetyModalMode === 'report' ? `Report ${person.name}` : `Block ${person.name}`}
                        </h3>
                        <button
                          type="button"
                          aria-label="Close dialog"
                          onClick={() => setSafetyModalMode(null)}
                          className="w-10 h-10 rounded-full text-[#52655F] flex items-center justify-center hover:bg-[#F3FFF9] hover:text-[#06281F] cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <p className="text-sm text-[#52655F]">
                        {safetyModalMode === 'report'
                          ? 'Select a reason to submit a confidential safety report to Hostelzzz moderation.'
                          : `Blocking removes ${person.name} from your Connect discovery and prevents direct connection requests or messages.`}
                      </p>

                      {safetyModalMode === 'report' && (
                        <div className="flex flex-col gap-2">
                          {[
                            { value: 'inappropriate', label: 'Inappropriate bio or profile content' },
                            { value: 'harassment', label: 'Harassment or unwanted contact' },
                            { value: 'impersonation', label: 'Impersonation or fake resident profile' },
                          ].map((opt) => (
                            <label
                              key={opt.value}
                              className="flex items-center gap-3 p-3 rounded-2xl border border-[#DEE5E1] cursor-pointer hover:border-[#008B80]"
                            >
                              <input
                                type="radio"
                                name="report-reason"
                                value={opt.value}
                                checked={reportReason === opt.value}
                                onChange={(e) => setReportReason(e.target.value)}
                                className="text-[#008B80] focus:ring-[#008B80]"
                              />
                              <span className="text-sm text-[#06281F]">{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setSafetyModalMode(null)}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-white border border-[#DEE5E1] text-[#06281F] font-semibold text-sm hover:bg-[#F3FFF9] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmSafety}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-[#B42318] text-white font-semibold text-sm hover:opacity-90 cursor-pointer"
                        >
                          {safetyModalMode === 'report' ? 'Submit Report' : 'Block Resident'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* HZ-CON-004: Connection Requests – Received & Sent */}
          {view === 'REQUESTS' && (() => {
            const q = requestsSearch.trim().toLowerCase();
            const filteredReceived = requests.filter(
              (r) => !q || r.name.toLowerCase().includes(q)
            );
            const filteredSent = sentRequests.filter(
              (r) => !q || r.name.toLowerCase().includes(q)
            );

            const onAccept = (req) => {
              handleAcceptRequest(req);
              setRequestsFeedback({ text: `${req.name} added to your connections.`, isError: false });
            };

            const onDecline = (req) => {
              handleDeclineRequest(req);
              setRequestsFeedback({ text: `Declined request from ${req.name}.`, isError: false });
            };

            const onConfirmCancel = () => {
              if (!cancelRequestTarget) return;
              const target = cancelRequestTarget;
              setSentRequests((prev) => prev.filter((r) => r.id !== target.id));
              setSentCount((c) => Math.max(0, c - 1));
              setSentConnectIds((prev) => prev.filter((id) => id !== target.id));
              setProfileConnectionStates((prev) => ({ ...prev, [target.id]: 'not_connected' }));
              setCancelRequestTarget(null);
              setRequestsFeedback({ text: `Cancelled connection request to ${target.name}.`, isError: false });
              toast.info(`Cancelled connection request to ${target.name}.`);
            };

            return (
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* 1. Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setView(requestsPrevView || 'LIST')}
                        aria-label="Back"
                        className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>

                      <div className="flex flex-col min-w-0">
                        <h2 className="font-headline text-xl font-semibold text-white truncate">
                          Connection Requests
                        </h2>
                        <p className="text-xs text-[#ABCEC0] truncate">
                          Manage your resident connections
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-white">
                        <span className="w-2 h-2 rounded-full bg-[#02D8B4]" />
                        <span className="tabular-nums">{pendingCount + sentCount}</span> Pending
                      </span>
                      <button
                        type="button"
                        onClick={() => openConnectionsView('REQUESTS')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16362C] border border-[#2D4D42] text-xs font-medium text-[#ABCEC0] hover:text-white transition cursor-pointer"
                      >
                        <span className="tabular-nums text-white">{connectionsCount}</span> Accepted connections
                      </button>
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 max-w-xl mx-auto flex flex-col gap-4">
                  {/* 2. Received & Sent Tabs */}
                  <div
                    role="tablist"
                    aria-label="Request type"
                    className="bg-white border border-[#DEE5E1] rounded-2xl p-1.5 grid grid-cols-2 gap-1.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={requestsTab === 'received'}
                      onClick={() => setRequestsTab('received')}
                      className={`min-h-12 px-3 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        requestsTab === 'received'
                          ? 'bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline font-semibold'
                          : 'text-[#52655F] font-medium hover:bg-[#F3FFF9] hover:text-[#06281F]'
                      }`}
                    >
                      <span>Received</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                          requestsTab === 'received'
                            ? 'bg-[#006A62] text-white'
                            : 'bg-[#F4F8F6] text-[#52655F]'
                        }`}
                      >
                        {pendingCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={requestsTab === 'sent'}
                      onClick={() => setRequestsTab('sent')}
                      className={`min-h-12 px-3 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        requestsTab === 'sent'
                          ? 'bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline font-semibold'
                          : 'text-[#52655F] font-medium hover:bg-[#F3FFF9] hover:text-[#06281F]'
                      }`}
                    >
                      <span>Sent</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                          requestsTab === 'sent'
                            ? 'bg-[#006A62] text-white'
                            : 'bg-[#F4F8F6] text-[#52655F]'
                        }`}
                      >
                        {sentCount}
                      </span>
                    </button>
                  </div>

                  {/* 3. Search Field */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={requestsSearch}
                      onChange={(e) => setRequestsSearch(e.target.value)}
                      placeholder="Search requests by name"
                      aria-label="Search requests by name"
                      className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-11 pr-11 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                    />
                    {requestsSearch && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setRequestsSearch('')}
                        className="w-9 h-9 rounded-full text-[#52655F] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 hover:bg-[#F3FFF9] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Action Feedback Banner */}
                  {requestsFeedback && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
                        requestsFeedback.isError
                          ? 'border-[#B42318] bg-white'
                          : 'border-[#D2E7DF] bg-[#E6F7F2]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 ${
                            requestsFeedback.isError ? 'text-[#B42318]' : 'text-[#006A62]'
                          }`}
                        />
                        <p className="text-xs text-[#06281F]">{requestsFeedback.text}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Dismiss notification"
                        onClick={() => setRequestsFeedback(null)}
                        className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center shrink-0 hover:bg-white/70 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* 4. Received Requests Panel */}
                  {requestsTab === 'received' && (
                    <section className="flex flex-col gap-3">
                      <div className="flex flex-col gap-0.5">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          People who want to connect
                        </h3>
                        <p className="text-xs text-[#52655F]">
                          Accept a request to add someone to your connections.
                        </p>
                      </div>

                      {filteredReceived.length === 0 ? (
                        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-2.5">
                          <div className="w-14 h-14 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mb-1">
                            <CheckCheck className="w-7 h-7" />
                          </div>
                          <h4 className="font-headline font-semibold text-base text-[#06281F]">
                            You&apos;re all caught up
                          </h4>
                          <p className="text-xs text-[#52655F] max-w-xs">
                            New connection requests will appear here.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-col gap-3">
                            {filteredReceived.map((req) => (
                              <article
                                key={req.id}
                                className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex flex-col gap-3.5"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    openResidentProfile(
                                      { ...req, status: 'incoming_pending' },
                                      'REQUESTS'
                                    )
                                  }
                                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                                >
                                  <div className="w-12 h-12 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline font-semibold text-sm flex items-center justify-center shrink-0">
                                    {req.initials}
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <h4 className="font-headline font-semibold text-base text-[#06281F] truncate">
                                      {req.name}
                                    </h4>
                                    <p className="text-xs text-[#52655F] truncate">{req.hostel}</p>
                                  </div>
                                </button>

                                <div className="grid grid-cols-2 gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => onAccept(req)}
                                    className="min-h-12 px-4 rounded-2xl bg-[#006A62] text-white font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-[#06281F] transition cursor-pointer"
                                  >
                                    <Check className="w-4 h-4" />
                                    <span>Accept</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDecline(req)}
                                    className="min-h-12 px-4 rounded-2xl bg-white border border-[#DEE5E1] text-[#52655F] font-medium text-sm flex items-center justify-center hover:bg-[#F3FFF9] hover:text-[#06281F] transition cursor-pointer"
                                  >
                                    Decline
                                  </button>
                                </div>
                              </article>
                            ))}
                          </div>

                          {pendingCount > requests.length && (
                            <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-center gap-3">
                              <RefreshCw className="w-4 h-4 text-[#006A62] shrink-0" />
                              <p className="text-xs text-[#52655F]">
                                Remaining incoming requests load from your Hostelzzz Connect account.
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}

                  {/* 5. Sent Requests Panel */}
                  {requestsTab === 'sent' && (
                    <section className="flex flex-col gap-3">
                      <div className="flex flex-col gap-0.5">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          Requests you&apos;ve sent
                        </h3>
                        <p className="text-xs text-[#52655F]">
                          These residents haven&apos;t accepted your request yet.
                        </p>
                      </div>

                      {filteredSent.length === 0 ? (
                        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-2.5">
                          <div className="w-14 h-14 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mb-1">
                            <Mail className="w-7 h-7" />
                          </div>
                          <h4 className="font-headline font-semibold text-base text-[#06281F]">
                            No pending requests
                          </h4>
                          <p className="text-xs text-[#52655F] max-w-xs">
                            Residents you send a connection request to will appear here.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-col gap-3">
                            {filteredSent.map((req) => (
                              <article
                                key={req.id}
                                className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex flex-col gap-3.5"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openResidentProfile(
                                        { ...req, status: 'outgoing_pending' },
                                        'REQUESTS'
                                      )
                                    }
                                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                                  >
                                    <div className="w-12 h-12 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline font-semibold text-sm flex items-center justify-center shrink-0">
                                      {req.initials}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                      <h4 className="font-headline font-semibold text-base text-[#06281F] truncate">
                                        {req.name}
                                      </h4>
                                      <p className="text-xs text-[#52655F] truncate">{req.hostel}</p>
                                    </div>
                                  </button>

                                  <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium text-xs whitespace-nowrap shrink-0">
                                    Request Sent
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setCancelRequestTarget(req)}
                                  className="w-full min-h-12 px-4 rounded-2xl bg-white border border-[#DEE5E1] text-[#52655F] font-medium text-sm flex items-center justify-center hover:bg-[#F3FFF9] hover:text-[#06281F] transition cursor-pointer"
                                >
                                  Cancel Request
                                </button>
                              </article>
                            ))}
                          </div>

                          {sentCount > sentRequests.length && (
                            <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-center gap-3">
                              <RefreshCw className="w-4 h-4 text-[#006A62] shrink-0" />
                              <p className="text-xs text-[#52655F]">
                                Remaining outgoing requests load from your Hostelzzz Connect account.
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}
                </div>

                {/* Cancel Confirmation Modal */}
                {cancelRequestTarget && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-4"
                    onClick={() => setCancelRequestTarget(null)}
                  >
                    <div
                      className="w-full max-w-md bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col gap-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-col gap-1.5">
                        <h3 className="font-headline text-xl font-semibold text-[#06281F]">
                          Cancel connection request?
                        </h3>
                        <p className="text-sm text-[#52655F]">
                          Withdraw your pending connection request to {cancelRequestTarget.name}? You can
                          send a new request later from their profile.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setCancelRequestTarget(null)}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-white border border-[#DEE5E1] text-[#06281F] font-semibold text-sm hover:bg-[#F3FFF9] cursor-pointer"
                        >
                          Keep Request
                        </button>
                        <button
                          type="button"
                          onClick={onConfirmCancel}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-[#B42318] text-white font-semibold text-sm hover:opacity-90 cursor-pointer"
                        >
                          Cancel Request
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* HZ-CON-005: My Connections */}
          {view === 'CONNECTIONS' && (() => {
            const q = connectionsSearch.trim().toLowerCase();
            const filteredConnections = myConnectionsList.filter((c) => {
              const matchQuery = !q || c.name.toLowerCase().includes(q);
              const matchFilter = connectionsFilter === 'all' || c.recent;
              return matchQuery && matchFilter;
            });

            const openChatWith = (person) => {
              const dmThread = threads.find((t) => t.type === 'DIRECT' && t.title === person.name);
              if (dmThread) {
                setActiveThreadId(dmThread.id);
              } else {
                const newId = `dm-${person.id}`;
                setThreads((prev) => [
                  {
                    id: newId,
                    type: 'DIRECT',
                    title: person.name,
                    subtitle: person.hostel || 'Lakeview Hostel',
                    unread: 0,
                    pinned: false,
                    membersCount: 2,
                    lastTime: 'Now',
                    messages: [],
                  },
                  ...prev,
                ]);
                setActiveThreadId(newId);
              }
              setView('CHAT');
            };

            const confirmRemove = () => {
              if (!removeConnectionTarget) return;
              const target = removeConnectionTarget;
              setMyConnectionsList((prev) => prev.filter((c) => c.id !== target.id));
              setConnectionsCount((n) => Math.max(0, n - 1));
              setProfileConnectionStates((prev) => ({ ...prev, [target.id]: 'not_connected' }));
              setRemoveConnectionTarget(null);
              setConnectionsFeedback(`${target.name} was removed from your connections.`);
              toast.info(`${target.name} removed from your connections.`);
            };

            return (
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* 1. Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setView(connectionsPrevView || 'LIST')}
                      aria-label="Back to Connect Dashboard"
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline text-xl font-semibold text-white truncate">
                        My Connections
                      </h2>
                      <p className="text-xs text-[#ABCEC0] truncate">
                        Residents you&apos;ve connected with
                      </p>
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 max-w-xl mx-auto flex flex-col gap-4">
                  {/* 2. Compact Connection Summary */}
                  <section
                    aria-label="Connections summary"
                    className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-3xl px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-headline font-bold text-3xl text-[#06281F] tabular-nums shrink-0">
                        {connectionsCount}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-headline font-semibold text-base text-[#06281F] truncate">
                          My Connections
                        </span>
                        <span className="text-xs text-[#52655F]">Your Hostelzzz resident network</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openRequestsView('received', 'CONNECTIONS')}
                      className="min-h-10 px-3.5 rounded-full bg-white border border-[#D2E7DF] text-[#006A62] font-semibold text-xs inline-flex items-center gap-1 shrink-0 hover:bg-[#F3FFF9] transition cursor-pointer"
                    >
                      <span>Requests</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </section>

                  {/* 3. Search Field */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#52655F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={connectionsSearch}
                      onChange={(e) => setConnectionsSearch(e.target.value)}
                      placeholder="Search connections by name"
                      aria-label="Search connections by name"
                      className="w-full h-12 rounded-2xl bg-white border border-[#DEE5E1] pl-11 pr-11 text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none focus:border-[#008B80]"
                    />
                    {connectionsSearch && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setConnectionsSearch('')}
                        className="w-9 h-9 rounded-full text-[#52655F] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 hover:bg-[#F3FFF9] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* 4. Filter Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5" role="tablist">
                    {[
                      { key: 'all', label: `All (${connectionsCount})` },
                      { key: 'recent', label: 'Recently Connected' },
                    ].map((chip) => {
                      const active = connectionsFilter === chip.key;
                      return (
                        <button
                          key={chip.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setConnectionsFilter(chip.key)}
                          className={`min-h-10 px-4 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                            active
                              ? 'bg-[#06281F] text-white'
                              : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:border-[#008B80]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Action Feedback Banner */}
                  {connectionsFeedback && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-2xl p-3.5 border border-[#D2E7DF] bg-[#E6F7F2] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Info className="w-5 h-5 text-[#006A62] shrink-0" />
                        <p className="text-xs text-[#06281F]">{connectionsFeedback}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Dismiss notification"
                        onClick={() => setConnectionsFeedback(null)}
                        className="w-8 h-8 rounded-full text-[#52655F] flex items-center justify-center shrink-0 hover:bg-white/70 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* 5. Connection List / Empty States */}
                  {connectionsCount === 0 ? (
                    <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                        <UserPlus className="w-7 h-7" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h3 className="font-headline font-semibold text-base text-[#06281F]">
                          Your network starts here
                        </h3>
                        <p className="text-xs text-[#52655F] max-w-xs">
                          Discover residents at your hostel and connect with people you&apos;d like to know.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setView('DISCOVER')}
                        className="min-h-12 px-6 rounded-2xl bg-[#006A62] text-white font-semibold text-sm hover:bg-[#06281F] transition cursor-pointer"
                      >
                        Discover Residents
                      </button>
                    </div>
                  ) : filteredConnections.length === 0 ? (
                    <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 flex flex-col items-center text-center gap-2.5">
                      <div className="w-14 h-14 rounded-full bg-[#E6F7F2] text-[#006A62] flex items-center justify-center mb-1">
                        <UserSearch className="w-7 h-7" />
                      </div>
                      <h3 className="font-headline font-semibold text-base text-[#06281F]">
                        No connections found
                      </h3>
                      <p className="text-xs text-[#52655F] max-w-xs">
                        Try searching with a different name.
                      </p>
                    </div>
                  ) : (
                    <>
                      <section aria-label="Accepted connections" className="flex flex-col gap-3">
                        {filteredConnections.map((conn) => {
                          const menuOpen = connectionsMenuId === conn.id;
                          return (
                            <article
                              key={conn.id}
                              className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex items-center justify-between gap-2 relative"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  openResidentProfile({ ...conn, status: 'connected' }, 'CONNECTIONS')
                                }
                                className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-2xl cursor-pointer"
                              >
                                <div className="w-12 h-12 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#06281F] font-headline font-semibold text-sm flex items-center justify-center shrink-0">
                                  {conn.initials}
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <h3 className="font-headline font-semibold text-base text-[#06281F] truncate">
                                    {conn.name}
                                  </h3>
                                  <p className="text-xs text-[#52655F] truncate">{conn.hostel}</p>
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openChatWith(conn)}
                                  className="min-h-11 px-3.5 rounded-2xl bg-[#006A62] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#06281F] transition cursor-pointer"
                                >
                                  <MessageSquare className="w-4 h-4" />
                                  <span>Message</span>
                                </button>

                                <button
                                  type="button"
                                  aria-label={`More options for ${conn.name}`}
                                  aria-haspopup="menu"
                                  aria-expanded={menuOpen}
                                  onClick={() =>
                                    setConnectionsMenuId((prev) => (prev === conn.id ? null : conn.id))
                                  }
                                  className="w-9 h-11 rounded-full text-[#52655F] flex items-center justify-center hover:bg-[#F3FFF9] hover:text-[#06281F] cursor-pointer"
                                >
                                  <MoreVertical className="w-5 h-5" />
                                </button>
                              </div>

                              {menuOpen && (
                                <div
                                  role="menu"
                                  className="absolute right-4 top-16 w-48 bg-white border border-[#DEE5E1] rounded-2xl shadow-lg py-1.5 z-30"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setConnectionsMenuId(null);
                                      setRemoveConnectionTarget(conn);
                                    }}
                                    className="w-full min-h-11 px-4 flex items-center gap-2.5 text-sm text-[#B42318] hover:bg-[#F3FFF9] cursor-pointer"
                                  >
                                    <UserMinus className="w-4 h-4" />
                                    <span>Remove Connection</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setConnectionsMenuId(null);
                                      openReportBlockView(conn, 'report', 'CONNECTIONS');
                                    }}
                                    className="w-full min-h-11 px-4 flex items-center gap-2.5 text-sm text-[#06281F] hover:bg-[#F3FFF9] cursor-pointer"
                                  >
                                    <Flag className="w-4 h-4 text-[#52655F]" />
                                    <span>Report Resident</span>
                                  </button>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </section>

                      {connectionsCount > myConnectionsList.length && !q && (
                        <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-center gap-3">
                          <RefreshCw className="w-4 h-4 text-[#006A62] shrink-0" />
                          <p className="text-xs text-[#52655F]">
                            Remaining accepted connections load from your Hostelzzz Connect account.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Remove Connection Confirmation Modal */}
                {removeConnectionTarget && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-end sm:items-center justify-center p-4"
                    onClick={() => setRemoveConnectionTarget(null)}
                  >
                    <div
                      className="w-full max-w-md bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col gap-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-col gap-1.5">
                        <h3 className="font-headline text-xl font-semibold text-[#06281F]">
                          Remove connection?
                        </h3>
                        <p className="text-sm text-[#52655F]">
                          Remove {removeConnectionTarget.name} from your connections? Personal messaging
                          will no longer be available unless you reconnect.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setRemoveConnectionTarget(null)}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-white border border-[#DEE5E1] text-[#06281F] font-semibold text-sm hover:bg-[#F3FFF9] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={confirmRemove}
                          className="flex-1 min-h-12 px-4 rounded-2xl bg-[#B42318] text-white font-semibold text-sm hover:opacity-90 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* HZ-CON-015: Social Privacy & Safety */}
          {view === 'PRIVACY' && (() => {
            const SwitchControl = ({ checked, onToggle, label }) => (
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                onClick={onToggle}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors ${
                  checked
                    ? 'border-[#006A62] bg-[#006A62]'
                    : 'border-[#DEE5E1] bg-[#F4F8F6]'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white transition-transform ${
                    checked ? 'translate-x-6' : 'translate-x-0 border border-[#DEE5E1]'
                  }`}
                />
              </button>
            );

            return (
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* 1. Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setView(privacyPrevView || 'LIST')}
                      aria-label="Back to previous screen"
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline text-xl font-semibold text-white truncate">
                        Privacy &amp; Safety
                      </h2>
                      <p className="text-xs text-[#ABCEC0] truncate">
                        You&apos;re in control of your connections.
                      </p>
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 max-w-xl mx-auto flex flex-col gap-5">
                  {/* Live Save Status Banner */}
                  {privacyStatus && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-2xl bg-[#E6F7F2] border border-[#D2E7DF] px-4 py-3 flex items-center gap-2"
                    >
                      {privacyStatus === 'saving' ? (
                        <RefreshCw className="w-4 h-4 text-[#006A62] animate-spin shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#006A62] shrink-0" />
                      )}
                      <p className="text-xs text-[#06281F]">
                        {privacyStatus === 'saving' ? 'Saving preference...' : 'Privacy preference saved.'}
                      </p>
                    </div>
                  )}

                  {/* 2. Discoverability */}
                  <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-1 min-w-0">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          Discoverability
                        </h3>
                        <p className="font-headline font-semibold text-sm text-[#06281F]">
                          Show my profile in Discover Residents
                        </p>
                        <p className="text-xs text-[#52655F]">
                          Choose whether other residents at your hostel can find your profile.
                        </p>
                      </div>

                      <SwitchControl
                        checked={privacyPrefs.discoverable}
                        onToggle={() => togglePrivacyPref('discoverable')}
                        label="Show my profile in Discover Residents"
                      />
                    </div>

                    <div className="border-t border-[#DEE5E1] pt-3.5 flex flex-col gap-2">
                      <p className="text-xs font-semibold text-[#06281F]">How this works</p>
                      <ul className="flex flex-col gap-1.5 text-xs text-[#52655F]">
                        {[
                          'Turning discoverability OFF hides your profile from new discovery results and prevents new discovery-based requests.',
                          'Existing accepted connections can still view your shared profile and continue personal chats.',
                          'Pending requests remain manageable in Connection Requests.',
                          'Turning discoverability ON makes your profile eligible for discovery again.',
                        ].map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </section>

                  {/* 3. What residents can see */}
                  <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
                    <div className="flex flex-col gap-1">
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                        What residents can see
                      </h3>
                      <p className="text-xs text-[#52655F]">
                        Only share information you&apos;re comfortable showing to other residents.
                      </p>
                    </div>

                    <div className="divide-y divide-[#DEE5E1]">
                      {[
                        {
                          key: 'showBio',
                          title: 'Show my bio',
                          desc: 'Display your optional bio on your social profile when a bio exists.',
                        },
                        {
                          key: 'showInterests',
                          title: 'Show my interests',
                          desc: 'Display selected interests on your social profile when added.',
                        },
                        {
                          key: 'showPhoto',
                          title: 'Show my profile photo',
                          desc: 'If disabled or no photo exists, your initials are shown instead.',
                        },
                      ].map((row) => (
                        <div
                          key={row.key}
                          className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="font-headline font-semibold text-sm text-[#06281F]">
                              {row.title}
                            </span>
                            <span className="text-xs text-[#52655F]">{row.desc}</span>
                          </div>
                          <SwitchControl
                            checked={privacyPrefs[row.key]}
                            onToggle={() => togglePrivacyPref(row.key)}
                            label={row.title}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                      <p className="text-xs text-[#06281F]">
                        Your display name is shown to eligible residents when your profile is discoverable.
                      </p>
                    </div>
                  </section>

                  {/* 4. Your private information */}
                  <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-3.5">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          Your private information
                        </h3>
                        <p className="text-xs text-[#52655F]">
                          These details are never displayed on your resident social profile.
                        </p>
                      </div>
                    </div>

                    <ul className="grid grid-cols-1 gap-2 pt-1">
                      {[
                        'Phone number',
                        'Email address',
                        'Room and bed number',
                        'Floor and private accommodation details',
                        'Exact or live location',
                        'Identity documents',
                        'Payment and financial information',
                        'Passwords and OTPs',
                      ].map((label) => (
                        <li key={label} className="flex items-center gap-2.5 text-xs text-[#06281F]">
                          <Lock className="w-3.5 h-3.5 text-[#52655F] shrink-0" />
                          <span>{label}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* 5. Who can contact you? */}
                  <section className="flex flex-col gap-3">
                    <h3 className="font-headline text-lg font-semibold text-[#06281F] px-1">
                      Who can contact you?
                    </h3>

                    <div className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[11px] text-[#52655F] uppercase tracking-wider font-medium">
                          Connection requests
                        </span>
                        <h4 className="font-headline font-semibold text-sm text-[#06281F]">
                          Eligible hostel residents
                        </h4>
                        <p className="text-xs text-[#52655F]">
                          Only eligible residents at your hostel can discover your profile and send a
                          connection request when discoverability is enabled.
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <MessageSquare className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[11px] text-[#52655F] uppercase tracking-wider font-medium">
                          Personal messages
                        </span>
                        <h4 className="font-headline font-semibold text-sm text-[#06281F]">
                          Accepted connections only
                        </h4>
                        <p className="text-xs text-[#52655F]">
                          Only residents with a mutual accepted connection can start or continue a
                          personal one-to-one conversation.
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* 6. Hostel Community */}
                  <section className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                          Hostel Community
                        </h3>
                        <p className="text-xs text-[#52655F]">
                          Your social profile discoverability and Hostel Community membership are separate.
                        </p>
                      </div>
                    </div>

                    <ul className="flex flex-col gap-2 text-xs text-[#52655F] pt-1">
                      {[
                        'Joining the official hostel community does not automatically make you discoverable in Discover Residents.',
                        'Turning off social profile discoverability does not remove you from a community you have joined.',
                        'Community messages are visible to eligible members who have joined that community; personal one-to-one chat remains restricted to accepted connections.',
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <ArrowRight className="w-3.5 h-3.5 text-[#006A62] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId('lakeview-community');
                        setView('INFO');
                      }}
                      className="self-start min-h-9 inline-flex items-center gap-1 text-[#006A62] font-semibold text-xs hover:underline cursor-pointer"
                    >
                      <span>Learn about Community</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </section>

                  {/* 7. Safety tools */}
                  <section className="bg-white border border-[#DEE5E1] rounded-3xl overflow-hidden flex flex-col">
                    <div className="px-5 pt-5 pb-2">
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                        Safety tools
                      </h3>
                    </div>

                    <div className="divide-y divide-[#DEE5E1]">
                      <button
                        type="button"
                        onClick={() =>
                          toast.info(
                            blockedResidentIds.length === 0
                              ? 'You have no blocked residents right now.'
                              : `You have ${blockedResidentIds.length} blocked resident(s).`
                          )
                        }
                        className="w-full min-h-16 px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <UserMinus className="w-5 h-5" />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-headline font-semibold text-sm text-[#06281F]">
                              Blocked Residents
                            </span>
                            <span className="text-xs text-[#52655F]">
                              Manage residents you&apos;ve blocked.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openReportBlockView(
                            { id: 'selected-resident', name: 'Selected Resident' },
                            'report',
                            'PRIVACY'
                          )
                        }
                        className="w-full min-h-16 px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3FFF9] transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center shrink-0">
                            <Flag className="w-5 h-5" />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-headline font-semibold text-sm text-[#06281F]">
                              Report a Resident
                            </span>
                            <span className="text-xs text-[#52655F]">
                              Report inappropriate behaviour or a safety concern.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
                      </button>
                    </div>
                  </section>

                  {/* 8. A few ways to stay safe */}
                  <section className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-3xl p-5 flex flex-col gap-3">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0" />
                      <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                        A few ways to stay safe
                      </h3>
                    </div>

                    <ul className="flex flex-col gap-2 text-xs text-[#06281F]">
                      {[
                        'Never share OTPs, passwords or payment PINs.',
                        'Avoid sharing sensitive personal or financial information.',
                        'Connect thoughtfully with residents you recognise.',
                        'Report suspicious or inappropriate behaviour.',
                        'Block residents if you do not want further interaction.',
                      ].map((tip) => (
                        <li key={tip} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#006A62] shrink-0 mt-1.5" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              </div>
            );
          })()}

          {/* HZ-CON-016: Report & Block Resident */}
          {view === 'REPORT_BLOCK' && (() => {
            const reportReasons = [
              'Harassment or bullying',
              'Inappropriate messages or behaviour',
              'Fake profile or impersonation',
              'Spam or suspicious activity',
              'Safety concern',
              'Other',
            ];

            const handleSubmitReport = () => {
              if (!rbReason) {
                setRbValidation(true);
                return;
              }
              setRbReportSubmitted(true);
              toast.success('Report submitted confidentially.');
            };

            const handleConfirmBlock = () => {
              setRbBlockModalOpen(false);
              setRbBlockSubmitted(true);
              if (rbTarget.id && rbTarget.id !== 'selected-resident') {
                setBlockedResidentIds((prev) =>
                  prev.includes(rbTarget.id) ? prev : [...prev, rbTarget.id]
                );
              }
              toast.info(`${rbTarget.name} has been blocked.`);
            };

            return (
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* 1. Deep Forest Header */}
                <header className="bg-[#06281F] text-white relative overflow-hidden pt-4 pb-5 px-4 rounded-b-[28px] md:rounded-b-none">
                  <svg
                    className="absolute -right-8 -top-4 w-44 h-44 text-[#2D4D42] opacity-25 pointer-events-none"
                    viewBox="0 0 180 180"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M24 160V78L90 26L156 78V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M60 160V104H120V160" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>

                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setView(rbPrevView || 'PRIVACY')}
                      aria-label="Back to previous screen"
                      className="w-11 h-11 rounded-full bg-[#16362C] border border-[#2D4D42] flex items-center justify-center text-white shrink-0 hover:bg-[#003732] transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline text-xl font-semibold text-white truncate">
                        Report &amp; Block
                      </h2>
                      <p className="text-xs text-[#ABCEC0] truncate">Your safety matters.</p>
                    </div>
                  </div>
                </header>

                <div className="p-4 sm:p-5 max-w-xl mx-auto flex flex-col gap-5">
                  {/* 2. Dynamic Resident Information Card */}
                  <section
                    aria-label="Selected resident"
                    className="bg-white border border-[#DEE5E1] rounded-3xl p-4 flex items-center gap-3.5"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62] shrink-0">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-headline font-semibold text-base text-[#06281F] truncate">
                          {rbTarget.name}
                        </h3>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F4F8F6] border border-[#DEE5E1] text-[11px] font-medium text-[#52655F] shrink-0">
                          Resident
                        </span>
                      </div>
                      <p className="text-xs text-[#52655F]">
                        Actions apply only to this resident&apos;s profile and interactions.
                      </p>
                    </div>
                  </section>

                  {/* 3. Report / Block Segmented Selector */}
                  <div
                    role="tablist"
                    aria-label="Safety action type"
                    className="bg-[#F4F8F6] border border-[#DEE5E1] rounded-full p-1 grid grid-cols-2 gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rbTab === 'report'}
                      onClick={() => setRbTab('report')}
                      className={`min-h-11 rounded-full font-headline font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        rbTab === 'report'
                          ? 'bg-[#06281F] text-white'
                          : 'text-[#52655F] hover:text-[#06281F]'
                      }`}
                    >
                      <Flag className="w-4 h-4" />
                      <span>Report</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={rbTab === 'block'}
                      onClick={() => setRbTab('block')}
                      className={`min-h-11 rounded-full font-headline font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                        rbTab === 'block'
                          ? 'bg-[#06281F] text-white'
                          : 'text-[#52655F] hover:text-[#06281F]'
                      }`}
                    >
                      <Ban className="w-4 h-4" />
                      <span>Block</span>
                    </button>
                  </div>

                  {/* 4. Report Panel */}
                  {rbTab === 'report' && (
                    <section className="flex flex-col gap-4">
                      {!rbReportSubmitted ? (
                        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
                          <div className="flex flex-col gap-1">
                            <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                              Why are you reporting?
                            </h3>
                            <p className="text-xs text-[#52655F]">
                              Your report is confidential. The other resident will not be notified that
                              you reported them.
                            </p>
                          </div>

                          <div role="radiogroup" aria-label="Report reason" className="flex flex-col gap-2">
                            {reportReasons.map((reason) => {
                              const selected = rbReason === reason;
                              return (
                                <button
                                  key={reason}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => {
                                    setRbReason(reason);
                                    setRbValidation(false);
                                  }}
                                  className={`w-full min-h-12 px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                                    selected
                                      ? 'border-[#006A62] bg-[#E6F7F2]'
                                      : 'border-[#DEE5E1] bg-white hover:bg-[#F4F8F6]'
                                  }`}
                                >
                                  <span className="text-sm text-[#06281F]">{reason}</span>
                                  <span
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                      selected
                                        ? 'border-[#006A62] bg-[#006A62]'
                                        : 'border-[#DEE5E1]'
                                    }`}
                                  >
                                    {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {rbValidation && (
                            <p role="alert" className="text-xs text-[#B42318]">
                              Please select a reason before submitting your report.
                            </p>
                          )}

                          <div className="flex flex-col gap-1.5 pt-1">
                            <label htmlFor="rb-details" className="text-xs font-medium text-[#06281F]">
                              Tell us more (optional)
                            </label>
                            <textarea
                              id="rb-details"
                              rows={3}
                              value={rbDetails}
                              onChange={(e) => setRbDetails(e.target.value)}
                              placeholder="Share any context that can help our safety team review this..."
                              className="w-full rounded-2xl border border-[#DEE5E1] bg-[#F4F7F5] px-3.5 py-3 text-sm text-[#06281F] placeholder:text-[#52655F] focus:border-[#006A62] focus:bg-white focus:outline-none resize-none"
                            />
                          </div>

                          <div className="flex flex-col gap-2 pt-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[#06281F]">
                                Evidence (optional)
                              </span>
                              <span className="text-xs text-[#52655F] truncate">{rbFileName}</span>
                            </div>

                            <label className="w-full min-h-12 px-4 py-3 rounded-2xl border border-dashed border-[#DEE5E1] bg-[#F4F8F6] flex items-center justify-center gap-2 cursor-pointer hover:border-[#006A62] hover:bg-[#E6F7F2] transition">
                              <Upload className="w-4 h-4 text-[#006A62]" />
                              <span className="font-semibold text-sm text-[#06281F]">
                                Upload Screenshot
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  setRbFileName(f ? f.name : 'No file selected');
                                }}
                              />
                            </label>

                            <div className="rounded-2xl bg-[#F4F8F6] border border-[#DEE5E1] px-3.5 py-2.5 flex items-start gap-2.5">
                              <ShieldCheck className="w-4 h-4 text-[#52655F] shrink-0 mt-0.5" />
                              <p className="text-xs text-[#52655F]">
                                Only upload screenshots relevant to this incident. Avoid including
                                unrelated personal information.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleSubmitReport}
                            className="w-full min-h-12 rounded-full bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#06281F] transition cursor-pointer"
                          >
                            Submit Report
                          </button>
                        </div>
                      ) : (
                        <div className="bg-white border border-[#D2E7DF] rounded-3xl p-6 flex flex-col items-center text-center gap-3.5">
                          <div className="w-14 h-14 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62]">
                            <CheckCircle2 className="w-8 h-8" />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <h3 className="font-headline text-xl font-semibold text-[#06281F]">
                              Report submitted
                            </h3>
                            <p className="text-sm text-[#52655F]">
                              Thank you for letting us know. Our safety team will review this report
                              confidentially.
                            </p>
                          </div>
                          <div className="w-full rounded-2xl bg-[#F4F8F6] border border-[#DEE5E1] p-3.5 text-left flex items-start gap-2.5">
                            <Info className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                            <p className="text-xs text-[#52655F]">
                              If you also want to stop this resident from messaging or finding you,
                              switch to the Block tab anytime.
                            </p>
                          </div>
                          <div className="w-full flex flex-col gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setRbTab('block')}
                              className="w-full min-h-12 rounded-full border border-[#DEE5E1] bg-white text-[#06281F] font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#F4F8F6] cursor-pointer"
                            >
                              Also Block Resident
                            </button>
                            <button
                              type="button"
                              onClick={() => setView('LIST')}
                              className="w-full min-h-12 rounded-full bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#06281F] cursor-pointer"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {/* 5. Block Panel */}
                  {rbTab === 'block' && (
                    <section className="flex flex-col gap-4">
                      {!rbBlockSubmitted ? (
                        <div className="bg-white border border-[#DEE5E1] rounded-3xl p-5 flex flex-col gap-4">
                          <div className="flex flex-col gap-1">
                            <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                              Block this resident?
                            </h3>
                            <p className="text-xs text-[#52655F]">
                              Blocking stops direct interaction between you and this resident on
                              Hostelzzz Connect.
                            </p>
                          </div>

                          <div className="border-t border-[#DEE5E1] pt-3.5 flex flex-col gap-2.5">
                            <p className="text-xs font-medium text-[#06281F]">
                              What happens when you block
                            </p>
                            <ul className="flex flex-col gap-2.5 text-xs text-[#52655F]">
                              <li className="flex items-start gap-2.5">
                                <MessageSquare className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                                <span>
                                  They can no longer send you personal messages or connection requests.
                                </span>
                              </li>
                              <li className="flex items-start gap-2.5">
                                <EyeOff className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                                <span>
                                  Your social profile will be hidden from them in Discover Residents
                                  and My Connections.
                                </span>
                              </li>
                              <li className="flex items-start gap-2.5">
                                <Settings className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
                                <span>
                                  You can review or unblock residents anytime from Privacy &amp;
                                  Safety.
                                </span>
                              </li>
                            </ul>
                          </div>

                          <div className="rounded-2xl bg-[#F4F8F6] border border-[#DEE5E1] p-3.5 flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                            <p className="text-xs text-[#06281F]">
                              Blocking is separate from reporting. If you experienced harassment,
                              spam, or a safety issue, please submit a report as well.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setRbBlockModalOpen(true)}
                            className="w-full min-h-12 rounded-full border border-[#B42318] bg-white text-[#B42318] font-headline font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F4F8F6] transition cursor-pointer"
                          >
                            <Ban className="w-4 h-4" />
                            <span>Block Resident</span>
                          </button>
                        </div>
                      ) : (
                        <div className="bg-white border border-[#D2E7DF] rounded-3xl p-6 flex flex-col items-center text-center gap-3.5">
                          <div className="w-14 h-14 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] flex items-center justify-center text-[#006A62]">
                            <ShieldCheck className="w-8 h-8" />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <h3 className="font-headline text-xl font-semibold text-[#06281F]">
                              Resident blocked
                            </h3>
                            <p className="text-sm text-[#52655F]">
                              They can no longer message you or view your profile in Discover
                              Residents. You can unblock them anytime in Privacy &amp; Safety.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setView('LIST')}
                            className="w-full min-h-12 rounded-full bg-[#006A62] text-white font-headline font-semibold text-sm flex items-center justify-center hover:bg-[#06281F] cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      )}
                    </section>
                  )}
                </div>

                {/* 6. Confirmation Dialog for Block */}
                {rbBlockModalOpen && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-[#06281F]/60 flex items-center justify-center p-5"
                    onClick={() => setRbBlockModalOpen(false)}
                  >
                    <div
                      className="w-full max-w-sm bg-white border border-[#DEE5E1] rounded-3xl p-6 flex flex-col gap-4 shadow-xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-full bg-[#F4F8F6] border border-[#DEE5E1] flex items-center justify-center text-[#B42318] shrink-0">
                          <Ban className="w-5 h-5" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <h3 className="font-headline text-lg font-semibold text-[#06281F]">
                            Block this resident?
                          </h3>
                          <p className="text-xs text-[#52655F]">
                            They will no longer be able to contact you or see your profile in
                            Hostelzzz Connect.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setRbBlockModalOpen(false)}
                          className="flex-1 min-h-12 rounded-full border border-[#DEE5E1] bg-white text-[#06281F] font-headline font-semibold text-sm hover:bg-[#F4F8F6] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmBlock}
                          className="flex-1 min-h-12 rounded-full bg-[#B42318] text-white font-headline font-semibold text-sm hover:opacity-90 cursor-pointer"
                        >
                          Confirm Block
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      </div>
    </div>
    </div>
  );
}
