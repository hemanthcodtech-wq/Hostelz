import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BellOff,
  Camera,
  Check,
  CheckCircle2,
  Flag,
  Image as ImageIcon,
  Info,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  ShieldBan,
  ShieldCheck,
  UserPlus,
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

  // View state mirrors all 9 Stitch HZ-CON screens:
  // 'LIST' (001) | 'CHAT' (006/007) | 'INFO' (008/012) | 'CREATE_GROUP_1' (009) | 'CREATE_GROUP_2' (010) | 'CREATE_POLL' (013) | 'POLL_DETAIL' (014)
  const [view, setView] = useState('CHAT');
  const [filterTab, setFilterTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [threads, setThreads] = useState(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState('lakeview-community');
  const [polls, setPolls] = useState(INITIAL_POLLS);
  const [activePollId, setActivePollId] = useState('poll-cricket');
  const [draft, setDraft] = useState('');

  // Create Group state (HZ-CON-009 & HZ-CON-010)
  const [selectedMemberIds, setSelectedMemberIds] = useState(['u-arjun', 'u-priya', 'u-rahul']);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [isPrivateGroup, setIsPrivateGroup] = useState(true);
  const [membersCanInvite, setMembersCanInvite] = useState(false);
  const [membersCanPoll, setMembersCanPoll] = useState(true);

  // Create Poll state (HZ-CON-013)
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollMultiple, setPollMultiple] = useState(false);
  const [pollAnonymous, setPollAnonymous] = useState(false);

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
      const matchTab = filterTab === 'ALL' || t.type === filterTab;
      const matchSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
      return matchTab && matchSearch;
    });
  }, [threads, filterTab, searchQuery]);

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
    return (
      <div key={poll.id} className="bg-white rounded-2xl border border-[#D2E7DF] p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#006A62]">
              <BarChart3 className="w-3 h-3" /> {poll.closed ? 'Closed poll' : 'Active poll'}
            </span>
            <h4 className="font-heading font-semibold text-sm text-[#06281F] mt-0.5">{poll.question}</h4>
          </div>
          <button
            type="button"
            onClick={() => {
              setActivePollId(poll.id);
              setView('POLL_DETAIL');
            }}
            className="text-[11px] font-medium text-[#006A62] hover:underline shrink-0 cursor-pointer"
          >
            View results
          </button>
        </div>

        <div className="space-y-2">
          {poll.options.map((opt) => {
            const pct = Math.round((opt.votes / totalVotes) * 100);
            const selected = poll.myVotes.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleVote(poll.id, opt.id)}
                className={`relative w-full text-left rounded-xl border p-2.5 overflow-hidden transition cursor-pointer ${
                  selected ? 'border-[#006A62] bg-[#E6F7F2]/40' : 'border-[#D2E7DF] bg-[#F3FFF9]'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-[#E6F7F2] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative z-10 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#06281F] inline-flex items-center gap-1.5">
                    {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62]" />}
                    {opt.label}
                  </span>
                  <span className="font-semibold text-[#006A62] tabular-nums">{pct}%</span>
                </div>
              </button>
            );
          })}
        </div>
        <div className="text-[11px] text-[#52655F] flex items-center justify-between">
          <span>{poll.totalVoters} votes</span>
          <span>{poll.anonymous ? 'Anonymous' : 'Public voting'}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-0 md:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-5 items-stretch">
        {/* LEFT COLUMN: HZ-CON-001 Connect Hub (Always visible on desktop, visible on mobile when view === 'LIST') */}
        <aside
          className={`lg:col-span-4 bg-white md:rounded-2xl md:border border-[#D2E7DF] flex flex-col overflow-hidden ${
            view === 'LIST' ? 'flex' : 'hidden lg:flex'
          } min-h-[calc(100dvh-140px)] lg:h-[680px]`}
        >
          <div className="bg-[#06281F] text-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                  HOSTELZZZ CONNECT
                </p>
                <h1 className="font-heading text-xl font-semibold">Your people. Your hostel.</h1>
              </div>
              <button
                type="button"
                onClick={() => setView('CREATE_GROUP_1')}
                className="px-3 py-1.5 rounded-full bg-[#02D8B4] text-[#06281F] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Group
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#52655F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search residents or groups..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white text-xs text-[#06281F] placeholder:text-[#81958E] focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'COMMUNITY', label: 'Community' },
                { key: 'GROUP', label: 'Groups' },
                { key: 'DIRECT', label: 'Direct' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterTab(t.key)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition whitespace-nowrap ${
                    filterTab === t.key
                      ? 'bg-[#02D8B4] text-[#06281F]'
                      : 'bg-[#16362C] text-[#ABCEC0] border border-[#2D4D42]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#D2E7DF]">
            {filteredThreads.map((t) => {
              const active = t.id === activeThreadId && view === 'CHAT';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openThread(t.id)}
                  className={`w-full p-3.5 flex items-center gap-3 text-left transition cursor-pointer ${
                    active ? 'bg-[#E6F7F2]' : 'hover:bg-[#F3FFF9]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-heading font-semibold text-xs shrink-0 ${
                      t.type === 'COMMUNITY'
                        ? 'bg-[#06281F] text-[#02D8B4]'
                        : t.type === 'GROUP'
                        ? 'bg-[#006A62] text-white'
                        : 'bg-[#E6F7F2] text-[#06281F] border border-[#D2E7DF]'
                    }`}
                  >
                    {t.title.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-semibold text-sm text-[#06281F] truncate inline-flex items-center gap-1">
                        {t.title}
                        {t.pinned && <Pin className="w-3 h-3 text-[#006A62]" />}
                      </span>
                      <span className="text-[10px] text-[#52655F] shrink-0">{t.lastTime}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="text-xs text-[#52655F] truncate">{t.subtitle}</span>
                      {t.unread > 0 && (
                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#006A62] text-white text-[10px] font-semibold flex items-center justify-center">
                          {t.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* RIGHT COLUMN: Dynamic Connect Sub-Screens (HZ-CON-006..014) */}
        <section
          className={`lg:col-span-8 bg-white md:rounded-2xl md:border border-[#D2E7DF] flex flex-col overflow-hidden ${
            view === 'LIST' ? 'hidden lg:flex' : 'flex'
          } min-h-[calc(100dvh-140px)] lg:h-[680px]`}
        >
          {/* HZ-CON-006 & HZ-CON-007: Personal & Community Chat */}
          {view === 'CHAT' && activeThread && (
            <>
              <header className="bg-[#06281F] text-white px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setView('LIST')}
                    aria-label="Back to chats"
                    className="lg:hidden p-1.5 -ml-1 rounded-full hover:bg-white/10 cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('INFO')}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#16362C] border border-[#02D8B4]/60 flex items-center justify-center text-xs font-semibold text-[#02D8B4] shrink-0">
                      {activeThread.title.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-heading font-semibold text-sm truncate inline-flex items-center gap-1">
                        {activeThread.title}
                        {activeThread.badge && <ShieldCheck className="w-3.5 h-3.5 text-[#02D8B4]" />}
                      </div>
                      <div className="text-[11px] text-[#ABCEC0] truncate">{activeThread.subtitle}</div>
                    </div>
                  </button>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeThread.type !== 'DIRECT' && (
                    <button
                      type="button"
                      onClick={() => setView('CREATE_POLL')}
                      className="px-3 py-1.5 rounded-full bg-[#16362C] border border-[#2D4D42] text-[11px] font-medium text-[#8CF4E7] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" /> Poll
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setView('INFO')}
                    aria-label="Info"
                    className="p-2 rounded-full bg-[#16362C] border border-[#2D4D42] text-white cursor-pointer"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F3FFF9]">
                {activeThread.messages.map((m) => {
                  const mine = m.senderId === 'me';
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          mine
                            ? 'bg-[#06281F] text-white rounded-br-sm'
                            : 'bg-white border border-[#D2E7DF] text-[#06281F] rounded-bl-sm'
                        }`}
                      >
                        {!mine && activeThread.type !== 'DIRECT' && (
                          <div className="font-semibold text-[10px] text-[#006A62] mb-0.5">{m.senderName}</div>
                        )}
                        <div>{m.body}</div>
                        <div className={`text-[9px] mt-1 ${mine ? 'text-[#ABCEC0] text-right' : 'text-[#52655F]'}`}>
                          {m.time}
                        </div>
                      </div>
                      {!mine && (
                        <div className="flex gap-3 mt-1 px-1 text-[10px] text-[#52655F]">
                          <button
                            type="button"
                            onClick={() => toast.success('Message reported to moderation')}
                            className="inline-flex items-center gap-0.5 hover:text-[#BA1A1A] cursor-pointer"
                          >
                            <Flag className="w-2.5 h-2.5" /> Report
                          </button>
                          <button
                            type="button"
                            onClick={() => toast.info('Block preference updated')}
                            className="inline-flex items-center gap-0.5 hover:text-[#BA1A1A] cursor-pointer"
                          >
                            <ShieldBan className="w-2.5 h-2.5" /> Block
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {threadPolls.map(renderPollCard)}
              </div>

              <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-[#D2E7DF] flex items-center gap-2">
                {activeThread.type !== 'DIRECT' && (
                  <button
                    type="button"
                    onClick={() => setView('CREATE_POLL')}
                    title="Create poll"
                    className="p-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4" />
                  </button>
                )}
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activeThread.title}...`}
                  className="flex-1 px-4 py-2.5 rounded-full bg-[#F3FFF9] border border-[#D2E7DF] text-xs sm:text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
                <button
                  type="submit"
                  className="w-10 h-10 rounded-full bg-[#06281F] hover:bg-[#006A62] text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}

          {/* HZ-CON-008 & HZ-CON-012: Community Info & Group Info */}
          {view === 'INFO' && activeThread && (
            <div className="flex-1 overflow-y-auto">
              <div className="bg-[#06281F] text-white p-5 space-y-4">
                <button type="button" onClick={() => setView('CHAT')} className="inline-flex items-center gap-1.5 text-xs text-[#ABCEC0] cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Back to chat
                </button>
                <div className="text-center space-y-1.5">
                  <div className="w-16 h-16 rounded-full bg-[#16362C] border-2 border-[#02D8B4] text-[#02D8B4] font-heading text-xl font-semibold flex items-center justify-center mx-auto">
                    {activeThread.title.slice(0, 2).toUpperCase()}
                  </div>
                  <h2 className="font-heading text-xl font-semibold">{activeThread.title}</h2>
                  <p className="text-xs text-[#ABCEC0]">{activeThread.membersCount} members</p>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                  {[
                    { label: 'Chat', icon: MessageSquare, onClick: () => setView('CHAT') },
                    { label: 'Invite', icon: UserPlus, onClick: () => setView('CREATE_GROUP_1') },
                    { label: 'Poll', icon: BarChart3, onClick: () => setView('CREATE_POLL') },
                    { label: 'Mute', icon: BellOff, onClick: () => toast.info('Notifications muted') },
                  ].map((act) => {
                    const Icon = act.icon;
                    return (
                      <button key={act.label} type="button" onClick={act.onClick} className="p-2 rounded-xl bg-[#16362C] border border-[#2D4D42] flex flex-col items-center gap-1 cursor-pointer">
                        <Icon className="w-4 h-4 text-[#02D8B4]" />
                        <span>{act.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 space-y-5">
                <div className="p-4 rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF]">
                  <h3 className="font-heading font-semibold text-sm text-[#06281F]">About</h3>
                  <p className="text-xs text-[#52655F] mt-1">{activeThread.description || 'Verified Hostelzzz Connect conversation.'}</p>
                </div>

                {activeThread.type !== 'DIRECT' && (
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                    <div className="p-3 rounded-xl bg-white border border-[#D2E7DF]">
                      <div className="font-heading text-lg font-semibold text-[#006A62]">{activeThread.membersCount}</div>
                      <div className="text-[11px] text-[#52655F]">Members</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#D2E7DF]">
                      <div className="font-heading text-lg font-semibold text-[#06281F]">78%</div>
                      <div className="text-[11px] text-[#52655F]">Active</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#D2E7DF]">
                      <div className="font-heading text-lg font-semibold text-[#006A62]">{threadPolls.length}</div>
                      <div className="text-[11px] text-[#52655F]">Polls</div>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="font-heading font-semibold text-sm text-[#06281F]">Members</h3>
                  {INITIAL_MEMBERS.slice(0, 5).map((m) => (
                    <div key={m.id} className="p-3 rounded-xl bg-white border border-[#D2E7DF] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#E6F7F2] text-[#006A62] font-semibold flex items-center justify-center">
                          {m.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-[#06281F]">{m.name}</div>
                          <div className="text-[11px] text-[#52655F]">{m.room}</div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#006A62] font-medium">{m.role}</span>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] flex items-center gap-2.5 text-xs text-[#06281F]">
                  <ImageIcon className="w-4 h-4 text-[#006A62]" /> Shared media &amp; pinned notices available in chat
                </div>
              </div>
            </div>
          )}

          {/* HZ-CON-009: Create Group — Step 1: Select Members */}
          {view === 'CREATE_GROUP_1' && (
            <div className="flex-1 flex flex-col">
              <div className="bg-[#06281F] text-white p-5 space-y-2">
                <button type="button" onClick={() => setView('LIST')} className="inline-flex items-center gap-1.5 text-xs text-[#ABCEC0] cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Step 1 of 2
                </button>
                <h2 className="font-heading text-xl font-semibold">Your people. <span className="text-[#02D8B4]">Your circle.</span></h2>
                <p className="text-xs text-[#ABCEC0]">{selectedMemberIds.length} residents selected</p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {INITIAL_MEMBERS.map((m) => {
                  const selected = selectedMemberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMember(m.id)}
                      className={`w-full p-3 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${
                        selected ? 'border-[#006A62] bg-[#E6F7F2]' : 'border-[#D2E7DF] bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#06281F] text-[#02D8B4] text-xs font-semibold flex items-center justify-center">
                          {m.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-[#06281F]">{m.name}</div>
                          <div className="text-[11px] text-[#52655F]">{m.room}</div>
                        </div>
                      </div>
                      <span className={`w-5 h-5 rounded-full border flex items-center justify-center ${selected ? 'bg-[#006A62] border-[#006A62] text-white' : 'border-[#81958E]'}`}>
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="p-4 border-t border-[#D2E7DF]">
                <button
                  type="button"
                  onClick={() => setView('CREATE_GROUP_2')}
                  disabled={selectedMemberIds.length === 0}
                  className="w-full py-3.5 rounded-full bg-[#06281F] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  Continue ({selectedMemberIds.length}) <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* HZ-CON-010: Create Group — Step 2: Name, Photo & Settings */}
          {view === 'CREATE_GROUP_2' && (
            <form onSubmit={handleCreateGroup} className="flex-1 flex flex-col">
              <div className="bg-[#06281F] text-white p-5 space-y-2">
                <button type="button" onClick={() => setView('CREATE_GROUP_1')} className="inline-flex items-center gap-1.5 text-xs text-[#ABCEC0] cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Step 2 of 2
                </button>
                <h2 className="font-heading text-xl font-semibold">Make it <span className="text-[#02D8B4]">yours.</span></h2>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] text-[#006A62] flex items-center justify-center">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#06281F]">Group photo</div>
                    <div className="text-[11px] text-[#52655F]">Optional • You can update anytime</div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#06281F] mb-1">Group name *</label>
                  <input required value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="e.g. Weekend Turf Cricket" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#06281F] mb-1">Description</label>
                  <textarea rows={2} value={groupDesc} onChange={(e) => setGroupDesc(e.target.value)} placeholder="What is this group about?" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
                </div>
                <div className="space-y-2.5 pt-1 text-xs">
                  {[
                    { label: 'Private group', sub: 'Only invited residents can join', val: isPrivateGroup, set: setIsPrivateGroup, icon: Lock },
                    { label: 'Members can invite', sub: 'Allow others to add hostel friends', val: membersCanInvite, set: setMembersCanInvite, icon: Users },
                    { label: 'Create polls', sub: 'Members can create group polls', val: membersCanPoll, set: setMembersCanPoll, icon: BarChart3 },
                  ].map((s) => (
                    <label key={s.label} className="flex items-center justify-between p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] cursor-pointer">
                      <div>
                        <div className="font-semibold text-[#06281F]">{s.label}</div>
                        <div className="text-[11px] text-[#52655F]">{s.sub}</div>
                      </div>
                      <input type="checkbox" checked={s.val} onChange={(e) => s.set(e.target.checked)} className="w-4 h-4 accent-[#006A62]" />
                    </label>
                  ))}
                </div>
              </div>
              <div className="p-4 border-t border-[#D2E7DF]">
                <button type="submit" className="w-full py-3.5 rounded-full bg-[#006A62] text-white text-sm font-medium cursor-pointer">
                  Create group &amp; invite →
                </button>
              </div>
            </form>
          )}

          {/* HZ-CON-013: Create Poll */}
          {view === 'CREATE_POLL' && (
            <form onSubmit={handleCreatePoll} className="flex-1 flex flex-col">
              <div className="bg-[#06281F] text-white p-5 space-y-1.5">
                <button type="button" onClick={() => setView('CHAT')} className="inline-flex items-center gap-1.5 text-xs text-[#ABCEC0] cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Create poll
                </button>
                <h2 className="font-heading text-xl font-semibold">Every opinion. <span className="text-[#02D8B4]">Matters.</span></h2>
                <p className="text-xs text-[#ABCEC0]">Posting to {activeThread.title}</p>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#06281F] mb-1">Your question *</label>
                  <input required value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Which showtime works for everyone?" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm" />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#06281F]">Answer options</label>
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        value={opt}
                        onChange={(e) => {
                          const next = [...pollOptions];
                          next[idx] = e.target.value;
                          setPollOptions(next);
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-3.5 py-2 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm"
                      />
                      {pollOptions.length > 2 && (
                        <button type="button" onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))} className="p-2 text-[#52655F] cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 5 && (
                    <button type="button" onClick={() => setPollOptions([...pollOptions, ''])} className="text-xs font-medium text-[#006A62] hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Add another option
                    </button>
                  )}
                </div>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] cursor-pointer">
                    <span className="font-medium text-[#06281F]">Allow multiple answers</span>
                    <input type="checkbox" checked={pollMultiple} onChange={(e) => setPollMultiple(e.target.checked)} className="w-4 h-4 accent-[#006A62]" />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] cursor-pointer">
                    <span className="font-medium text-[#06281F]">Anonymous voting</span>
                    <input type="checkbox" checked={pollAnonymous} onChange={(e) => setPollAnonymous(e.target.checked)} className="w-4 h-4 accent-[#006A62]" />
                  </label>
                </div>
              </div>
              <div className="p-4 border-t border-[#D2E7DF]">
                <button type="submit" className="w-full py-3.5 rounded-full bg-[#006A62] text-white text-sm font-medium cursor-pointer">
                  Create poll
                </button>
              </div>
            </form>
          )}

          {/* HZ-CON-014: Poll Voting & Results */}
          {view === 'POLL_DETAIL' && activePoll && (
            <div className="flex-1 flex flex-col">
              <div className="bg-[#06281F] text-white p-5 space-y-1.5">
                <button type="button" onClick={() => setView('CHAT')} className="inline-flex items-center gap-1.5 text-xs text-[#ABCEC0] cursor-pointer">
                  <ArrowLeft className="w-4 h-4" /> Poll results
                </button>
                <h2 className="font-heading text-xl font-semibold">{activePoll.question}</h2>
                <p className="text-xs text-[#ABCEC0]">{activePoll.subtitle}</p>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {renderPollCard(activePoll)}
                <button
                  type="button"
                  onClick={() => {
                    setPolls((prev) => prev.map((p) => (p.id === activePoll.id ? { ...p, closed: !p.closed } : p)));
                    toast.info(activePoll.closed ? 'Poll reopened' : 'Poll closed');
                  }}
                  className="px-4 py-2 rounded-full border border-[#D2E7DF] text-xs font-medium text-[#06281F] cursor-pointer"
                >
                  {activePoll.closed ? 'Reopen poll' : 'Close poll'}
                </button>
              </div>
              <div className="p-4 border-t border-[#D2E7DF]">
                <button type="button" onClick={() => setView('CHAT')} className="w-full py-3 rounded-full bg-[#06281F] text-white text-xs font-medium cursor-pointer">
                  Back to chat
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
