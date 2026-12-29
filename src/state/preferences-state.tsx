import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Uniwind } from 'uniwind';

export type ThemePreference = 'system' | 'light' | 'dark';

type PreferencesContextValue = {
  theme: ThemePreference;
  ready: boolean;
  error: string;
  setTheme: (theme: ThemePreference) => Promise<void>;
};

const THEME_PREFERENCE_KEY = 'bge.player.theme.preference';
const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function isCustomTheme(value: string | null): value is 'light' | 'dark' {
  return value === 'light' || value === 'dark';
}

export function PreferencesProvider({ children }: PropsWithChildren) {
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Uniwind.setTheme('system');
    const restoreTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_PREFERENCE_KEY);
        const nextTheme: ThemePreference = isCustomTheme(savedTheme)
          ? savedTheme
          : 'system';
        if (savedTheme !== null && !isCustomTheme(savedTheme)) {
          await AsyncStorage.removeItem(THEME_PREFERENCE_KEY);
        }
        if (active) {
          setThemeState(nextTheme);
          Uniwind.setTheme(nextTheme);
        }
      } catch (cause) {
        if (active) {
          setThemeState('system');
          Uniwind.setTheme('system');
          setError(cause instanceof Error ? cause.message : 'Theme preference could not be loaded.');
        }
      } finally {
        if (active) setReady(true);
      }
    };

    void restoreTheme();
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback(async (nextTheme: ThemePreference) => {
    Uniwind.setTheme(nextTheme);
    setThemeState(nextTheme);
    if (nextTheme === 'system') {
      await AsyncStorage.removeItem(THEME_PREFERENCE_KEY);
    } else {
      await AsyncStorage.setItem(THEME_PREFERENCE_KEY, nextTheme);
    }
    setError('');
  }, []);

  const value = useMemo(
    () => ({ theme, ready, error, setTheme }),
    [error, ready, setTheme, theme],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used within PreferencesProvider');
  return context;
}
