import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Crosshair, MapPin, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { mapsService } from '../../services/maps.service';
import { formatAccuracy, getAccurateCurrentPosition } from '../../utils/geolocation';
import { isFatalMapboxError, loadMapboxGl } from './loadMapbox';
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
  hideCoordinates = false,
}) {
  const { token, isLoading, defaultCenter } = useMapboxToken();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const mapReadyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNotice, setGpsNotice] = useState(null);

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
    let resizeObserver = null;

    (async () => {
      try {
        const mapboxgl = await loadMapboxGl();
        if (cancelled || !containerRef.current) return;

        if (typeof mapboxgl.supported === 'function' && !mapboxgl.supported()) {
          setMapError('WebGL is disabled or unsupported in this browser.');
          return;
        }

        const startCoords = [initLng, initLat];
        mapInstance = new mapboxgl.Map({
          accessToken: token,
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
          setGpsNotice(null);
          const pos = marker.getLngLat();
          reverseAndEmit(pos.lng, pos.lat);
        });

        mapInstance.on('click', (e) => {
          setGpsNotice(null);
          marker.setLngLat([e.lngLat.lng, e.lngLat.lat]);
          reverseAndEmit(e.lngLat.lng, e.lngLat.lat);
        });

        mapInstance.on('load', () => {
          if (!cancelled) {
            mapReadyRef.current = true;
            setMapError('');
            setMapReady(true);
            mapInstance.resize();
          }
        });
        mapInstance.on('error', (evt) => {
          if (cancelled) return;
          if (isFatalMapboxError(evt)) {
            setMapError('Map authentication failed (check Mapbox token URL restrictions).');
          } else {
            console.warn('Non-fatal Mapbox warning:', evt?.error?.message || evt?.error || evt);
          }
        });

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          resizeObserver = new ResizeObserver(() => {
            try {
              mapInstance?.resize();
            } catch {
              // ignore resize errors during unmount
            }
          });
          resizeObserver.observe(containerRef.current);
        }

        markerRef.current = marker;
        mapRef.current = mapInstance;
      } catch (err) {
        console.warn('Mapbox picker failed to initialize:', err);
        if (!cancelled) setMapError('Interactive map could not be loaded. Please retry.');
      }
    })();

    return () => {
      cancelled = true;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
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
  }, [token, retryKey]);

  useEffect(() => {
    if (!mapReady || !markerRef.current || !mapRef.current) return;
    if (coordLng === null || coordLat === null) return;
    const next = [coordLng, coordLat];
    markerRef.current.setLngLat(next);
    mapRef.current.flyTo({ center: next, zoom: Math.max(mapRef.current.getZoom(), 14), duration: 400 });
  }, [coordLng, coordLat, mapReady]);

  const handleSelectSuggestion = (place) => {
    setSuggestions([]);
    setGpsNotice(null);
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

  const handleUseGps = async () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsNotice(null);
    try {
      const { lat, lng, accuracyMeters, isApproximate } = await getAccurateCurrentPosition();
      setGpsNotice({ accuracyMeters, isApproximate });
      if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
      if (mapRef.current) mapRef.current.flyTo({ center: [lng, lat], zoom: isApproximate ? 13 : 16, duration: 500 });
      await reverseAndEmit(lng, lat);
      if (isApproximate) {
        toast.warning(
          `Your device returned an approximate Wi-Fi location (${formatAccuracy(accuracyMeters)}). Search your exact area (e.g. BN Reddy Nagar) or drag the pin.`
        );
      } else {
        toast.success(`Location pinned${accuracyMeters ? ` (${formatAccuracy(accuracyMeters)})` : ''}`);
      }
    } catch {
      toast.error('Could not fetch GPS location. Please allow location permission or search your area.');
    } finally {
      setGpsLoading(false);
    }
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

      {gpsNotice && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] flex items-start gap-2 ${
            gpsNotice.isApproximate
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-[#E6F7F2] border-[#D2E7DF] text-[#06281F]'
          }`}
        >
          {gpsNotice.isApproximate ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#006A62] shrink-0 mt-0.5" />
          )}
          <span>
            {gpsNotice.isApproximate
              ? `Approximate Wi-Fi/desktop location (${formatAccuracy(gpsNotice.accuracyMeters)}). Laptops lack hardware GPS — please search your exact locality (e.g. BN Reddy Nagar) above or drag the pin onto your building.`
              : `Precise GPS lock acquired${gpsNotice.accuracyMeters ? ` (${formatAccuracy(gpsNotice.accuracyMeters)})` : ''}. Drag the pin slightly if needed.`}
          </span>
        </div>
      )}

      {isLoading ? (
        <div
          style={{ height }}
          className="rounded-xl border border-slate-200 bg-[#F3FFF9] flex items-center justify-center text-xs text-[#52655F]"
        >
          Loading map picker...
        </div>
      ) : !token || mapError ? (
        <div className="space-y-2 p-3 rounded-xl border border-slate-200 bg-[#F3FFF9]">
          {mapError && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              <span>{mapError}</span>
              <button
                type="button"
                onClick={() => {
                  setMapError('');
                  setRetryKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#006A62] hover:underline shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry map
              </button>
            </div>
          )}
          {!hideCoordinates && (
            <div className="grid grid-cols-2 gap-2">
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
          )}
          {hideCoordinates && (
            <p className="text-[11px] text-[#52655F]">
              Search your area above or tap &ldquo;Use my GPS&rdquo; to set the entrance pin automatically.
            </p>
          )}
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
        {!hideCoordinates && (
          <span className="font-mono tabular-nums text-[#06281F]">
            {initLat.toFixed(5)}, {initLng.toFixed(5)}
          </span>
        )}
      </div>
    </div>
  );
}
