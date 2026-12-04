import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';

interface HeaderLabelProps {
  /** Testo breve sotto l'icona: dice a cosa serve («Notifiche», «Messaggi»...). */
  label: string;
  children: React.ReactNode;
}

/** Icona dell'intestazione con una scritta breve sotto, così non resta da indovinare a cosa serve. */
export function HeaderLabel({ label, children }: HeaderLabelProps) {
  return (
    <View style={styles.item}>
      {children}
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{tt(label)}</Text>
    </View>
  );
}

const LABEL_WIDTH = 54;

const styles = StyleSheet.create({
  item: { alignItems: 'center', gap: 3, minWidth: 40, maxWidth: LABEL_WIDTH },
  label: { color: colors.textSecondary, fontSize: 10, fontWeight: '700', textAlign: 'center', maxWidth: LABEL_WIDTH },
});
