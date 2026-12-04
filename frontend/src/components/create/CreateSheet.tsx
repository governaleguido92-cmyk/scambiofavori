import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import colors from '../../theme/colors';
import { tt } from '../../i18n/tt';
import { modalAnimation } from '../../utils/reducedMotion';

interface CreateSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Foglio dal basso per scegliere una cosa alla volta (categoria, durata, scadenza...), come in un compositore di post. */
export function CreateSheet({ visible, title, onClose, children }: CreateSheetProps) {
  return (
    <Modal visible={visible} transparent animationType={modalAnimation()} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={tt('Chiudi')}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title} accessibilityRole="header">{tt(title)}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
          <TouchableOpacity style={styles.done} onPress={onClose} accessibilityRole="button" data-testid="create-sheet-done">
            <Text style={styles.doneText}>{tt('Fatto')}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.backgroundCard, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14, maxHeight: '80%' },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  done: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 24 },
  doneText: { color: colors.white, fontSize: 14, fontWeight: '800' },
});
