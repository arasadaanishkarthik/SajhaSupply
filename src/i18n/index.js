import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import te from './te.json';
import hi from './hi.json';

export const LANGUAGE_STORAGE_KEY = 'sajha_language';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', nativeName: 'English', shortLabel: 'EN' },
  { code: 'te', nativeName: 'తెలుగు', shortLabel: 'తె' },
  { code: 'hi', nativeName: 'हिन्दी', shortLabel: 'हि' },
];

const saved = (() => {
  try {
    const val = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return ['en', 'te', 'hi'].includes(val) ? val : 'en';
  } catch {
    return 'en';
  }
})();

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      te: { translation: te },
      hi: { translation: hi },
    },
    lng: saved,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

if (typeof document !== 'undefined') {
  document.documentElement.lang = saved;
}

export function setAppLanguage(lang) {
  const safe = ['en', 'te', 'hi'].includes(lang) ? lang : 'en';
  i18n.changeLanguage(safe);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, safe);
  } catch {
    // Ignore storage quota errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = safe;
  }
  return safe;
}

export default i18n;
