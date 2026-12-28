import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { mapsService } from '../../services/maps.service';
import { formatAccuracy, formatPlaceLocation } from '../../utils/geolocation';

const CITIES = [
  { name: 'Hyderabad', state: 'Telangana', areas: 'Kondapur, Hitech City, Madhapur, Gachibowli' },
  { name: 'Visakhapatnam', state: 'Andhra Pradesh', areas: 'MVP Colony, Rushikonda, Dwaraka Nagar' },
  { name: 'Vijayawada', state: 'Andhra Pradesh', areas: 'Benz Circle, Patamata, Gunadala' },
  { name: 'Bengaluru', state: 'Karnataka', areas: 'Koramangala, HSR Layout, Indiranagar' },
  { name: 'Chennai', state: 'Tamil Nadu', areas: 'OMR, Guindy, Velachery' },
  { name: 'Pune', state: 'Maharashtra', areas: 'Hinjewadi, Baner, Viman Nagar' },
];

export default function CityPickerModal({
  open,
  currentCity,
  currentLocation = null,
  detectingLocation = false,
  onSelectCity,
  onSelectLocation,
  onUseCurrentLocation,
  onClose,
}) {
  const [query, setQuery] = useState('');
  const [placeResults, setPlaceResults] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!open || trimmedQuery.length < 2) return undefined;

    let ignore = false;
    const timer = setTimeout(async () => {
      if (ignore) return;
      setSearchingPlaces(true);
      try {
        const results = await mapsService.searchPlaces(trimmedQuery, { limit: 5 });
        if (!ignore) {
          setPlaceResults(Array.isArray(results) ? results : []);
        }
      } catch {
        if (!ignore) setPlaceResults([]);
      } finally {
        if (!ignore) setSearchingPlaces(false);
      }
    }, 300);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [open, trimmedQuery]);

  const resetAndClose = () => {
    setQuery('');
    setPlaceResults([]);
    setSearchingPlaces(false);
    onClose();
  };

  const handleQueryChange = (value) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setPlaceResults([]);
      setSearchingPlaces(false);
    }
  };

  const filtered = CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(trimmedQuery.toLowerCase()) ||
      c.areas.toLowerCase().includes(trimmedQuery.toLowerCase()) ||
      c.state.toLowerCase().includes(trimmedQuery.toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-[#06281F]/55"
          />
          <motion.div
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 border border-[#D2E7DF]"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-heading font-semibold text-lg text-[#06281F]">Where are you looking?</h3>
                <p className="text-xs text-[#52655F]">Your next home starts somewhere.</p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="p-1.5 rounded-full hover:bg-[#E6F7F2] text-[#52655F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="w-4 h-4 text-[#52655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Search city, area or landmark"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none focus:border-[#006A62]"
              />
            </div>

            {onUseCurrentLocation && (
              <button
                type="button"
                disabled={detectingLocation}
                onClick={async () => {
                  const ok = await onUseCurrentLocation();
                  if (ok) {
                    resetAndClose();
                  }
                }}
                className="w-full mb-3.5 px-4 py-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#D2E7DF] transition cursor-pointer disabled:opacity-60"
              >
                {detectingLocation ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Detecting your location...
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4" />
                    Use my current location
                  </>
                )}
              </button>
            )}

            {currentLocation && (
              <div className="mb-3.5 p-3 rounded-xl border border-[#006A62] bg-[#E6F7F2]">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[#006A62]" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-heading font-semibold text-sm text-[#06281F] truncate">
                          {currentLocation.shortLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white text-[#006A62] text-[10px] font-semibold">
                          {currentLocation.source === 'gps' ? 'Current location' : 'Selected area'}
                        </span>
                      </div>
                      <p className="text-xs text-[#52655F] mt-0.5 leading-snug">
                        {currentLocation.fullAddress}
                      </p>
                    </div>
                  </div>
                  <span className="w-5 h-5 rounded-full bg-[#006A62] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3" />
                  </span>
                </div>
                {currentLocation.source === 'gps' && currentLocation.accuracyMeters > 500 && (
                  <p className="mt-2 pt-2 border-t border-[#D2E7DF] text-[11px] text-amber-800 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Approximate Wi-Fi/device location ({formatAccuracy(currentLocation.accuracyMeters)}) — search your exact area above if needed.
                    </span>
                  </p>
                )}
              </div>
            )}

            <div className="max-h-72 overflow-y-auto pr-0.5 space-y-3">
              {trimmedQuery.length >= 2 && (
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#52655F] mb-2">
                    Matching areas &amp; landmarks
                  </div>
                  {searchingPlaces ? (
                    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-xs text-[#52655F]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#006A62]" />
                      <span>Searching areas...</span>
                    </div>
                  ) : placeResults.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#52655F]">
                      No exact area matches found. Try another landmark or pick a city below.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {placeResults.map((place, idx) => {
                        const formatted = formatPlaceLocation(place);
                        return (
                          <button
                            key={`${place.placeId || place.name}-${idx}`}
                            type="button"
                            onClick={() => {
                              if (onSelectLocation) {
                                onSelectLocation(place);
                              } else if (formatted?.city) {
                                onSelectCity(formatted.city);
                              }
                              resetAndClose();
                            }}
                            className="w-full flex items-start gap-2.5 p-2.5 rounded-xl border border-[#D2E7DF] bg-white hover:bg-[#F3FFF9] hover:border-[#006A62] text-left transition cursor-pointer"
                          >
                            <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[#006A62]" />
                            <div className="min-w-0">
                              <div className="font-heading font-semibold text-xs text-[#06281F] truncate">
                                {place.name || formatted?.shortLabel}
                              </div>
                              <div className="text-[11px] text-[#52655F] leading-snug">
                                {formatted?.fullAddress || place.fullAddress}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#52655F] mb-2">
                  Popular cities
                </div>
                <div className="space-y-2">
                  {filtered.map((city) => {
                    const selected = !currentLocation && city.name.toLowerCase() === currentCity?.toLowerCase();
                    return (
                      <button
                        key={city.name}
                        type="button"
                        onClick={() => {
                          onSelectCity(city.name);
                          resetAndClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                          selected
                            ? 'border-[#006A62] bg-[#E6F7F2]'
                            : 'border-[#D2E7DF] bg-white hover:bg-[#F3FFF9]'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <MapPin className={`w-4 h-4 mt-0.5 shrink-0 ${selected ? 'text-[#006A62]' : 'text-[#52655F]'}`} />
                          <div className="min-w-0">
                            <div className="font-heading font-semibold text-sm text-[#06281F]">
                              {city.name} <span className="font-normal text-xs text-[#52655F]">• {city.state}</span>
                            </div>
                            <div className="text-xs text-[#52655F] truncate">{city.areas}</div>
                          </div>
                        </div>
                        {selected && (
                          <span className="w-5 h-5 rounded-full bg-[#006A62] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
