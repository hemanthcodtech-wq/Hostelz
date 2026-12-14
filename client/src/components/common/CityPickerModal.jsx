import { MapPin, Navigation, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const CITIES = [
  { name: 'Hyderabad', state: 'Telangana', areas: 'Kondapur, Hitech City, Madhapur, Gachibowli' },
  { name: 'Bengaluru', state: 'Karnataka', areas: 'Koramangala, HSR Layout, Indiranagar' },
  { name: 'Pune', state: 'Maharashtra', areas: 'Hinjewadi, Baner, Viman Nagar' },
  { name: 'Chennai', state: 'Tamil Nadu', areas: 'OMR, Guindy, Velachery' },
];

export default function CityPickerModal({ open, currentCity, onSelectCity, onUseCurrentLocation, onClose }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#052D3D]/55 backdrop-blur-xs"
          />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading font-bold text-lg text-[#101820]">Select City</h3>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-slate-100 text-[#64748B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {onUseCurrentLocation && (
              <button
                type="button"
                onClick={() => {
                  onUseCurrentLocation();
                  onClose();
                }}
                className="w-full mb-4 px-4 py-3 rounded-2xl bg-[#EAF9F6] text-[#007F80] font-semibold text-sm flex items-center gap-2.5 hover:bg-[#d7f5ef] transition cursor-pointer"
              >
                <Navigation className="w-4 h-4" />
                Use my current location for nearby stays
              </button>
            )}

            <div className="space-y-2">
              {CITIES.map((city) => {
                const selected = city.name.toLowerCase() === currentCity?.toLowerCase();
                return (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => {
                      onSelectCity(city.name);
                      onClose();
                    }}
                    className={`w-full flex items-start gap-3 p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                      selected
                        ? 'border-[#007F80] bg-[#EAF9F6]/70'
                        : 'border-slate-200 hover:border-[#007F80]/50'
                    }`}
                  >
                    <MapPin className={`w-5 h-5 mt-0.5 ${selected ? 'text-[#19B84B]' : 'text-[#64748B]'}`} />
                    <div>
                      <div className="font-heading font-bold text-sm text-[#101820]">
                        {city.name}, <span className="font-normal text-[#64748B]">{city.state}</span>
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">{city.areas}</div>
                    </div>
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
