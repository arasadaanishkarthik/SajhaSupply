import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, setAppLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';

export default function LanguageSelector({ compact = false }) {
  const { i18n } = useTranslation();
  const { currentUser, authMode, updateProfile } = useAuth();
  const currentLang = ['en', 'te', 'hi'].includes(i18n.language) ? i18n.language : 'en';

  const handleChange = async (e) => {
    const nextLang = setAppLanguage(e.target.value);
    if (currentUser && authMode === 'supabase' && !currentUser.isLocalDemo) {
      updateProfile({ preferredLanguage: nextLang }).catch(() => {});
    }
  };

  return (
    <label className="inline-flex items-center gap-1.5 bg-white/75 hover:bg-white border border-white/90 rounded-xl px-2.5 py-1.5 shadow-xs text-xs font-semibold text-[#17251F] cursor-pointer">
      <Globe className="w-3.5 h-3.5 text-forest-600 shrink-0" />
      <select
        aria-label="Language"
        value={currentLang}
        onChange={handleChange}
        className="bg-transparent focus:outline-none cursor-pointer text-xs font-semibold"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {compact ? `${lang.shortLabel} · ${lang.nativeName}` : lang.nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}
