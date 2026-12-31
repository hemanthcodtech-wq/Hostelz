import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/auth.service';
import { ownerService } from '../../services/owner.service';
import { propertyService } from '../../services/property.service';
import { uploadMediaFile } from '../../services/upload.service';
import { getErrorMessage } from '../../utils/format';
import LocationPickerMap from '../maps/LocationPickerMap';
import PropertyPhotoUploader from '../common/PropertyPhotoUploader';

const DRAFT_STORAGE_KEY = 'hz_add_property_draft_v2';

const STEP_LABELS = [
  { id: 1, label: 'Basics' },
  { id: 2, label: 'Contact & OTP' },
  { id: 3, label: 'Beds & Pricing' },
  { id: 4, label: 'Amenities & Rules' },
  { id: 5, label: 'Photos & Docs' },
];

const SHARING_OPTIONS = [
  { code: 'SINGLE', label: '1 Sharing (Single)' },
  { code: 'DOUBLE', label: '2 Sharing' },
  { code: 'TRIPLE', label: '3 Sharing' },
  { code: 'QUAD', label: '4 Sharing' },
  { code: 'FIVE', label: '5 Sharing' },
  { code: 'SIX', label: '6 Sharing' },
  { code: 'EIGHT_PLUS', label: '8+ Sharing' },
];

const MEAL_OPTIONS = [
  { code: 'BREAKFAST', label: 'Breakfast' },
  { code: 'LUNCH', label: 'Lunch' },
  { code: 'SNACKS', label: 'Snacks' },
  { code: 'DINNER', label: 'Dinner' },
];

function createEmptyDraft() {
  return {
    step: 1,
    name: '',
    propertyType: 'PG',
    genderEligibility: 'UNISEX',
    tagline: '',
    description: '',
    city: 'Visakhapatnam',
    locality: '',
    addressLine: '',
    pincode: '',
    landmark: '',
    coordinates: null,

    contactPhone: '',
    mobileVerified: false,
    verifiedPhone: '',
    whatsappPhone: '',
    sameAsContact: true,
    caretakerName: '',
    caretakerPhone: '',

    totalBedsCount: '',
    availableBedsCount: '',
    securityDepositRupees: '',
    bookingAdvanceRupees: '',
    bookingPaymentPolicy: 'PAY_AT_PROPERTY',
    sharingEnabled: {
      SINGLE: false,
      DOUBLE: false,
      TRIPLE: false,
      QUAD: false,
      FIVE: false,
      SIX: false,
      EIGHT_PLUS: false,
    },
    sharingRows: {
      SINGLE: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      DOUBLE: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      TRIPLE: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      QUAD: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      FIVE: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      SIX: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
      EIGHT_PLUS: { monthlyRentRupees: '', totalBeds: '', vacantBeds: '' },
    },

    amenityCodes: [],
    hasFood: false,
    foodIncludedInRent: false,
    foodDietType: 'BOTH',
    foodMealTypes: ['BREAKFAST', 'LUNCH', 'DINNER'],
    foodTimings: {
      breakfast: '7:30 AM – 9:30 AM',
      lunch: '12:30 PM – 2:30 PM',
      snacks: '5:00 PM – 6:00 PM',
      dinner: '7:30 PM – 9:30 PM',
    },
    gateClosingTime: '10:30 PM',
    visitorPolicy: 'Visitors allowed in common area till 8:00 PM',
    noticePeriodDays: '30',
    houseRulesText: '',

    images: [],
    ownerIdDoc: null,
    ownershipDoc: null,
  };
}

function loadSavedDraft() {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return createEmptyDraft();
    const parsed = JSON.parse(raw);
    const base = createEmptyDraft();
    return {
      ...base,
      ...parsed,
      sharingEnabled: { ...base.sharingEnabled, ...(parsed?.sharingEnabled || {}) },
      sharingRows: {
        SINGLE: { ...base.sharingRows.SINGLE, ...(parsed?.sharingRows?.SINGLE || {}) },
        DOUBLE: { ...base.sharingRows.DOUBLE, ...(parsed?.sharingRows?.DOUBLE || {}) },
        TRIPLE: { ...base.sharingRows.TRIPLE, ...(parsed?.sharingRows?.TRIPLE || {}) },
        QUAD: { ...base.sharingRows.QUAD, ...(parsed?.sharingRows?.QUAD || {}) },
        FIVE: { ...base.sharingRows.FIVE, ...(parsed?.sharingRows?.FIVE || {}) },
        SIX: { ...base.sharingRows.SIX, ...(parsed?.sharingRows?.SIX || {}) },
        EIGHT_PLUS: { ...base.sharingRows.EIGHT_PLUS, ...(parsed?.sharingRows?.EIGHT_PLUS || {}) },
      },
      foodTimings: { ...base.foodTimings, ...(parsed?.foodTimings || {}) },
      amenityCodes: Array.isArray(parsed?.amenityCodes) ? parsed.amenityCodes : [],
      images: Array.isArray(parsed?.images) ? parsed.images : [],
      propertyType: ['HOSTEL', 'PG', 'CO_LIVING'].includes(parsed?.propertyType)
        ? parsed.propertyType
        : 'PG',
    };
  } catch {
    return createEmptyDraft();
  }
}

function isRealPhoto(img) {
  const url = String(img?.url || '').trim();
  if (!url) return false;
  if (url.includes('room-lakeview.jpg')) return false;
  if (url.includes('/images/demo')) return false;
  return true;
}

function normalizePhoneDigits(val) {
  const digits = String(val || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits.slice(0, 10);
}

function PrivateDocUploadBox({ label, hint, doc, onChange, onRemove }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Document must be 10 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, { folder: 'verification' });
      onChange({
        docType: label,
        originalName: uploaded.originalName || file.name,
        key: uploaded.key || '',
        assetId: uploaded.assetId || '',
        url: '',
      });
      toast.success(`${label} uploaded securely (private).`);
    } catch (err) {
      toast.error(getErrorMessage(err, `Could not upload ${label}.`));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] p-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#06281F]">{label}</div>
        {doc ? (
          <div className="text-[11px] text-[#006A62] mt-0.5 inline-flex items-center gap-1 truncate max-w-full">
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{doc.originalName || 'Uploaded securely'}</span>
          </div>
        ) : (
          <p className="text-[11px] text-[#52655F] mt-0.5">{hint}</p>
        )}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {doc && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${label}`}
            className="p-2 rounded-lg border border-[#DEE5E1] bg-white text-[#B42318] hover:bg-[#FCEDEA] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="min-h-[36px] px-3 rounded-lg border border-[#D2E7DF] bg-white hover:bg-[#E6F7F2] text-xs font-medium text-[#006A62] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>{doc ? 'Replace' : 'Upload'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={handleFile}
          className="hidden"
        />
      </div>
    </div>
  );
}

export default function AddPropertyWizard({ onCreated, onCancel }) {
  const [draft, setDraft] = useState(loadSavedDraft);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);

  const amenitiesQ = useQuery({
    queryKey: ['public', 'amenities'],
    queryFn: propertyService.listAmenities,
    staleTime: 5 * 60 * 1000,
  });

  const amenities = amenitiesQ.data?.amenities || [];

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
  }, [draft]);

  const update = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const enabledSharingList = useMemo(
    () => SHARING_OPTIONS.filter((opt) => draft.sharingEnabled[opt.code]),
    [draft.sharingEnabled]
  );

  const startingRentRupees = useMemo(() => {
    const rents = enabledSharingList
      .map((opt) => Number(draft.sharingRows[opt.code]?.monthlyRentRupees || 0))
      .filter((v) => Number.isFinite(v) && v > 0);
    if (rents.length === 0) return 0;
    return Math.min(...rents);
  }, [enabledSharingList, draft.sharingRows]);

  const createMut = useMutation({
    mutationFn: (payload) => ownerService.createProperty(payload),
    onSuccess: (data, variables) => {
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      toast.success(
        variables.saveAsDraft
          ? 'Draft saved! You can finish verification whenever you are ready.'
          : 'Property submitted for Hostelzzz verification!'
      );
      onCreated?.(data?.property);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not create property.')),
  });

  const handleResetDraft = () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setDraft(createEmptyDraft());
    setOtpSentTo('');
    setOtpCode('');
    setDevOtpHint('');
    toast.info('Draft cleared.');
  };

  const handleSendOtp = async () => {
    const digits = normalizePhoneDigits(draft.contactPhone);
    if (digits.length !== 10) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await authService.requestOtp({
        identifier: digits,
        channel: 'PHONE',
        purpose: 'VERIFY_PHONE',
      });
      setOtpSentTo(digits);
      setDevOtpHint(res?.devOtp ? String(res.devOtp) : '');
      toast.success(`OTP sent to +91 ${digits}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send OTP.'));
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    const digits = normalizePhoneDigits(draft.contactPhone);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      toast.error('Enter the 6-digit OTP code.');
      return;
    }
    setOtpBusy(true);
    try {
      await authService.verifyOtp({
        identifier: digits,
        purpose: 'VERIFY_PHONE',
        code: otpCode.trim(),
      });
      update({
        contactPhone: digits,
        mobileVerified: true,
        verifiedPhone: digits,
        ...(draft.sameAsContact ? { whatsappPhone: digits } : {}),
      });
      setOtpCode('');
      setDevOtpHint('');
      toast.success('Hostel mobile number verified!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid or expired OTP code.'));
    } finally {
      setOtpBusy(false);
    }
  };

  const validateStep = (stepNum) => {
    if (stepNum === 1) {
      if (draft.name.trim().length < 2) {
        toast.error('Enter a property name (at least 2 characters).');
        return false;
      }
      if (draft.city.trim().length < 2 || draft.locality.trim().length < 2) {
        toast.error('Enter both city and locality.');
        return false;
      }
      if (draft.addressLine.trim().length < 4) {
        toast.error('Enter the full street address.');
        return false;
      }
    }
    if (stepNum === 2) {
      const digits = normalizePhoneDigits(draft.contactPhone);
      if (digits.length !== 10) {
        toast.error('Enter a valid 10-digit hostel mobile number.');
        return false;
      }
    }
    if (stepNum === 3) {
      const total = Number(draft.totalBedsCount || 0);
      const vacant = Number(draft.availableBedsCount === '' ? total : draft.availableBedsCount);
      if (total < 1) {
        toast.error('Enter total beds (at least 1).');
        return false;
      }
      if (vacant < 0 || vacant > total) {
        toast.error('Vacant beds must be between 0 and total beds.');
        return false;
      }
      if (startingRentRupees <= 0) {
        toast.error('Enable at least one sharing type and enter its monthly rent.');
        return false;
      }
    }
    return true;
  };

  const buildPayload = (saveAsDraft) => {
    const contactDigits = normalizePhoneDigits(draft.contactPhone);
    const whatsappDigits = draft.sameAsContact
      ? contactDigits
      : normalizePhoneDigits(draft.whatsappPhone);
    const caretakerDigits = normalizePhoneDigits(draft.caretakerPhone);
    const totalBedsCount = Math.max(0, Math.round(Number(draft.totalBedsCount || 0)));
    const availableBedsCount = Math.min(
      totalBedsCount,
      Math.max(
        0,
        Math.round(
          Number(draft.availableBedsCount === '' ? totalBedsCount : draft.availableBedsCount)
        )
      )
    );

    const selectedAmenityCodes = draft.amenityCodes || [];
    const selectedAmenityNames = amenities
      .filter((a) => selectedAmenityCodes.includes(a.code))
      .map((a) => a.name);

    const hasCode = (regex) =>
      selectedAmenityCodes.some((c) => regex.test(String(c))) ||
      selectedAmenityNames.some((n) => regex.test(String(n)));

    const sharingPricing = enabledSharingList
      .map((opt) => {
        const row = draft.sharingRows[opt.code] || {};
        const monthlyRentRupees = Number(row.monthlyRentRupees || 0);
        if (!Number.isFinite(monthlyRentRupees) || monthlyRentRupees <= 0) return null;
        return {
          sharingType: opt.code,
          monthlyRentPaise: Math.round(monthlyRentRupees * 100),
          depositPaise: draft.securityDepositRupees
            ? Math.round(Number(draft.securityDepositRupees) * 100)
            : 0,
          totalBeds: row.totalBeds ? Math.max(0, Math.round(Number(row.totalBeds))) : 0,
          vacantBeds: row.vacantBeds ? Math.max(0, Math.round(Number(row.vacantBeds))) : 0,
        };
      })
      .filter(Boolean);

    const verificationDocuments = [draft.ownerIdDoc, draft.ownershipDoc]
      .filter(Boolean)
      .map((d) => ({
        docType: d.docType,
        key: d.key || '',
        assetId: d.assetId || '',
        url: '',
      }));

    const payload = {
      name: draft.name.trim(),
      propertyType: ['HOSTEL', 'PG', 'CO_LIVING'].includes(draft.propertyType)
        ? draft.propertyType
        : 'PG',
      genderEligibility: draft.genderEligibility,
      tagline: draft.tagline.trim(),
      description: draft.description.trim(),
      city: draft.city.trim(),
      locality: draft.locality.trim(),
      addressLine: draft.addressLine.trim(),
      pincode: draft.pincode.trim(),
      landmark: draft.landmark.trim(),
      contactPhone: contactDigits,
      whatsappPhone: whatsappDigits || contactDigits,
      caretakerName: draft.caretakerName.trim(),
      caretakerPhone: caretakerDigits,
      totalBedsCount,
      availableBedsCount,
      sharingPricing,
      startingRentPaise: Math.max(0, Math.round((startingRentRupees || 0) * 100)),
      securityDepositPaise: draft.securityDepositRupees
        ? Math.max(0, Math.round(Number(draft.securityDepositRupees) * 100))
        : 0,
      bookingAdvancePaise: draft.bookingAdvanceRupees
        ? Math.max(0, Math.round(Number(draft.bookingAdvanceRupees) * 100))
        : 0,
      bookingPaymentPolicy: draft.bookingPaymentPolicy,
      amenityCodes: selectedAmenityCodes,
      amenities: selectedAmenityNames,
      hasFood: Boolean(draft.hasFood),
      foodDetails: {
        includedInRent: Boolean(draft.hasFood && draft.foodIncludedInRent),
        dietType: draft.foodDietType,
        vegAndNonVeg: draft.foodDietType === 'BOTH',
        mealTypes: draft.hasFood ? draft.foodMealTypes : [],
        timings: draft.hasFood ? draft.foodTimings : undefined,
      },
      hasWifi: hasCode(/wifi|wi-fi|internet/i),
      hasAc: hasCode(/\bac\b|air.?cond/i),
      hasLaundry: hasCode(/laundry|washing/i),
      hasCctv: hasCode(/cctv|camera|security/i),
      hasParking: hasCode(/parking/i),
      hasAttachedBath: hasCode(/bath|washroom/i),
      gateClosingTime: draft.gateClosingTime.trim(),
      visitorPolicy: draft.visitorPolicy.trim(),
      noticePeriodDays: Math.max(0, Math.round(Number(draft.noticePeriodDays || 30))),
      houseRules: draft.houseRulesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      images: (draft.images || []).filter(isRealPhoto),
      verificationDocuments,
      saveAsDraft,
    };

    if (Array.isArray(draft.coordinates) && draft.coordinates.length === 2) {
      payload.coordinates = draft.coordinates;
    }

    return payload;
  };

  const handleSubmit = (saveAsDraft) => {
    if (!validateStep(1) || !validateStep(3)) return;
    if (!saveAsDraft) {
      if (!validateStep(2)) return;
      const realPhotos = (draft.images || []).filter(isRealPhoto);
      if (realPhotos.length < 4) {
        toast.error(`Upload at least 4 real property photos before submitting (${realPhotos.length}/4).`);
        return;
      }
      if (!draft.ownerIdDoc || !draft.ownershipDoc) {
        toast.error('Upload both Owner ID proof and Ownership/Lease proof (or save as draft).');
        return;
      }
      const phoneNow = normalizePhoneDigits(draft.contactPhone);
      if (!draft.mobileVerified || draft.verifiedPhone !== phoneNow) {
        toast.error('Verify the hostel mobile number with OTP before submitting (or save as draft).');
        return;
      }
    }
    createMut.mutate(buildPayload(saveAsDraft));
  };

  const currentPhoneDigits = normalizePhoneDigits(draft.contactPhone);
  const isCurrentPhoneVerified =
    Boolean(draft.mobileVerified) &&
    Boolean(currentPhoneDigits) &&
    draft.verifiedPhone === currentPhoneDigits;
  const realPhotosCount = (draft.images || []).filter(isRealPhoto).length;

  return (
    <div className="space-y-4 text-xs">
      {/* Stepper */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DEE5E1] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {STEP_LABELS.map((s) => {
            const active = draft.step === s.id;
            const done = draft.step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => update({ step: s.id })}
                className={`min-h-[34px] px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#006A62] text-white'
                    : done
                      ? 'bg-[#E6F7F2] text-[#006A62]'
                      : 'bg-[#F8FAF9] text-[#52655F] border border-[#DEE5E1]'
                }`}
              >
                <span className="w-4 h-4 rounded-full inline-flex items-center justify-center bg-black/10 text-[10px]">
                  {done ? <Check className="w-3 h-3" /> : s.id}
                </span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleResetDraft}
          className="text-[11px] font-medium text-[#52655F] hover:text-[#B42318] inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset draft
        </button>
      </div>

      {/* Step 1: Basics & Map Pin */}
      {draft.step === 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Property name *</span>
            <input
              required
              placeholder="e.g. Sri Lakshmi Executive PG"
              value={draft.name}
              onChange={(e) => update({ name: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Property type *</span>
            <select
              value={draft.propertyType}
              onChange={(e) => update({ propertyType: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
            >
              <option value="HOSTEL">Hostel</option>
              <option value="PG">PG</option>
              <option value="CO_LIVING">Co-Living</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Gender eligibility *</span>
            <select
              value={draft.genderEligibility}
              onChange={(e) => update({ genderEligibility: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
            >
              <option value="UNISEX">Unisex / Co-living</option>
              <option value="BOYS">Boys Only</option>
              <option value="GIRLS">Girls Only</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">City *</span>
            <input
              required
              placeholder="Visakhapatnam"
              value={draft.city}
              onChange={(e) => update({ city: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Area / Locality *</span>
            <input
              required
              placeholder="e.g. Rushikonda or Dwaraka Nagar"
              value={draft.locality}
              onChange={(e) => update({ locality: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Full street address *</span>
            <input
              required
              placeholder="Door no, street, building name"
              value={draft.addressLine}
              onChange={(e) => update({ addressLine: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Landmark</span>
            <input
              placeholder="e.g. Near GITAM main gate"
              value={draft.landmark}
              onChange={(e) => update({ landmark: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Pincode</span>
            <input
              placeholder="e.g. 530045"
              value={draft.pincode}
              onChange={(e) => update({ pincode: e.target.value })}
              className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
            />
          </label>

          <div className="sm:col-span-2 pt-1">
            <span className="block text-[#52655F] font-medium mb-1.5">
              Pin exact entrance on map (no coordinates needed)
            </span>
            <LocationPickerMap
              hideCoordinates
              coordinates={draft.coordinates}
              height={210}
              onCoordinatesChange={(coords) => update({ coordinates: coords })}
              onPlaceSelected={(place) =>
                setDraft((prev) => ({
                  ...prev,
                  addressLine: place.addressLine || prev.addressLine,
                  locality: place.locality || prev.locality,
                  city: place.city || prev.city,
                  pincode: place.pincode || prev.pincode,
                  coordinates: place.coordinates || prev.coordinates,
                }))
              }
            />
          </div>

          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="text-[#52655F] font-medium">Short tagline (optional)</span>
            <input
              placeholder="e.g. Safe, clean stays with homely food near IT corridor"
              value={draft.tagline}
              onChange={(e) => update({ tagline: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
            />
          </label>
        </div>
      )}

      {/* Step 2: Contact & Mobile OTP */}
      {draft.step === 2 && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#DEE5E1] bg-[#F8FAF9] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#06281F]">Hostel contact mobile *</span>
              {isCurrentPhoneVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  OTP Verified
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                placeholder="10-digit mobile number"
                value={draft.contactPhone}
                onChange={(e) => {
                  const val = e.target.value;
                  const digits = normalizePhoneDigits(val);
                  update({
                    contactPhone: val,
                    ...(draft.sameAsContact ? { whatsappPhone: digits } : {}),
                    ...(digits !== draft.verifiedPhone ? { mobileVerified: false } : {}),
                  });
                }}
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
              />
              <button
                type="button"
                disabled={otpBusy || currentPhoneDigits.length !== 10}
                onClick={handleSendOtp}
                className="min-h-[42px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium shrink-0 cursor-pointer disabled:opacity-50"
              >
                {otpBusy ? 'Sending...' : otpSentTo === currentPhoneDigits ? 'Resend OTP' : 'Send OTP'}
              </button>
            </div>

            {!isCurrentPhoneVerified && otpSentTo === currentPhoneDigits && (
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] bg-white text-sm tracking-widest tabular-nums focus:outline-none focus:border-[#006A62]"
                />
                <button
                  type="button"
                  disabled={otpBusy || otpCode.length !== 6}
                  onClick={handleVerifyOtp}
                  className="min-h-[40px] px-4 rounded-lg bg-[#06281F] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Verify OTP
                </button>
              </div>
            )}

            {devOtpHint && !isCurrentPhoneVerified && (
              <p className="text-[11px] text-[#79510E] bg-[#FFF4DB] border border-amber-200 rounded-lg px-2.5 py-1.5">
                Dev/Test SMS code: <span className="font-mono font-semibold">{devOtpHint}</span>
              </p>
            )}
            <p className="text-[11px] text-[#52655F]">
              Mobile numbers are hidden from logged-out visitors and revealed only after login.
            </p>
          </div>

          <div className="rounded-xl border border-[#DEE5E1] p-3.5 space-y-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#06281F] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.sameAsContact)}
                onChange={(e) =>
                  update({
                    sameAsContact: e.target.checked,
                    ...(e.target.checked ? { whatsappPhone: currentPhoneDigits } : {}),
                  })
                }
              />
              WhatsApp number is the same as hostel mobile
            </label>
            {!draft.sameAsContact && (
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">WhatsApp number</span>
                <input
                  type="tel"
                  placeholder="10-digit WhatsApp number"
                  value={draft.whatsappPhone}
                  onChange={(e) => update({ whatsappPhone: e.target.value })}
                  className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Caretaker / Warden name (optional)</span>
              <input
                placeholder="e.g. Ramesh Kumar"
                value={draft.caretakerName}
                onChange={(e) => update({ caretakerName: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Caretaker mobile (optional)</span>
              <input
                type="tel"
                placeholder="10-digit mobile"
                value={draft.caretakerPhone}
                onChange={(e) => update({ caretakerPhone: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>
        </div>
      )}

      {/* Step 3: Beds & Sharing Pricing */}
      {draft.step === 3 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Total beds *</span>
              <input
                type="number"
                min="1"
                placeholder="e.g. 40"
                value={draft.totalBedsCount}
                onChange={(e) => update({ totalBedsCount: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Vacant beds *</span>
              <input
                type="number"
                min="0"
                placeholder="e.g. 12"
                value={draft.availableBedsCount}
                onChange={(e) => update({ availableBedsCount: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Security deposit (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="e.g. 5000"
                value={draft.securityDepositRupees}
                onChange={(e) => update({ securityDepositRupees: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Booking advance (₹)</span>
              <input
                type="number"
                min="0"
                placeholder="e.g. 1000"
                value={draft.bookingAdvanceRupees}
                onChange={(e) => update({ bookingAdvanceRupees: e.target.value })}
                className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#06281F]">Sharing types &amp; monthly rent *</span>
              {startingRentRupees > 0 && (
                <span className="text-[11px] font-medium text-[#006A62] tabular-nums">
                  Starting from ₹{startingRentRupees.toLocaleString('en-IN')}/mo
                </span>
              )}
            </div>
            <div className="space-y-2">
              {SHARING_OPTIONS.map((opt) => {
                const enabled = Boolean(draft.sharingEnabled[opt.code]);
                const row = draft.sharingRows[opt.code] || {};
                return (
                  <div
                    key={opt.code}
                    className={`rounded-xl border p-2.5 transition-colors ${
                      enabled ? 'border-[#006A62] bg-[#F3FFF9]' : 'border-[#DEE5E1] bg-white'
                    }`}
                  >
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="inline-flex items-center gap-2 font-medium text-[#06281F]">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sharingEnabled: {
                                ...prev.sharingEnabled,
                                [opt.code]: e.target.checked,
                              },
                            }))
                          }
                        />
                        {opt.label}
                      </span>
                      {enabled && row.monthlyRentRupees && (
                        <span className="text-[11px] font-semibold text-[#006A62] tabular-nums">
                          ₹{Number(row.monthlyRentRupees).toLocaleString('en-IN')}/mo
                        </span>
                      )}
                    </label>
                    {enabled && (
                      <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-[#D2E7DF]">
                        <label className="block">
                          <span className="text-[10px] text-[#52655F]">Monthly rent (₹) *</span>
                          <input
                            type="number"
                            min="1"
                            placeholder="e.g. 6500"
                            value={row.monthlyRentRupees}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                sharingRows: {
                                  ...prev.sharingRows,
                                  [opt.code]: { ...row, monthlyRentRupees: e.target.value },
                                },
                              }))
                            }
                            className="w-full min-h-[36px] mt-0.5 px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#52655F]">Total beds</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="Optional"
                            value={row.totalBeds}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                sharingRows: {
                                  ...prev.sharingRows,
                                  [opt.code]: { ...row, totalBeds: e.target.value },
                                },
                              }))
                            }
                            className="w-full min-h-[36px] mt-0.5 px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] text-[#52655F]">Vacant beds</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="Optional"
                            value={row.vacantBeds}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                sharingRows: {
                                  ...prev.sharingRows,
                                  [opt.code]: { ...row, vacantBeds: e.target.value },
                                },
                              }))
                            }
                            className="w-full min-h-[36px] mt-0.5 px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs tabular-nums"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-[#52655F]">
            Hostelzzz does not collect rent, deposits, or booking advances from customers — all amounts are recorded by you.
          </p>
        </div>
      )}

      {/* Step 4: Amenities, Food & Rules */}
      {draft.step === 4 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="font-semibold text-[#06281F]">Amenities (select what you actually offer)</span>
            {amenitiesQ.isLoading ? (
              <div className="text-[11px] text-[#52655F]">Loading amenities...</div>
            ) : amenities.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {amenities.map((amenity) => {
                  const checked = draft.amenityCodes.includes(amenity.code);
                  return (
                    <label
                      key={amenity.code}
                      className={`min-h-[38px] px-2.5 py-2 rounded-lg border flex items-center gap-2 text-[11px] font-medium cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#006A62] bg-[#E6F7F2] text-[#06281F]'
                          : 'border-[#DEE5E1] bg-white text-[#52655F]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...draft.amenityCodes, amenity.code]
                            : draft.amenityCodes.filter((c) => c !== amenity.code);
                          update({ amenityCodes: next });
                        }}
                      />
                      <span className="truncate">{amenity.name}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#52655F]">
                No amenity catalog items found yet. You can still configure food &amp; house rules below.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#DEE5E1] p-3.5 space-y-2.5">
            <label className="inline-flex items-center gap-2 font-semibold text-[#06281F] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.hasFood)}
                onChange={(e) => update({ hasFood: e.target.checked })}
              />
              Food / mess available
            </label>
            {draft.hasFood && (
              <div className="space-y-2.5 pt-2 border-t border-[#DEE5E1]">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.foodIncludedInRent)}
                      onChange={(e) => update({ foodIncludedInRent: e.target.checked })}
                    />
                    Included in monthly rent
                  </label>
                  <select
                    value={draft.foodDietType}
                    onChange={(e) => update({ foodDietType: e.target.value })}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs"
                  >
                    <option value="VEG">Veg only</option>
                    <option value="NON_VEG">Non-veg only</option>
                    <option value="BOTH">Veg &amp; Non-veg</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  {MEAL_OPTIONS.map((m) => {
                    const selected = draft.foodMealTypes.includes(m.code);
                    return (
                      <label
                        key={m.code}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                          selected
                            ? 'border-[#006A62] bg-[#E6F7F2] text-[#006A62]'
                            : 'border-[#DEE5E1] text-[#52655F]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...draft.foodMealTypes, m.code]
                              : draft.foodMealTypes.filter((x) => x !== m.code);
                            update({ foodMealTypes: next });
                          }}
                        />
                        {m.label}
                      </label>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'breakfast', label: 'Breakfast time' },
                    { key: 'lunch', label: 'Lunch time' },
                    { key: 'snacks', label: 'Snacks time' },
                    { key: 'dinner', label: 'Dinner time' },
                  ].map((t) => (
                    <label key={t.key} className="block">
                      <span className="text-[10px] text-[#52655F]">{t.label}</span>
                      <input
                        value={draft.foodTimings[t.key] || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            foodTimings: { ...prev.foodTimings, [t.key]: e.target.value },
                          }))
                        }
                        className="w-full min-h-[36px] mt-0.5 px-2.5 rounded-lg border border-[#DEE5E1] text-xs"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Gate closing time</span>
              <input
                placeholder="e.g. 10:30 PM or No curfew"
                value={draft.gateClosingTime}
                onChange={(e) => update({ gateClosingTime: e.target.value })}
                className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Notice period (days)</span>
              <input
                type="number"
                min="0"
                value={draft.noticePeriodDays}
                onChange={(e) => update({ noticePeriodDays: e.target.value })}
                className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-sm tabular-nums"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">Visitor policy</span>
              <input
                placeholder="e.g. Family visitors allowed in lobby until 8 PM"
                value={draft.visitorPolicy}
                onChange={(e) => update({ visitorPolicy: e.target.value })}
                className="min-h-[40px] px-3 rounded-lg border border-[#DEE5E1] text-sm"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[#52655F] font-medium">House rules (one per line)</span>
              <textarea
                rows={3}
                placeholder={'No smoking inside rooms\nMaintain quiet hours after 10:30 PM'}
                value={draft.houseRulesText}
                onChange={(e) => update({ houseRulesText: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#DEE5E1] text-sm focus:outline-none focus:border-[#006A62]"
              />
            </label>
          </div>
        </div>
      )}

      {/* Step 5: Photos & Private Verification Docs */}
      {draft.step === 5 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#06281F]">
                Real property photos ({realPhotosCount}/4 minimum to go live)
              </span>
              {realPhotosCount >= 4 ? (
                <span className="text-[11px] font-medium text-[#006A62]">Ready</span>
              ) : (
                <span className="text-[11px] font-medium text-[#79510E]">
                  Need {4 - realPhotosCount} more
                </span>
              )}
            </div>
            <PropertyPhotoUploader
              images={draft.images}
              onChange={(imgs) => update({ images: imgs })}
              maxImages={10}
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-[#DEE5E1]">
            <div>
              <span className="font-semibold text-[#06281F]">
                Private verification documents (never shown publicly)
              </span>
              <p className="text-[11px] text-[#52655F] mt-0.5">
                Stored privately — Hostelzzz admins view these only via expiring secure links.
              </p>
            </div>
            <PrivateDocUploadBox
              label="Owner ID Proof"
              hint="Aadhaar / PAN / Passport (PDF, JPG, PNG)"
              doc={draft.ownerIdDoc}
              onChange={(d) => update({ ownerIdDoc: d })}
              onRemove={() => update({ ownerIdDoc: null })}
            />
            <PrivateDocUploadBox
              label="Ownership / Lease Proof"
              hint="Property deed, rental agreement, or utility bill (PDF, JPG, PNG)"
              doc={draft.ownershipDoc}
              onChange={(d) => update({ ownershipDoc: d })}
              onRemove={() => update({ ownershipDoc: null })}
            />
          </div>

          <div className="rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] p-3 text-[11px] text-[#06281F] space-y-1">
            <div className="font-semibold">Before going live, Super Admin checks:</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[#52655F]">
              <li>Owner KYC approved · Hostel mobile OTP verified ({isCurrentPhoneVerified ? 'Done' : 'Pending'})</li>
              <li>At least 4 real photos ({realPhotosCount}/4) · Beds entered ({draft.totalBedsCount || 0})</li>
              <li>Private Owner ID &amp; Ownership/Lease proof uploaded ({[draft.ownerIdDoc, draft.ownershipDoc].filter(Boolean).length}/2)</li>
            </ul>
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#DEE5E1]">
        <div className="flex items-center gap-2">
          {draft.step > 1 ? (
            <button
              type="button"
              onClick={() => update({ step: Math.max(1, draft.step - 1) })}
              className="min-h-[42px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#06281F] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[42px] px-3.5 rounded-lg border border-[#DEE5E1] text-[#06281F] text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {draft.step === 5 && (
            <button
              type="button"
              disabled={createMut.isPending}
              onClick={() => handleSubmit(true)}
              className="min-h-[42px] px-3.5 rounded-lg border border-[#006A62] text-[#006A62] text-xs font-medium cursor-pointer disabled:opacity-60"
            >
              Save as draft
            </button>
          )}

          {draft.step < 5 ? (
            <button
              type="button"
              onClick={() => {
                if (validateStep(draft.step)) {
                  update({ step: Math.min(5, draft.step + 1) });
                }
              }}
              className="min-h-[42px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={createMut.isPending}
              onClick={() => handleSubmit(false)}
              className="min-h-[42px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {createMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Submit for verification
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
