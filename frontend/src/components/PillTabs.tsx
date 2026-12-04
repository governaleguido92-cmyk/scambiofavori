import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import colors from '../theme/colors';
import { tt } from '../i18n/tt';

export interface PillTab<K extends string = string> {
  key: K;
  label: string;
  /** Numero accanto al nome (es. quanti favori). */
  count?: number;
}

interface PillTabsProps<K extends string> {
  items: readonly PillTab<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Le pillole si dividono tutta la larghezza (poche voci, es. lingua). Altrimenti restano della loro misura. */
  fill?: boolean;
  testIDPrefix?: string;
}

/** Le schede a pillola dell'app: quella scelta è arancione, le altre scure. Stesso aspetto in ogni schermata. */
export function PillTabs<K extends string>({ items, value, onChange, fill, testIDPrefix }: PillTabsProps<K>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {items.map((item) => {
        const active = item.key === value;
        return (
          <TouchableOpacity
            key={item.key}
            style={[styles.pill, fill && styles.pillFill, active && styles.pillActive]}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            data-testid={testIDPrefix ? `${testIDPrefix}-${item.key}` : undefined}
          >
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>{tt(item.label)}</Text>
            {item.count !== undefined ? (
              <View style={[styles.count, active && styles.countActive]}>
                <Text style={[styles.countText, active && styles.countTextActive]}>{item.count}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 6 },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 16,
    borderRadius: 999, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border,
  },
  pillFill: { flex: 1 },
  pillActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  labelActive: { color: colors.onAccent },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  countActive: { backgroundColor: colors.background },
  countText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  countTextActive: { color: colors.accent },
});
