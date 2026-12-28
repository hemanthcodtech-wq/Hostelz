let cachedPromise = null;

/**
 * Loads Mapbox GL JS CSP build paired with a real same-origin ES module worker
 * so browsers avoid blob: workers and reliably send Referer headers to Mapbox
 * for URL-restricted public tokens.
 */
export function loadMapboxGl() {
  if (!cachedPromise) {
    cachedPromise = Promise.all([
      import('mapbox-gl/dist/mapbox-gl-csp.js'),
      import('mapbox-gl/dist/mapbox-gl-csp-worker.js?worker'),
      import('mapbox-gl/dist/mapbox-gl.css'),
    ])
      .then(([mapboxMod, workerMod]) => {
        const mapboxgl = mapboxMod.default || mapboxMod;
        const WorkerCtor = workerMod.default || workerMod;
        if (WorkerCtor) {
          mapboxgl.workerClass = WorkerCtor;
        }
        return mapboxgl;
      })
      .catch((err) => {
        cachedPromise = null;
        throw err;
      });
  }
  return cachedPromise;
}

export function isFatalMapboxError(evt) {
  const status = evt?.error?.status ?? evt?.status;
  return status === 401 || status === 403;
}
