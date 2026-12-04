import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import colors from '../../theme/colors';
import { tt } from '../../i18n/tt';
import { Category, Favor } from '../../services/api';
import { FavorCard } from '../FavorCard';
import { getCategoryVisual } from '../../utils/favorVisual';
import { readableTextColor } from '../../utils/readableColor';
import { formatValidity, MAX_VALIDITY_HOURS, MIN_VALIDITY_HOURS, stepValidity } from '../../utils/favorValidity';
import { CreateSheet } from './CreateSheet';
import { DurationSuggestion } from './FavorHelp';
import { Stepper } from './Stepper';

export type ComposerSheetName = 'category' | 'duration' | 'validity' | 'preview';

const MIN_HOURS = 1; // si va di ora in ora, niente mezze ore

interface ComposerSheetsProps {
  sheet: ComposerSheetName | null;
  onClose: () => void;
  categories: Category[];
  category: string;
  onCategory: (name: string) => void;
  hours: number;
  onHours: (hours: number) => void;
  validityHours: number;
  onValidity: (update: (hours: number) => number) => void;
  previewFavor: Favor;
}

/** Le scelte del compositore, una per finestra: tipo, categoria, durata, scadenza e anteprima. */
export function ComposerSheets(props: ComposerSheetsProps) {
  const { sheet, onClose, categories, category, onCategory, hours, onHours, validityHours, onValidity, previewFavor } = props;

  return (
    <>
      <CreateSheet visible={sheet === 'category'} title="Categoria" onClose={onClose}>
        <View style={styles.chips}>
          {categories.map((cat) => {
            const visual = getCategoryVisual(cat.name);
            const active = category === cat.name;
            return (
              <TouchableOpacity
                key={cat.name}
                style={[styles.chip, active && { backgroundColor: visual.color }]}
                onPress={() => { onCategory(cat.name); onClose(); }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={styles.chipEmoji}>{visual.emoji}</Text>
                <Text style={[styles.chipText, active && { color: readableTextColor(visual.color) }]}>{tt(cat.name)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </CreateSheet>

      <CreateSheet visible={sheet === 'duration'} title="Quanto tempo serve?" onClose={onClose}>
        <Stepper
          value={`${hours} ${hours === 1 ? tt('ora') : tt('ore')}`}
          onMinus={() => onHours(Math.max(MIN_HOURS, hours - 1))}
          onPlus={() => onHours(hours + 1)}
          minusDisabled={hours <= MIN_HOURS}
          minusLabel={tt('Meno tempo')}
          plusLabel={tt('Più tempo')}
          testID="duration"
        />
        <DurationSuggestion category={category} hours={hours} onAccept={onHours} />
      </CreateSheet>

      <CreateSheet visible={sheet === 'validity'} title="Fino a quando resta pubblicato?" onClose={onClose}>
        <Stepper
          value={formatValidity(validityHours)}
          onMinus={() => onValidity((current) => stepValidity(current, -1))}
          onPlus={() => onValidity((current) => stepValidity(current, 1))}
          minusDisabled={validityHours <= MIN_VALIDITY_HOURS}
          plusDisabled={validityHours >= MAX_VALIDITY_HOURS}
          minusLabel={tt('Scade prima')}
          plusLabel={tt('Scade dopo')}
          testID="validity"
        />
      </CreateSheet>

      <CreateSheet visible={sheet === 'preview'} title="Così lo vedranno i vicini" onClose={onClose}>
        <FavorCard item={previewFavor} onPress={() => undefined} />
      </CreateSheet>
    </>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  optionActive: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  optionText: { flex: 1 },
  optionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  optionHint: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.backgroundLight },
  chipEmoji: { fontSize: 16 },
  chipText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
});
