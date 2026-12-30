import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgePercent,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Info,
  Lock,
  MoreHorizontal,
  Pencil,
  Phone,
  Pin,
  Plus,
  Search,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  Utensils,
  Wifi,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { paymentService } from '../../services/payment.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatDateIN, formatINR, getErrorMessage } from '../../utils/format';
import {
  OwnerConfirmDialog,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

export function OwnerPropertyServicesPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const q = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });

  const properties = q.data?.properties || [];
  const [selectedId, setSelectedId] = useState('');
  const prop =
    properties.find((p) => p._id === (selectedId || activePropertyId)) || properties[0];

  const [showPwd, setShowPwd] = useState(false);
  const [wifiSheetOpen, setWifiSheetOpen] = useState(false);
  const [rulesSheetOpen, setRulesSheetOpen] = useState(false);
  const [timingsSheetOpen, setTimingsSheetOpen] = useState(false);
  const [contactsSheetOpen, setContactsSheetOpen] = useState(false);

  const [wifiDraft, setWifiDraft] = useState({ networkName: '', password: '', speedMbps: 100 });
  const [rulesDraft, setRulesDraft] = useState('');
  const [timingsDraft, setTimingsDraft] = useState([]);
  const [contactsDraft, setContactsDraft] = useState([]);

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => ownerService.updatePropertyServices(id, payload),
    onSuccess: () => {
      toast.success('Saved — residents will see this in My Stay');
      setWifiSheetOpen(false);
      setRulesSheetOpen(false);
      setTimingsSheetOpen(false);
      setContactsSheetOpen(false);
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  if (!prop) {
    return (
      <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
        <p className="font-heading text-base font-semibold text-[#06281F]">
          Create a property first
        </p>
        <p className="text-xs text-[#52655F] mt-1">
          Once a property is created, you can configure Wi-Fi, house rules, timings &amp; emergency contacts here.
        </p>
      </div>
    );
  }

  const wifiSsid = prop.wifiDetails?.networkName || '';
  const wifiPassword = prop.wifiDetails?.password || '';
  const wifiSpeed = prop.wifiDetails?.speedMbps || 100;
  const houseRules = Array.isArray(prop.houseRules) ? prop.houseRules : [];
  const timings = Array.isArray(prop.importantTimings) ? prop.importantTimings : [];
  const contacts = Array.isArray(prop.emergencyContacts) ? prop.emergencyContacts : [];

  const handleCopyPwd = async () => {
    if (!wifiPassword) return;
    try {
      await navigator.clipboard.writeText(wifiPassword);
      toast.success('Wi-Fi password copied');
    } catch {
      toast.info(wifiPassword);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
            Wi-Fi &amp; property info
          </h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Resident-only credentials, house rules, timings &amp; emergency contacts
          </p>
        </div>

        <select
          aria-label="Select property"
          value={prop._id}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setShowPwd(false);
          }}
          className="w-full md:w-auto min-h-[44px] px-3.5 rounded-xl border border-[#DEE5E1] bg-white text-sm font-medium text-[#06281F] focus:outline-none focus:border-[#006A62]"
        >
          {properties.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* A) Privacy Info Note */}
      <section className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
        <p className="text-xs text-[#06281F] leading-relaxed">
          Visible only to active residents of <strong>{prop.name}</strong> in My Stay. Automatically
          hidden when a resident checks out. Rotate your Wi-Fi password periodically for security.
        </p>
      </section>

      {/* B) Wi-Fi Network Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Wi-Fi network</h2>
          <button
            type="button"
            onClick={() => {
              setWifiDraft({
                networkName: wifiSsid,
                password: wifiPassword,
                speedMbps: wifiSpeed,
              });
              setWifiSheetOpen(true);
            }}
            aria-label="Edit Wi-Fi network"
            className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        {wifiSsid || wifiPassword ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <Wifi className="w-5 h-5 text-[#006A62] shrink-0" />
              <span className="text-sm font-semibold text-[#06281F] truncate">
                {wifiSsid || 'Network name not set'}
              </span>
              <span className="text-[11px] text-[#52655F] tabular-nums shrink-0">
                {wifiSpeed} Mbps
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pl-7">
              <span
                className={`text-sm text-[#06281F] ${
                  showPwd ? 'font-mono' : 'tracking-widest'
                }`}
              >
                {wifiPassword ? (showPwd ? wifiPassword : '••••••••••') : 'No password set'}
              </span>
              {wifiPassword && (
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'}
                    className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#52655F] hover:bg-[#F8FAF9] cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPwd}
                    aria-label="Copy Wi-Fi password"
                    className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setWifiDraft({ networkName: '', password: '', speedMbps: 100 });
              setWifiSheetOpen(true);
            }}
            className="self-start text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
          >
            + Add Wi-Fi credentials
          </button>
        )}
      </section>

      {/* C) House Rules Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">House rules</h2>
          <button
            type="button"
            onClick={() => {
              setRulesDraft(houseRules.join('\n'));
              setRulesSheetOpen(true);
            }}
            aria-label="Edit house rules"
            className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        {houseRules.length > 0 ? (
          <ol className="flex flex-col gap-2.5 text-sm text-[#06281F]">
            {houseRules.map((rule, idx) => (
              <li key={`${idx}-${rule}`} className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center justify-center shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-[#52655F]">No house rules configured yet.</p>
        )}

        <button
          type="button"
          onClick={() => {
            setRulesDraft(houseRules.join('\n'));
            setRulesSheetOpen(true);
          }}
          className="self-start text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
        >
          + {houseRules.length > 0 ? 'Edit rules' : 'Add rule'}
        </button>
      </section>

      {/* D) Important Timings Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Important timings
          </h2>
          <button
            type="button"
            onClick={() => {
              setTimingsDraft(
                timings.length > 0
                  ? timings.map((t) => ({ label: t.label || '', value: t.value || '' }))
                  : [{ label: 'Breakfast', value: '7:30–9:30 AM' }]
              );
              setTimingsSheetOpen(true);
            }}
            aria-label="Edit important timings"
            className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        {timings.length > 0 ? (
          <div className="flex flex-col gap-2.5 divide-y divide-[#DEE5E1]">
            {timings.map((t, idx) => (
              <div
                key={`${idx}-${t.label}`}
                className="flex items-center justify-between gap-3 pt-2 first:pt-0 text-sm"
              >
                <span className="text-[#52655F]">{t.label}</span>
                <span className="font-medium text-[#06281F] tabular-nums">{t.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F]">
            Share meal times, gate closing hours, or laundry schedules with residents.
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setTimingsDraft(
              timings.length > 0
                ? [...timings.map((t) => ({ label: t.label || '', value: t.value || '' })), { label: '', value: '' }]
                : [{ label: 'Gate closes', value: '11:00 PM' }]
            );
            setTimingsSheetOpen(true);
          }}
          className="self-start text-xs font-medium text-[#006A62] hover:underline cursor-pointer"
        >
          + Add timing
        </button>
      </section>

      {/* E) Emergency Contacts Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            Emergency contacts
          </h2>
          <button
            type="button"
            onClick={() => {
              setContactsDraft(
                contacts.length > 0
                  ? contacts.map((c) => ({
                      label: c.label || '',
                      name: c.name || '',
                      phone: c.phone || '',
                    }))
                  : [{ label: 'Warden', name: '', phone: '' }]
              );
              setContactsSheetOpen(true);
            }}
            aria-label="Edit emergency contacts"
            className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-[#DEE5E1]">
          {contacts.map((c, idx) => (
            <div
              key={`${idx}-${c.label}-${c.phone}`}
              className="py-2.5 first:pt-0 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#06281F]">{c.label}</div>
                <div className="text-xs text-[#52655F] truncate">
                  {[c.name, c.phone].filter(Boolean).join(' · ')}
                </div>
              </div>
              {c.phone && (
                <a
                  href={`tel:${c.phone}`}
                  aria-label={`Call ${c.label}`}
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] shrink-0"
                >
                  <Phone className="w-4 h-4" />
                </a>
              )}
            </div>
          ))}

          {/* Fixed 112 Emergency Row */}
          <div className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#06281F] tabular-nums">112 Emergency</div>
                <div className="text-xs text-[#52655F]">Police &amp; ambulance</div>
              </div>
              <OwnerStatusBadge tone="neutral">Fixed</OwnerStatusBadge>
            </div>
            <a
              href="tel:112"
              aria-label="Call 112 Emergency"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#B42318] hover:bg-[#FCEDEA] shrink-0"
            >
              <Phone className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Edit Wi-Fi Sheet */}
      <OwnerSheet
        open={wifiSheetOpen}
        onClose={() => setWifiSheetOpen(false)}
        title="Edit Wi-Fi network"
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate({
              id: prop._id,
              payload: {
                wifiDetails: {
                  networkName: wifiDraft.networkName.trim(),
                  password: wifiDraft.password,
                  speedMbps: Number(wifiDraft.speedMbps) || 100,
                },
              },
            });
          }}
          className="flex flex-col gap-3.5 text-xs"
        >
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Network name (SSID)</span>
            <input
              required
              value={wifiDraft.networkName}
              onChange={(e) => setWifiDraft({ ...wifiDraft, networkName: e.target.value })}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Password</span>
            <input
              required
              value={wifiDraft.password}
              onChange={(e) => setWifiDraft({ ...wifiDraft, password: e.target.value })}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm font-mono focus:outline-none focus:border-[#006A62]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-[#06281F]">Speed (Mbps)</span>
            <input
              type="number"
              min={1}
              value={wifiDraft.speedMbps}
              onChange={(e) => setWifiDraft({ ...wifiDraft, speedMbps: e.target.value })}
              className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
            />
          </label>
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {saveMut.isPending ? 'Saving...' : 'Save'}
          </button>
        </form>
      </OwnerSheet>

      {/* Edit House Rules Sheet */}
      <OwnerSheet
        open={rulesSheetOpen}
        onClose={() => setRulesSheetOpen(false)}
        title="Edit house rules"
        subtitle="One rule per line"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate({
              id: prop._id,
              payload: {
                houseRules: rulesDraft
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              },
            });
          }}
          className="flex flex-col gap-3.5 text-xs"
        >
          <textarea
            rows={6}
            value={rulesDraft}
            onChange={(e) => setRulesDraft(e.target.value)}
            placeholder="Quiet hours 10:30 PM – 6:00 AM"
            className="w-full p-3 rounded-xl border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
          />
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {saveMut.isPending ? 'Saving...' : 'Save rules'}
          </button>
        </form>
      </OwnerSheet>

      {/* Edit Important Timings Sheet */}
      <OwnerSheet
        open={timingsSheetOpen}
        onClose={() => setTimingsSheetOpen(false)}
        title="Important timings"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = timingsDraft.filter((t) => t.label.trim() && t.value.trim());
            saveMut.mutate({ id: prop._id, payload: { importantTimings: cleaned } });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          {timingsDraft.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                placeholder="Label (e.g. Breakfast)"
                value={row.label}
                onChange={(e) => {
                  const next = [...timingsDraft];
                  next[idx] = { ...next[idx], label: e.target.value };
                  setTimingsDraft(next);
                }}
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] focus:outline-none focus:border-[#006A62]"
              />
              <input
                placeholder="7:30–9:30 AM"
                value={row.value}
                onChange={(e) => {
                  const next = [...timingsDraft];
                  next[idx] = { ...next[idx], value: e.target.value };
                  setTimingsDraft(next);
                }}
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] focus:outline-none focus:border-[#006A62]"
              />
              <button
                type="button"
                onClick={() => setTimingsDraft(timingsDraft.filter((_, i) => i !== idx))}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#52655F] hover:text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setTimingsDraft([...timingsDraft, { label: '', value: '' }])}
            className="self-start text-xs font-medium text-[#006A62] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add row
          </button>
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {saveMut.isPending ? 'Saving...' : 'Save timings'}
          </button>
        </form>
      </OwnerSheet>

      {/* Edit Emergency Contacts Sheet */}
      <OwnerSheet
        open={contactsSheetOpen}
        onClose={() => setContactsSheetOpen(false)}
        title="Emergency contacts"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = contactsDraft.filter((c) => c.label.trim() && c.phone.trim());
            saveMut.mutate({ id: prop._id, payload: { emergencyContacts: cleaned } });
          }}
          className="flex flex-col gap-3 text-xs"
        >
          {contactsDraft.map((row, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] space-y-2">
              <div className="flex items-center gap-2">
                <input
                  placeholder="Role (e.g. Warden)"
                  value={row.label}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setContactsDraft(next);
                  }}
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] bg-white focus:outline-none focus:border-[#006A62]"
                />
                <button
                  type="button"
                  onClick={() => setContactsDraft(contactsDraft.filter((_, i) => i !== idx))}
                  className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#52655F] hover:text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Name"
                  value={row.name}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setContactsDraft(next);
                  }}
                  className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] bg-white focus:outline-none focus:border-[#006A62]"
                />
                <input
                  placeholder="Phone"
                  value={row.phone}
                  onChange={(e) => {
                    const next = [...contactsDraft];
                    next[idx] = { ...next[idx], phone: e.target.value };
                    setContactsDraft(next);
                  }}
                  className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] bg-white tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setContactsDraft([...contactsDraft, { label: '', name: '', phone: '' }])}
            className="self-start text-xs font-medium text-[#006A62] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add contact
          </button>
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {saveMut.isPending ? 'Saving...' : 'Save contacts'}
          </button>
        </form>
      </OwnerSheet>
    </div>
  );
}

export function OwnerCommunityPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId } = useAuthStore();
  const q = useQuery({
    queryKey: ['owner', 'community', activeOrganizationId],
    queryFn: ownerService.getCommunityOverview,
    enabled: Boolean(activeOrganizationId),
  });

  const [tab, setTab] = useState('channel');
  const [propertyId, setPropertyId] = useState('');
  const [text, setText] = useState('');
  const [disableTarget, setDisableTarget] = useState(null);
  const [modTarget, setModTarget] = useState(null);
  const [modReason, setModReason] = useState('');
  const [overflowId, setOverflowId] = useState(null);

  const postMut = useMutation({
    mutationFn: ownerService.postCommunityAnnouncement,
    onSuccess: () => {
      toast.success('Post published to hostel channel!');
      setText('');
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const pinMut = useMutation({
    mutationFn: ({ messageId, isPinned }) =>
      ownerService.togglePinCommunityMessage(messageId, isPinned),
    onSuccess: (res) => {
      toast.success(res?.message?.isPinned ? 'Post pinned' : 'Post unpinned');
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMut = useMutation({
    mutationFn: (messageId) => ownerService.removeCommunityMessage(messageId),
    onSuccess: () => {
      toast.success('Post removed from channel');
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, enabled }) =>
      ownerService.updatePropertyServices(id, { communityEnabled: enabled }),
    onSuccess: () => {
      toast.success('Community chat setting updated');
      setDisableTarget(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const modMut = useMutation({
    mutationFn: ({ reportId, action, reason }) =>
      ownerService.decideCommunityReport(reportId, { action, reason }),
    onSuccess: () => {
      toast.success('Moderation action recorded');
      setModTarget(null);
      setModReason('');
      setOverflowId(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'community'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={3} />;
  const { properties = [], reports = [], channelPosts = [] } = q.data || {};
  const openReports = reports.filter((r) => r.status === 'OPEN');
  const activePropertyId = propertyId || properties[0]?._id || '';
  const visibleChannelPosts = channelPosts.filter(
    (p) => !activePropertyId || String(p.propertyId) === String(activePropertyId)
  );

  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">
          Community channel
        </h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Post updates to residents, pin important messages, remove unsafe posts, and review reports
        </p>
      </div>

      {/* A) Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Community channel sections"
        className="bg-white rounded-xl border border-[#DEE5E1] p-1 grid grid-cols-3 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'channel'}
          onClick={() => setTab('channel')}
          className={`min-h-[44px] rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
            tab === 'channel' ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
          }`}
        >
          Channel ({visibleChannelPosts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'reports'}
          onClick={() => setTab('reports')}
          className={`min-h-[44px] rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
            tab === 'reports' ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
          }`}
        >
          Reports ({openReports.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'properties'}
          onClick={() => setTab('properties')}
          className={`min-h-[44px] rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
            tab === 'properties' ? 'bg-[#006A62] text-white' : 'text-[#06281F] hover:bg-[#F8FAF9]'
          }`}
        >
          Properties ({properties.length})
        </button>
      </div>

      {/* A2) Hostel Channel Composer & Live Feed */}
      {tab === 'channel' && (
        <section className="flex flex-col gap-4">
          {properties.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postMut.mutate({ propertyId: activePropertyId, text });
              }}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-base font-semibold text-[#06281F]">
                  Post to hostel channel
                </h2>
                <select
                  aria-label="Select hostel"
                  value={activePropertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="min-h-[38px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-xs font-medium focus:outline-none focus:border-[#006A62]"
                >
                  {properties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={3}
                maxLength={2000}
                placeholder="Share a live update, reminder, or poll with current residents..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
              />
              <button
                type="submit"
                disabled={postMut.isPending || !text.trim()}
                className="self-start min-h-[42px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {postMut.isPending ? 'Posting...' : 'Post to hostel channel'}
              </button>
            </form>
          )}

          {visibleChannelPosts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center text-xs text-[#52655F]">
              No posts in this hostel channel yet. Write the first update above!
            </div>
          ) : (
            <div className="space-y-3">
              {visibleChannelPosts.map((post) => {
                const isOwnerPost = post.authorRole === 'OWNER' || post.authorRole === 'STAFF';
                return (
                  <article
                    key={post._id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      post.isPinned
                        ? 'bg-[#F3FFF9] border-[#008B80]/40'
                        : 'bg-white border-[#DEE5E1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="font-semibold text-xs text-[#06281F]">
                          {post.sender?.fullName || (isOwnerPost ? 'Owner' : 'Resident')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            isOwnerPost
                              ? 'bg-[#06281F] text-[#02D8B4]'
                              : 'bg-[#E6F7F2] text-[#006A62]'
                          }`}
                        >
                          {isOwnerPost ? 'Owner' : 'Resident'}
                        </span>
                        {post.isPinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF4DB] text-[#79510E] text-[10px] font-semibold">
                            <Pin className="w-3 h-3" /> Pinned
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#52655F] shrink-0">
                        {formatDateIN(post.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-[#06281F] whitespace-pre-line break-words">
                      {post.body}
                    </p>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#DEE5E1]">
                      <button
                        type="button"
                        disabled={pinMut.isPending}
                        onClick={() =>
                          pinMut.mutate({ messageId: post._id, isPinned: !post.isPinned })
                        }
                        className="min-h-[34px] px-3 rounded-lg bg-[#E6F7F2] text-[#006A62] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Pin className="w-3 h-3" />
                        {post.isPinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        disabled={removeMut.isPending}
                        onClick={() => removeMut.mutate(post._id)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#FCEDEA] text-[#B42318] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* B) Reports Panel */}
      {tab === 'reports' && (
        <section className="flex flex-col gap-4">
          {reports.length > 0 ? (
            reports.map((r) => {
              const isOpen = r.status === 'OPEN';
              return (
                <article
                  key={r._id}
                  className={`bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 relative ${
                    isOpen ? 'border-l-4 border-l-[#B42318]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-semibold ${isOpen ? 'text-[#B42318]' : 'text-[#06281F]'}`}>
                      {r.reason}
                    </span>
                    <OwnerStatusBadge tone={isOpen ? 'error' : 'neutral'}>
                      {isOpen ? 'Open' : r.status.replace('_', ' ')}
                    </OwnerStatusBadge>
                  </div>

                  <p className="text-xs text-[#52655F] tabular-nums">
                    {r.propertyName} · {formatDateIN(r.createdAt)} · reported by{' '}
                    {r.reportedByName || 'Resident'}
                  </p>

                  {r.messageBody && (
                    <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-[#06281F]">
                          {r.reportedUserName || 'Member'}
                        </span>
                        <span className="text-[#52655F]">
                          {r.isHiddenByModeration ? 'Hidden' : 'Reported copy'}
                        </span>
                      </div>
                      <p className="text-sm text-[#06281F]">&ldquo;{r.messageBody}&rdquo;</p>
                    </div>
                  )}

                  {isOpen ? (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={modMut.isPending}
                        onClick={() =>
                          modMut.mutate({ reportId: r._id, action: 'remove_message' })
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        Remove message
                      </button>
                      <button
                        type="button"
                        disabled={modMut.isPending}
                        onClick={() => modMut.mutate({ reportId: r._id, action: 'warn' })}
                        className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-medium hover:bg-[#F8FAF9] cursor-pointer disabled:opacity-60"
                      >
                        Warn member
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModTarget({ report: r, action: 'mute_7d' });
                          setModReason('Repeated spam / promotional messages');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-medium hover:bg-[#F8FAF9] cursor-pointer"
                      >
                        Mute 7 days
                      </button>
                      <button
                        type="button"
                        disabled={modMut.isPending}
                        onClick={() => modMut.mutate({ reportId: r._id, action: 'dismiss' })}
                        className="min-h-[44px] px-3 rounded-xl text-[#52655F] text-xs font-medium hover:bg-[#F8FAF9] cursor-pointer disabled:opacity-60"
                      >
                        Dismiss
                      </button>

                      <div className="relative ml-auto">
                        <button
                          type="button"
                          onClick={() => setOverflowId(overflowId === r._id ? null : r._id)}
                          aria-label="More moderation actions"
                          className="w-11 h-11 rounded-xl border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center hover:bg-[#F8FAF9] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {overflowId === r._id && (
                          <div className="absolute right-0 bottom-12 z-20 w-52 bg-white rounded-xl border border-[#DEE5E1] p-1">
                            <button
                              type="button"
                              onClick={() => {
                                setOverflowId(null);
                                setModTarget({ report: r, action: 'remove_member' });
                                setModReason('');
                              }}
                              className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
                            >
                              Remove from community
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    r.actionNotes && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#52655F]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Action: {r.actionNotes}</span>
                      </div>
                    )
                  )}
                </article>
              );
            })
          ) : (
            <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2.5">
              <span className="w-12 h-12 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </span>
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No reports — your community is calm
              </p>
              <p className="text-xs text-[#52655F] max-w-sm">
                Reported messages from active properties will appear here for review.
              </p>
            </div>
          )}
        </section>
      )}

      {/* C) Properties Panel */}
      {tab === 'properties' && (
        <section className="flex flex-col gap-4">
          <div className="bg-white rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
            {properties.map((p) => (
              <div
                key={p._id}
                className="min-h-[72px] px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                      {p.name}
                    </h2>
                    {p.communityEnabled && <OwnerStatusBadge tone="mint">On</OwnerStatusBadge>}
                  </div>
                  <p className="text-xs text-[#52655F] tabular-nums mt-0.5">
                    {p.activeMembersCount ?? 0} active residents · {p.openReportsCount ?? 0} open
                    report{(p.openReportsCount ?? 0) === 1 ? '' : 's'}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(p.communityEnabled)}
                  aria-label={`Toggle community chat for ${p.name}`}
                  onClick={() => {
                    if (p.communityEnabled) setDisableTarget(p);
                    else toggleMut.mutate({ id: p._id, enabled: true });
                  }}
                  className={`w-12 h-7 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors cursor-pointer ${
                    p.communityEnabled ? 'bg-[#006A62] justify-end' : 'bg-[#DEE5E1] justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-white" />
                </button>
              </div>
            ))}
          </div>

          {properties.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                postMut.mutate({ propertyId: propertyId || properties[0]?._id, text });
              }}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3 text-xs"
            >
              <h2 className="font-heading text-base font-semibold text-[#06281F]">
                Post host update
              </h2>
              <select
                value={propertyId || properties[0]?._id || ''}
                onChange={(e) => setPropertyId(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-sm font-medium focus:outline-none focus:border-[#006A62]"
              >
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <textarea
                required
                rows={2}
                placeholder="Write a message to active residents..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
              />
              <button
                type="submit"
                disabled={postMut.isPending}
                className="self-start min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {postMut.isPending ? 'Sending...' : 'Send message'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* D) Soft Mint Privacy & Announcements Info Card */}
      <aside className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
        <p className="text-xs text-[#06281F] leading-relaxed">
          Residents join voluntarily. You can see reported messages only — not private chats. For
          notices to all residents, use{' '}
          <Link to="/owner/announcements" className="font-semibold text-[#006A62] hover:underline">
            Announcements →
          </Link>
        </p>
      </aside>

      {/* Disable Community Dialog */}
      <OwnerConfirmDialog
        open={Boolean(disableTarget)}
        onClose={() => setDisableTarget(null)}
        title={`Turn off community chat for ${disableTarget?.name || 'property'}?`}
        message="Members can no longer send messages; history is kept for 30 days."
        confirmLabel="Turn off"
        destructive
        loading={toggleMut.isPending}
        onConfirm={() => {
          if (disableTarget) {
            toggleMut.mutate({ id: disableTarget._id, enabled: false });
          }
        }}
      />

      {/* Moderation Reason Sheet */}
      <OwnerSheet
        open={Boolean(modTarget)}
        onClose={() => setModTarget(null)}
        title={
          modTarget?.action === 'remove_member'
            ? `Remove ${modTarget.report?.reportedUserName || 'member'} from community?`
            : `Mute ${modTarget?.report?.reportedUserName || 'member'} for 7 days?`
        }
        subtitle="This moderation action is audited and visible to Hostelzzz trust & safety."
        maxWidth="max-w-sm"
      >
        {modTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              modMut.mutate({
                reportId: modTarget.report._id,
                action: modTarget.action,
                reason: modReason,
              });
            }}
            className="flex flex-col gap-3.5 text-xs"
          >
            <label className="flex flex-col gap-1">
              <span className="font-medium text-[#06281F]">Reason (required)</span>
              <input
                required
                value={modReason}
                onChange={(e) => setModReason(e.target.value)}
                placeholder="Explain the moderation decision"
                className="w-full h-12 rounded-xl border border-[#DEE5E1] px-3.5 text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setModTarget(null)}
                className="min-h-[46px] rounded-xl border border-[#DEE5E1] text-[#06281F] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={modMut.isPending}
                className={`min-h-[46px] rounded-xl text-white text-sm font-medium cursor-pointer disabled:opacity-60 ${
                  modTarget.action === 'remove_member' ? 'bg-[#B42318]' : 'bg-[#006A62]'
                }`}
              >
                Confirm action
              </button>
            </div>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}

export function OwnerVacancyPage() {
  const { activeOrganizationId } = useAuthStore();
  const [sortBy, setSortBy] = useState('vacant');
  const [showInfo, setShowInfo] = useState(false);

  const q = useQuery({
    queryKey: ['owner', 'vacancy', activeOrganizationId],
    queryFn: ownerService.getVacancyOverview,
    enabled: Boolean(activeOrganizationId),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const {
    propertyStats = [],
    excludedProperties = [],
    totalRentableVacant = 0,
    totalPotentialMonthlyPaise = 0,
    blockedExcludedCount = 0,
    liveCount,
  } = q.data || {};

  const sortedStats = [...propertyStats].sort((a, b) => {
    if (sortBy === 'occupancy') return (a.occupancyPercent || 0) - (b.occupancyPercent || 0);
    if (sortBy === 'rent') return (b.potentialMonthlyPaise || 0) - (a.potentialMonthlyPaise || 0);
    return (b.vacantCount || 0) - (a.vacantCount || 0);
  });

  const monthLabel = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const handleShare = async (ps) => {
    if (!ps.slug) return;
    const url = `${window.location.origin}/properties/${ps.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Listing link copied to clipboard');
    } catch {
      toast.info(url);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Vacant beds</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Recover unbilled revenue across rentable vacant beds
        </p>
      </div>

      {/* A) Dark Forest Elevated Summary Card */}
      <section className="bg-[#153D32] rounded-2xl border border-[#31574B] p-5 flex flex-col gap-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#06281F] text-[#02D8B4]">
            Estimate
          </span>
          <span className="text-xs text-[#ABCEC0] tabular-nums">{monthLabel}</span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-heading text-3xl font-semibold text-white tabular-nums">
              {formatINR(totalPotentialMonthlyPaise)}
            </span>
            <span className="text-sm text-[#ABCEC0]">/month unbilled</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#ABCEC0] tabular-nums">
              {totalRentableVacant} vacant bed{totalRentableVacant === 1 ? '' : 's'} across{' '}
              {typeof liveCount === 'number' && liveCount > 0 ? liveCount : propertyStats.length}{' '}
              propert{(typeof liveCount === 'number' && liveCount > 0 ? liveCount : propertyStats.length) === 1 ? 'y' : 'ies'}
            </span>
            <button
              type="button"
              onClick={() => setShowInfo((v) => !v)}
              aria-label="How estimate is calculated"
              className="text-[#ABCEC0] hover:text-white cursor-pointer"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
          {showInfo && (
            <p className="text-xs text-[#ABCEC0] bg-[#06281F] rounded-xl px-3 py-2 mt-1 border border-[#31574B]">
              Calculated at configured bed rent. Excludes blocked/maintenance beds and unverified
              properties not yet live.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#06281F] rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-[#ABCEC0]">Rentable vacant beds</span>
            <span className="font-heading text-lg font-semibold text-white tabular-nums">
              {totalRentableVacant}
            </span>
          </div>
          <div className="bg-[#06281F] rounded-xl p-3 flex flex-col gap-0.5">
            <span className="text-[11px] text-[#ABCEC0]">Blocked / maint. excluded</span>
            <span className="font-heading text-lg font-semibold text-white tabular-nums">
              {blockedExcludedCount}
            </span>
          </div>
        </div>

        <Link
          to="/owner/offers"
          className="w-full min-h-[48px] px-4 rounded-xl bg-white text-[#06281F] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E6F7F2] transition-colors"
        >
          <BadgePercent className="w-5 h-5" />
          Create offer for vacant beds
        </Link>
      </section>

      {/* B) Sort Control */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#52655F] tabular-nums">
          {sortedStats.length} propert{sortedStats.length === 1 ? 'y' : 'ies'}
        </span>
        <select
          aria-label="Sort vacant properties"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="min-h-[40px] rounded-xl border border-[#DEE5E1] bg-white px-3 text-xs font-medium text-[#06281F] focus:outline-none focus:border-[#006A62]"
        >
          <option value="vacant">Sort by: Most vacant</option>
          <option value="occupancy">Sort by: Lowest occupancy</option>
          <option value="rent">Sort by: Highest rent at stake</option>
        </select>
      </div>

      {/* C) Property Vacancy Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sortedStats.map((ps) => {
          const pBeds = Array.isArray(ps.vacantBeds) ? ps.vacantBeds : [];
          const shownBeds = pBeds.slice(0, 4);
          const extraBeds = Math.max(0, pBeds.length - shownBeds.length);

          return (
            <article
              key={ps._id}
              className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                    {ps.name}
                  </h2>
                  <span className="text-xs text-[#52655F]">
                    {[ps.locality, ps.city].filter(Boolean).join(', ')}
                  </span>
                </div>
                <span className="text-xs font-medium text-[#06281F] tabular-nums shrink-0 text-right">
                  {formatINR(ps.potentialMonthlyPaise)}/mo at stake
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="w-full h-2 rounded-full bg-[#E6F7F2] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#008B80]"
                    style={{ width: `${ps.occupancyPercent ?? 0}%` }}
                  />
                </div>
                <span className="text-xs text-[#52655F] tabular-nums">
                  {ps.occupancyPercent ?? 0}% occupied · {ps.vacantCount ?? 0} of{' '}
                  {ps.totalBeds ?? 0} beds vacant
                </span>
                <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-[#52655F] tabular-nums">
                  <span>{ps.bedCounts?.occupied ?? ps.occupiedCount ?? 0} occ</span>
                  <span>{ps.bedCounts?.booked ?? ps.bookedCount ?? 0} booked</span>
                  <span>{ps.bedCounts?.onHold ?? ps.onHoldCount ?? 0} on hold</span>
                  <span>{ps.bedCounts?.vacant ?? ps.vacantCount ?? 0} vacant</span>
                  <span>{ps.bedCounts?.blocked ?? ps.blockedCount ?? 0} blocked</span>
                </div>
              </div>

              {ps.occupancyPercent < 40 && ps.vacantCount > 0 && (
                <p className="text-xs text-[#79510E] bg-[#FFF4DB] rounded-xl px-3 py-2">
                  Low occupancy — consider refreshing photos or running a first-month move-in offer.
                </p>
              )}

              {shownBeds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {shownBeds.map((b) => (
                    <Link
                      key={b._id}
                      to={`/owner/residents?action=walk-in&propertyId=${ps._id}&bedId=${b._id}`}
                      className="min-h-[32px] px-3 rounded-full bg-[#E6F7F2] border border-dashed border-[#008B80] text-[#06281F] text-[11px] font-medium inline-flex items-center tabular-nums hover:bg-[#D2E7DF]"
                    >
                      {b.bedNumber} · {formatINR(b.monthlyRentPaise)}
                    </Link>
                  ))}
                  {extraBeds > 0 && (
                    <Link
                      to={`/owner/inventory?propertyId=${ps._id}`}
                      className="min-h-[32px] px-3 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] text-[11px] font-medium inline-flex items-center tabular-nums"
                    >
                      +{extraBeds} more
                    </Link>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                <Link
                  to="/owner/offers"
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center"
                >
                  Create offer
                </Link>
                {ps.slug ? (
                  <button
                    type="button"
                    onClick={() => handleShare(ps)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] text-xs font-medium inline-flex items-center justify-center hover:bg-[#F8FAF9] cursor-pointer"
                  >
                    Share listing
                  </button>
                ) : (
                  <Link
                    to={`/owner/inventory?propertyId=${ps._id}`}
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] text-xs font-medium inline-flex items-center justify-center hover:bg-[#F8FAF9]"
                  >
                    View beds
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* D) Footnote Card for Unverified / Draft properties */}
      {excludedProperties.length > 0 && (
        <aside className="bg-[#F8FAF9] rounded-2xl border border-[#DEE5E1] p-4 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#52655F] shrink-0 mt-0.5" />
          <p className="text-xs text-[#52655F]">
            Not yet live on marketplace:{' '}
            {excludedProperties.map((p) => p.name).join(', ')}. Complete verification to list
            vacant beds publicly.
          </p>
        </aside>
      )}
    </div>
  );
}

function formatDateInput(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftPeriodDate(date, period, dir) {
  const next = new Date(date.getTime());
  if (period === 'DAILY') next.setDate(next.getDate() + dir);
  else if (period === 'WEEKLY') next.setDate(next.getDate() + dir * 7);
  else if (period === 'YEARLY') next.setFullYear(next.getFullYear() + dir);
  else next.setMonth(next.getMonth() + dir);
  return next;
}

function fallbackPeriodLabel(date, period) {
  if (period === 'DAILY') {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (period === 'YEARLY') return String(date.getFullYear());
  if (period === 'WEEKLY') {
    const start = new Date(date);
    start.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return `${start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  }
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function OwnerFinanceDashboardPage() {
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [period, setPeriod] = useState('MONTHLY');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [exportSheetOpen, setExportSheetOpen] = useState(false);

  const dateStr = formatDateInput(cursorDate);
  const monthStr = dateStr.slice(0, 7);

  const q = useQuery({
    queryKey: ['owner', 'finance', activeOrganizationId, activePropertyId, period, dateStr],
    queryFn: () => ownerService.getFinanceOverview({ period, date: dateStr, month: monthStr }),
    enabled: Boolean(activeOrganizationId),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const {
    range = {},
    summary = {},
    expenseBreakdown: rawBreakdown = null,
    propertyBreakdown = [],
  } = q.data || {};

  const billedPaise = summary.rentBilledPaise || 0;
  const collectedPaise = summary.rentCollectedPaise || 0;
  const collectionPct =
    typeof summary.collectionPercent === 'number'
      ? summary.collectionPercent
      : billedPaise > 0
        ? Math.min(100, Math.round((collectedPaise / billedPaise) * 100))
        : 0;
  const netPaise = summary.netOperatingSurplusPaise || 0;
  const isDeficit = netPaise < 0;
  const totalExpensesPaise = summary.operatingExpensesPaise || 0;

  const expenseBreakdown = Array.isArray(rawBreakdown)
    ? rawBreakdown
    : [
        {
          category: 'Staff Salaries',
          label: 'Staff salaries',
          amountPaise: summary.salaryExpenditurePaise || 0,
        },
        {
          category: 'Food',
          label: 'Food & groceries',
          amountPaise: summary.foodExpenditurePaise || 0,
        },
        {
          category: 'Other',
          label: 'Utilities & other',
          amountPaise: Math.max(
            0,
            totalExpensesPaise -
              (summary.salaryExpenditurePaise || 0) -
              (summary.foodExpenditurePaise || 0)
          ),
        },
      ]
        .filter((item) => item.amountPaise > 0)
        .map((item) => ({
          ...item,
          percent: totalExpensesPaise > 0 ? Math.round((item.amountPaise / totalExpensesPaise) * 100) : 0,
        }));

  const periodLabel = range.label || fallbackPeriodLabel(cursorDate, period);
  const periodOptions = [
    { key: 'DAILY', label: 'Day' },
    { key: 'WEEKLY', label: 'Week' },
    { key: 'MONTHLY', label: 'Month' },
    { key: 'YEARLY', label: 'Year' },
  ];

  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Finance</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Rent collected, expenses, refundable deposits &amp; property-wise net surplus
        </p>
      </div>

      {/* A) Period Controls */}
      <section aria-label="Period controls" className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div
          role="tablist"
          aria-label="Period granularity"
          className="grid grid-cols-4 gap-1 bg-white border border-[#DEE5E1] rounded-xl p-1 min-h-[44px]"
        >
          {periodOptions.map((opt) => {
            const active = period === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(opt.key)}
                className={`rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#06281F] text-white'
                    : 'text-[#52655F] hover:text-[#06281F] hover:bg-[#F8FAF9]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between bg-white border border-[#DEE5E1] rounded-xl px-1.5 min-h-[44px]">
          <button
            type="button"
            aria-label="Previous period"
            onClick={() => setCursorDate((d) => shiftPeriodDate(d, period, -1))}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#06281F] hover:bg-[#F8FAF9] cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-medium text-[#06281F] tabular-nums">{periodLabel}</span>
          <button
            type="button"
            aria-label="Next period"
            onClick={() => setCursorDate((d) => shiftPeriodDate(d, period, 1))}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#06281F] hover:bg-[#F8FAF9] cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* B) Collection Hero Card */}
      <section
        aria-label="Rent collection summary"
        className="bg-white rounded-2xl border border-[#DEE5E1] p-5 flex flex-col gap-3"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-[#52655F]">Rent collected</span>
          <span className="text-xs font-semibold text-[#006A62] tabular-nums">{collectionPct}%</span>
        </div>

        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="font-heading text-3xl font-semibold text-[#06281F] tabular-nums">
            {formatINR(collectedPaise)}
          </span>
          <span className="text-sm text-[#52655F] tabular-nums">
            of {formatINR(billedPaise)} billed
          </span>
        </div>

        <div
          className="w-full h-2 rounded-full bg-[#E6F7F2] overflow-hidden"
          role="progressbar"
          aria-valuenow={collectionPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#008B80] rounded-full transition-all"
            style={{ width: `${collectionPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#DEE5E1]">
          <span className="text-xs font-medium text-[#B42318] tabular-nums">
            Outstanding {formatINR(summary.outstandingRentPaise || 0)}
            {typeof summary.outstandingResidentsCount === 'number'
              ? ` · ${summary.outstandingResidentsCount} resident${summary.outstandingResidentsCount === 1 ? '' : 's'}`
              : ''}
          </span>
          <Link
            to="/owner/rent"
            className="text-xs font-semibold text-[#B42318] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            View dues →
          </Link>
        </div>
      </section>

      {/* C) 2×2 KPI Grid */}
      <section aria-label="Financial KPIs" className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-2">
          <span className="text-xs text-[#52655F]">Expenses</span>
          <span className="font-heading text-xl font-semibold text-[#06281F] tabular-nums">
            {formatINR(totalExpensesPaise)}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-[#52655F]">Net</span>
            <OwnerStatusBadge tone={isDeficit ? 'error' : 'mint'}>
              {isDeficit ? 'Deficit' : 'Surplus'}
            </OwnerStatusBadge>
          </div>
          <span
            className={`font-heading text-xl font-semibold tabular-nums ${
              isDeficit ? 'text-[#B42318]' : 'text-[#006A62]'
            }`}
          >
            {isDeficit ? `−${formatINR(Math.abs(netPaise))}` : formatINR(netPaise)}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-[#52655F]">Deposits held</span>
          <span className="font-heading text-xl font-semibold text-[#06281F] tabular-nums">
            {formatINR(summary.depositsHeldPaise || 0)}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#52655F]">
            <Info className="w-3.5 h-3.5 shrink-0 text-[#008B80]" />
            <span>Refundable — not income</span>
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-[#52655F]">Occupancy</span>
          <span className="font-heading text-xl font-semibold text-[#06281F] tabular-nums">
            {summary.bedCounts?.occupied ?? summary.occupiedBeds ?? 0}/
            {summary.bedCounts?.total ?? summary.totalBeds ?? 0} beds
          </span>
          <span className="text-[11px] text-[#52655F] tabular-nums">
            {summary.occupancyPercent ?? 0}% occ · {summary.bedCounts?.booked ?? 0} booked ·{' '}
            {summary.bedCounts?.onHold ?? 0} hold · {summary.bedCounts?.blocked ?? 0} blocked
          </span>
        </div>
      </section>

      {/* C2) Separate Advance vs Deposit vs Rent note */}
      <section
        aria-label="Booking advance and deposit breakdown"
        className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-semibold text-[#06281F]">
            Advance &amp; deposit ledger (separate from rent)
          </h2>
          <span className="text-[11px] text-[#52655F]">
            Records entered by owner · Hostelzzz does not collect this money.
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[#52655F]">Booking advances</div>
              <div className="font-heading text-base font-semibold text-[#06281F] tabular-nums mt-0.5">
                {formatINR(summary.moneyBreakdown?.advance?.receivedPaise ?? summary.advanceCollectedPaise ?? 0)} received
              </div>
            </div>
            <span className="text-[11px] text-[#79510E] tabular-nums">
              {formatINR(summary.moneyBreakdown?.advance?.pendingPaise ?? 0)} pending
            </span>
          </div>
          <div className="rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[#52655F]">Security deposits</div>
              <div className="font-heading text-base font-semibold text-[#06281F] tabular-nums mt-0.5">
                {formatINR(summary.moneyBreakdown?.deposit?.receivedPaise ?? summary.depositCollectedPaise ?? 0)} received
              </div>
            </div>
            <span className="text-[11px] text-[#79510E] tabular-nums">
              {formatINR(summary.moneyBreakdown?.deposit?.pendingPaise ?? 0)} pending
            </span>
          </div>
        </div>
      </section>

      {/* D) Expense Breakdown Card */}
      <section
        aria-label="Expense breakdown"
        className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">Expense breakdown</h2>
          <Link
            to="/owner/expenses?action=add"
            className="text-xs font-semibold text-[#006A62] hover:underline shrink-0"
          >
            + Record expense
          </Link>
        </div>

        {expenseBreakdown.length > 0 ? (
          <div className="flex flex-col gap-3">
            {expenseBreakdown.map((item) => (
              <div key={item.category} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#06281F]">{item.label}</span>
                  <span className="font-medium text-[#06281F] tabular-nums">
                    {formatINR(item.amountPaise)} · {item.percent}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E6F7F2] overflow-hidden">
                  <div
                    className="h-full bg-[#008B80] rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#52655F] py-2">
            No expenses recorded for {periodLabel}. Use <strong className="text-[#06281F]">+ Record expense</strong> to track spend.
          </p>
        )}
      </section>

      {/* E) By Property Section */}
      <section aria-label="Performance by property" className="flex flex-col gap-3">
        <h2 className="font-heading text-base font-semibold text-[#06281F]">By property</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {propertyBreakdown.map((pb) => {
            const notLive = pb.isLive === false;
            const pbNet = pb.surplusPaise || 0;
            return (
              <article
                key={pb._id}
                className="bg-white rounded-2xl border border-[#DEE5E1] p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                    {pb.name}
                  </h3>
                  {notLive ? (
                    <OwnerStatusBadge tone="warning">Not live yet</OwnerStatusBadge>
                  ) : (
                    <span className="text-xs text-[#52655F] tabular-nums shrink-0">
                      {typeof pb.totalBeds === 'number'
                        ? `${pb.occupiedBeds ?? 0}/${pb.totalBeds} beds`
                        : pb.city}
                    </span>
                  )}
                </div>

                {!notLive && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DEE5E1]">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#52655F]">Collected</span>
                      <span className="text-xs font-semibold text-[#006A62] tabular-nums">
                        {formatINR(pb.collectedPaise || 0)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#52655F]">Expenses</span>
                      <span className="text-xs font-semibold text-[#06281F] tabular-nums">
                        {formatINR(pb.expensesPaise || 0)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-[#52655F]">Net</span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          pbNet < 0 ? 'text-[#B42318]' : 'text-[#06281F]'
                        }`}
                      >
                        {pbNet < 0 ? `−${formatINR(Math.abs(pbNet))}` : formatINR(pbNet)}
                      </span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* F) Primary & Secondary Actions */}
      <section aria-label="Finance actions" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <Link
          to="/owner/rent"
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center transition-colors"
        >
          Record payment
        </Link>
        <button
          type="button"
          onClick={() => setExportSheetOpen(true)}
          className="w-full min-h-[48px] px-4 rounded-xl bg-white border border-[#006A62] text-[#006A62] hover:bg-[#E6F7F2] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          Export report
        </button>
      </section>

      <OwnerSheet
        open={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title={`Export ${periodLabel}`}
        subtitle="Download live collection and expense ledgers"
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              ownerService.downloadExport('rent-collection', 'csv');
              setExportSheetOpen(false);
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Rent collection (.csv)
          </button>
          <button
            type="button"
            onClick={() => {
              ownerService.downloadExport('rent-collection', 'xlsx');
              setExportSheetOpen(false);
            }}
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#006A62] bg-white text-[#006A62] hover:bg-[#E6F7F2] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Rent collection (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => {
              ownerService.downloadExport('expenses', 'xlsx');
              setExportSheetOpen(false);
            }}
            className="w-full min-h-[48px] px-4 rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F8FAF9] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Expenses ledger (.xlsx)
          </button>
        </div>
      </OwnerSheet>
    </div>
  );
}

const PURPOSE_LABELS = {
  RENT_INVOICE: 'Rent payment',
  BOOKING_ADVANCE: 'Booking advance',
  SECURITY_DEPOSIT: 'Security deposit',
  SUBSCRIPTION: 'Subscription',
  COMMISSION: 'Commission',
  OTHER: 'Other',
};

const METHOD_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CARD: 'Card',
  RAZORPAY: 'Razorpay',
  NETBANKING: 'Net banking',
};

export function OwnerPaymentsHistoryPage() {
  const { activeOrganizationId, activePropertyId } = useAuthStore();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [purposeFilter, setPurposeFilter] = useState('ALL');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);

  const q = useQuery({
    queryKey: ['owner', 'rent', activeOrganizationId],
    queryFn: () => ownerService.listRentAndCollections(),
    enabled: Boolean(activeOrganizationId),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;

  const term = search.trim().toLowerCase();
  const payments = (q.data?.payments || []).filter((p) => {
    if (activePropertyId && (p.property?._id || p.property) !== activePropertyId) return false;
    if (methodFilter !== 'ALL' && p.method !== methodFilter) return false;
    if (purposeFilter !== 'ALL' && p.purpose !== purposeFilter) return false;
    if (!term) return true;
    return [
      p.paymentReference,
      p.offlineReference,
      p.razorpayPaymentId,
      p.resident?.fullName,
      p.user?.fullName,
      p.property?.name,
      p.method,
      p.purpose,
    ].some((v) => String(v || '').toLowerCase().includes(term));
  });

  const inPaise = payments
    .filter((p) => p.status !== 'REFUNDED')
    .reduce((s, p) => s + (p.amountPaise || 0), 0);
  const outPaise = payments
    .filter((p) => p.status === 'REFUNDED')
    .reduce((s, p) => s + (p.amountPaise || 0), 0);

  const grouped = [];
  const groupIndex = new Map();
  for (const p of payments) {
    const key = formatDateIN(p.paidAt || p.createdAt);
    if (!groupIndex.has(key)) {
      groupIndex.set(key, grouped.length);
      grouped.push({ dateLabel: key, items: [] });
    }
    grouped[groupIndex.get(key)].items.push(p);
  }

  const hasActiveFilters = methodFilter !== 'ALL' || purposeFilter !== 'ALL';

  const handleShareReceipt = async (p) => {
    const payer = p.resident?.fullName || p.user?.fullName || 'Resident';
    const text = `Hostelzzz Receipt ${p.receiptNumber || p.paymentReference}: ${formatINR(p.amountPaise)} from ${payer} (${METHOD_LABELS[p.method] || p.method}, ${formatDateIN(p.paidAt || p.createdAt)})`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Receipt summary copied to clipboard');
    } catch {
      toast.info(text);
    }
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Payments</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Online Razorpay &amp; offline Cash/UPI receipts across your stays
        </p>
      </div>

      {/* A) Search + Filter Button */}
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0 h-12 bg-white rounded-xl border border-[#DEE5E1] px-3.5 flex items-center gap-2.5 focus-within:border-[#006A62]">
          <Search className="w-4 h-4 text-[#52655F] shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, payment ID or UTR"
            aria-label="Search name, payment ID or UTR"
            className="w-full bg-transparent text-sm text-[#06281F] placeholder:text-[#52655F] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          aria-label="Filter payments"
          className="relative w-12 h-12 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center shrink-0 hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-5 h-5" />
          {hasActiveFilters && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#006A62]" />
          )}
        </button>
      </div>

      {/* B) Summary Row + Export */}
      <section className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h2 className="font-heading text-base font-semibold text-[#06281F] tabular-nums">
            {payments.length} transaction{payments.length === 1 ? '' : 's'}
          </h2>
          <p className="text-xs text-[#52655F] tabular-nums">
            In <span className="font-semibold text-[#006A62]">{formatINR(inPaise)}</span> · Out{' '}
            <span className="font-semibold text-[#06281F]">{formatINR(outPaise)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => ownerService.downloadExport('rent-collection', 'csv')}
          aria-label="Export payments CSV"
          className="w-11 h-11 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] inline-flex items-center justify-center shrink-0 hover:bg-[#E6F7F2] transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
        </button>
      </section>

      {/* C) Date-Grouped Payment Cards */}
      {grouped.length > 0 ? (
        <section aria-label="Payments list" className="flex flex-col gap-4">
          {grouped.map((group) => (
            <div key={group.dateLabel} className="flex flex-col gap-2">
              <h3 className="text-[11px] font-medium text-[#52655F] tabular-nums">
                {group.dateLabel}
              </h3>

              <div className="flex flex-col gap-2.5">
                {group.items.map((p) => {
                  const isRefund = p.status === 'REFUNDED';
                  const payer = p.resident?.fullName || p.user?.fullName || 'Resident';
                  const source = p.recordedBy?.fullName
                    ? `Recorded by ${p.recordedBy.fullName}`
                    : p.channel === 'ONLINE'
                      ? 'Online Razorpay'
                      : 'Offline entry';
                  const timeStr = p.paidAt
                    ? new Date(p.paidAt).toLocaleTimeString('en-IN', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => setSelectedPayment(p)}
                      className="w-full text-left bg-white rounded-2xl border border-[#DEE5E1] p-4 flex items-start gap-3 hover:border-[#006A62] transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                          isRefund
                            ? 'bg-[#FCEDEA] text-[#B42318]'
                            : 'bg-[#E6F7F2] text-[#006A62]'
                        }`}
                      >
                        {isRefund ? (
                          <ArrowUpRight className="w-5 h-5" />
                        ) : (
                          <ArrowDownLeft className="w-5 h-5" />
                        )}
                      </span>

                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-[#06281F] truncate">
                          {payer}
                        </span>
                        <span className="text-xs text-[#52655F] truncate">
                          {PURPOSE_LABELS[p.purpose] || p.purpose} · {p.property?.name || 'Property'}
                        </span>
                        <span className="text-[11px] text-[#52655F] tabular-nums">
                          {METHOD_LABELS[p.method] || p.method} · {source}
                          {timeStr ? ` · ${timeStr}` : ''}
                        </span>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-0.5">
                        <span
                          className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                            isRefund ? 'text-[#B42318]' : 'text-[#006A62]'
                          }`}
                        >
                          {isRefund ? '−' : '+'}
                          {formatINR(p.amountPaise)}
                        </span>
                        <span className="text-[11px] text-[#52655F] tabular-nums whitespace-nowrap">
                          {p.paymentReference || p._id}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 text-center">
          <p className="font-heading text-base font-semibold text-[#06281F]">No payments match</p>
          <p className="text-xs text-[#52655F] mt-1">
            Try clearing your search or adjusting the method and purpose filters.
          </p>
        </div>
      )}

      {/* Filter Sheet */}
      <OwnerSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter payments"
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="flex flex-col gap-2">
            <span className="font-semibold text-[#06281F]">Payment method</span>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'UPI', 'CASH', 'BANK_TRANSFER', 'CARD', 'RAZORPAY'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`min-h-[38px] px-3.5 rounded-full font-medium cursor-pointer transition-colors ${
                    methodFilter === m
                      ? 'bg-[#006A62] text-white'
                      : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                  }`}
                >
                  {m === 'ALL' ? 'All' : METHOD_LABELS[m] || m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-semibold text-[#06281F]">Purpose</span>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'RENT_INVOICE', 'BOOKING_ADVANCE', 'SECURITY_DEPOSIT', 'SUBSCRIPTION'].map(
                (pur) => (
                  <button
                    key={pur}
                    type="button"
                    onClick={() => setPurposeFilter(pur)}
                    className={`min-h-[38px] px-3.5 rounded-full font-medium cursor-pointer transition-colors ${
                      purposeFilter === pur
                        ? 'bg-[#006A62] text-white'
                        : 'bg-white border border-[#DEE5E1] text-[#06281F] hover:bg-[#E6F7F2]'
                    }`}
                  >
                    {pur === 'ALL' ? 'All' : PURPOSE_LABELS[pur] || pur}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setMethodFilter('ALL');
                setPurposeFilter('ALL');
              }}
              className="min-h-[44px] rounded-xl border border-[#DEE5E1] text-[#06281F] font-medium cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              className="min-h-[44px] rounded-xl bg-[#006A62] text-white font-medium cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </OwnerSheet>

      {/* Payment Details Sheet */}
      <OwnerSheet
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title={selectedPayment?.paymentReference || 'Payment details'}
        subtitle={
          selectedPayment
            ? `${selectedPayment.status === 'REFUNDED' ? '−' : '+'}${formatINR(selectedPayment.amountPaise)}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {selectedPayment && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3.5 flex flex-col gap-2">
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Resident</span>
                <span className="font-semibold text-[#06281F]">
                  {selectedPayment.resident?.fullName || selectedPayment.user?.fullName || 'Resident'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Purpose</span>
                <span className="font-semibold text-[#06281F]">
                  {PURPOSE_LABELS[selectedPayment.purpose] || selectedPayment.purpose}
                </span>
              </div>
              {(selectedPayment.rentInvoice?.invoiceNumber ||
                selectedPayment.booking?.bookingNumber) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#52655F]">Invoice / Booking</span>
                  <span className="font-semibold text-[#006A62] tabular-nums">
                    {selectedPayment.rentInvoice?.invoiceNumber ||
                      selectedPayment.booking?.bookingNumber}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Mode &amp; UTR</span>
                <span className="font-semibold text-[#06281F] tabular-nums text-right">
                  {METHOD_LABELS[selectedPayment.method] || selectedPayment.method}
                  {selectedPayment.offlineReference || selectedPayment.razorpayPaymentId
                    ? ` · ${selectedPayment.offlineReference || selectedPayment.razorpayPaymentId}`
                    : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Source</span>
                <span className="font-semibold text-[#06281F]">
                  {selectedPayment.recordedBy?.fullName
                    ? `Recorded by ${selectedPayment.recordedBy.fullName}`
                    : selectedPayment.channel || 'Online'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#52655F]">Timestamp</span>
                <span className="font-semibold text-[#06281F] tabular-nums">
                  {formatDateIN(selectedPayment.paidAt || selectedPayment.createdAt)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {selectedPayment.receiptId ? (
                <button
                  type="button"
                  onClick={() => paymentService.downloadReceiptPdf(selectedPayment.receiptId, `hostelzzz-receipt-${selectedPayment.receiptId}.pdf`)}
                  className="min-h-[46px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download receipt
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => toast.info('PDF receipt is not available for this record.')}
                  className="min-h-[46px] rounded-xl bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  No PDF yet
                </button>
              )}
              <button
                type="button"
                onClick={() => handleShareReceipt(selectedPayment)}
                className="min-h-[46px] rounded-xl border border-[#DEE5E1] bg-white text-[#06281F] hover:bg-[#F8FAF9] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share receipt
              </button>
            </div>
          </div>
        )}
      </OwnerSheet>
    </div>
  );
}

const ROLE_META_ICONS = {
  OWNER: Crown,
  PROPERTY_MANAGER: Building2,
  ACCOUNTANT: Calculator,
  WARDEN: ShieldCheck,
  KITCHEN_STAFF: Utensils,
  HOUSEKEEPING_STAFF: User,
  MAINTENANCE_STAFF: Wrench,
};

const ROLE_PERM_GROUPS = [
  {
    title: 'Stays',
    items: [
      { key: 'bookings', label: 'Booking requests & holds' },
      { key: 'residents', label: 'Residents & stays' },
      { key: 'inventory', label: 'Rooms & beds' },
    ],
  },
  {
    title: 'Money',
    items: [
      { key: 'rent', label: 'Rent & dues' },
      { key: 'expenses', label: 'Expenses' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { key: 'food', label: 'Food menu & RSVP' },
      { key: 'complaints', label: 'Complaints & maintenance' },
      { key: 'announcements', label: 'Announcements' },
    ],
  },
];

function normalizeRolePermLevel(val) {
  if (val === 'manage' || val === 'view' || val === 'none') return val;
  if (val === true) return 'manage';
  return 'none';
}

function emptyPermissionsMap() {
  return {
    bookings: 'view',
    residents: 'view',
    inventory: 'none',
    rent: 'none',
    expenses: 'none',
    food: 'none',
    complaints: 'view',
    announcements: 'none',
  };
}

export function OwnerStaffRolesPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId } = useAuthStore();
  const [roleDraft, setRoleDraft] = useState(null);

  const q = useQuery({
    queryKey: ['owner', 'staff-roles', activeOrganizationId],
    queryFn: ownerService.listStaffRoles,
    enabled: Boolean(activeOrganizationId),
  });

  const saveMut = useMutation({
    mutationFn: ownerService.upsertStaffRole,
    onSuccess: () => {
      toast.success('Role permissions saved');
      setRoleDraft(null);
      queryClient.invalidateQueries({ queryKey: ['owner', 'staff-roles'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (q.isLoading) return <PageSkeleton rows={4} />;
  const roles = q.data?.roles || [];

  const openEditRole = (r) => {
    if (r.locked || r.key === 'OWNER') return;
    const raw = r.permissions || {};
    const perms = {};
    for (const grp of ROLE_PERM_GROUPS) {
      for (const item of grp.items) {
        perms[item.key] = normalizeRolePermLevel(raw[item.key]);
      }
    }
    setRoleDraft({
      _id: r._id,
      key: r.key || r._id,
      label: r.label || '',
      description: r.description || '',
      financialAccess: Boolean(r.financialAccess),
      permissions: perms,
      isNew: false,
      isCustom: Boolean(r.isCustom),
    });
  };

  const openCreateRole = () => {
    setRoleDraft({
      key: '',
      label: '',
      description: '',
      financialAccess: false,
      permissions: emptyPermissionsMap(),
      isNew: true,
      isCustom: true,
    });
  };

  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      <div className="hidden md:block">
        <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Roles &amp; access</h1>
        <p className="text-xs text-[#52655F] mt-0.5">
          Control what each staff role can view and manage across your properties
        </p>
      </div>

      {/* A) Soft Mint Guidance Card */}
      <section className="bg-[#E6F7F2] rounded-2xl border border-[#D2E7DF] p-4 flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-white text-[#006A62] inline-flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div className="flex flex-col gap-1.5 min-w-0">
          <p className="text-xs text-[#06281F] leading-relaxed">
            Roles decide what staff can see and do in the app. Give each person the smallest access
            they need.
          </p>
          <Link
            to="/owner/staff"
            className="text-xs font-semibold text-[#006A62] inline-flex items-center gap-1 hover:underline w-fit"
          >
            Manage staff →
          </Link>
        </div>
      </section>

      {/* B) Role List Card */}
      <section className="bg-white rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
        {roles.map((r) => {
          const roleKey = r.key || r._id;
          const Icon = ROLE_META_ICONS[roleKey] || User;
          const isLocked = Boolean(r.locked || roleKey === 'OWNER');
          const count = typeof r.memberCount === 'number' ? r.memberCount : 0;
          const namesPreview = Array.isArray(r.memberNames) && r.memberNames.length > 0
            ? ` · ${r.memberNames.slice(0, 2).join(', ')}`
            : '';

          const inner = (
            <>
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#06281F]">{r.label}</span>
                    <OwnerStatusBadge tone={count > 0 ? 'mint' : 'neutral'}>
                      {count} member{count === 1 ? '' : 's'}
                      {namesPreview}
                    </OwnerStatusBadge>
                  </div>
                  <p className="text-xs text-[#52655F] leading-snug">{r.description}</p>
                </div>
              </div>

              {isLocked ? (
                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8FAF9] border border-[#DEE5E1] text-[#52655F] text-[11px] font-medium">
                  <Lock className="w-3.5 h-3.5" />
                  Full access
                </span>
              ) : (
                <ChevronRight className="w-5 h-5 text-[#52655F] shrink-0" />
              )}
            </>
          );

          if (isLocked) {
            return (
              <div
                key={r._id || roleKey}
                className="min-h-[76px] p-4 flex items-center justify-between gap-3"
              >
                {inner}
              </div>
            );
          }

          return (
            <button
              key={r._id || roleKey}
              type="button"
              onClick={() => openEditRole(r)}
              className="w-full min-h-[76px] p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAF9] transition-colors cursor-pointer"
            >
              {inner}
            </button>
          );
        })}
      </section>

      {/* C) Create Custom Role Button */}
      <button
        type="button"
        onClick={openCreateRole}
        className="w-full min-h-[48px] rounded-xl bg-white border border-[#006A62] text-[#006A62] hover:bg-[#E6F7F2] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        Create custom role
      </button>

      {/* D) Role Permissions Sheet */}
      <OwnerSheet
        open={Boolean(roleDraft)}
        onClose={() => setRoleDraft(null)}
        title={roleDraft?.isNew ? 'Create custom role' : roleDraft?.label || 'Edit role'}
        subtitle="Configure module-level view and manage access"
        maxWidth="max-w-md"
      >
        {roleDraft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate({
                _id: roleDraft._id,
                key: roleDraft.key || undefined,
                label: roleDraft.label.trim(),
                description: roleDraft.description.trim(),
                financialAccess: roleDraft.financialAccess,
                permissions: roleDraft.permissions,
              });
            }}
            className="flex flex-col gap-4 text-xs"
          >
            {(roleDraft.isNew || roleDraft.isCustom) && (
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Role name *</span>
                  <input
                    required
                    value={roleDraft.label}
                    onChange={(e) => setRoleDraft({ ...roleDraft, label: e.target.value })}
                    placeholder="e.g. Night Receptionist"
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm focus:outline-none focus:border-[#006A62]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#06281F]">Description</span>
                  <input
                    value={roleDraft.description}
                    onChange={(e) => setRoleDraft({ ...roleDraft, description: e.target.value })}
                    placeholder="Short summary of what this role handles"
                    className="w-full h-11 rounded-xl border border-[#DEE5E1] px-3 text-sm focus:outline-none focus:border-[#006A62]"
                  />
                </label>
              </div>
            )}

            {ROLE_PERM_GROUPS.map((grp) => (
              <div
                key={grp.title}
                className="bg-[#F8FAF9] rounded-xl border border-[#DEE5E1] p-3.5 flex flex-col gap-3"
              >
                <h3 className="font-heading text-sm font-semibold text-[#06281F]">{grp.title}</h3>
                {grp.items.map((item) => {
                  const val = roleDraft.permissions[item.key] || 'none';
                  return (
                    <div key={item.key} className="flex flex-col gap-1.5">
                      <span className="text-xs text-[#06281F] font-medium">{item.label}</span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#DEE5E1]">
                        {[
                          { key: 'none', label: 'No access' },
                          { key: 'view', label: 'View' },
                          { key: 'manage', label: 'Manage' },
                        ].map((opt) => {
                          const active = val === opt.key;
                          const style = !active
                            ? 'text-[#52655F] hover:bg-[#F8FAF9]'
                            : opt.key === 'manage'
                              ? 'bg-[#006A62] text-white'
                              : opt.key === 'view'
                                ? 'bg-[#E6F7F2] text-[#006A62]'
                                : 'bg-[#06281F] text-white';
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                setRoleDraft((prev) => ({
                                  ...prev,
                                  permissions: { ...prev.permissions, [item.key]: opt.key },
                                }))
                              }
                              className={`min-h-[34px] rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${style}`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {grp.title === 'Money' && (
                  <label className="flex items-center justify-between gap-2 pt-2 border-t border-[#DEE5E1] cursor-pointer">
                    <span className="text-xs font-medium text-[#06281F]">
                      Show monetary amounts &amp; financial totals
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(roleDraft.financialAccess)}
                      onChange={(e) =>
                        setRoleDraft({ ...roleDraft, financialAccess: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#006A62]"
                    />
                  </label>
                )}
              </div>
            ))}

            <button
              type="submit"
              disabled={saveMut.isPending}
              className="w-full min-h-[48px] rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {saveMut.isPending ? 'Saving...' : 'Save permissions'}
            </button>
          </form>
        )}
      </OwnerSheet>
    </div>
  );
}
