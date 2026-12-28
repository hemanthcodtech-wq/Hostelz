import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { formatINR, resolveMediaUrl } from '../../utils/format';
import { formatAccuracy, getAccurateCurrentPosition } from '../../utils/geolocation';
import { isFatalMapboxError, loadMapboxGl } from './loadMapbox';
import { useMapboxToken } from './useMapboxToken';

function getValidCoords(property) {
  const coords = property?.location?.coordinates;
  if (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(Number(coords[0])) &&
    Number.isFinite(Number(coords[1]))
  ) {
    return [Number(coords[0]), Number(coords[1])];
  }
  return null;
}

export default function ExploreMapboxView({
  properties = [],
  selectedPinId,
  onSelectPin,
  onSearchArea,
  onLocateMe,
  userCoords = null,
}) {
  const { token, isLoading, defaultCenter } = useMapboxToken();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const mapboxRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const userMovedRef = useRef(false);
  const skipNextFitRef = useRef(false);
  const mapReadyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const centerLng = Array.isArray(defaultCenter) ? defaultCenter[0] : 78.4867;
  const centerLat = Array.isArray(defaultCenter) ? defaultCenter[1] : 17.385;
  const [mapError, setMapError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState(false);
  const [locating, setLocating] = useState(false);

  const mappableProperties = useMemo(
    () =>
      properties
        .map((p) => ({ property: p, coords: getValidCoords(p) }))
        .filter((item) => Boolean(item.coords)),
    [properties]
  );

  const activeId = selectedPinId || mappableProperties[0]?.property?._id || properties[0]?._id;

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

        mapboxRef.current = mapboxgl;

        mapInstance = new mapboxgl.Map({
          accessToken: token,
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [centerLng, centerLat],
          zoom: 12,
          attributionControl: true,
        });

        mapInstance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

        mapInstance.on('dragstart', () => {
          userMovedRef.current = true;
        });
        mapInstance.on('zoomstart', (e) => {
          if (e?.originalEvent) userMovedRef.current = true;
        });
        mapInstance.on('moveend', () => {
          if (userMovedRef.current) {
            setShowSearchAreaBtn(true);
            userMovedRef.current = false;
          }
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
            setMapError('Map tiles could not be authorized. Please verify your Mapbox token URL restrictions.');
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

        mapRef.current = mapInstance;
      } catch (err) {
        console.warn('Explore map failed to initialize:', err);
        if (!cancelled) {
          setMapError('Interactive map is unavailable right now. Please retry.');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (mapInstance) {
        mapInstance.remove();
      }
      mapRef.current = null;
      mapReadyRef.current = false;
      setMapReady(false);
    };
  }, [token, centerLng, centerLat, retryKey]);

  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    mappableProperties.forEach(({ property: p, coords }) => {
      const isSelected = p._id === activeId;
      const kPrice = `₹${((p.startingRentPaise || 750000) / 100000).toFixed(1).replace(/\.0$/, '')}K`;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'flex flex-col items-center cursor-pointer transition-transform border-0 bg-transparent p-0';
      el.style.zIndex = isSelected ? '20' : '10';
      el.setAttribute('aria-label', `${p.name} — ${formatINR(p.startingRentPaise)} per month`);

      const pill = document.createElement('span');
      pill.className = isSelected
        ? 'h-8 px-3 rounded-xl border shadow-md inline-flex items-center font-semibold text-xs tabular-nums bg-[#06281F] text-[#02D8B4] border-[#06281F] scale-110'
        : 'h-8 px-3 rounded-xl border shadow-md inline-flex items-center font-semibold text-xs tabular-nums bg-white text-[#06281F] border-[#DEE5E1] hover:scale-105';
      pill.textContent = kPrice;

      const tail = document.createElement('span');
      tail.className = isSelected
        ? 'w-2.5 h-2.5 rotate-45 -mt-1.5 bg-[#06281F]'
        : 'w-2.5 h-2.5 rotate-45 -mt-1.5 bg-white border-r border-b border-[#DEE5E1]';

      el.appendChild(pill);
      el.appendChild(tail);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        skipNextFitRef.current = true;
        if (onSelectPin) onSelectPin(p._id);
      });

      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(coords)
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [mappableProperties, activeId, mapReady, onSelectPin]);

  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || !mapReady || mappableProperties.length === 0) return;

    if (skipNextFitRef.current) {
      skipNextFitRef.current = false;
      return;
    }

    if (mappableProperties.length === 1) {
      map.flyTo({ center: mappableProperties[0].coords, zoom: 14, duration: 500 });
      return;
    }

    const bounds = new mapboxgl.LngLatBounds();
    mappableProperties.forEach(({ coords }) => bounds.extend(coords));
    map.fitBounds(bounds, {
      padding: { top: 72, left: 48, right: 48, bottom: 165 },
      maxZoom: 15,
      duration: 500,
    });
  }, [mappableProperties, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedPinId) return;
    const found = mappableProperties.find(({ property }) => property._id === selectedPinId);
    if (found) {
      map.flyTo({ center: found.coords, zoom: Math.max(map.getZoom(), 14), duration: 450 });
    }
  }, [selectedPinId, mappableProperties, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || !mapReady) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (
      userCoords &&
      Number.isFinite(Number(userCoords.lng)) &&
      Number.isFinite(Number(userCoords.lat))
    ) {
      const el = document.createElement('div');
      el.className = 'w-9 h-9 rounded-full bg-[#02D8B4]/30 flex items-center justify-center';
      const dot = document.createElement('div');
      dot.className = 'w-3.5 h-3.5 rounded-full bg-[#006A62] border-2 border-white shadow';
      el.appendChild(dot);

      userMarkerRef.current = new mapboxgl.Marker({ element: el })
        .setLngLat([Number(userCoords.lng), Number(userCoords.lat)])
        .addTo(map);
    }
  }, [userCoords, mapReady]);

  const handleSearchThisArea = () => {
    const map = mapRef.current;
    if (!map || !onSearchArea) return;
    const bounds = map.getBounds();
    setShowSearchAreaBtn(false);
    onSearchArea({
      swLng: Number(bounds.getWest().toFixed(6)),
      swLat: Number(bounds.getSouth().toFixed(6)),
      neLng: Number(bounds.getEast().toFixed(6)),
      neLat: Number(bounds.getNorth().toFixed(6)),
    });
  };

  const handleNearMe = async () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    try {
      const { lat, lng, accuracyMeters, isApproximate } = await getAccurateCurrentPosition();
      setShowSearchAreaBtn(false);
      if (mapRef.current) {
        mapRef.current.flyTo({ center: [lng, lat], zoom: isApproximate ? 12.5 : 14.5, duration: 600 });
      }
      if (onLocateMe) onLocateMe({ lat, lng, accuracyMeters, isApproximate });
      if (isApproximate) {
        toast.warning(
          `Approximate device location (${formatAccuracy(accuracyMeters)}). Search your exact area (e.g. BN Reddy Nagar) if needed.`
        );
      } else {
        toast.success(`Showing stays near your location${accuracyMeters ? ` (${formatAccuracy(accuracyMeters)})` : ''}`);
      }
    } catch {
      toast.error('Could not access your location. Please allow location permission.');
    } finally {
      setLocating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-[540px] w-full rounded-3xl border border-[#DEE5E1] bg-[#F3FFF9] flex items-center justify-center text-sm text-[#52655F]">
        Loading interactive map...
      </div>
    );
  }

  if (!token || mapError) {
    return (
      <div className="h-[540px] w-full rounded-3xl border border-[#DEE5E1] bg-[#F3FFF9] flex flex-col items-center justify-center p-6 text-center gap-3">
        <MapPin className="w-8 h-8 text-[#006A62]" />
        <p className="font-heading font-semibold text-base text-[#06281F]">
          {mapError || 'Interactive map is not configured yet'}
        </p>
        <p className="text-xs text-[#52655F] max-w-sm">
          {mapError || 'Add a public Mapbox token (pk.*) to enable live map exploration.'}
        </p>
        {token && mapError && (
          <button
            type="button"
            onClick={() => {
              setMapError('');
              setRetryKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#06281F] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry map
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-[540px] w-full rounded-3xl border border-[#DEE5E1] overflow-hidden bg-[#F8FAF9] shadow-sm">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Count Chip */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="bg-white/95 backdrop-blur border border-[#DEE5E1] rounded-full px-3.5 py-2 shadow-sm">
          <span className="font-semibold text-xs text-[#06281F] tabular-nums">
            {properties.length} {properties.length === 1 ? 'stay' : 'stays'} in this area
          </span>
        </div>
      </div>

      {/* Search This Area Pill */}
      {showSearchAreaBtn && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={handleSearchThisArea}
            className="h-10 px-4 rounded-full bg-white border border-[#DEE5E1] shadow-md inline-flex items-center gap-1.5 text-xs font-semibold text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer"
          >
            <span>Search this area</span>
          </button>
        </div>
      )}

      {/* Near Me Button */}
      <div className="absolute top-4 right-4 z-20">
        <button
          type="button"
          aria-label="Center map near me"
          disabled={locating}
          onClick={handleNearMe}
          className="w-11 h-11 rounded-full bg-white border border-[#DEE5E1] shadow-md flex items-center justify-center text-[#006A62] hover:bg-[#E6F7F2] cursor-pointer disabled:opacity-60"
        >
          <Navigation className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Horizontal Carousel */}
      {properties.length > 0 && (
        <div className="absolute bottom-4 left-0 right-0 z-20 flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory px-4 pb-1">
          {properties.map((p) => {
            const isSelected = p._id === activeId;
            const img = resolveMediaUrl(p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url);
            return (
              <article
                key={p._id}
                onClick={() => {
                  if (onSelectPin) onSelectPin(p._id);
                }}
                className={`w-[300px] shrink-0 snap-center bg-white rounded-3xl p-3 shadow-md flex gap-3 relative cursor-pointer ${
                  isSelected ? 'border-2 border-[#06281F]' : 'border border-[#DEE5E1]'
                }`}
              >
                <Link
                  to={`/properties/${p.slug || p._id}`}
                  className="w-24 h-24 rounded-2xl overflow-hidden bg-[#E6F7F2] shrink-0 block"
                >
                  <img src={img} alt={p.name} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-medium">
                      {p.propertyType || 'Hostel'}
                    </span>
                    {p.isVerified && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#E6F7F2] text-[#006A62] text-[10px] font-medium">
                        Verified
                      </span>
                    )}
                  </div>
                  <Link to={`/properties/${p.slug || p._id}`} className="block mt-1">
                    <h3 className="font-headline font-semibold text-sm text-[#06281F] truncate">
                      {p.name}
                    </h3>
                  </Link>
                  <p className="inline-flex items-center gap-1 text-xs text-[#52655F] truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#006A62]" />
                    <span className="truncate">{p.locality}</span>
                  </p>
                  <p className="flex items-baseline gap-1">
                    <span className="font-bold text-sm text-[#06281F] tabular-nums">
                      {formatINR(p.startingRentPaise)}
                    </span>
                    <span className="text-[11px] text-[#52655F]">/month</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
