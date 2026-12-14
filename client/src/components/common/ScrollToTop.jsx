import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scrolls immediately to the top of the viewport on route changes,
 * bypassing global CSS smooth scrolling so new screens open cleanly at y = 0.
 */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return null;
}
