import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Favor } from '../services/api';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';
import { earnsGranelli, favorKindFor } from '../utils/favorKind';
import { formatDistance, getCategoryVisual } from '../utils/favorVisual';
import { formatGranelli } from '../utils/granelli';
import { FavorCountdown } from './FavorCountdown';
import { GranelloIcon } from './GranelloIcon';

interface FavorLineProps {
  item: Favor;
  currentUserId?: string;
  onPress: (item: Favor) => void;
}

const EMOJI_TILE = 52;

/** Riga lineare di un favore, a tutta larghezza: riquadro con l'emoji, titolo, chi e dove, Granelli e scadenza a destra. */
export function FavorLine({ item, currentUserId, onPress }: FavorLineProps) {
  const visual = getCategoryVisual(item.category);
  const isGive = earnsGranelli(item, currentUserId);
  const kindKey = favorKindFor(item, currentUserId);
  const tone = isGive ? colors.accent : colors.lime;
  const showCountdown = item.status === 'active' && !item.accepted_by && !!item.expires_at;
  const firstName = item.creator_name.trim().split(/\s+/)[0];
  const distance = typeof item.distance_km === 'number' ? formatDistance(item.distance_km) : tt(item.category);

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress(item)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${tt(kindKey)}: ${item.title}, ${formatGranelli(item.granelli_cost)}`}
      data-testid={`favor-card-${item.favor_id}`}
    >
      <View style={[styles.accentBar, { backgroundColor: tone }]} />
      <View style={[styles.tile, { backgroundColor: isGive ? colors.accentMuted : colors.limeMuted }]}>
        <Text style={styles.emoji}>{visual.emoji}</Text>
      </View>
      <View style={styles.body}>
        <Text style={[styles.kind, { color: tone }]} numberOfLines={1}>{tt(`${kindKey} un favore`)}</Text>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <View style={styles.meta}>
          <Ionicons name="person-circle-outline" size={14} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>{firstName}  ·  {distance}</Text>
        </View>
      </View>
      <View style={styles.side}>
        <View style={[styles.pill, { backgroundColor: isGive ? colors.accentMuted : colors.limeMuted }]}>
          <GranelloIcon size={12} />
          <Text style={[styles.pillText, { color: tone }]}>{isGive ? '+' : '−'}{item.granelli_cost}</Text>
        </View>
        {showCountdown && <FavorCountdown expiresAt={item.expires_at} earns={isGive} granelli={item.granelli_cost} variant="card" />}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    marginBottom: 10,
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 16,
    borderRadius: 16,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  accentBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  tile: { width: EMOJI_TILE, height: EMOJI_TILE, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 26 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  kind: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', lineHeight: 21 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaText: { color: colors.textMuted, fontSize: 12.5, flexShrink: 1 },
  side: { alignItems: 'flex-end', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999 },
  pillText: { fontSize: 14, fontWeight: '900' },
});
