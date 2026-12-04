import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppTextInput as TextInput } from '../../../src/components/AppTextInput';
import { ScreenHeader, HeaderIconButton } from '../../../src/components/ScreenHeader';
import { InfoButton, InfoLine } from '../../../src/components/InfoButton';
import { useAuth } from '../../../src/context/AuthContext';
import { api, ContactMessage, ContactThread } from '../../../src/services/api';
import { useLiveRefresh } from '../../../src/hooks/useLiveRefresh';
import { goBackOrHome } from '../../../src/utils/navigation';
import { showRefusal } from '../../../src/utils/notify';
import { serverDate } from '../../../src/utils/serverDate';
import colors from '../../../src/theme/colors';
import { tt, tx } from '../../../src/i18n/tt';

const MAX_LENGTH = 500;

const RULES: readonly InfoLine[] = [
  { icon: 'chatbubbles-outline', text: 'Qui scrivete solo per questo avviso: per accordarvi usate questa conversazione.' },
  { icon: 'shield-checkmark-outline', text: 'Niente soldi, telefono, email o link: la conversazione resta nell\'app.' },
];

/** Conversazione privata nata da un avviso o da un evento: chi ha perso o trovato qualcosa scrive a chi l'ha pubblicato. */
export default function ContactScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [thread, setThread] = useState<ContactThread | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<ContactMessage>>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    if (!token || !id) return;
    try {
      const result = await api.getContact(String(id), token);
      setThread(result.thread);
      setMessages(result.messages);
    } catch {
      // Senza rete si riprova al prossimo giro
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useFocusEffect(useCallback(() => { void load(); return undefined; }, [load]));
  useLiveRefresh(load);

  useEffect(() => {
    if (messages.length > lastCount.current) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    lastCount.current = messages.length;
  }, [messages.length]);

  const send = async () => {
    const content = text.trim();
    if (!token || !id || !content || sending) return;
    setSending(true);
    try {
      await api.sendContactMessage(String(id), content, token);
      setText('');
      await load();
    } catch (error: any) {
      showRefusal(tt('Messaggio non inviato'), error?.message || tt('Riprova tra poco.'), tt('Ho capito'));
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }: { item: ContactMessage }) => {
    const time = serverDate(item.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    return (
      <View style={[styles.row, item.mine ? styles.rowMine : styles.rowOther]}>
        <View style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleOther]}>
          <Text style={styles.content}>{item.content}</Text>
          <Text style={styles.time}>{time}</Text>
        </View>
      </View>
    );
  };

  const kindLabel = thread?.kind === 'event' ? tt('Evento') : tt('Avviso');

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title={thread?.other_name ?? ''}
        subtitle={thread ? `${kindLabel}: ${thread.ref_title}` : undefined}
        onBack={() => goBackOrHome(router)}
        right={(
          <>
            <InfoButton title="Come funziona" lines={RULES} size={20} testID="contact-info" />
            {thread ? <HeaderIconButton icon="person-outline" label={tt('Vedi il profilo')} onPress={() => router.push(`/vicino/${thread.other_id}` as any)} testID="contact-profile" /> : null}
          </>
        )}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.accent} style={styles.loader} />
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.message_id}
            renderItem={renderItem}
            contentContainerStyle={messages.length === 0 ? styles.emptyContainer : styles.list}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>{tt('Scrivi il primo messaggio')}</Text>
                <Text style={styles.emptyText}>{thread ? tx('Spiega a {0} perché scrivi.', [thread.other_name]) : ''}</Text>
              </View>
            }
          />
        )}
        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder={tt('Scrivi un messaggio…')}
            placeholderTextColor={colors.textMuted}
            maxLength={MAX_LENGTH}
            multiline
            accessibilityLabel={tt('Scrivi un messaggio')}
            data-testid="contact-input"
          />
          <TouchableOpacity
            style={[styles.send, (!text.trim() || sending) && styles.sendDisabled]}
            onPress={send}
            disabled={!text.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel={tt('Invia')}
            data-testid="contact-send"
          >
            {sending ? <ActivityIndicator color={colors.onAccent} /> : <Ionicons name="send" size={20} color={colors.onAccent} />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  loader: { marginTop: 40 },
  list: { paddingHorizontal: 12, paddingBottom: 8 },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', paddingHorizontal: 32, gap: 8 },
  emptyTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: 14, textAlign: 'center' },
  row: { flexDirection: 'row', marginVertical: 4 },
  rowMine: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  bubbleMine: { backgroundColor: colors.accent },
  bubbleOther: { backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  content: { color: colors.textPrimary, fontSize: 15, lineHeight: 20 },
  time: { color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end', marginTop: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, maxHeight: 110, minHeight: 42, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: colors.backgroundCard, color: colors.textPrimary, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
});
