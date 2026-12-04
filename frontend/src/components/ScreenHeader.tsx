import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';
import { BrandLogo } from './BrandLogo';
import { HEADER_ICON_HIT_SLOP, HEADER_ICON_SIZE } from '../utils/touch';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Schermata che si apre da un'altra: freccia per tornare indietro. Senza, si mostra il logo (schermate principali). */
  onBack?: () => void;
  /** Elementi a destra (pulsanti tondi, «i»...). */
  right?: React.ReactNode;
  /** Al posto del sottotitolo di testo: una riga personalizzata (es. il paese con l'icona). */
  subtitleNode?: React.ReactNode;
}

/**
 * Intestazione unica di tutte le schermate, come nelle app che conosciamo (Facebook, WhatsApp):
 * a sinistra la freccia o il logo, il titolo grande, a destra i pulsanti tondi.
 */
export function ScreenHeader({ title, subtitle, onBack, right, subtitleNode }: ScreenHeaderProps) {
  return (
    <View style={styles.bar}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} accessibilityRole="button" accessibilityLabel={tt('Indietro')} hitSlop={HEADER_ICON_HIT_SLOP} data-testid="header-back">
          <Ionicons name="arrow-back" size={HEADER_ICON_SIZE} color={colors.textPrimary} />
        </TouchableOpacity>
      ) : (
        <BrandLogo />
      )}
      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitleNode ?? (subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null)}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

interface HeaderIconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  /** Numero da mostrare in un tondino arancione (non lette, ecc.). */
  badge?: number;
  testID?: string;
}

const BUTTON_SIZE = 36;

/** Pulsante tondo dell'intestazione: stesso aspetto ovunque. */
export function HeaderIconButton({ icon, label, onPress, badge, testID }: HeaderIconButtonProps) {
  return (
    <TouchableOpacity style={styles.round} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={HEADER_ICON_HIT_SLOP} data-testid={testID}>
      <Ionicons name={icon} size={20} color={colors.textPrimary} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  titleBlock: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: colors.textSecondary, fontSize: 12.5, marginTop: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: BUTTON_SIZE, height: BUTTON_SIZE, borderRadius: BUTTON_SIZE / 2, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: colors.onAccent, fontSize: 11, fontWeight: '800' },
});
