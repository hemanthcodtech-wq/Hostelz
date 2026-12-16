import { Link } from 'react-router-dom';
import { CheckCircle2, Heart, MapPin, Star, BedDouble } from 'lucide-react';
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

  return (
    <div
      className={`bg-white rounded-2xl border border-[#D2E7DF] overflow-hidden flex flex-col shrink-0 transition-colors hover:border-[#81958E] ${
        compact ? 'w-[220px] sm:w-[240px] md:w-full' : 'w-full'
      }`}
    >
      <Link to={`/properties/${property.slug || property._id}`} className="block group flex-1">
        <div className={`relative overflow-hidden bg-[#E6F7F2] ${compact ? 'h-32 sm:h-36' : 'h-40 sm:h-44'}`}>
          <img
            src={primaryImage}
            alt={property.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {property.isVerified && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#006A62] text-white text-[11px] font-medium">
              <CheckCircle2 className="w-3 h-3" />
              Verified
            </span>
          )}
          <button
            type="button"
            onClick={handleHeart}
            aria-label={property.isSaved ? 'Remove from saved stays' : 'Save stay'}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white border border-[#D2E7DF] flex items-center justify-center hover:bg-[#F3FFF9] transition cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                property.isSaved ? 'fill-[#BA1A1A] text-[#BA1A1A]' : 'text-[#06281F]'
              }`}
            />
          </button>

          {showBedsBadge && property.availableBedsCount > 0 && (
            <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#06281F]/90 text-white text-[11px] font-medium">
              <BedDouble className="w-3 h-3 text-[#02D8B4]" />
              {property.availableBedsCount} beds free
            </span>
          )}
        </div>

        <div className="p-3.5 sm:p-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[11px] font-medium">
              {categoryLabel}
            </span>
            {property.reviewsEnabled && property.reviewsCount > 0 && (
              <div className="flex items-center gap-1 text-xs">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-semibold text-[#06281F]">{property.ratingAvg?.toFixed(1)}</span>
                <span className="text-[#52655F]">({property.reviewsCount})</span>
              </div>
            )}
          </div>

          <h3 className="font-heading font-semibold text-[15px] text-[#06281F] truncate">
            {property.name}
          </h3>
          <div className="flex items-center gap-1 text-xs text-[#52655F] truncate">
            <MapPin className="w-3.5 h-3.5 text-[#008B80] shrink-0" />
            <span className="truncate">
              {property.locality}, {property.city}
            </span>
          </div>

          {!compact && property.amenities?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {property.amenities.slice(0, 3).map((a) => (
                <span
                  key={a}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3FFF9] border border-[#D2E7DF] text-[#52655F]"
                >
                  {a}
                </span>
              ))}
            </div>
          )}

          <div className="mt-2 pt-2.5 border-t border-[#D2E7DF] flex items-center justify-between gap-2">
            <div>
              <div className="font-heading font-semibold text-base text-[#06281F]">
                {formatINR(property.startingRentPaise)}
                <span className="text-xs font-normal text-[#52655F]"> / month</span>
              </div>
            </div>
            <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-xs font-medium group-hover:bg-[#006A62] group-hover:text-white transition-colors">
              View stay
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
