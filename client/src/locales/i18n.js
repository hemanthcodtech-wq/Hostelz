import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { appEnv } from '../config/env';
import en from './en';
import hi from './hi';
import te from './te';

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  te: { translation: te },
};

const savedLang =
  typeof window !== 'undefined' && typeof localStorage !== 'undefined'
    ? localStorage.getItem('hz_lang')
    : null;

i18n.use(initReactI18next).init({
  resources,
  lng: savedLang || appEnv.defaultLanguage || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
