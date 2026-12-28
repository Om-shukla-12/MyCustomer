import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getSetting, setSetting } from '@/lib/settings';

const SETTINGS_KEY = 'businessName';

type BusinessNameContextValue = {
  businessName: string;
  setBusinessName: (name: string) => void;
};

const BusinessNameContext = createContext<BusinessNameContextValue | null>(null);

export function BusinessNameProvider({ children }: { children: ReactNode }) {
  const [businessName, setBusinessNameState] = useState('');

  useEffect(() => {
    let cancelled = false;
    getSetting(SETTINGS_KEY)
      .then((value) => {
        if (!cancelled && value) {
          setBusinessNameState(value);
        }
      })
      .catch((err) => {
        console.warn('Failed to load business name setting:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setBusinessName = useCallback((name: string) => {
    const trimmed = name.trim();
    setBusinessNameState(trimmed);
    setSetting(SETTINGS_KEY, trimmed).catch((err) => {
      console.warn('Failed to save business name setting:', err);
    });
  }, []);

  const value = useMemo(() => ({ businessName, setBusinessName }), [businessName, setBusinessName]);

  return <BusinessNameContext.Provider value={value}>{children}</BusinessNameContext.Provider>;
}

export function useBusinessName(): BusinessNameContextValue {
  const ctx = useContext(BusinessNameContext);
  if (!ctx) throw new Error('useBusinessName must be used within BusinessNameProvider');
  return ctx;
}
