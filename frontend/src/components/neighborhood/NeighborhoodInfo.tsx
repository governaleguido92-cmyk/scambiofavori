import React from 'react';
import { StyleSheet } from 'react-native';
import { InfoButton, InfoLine } from '../InfoButton';
import colors from '../../theme/colors';

const NEIGHBORHOOD_INFO: readonly InfoLine[] = [
  { icon: 'shield-checkmark', text: 'Vicini entro 15 km · i messaggi durano 2 giorni · niente soldi né contatti: per accordarvi usate la chat del favore.' },
  { icon: 'key-outline', text: 'Per scrivere serve un favore attivo: pubblica o accetta un favore, così il quartiere sa dove sei e puoi entrare in chat, avvisi ed eventi. Dopo il primo favore concluso resti dentro anche senza un favore in corso.' },
  { icon: 'flag-outline', text: 'Segnala, non accusare: se qualcosa non va, tocca il messaggio e segnalalo.' },
];

/** Le spiegazioni del quartiere: si aprono toccando la «i» nell'intestazione. */
export function NeighborhoodInfo({ autoOpen = false }: { autoOpen?: boolean }) {
  return (
    <InfoButton
      title="Come funziona il quartiere"
      lines={NEIGHBORHOOD_INFO}
      size={ROUND_ICON_SIZE}
      style={styles.round}
      autoOpenOnce={autoOpen ? 'neighborhood' : undefined}
      testID="neighborhood-info-button"
    />
  );
}

const ROUND_BUTTON_SIZE = 36;
const ROUND_ICON_SIZE = 20;

// Stesso pulsante tondo delle altre intestazioni
const styles = StyleSheet.create({
  round: { width: ROUND_BUTTON_SIZE, height: ROUND_BUTTON_SIZE, borderRadius: ROUND_BUTTON_SIZE / 2, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
});
