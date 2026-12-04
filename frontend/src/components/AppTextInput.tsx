import React, { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, TextInputProps } from 'react-native';
import colors from '../theme/colors';

const FIELD_BORDER_WIDTH = 1.5;

/**
 * Casella di testo dell'app: il bordo si vede sempre e diventa arancione mentre ci si scrive, così si capisce
 * subito dove si può scrivere. Il cursore e la selezione sono arancioni.
 * Il bordo è solo per i campi veri (con uno sfondo): le caselle dentro un contenitore già disegnato
 * (accesso con icona, ricerca) restano come sono. Il controllo `npm run check:ui` richiede di usare questa
 * al posto del TextInput di react-native.
 */
export const AppTextInput = forwardRef<TextInput, TextInputProps>(function AppTextInput(
  { style, onFocus, onBlur, selectionColor, cursorColor, ...rest },
  ref
) {
  const [focused, setFocused] = useState(false);
  const flat = StyleSheet.flatten(style) ?? {};
  const isField = flat.backgroundColor !== undefined;
  const frame = isField
    ? { borderWidth: flat.borderWidth ?? FIELD_BORDER_WIDTH, borderColor: focused ? colors.accent : flat.borderColor ?? colors.inputBorder }
    : null;

  return (
    <TextInput
      ref={ref}
      {...rest}
      selectionColor={selectionColor ?? colors.accent}
      cursorColor={cursorColor ?? colors.accent}
      style={[style, frame]}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
    />
  );
});
