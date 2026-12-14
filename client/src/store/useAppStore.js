import { create } from 'zustand';
import { appEnv } from '../config/env';

export const useAppStore = create((set) => ({
  city: localStorage.getItem('hz_city') || appEnv.defaultCity,
  drawerOpen: false,
  onboardingDone: localStorage.getItem('hz_onboarding_done') === 'true',
  splashVisible: sessionStorage.getItem('hz_splash_seen') !== 'true',

  setCity: (city) => {
    localStorage.setItem('hz_city', city);
    set({ city });
  },
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  completeOnboarding: () => {
    localStorage.setItem('hz_onboarding_done', 'true');
    sessionStorage.setItem('hz_splash_seen', 'true');
    set({ onboardingDone: true, splashVisible: false });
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
