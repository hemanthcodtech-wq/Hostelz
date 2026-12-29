import { create } from 'zustand';
import { appEnv } from '../config/env';

function readStoredLocation() {
  try {
    const raw = localStorage.getItem('hz_location');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export const useAppStore = create((set) => ({
  city: localStorage.getItem('hz_city') || appEnv.defaultCity,
  location: readStoredLocation(),
  drawerOpen: false,
  onboardingDone: localStorage.getItem('hz_onboarding_done') === 'true',
  splashVisible: sessionStorage.getItem('hz_splash_seen') !== 'true',

  setCity: (city) => {
    localStorage.setItem('hz_city', city);
    localStorage.removeItem('hz_location');
    set({ city, location: null });
  },
  setDetectedLocation: (loc) => {
    if (!loc || typeof loc !== 'object') {
      localStorage.removeItem('hz_location');
      set({ location: null });
      return;
    }
    localStorage.setItem('hz_location', JSON.stringify(loc));
    if (loc.city && String(loc.city).trim()) {
      const nextCity = String(loc.city).trim();
      localStorage.setItem('hz_city', nextCity);
      set({ location: loc, city: nextCity });
    } else {
      set({ location: loc });
    }
  },
  clearDetectedLocation: () => {
    localStorage.removeItem('hz_location');
    set({ location: null });
  },
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  completeOnboarding: () => {
    localStorage.setItem('hz_onboarding_done', 'true');
    sessionStorage.setItem('hz_splash_seen', 'true');
    set({ onboardingDone: true, splashVisible: false });
  },
  resetOnboarding: () => {
    localStorage.removeItem('hz_onboarding_done');
    sessionStorage.removeItem('hz_splash_seen');
    set({ onboardingDone: false, splashVisible: true });
  },
  dismissSplash: () => {
    sessionStorage.setItem('hz_splash_seen', 'true');
    set({ splashVisible: false });
  },
  showSplashAgain: () => {
    sessionStorage.removeItem('hz_splash_seen');
    set({ splashVisible: true });
  },
}));
