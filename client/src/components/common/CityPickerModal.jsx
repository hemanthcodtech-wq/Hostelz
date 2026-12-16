import { useState } from 'react';
import { MapPin, Navigation, Search, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const CITIES = [
  { name: 'Hyderabad', state: 'Telangana', areas: 'Kondapur, Hitech City, Madhapur, Gachibowli' },
  { name: 'Visakhapatnam', state: 'Andhra Pradesh', areas: 'MVP Colony, Rushikonda, Dwaraka Nagar' },
  { name: 'Vijayawada', state: 'Andhra Pradesh', areas: 'Benz Circle, Patamata, Gunadala' },
  { name: 'Bengaluru', state: 'Karnataka', areas: 'Koramangala, HSR Layout, Indiranagar' },
  { name: 'Chennai', state: 'Tamil Nadu', areas: 'OMR, Guindy, Velachery' },
  { name: 'Pune', state: 'Maharashtra', areas: 'Hinjewadi, Baner, Viman Nagar' },
];

export default function CityPickerModal({ open, currentCity, onSelectCity, onUseCurrentLocation, onClose }) {
  const [query, setQuery] = useState('');

  const filtered = CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.areas.toLowerCase().includes(query.toLowerCase()) ||
      c.state.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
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
                onClick={onClose}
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
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city, area or landmark"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3FFF9] border border-[#D2E7DF] text-sm text-[#06281F] placeholder:text-[#81958E] focus:outline-none focus:border-[#006A62]"
              />
            </div>

            {onUseCurrentLocation && (
              <button
                type="button"
                onClick={() => {
                  onUseCurrentLocation();
                  onClose();
                }}
                className="w-full mb-3.5 px-4 py-2.5 rounded-full bg-[#E6F7F2] text-[#006A62] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#D2E7DF] transition cursor-pointer"
              >
                <Navigation className="w-4 h-4" />
                Use my current location
              </button>
            )}

            <div className="text-[11px] font-medium uppercase tracking-wider text-[#52655F] mb-2">
              Popular cities
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {filtered.map((city) => {
                const selected = city.name.toLowerCase() === currentCity?.toLowerCase();
                return (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => {
                      onSelectCity(city.name);
                      onClose();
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
