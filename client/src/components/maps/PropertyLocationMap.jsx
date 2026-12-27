import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { mapsService } from '../../services/maps.service';
import { useMapboxToken } from './useMapboxToken';

const DEFAULT_CENTER = [78.4867, 17.385];
const ROUTE_SOURCE_ID = 'hz-directions-route';
const ROUTE_LAYER_ID = 'hz-directions-route-line';

export default function PropertyLocationMap({ property }) {
  const { token, isLoading } = useMapboxToken();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const mapboxRef = useRef(null);
  const markerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const mapReadyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [checkingEta, setCheckingEta] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);
  const [profile, setProfile] = useState('driving');

  const coords = useMemo(() => {
    const raw = property?.location?.coordinates;
    if (
      Array.isArray(raw) &&
      raw.length === 2 &&
      Number.isFinite(Number(raw[0])) &&
      Number.isFinite(Number(raw[1]))
    ) {
      return [Number(raw[0]), Number(raw[1])];
    }
    return DEFAULT_CENTER;
  }, [property]);

  const [lng, lat] = coords;
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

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
        mapboxRef.current = mapboxgl;

        mapInstance = new mapboxgl.Map({
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: coords,
          zoom: 15,
        });

        mapInstance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

        const el = document.createElement('div');
        el.className = 'w-9 h-9 rounded-full bg-[#06281F] border-2 border-white shadow-lg flex items-center justify-center';
        const inner = document.createElement('div');
        inner.className = 'w-3 h-3 rounded-full bg-[#02D8B4]';
        el.appendChild(inner);

        markerRef.current = new mapboxgl.Marker({ element: el })
          .setLngLat(coords)
          .addTo(mapInstance);

        mapInstance.on('load', () => {
          if (!cancelled) {
            mapReadyRef.current = true;
            setMapReady(true);
          }
        });
        mapInstance.on('error', () => {
          if (!cancelled && !mapReadyRef.current) setMapError('Map preview could not be loaded.');
        });

        mapRef.current = mapInstance;
      } catch {
        if (!cancelled) setMapError('Interactive map is unavailable on this browser.');
      }
    })();

    return () => {
      cancelled = true;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (mapInstance) mapInstance.remove();
      mapRef.current = null;
      mapReadyRef.current = false;
      setMapReady(false);
    };
  }, [token, coords]);

  const drawRoute = (fromLng, fromLat, route) => {
    const map = mapRef.current;
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || !route?.geometry) return;

    const geojson = {
      type: 'Feature',
      geometry: route.geometry,
      properties: {},
    };

    if (map.getSource(ROUTE_SOURCE_ID)) {
      map.getSource(ROUTE_SOURCE_ID).setData(geojson);
    } else {
      map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data: geojson });
      map.addLayer({
        id: ROUTE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#006A62', 'line-width': 4, 'line-opacity': 0.9 },
      });
    }

    if (userMarkerRef.current) userMarkerRef.current.remove();
    const el = document.createElement('div');
    el.className = 'w-4 h-4 rounded-full bg-[#02D8B4] border-2 border-white shadow';
    userMarkerRef.current = new mapboxgl.Marker({ element: el })
      .setLngLat([fromLng, fromLat])
      .addTo(map);

    const bounds = new mapboxgl.LngLatBounds();
    bounds.extend([fromLng, fromLat]);
    bounds.extend(coords);
    route.geometry.coordinates.forEach((c) => bounds.extend(c));
    map.fitBounds(bounds, { padding: 48, duration: 500 });
  };

  const handleCheckTravelTime = (selectedProfile = profile) => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setCheckingEta(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const fromLat = Number(pos.coords.latitude.toFixed(6));
        const fromLng = Number(pos.coords.longitude.toFixed(6));
        try {
          const route = await mapsService.getDirections({
            fromLat,
            fromLng,
            toLat: lat,
            toLng: lng,
            profile: selectedProfile,
          });
          if (!route) {
            toast.error('No route found from your current location.');
          } else {
            setRouteInfo(route);
            setProfile(selectedProfile);
            drawRoute(fromLng, fromLat, route);
          }
        } catch {
          toast.error('Could not fetch travel time right now.');
        } finally {
          setCheckingEta(false);
        }
      },
      () => {
        setCheckingEta(false);
        toast.error('Please allow location access to calculate travel time.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-[#006A62] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#06281F]">{property?.addressLine}</p>
            <p className="text-xs text-[#52655F]">
              {[property?.locality, property?.city, property?.pincode].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 rounded-full border border-[#D2E7DF] bg-white hover:bg-[#F3FFF9] text-xs font-semibold text-[#006A62] inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {isLoading ? (
        <div className="h-[280px] sm:h-[320px] rounded-2xl border border-[#DEE5E1] bg-[#F3FFF9] flex items-center justify-center text-xs text-[#52655F]">
          Loading location map...
        </div>
      ) : !token || mapError ? (
        <div className="h-[160px] rounded-2xl border border-[#DEE5E1] bg-[#F3FFF9] flex flex-col items-center justify-center gap-2 p-4 text-center">
          <MapPin className="w-6 h-6 text-[#006A62]" />
          <p className="text-xs text-[#52655F]">
            {mapError || 'Map preview unavailable — use Google Maps for directions.'}
          </p>
        </div>
      ) : (
        <div className="relative h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-[#DEE5E1] bg-[#F8FAF9]">
          <div ref={containerRef} className="w-full h-full" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={checkingEta}
            onClick={() => handleCheckTravelTime('driving')}
            className="px-3.5 py-2 rounded-full bg-[#E6F7F2] border border-[#D2E7DF] hover:bg-[#D2E7DF] text-xs font-semibold text-[#06281F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Navigation className="w-3.5 h-3.5 text-[#006A62]" />
            <span>{checkingEta ? 'Calculating...' : 'Check travel time from my location'}</span>
          </button>
          {routeInfo && (
            <div className="inline-flex rounded-full border border-[#D2E7DF] overflow-hidden text-[11px] font-semibold">
              {['driving', 'walking'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={checkingEta}
                  onClick={() => handleCheckTravelTime(mode)}
                  className={`px-3 py-1.5 capitalize cursor-pointer ${
                    profile === mode ? 'bg-[#06281F] text-[#02D8B4]' : 'bg-white text-[#52655F]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          )}
        </div>

        {routeInfo && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#06281F] text-white text-xs font-semibold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#02D8B4]" />
            <span>{routeInfo.durationMinutes} min</span>
            <span className="text-[#ABCEC0]">· {routeInfo.distanceKm} km</span>
          </div>
        )}
      </div>
    </div>
  );
}
