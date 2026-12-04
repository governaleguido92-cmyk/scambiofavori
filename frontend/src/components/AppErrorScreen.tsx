import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';
import { reportError } from '../utils/errorReport';

interface AppErrorScreenProps {
  error: Error;
  retry: () => Promise<void>;
}

/** Schermata che sostituisce un'app bianca quando una schermata va in errore: l'errore arriva a noi, la persona può riprovare. */
export function AppErrorScreen({ error, retry }: AppErrorScreenProps) {
  useEffect(() => {
    reportError(error, { fatal: true });
  }, [error]);

  return (
    <View style={styles.container} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={56} color={colors.accent} />
      <Text style={styles.title}>{tt('Qualcosa è andato storto')}</Text>
      <Text style={styles.text}>{tt('Ci dispiace. Abbiamo già segnalato il problema: riprova tra un momento.')}</Text>
      <TouchableOpacity style={styles.button} onPress={() => { void retry(); }} accessibilityRole="button">
        <Text style={styles.buttonText}>{tt('Riprova')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  text: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  button: { marginTop: 8, backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28 },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '800' },
});
