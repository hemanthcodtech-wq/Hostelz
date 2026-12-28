export function formatAccuracy(meters) {
  const num = Number(meters);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 1000) {
    return `±${(num / 1000).toFixed(1)} km`;
  }
  return `±${Math.round(num)} m`;
}

export function formatPlaceLocation(place) {
  if (!place || typeof place !== 'object') return null;

  const name = String(place.name || '').trim();
  const locality = String(place.locality || '').trim();
  const city = String(place.city || '').trim();
  const state = String(place.state || '').trim();
  const pincode = String(place.pincode || '').trim();

  let shortLabel;
  if (locality && city && locality.toLowerCase() !== city.toLowerCase()) {
    shortLabel = `${locality}, ${city}`;
  } else if (name && city && name.toLowerCase() !== city.toLowerCase()) {
    shortLabel = `${name}, ${city}`;
  } else {
    shortLabel = locality || city || name || 'Your location';
  }

  const statePin = [state, pincode].filter(Boolean).join(' ');
  const candidates = [name, locality, city, statePin].filter(Boolean);
  const kept = [];
  const keptTokens = new Set();
  for (const part of candidates) {
    const lower = part.toLowerCase();
    if (keptTokens.has(lower)) continue;
    kept.push(part);
    keptTokens.add(lower);
    for (const token of part.split(',')) {
      const t = token.trim().toLowerCase();
      if (t) keptTokens.add(t);
    }
  }

  const fullAddress = kept.join(', ') || String(place.fullAddress || '').trim() || shortLabel;

  const rawLat = place.lat ?? place.coordinates?.[1];
  const rawLng = place.lng ?? place.coordinates?.[0];
  const lat = Number.isFinite(Number(rawLat)) ? Number(rawLat) : null;
  const lng = Number.isFinite(Number(rawLng)) ? Number(rawLng) : null;

  return {
    shortLabel,
    fullAddress,
    name,
    locality,
    city: city || locality || '',
    state,
    pincode,
    lat,
    lng,
  };
}

function buildResult(position) {
  const lat = Number(position.coords.latitude.toFixed(6));
  const lng = Number(position.coords.longitude.toFixed(6));
  const rawAcc = Number(position.coords.accuracy);
  const accuracyMeters = Number.isFinite(rawAcc) && rawAcc > 0 ? Math.round(rawAcc) : null;
  return {
    lat,
    lng,
    accuracyMeters,
    isApproximate: accuracyMeters !== null ? accuracyMeters > 500 : false,
  };
}

/**
 * Requests fresh high-accuracy coordinates (never cached: maximumAge=0).
 * Refines via watchPosition so phones lock onto GPS instead of settling
 * for the first coarse cell/Wi-Fi reading.
 */
export function getAccurateCurrentPosition({
  desiredAccuracyMeters = 80,
  maxWaitMs = 5500,
  timeoutMs = 15000,
} = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }

    let settled = false;
    let watchId = null;
    let bestPosition = null;
    let settleTimer = null;
    let hardTimer = null;

    const cleanup = () => {
      if (settleTimer) clearTimeout(settleTimer);
      if (hardTimer) clearTimeout(hardTimer);
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          // ignore clearWatch errors
        }
        watchId = null;
      }
    };

    const finishSuccess = (pos) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(buildResult(pos));
    };

    const finishError = (err) => {
      if (settled) return;
      if (bestPosition) {
        finishSuccess(bestPosition);
        return;
      }
      settled = true;
      cleanup();
      reject(err);
    };

    const startTimerForBest = () => {
      if (settleTimer) return;
      settleTimer = setTimeout(() => {
        if (bestPosition) {
          finishSuccess(bestPosition);
        }
      }, maxWaitMs);
    };

    hardTimer = setTimeout(() => {
      if (bestPosition) {
        finishSuccess(bestPosition);
        return;
      }
      cleanup();
      navigator.geolocation.getCurrentPosition(
        (pos) => finishSuccess(pos),
        (err) => finishError(err),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }
      );
    }, timeoutMs);

    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const acc = Number(pos.coords.accuracy);
          const bestAcc = bestPosition ? Number(bestPosition.coords.accuracy) : Infinity;
          if (!bestPosition || (Number.isFinite(acc) && acc < bestAcc)) {
            bestPosition = pos;
          }
          if (Number.isFinite(acc) && acc <= desiredAccuracyMeters) {
            finishSuccess(pos);
            return;
          }
          startTimerForBest();
        },
        (err) => {
          if (err?.code === 1) {
            // Permission denied — stop immediately
            finishError(err);
            return;
          }
          if (bestPosition) {
            finishSuccess(bestPosition);
            return;
          }
          finishError(err);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs }
      );
    } catch (err) {
      finishError(err);
    }
  });
}
