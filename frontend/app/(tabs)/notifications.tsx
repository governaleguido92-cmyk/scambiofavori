import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api, Notification } from '../../src/services/api';
import colors from '../../src/theme/colors';
import { logger } from '../../src/utils/logger';
import { tt, tx } from '../../src/i18n/tt';
import { goBackOrHome } from '../../src/utils/navigation';
import { ScreenHeader } from '../../src/components/ScreenHeader';

const NOTIFICATION_ICONS: Record<string, { name: string; color: string }> = {
  skill_match: { name: 'star', color: colors.accent },
  favor_update: { name: 'hand-left', color: colors.lime },
  system: { name: 'information-circle', color: colors.textSecondary },
  chat: { name: 'chatbubble-ellipses', color: colors.lime },
  new_message: { name: 'chatbubble', color: colors.accent },
  favor_completed: { name: 'checkmark-circle', color: colors.primary },
  favor_accepted: { name: 'hand-left', color: colors.accent },
  favor_expiring: { name: 'hourglass', color: colors.accentLight },
  favor_stalled: { name: 'time', color: colors.accentLight },
  favor_waiting: { name: 'hourglass-outline', color: colors.accentLight },
  supporter: { name: 'heart', color: colors.primary },
  welcome: { name: 'hand-right', color: colors.accent },
  badge_earned: { name: 'ribbon', color: colors.lime },
  area_reply: { name: 'arrow-undo', color: colors.accent },
  contact_message: { name: 'mail', color: colors.accent },
  availability_check: { name: 'help-circle', color: colors.accent },
  availability_answer: { name: 'checkmark-done', color: colors.lime },
};

export default function NotificationsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Domande «è ancora disponibile?» che aspettano ancora la mia risposta
  const [waitingChecks, setWaitingChecks] = useState<Set<string>>(new Set());
  const [answering, setAnswering] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.getNotifications(token);
      setNotifications(data);
      // Le notifiche si considerano lette appena si apre l'elenco; qui restano evidenziate quelle nuove, finché non si esce
      if (data.some((item) => !item.read)) {
        api.markAllNotificationsRead(token).catch((error) => logger.debug('Error marking all notifications as read:', error));
      }
      const pending = await api.getPendingAvailability(token).catch(() => ({ checks: [] }));
      setWaitingChecks(new Set(pending.checks.map((check) => check.check_id)));
    } catch (error) {
      logger.debug('Error loading notifications:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleNotificationPress = async (notification: Notification) => {
    if (!token) return;
    
    // Mark as read
    if (!notification.read) {
      try {
        await api.markNotificationRead(notification.notification_id, token);
        setNotifications(prev => 
          prev.map(n => 
            n.notification_id === notification.notification_id 
              ? { ...n, read: true } 
              : n
          )
        );
      } catch (error) {
        logger.debug('Error marking notification as read:', error);
      }
    }
    
    // Benvenuto e badge non hanno una pagina favore: si va alla scheda Vicini del quartiere o al profilo
    if (notification.type === 'welcome') {
      router.push({ pathname: '/quartiere', params: { tab: 'vicini' } } as any);
      return;
    }
    if (notification.type === 'badge_earned') {
      router.push('/profile' as any);
      return;
    }
    if (notification.type === 'area_reply') {
      // Si apre la risposta nel quartiere, evidenziata: il testo citato sopra spiega perché è arrivata la notifica
      router.push({ pathname: '/quartiere', params: { tab: 'chat', message: notification.related_id } } as any);
      return;
    }
    if (notification.type === 'contact_message' && notification.related_id) {
      router.push(`/contact/${notification.related_id}` as any);
      return;
    }
    // La domanda «è ancora disponibile?» si risponde con i due pulsanti, non ha una pagina
    if (notification.type === 'availability_check') return;

    // Navigate to related content if available
    if (notification.related_id) {
      // If it's a message notification, navigate to chat
      if (notification.type === 'new_message') {
        router.push(`/chat/${notification.related_id}`);
      } else {
        router.push(`/favor/${notification.related_id}`);
      }
    } else if (notification.favor_id) {
      router.push(`/favor/${notification.favor_id}`);
    }
  };

  const answerCheck = async (checkId: string, available: boolean) => {
    if (!token || answering) return;
    setAnswering(checkId);
    try {
      await api.answerAvailability(checkId, available, token);
      await loadNotifications();
    } catch (error: any) {
      Alert.alert(tt('Errore'), error?.message || tt('Impossibile rispondere'));
    } finally {
      setAnswering(null);
    }
  };

  const confirmNo = (checkId: string) => {
    Alert.alert(tt('Non è più disponibile?'), tt('Il favore verrà chiuso e nessuno potrà più accettarlo.'), [
      { text: tt('Annulla'), style: 'cancel' },
      { text: tt('Sì, chiudilo'), style: 'destructive', onPress: () => answerCheck(checkId, false) },
    ]);
  };

  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Ora';
    if (diffMins < 60) return `${diffMins} min fa`;
    if (diffHours < 24) return `${diffHours}h fa`;
    if (diffDays < 7) return `${diffDays}g fa`;
    return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  };

  const renderNotification = ({ item }: { item: Notification }) => {
    const iconConfig = NOTIFICATION_ICONS[item.type] || NOTIFICATION_ICONS.system;
    
    return (
      <TouchableOpacity
        style={[
          styles.notificationCard,
          !item.read && styles.unreadCard
        ]}
        onPress={() => handleNotificationPress(item)}
        data-testid={`notification-${item.notification_id}`}
      >
        <View style={[styles.iconContainer, { backgroundColor: `${iconConfig.color}20` }]}>
          <Ionicons 
            name={iconConfig.name as any} 
            size={24} 
            color={iconConfig.color} 
          />
        </View>
        
        <View style={styles.contentContainer}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
            {!item.read && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.message} numberOfLines={item.type === 'favor_completed' ? 6 : 2}>{item.message}</Text>
          <Text style={styles.time}>{formatTimeAgo(item.created_at)}</Text>
          {item.type === 'availability_check' && item.related_id ? (
            waitingChecks.has(item.related_id) ? (
              <View style={styles.answerRow}>
                <TouchableOpacity
                  style={[styles.answerYes, answering === item.related_id && styles.answerBusy]}
                  onPress={() => answerCheck(item.related_id!, true)}
                  disabled={answering !== null}
                  accessibilityRole="button"
                  data-testid="availability-yes"
                >
                  <Text style={styles.answerYesText}>{tt('Sì, è disponibile')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.answerNo}
                  onPress={() => confirmNo(item.related_id!)}
                  disabled={answering !== null}
                  accessibilityRole="button"
                  data-testid="availability-no"
                >
                  <Text style={styles.answerNoText}>{tt('No')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.answered}>{tt('Hai già risposto')}</Text>
            )
          ) : null}
        </View>
        
        {item.favor_id && (
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        )}
      </TouchableOpacity>
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ScreenHeader title={tt('Notifiche')} onBack={() => goBackOrHome(router)} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.lime} />
        </View>
      </SafeAreaView>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader
        title={tt('Notifiche')}
        subtitle={unreadCount > 0 ? tx('{0} da leggere', [unreadCount]) : undefined}
        onBack={() => goBackOrHome(router)}
      />

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="notifications-off-outline" size={64} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>{tt('Nessuna notifica')}</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.notification_id}
          renderItem={renderNotification}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh} 
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  placeholder: {
    width: 40,
  },
  unreadBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 22,
    alignItems: 'center',
  },
  unreadBadgeText: {
    color: colors.onAccent,
    fontSize: 12,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unreadCard: {
    backgroundColor: colors.backgroundLight,
    borderColor: colors.primary,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contentContainer: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  answerRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  answerYes: { backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  answerYesText: { color: colors.onAccent, fontSize: 13, fontWeight: '800' },
  answerNo: { backgroundColor: colors.backgroundLight, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  answerNoText: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  answerBusy: { opacity: 0.5 },
  answered: { color: colors.textMuted, fontSize: 12.5, marginTop: 8 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  message: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: 4,
  },
  time: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 16,
  },
});
