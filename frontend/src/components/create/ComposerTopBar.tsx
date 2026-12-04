import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../theme/colors';
import { tt } from '../../i18n/tt';
import { InfoButton, InfoLine } from '../InfoButton';
import { HEADER_ICON_HIT_SLOP, HEADER_ICON_SIZE } from '../../utils/touch';

interface ComposerTopBarProps {
  title: string;
  publishLabel: string;
  /** Titolo e posizione ci sono: il pulsante si accende. */
  ready: boolean;
  loading: boolean;
  disabled: boolean;
  onClose: () => void;
  onPublish: () => void;
  info: readonly InfoLine[];
}

/** Barra in alto: chiudi a sinistra, «Pubblica» a destra, come nel compositore di Facebook. */
export function ComposerTopBar({ title, publishLabel, ready, loading, disabled, onClose, onPublish, info }: ComposerTopBarProps) {
  return (
    <View style={styles.bar}>
      <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel={tt('Chiudi')} hitSlop={HEADER_ICON_HIT_SLOP} data-testid="create-close">
        <Ionicons name="close" size={HEADER_ICON_SIZE} color={colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <InfoButton title="Prima di pubblicare" lines={info} size={HEADER_ICON_SIZE - 4} testID="create-info" />
      <TouchableOpacity
        style={[styles.publish, ready && !disabled ? styles.publishReady : styles.publishIdle]}
        onPress={onPublish}
        disabled={loading || disabled}
        accessibilityRole="button"
        data-testid="create-favor-submit"
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <Text style={[styles.publishText, ready && !disabled ? styles.publishTextReady : styles.publishTextIdle]}>{publishLabel}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { flex: 1, color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  publish: { minWidth: 88, alignItems: 'center', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  publishReady: { backgroundColor: colors.accent },
  publishIdle: { backgroundColor: colors.backgroundLight },
  publishText: { fontSize: 14, fontWeight: '800' },
  publishTextReady: { color: colors.white },
  publishTextIdle: { color: colors.textMuted },
});
