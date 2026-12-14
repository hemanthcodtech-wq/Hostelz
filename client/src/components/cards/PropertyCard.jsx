import { Link } from 'react-router-dom';
import { Check, Heart, MapPin, Star, BedDouble } from 'lucide-react';
import { motion } from 'framer-motion';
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

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18 }}
      className={`hz-card overflow-hidden flex flex-col shrink-0 ${
        compact ? 'w-[168px] sm:w-[215px] md:w-full' : 'w-full'
      }`}
    >
      <Link to={`/properties/${property.slug || property._id}`} className="block group flex-1">
        <div className={`relative overflow-hidden bg-slate-100 ${compact ? 'h-28 sm:h-36' : 'h-28 sm:h-40 md:h-44'}`}>
          <img
            src={primaryImage}
            alt={property.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {property.isVerified && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#19B84B] text-white text-[10px] sm:text-[11px] font-semibold shadow-sm">
              <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
              Verified
            </span>
          )}
          <button
            type="button"
            onClick={handleHeart}
            aria-label={property.isSaved ? 'Remove from saved stays' : 'Save stay'}
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 backdrop-blur-sm flex items-center justify-center shadow-sm hover:scale-110 transition cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                property.isSaved ? 'fill-rose-500 text-rose-500' : 'text-[#101820]'
              }`}
            />
          </button>

          {showBedsBadge && property.availableBedsCount > 0 && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#063B49]/85 text-white text-[9.5px] sm:text-[10px] font-medium backdrop-blur-sm">
              <BedDouble className="w-3 h-3 text-[#00CFC1]" />
              {property.availableBedsCount} beds free
            </span>
          )}
        </div>

        <div className={`${compact ? 'p-2.5 sm:p-3.5' : 'p-2.5 sm:p-4'} flex flex-col gap-1`}>
          <h3 className="font-heading font-bold text-[13.5px] sm:text-[15px] text-[#101820] truncate">
            {property.name}
          </h3>
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-[#64748B] truncate">
            <MapPin className="w-3 h-3 text-[#007F80] shrink-0" />
            <span className="truncate">
              {property.locality}, {property.city}
            </span>
          </div>

          {property.reviewsEnabled && property.reviewsCount > 0 && (
            <div className="flex items-center gap-1 text-[11px] sm:text-xs mt-0.5">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
              <span className="font-bold text-[#101820]">{property.ratingAvg?.toFixed(1)}</span>
              <span className="text-[#64748B]">({property.reviewsCount} Reviews)</span>
            </div>
          )}

          <div className="mt-1 flex items-baseline justify-between gap-1">
            <div className="font-heading font-extrabold text-[13px] sm:text-base text-[#19B84B]">
              {formatINR(property.startingRentPaise)}
              <span className="text-[11px] sm:text-xs font-semibold text-[#19B84B]/90">/month</span>
            </div>
            {!compact && property.sharingTypes?.length > 0 && (
              <span className="hidden sm:inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EAF9F6] text-[#007F80]">
                {property.sharingTypes[0]}
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
