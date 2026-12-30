import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, MessageSquare, Pin, Send, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { residentService } from '../../services/resident.service';
import { getSocket } from '../../services/socket';
import { formatDateIN, getErrorMessage } from '../../utils/format';

const REPORT_REASONS = [
  'Spam or unwanted promotion',
  'Harassment or abuse',
  'Misleading information',
  'Other',
];

export default function HostelChannelPanel({ compact = false }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [reportingId, setReportingId] = useState(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);

  const channelQuery = useQuery({
    queryKey: ['resident', 'hostel-channel'],
    queryFn: residentService.getHostelChannel,
  });

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return undefined;
    const handleRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ['resident', 'hostel-channel'] });
    };
    sock.on('community:message', handleRefresh);
    sock.on('community:updated', handleRefresh);
    return () => {
      sock.off('community:message', handleRefresh);
      sock.off('community:updated', handleRefresh);
    };
  }, [queryClient]);

  const postMut = useMutation({
    mutationFn: (body) => residentService.postHostelChannelMessage(body),
    onSuccess: () => {
      setDraft('');
      toast.success('Posted to your hostel channel');
      queryClient.invalidateQueries({ queryKey: ['resident', 'hostel-channel'] });
      queryClient.invalidateQueries({ queryKey: ['my-stay'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reportMut = useMutation({
    mutationFn: ({ messageId, reason }) => residentService.reportHostelChannelPost(messageId, reason),
    onSuccess: () => {
      setReportingId(null);
      setReportReason(REPORT_REASONS[0]);
      toast.success('Post reported to hostel management and safety team');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (channelQuery.isLoading) {
    return (
      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 text-xs text-[#52655F]">
        Loading hostel community channel...
      </div>
    );
  }

  if (channelQuery.isError) {
    const code = channelQuery.error?.response?.data?.code;
    return (
      <div className="bg-white border border-[#DEE5E1] rounded-2xl p-5 text-xs text-[#52655F]">
        {code === 'ELITE_PLAN_REQUIRED'
          ? 'The hostel community channel is available only for hostels on the Elite plan.'
          : 'Could not load your hostel community channel right now.'}
      </div>
    );
  }

  const channel = channelQuery.data || {};
  const posts = Array.isArray(channel.posts) ? channel.posts : [];
  const visiblePosts = compact ? posts.slice(0, 6) : posts;
  const communityEnabled = channel.communityEnabled !== false;

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    postMut.mutate(clean);
  };

  return (
    <div className="bg-white border border-[#DEE5E1] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#006A62]">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{channel.propertyName || 'Hostel'} Channel</span>
          </div>
          <h3 className="font-heading text-base font-semibold text-[#06281F] mt-0.5">
            Resident updates &amp; posts
          </h3>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
            communityEnabled ? 'bg-[#E6F7F2] text-[#006A62]' : 'bg-[#FFF4DB] text-[#79510E]'
          }`}
        >
          {communityEnabled ? `${posts.length} post${posts.length === 1 ? '' : 's'}` : 'Paused'}
        </span>
      </div>

      {!communityEnabled && (
        <div className="rounded-xl bg-[#FFF4DB] border border-[#F59E0B]/30 px-3.5 py-2.5 text-xs text-[#79510E] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>The hostel owner has temporarily paused new posts in this channel.</span>
        </div>
      )}

      {visiblePosts.length === 0 ? (
        <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-5 text-center text-xs text-[#52655F]">
          No posts yet. Share an update or question with your hostelmates.
        </div>
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => {
            const isHost = post.authorRole === 'OWNER' || post.authorRole === 'STAFF';
            const isReporting = reportingId === post._id;
            return (
              <article
                key={post._id}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  post.isPinned
                    ? 'bg-[#F3FFF9] border-[#008B80]/40'
                    : 'bg-[#FFFFFF] border-[#DEE5E1]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-semibold text-xs text-[#06281F] truncate">
                      {post.sender?.fullName || (isHost ? 'Host' : 'Resident')}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isHost
                          ? 'bg-[#06281F] text-[#02D8B4]'
                          : 'bg-[#E6F7F2] text-[#006A62]'
                      }`}
                    >
                      {isHost ? 'Host' : 'Resident'}
                    </span>
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] text-[10px] font-semibold">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[#52655F] shrink-0">
                    {formatDateIN(post.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-[#06281F] whitespace-pre-line break-words">
                  {post.body}
                </p>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (isReporting) {
                        setReportingId(null);
                      } else {
                        setReportingId(post._id);
                        setReportReason(REPORT_REASONS[0]);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52655F] hover:text-[#B42318] cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    <span>{isReporting ? 'Cancel' : 'Report'}</span>
                  </button>
                </div>

                {isReporting && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      reportMut.mutate({ messageId: post._id, reason: reportReason });
                    }}
                    className="pt-2 border-t border-[#DEE5E1] flex flex-wrap items-center gap-2 text-xs"
                  >
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="flex-1 min-w-[160px] min-h-[36px] px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs"
                    >
                      {REPORT_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={reportMut.isPending}
                      className="min-h-[36px] px-3.5 rounded-lg bg-[#B42318] text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {reportMut.isPending ? 'Sending...' : 'Submit report'}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {communityEnabled && (
        <form onSubmit={handleSubmit} className="pt-2 border-t border-[#DEE5E1] flex flex-col gap-2">
          <textarea
            rows={compact ? 2 : 3}
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Share a message with your hostel community..."
            className="w-full rounded-xl border border-[#DEE5E1] px-3 py-2 text-sm focus:outline-none focus:border-[#006A62]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#52655F]">
              Visible only to your hostel owner and current residents.
            </span>
            <button
              type="submit"
              disabled={postMut.isPending || !draft.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {postMut.isPending ? 'Posting...' : 'Post'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
