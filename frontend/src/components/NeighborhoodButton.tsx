import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';
import { tt, tx } from '../i18n/tt';
import { hitSlopFor } from '../utils/touch';
import { useAreaUnread } from '../hooks/useAreaUnread';

interface NeighborhoodButtonProps {
  /** Diametro del pulsante: 36 nell'intestazione della Home. */
  size?: number;
}

/** Pulsante tondo "Il Nostro Quartiere": una casetta. Il numero arancione compare solo quando qualcuno ti ha risposto. */
export function NeighborhoodButton({ size = 36 }: NeighborhoodButtonProps) {
  const router = useRouter();
  const unread = useAreaUnread();

  return (
    <TouchableOpacity
      style={[styles.button, { width: size, height: size, borderRadius: size / 2 }]}
      hitSlop={hitSlopFor(size)}
      onPress={() => router.push('/quartiere' as never)}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? tx('Il Nostro Quartiere: {0} risposte nuove', [unread]) : tt('Il Nostro Quartiere')}
      data-testid="open-neighborhood-header"
    >
      <Ionicons name="home" size={Math.round(size * 0.5)} color={colors.textPrimary} />
      {unread > 0 && (
        <View style={styles.badge} data-testid="neighborhood-unread">
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.backgroundLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.onAccent, fontSize: 10, fontWeight: '800' },
});
