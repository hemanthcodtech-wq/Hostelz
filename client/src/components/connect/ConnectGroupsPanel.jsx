import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Flag,
  Lock,
  LogOut,
  Plus,
  Send,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { connectService } from '../../services/connect.service';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/useAuthStore';
import {
  decryptGroupMessage,
  encryptGroupMessage,
  generateGroupSymmetricKey,
  getOrCreateLocalKeyPair,
  isWebCryptoAvailable,
  unwrapGroupKey,
  wrapGroupKeyForMember,
} from '../../utils/connectE2ee';
import { formatDateIN, getErrorMessage } from '../../utils/format';

export default function ConnectGroupsPanel() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const myUserId = user?._id || user?.id || '';

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [localKeys, setLocalKeys] = useState(null);
  const [groupKeysByVer, setGroupKeysByVer] = useState({});
  const [decryptedMap, setDecryptedMap] = useState({});
  const [reportModal, setReportModal] = useState(null);
  const [reportReason, setReportReason] = useState('Harassment or unsafe group content');

  const profileQuery = useQuery({
    queryKey: ['connect', 'profile'],
    queryFn: connectService.getProfile,
  });
  const isAdult = Boolean(profileQuery.data?.profile?.ageConfirmed18Plus);

  const groupsQuery = useQuery({
    queryKey: ['connect', 'groups'],
    queryFn: connectService.listGroups,
    enabled: isAdult,
  });
  const reqQuery = useQuery({
    queryKey: ['connect', 'requests'],
    queryFn: connectService.listRequests,
    enabled: isAdult,
  });
  const msgQuery = useQuery({
    queryKey: ['connect', 'messages', selectedGroupId],
    queryFn: () => connectService.getMessages(selectedGroupId),
    enabled: isAdult && Boolean(selectedGroupId),
  });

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
            // Silent retry on next visit
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdult, myUserId, profileQuery.data?.profile?.hasE2eeKey, queryClient]);

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return undefined;
    const handleGroupEvent = () => {
      queryClient.invalidateQueries({ queryKey: ['connect', 'groups'] });
      if (selectedGroupId) {
        queryClient.invalidateQueries({ queryKey: ['connect', 'messages', selectedGroupId] });
      }
    };
    sock.on('connect:group-updated', handleGroupEvent);
    sock.on('connect:group-removed', handleGroupEvent);
    sock.on('connect:message', handleGroupEvent);
    return () => {
      sock.off('connect:group-updated', handleGroupEvent);
      sock.off('connect:group-removed', handleGroupEvent);
      sock.off('connect:message', handleGroupEvent);
    };
  }, [queryClient, selectedGroupId]);

  const activeMessages = useMemo(
    () => msgQuery.data?.messages || [],
    [msgQuery.data?.messages]
  );
  const myKeyBundles = useMemo(
    () => msgQuery.data?.myKeyBundles || [],
    [msgQuery.data?.myKeyBundles]
  );
  const activeConv = msgQuery.data?.conversation || null;
  const activeParticipants = useMemo(
    () => msgQuery.data?.participants || [],
    [msgQuery.data?.participants]
  );

  // Unwrap all key versions belonging to this user for the selected group
  useEffect(() => {
    if (!selectedGroupId || !localKeys?.privateKeyJwk || myKeyBundles.length === 0) return undefined;
    let cancelled = false;
    Promise.all(
      myKeyBundles.map(async (b) => {
        try {
          const key = await unwrapGroupKey(b, localKeys.privateKeyJwk);
          return [b.keyVersion, key];
        } catch {
          return null;
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const map = {};
      for (const entry of pairs) {
        if (entry) map[entry[0]] = entry[1];
      }
      setGroupKeysByVer(map);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedGroupId, localKeys, myKeyBundles]);

  // Decrypt group messages using matching keyVersion key
  useEffect(() => {
    if (!selectedGroupId || activeMessages.length === 0) return undefined;
    let cancelled = false;
    Promise.all(
      activeMessages.map(async (m) => {
        const k = groupKeysByVer[m.keyVersion || 1];
        if (!k) {
          return [m._id, { ok: false, text: 'Encrypted group message — key unavailable on this device' }];
        }
        const res = await decryptGroupMessage(m, k);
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
  }, [selectedGroupId, activeMessages, groupKeysByVer]);

  const refreshGroups = () => {
    queryClient.invalidateQueries({ queryKey: ['connect', 'groups'] });
    if (selectedGroupId) {
      queryClient.invalidateQueries({ queryKey: ['connect', 'messages', selectedGroupId] });
    }
  };

  const connections = useMemo(
    () => reqQuery.data?.connections || [],
    [reqQuery.data?.connections]
  );

  const buildBundlesForMembers = async (rawKeyBytes, memberEntries) => {
    const bundles = [];
    for (const member of memberEntries) {
      const pub = member.userId === myUserId ? localKeys.publicKeyJwk : member.e2eePublicKey;
      if (!pub?.x || !pub?.y) continue;
      const wrapped = await wrapGroupKeyForMember(
        rawKeyBytes,
        localKeys.privateKeyJwk,
        localKeys.publicKeyJwk,
        pub
      );
      bundles.push({ user: member.userId, ...wrapped });
    }
    return bundles;
  };

  const createGroupMut = useMutation({
    mutationFn: async () => {
      if (!isWebCryptoAvailable() || !localKeys?.privateKeyJwk || !localKeys?.publicKeyJwk) {
        throw new Error('Browser encryption keys are not ready yet');
      }
      const chosen = connections
        .map((c) => c.peer)
        .filter((p) => selectedMemberIds.includes(p.userId));
      if (chosen.length === 0) throw new Error('Select at least 1 accepted connection');
      const missingKey = chosen.find((p) => !p.e2eePublicKey);
      if (missingKey) {
        throw new Error(`${missingKey.fullName} needs to open Connect once to register their encryption key.`);
      }
      const { rawKeyBytes } = await generateGroupSymmetricKey();
      const memberEntries = [{ userId: myUserId, e2eePublicKey: localKeys.publicKeyJwk }, ...chosen];
      const groupKeyBundles = await buildBundlesForMembers(rawKeyBytes, memberEntries);
      return connectService.createGroup({
        title: newTitle.trim(),
        memberUserIds: selectedMemberIds,
        groupKeyBundles,
      });
    },
    onSuccess: (data) => {
      setCreateOpen(false);
      setNewTitle('');
      setSelectedMemberIds([]);
      if (data?.group?.conversationId) setSelectedGroupId(data.group.conversationId);
      toast.success('Encrypted group created');
      refreshGroups();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addMemberMut = useMutation({
    mutationFn: async (peer) => {
      if (!localKeys?.privateKeyJwk || !localKeys?.publicKeyJwk) {
        throw new Error('Encryption keys are not ready');
      }
      if (!peer.e2eePublicKey) {
        throw new Error(`${peer.fullName} needs to open Connect once to register an encryption key.`);
      }
      const { rawKeyBytes } = await generateGroupSymmetricKey();
      const remaining = [...activeParticipants, peer];
      const groupKeyBundles = await buildBundlesForMembers(rawKeyBytes, remaining);
      return connectService.addGroupMember(selectedGroupId, {
        memberUserId: peer.userId,
        groupKeyBundles,
        rotate: true,
      });
    },
    onSuccess: () => {
      setAddMemberOpen(false);
      toast.success('Member added & group key rotated');
      refreshGroups();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMemberMut = useMutation({
    mutationFn: async (targetUserId) => {
      let rotatedKeyBundles = [];
      const remaining = activeParticipants.filter((p) => String(p.userId) !== String(targetUserId));
      if (localKeys?.privateKeyJwk && localKeys?.publicKeyJwk && remaining.every((p) => p.e2eePublicKey || String(p.userId) === String(myUserId))) {
        const { rawKeyBytes } = await generateGroupSymmetricKey();
        rotatedKeyBundles = await buildBundlesForMembers(rawKeyBytes, remaining);
      }
      return connectService.removeGroupMember(selectedGroupId, targetUserId, { rotatedKeyBundles });
    },
    onSuccess: () => {
      toast.success('Member removed & encryption key rotated');
      refreshGroups();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const leaveMut = useMutation({
    mutationFn: () => connectService.leaveGroup(selectedGroupId),
    onSuccess: () => {
      setSelectedGroupId(null);
      toast.success('You left the group');
      refreshGroups();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const sendMsgMut = useMutation({
    mutationFn: async (plaintext) => {
      const currentVer = activeConv?.groupKeyVersion || 1;
      const gKey = groupKeysByVer[currentVer];
      if (!gKey || !localKeys?.publicKeyJwk) {
        throw new Error('Group encryption key is not ready yet');
      }
      const envelope = await encryptGroupMessage(
        plaintext,
        gKey,
        localKeys.publicKeyJwk,
        currentVer
      );
      return connectService.sendMessage(selectedGroupId, envelope);
    },
    onSuccess: () => {
      setDraft('');
      refreshGroups();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reportMut = useMutation({
    mutationFn: ({ groupId, payload }) => connectService.reportGroup(groupId, payload),
    onSuccess: () => {
      setReportModal(null);
      setReportReason('Harassment or unsafe group content');
      toast.success('Group report sent to the Hostelzzz safety team');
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
          Groups are available only to confirmed adults using accepted Connect connections.
        </p>
      </section>
    );
  }

  const groups = groupsQuery.data?.groups || [];
  const currentVer = activeConv?.groupKeyVersion || 1;
  const isAdmin = Boolean((activeConv?.admins || []).some((a) => String(a) === String(myUserId)));
  const e2eeReady = Boolean(isWebCryptoAvailable() && groupKeysByVer[currentVer]);
  const addableConnections = connections
    .map((c) => c.peer)
    .filter((p) => !activeParticipants.some((m) => String(m.userId) === String(p.userId)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Connect groups ({groups.length})
          </h2>
          <p className="text-xs text-[#52655F]">
            Create private groups only with accepted connections. Keys rotate automatically when members change.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-10 px-4 rounded-full bg-[#006A62] hover:bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New group
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 bg-white border border-[#DEE5E1] rounded-3xl p-4 space-y-2.5">
          {groups.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#52655F] space-y-2">
              <Users className="w-7 h-7 text-[#006A62] mx-auto" />
              <p>No groups yet. Connect with people nearby first, then start a group.</p>
            </div>
          ) : (
            groups.map((g) => {
              const active = selectedGroupId === g.conversationId;
              return (
                <button
                  key={g.conversationId}
                  type="button"
                  onClick={() => setSelectedGroupId(g.conversationId)}
                  className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'bg-[#06281F] text-white border-[#06281F]'
                      : 'bg-[#F8FAF9] text-[#06281F] border-[#DEE5E1] hover:bg-[#E6F7F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs truncate">{g.title}</span>
                    <span className={`text-[10px] ${active ? 'text-[#ABCEC0]' : 'text-[#52655F]'}`}>
                      {g.participants?.length || 0} members
                    </span>
                  </div>
                  <div className={`text-[11px] truncate mt-0.5 ${active ? 'text-[#02D8B4]' : 'text-[#52655F]'}`}>
                    {g.lastMessagePreview || 'Group created'}
                  </div>
                </button>
              );
            })
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 space-y-4">
          {!selectedGroupId || !activeConv ? (
            <div className="py-10 text-center text-xs text-[#52655F] space-y-2">
              <Users className="w-8 h-8 text-[#006A62] mx-auto" />
              <p>Select a group to view messages and members.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#DEE5E1]">
                <div>
                  <h3 className="font-heading text-base font-semibold text-[#06281F]">
                    {activeConv.title}
                  </h3>
                  {e2eeReady ? (
                    <span className="inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold">
                      <Lock className="w-3 h-3" /> End-to-end encrypted group (AES-256-GCM · v{currentVer})
                    </span>
                  ) : (
                    <span className="inline-block mt-0.5 text-[11px] text-[#79510E]">
                      Group encryption key is unavailable on this device.
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setAddMemberOpen(true)}
                      className="min-h-8 px-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" /> Add
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setReportModal({
                        messageId: null,
                        reportedExcerpt: '',
                        label: activeConv.title,
                      })
                    }
                    className="min-h-8 px-2.5 rounded-full border border-[#DEE5E1] text-[#52655F] hover:text-[#B42318] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Flag className="w-3 h-3" /> Report
                  </button>
                  <button
                    type="button"
                    disabled={leaveMut.isPending}
                    onClick={() => leaveMut.mutate()}
                    className="min-h-8 px-2.5 rounded-full bg-[#FCEDEA] text-[#B42318] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" /> Leave
                  </button>
                </div>
              </div>

              {/* Members strip */}
              <div className="flex flex-wrap gap-1.5">
                {activeParticipants.map((m) => {
                  const memberIsAdmin = (activeConv.admins || []).some((a) => String(a) === String(m.userId));
                  const isMe = String(m.userId) === String(myUserId);
                  return (
                    <span
                      key={m.userId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3FFF9] border border-[#D2E7DF] text-[11px] text-[#06281F]"
                    >
                      <span className="font-medium">{isMe ? 'You' : m.fullName}</span>
                      {memberIsAdmin && (
                        <span className="text-[9px] font-bold uppercase text-[#006A62]">Admin</span>
                      )}
                      {isAdmin && !isMe && (
                        <button
                          type="button"
                          aria-label={`Remove ${m.fullName}`}
                          disabled={removeMemberMut.isPending}
                          onClick={() => removeMemberMut.mutate(m.userId)}
                          className="text-[#B42318] hover:opacity-80 cursor-pointer"
                        >
                          <UserMinus className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>

              {/* Messages */}
              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {activeMessages.length === 0 ? (
                  <p className="text-xs text-[#52655F] text-center py-6">
                    No group messages yet. Messages are encrypted with the group key before sending.
                  </p>
                ) : (
                  activeMessages.map((m) => {
                    const isMine = String(m.sender?._id || m.sender) === String(myUserId);
                    const dec = decryptedMap[m._id];
                    return (
                      <div key={m._id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs space-y-1 ${
                            isMine
                              ? 'bg-[#06281F] text-white'
                              : 'bg-[#F3FFF9] border border-[#D2E7DF] text-[#06281F]'
                          }`}
                        >
                          {!isMine && (
                            <div className="text-[10px] font-semibold text-[#006A62]">
                              {m.sender?.fullName || 'Member'}
                            </div>
                          )}
                          <p className="whitespace-pre-line break-words">
                            {dec ? dec.text : 'Decrypting...'}
                          </p>
                          <div className="flex items-center justify-between gap-2 text-[10px] opacity-75">
                            <span>{formatDateIN(m.createdAt)}</span>
                            {!isMine && dec?.ok && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportModal({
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
                  placeholder={e2eeReady ? 'Message group (encrypted)...' : 'Group key unavailable...'}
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

      {/* Create Group Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createGroupMut.mutate();
            }}
            className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-semibold text-[#06281F]">New Connect group</h3>
              <button type="button" aria-label="Close" onClick={() => setCreateOpen(false)} className="w-7 h-7 rounded-full border border-[#DEE5E1] flex items-center justify-center cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              required
              minLength={2}
              maxLength={80}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Group name (e.g. Vizag Badminton Crew)"
              className="w-full min-h-10 rounded-xl border border-[#DEE5E1] px-3 text-xs"
            />
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              <div className="font-semibold text-[#06281F]">Accepted connections only</div>
              {connections.length === 0 ? (
                <p className="text-[#52655F]">Accept a Connect request first to invite someone to a group.</p>
              ) : (
                connections.map(({ peer }) => {
                  const checked = selectedMemberIds.includes(peer.userId);
                  return (
                    <label key={peer.userId} className="flex items-center gap-2 p-2 rounded-xl border border-[#DEE5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMemberIds((prev) =>
                            checked ? prev.filter((id) => id !== peer.userId) : [...prev, peer.userId]
                          )
                        }
                        className="accent-[#006A62]"
                      />
                      <span className="font-medium text-[#06281F]">{peer.fullName}</span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="min-h-9 px-3.5 rounded-full border border-[#DEE5E1] font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={createGroupMut.isPending || selectedMemberIds.length === 0}
                className="min-h-9 px-4 rounded-full bg-[#006A62] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {createGroupMut.isPending ? 'Creating...' : 'Create group'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Member Modal */}
      {addMemberOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-semibold text-[#06281F]">Add accepted connection</h3>
              <button type="button" aria-label="Close" onClick={() => setAddMemberOpen(false)} className="w-7 h-7 rounded-full border border-[#DEE5E1] flex items-center justify-center cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {addableConnections.length === 0 ? (
              <p className="text-[#52655F]">All your accepted connections are already in this group.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {addableConnections.map((peer) => (
                  <div key={peer.userId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#DEE5E1]">
                    <span className="font-medium text-[#06281F]">{peer.fullName}</span>
                    <button
                      type="button"
                      disabled={addMemberMut.isPending}
                      onClick={() => addMemberMut.mutate(peer)}
                      className="min-h-8 px-3 rounded-full bg-[#006A62] text-white font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Group Modal */}
      {reportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportMut.mutate({
                groupId: selectedGroupId,
                payload: {
                  reason: reportReason,
                  messageId: reportModal.messageId,
                  reportedExcerpt: reportModal.reportedExcerpt,
                },
              });
            }}
            className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md p-5 space-y-3 text-xs"
          >
            <h3 className="font-heading text-base font-semibold text-[#06281F]">
              Report {reportModal.label}
            </h3>
            <p className="text-[#52655F]">Reports go directly to Super Admin moderation.</p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full min-h-10 rounded-xl border border-[#DEE5E1] px-3 bg-white text-xs"
            >
              <option value="Harassment or unsafe group content">Harassment or unsafe group content</option>
              <option value="Spam or scam group">Spam or scam group</option>
              <option value="Inappropriate content">Inappropriate content</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportModal(null)} className="min-h-9 px-3.5 rounded-full border border-[#DEE5E1] font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={reportMut.isPending} className="min-h-9 px-4 rounded-full bg-[#B42318] text-white font-semibold cursor-pointer">
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
