import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Building2,
  Eye,
  EyeOff,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { connectService } from '../../services/connect.service';
import { useAuthStore } from '../../store/useAuthStore';
import { getOrCreateLocalKeyPair, isWebCryptoAvailable } from '../../utils/connectE2ee';
import { getErrorMessage } from '../../utils/format';

const SUGGESTED_INTERESTS = [
  'Tech & Coding',
  'Fitness',
  'Cricket',
  'Badminton',
  'Music',
  'Movies',
  'Cooking',
  'Reading',
  'Travel',
  'Exam Prep',
];

const RADIUS_OPTIONS = [2, 5, 10, 25];

function PrivacySwitch({ id, label, description, checked, disabled, onToggle }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#06281F]">{label}</div>
        {description && (
          <div className="text-[11px] text-[#52655F] leading-snug mt-0.5">{description}</div>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className={`w-11 h-6 rounded-full p-0.5 inline-flex items-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
          checked ? 'bg-[#006A62] justify-end' : 'bg-[#DEE5E1] justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
      </button>
    </div>
  );
}

export default function ConnectNearbyPanel({ onOpenChat }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const myUserId = user?._id || user?.id || '';
  const [ageChecked, setAgeChecked] = useState(false);
  const [radiusKm, setRadiusKm] = useState(10);
  const [interestFilter, setInterestFilter] = useState('');
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [customInterest, setCustomInterest] = useState('');
  const [draftBio, setDraftBio] = useState(null);
  const [draftInterests, setDraftInterests] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('Harassment or unwanted behavior');

  const profileQuery = useQuery({
    queryKey: ['connect', 'profile'],
    queryFn: connectService.getProfile,
  });

  const profile = profileQuery.data?.profile || null;
  const areaPresets = useMemo(() => profileQuery.data?.areaPresets || [], [profileQuery.data?.areaPresets]);
  const isAdult = Boolean(profile?.ageConfirmed18Plus);

  useEffect(() => {
    if (!isAdult || !myUserId || !isWebCryptoAvailable()) return;
    if (profile?.hasE2eeKey) return;
    let cancelled = false;
    getOrCreateLocalKeyPair(myUserId)
      .then((pair) => {
        if (cancelled) return null;
        return connectService.registerPublicKey(pair.publicKeyJwk);
      })
      .then(() => {
        if (!cancelled) queryClient.invalidateQueries({ queryKey: ['connect', 'profile'] });
      })
      .catch(() => {
        // Silent fallback; chats panel handles retry if needed
      });
    return () => {
      cancelled = true;
    };
  }, [isAdult, myUserId, profile?.hasE2eeKey, queryClient]);

  const nearbyQuery = useQuery({
    queryKey: ['connect', 'nearby', radiusKm, interestFilter],
    queryFn: () =>
      connectService.listNearby({
        maxDistanceKm: radiusKm,
        interest: interestFilter.trim() || undefined,
      }),
    enabled: isAdult,
  });

  const refreshConnect = () => {
    queryClient.invalidateQueries({ queryKey: ['connect', 'profile'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'nearby'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'requests'] });
    queryClient.invalidateQueries({ queryKey: ['connect', 'chats'] });
  };

  const sendReqMut = useMutation({
    mutationFn: (toUserId) => connectService.sendRequest({ toUserId }),
    onSuccess: () => {
      toast.success('Connect request sent');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelReqMut = useMutation({
    mutationFn: connectService.cancelRequest,
    onSuccess: () => {
      toast.success('Request cancelled');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const acceptReqMut = useMutation({
    mutationFn: connectService.acceptRequest,
    onSuccess: () => {
      toast.success('Connection accepted!');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const declineReqMut = useMutation({
    mutationFn: connectService.declineRequest,
    onSuccess: () => {
      toast.success('Request declined');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const blockMut = useMutation({
    mutationFn: (targetUserId) => connectService.blockUser({ targetUserId }),
    onSuccess: () => {
      toast.success('User blocked across Connect');
      refreshConnect();
      queryClient.invalidateQueries({ queryKey: ['connect', 'blocks'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reportMut = useMutation({
    mutationFn: connectService.reportEntity,
    onSuccess: () => {
      setReportTarget(null);
      setReportReason('Harassment or unwanted behavior');
      toast.success('Report sent to the safety team');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const ageMut = useMutation({
    mutationFn: connectService.confirmAge,
    onSuccess: () => {
      toast.success('Welcome to Connect');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const profileMut = useMutation({
    mutationFn: connectService.updateProfile,
    onSuccess: (_data, vars) => {
      if (vars.bio !== undefined) setDraftBio(null);
      if (vars.interests !== undefined) setDraftInterests(null);
      toast.success('Connect privacy settings updated');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const locationMut = useMutation({
    mutationFn: connectService.updateLocation,
    onSuccess: () => {
      setLocationModalOpen(false);
      toast.success('Rough area saved (exact coordinates are never stored)');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const clearLocMut = useMutation({
    mutationFn: connectService.clearLocation,
    onSuccess: () => {
      setLocationModalOpen(false);
      toast.success('Location removed and Discovery turned off');
      refreshConnect();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const groupedPresets = useMemo(() => {
    const groups = new Map();
    for (const preset of areaPresets) {
      if (!groups.has(preset.city)) groups.set(preset.city, []);
      groups.get(preset.city).push(preset);
    }
    const order = ['Visakhapatnam', 'Hyderabad', 'Bengaluru', 'Pune', 'Chennai'];
    return Array.from(groups.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [areaPresets]);

  if (profileQuery.isLoading) {
    return (
      <div className="bg-white border border-[#DEE5E1] rounded-3xl p-6 text-xs text-[#52655F]">
        Loading Connect profile...
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <div className="bg-white border border-[#DEE5E1] rounded-3xl p-6 text-xs text-[#B42318]">
        Could not load your Connect profile right now. Please try again.
      </div>
    );
  }

  // 18+ Adult Confirmation Gate
  if (!isAdult) {
    return (
      <section className="bg-white border border-[#DEE5E1] rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#006A62]">
            Adults Only (18+)
          </span>
          <h2 className="font-heading text-xl font-semibold text-[#06281F]">
            Confirm you are 18 or older to use Connect
          </h2>
          <p className="text-sm text-[#52655F] leading-relaxed max-w-lg">
            Hostelzzz Connect lets verified adults discover people staying in the same rough area
            (never exact coordinates). Discovery stays <strong>OFF</strong> until you switch it on.
          </p>
        </div>

        <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] cursor-pointer text-xs text-[#06281F]">
          <input
            type="checkbox"
            checked={ageChecked}
            onChange={(e) => setAgeChecked(e.target.checked)}
            className="mt-0.5 accent-[#006A62]"
          />
          <span>I confirm that I am 18 years of age or older and agree to follow Connect community safety guidelines.</span>
        </label>

        <button
          type="button"
          disabled={!ageChecked || ageMut.isPending}
          onClick={() => ageMut.mutate()}
          className="min-h-11 px-5 rounded-full bg-[#006A62] hover:bg-[#06281F] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
        >
          {ageMut.isPending ? 'Confirming...' : 'Confirm 18+ & open Connect'}
        </button>
      </section>
    );
  }

  const bioValue = draftBio !== null ? draftBio : profile.bio || '';
  const interestsValue = draftInterests !== null ? draftInterests : profile.interests || [];
  const profileDirty = draftBio !== null || draftInterests !== null;

  const handleToggleInterest = (tag) => {
    const exists = interestsValue.some((x) => x.toLowerCase() === tag.toLowerCase());
    if (exists) {
      setDraftInterests(interestsValue.filter((x) => x.toLowerCase() !== tag.toLowerCase()));
      return;
    }
    if (interestsValue.length >= 10) {
      toast.error('You can select up to 10 interests');
      return;
    }
    setDraftInterests([...interestsValue, tag]);
  };

  const handleAddCustomInterest = (e) => {
    e.preventDefault();
    const clean = customInterest.trim().slice(0, 30);
    if (!clean) return;
    if (interestsValue.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setCustomInterest('');
      return;
    }
    if (interestsValue.length >= 10) {
      toast.error('You can select up to 10 interests');
      return;
    }
    setDraftInterests([...interestsValue, clean]);
    setCustomInterest('');
  };

  const handleBrowserLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported on this browser. Please pick an area below.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        locationMut.mutate({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setLocating(false);
        toast.error('Location permission was denied. You can pick your rough area manually below.');
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const nearby = nearbyQuery.data || {};
  const people = Array.isArray(nearby.people) ? nearby.people : [];

  return (
    <div className="space-y-5">
      {/* Discovery & Privacy Controls Card */}
      <section className="bg-white border border-[#DEE5E1] rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#06281F]">
              Your Connect visibility
            </h2>
            <p className="text-xs text-[#52655F] mt-0.5">
              Control what nearby adults see. Room, bed, email, and phone are never shared.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
              profile.discoveryEnabled
                ? 'bg-[#E6F7F2] text-[#006A62]'
                : 'bg-[#F3F4F6] text-[#52655F]'
            }`}
          >
            {profile.discoveryEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {profile.discoveryEnabled ? 'Discovery ON' : 'Discovery OFF'}
          </span>
        </div>

        <div className="divide-y divide-[#DEE5E1] border-t border-b border-[#DEE5E1]">
          <PrivacySwitch
            id="switch-discovery"
            label="Discovery"
            description="Turn on to appear to other nearby users and browse people nearby."
            checked={profile.discoveryEnabled}
            disabled={profileMut.isPending}
            onToggle={() => profileMut.mutate({ discoveryEnabled: !profile.discoveryEnabled })}
          />
          <PrivacySwitch
            id="switch-photo"
            label="Show profile photo"
            description="Hide this to show initials instead of your photo."
            checked={profile.showPhoto}
            disabled={profileMut.isPending}
            onToggle={() => profileMut.mutate({ showPhoto: !profile.showPhoto })}
          />
          <PrivacySwitch
            id="switch-bio"
            label="Show bio"
            description="Share your short intro on your Connect card."
            checked={profile.showBio}
            disabled={profileMut.isPending}
            onToggle={() => profileMut.mutate({ showBio: !profile.showBio })}
          />
          <PrivacySwitch
            id="switch-interests"
            label="Show interests"
            description="Let people filter and spot shared hobbies."
            checked={profile.showInterests}
            disabled={profileMut.isPending}
            onToggle={() => profileMut.mutate({ showInterests: !profile.showInterests })}
          />
          <PrivacySwitch
            id="switch-hostel-name"
            label="Show hostel name"
            description="OFF by default. Your room and bed number are never shared."
            checked={profile.showHostelName}
            disabled={profileMut.isPending}
            onToggle={() => profileMut.mutate({ showHostelName: !profile.showHostelName })}
          />
        </div>

        {/* Rough Area Row */}
        <div className="rounded-2xl bg-[#F3FFF9] border border-[#D2E7DF] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#06281F]">
                {profile.hasLocation
                  ? `${profile.roughAreaLabel || profile.roughCity}${profile.roughCity && profile.roughAreaLabel !== profile.roughCity ? `, ${profile.roughCity}` : ''}`
                  : 'No rough area set yet'}
              </div>
              <div className="text-[11px] text-[#52655F]">
                Stored only as a rough ~1–2 km grid cell — never exact coordinates.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {profile.hasLocation && (
              <button
                type="button"
                disabled={clearLocMut.isPending}
                onClick={() => clearLocMut.mutate()}
                className="min-h-9 px-3 rounded-full border border-[#DEE5E1] bg-white text-[#B42318] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            )}
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="min-h-9 px-3.5 rounded-full bg-[#006A62] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Navigation className="w-3 h-3" />
              {profile.hasLocation ? 'Change area' : 'Set rough area'}
            </button>
          </div>
        </div>

        {/* Bio & Interests Editor */}
        <div className="space-y-3 pt-1">
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#06281F]">Short bio</span>
              <span className="text-[11px] text-[#52655F] tabular-nums">{bioValue.length}/240</span>
            </div>
            <textarea
              rows={2}
              maxLength={240}
              value={bioValue}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="Write a quick line about what you do or like doing..."
              className="w-full rounded-xl border border-[#DEE5E1] px-3 py-2 text-xs focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#06281F]">
              Interests ({interestsValue.length}/10)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_INTERESTS.map((tag) => {
                const selected = interestsValue.some((x) => x.toLowerCase() === tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleInterest(tag)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition ${
                      selected
                        ? 'bg-[#06281F] text-[#02D8B4] border-[#06281F]'
                        : 'bg-white text-[#06281F] border-[#DEE5E1] hover:bg-[#F3FFF9]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
              {interestsValue
                .filter((tag) => !SUGGESTED_INTERESTS.some((s) => s.toLowerCase() === tag.toLowerCase()))
                .map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleInterest(tag)}
                    className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#06281F] text-[#02D8B4] border border-[#06281F] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {tag} <X className="w-3 h-3" />
                  </button>
                ))}
            </div>

            <form onSubmit={handleAddCustomInterest} className="flex gap-2">
              <input
                type="text"
                maxLength={30}
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                placeholder="Add custom interest..."
                className="flex-1 min-h-9 rounded-xl border border-[#DEE5E1] px-3 text-xs focus:outline-none focus:border-[#006A62]"
              />
              <button
                type="submit"
                className="min-h-9 px-3 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          </div>

          {profileDirty && (
            <button
              type="button"
              disabled={profileMut.isPending}
              onClick={() =>
                profileMut.mutate({
                  bio: bioValue,
                  interests: interestsValue,
                })
              }
              className="min-h-10 px-5 rounded-full bg-[#006A62] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {profileMut.isPending ? 'Saving...' : 'Save profile'}
            </button>
          )}
        </div>
      </section>

      {/* Nearby People Feed */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-semibold text-[#06281F]">
            People nearby
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                  radiusKm === km
                    ? 'bg-[#006A62] text-white border-[#006A62]'
                    : 'bg-white text-[#06281F] border-[#DEE5E1]'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>

        <label className="relative flex items-center">
          <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={interestFilter}
            onChange={(e) => setInterestFilter(e.target.value)}
            placeholder="Filter nearby people by interest..."
            className="w-full min-h-10 bg-white border border-[#DEE5E1] rounded-xl pl-10 pr-3.5 text-xs focus:outline-none focus:border-[#006A62]"
          />
        </label>

        {!profile.discoveryEnabled ? (
          <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2.5">
            <Users className="w-8 h-8 text-[#006A62] mx-auto" />
            <h3 className="font-heading text-base font-semibold text-[#06281F]">
              Discovery is turned off
            </h3>
            <p className="text-xs text-[#52655F] max-w-sm mx-auto">
              Switch Discovery ON above when you are ready to appear to and browse other verified adults nearby.
            </p>
            <button
              type="button"
              onClick={() => profileMut.mutate({ discoveryEnabled: true })}
              className="min-h-10 px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold cursor-pointer"
            >
              Turn on Discovery
            </button>
          </div>
        ) : !profile.hasLocation ? (
          <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2.5">
            <MapPin className="w-8 h-8 text-[#006A62] mx-auto" />
            <h3 className="font-heading text-base font-semibold text-[#06281F]">
              Set your rough area first
            </h3>
            <p className="text-xs text-[#52655F] max-w-sm mx-auto">
              Share your approximate neighborhood (not exact GPS) so we can show people within 2–25 km.
            </p>
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="min-h-10 px-4 rounded-full bg-[#006A62] text-white text-xs font-semibold cursor-pointer"
            >
              Set rough area
            </button>
          </div>
        ) : nearbyQuery.isLoading ? (
          <div className="bg-white border border-[#DEE5E1] rounded-3xl p-6 text-xs text-[#52655F]">
            Searching nearby area...
          </div>
        ) : people.length === 0 ? (
          <div className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-[#006A62] mx-auto" />
            <h3 className="font-heading text-base font-semibold text-[#06281F]">
              No nearby people found in this area yet
            </h3>
            <p className="text-xs text-[#52655F] max-w-sm mx-auto">
              Try widening your radius or clearing the interest filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {people.map((person) => (
              <article
                key={person.userId}
                className="bg-white border border-[#DEE5E1] rounded-2xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {person.avatarUrl ? (
                      <img
                        src={person.avatarUrl}
                        alt={person.fullName}
                        className="w-11 h-11 rounded-full object-cover border border-[#DEE5E1] shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] font-heading font-semibold text-sm flex items-center justify-center shrink-0">
                        {(person.fullName || 'M').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-heading text-sm font-semibold text-[#06281F] truncate">
                        {person.fullName}
                      </h3>
                      <p className="text-[11px] text-[#52655F] truncate">
                        {[person.roughAreaLabel, person.roughCity].filter(Boolean).join(', ') || 'Nearby area'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-semibold shrink-0">
                    {person.distanceLabel}
                  </span>
                </div>

                {person.hostelName && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#06281F]">
                    <Building2 className="w-3.5 h-3.5 text-[#006A62] shrink-0" />
                    <span className="truncate">{person.hostelName}</span>
                  </div>
                )}

                {person.bio && (
                  <p className="text-xs text-[#52655F] leading-relaxed">{person.bio}</p>
                )}

                {Array.isArray(person.interests) && person.interests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {person.interests.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full bg-[#F3FFF9] border border-[#D2E7DF] text-[10px] font-medium text-[#06281F]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#DEE5E1] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {person.connectionStatus === 'ACCEPTED' ? (
                      <button
                        type="button"
                        onClick={() => onOpenChat?.(person.userId)}
                        className="min-h-8 px-3 rounded-full bg-[#06281F] text-[#02D8B4] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Message
                      </button>
                    ) : person.connectionStatus === 'PENDING_SENT' ? (
                      <button
                        type="button"
                        disabled={cancelReqMut.isPending}
                        onClick={() => cancelReqMut.mutate(person.requestId)}
                        className="min-h-8 px-3 rounded-full bg-[#FFF4DB] text-[#79510E] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Cancel request
                      </button>
                    ) : person.connectionStatus === 'PENDING_RECEIVED' ? (
                      <>
                        <button
                          type="button"
                          disabled={acceptReqMut.isPending}
                          onClick={() => acceptReqMut.mutate(person.requestId)}
                          className="min-h-8 px-3 rounded-full bg-[#006A62] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={declineReqMut.isPending}
                          onClick={() => declineReqMut.mutate(person.requestId)}
                          className="min-h-8 px-3 rounded-full border border-[#DEE5E1] text-[#06281F] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={sendReqMut.isPending}
                        onClick={() => sendReqMut.mutate(person.userId)}
                        className="min-h-8 px-3 rounded-full bg-[#006A62] hover:bg-[#06281F] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Connect
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReportTarget(person)}
                      aria-label={`Report ${person.fullName}`}
                      className="min-h-8 px-2 rounded-full text-[11px] text-[#52655F] hover:text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3 h-3" /> Report
                    </button>
                    <button
                      type="button"
                      disabled={blockMut.isPending}
                      onClick={() => blockMut.mutate(person.userId)}
                      aria-label={`Block ${person.fullName}`}
                      className="min-h-8 px-2 rounded-full text-[11px] text-[#52655F] hover:text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3 h-3" /> Block
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportMut.mutate({
                targetType: 'USER',
                reportedUserId: reportTarget.userId,
                reason: reportReason,
              });
            }}
            className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md p-5 space-y-3 text-xs"
          >
            <h3 className="font-heading text-base font-semibold text-[#06281F]">
              Report {reportTarget.fullName}
            </h3>
            <p className="text-[#52655F]">
              Reports go directly to the Hostelzzz moderation team. Your identity is kept private.
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full min-h-10 rounded-xl border border-[#DEE5E1] px-3 bg-white text-xs"
            >
              <option value="Harassment or unwanted behavior">Harassment or unwanted behavior</option>
              <option value="Spam or scam account">Spam or scam account</option>
              <option value="Fake profile or impersonation">Fake profile or impersonation</option>
              <option value="Inappropriate content">Inappropriate content</option>
            </select>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-9 px-3.5 rounded-full border border-[#DEE5E1] text-[#06281F] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportMut.isPending}
                className="min-h-9 px-4 rounded-full bg-[#B42318] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Location Permission Explanation Modal */}
      {locationModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-loc-title"
        >
          <div className="bg-white rounded-3xl border border-[#DEE5E1] w-full max-w-md max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="connect-loc-title" className="font-heading text-lg font-semibold text-[#06281F]">
                  Set your rough area
                </h3>
                <p className="text-xs text-[#52655F] mt-1 leading-relaxed">
                  We save only a rough ~1–2 km area so nearby people see distances like &ldquo;within 2 km&rdquo;.
                  Your exact GPS location is never stored or shared.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setLocationModalOpen(false)}
                className="w-8 h-8 rounded-full border border-[#DEE5E1] flex items-center justify-center text-[#06281F] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={locating || locationMut.isPending}
              onClick={handleBrowserLocation}
              className="w-full min-h-11 px-4 rounded-xl bg-[#006A62] hover:bg-[#06281F] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Navigation className="w-4 h-4" />
              {locating ? 'Getting rough area...' : 'Allow browser location'}
            </button>

            <div className="space-y-3 pt-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#52655F]">
                Or pick your neighborhood manually
              </div>
              {groupedPresets.map(([cityName, presets]) => (
                <div key={cityName} className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#06281F]">{cityName}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        disabled={locationMut.isPending}
                        onClick={() => locationMut.mutate({ presetKey: preset.key })}
                        className="px-3 py-1.5 rounded-full bg-[#F3FFF9] hover:bg-[#E6F7F2] border border-[#D2E7DF] text-xs font-medium text-[#06281F] cursor-pointer disabled:opacity-60"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
