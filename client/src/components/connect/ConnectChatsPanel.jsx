import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Flag,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { connectService } from '../../services/connect.service';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/useAuthStore';
import {
  decryptDirectMessage,
  encryptDirectMessage,
  getOrCreateLocalKeyPair,
  isWebCryptoAvailable,
} from '../../utils/connectE2ee';
import { formatDateIN, getErrorMessage } from '../../utils/format';

export default function ConnectChatsPanel({ initialPeerUserId = null, onConsumedInitialPeer }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const myUserId = user?._id || user?.id || '';

  const [selectedConvId, setSelectedConvId] = useState(null);
  const [draft, setDraft] = useState('');
  const [localKeys, setLocalKeys] = useState(null);
  const [decryptedMap, setDecryptedMap] = useState({});
  const [reportModal, setReportModal] = useState(null);
  const [reportReason, setReportReason] = useState('Harassment or abusive messages');

  const profileQuery = useQuery({
    queryKey: ['connect', 'profile'],
    queryFn: connectService.getProfile,
  });
  const isAdult = Boolean(profileQuery.data?.profile?.ageConfirmed18Plus);

  const reqQuery = useQuery({
    queryKey: ['connect', 'requests'],
    queryFn: connectService.listRequests,
    enabled: isAdult,
  });
  const chatsQuery = useQuery({
    queryKey: ['connect', 'chats'],
    queryFn: connectService.listChats,
    enabled: isAdult,
  });
  const blocksQuery = useQuery({
    queryKey: ['connect', 'blocks'],
    queryFn: connectService.listBlocked,
    enabled: isAdult,
  });
  const msgQuery = useQuery({
    queryKey: ['connect', 'messages', selectedConvId],
    queryFn: () => connectService.getMessages(selectedConvId),
    enabled: isAdult && Boolean(selectedConvId),
  });

  // Load or generate local ECDH P-256 keypair and publish public key (never private key!)
  useEffect(() => {
    if (!isAdult || !myUserId || !isWebCryptoAvailable()) return undefined;
    let cancelled = false;
    getOrCreateLocalKeyPair(myUserId)
      .then(async (pair) => {
        if (cancelled) return;
        setLocalKeys(pair);
        if (!profileQuery.data?.profile?.hasE2eeKey) {
          try {
            await connectService.registerPublicKey(pair.publicKeyJwk);
            if (!cancelled) queryClient.invalidateQueries({ queryKey: ['connect', 'profile'] });
          } catch {
            // Non-blocking retry on next load
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdult, myUserId, profileQuery.data?.profile?.hasE2eeKey, queryClient]);

  // Real-time Socket.IO refreshes
  useEffect(() => {
    const sock = getSocket();
    if (!sock) return undefined;
    const refreshAll = () => {
      queryClient.invalidateQueries({ queryKey: ['connect', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['connect', 'chats'] });
      if (selectedConvId) {
        queryClient.invalidateQueries({ queryKey: ['connect', 'messages', selectedConvId] });
      }
    };
    sock.on('connect:message', refreshAll);
    sock.on('connect:request', refreshAll);
    sock.on('connect:accepted', refreshAll);
    sock.on('connect:blocked', refreshAll);
    return () => {
      sock.off('connect:message', refreshAll);
      sock.off('connect:request', refreshAll);
      sock.off('connect:accepted', refreshAll);
      sock.off('connect:blocked', refreshAll);
    };
  }, [queryClient, selectedConvId]);

  const openDirectMut = useMutation({
    mutationFn: connectService.openDirectChat,
    onSuccess: (data) => {
      const convId = data?.conversation?._id;
      if (convId) setSelectedConvId(convId);
      queryClient.invalidateQueries({ queryKey: ['connect', 'chats'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // Auto-open chat if navigated from Nearby People "Message" button
  useEffect(() => {
    if (!initialPeerUserId || !isAdult) return;
    openDirectMut.mutate(initialPeerUserId);
    onConsumedInitialPeer?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPeerUserId, isAdult]);

  const activeMessages = useMemo(
    () => msgQuery.data?.messages || [],
    [msgQuery.data?.messages]
  );
  const activePeer = msgQuery.data?.peer || null;

  // Decrypt fetched messages client-side via Web Crypto
  useEffect(() => {
    if (!selectedConvId || !localKeys?.privateKeyJwk || activeMessages.length === 0) return undefined;
    let cancelled = false;
    Promise.all(
      activeMessages.map(async (m) => {
        const res = await decryptDirectMessage(m, myUserId, localKeys.privateKeyJwk, selectedConvId);
        return [m._id, res];
      })
    ).then((entries) => {
      if (cancelled) return;
      const next = {};
      for (const [id, result] of entries) {
        next[id] = result;
      }
      setDecryptedMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [activeMessages, localKeys, myUserId, selectedConvId]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['connect', 'requests'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'chats'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'nearby'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'blocks'] });
    if (selectedConvId) {
      queryClient.invalidateQueries({ queryKey: ['connect', 'messages', selectedConvId] });
    }
  };

  const acceptMut = useMutation({
    mutationFn: connectService.acceptRequest,
    onSuccess: (data) => {
      toast.success('Connection accepted — encrypted chat unlocked');
      if (data?.conversation?._id) setSelectedConvId(data.conversation._id);
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const declineMut = useMutation({
    mutationFn: connectService.declineRequest,
    onSuccess: () => {
      toast.success('Request declined');
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMut = useMutation({
    mutationFn: connectService.cancelRequest,
    onSuccess: () => {
      toast.success('Request cancelled');
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const sendMsgMut = useMutation({
    mutationFn: async (plaintext) => {
      if (!isWebCryptoAvailable() || !localKeys?.privateKeyJwk || !localKeys?.publicKeyJwk) {
        throw new Error('Browser encryption keys are not ready yet');
      }
      if (!activePeer?.e2eePublicKey) {
        throw new Error('Your connection has not opened Connect on a browser to register an encryption key yet.');
      }
      const envelope = await encryptDirectMessage(
        plaintext,
        localKeys.privateKeyJwk,
        localKeys.publicKeyJwk,
        activePeer.e2eePublicKey,
        selectedConvId
      );
      return connectService.sendMessage(selectedConvId, envelope);
    },
    onSuccess: () => {
      setDraft('');
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const blockMut = useMutation({
    mutationFn: (targetUserId) => connectService.blockUser({ targetUserId }),
    onSuccess: () => {
      setSelectedConvId(null);
      toast.success('User blocked across Connect');
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const unblockMut = useMutation({
    mutationFn: connectService.unblockUser,
    onSuccess: () => {
      toast.success('User unblocked');
      refreshAll();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reportMut = useMutation({
    mutationFn: connectService.reportEntity,
    onSuccess: () => {
      setReportModal(null);
      setReportReason('Harassment or abusive messages');
      toast.success('Report sent to the Hostelzzz safety team');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (!isAdult) {
    return (
      <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-[#006A62] mx-auto" />
        <h2 className="font-heading text-base font-semibold text-[#06281F]">
          Confirm 18+ in Nearby People first
        </h2>
        <p className="text-xs text-[#52655F]">
          Complete the adult confirmation step on the Nearby People tab to unlock requests and chats.
        </p>
      </section>
    );
  }

  const incoming = reqQuery.data?.incoming || [];
  const outgoing = reqQuery.data?.outgoing || [];
  const dailyQuota = reqQuery.data?.dailyQuota || { usedToday: 0, limit: 5, isNewAccount: true };
  const chats = chatsQuery.data?.chats || [];
  const blocks = blocksQuery.data?.blocks || [];
  const e2eeReady = Boolean(
    isWebCryptoAvailable() && localKeys?.privateKeyJwk && activePeer?.e2eePublicKey
  );

  return (
    <div className="space-y-5">
      {/* Daily Request Limit + Requests */}
      <section className="bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Connection requests
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-semibold tabular-nums">
            {dailyQuota.usedToday}/{dailyQuota.limit} requests sent (24h)
          </span>
        </div>

        {incoming.length === 0 && outgoing.length === 0 ? (
          <p className="text-xs text-[#52655F]">No pending requests right now.</p>
        ) : (
          <div className="space-y-3">
            {incoming.map((r) => (
              <div
                key={r.requestId}
                className="rounded-2xl border border-[#DEE5E1] bg-[#F3FFF9] p-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#06281F]">{r.peer?.fullName}</div>
                  <div className="text-[11px] text-[#52655F]">
                    Incoming · {[r.peer?.roughAreaLabel, r.peer?.roughCity].filter(Boolean).join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={acceptMut.isPending}
                    onClick={() => acceptMut.mutate(r.requestId)}
                    className="min-h-8 px-3 rounded-full bg-[#006A62] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    disabled={declineMut.isPending}
                    onClick={() => declineMut.mutate(r.requestId)}
                    className="min-h-8 px-3 rounded-full border border-[#DEE5E1] bg-white text-[#06281F] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}

            {outgoing.map((r) => (
              <div
                key={r.requestId}
                className="rounded-2xl border border-[#DEE5E1] p-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#06281F]">{r.peer?.fullName}</div>
                  <div className="text-[11px] text-[#52655F]">Sent · waiting for reply</div>
                </div>
                <button
                  type="button"
                  disabled={cancelMut.isPending}
                  onClick={() => cancelMut.mutate(r.requestId)}
                  className="min-h-8 px-3 rounded-full bg-[#FFF4DB] text-[#79510E] text-[11px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Chats List + Active E2EE Thread */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-3xl p-4 space-y-3">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Active chats ({chats.length})
          </h2>
          {chats.length === 0 ? (
            <p className="text-xs text-[#52655F]">
              Accept a Connect request to unlock private 1-to-1 chat.
            </p>
          ) : (
            <div className="space-y-2">
              {chats.map((c) => {
                const active = selectedConvId === c.conversationId;
                return (
                  <button
                    key={c.conversationId}
                    type="button"
                    onClick={() => setSelectedConvId(c.conversationId)}
                    className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'bg-[#06281F] text-white border-[#06281F]'
                        : 'bg-[#F8FAF9] text-[#06281F] border-[#DEE5E1] hover:bg-[#E6F7F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs truncate">{c.peer?.fullName}</span>
                      <span className={`text-[10px] ${active ? 'text-[#ABCEC0]' : 'text-[#52655F]'}`}>
                        {formatDateIN(c.lastMessageAt)}
                      </span>
                    </div>
                    <div className={`text-[11px] truncate mt-0.5 ${active ? 'text-[#02D8B4]' : 'text-[#52655F]'}`}>
                      {c.lastMessagePreview || 'No messages yet'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 space-y-4">
          {!selectedConvId || !activePeer ? (
            <div className="py-10 text-center space-y-2 text-xs text-[#52655F]">
              <MessageCircle className="w-8 h-8 text-[#006A62] mx-auto" />
              <p>Select an accepted connection to open your private chat.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#DEE5E1]">
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#06281F]">
                    {activePeer.fullName}
                  </h3>
                  {e2eeReady ? (
                    <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold">
                      <Lock className="w-3 h-3" /> End-to-end encrypted (ECDH P-256 · AES-256-GCM)
                    </span>
                  ) : (
                    <span className="inline-block mt-0.5 text-[11px] text-[#79510E]">
                      Waiting for peer encryption key before sending messages.
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setReportModal({
                        targetType: 'USER',
                        reportedUserId: activePeer.userId,
                        conversationId: selectedConvId,
                        messageId: null,
                        reportedExcerpt: '',
                        label: activePeer.fullName,
                      })
                    }
                    className="min-h-8 px-2.5 rounded-full border border-[#DEE5E1] text-[11px] font-semibold text-[#52655F] hover:text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Flag className="w-3 h-3" /> Report
                  </button>
                  <button
                    type="button"
                    onClick={() => blockMut.mutate(activePeer.userId)}
                    className="min-h-8 px-2.5 rounded-full bg-[#FCEDEA] text-[11px] font-semibold text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3 h-3" /> Block
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                {activeMessages.length === 0 ? (
                  <p className="text-xs text-[#52655F] text-center py-6">
                    No messages yet. Say hi — your messages are encrypted on your device before leaving your browser.
                  </p>
                ) : (
                  activeMessages.map((m) => {
                    const isMine = String(m.sender?._id || m.sender) === String(myUserId);
                    const dec = decryptedMap[m._id];
                    const displayText = dec ? dec.text : 'Decrypting...';
                    return (
                      <div
                        key={m._id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs space-y-1 ${
                            isMine
                              ? 'bg-[#06281F] text-white'
                              : 'bg-[#F3FFF9] border border-[#D2E7DF] text-[#06281F]'
                          }`}
                        >
                          <p className="whitespace-pre-line break-words">{displayText}</p>
                          <div className="flex items-center justify-between gap-2 text-[10px] opacity-75">
                            <span>{formatDateIN(m.createdAt)}</span>
                            {!isMine && dec?.ok && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportModal({
                                    targetType: 'MESSAGE',
                                    reportedUserId: activePeer.userId,
                                    conversationId: selectedConvId,
                                    messageId: m._id,
                                    reportedExcerpt: dec.text.slice(0, 500),
                                    label: 'this message',
                                  })
                                }
                                className="hover:underline cursor-pointer"
                              >
                                Report
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = draft.trim();
                  if (!clean) return;
                  sendMsgMut.mutate(clean);
                }}
                className="flex gap-2 pt-2 border-t border-[#DEE5E1]"
              >
                <input
                  type="text"
                  maxLength={1500}
                  disabled={!e2eeReady || sendMsgMut.isPending}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={e2eeReady ? 'Write an encrypted message...' : 'Waiting for peer encryption key...'}
                  className="flex-1 min-h-10 rounded-xl border border-[#DEE5E1] px-3 text-xs focus:outline-none focus:border-[#006A62] disabled:bg-[#F3F4F6]"
                />
                <button
                  type="submit"
                  disabled={!e2eeReady || !draft.trim() || sendMsgMut.isPending}
                  className="min-h-10 px-4 rounded-xl bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Blocked Users */}
      {blocks.length > 0 && (
        <section className="bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 space-y-2.5">
          <h2 className="font-heading text-sm font-semibold text-[#06281F]">
            Blocked users ({blocks.length})
          </h2>
          <div className="space-y-2">
            {blocks.map((b) => (
              <div
                key={b.blockId}
                className="flex items-center justify-between gap-2 text-xs py-2 border-b last:border-none border-[#DEE5E1]"
              >
                <span className="font-medium text-[#06281F]">{b.fullName}</span>
                <button
                  type="button"
                  disabled={unblockMut.isPending}
                  onClick={() => unblockMut.mutate(b.userId)}
                  className="min-h-8 px-3 rounded-full border border-[#DEE5E1] text-[#006A62] font-semibold cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Report Modal */}
      {reportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportMut.mutate({
                targetType: reportModal.targetType,
                reportedUserId: reportModal.reportedUserId,
                conversationId: reportModal.conversationId,
                messageId: reportModal.messageId,
                reason: reportReason,
                reportedExcerpt: reportModal.reportedExcerpt,
              });
            }}
            className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-semibold text-[#06281F]">
                Report {reportModal.label}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setReportModal(null)}
                className="w-7 h-7 rounded-full border border-[#DEE5E1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[#52655F]">
              {reportModal.messageId
                ? 'Only this decrypted message excerpt is shared with moderation when you submit.'
                : 'Sent privately to the Hostelzzz safety team.'}
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full min-h-10 rounded-xl border border-[#DEE5E1] px-3 bg-white text-xs"
            >
              <option value="Harassment or abusive messages">Harassment or abusive messages</option>
              <option value="Spam or scam">Spam or scam</option>
              <option value="Threats or unsafe behavior">Threats or unsafe behavior</option>
              <option value="Inappropriate content">Inappropriate content</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModal(null)}
                className="min-h-9 px-3.5 rounded-full border border-[#DEE5E1] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportMut.isPending}
                className="min-h-9 px-4 rounded-full bg-[#B42318] text-white font-semibold cursor-pointer"
              >
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
