import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en/translation.json';
import hi from './locales/hi/translation.json';
import bn from './locales/bn/translation.json';
import te from './locales/te/translation.json';
import mr from './locales/mr/translation.json';
import ta from './locales/ta/translation.json';
import ur from './locales/ur/translation.json';
import gu from './locales/gu/translation.json';
import kn from './locales/kn/translation.json';
import ml from './locales/ml/translation.json';
import orLang from './locales/or/translation.json';
import pa from './locales/pa/translation.json';
import asLang from './locales/as/translation.json';
import mai from './locales/mai/translation.json';
import sa from './locales/sa/translation.json';
import ks from './locales/ks/translation.json';
import kok from './locales/kok/translation.json';
import ne from './locales/ne/translation.json';
import sd from './locales/sd/translation.json';
import doi from './locales/doi/translation.json';
import mni from './locales/mni/translation.json';
import sat from './locales/sat/translation.json';

export const LANGUAGE_STORAGE_KEY = 'sajhasupply-language';
const LEGACY_STORAGE_KEY = 'sajha_language';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', englishName: 'English', nativeName: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', shortLabel: 'हि', dir: 'ltr' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', shortLabel: 'বা', dir: 'ltr' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', shortLabel: 'తె', dir: 'ltr' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', shortLabel: 'म', dir: 'ltr' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', shortLabel: 'த', dir: 'ltr' },
  { code: 'ur', englishName: 'Urdu', nativeName: 'اردو', shortLabel: 'ار', dir: 'rtl' },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', shortLabel: 'ગુ', dir: 'ltr' },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', shortLabel: 'ಕ', dir: 'ltr' },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', shortLabel: 'മ', dir: 'ltr' },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', shortLabel: 'ଓ', dir: 'ltr' },
  { code: 'pa', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', shortLabel: 'ਪੰ', dir: 'ltr' },
  { code: 'as', englishName: 'Assamese', nativeName: 'অসমীয়া', shortLabel: 'অ', dir: 'ltr' },
  { code: 'mai', englishName: 'Maithili', nativeName: 'मैथिली', shortLabel: 'मै', dir: 'ltr' },
  { code: 'sa', englishName: 'Sanskrit', nativeName: 'संस्कृतम्', shortLabel: 'सं', dir: 'ltr' },
  { code: 'ks', englishName: 'Kashmiri', nativeName: 'कॉशुर / کٲشُر', shortLabel: 'कॉ', dir: 'ltr' },
  { code: 'kok', englishName: 'Konkani', nativeName: 'कोंकणी', shortLabel: 'कों', dir: 'ltr' },
  { code: 'ne', englishName: 'Nepali', nativeName: 'नेपाली', shortLabel: 'ने', dir: 'ltr' },
  { code: 'sd', englishName: 'Sindhi', nativeName: 'سنڌي', shortLabel: 'سن', dir: 'rtl' },
  { code: 'doi', englishName: 'Dogri', nativeName: 'डोगरी', shortLabel: 'डो', dir: 'ltr' },
  { code: 'mni', englishName: 'Manipuri', nativeName: 'মৈতৈলোন্', shortLabel: 'মৈ', dir: 'ltr' },
  { code: 'sat', englishName: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', shortLabel: 'ᱥᱟ', dir: 'ltr' },
];

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isSupportedLanguage(code) {
  return SUPPORTED_CODES.has(code);
}

export function getLanguageMeta(code) {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}

const saved = (() => {
  try {
    const val = localStorage.getItem(LANGUAGE_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    return isSupportedLanguage(val) ? val : 'en';
  } catch {
    return 'en';
  }
})();

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  bn: { translation: bn },
  te: { translation: te },
  mr: { translation: mr },
  ta: { translation: ta },
  ur: { translation: ur },
  gu: { translation: gu },
  kn: { translation: kn },
  ml: { translation: ml },
  or: { translation: orLang },
  pa: { translation: pa },
  as: { translation: asLang },
  mai: { translation: mai },
  sa: { translation: sa },
  ks: { translation: ks },
  kok: { translation: kok },
  ne: { translation: ne },
  sd: { translation: sd },
  doi: { translation: doi },
  mni: { translation: mni },
  sat: { translation: sat },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: saved,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

function applyDocumentDirection(lang) {
  if (typeof document === 'undefined') return;
  const meta = getLanguageMeta(lang);
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir || 'ltr';
}

applyDocumentDirection(saved);

export function setAppLanguage(lang) {
  const safe = isSupportedLanguage(lang) ? lang : 'en';
  i18n.changeLanguage(safe);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, safe);
    localStorage.setItem(LEGACY_STORAGE_KEY, safe);
  } catch {
    // Ignore storage quota errors
  }
  applyDocumentDirection(safe);
  return safe;
}

export default i18n;
