import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type ThemePreference = 'light' | 'dark' | 'auto';

export const THEME_PREFERENCES: readonly { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'Chiaro' },
  { key: 'dark', label: 'Scuro' },
  { key: 'auto', label: 'Automatico' },
];

const STORAGE_KEY = 'theme_preference';
const DEFAULT_PREFERENCE: ThemePreference = 'light';

const isPreference = (value: unknown): value is ThemePreference => value === 'light' || value === 'dark' || value === 'auto';

/**
 * Legge la scelta dell'aspetto in modo sincrono: i colori servono subito, prima che l'app parta
 * (gli stili si calcolano quando si carica il codice), quindi non si può aspettare una lettura asincrona.
 */
export function readThemePreference(): ThemePreference {
  try {
    const raw = Platform.OS === 'web'
      ? (typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null)
      : SecureStore.getItem(STORAGE_KEY);
    return isPreference(raw) ? raw : DEFAULT_PREFERENCE;
  } catch {
    return DEFAULT_PREFERENCE;
  }
}

/** Salva la scelta: ha effetto al prossimo avvio dell'app. */
export function storeThemePreference(preference: ThemePreference): void {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, preference);
    } else {
      SecureStore.setItem(STORAGE_KEY, preference);
    }
  } catch {
    // Senza memoria locale si resta sull'aspetto di prima
  }
}
