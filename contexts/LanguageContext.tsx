import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getSetting, setSetting, type LanguageCode } from '@/lib/settings';
import { translations, type TranslationKey } from '@/lib/translations';

type LanguageContextValue = {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string>) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>('en');

  useEffect(() => {
    let cancelled = false;
    getSetting('language')
      .then((value) => {
        if (!cancelled && (value === 'en' || value === 'gu')) {
          setLangState(value);
        }
      })
      .catch((err) => {
        console.warn('Failed to load language setting:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLang = useCallback((value: LanguageCode) => {
    setLangState(value);
    setSetting('language', value).catch((err) => {
      console.warn('Failed to save language setting:', err);
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string>): string => {
      let str = translations[lang][key] ?? translations.en[key] ?? key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          str = str.replaceAll(`{{${name}}}`, String(value));
        }
      }
      return str;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
