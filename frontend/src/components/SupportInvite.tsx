import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import colors from '../theme/colors';
import { tt, tx } from '../i18n/tt';
import { SUPPORT_WEB_LINK_ENABLED, SUPPORT_WEB_URL } from '../utils/features';
import {
  SUPPORT_INVITE_CTA, SUPPORT_INVITE_LATER, SUPPORT_INVITE_REASONS,
  exchangesOf, shouldShowSupportInvite, snoozeUntil, supportInviteCopy,
} from '../utils/supportInvite';

const SHOW_DELAY_MS = 6000;
const untilKey = (userId: string) => `support_invite_until_${userId}`;
const countKey = (userId: string) => `support_invite_postponed_${userId}`;

// Una sola volta per apertura dell'app, anche cambiando scheda
let shownThisSession = false;

/**
 * Invito gentile a sostenere il progetto, dopo qualche scambio concluso. Si può sempre chiudere con «Più tardi»:
 * riappare dopo qualche giorno, con parole diverse. Chi sostiene già non lo vede mai.
 */
export function SupportInvite() {
  const { user } = useAuth();
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [postponed, setPostponed] = useState(0);

  const userId = user?.user_id;
  const exchanges = exchangesOf(user);
  const isSupporter = !!user?.is_supporter;

  useEffect(() => {
    if (!userId || shownThisSession || isSupporter || exchanges === 0) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [until, count] = await Promise.all([AsyncStorage.getItem(untilKey(userId)), AsyncStorage.getItem(countKey(userId))]);
        if (cancelled) return;
        const show = shouldShowSupportInvite({ exchanges, isSupporter, snoozedUntil: until ? Number(until) : null, now: Date.now() });
        if (!show) return;
        shownThisSession = true;
        setPostponed(count ? Number(count) || 0 : 0);
        setVisible(true);
      } catch {
        // Senza memoria locale non si mostra nulla: meglio niente che un invito ripetuto
      }
    }, SHOW_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [userId, exchanges, isSupporter]);

  const close = useCallback(async () => {
    setVisible(false);
    if (!userId) return;
    try {
      await AsyncStorage.multiSet([[untilKey(userId), String(snoozeUntil(Date.now()))], [countKey(userId), String(postponed + 1)]]);
    } catch {
      // la pausa non si salva: l'invito tornerà alla prossima apertura
    }
  }, [userId, postponed]);

  const support = useCallback(async () => {
    await close();
    if (SUPPORT_WEB_LINK_ENABLED) {
      Linking.openURL(SUPPORT_WEB_URL).catch(() => undefined);
    } else {
      router.push('/supporter' as never);
    }
  }, [close, router]);

  if (!visible) return null;
  const copy = supportInviteCopy(postponed, exchanges);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal data-testid="support-invite">
          <Text style={styles.emoji} accessibilityElementsHidden>{copy.emoji}</Text>
          <Text style={styles.title}>{tt(copy.title)}</Text>
          <Text style={styles.body}>{tt(copy.body)}</Text>
          <View style={styles.reasons}>
            {SUPPORT_INVITE_REASONS.map((reason) => (
              <View key={reason} style={styles.reasonRow}>
                <Ionicons name="checkmark-circle" size={20} color={colors.lime} />
                <Text style={styles.reasonText}>{tt(reason)}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.thanks}>{tx(copy.thanks, [exchanges])}</Text>
          <TouchableOpacity style={styles.cta} onPress={support} accessibilityRole="button" data-testid="support-invite-cta">
            <Ionicons name="heart" size={18} color={colors.onAccent} />
            <Text style={styles.ctaText}>{tt(SUPPORT_INVITE_CTA)}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.later} onPress={close} accessibilityRole="button" data-testid="support-invite-later">
            <Text style={styles.laterText}>{tt(SUPPORT_INVITE_LATER)}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.backgroundCard, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  emoji: { fontSize: 44, marginBottom: 8 },
  title: { color: colors.textPrimary, fontSize: 21, fontWeight: '900', textAlign: 'center', lineHeight: 27 },
  body: { color: colors.textSecondary, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  reasons: { alignSelf: 'stretch', marginTop: 16, gap: 8, padding: 14, borderRadius: 16, backgroundColor: colors.backgroundLight },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reasonText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  thanks: { color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 14 },
  cta: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16, paddingVertical: 14, borderRadius: 999, backgroundColor: colors.accent },
  ctaText: { color: colors.onAccent, fontSize: 16, fontWeight: '900' },
  later: { marginTop: 6, paddingVertical: 12, paddingHorizontal: 24 },
  laterText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
});
