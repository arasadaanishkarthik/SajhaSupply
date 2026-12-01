import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, getLanguageMeta, isSupportedLanguage, setAppLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';

export default function LanguageSelector({ compact = false }) {
  const { t, i18n } = useTranslation();
  const { currentUser, authMode, updateProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const currentLang = isSupportedLanguage(i18n.language) ? i18n.language : 'en';
  const currentMeta = getLanguageMeta(currentLang);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [open]);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (lang) =>
        lang.nativeName.toLowerCase().includes(q) ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (code) => {
    const nextLang = setAppLanguage(code);
    setOpen(false);
    if (currentUser && authMode === 'supabase' && !currentUser.isLocalDemo) {
      updateProfile({ preferredLanguage: nextLang }).catch(() => {});
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label={t('common.language')}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 bg-white/80 hover:bg-white border border-white/90 rounded-xl px-2.5 py-1.5 shadow-xs text-xs font-semibold text-[#17251F] transition-colors cursor-pointer"
      >
        <Globe className="w-3.5 h-3.5 text-forest-600 shrink-0" />
        <span className="truncate max-w-[110px] sm:max-w-[140px]">
          {compact ? `${currentMeta.shortLabel} · ${currentMeta.nativeName}` : currentMeta.nativeName}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('common.language')}
          className="absolute right-0 mt-2 w-72 max-w-[88vw] bg-white rounded-2xl shadow-2xl border border-gray-200 z-[120] overflow-hidden"
        >
          <div className="p-2 border-b border-gray-100 bg-gray-50/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('common.searchLanguage', 'Search language...')}
                aria-label={t('common.searchLanguage', 'Search language...')}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-forest-500/30 focus:border-forest-500 text-gray-900"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
            {filteredLanguages.length === 0 ? (
              <div className="py-4 text-center text-xs text-gray-500">
                {t('common.noData')}
              </div>
            ) : (
              filteredLanguages.map((lang) => {
                const selected = lang.code === currentLang;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(lang.code)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                      selected
                        ? 'bg-forest-50 text-forest-800 font-bold'
                        : 'text-gray-700 hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm leading-tight truncate">{lang.nativeName}</span>
                      <span className="text-[11px] text-gray-500 truncate">
                        {lang.englishName} ({lang.code})
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-forest-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
