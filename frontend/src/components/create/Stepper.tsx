import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../theme/colors';

interface StepperProps {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  minusDisabled?: boolean;
  plusDisabled?: boolean;
  minusLabel: string;
  plusLabel: string;
  testID?: string;
}

/** Contatore − valore + : si usa per le ore del favore e per la scadenza dell'annuncio. */
export function Stepper({ value, onMinus, onPlus, minusDisabled, plusDisabled, minusLabel, plusLabel, testID }: StepperProps) {
  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={[styles.button, minusDisabled && styles.buttonOff]}
        onPress={onMinus}
        disabled={minusDisabled}
        accessibilityRole="button"
        accessibilityLabel={minusLabel}
        data-testid={testID ? `${testID}-minus` : undefined}
      >
        <Ionicons name="remove" size={24} color={colors.onAccent} />
      </TouchableOpacity>
      <Text style={styles.value} data-testid={testID ? `${testID}-value` : undefined}>{value}</Text>
      <TouchableOpacity
        style={[styles.button, plusDisabled && styles.buttonOff]}
        onPress={onPlus}
        disabled={plusDisabled}
        accessibilityRole="button"
        accessibilityLabel={plusLabel}
        data-testid={testID ? `${testID}-plus` : undefined}
      >
        <Ionicons name="add" size={24} color={colors.onAccent} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 6 },
  button: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  buttonOff: { opacity: 0.35 },
  value: { minWidth: 110, textAlign: 'center', color: colors.lime, fontSize: 24, fontWeight: '800' },
});
