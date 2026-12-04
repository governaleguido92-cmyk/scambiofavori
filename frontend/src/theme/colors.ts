// Scambio di Favori - Theme Colors
// Palette del logo, solo quattro colori: verde oliva, arancione, bianco e nero.
// Tutto il resto sono sfumature di questi quattro (mai blu, rosso, oro o viola).

import { Appearance } from 'react-native';
import { readThemePreference } from './themePreference';

const darkColors = {
  // Primary - Verde oliva
  primary: '#98AA4A',
  primaryLight: '#B0C060',
  primaryDark: '#7A8B3A',
  primaryMuted: 'rgba(152, 170, 74, 0.2)',

  // Accent - Arancione del logo (azioni principali)
  accent: '#F87828',
  accentLight: '#FB9A52',
  accentDark: '#BF500E',
  accentMuted: 'rgba(248, 120, 40, 0.15)',

  // Secondary - Oliva chiaro (elementi attivi, icone, selezioni)
  lime: '#98AA4A',
  limeDark: '#7A8B3A',
  olive: '#98AA4A',
  limeMuted: 'rgba(152, 170, 74, 0.15)',

  // Background - Nero con un filo di oliva
  background: '#0C0E09',
  backgroundLight: '#23281A',
  backgroundCard: '#171A10',

  // Testo e icone sopra l'arancione o l'oliva: sempre scuri, anche nella versione chiara
  onAccent: '#0C0E09',

  // Bianco pieno (pulsanti chiari, testi su arancione o oliva)
  white: '#FFFFFF',

  // Text - Bianco e sue sfumature
  textPrimary: '#FFFFFF',
  textSecondary: '#D4D6CC',
  textMuted: '#A5A89B',

  // Bordo delle caselle di testo: sempre visibile, così si capisce dove si può scrivere
  inputBorder: 'rgba(165, 168, 155, 0.55)',

  // Status - solo colori del logo
  success: '#98AA4A',
  warning: '#F87828',
  error: '#F26A1C',
  info: '#98AA4A',

  // Granelli (moneta) - Oliva chiaro
  granelli: '#98AA4A',
  granelliMuted: 'rgba(152, 170, 74, 0.15)',

  // Debito - Arancione scuro
  debt: '#F26A1C',
  debtMuted: 'rgba(242, 106, 28, 0.15)',

  // Borders
  border: '#2E3420',
  borderLight: '#434B2F',
};

/**
 * Versione chiara (prova): si accende con EXPO_PUBLIC_THEME=light al momento dell'avvio.
 * I colori che nella versione scura sono «chiaro su scuro» si invertono (bianco -> inchiostro, fondo scuro -> fondo chiaro),
 * così testi, icone e pulsanti restano leggibili senza toccare le singole schermate.
 */
const lightColors: typeof darkColors = {
  ...darkColors,
  primary: '#7A8B3A',
  primaryLight: '#98AA4A',
  primaryDark: '#5E6D2A',
  primaryMuted: 'rgba(122, 139, 58, 0.16)',

  accentMuted: 'rgba(248, 120, 40, 0.14)',

  lime: '#7A8B3A',
  limeDark: '#5E6D2A',
  olive: '#7A8B3A',
  limeMuted: 'rgba(122, 139, 58, 0.16)',

  background: '#F6F4EC',
  backgroundLight: '#E9E6D8',
  backgroundCard: '#FFFFFF',

  white: '#1B1F12',

  textPrimary: '#1B1F12',
  textSecondary: '#454A39',
  textMuted: '#6A6F5E',

  inputBorder: 'rgba(60, 66, 44, 0.38)',

  success: '#6B7B30',
  info: '#6B7B30',
  granelli: '#7A8B3A',
  granelliMuted: 'rgba(122, 139, 58, 0.16)',

  border: '#D9D5C3',
  borderLight: '#C9C4AF',
};

/** Chiaro o scuro: la variabile EXPO_PUBLIC_THEME (prove) vince, poi la scelta salvata nelle Impostazioni, poi il telefono se è «Automatico». */
function resolveIsLight(): boolean {
  const forced = process.env.EXPO_PUBLIC_THEME;
  if (forced === 'light') return true;
  if (forced === 'dark') return false;
  const preference = readThemePreference();
  if (preference === 'auto') return Appearance.getColorScheme() !== 'dark';
  return preference === 'light';
}

export const isLightTheme = resolveIsLight();
export const colors = isLightTheme ? lightColors : darkColors;

export default colors;
