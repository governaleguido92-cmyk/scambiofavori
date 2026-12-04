import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../theme/colors';
import { tt } from '../../i18n/tt';

export interface ToolbarTool {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Testo corto sotto l'icona: di solito il valore scelto. */
  label: string;
  /** Scritta piccola sopra il valore: a cosa si riferisce l'icona («Durata favore», «Visibile per»). */
  caption?: string;
  onPress: () => void;
  /** Da compilare: l'icona risalta in arancione. */
  needed?: boolean;
  done?: boolean;
  busy?: boolean;
}

/**
 * Barra in basso «Aggiungi al tuo favore», come «Aggiungi al tuo post» di Facebook:
 * una fila di icone, ognuna apre la sua scelta. Stessa idea nota a tutti, niente moduli lunghi.
 */
export function ComposerToolbar({ tools }: { tools: readonly ToolbarTool[] }) {
  return (
    <View style={styles.bar} data-testid="create-toolbar">
      <Text style={styles.heading}>{tt('Aggiungi al tuo favore')}</Text>
      <View style={styles.row}>
        {tools.map((tool) => (
          <TouchableOpacity
            key={tool.key}
            style={styles.tool}
            onPress={tool.onPress}
            disabled={tool.busy}
            accessibilityRole="button"
            accessibilityLabel={tool.caption ? `${tt(tool.caption)}: ${tt(tool.label)}` : tt(tool.label)}
            data-testid={`create-tool-${tool.key}`}
          >
            <View style={[styles.iconWrap, tool.needed && styles.iconWrapNeeded, tool.done && styles.iconWrapDone]}>
              {tool.busy ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Ionicons name={tool.done ? 'checkmark' : tool.icon} size={22} color={tool.needed ? colors.accent : tool.done ? colors.lime : colors.textPrimary} />
              )}
            </View>
            {tool.caption ? <Text style={styles.caption} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{tt(tool.caption)}</Text> : null}
            <Text style={[styles.label, tool.needed && styles.labelNeeded]} numberOfLines={1}>{tt(tool.label)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const ICON_SIZE = 44;
// Il tasto tondo «Crea» della barra del telefono sale sopra la barra: si lascia spazio perché non copra le etichette
const TAB_BAR_OVERLAP = 30;

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.backgroundCard, paddingHorizontal: 12, paddingTop: 8, paddingBottom: TAB_BAR_OVERLAP },
  heading: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6, marginLeft: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  tool: { flex: 1, alignItems: 'center', gap: 3 },
  iconWrap: { width: ICON_SIZE, height: ICON_SIZE, borderRadius: ICON_SIZE / 2, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
  iconWrapNeeded: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.accentMuted },
  iconWrapDone: { backgroundColor: colors.limeMuted },
  caption: { color: colors.textMuted, fontSize: 10, fontWeight: '600', maxWidth: '100%', marginBottom: -2 },
  label: { color: colors.textSecondary, fontSize: 11, fontWeight: '600', maxWidth: '100%' },
  labelNeeded: { color: colors.accent },
});
