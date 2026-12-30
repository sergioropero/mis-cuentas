import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { readPreference, writePreference } from './localPreference';

const THEMES = ['dark', 'light', 'auto'] as const;
export type Theme = (typeof THEMES)[number];
interface Preferences {
  theme: Theme;
  amountsHidden: boolean;
}
interface PreferencesContextValue extends Preferences {
  change: (changes: Partial<Preferences>) => void;
}

const STORAGE_KEY = 'preferences';
const DEFAULTS: Preferences = { theme: 'dark', amountsHidden: false };
const STATUS_BAR_COLORS = { dark: '#1e1d25', light: '#f7f6fa' };
const PreferencesContext = createContext<PreferencesContextValue>({ ...DEFAULTS, change: () => {} });

function loadPreferences(): Preferences {
  try {
    const saved = JSON.parse(readPreference(STORAGE_KEY) || '{}') as Partial<Preferences>;
    return { theme: THEMES.find((theme) => theme === saved.theme) ?? DEFAULTS.theme, amountsHidden: saved.amountsHidden === true };
  } catch {
    return DEFAULTS;
  }
}

function useTheme(theme: Theme): void {
  useEffect(() => {
    const prefersLight = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const systemTheme = prefersLight.matches ? 'light' : 'dark';
      const applied = theme === 'auto' ? systemTheme : theme;
      document.documentElement.dataset.theme = applied;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', STATUS_BAR_COLORS[applied]);
    };
    apply();
    prefersLight.addEventListener('change', apply);
    return () => prefersLight.removeEventListener('change', apply);
  }, [theme]);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(loadPreferences);
  useEffect(() => writePreference(STORAGE_KEY, JSON.stringify(preferences)), [preferences]);
  useTheme(preferences.theme);
  const value = useMemo(
    () => ({ ...preferences, change: (changes: Partial<Preferences>) => setPreferences((current) => ({ ...current, ...changes })) }),
    [preferences],
  );
  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export const usePreferences = () => useContext(PreferencesContext);
