import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Heart, MapPin, BedDouble } from 'lucide-react';
import { formatINR } from '../../utils/format';

export default function PropertyCard({
  property,
  onToggleSave,
  compact = false,
  showBedsBadge = false,
}) {
  const primaryImage =
    property.images?.find((i) => i.isPrimary)?.url ||
    property.images?.[0]?.url ||
    '/images/room-lakeview.jpg';

  const handleHeart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleSave?.(property._id);
  };

  const categoryLabel =
    property.propertyType === 'CO_LIVING'
      ? 'Co-living'
      : property.propertyType === 'HOSTEL'
      ? 'Hostel'
      : property.propertyType === 'LONG_STAY'
      ? 'Long stay'
      : 'PG';

  const genderLabel =
    property.genderEligibility === 'BOYS'
      ? "Men's PG"
      : property.genderEligibility === 'GIRLS'
      ? "Women's PG"
      : 'Co-ed';

  const sharingLabel = property.sharingTypes?.[0] || '2 sharing';

  return (
    <div
      className={`bg-white rounded-2xl border border-[#D2E7DF] overflow-hidden flex flex-col shrink-0 transition-colors hover:border-[#006A62] ${
        compact ? 'w-[250px] sm:w-[270px] md:w-full' : 'w-full'
      }`}
    >
      <Link to={`/properties/${property.slug || property._id}`} className="block group flex-1 flex flex-col">
        <div className={`relative overflow-hidden bg-[#E6F7F2] ${compact ? 'h-36 sm:h-40' : 'h-44 sm:h-48'}`}>
          <img
            src={primaryImage}
            alt={property.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {property.isVerified && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#06281F]/90 text-white text-[11px] font-medium">
              <CheckCircle2 className="w-3 h-3 text-[#02D8B4]" />
              Verified
            </span>
          )}
          <button
            type="button"
            onClick={handleHeart}
            aria-label={property.isSaved ? 'Remove from saved stays' : 'Save stay'}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white border border-[#D2E7DF] flex items-center justify-center hover:bg-[#F3FFF9] transition cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                property.isSaved ? 'fill-[#BA1A1A] text-[#BA1A1A]' : 'text-[#06281F]'
              }`}
            />
          </button>

          {showBedsBadge && property.availableBedsCount > 0 && (
            <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#06281F]/85 text-white text-[11px] font-medium">
              <BedDouble className="w-3 h-3 text-[#02D8B4]" />
              {property.availableBedsCount} beds free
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
                {genderLabel} • {sharingLabel}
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

            {property.amenities?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] text-[#52655F]">
                {property.amenities.slice(0, 3).map((a) => (
                  <span
                    key={a}
                    className="px-2 py-0.5 rounded-full bg-[#F3FFF9] border border-[#D2E7DF]"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#D2E7DF] space-y-2.5">
            <div>
              <span className="text-[11px] text-[#52655F] block">Starting from</span>
              <div className="font-heading font-semibold text-base text-[#06281F]">
                {formatINR(property.startingRentPaise)}
                <span className="text-xs font-normal text-[#52655F]"> / person / month</span>
              </div>
            </div>

            <span className="w-full py-2.5 rounded-full bg-[#06281F] group-hover:bg-[#006A62] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors">
              <span>View stay</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
