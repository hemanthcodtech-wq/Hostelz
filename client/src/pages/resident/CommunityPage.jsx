import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Send, ShieldBan, Users } from 'lucide-react';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { getErrorMessage } from '../../utils/format';

export default function CommunityPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [selectedConvId, setSelectedConvId] = useState(null);
  const [messageText, setMessageText] = useState('');

  const commQuery = useQuery({
    queryKey: ['community'],
    queryFn: residentService.getCommunity,
  });

  const activeConvId = selectedConvId || commQuery.data?.conversations?.[0]?._id;

  const msgQuery = useQuery({
    queryKey: ['community', 'messages', activeConvId],
    queryFn: () => residentService.getMessages(activeConvId),
    enabled: Boolean(activeConvId),
  });

  const sendMut = useMutation({
    mutationFn: (body) => residentService.sendMessage(activeConvId, body),
    onSuccess: () => {
      setMessageText('');
      queryClient.invalidateQueries({ queryKey: ['community', 'messages', activeConvId] });
      queryClient.invalidateQueries({ queryKey: ['community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const directMut = useMutation({
    mutationFn: (peerUserId) => residentService.startDirectChat(peerUserId),
    onSuccess: (res) => {
      setSelectedConvId(res.conversation._id);
      queryClient.invalidateQueries({ queryKey: ['community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const optInMut = useMutation({
    mutationFn: (val) => residentService.toggleCommunityOptIn(val),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['community'] }),
  });

  if (commQuery.isLoading) return <div className="max-w-5xl mx-auto p-4"><PageSkeleton rows={4} /></div>;
  const { optedIn, conversations = [], peers = [] } = commQuery.data || {};
  const messages = msgQuery.data?.messages || [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Property Residents Community</h1>
          <p className="text-xs text-[#64748B]">Verified active residents only • Opt-in & moderated</p>
        </div>
        <button
          type="button"
          onClick={() => optInMut.mutate(!optedIn)}
          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#063B49] cursor-pointer"
        >
          {optedIn ? 'Opt Out of Community' : 'Opt Into Community'}
        </button>
      </div>

      {!optedIn ? (
        <div className="hz-card p-8 text-center">
          <p className="text-sm text-[#64748B]">You have opted out of community messaging for this stay.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Conversations & Peers */}
          <aside className="lg:col-span-4 hz-card p-4 space-y-4">
            <div>
              <h2 className="text-xs font-bold uppercase text-[#007F80] mb-2">Channels</h2>
              <div className="space-y-1.5">
                {conversations.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => setSelectedConvId(c._id)}
                    className={`w-full text-left p-3 rounded-xl text-xs transition cursor-pointer ${
                      activeConvId === c._id ? 'bg-[#EAF9F6] text-[#063B49] font-bold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="truncate">{c.title || c.participants?.filter((p) => p._id !== user?._id).map((p) => p.fullName).join(', ')}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{c.lastMessagePreview || 'No messages yet'}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-[#007F80] mb-2 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Active Property Residents
              </h2>
              <div className="space-y-1.5">
                {peers.map((p) => (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={() => directMut.mutate(p.userId)}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-[#EAF9F6] text-xs cursor-pointer"
                  >
                    <span className="font-semibold text-[#101820]">{p.fullName}</span>
                    <span className="text-[11px] text-[#007F80]">Room {p.roomNumber} • Chat</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Chat Thread */}
          <section className="lg:col-span-8 hz-card p-4 flex flex-col h-[500px]">
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {messages.map((m) => {
                const mine = m.sender?._id === user?._id;
                return (
                  <div key={m._id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl text-xs ${mine ? 'bg-[#063B49] text-white' : 'bg-slate-100 text-[#101820]'}`}>
                      {!mine && <div className="font-bold text-[10px] text-[#007F80] mb-0.5">{m.sender?.fullName}</div>}
                      <div>{m.body}</div>
                    </div>
                    {!mine && (
                      <div className="flex gap-2 mt-1 text-[10px] text-[#64748B]">
                        <button
                          type="button"
                          onClick={async () => {
                            await residentService.reportMessage(m._id, 'Inappropriate content');
                            toast.success('Message reported to moderation');
                          }}
                          className="inline-flex items-center gap-0.5 hover:text-rose-600 cursor-pointer"
                        >
                          <Flag className="w-2.5 h-2.5" /> Report
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await residentService.blockPeer(activeConvId, m.sender?._id);
                            toast.info('Updated user block status');
                          }}
                          className="inline-flex items-center gap-0.5 hover:text-rose-600 cursor-pointer"
                        >
                          <ShieldBan className="w-2.5 h-2.5" /> Block
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!messageText.trim() || !activeConvId) return;
                sendMut.mutate(messageText.trim());
              }}
              className="pt-3 border-t border-slate-100 flex gap-2"
            >
              <input
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Write a message to property residents..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <button type="submit" className="px-4 py-2.5 rounded-xl hz-primary-gradient text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer">
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
