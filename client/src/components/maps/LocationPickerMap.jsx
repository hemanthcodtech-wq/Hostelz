import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin, Search } from 'lucide-react';
import { toast } from 'sonner';
import { mapsService } from '../../services/maps.service';
import { useMapboxToken } from './useMapboxToken';

const DEFAULT_CENTER = [78.4867, 17.385];

function isValidCoords(coords) {
  return (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(Number(coords[0])) &&
    Number.isFinite(Number(coords[1]))
  );
}

export default function LocationPickerMap({
  coordinates,
  onCoordinatesChange,
  onPlaceSelected,
  height = 240,
}) {
  const { token, isLoading, defaultCenter } = useMapboxToken();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const mapReadyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const hasCoords = isValidCoords(coordinates);
  const coordLng = hasCoords ? Number(coordinates[0]) : null;
  const coordLat = hasCoords ? Number(coordinates[1]) : null;
  const initLng = hasCoords ? coordLng : (defaultCenter || DEFAULT_CENTER)[0];
  const initLat = hasCoords ? coordLat : (defaultCenter || DEFAULT_CENTER)[1];

  const emitRef = useRef({ onCoordinatesChange, onPlaceSelected });
  useEffect(() => {
    emitRef.current = { onCoordinatesChange, onPlaceSelected };
  });

  const reverseAndEmit = async (lng, lat) => {
    const cleanCoords = [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
    if (emitRef.current.onCoordinatesChange) emitRef.current.onCoordinatesChange(cleanCoords);
    try {
      const place = await mapsService.reverseGeocode(cleanCoords[1], cleanCoords[0]);
      if (place && emitRef.current.onPlaceSelected) {
        emitRef.current.onPlaceSelected({
          addressLine: place.fullAddress || place.name || '',
          locality: place.locality || '',
          city: place.city || '',
          pincode: place.pincode || '',
          coordinates: cleanCoords,
        });
      }
    } catch {
      // Keep coordinates even if reverse geocode fails
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return undefined;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await mapsService.searchPlaces(trimmed, {
          lng: initLng,
          lat: initLat,
          limit: 5,
        });
        setSuggestions(results);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, initLng, initLat]);

  useEffect(() => {
    if (!token || !containerRef.current) return undefined;

    let cancelled = false;
    let mapInstance = null;

    (async () => {
      try {
        const mapboxMod = await import('mapbox-gl');
        await import('mapbox-gl/dist/mapbox-gl.css');
        if (cancelled || !containerRef.current) return;

        const mapboxgl = mapboxMod.default || mapboxMod;
        mapboxgl.accessToken = token;

        const startCoords = [initLng, initLat];
        mapInstance = new mapboxgl.Map({
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: startCoords,
          zoom: hasCoords ? 15 : 12,
        });

        mapInstance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

        const marker = new mapboxgl.Marker({ color: '#006A62', draggable: true })
          .setLngLat(startCoords)
          .addTo(mapInstance);

        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          reverseAndEmit(pos.lng, pos.lat);
        });

        mapInstance.on('click', (e) => {
          marker.setLngLat([e.lngLat.lng, e.lngLat.lat]);
          reverseAndEmit(e.lngLat.lng, e.lngLat.lat);
        });

        mapInstance.on('load', () => {
          if (!cancelled) {
            mapReadyRef.current = true;
            setMapReady(true);
          }
        });
        mapInstance.on('error', () => {
          if (!cancelled && !mapReadyRef.current) setMapError('Map preview unavailable.');
        });

        markerRef.current = marker;
        mapRef.current = mapInstance;
      } catch {
        if (!cancelled) setMapError('Interactive map is unavailable.');
      }
    })();

    return () => {
      cancelled = true;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapInstance) mapInstance.remove();
      mapRef.current = null;
      mapReadyRef.current = false;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!mapReady || !markerRef.current || !mapRef.current) return;
    if (coordLng === null || coordLat === null) return;
    const next = [coordLng, coordLat];
    markerRef.current.setLngLat(next);
    mapRef.current.flyTo({ center: next, zoom: Math.max(mapRef.current.getZoom(), 14), duration: 400 });
  }, [coordLng, coordLat, mapReady]);

  const handleSelectSuggestion = (place) => {
    setSuggestions([]);
    setQuery(place.fullAddress || place.name || '');
    const coords = [Number(place.lng.toFixed(6)), Number(place.lat.toFixed(6))];
    if (onCoordinatesChange) onCoordinatesChange(coords);
    if (onPlaceSelected) {
      onPlaceSelected({
        addressLine: place.fullAddress || place.name || '',
        locality: place.locality || '',
        city: place.city || '',
        pincode: place.pincode || '',
        coordinates: coords,
      });
    }
    if (markerRef.current) markerRef.current.setLngLat(coords);
    if (mapRef.current) mapRef.current.flyTo({ center: coords, zoom: 15, duration: 500 });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
        if (mapRef.current) mapRef.current.flyTo({ center: [lng, lat], zoom: 15, duration: 500 });
        reverseAndEmit(lng, lat);
      },
      () => {
        setGpsLoading(false);
        toast.error('Could not fetch GPS location.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#52655F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              if (nextVal.trim().length < 2) setSuggestions([]);
            }}
            placeholder="Search street, landmark, or area..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#06281F] focus:outline-none focus:border-[#006A62]"
          />
          {(suggestions.length > 0 || searching) && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-52 overflow-y-auto">
              {searching && (
                <div className="px-3 py-2 text-[11px] text-[#64748B]">Searching places...</div>
              )}
              {suggestions.map((place, idx) => (
                <button
                  key={`${place.placeId}-${idx}`}
                  type="button"
                  onClick={() => handleSelectSuggestion(place)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#F3FFF9] flex items-start gap-2 border-b border-slate-100 last:border-b-0 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#006A62] shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    <span className="block font-semibold text-[#06281F] truncate">{place.name}</span>
                    <span className="block text-[11px] text-[#52655F] truncate">{place.fullAddress}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          disabled={gpsLoading}
          onClick={handleUseGps}
          className="px-3 py-2 rounded-xl border border-[#D2E7DF] bg-[#F3FFF9] hover:bg-[#E6F7F2] text-xs font-semibold text-[#006A62] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{gpsLoading ? 'Locating...' : 'Use my GPS'}</span>
        </button>
      </div>

      {isLoading ? (
        <div
          style={{ height }}
          className="rounded-xl border border-slate-200 bg-[#F3FFF9] flex items-center justify-center text-xs text-[#52655F]"
        >
          Loading map picker...
        </div>
      ) : !token || mapError ? (
        <div className="grid grid-cols-2 gap-2 p-3 rounded-xl border border-slate-200 bg-[#F3FFF9]">
          <label className="block text-[11px]">
            <span className="text-[#52655F] font-medium">Latitude</span>
            <input
              type="number"
              step="any"
              value={isValidCoords(coordinates) ? coordinates[1] : ''}
              onChange={(e) => {
                const nextLat = Number(e.target.value);
                const curLng = isValidCoords(coordinates) ? Number(coordinates[0]) : DEFAULT_CENTER[0];
                if (Number.isFinite(nextLat) && onCoordinatesChange) onCoordinatesChange([curLng, nextLat]);
              }}
              placeholder="17.4486"
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </label>
          <label className="block text-[11px]">
            <span className="text-[#52655F] font-medium">Longitude</span>
            <input
              type="number"
              step="any"
              value={isValidCoords(coordinates) ? coordinates[0] : ''}
              onChange={(e) => {
                const nextLng = Number(e.target.value);
                const curLat = isValidCoords(coordinates) ? Number(coordinates[1]) : DEFAULT_CENTER[1];
                if (Number.isFinite(nextLng) && onCoordinatesChange) onCoordinatesChange([nextLng, curLat]);
              }}
              placeholder="78.3827"
              className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </label>
        </div>
      ) : (
        <div
          style={{ height }}
          className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#F8FAF9]"
        >
          <div ref={containerRef} className="w-full h-full" />
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] text-[#52655F]">
        <span>Click the map or drag the pin to set the exact entrance location.</span>
        <span className="font-mono tabular-nums text-[#06281F]">
          {activeCoords[1].toFixed(5)}, {activeCoords[0].toFixed(5)}
        </span>
      </div>
    </div>
  );
}
