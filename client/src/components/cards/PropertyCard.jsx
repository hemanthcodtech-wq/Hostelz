import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, Heart, MapPin, BedDouble } from 'lucide-react';
import { formatINR, isRealPropertyPhoto, resolveMediaUrl } from '../../utils/format';

const AMENITY_CODE_LABELS = {
  WIFI: 'Wi-Fi',
  FOOD: 'Food',
  AC: 'AC',
  CCTV: '24/7 CCTV',
  LAUNDRY: 'Laundry',
  PARKING: 'Parking',
  HOUSEKEEPING: 'Housekeeping',
  BIOMETRIC: 'Biometric',
};

function getAmenityPills(property) {
  const labels = [];
  const seen = new Set();
  const pushLabel = (raw) => {
    const text = String(raw || '').trim();
    if (!text || /^[a-f\d]{24}$/i.test(text)) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    labels.push(text);
  };

  if (Array.isArray(property?.amenities)) {
    for (const item of property.amenities) {
      if (item && typeof item === 'object') {
        pushLabel(item.name || AMENITY_CODE_LABELS[item.code] || item.code);
      } else if (typeof item === 'string') {
        pushLabel(AMENITY_CODE_LABELS[item] || item);
      }
    }
  }

  if (labels.length === 0 && Array.isArray(property?.amenityCodes)) {
    for (const code of property.amenityCodes) {
      pushLabel(AMENITY_CODE_LABELS[code] || code);
    }
  }

  if (labels.length === 0) {
    if (property?.hasWifi) pushLabel('Wi-Fi');
    if (property?.hasFood) pushLabel('Food');
    if (property?.hasAc) pushLabel('AC');
    if (property?.hasLaundry) pushLabel('Laundry');
    if (property?.hasCctv) pushLabel('24/7 CCTV');
    if (property?.hasParking) pushLabel('Parking');
    if (property?.hasAttachedBath) pushLabel('Attached Bath');
  }

  return labels.slice(0, 3);
}

const SHARING_LABELS = {
  SINGLE: '1 sharing',
  DOUBLE: '2 sharing',
  TRIPLE: '3 sharing',
  QUAD: '4 sharing',
  FIVE_SHARING: '5 sharing',
  SIX_SHARING: '6 sharing',
  EIGHT_PLUS: '8+ sharing',
  MULTI: 'Shared room',
};

export default function PropertyCard({
  property,
  onToggleSave,
  onToggleCompare,
  isCompared = false,
  compact = false,
  showBedsBadge = false,
}) {
  const { t } = useTranslation();
  const amenityPills = getAmenityPills(property);
  const rawImg = property.images?.find((i) => i.isPrimary)?.url || property.images?.[0]?.url || '';
  const hasRealPhoto = isRealPropertyPhoto(rawImg);
  const primaryImage = hasRealPhoto ? resolveMediaUrl(rawImg, '') : '';

  const handleHeart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleSave?.(property._id);
  };

  const handleCompare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleCompare?.(property);
  };

  const categoryLabel =
    property.propertyType === 'CO_LIVING'
      ? t('home.coLivings')
      : property.propertyType === 'HOSTEL'
      ? t('home.hostels')
      : t('home.pgs');

  const genderLabel =
    property.genderEligibility === 'BOYS'
      ? t('explore.mens')
      : property.genderEligibility === 'GIRLS'
      ? t('explore.womens')
      : t('explore.coed');

  const rawSharing = property.sharingTypes?.[0];
  const sharingLabel = rawSharing ? SHARING_LABELS[rawSharing] || rawSharing : '';

  return (
    <div
      className={`bg-white rounded-2xl border border-[#D2E7DF] overflow-hidden flex flex-col shrink-0 transition-colors hover:border-[#006A62] ${
        compact ? 'w-[288px] snap-start md:w-full' : 'w-full'
      }`}
    >
      <Link to={`/properties/${property.slug || property._id}`} className="block group flex-1 flex flex-col">
        <div className={`relative overflow-hidden bg-[#E6F7F2] ${compact ? 'h-36 sm:h-40' : 'h-44 sm:h-48'}`}>
          {hasRealPhoto ? (
            <img
              src={primaryImage}
              alt={property.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#52655F] bg-[#F3FFF9]">
              <BedDouble className="w-6 h-6 text-[#81958E]" />
              <span className="text-[11px] font-medium">{t('common.noPhotoYet')}</span>
            </div>
          )}
          {property.isVerified && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#06281F]/90 text-white text-[11px] font-medium">
              <CheckCircle2 className="w-3 h-3 text-[#02D8B4]" />
              {t('common.verified')}
            </span>
          )}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {onToggleCompare && (
              <button
                type="button"
                onClick={handleCompare}
                aria-pressed={isCompared}
                className={`px-2.5 h-8 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                  isCompared
                    ? 'bg-[#06281F] text-[#02D8B4] border-[#06281F]'
                    : 'bg-white text-[#06281F] border-[#D2E7DF] hover:bg-[#F3FFF9]'
                }`}
              >
                {isCompared ? 'Comparing' : 'Compare'}
              </button>
            )}
            <button
              type="button"
              onClick={handleHeart}
              aria-label={property.isSaved ? 'Remove from saved stays' : 'Save stay'}
              className="w-8 h-8 rounded-full bg-white border border-[#D2E7DF] flex items-center justify-center hover:bg-[#F3FFF9] transition cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${
                  property.isSaved ? 'fill-[#BA1A1A] text-[#BA1A1A]' : 'text-[#06281F]'
                }`}
              />
            </button>
          </div>

          {showBedsBadge && property.availableBedsCount > 0 && (
            <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#06281F]/85 text-white text-[11px] font-medium">
              <BedDouble className="w-3 h-3 text-[#02D8B4]" />
              {property.availableBedsCount === 1
                ? t('common.bedFree')
                : t('common.bedsFree', { count: property.availableBedsCount })}
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col flex-1 justify-between gap-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
                {categoryLabel}
              </span>
              <span className="text-[11px] text-[#52655F] truncate">
                {genderLabel}{sharingLabel ? ` • ${sharingLabel}` : ''}
              </span>
            </div>

            <h3 className="font-heading font-semibold text-base text-[#06281F] truncate">
              {property.name}
            </h3>

            <div className="flex items-center gap-1 text-xs text-[#52655F] truncate">
              <MapPin className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
              <span className="truncate">
                {property.locality}, {property.city}
              </span>
            </div>

            {amenityPills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] text-[#52655F]">
                {amenityPills.map((label) => (
                  <span
                    key={label}
                    className="px-2 py-0.5 rounded-full bg-[#F3FFF9] border border-[#D2E7DF]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#D2E7DF] space-y-2.5">
            <div>
              <span className="text-[11px] text-[#52655F] block">{t('common.startingFrom')}</span>
              <div className="font-heading font-semibold text-base text-[#06281F]">
                {formatINR(property.startingRentPaise)}
                <span className="text-xs font-normal text-[#52655F]"> {t('common.perMonth')}</span>
              </div>
            </div>

            <span className="w-full py-2.5 rounded-full bg-[#06281F] group-hover:bg-[#006A62] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors">
              <span>{t('home.viewStay')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
