import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';
import { modalAnimation } from '../utils/reducedMotion';
import { hitSlopFor } from '../utils/touch';

export interface InfoLine {
  icon?: keyof typeof Ionicons.glyphMap;
  /** Testo in italiano: passa da `tt()` (traduzione) quando si mostra. */
  text: string;
}

const DEFAULT_SIZE = 20;
const SEEN_PREFIX = 'info_seen_';

interface InfoSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  lines: readonly InfoLine[];
}

/** La finestra con le spiegazioni. Si usa da sola quando a aprirla è un'altra riga o un altro pulsante. */
export function InfoSheet({ visible, onClose, title, lines }: InfoSheetProps) {
  return (
    <Modal visible={visible} transparent animationType={modalAnimation()} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={tt('Chiudi')}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title} accessibilityRole="header">{tt(title)}</Text>
          {lines.map((line) => (
            <View key={line.text} style={styles.line}>
              {line.icon ? <Ionicons name={line.icon} size={18} color={colors.accent} /> : null}
              <Text style={styles.text}>{tt(line.text)}</Text>
            </View>
          ))}
          <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>{tt('Ho capito')}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface InfoButtonProps {
  /** Titolo della finestra, e anche etichetta per chi usa il lettore di schermo. */
  title: string;
  lines: readonly InfoLine[];
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /**
   * Nome con cui ricordare che la finestra è già stata vista: la prima volta si apre da sola, poi solo toccando la «i».
   * Così le spiegazioni non restano sempre in vista ma nessuno le salta.
   */
  autoOpenOnce?: string;
}

/**
 * Le spiegazioni non restano sempre in vista: una «i» le apre in una finestra.
 * Si usa per i testi che spiegano come funziona qualcosa; messaggi d'errore, conferme e testi che servono
 * per decidere (prezzi, scadenze) restano invece visibili.
 */
export function InfoButton({ title, lines, size = DEFAULT_SIZE, color = colors.textSecondary, style, testID, autoOpenOnce }: InfoButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!autoOpenOnce) return;
    let cancelled = false;
    const key = `${SEEN_PREFIX}${autoOpenOnce}`;
    AsyncStorage.getItem(key)
      .then((seen) => {
        if (cancelled || seen) return;
        setOpen(true);
        return AsyncStorage.setItem(key, '1');
      })
      .catch(() => undefined); // senza memoria locale la finestra non si apre da sola: resta la «i»
    return () => { cancelled = true; };
  }, [autoOpenOnce]);

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={tt(title)}
        hitSlop={hitSlopFor(size)}
        style={style}
        data-testid={testID}
      >
        <Ionicons name="information-circle-outline" size={size} color={color} />
      </TouchableOpacity>
      <InfoSheet visible={open} onClose={() => setOpen(false)} title={title} lines={lines} />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.backgroundCard, borderRadius: 20, padding: 20, gap: 14, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  line: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  text: { flex: 1, color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  close: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20 },
  closeText: { color: colors.white, fontSize: 14, fontWeight: '800' },
});
