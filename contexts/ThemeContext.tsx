import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import { getSetting, setSetting, type ThemeMode } from '@/lib/settings';

type ThemeContextValue = {
  scheme: ThemeMode;
  setScheme: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [scheme, setSchemeState] = useState<ThemeMode>(systemScheme === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    let cancelled = false;
    getSetting('theme')
      .then((value) => {
        if (!cancelled && (value === 'light' || value === 'dark')) {
          setSchemeState(value);
        }
      })
      .catch((err) => {
        console.warn('Failed to load theme setting:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setScheme = useCallback((mode: ThemeMode) => {
    setSchemeState(mode);
    setSetting('theme', mode).catch((err) => {
      console.warn('Failed to save theme setting:', err);
    });
  }, []);

  const value = useMemo(() => ({ scheme, setScheme }), [scheme, setScheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeMode(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeMode must be used within ThemeProvider');
  return ctx;
}

export function useOptionalThemeMode(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
