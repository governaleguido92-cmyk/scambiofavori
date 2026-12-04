import React from 'react';
import { KeyboardAvoidingView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';

interface KeyboardSheetBackdropProps {
  children: React.ReactNode;
  /** Sfondo scuro dietro la finestra e allineamento (di solito `backdrop`/`overlay` della finestra). */
  style?: StyleProp<ViewStyle>;
  /**
   * Foglio dal basso: aggiunge sotto una fascia alta quanto la barra di navigazione di Android,
   * così i pulsanti in fondo non finiscono sotto i tasti di sistema. Non serve per i dialoghi centrati.
   */
  bottomSheet?: boolean;
  /** Colore della fascia sotto il foglio, uguale a quello del foglio. */
  sheetColor?: string;
}

/**
 * Sfondo per le finestre (Modal) che contengono un campo di testo.
 * Su Android un Modal non viene ridimensionato dalla tastiera: senza questo contenitore la tastiera
 * copre il campo e i pulsanti. Sta dentro il Modal, al posto del View dello sfondo.
 * Il controllo `npm run check:ui` richiede che ogni Modal con TextInput lo usi.
 */
export function KeyboardSheetBackdrop({
  children,
  style,
  bottomSheet = false,
  sheetColor = colors.background,
}: KeyboardSheetBackdropProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.base, style]}>
      {children}
      {bottomSheet && insets.bottom > 0 ? <View style={{ height: insets.bottom, backgroundColor: sheetColor }} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  base: { flex: 1, justifyContent: 'flex-end' },
});
