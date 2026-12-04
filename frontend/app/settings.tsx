import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../src/context/AuthContext';
import { SUPPORTED_LANGUAGES, changeLanguage } from '../src/i18n';
import { api } from '../src/services/api';
import { DeleteAccountModal } from '../src/components/DeleteAccountModal';
import { BlockedUsersSection } from '../src/components/BlockedUsersSection';
import themeColors from '../src/theme/colors';
import { styles } from '../src/styles/profile.styles';
import { logger } from '../src/utils/logger';
import { notify } from '../src/utils/notify';
import { tt } from '../src/i18n/tt';
import { goBackOrHome } from '../src/utils/navigation';
import { TEXT_SIZES, setTextSize, useTextSize } from '../src/utils/textScale';
import { THEME_PREFERENCES, ThemePreference, readThemePreference, storeThemePreference } from '../src/theme/themePreference';
import { reloadApp } from '../src/utils/reloadApp';
import { ScreenHeader } from '../src/components/ScreenHeader';
import { PillTabs } from '../src/components/PillTabs';
import { InfoButton } from '../src/components/InfoButton';

const NOTIFICATION_OPTIONS = [
  { key: 'favor_accepted', label: 'Favore accettato', icon: 'checkmark-circle', desc: 'Quando qualcuno accetta il tuo favore' },
  { key: 'favor_completed', label: 'Favore completato', icon: 'trophy', desc: 'Al completamento di un favore' },
  { key: 'new_message', label: 'Nuovi messaggi', icon: 'chatbubble', desc: 'Messaggi nella chat' },
  { key: 'new_review', label: 'Nuove recensioni', icon: 'star', desc: 'Quando ricevi una recensione' },
  { key: 'skill_match', label: 'Favori adatti a te', icon: 'flash', desc: 'Favori che corrispondono alle tue competenze' },
] as const;

export default function SettingsScreen() {
  const [themePreference, setThemePreference] = useState<ThemePreference>(readThemePreference);

  // L'aspetto si legge all'avvio: si salva la scelta e l'app si riavvia da sola (altrimenti si chiede di riaprirla)
  const handleThemeChange = async (next: ThemePreference) => {
    if (next === themePreference) return;
    setThemePreference(next);
    storeThemePreference(next);
    if (!(await reloadApp())) {
      notify(tt('Aspetto cambiato'), tt('Chiudi e riapri l\'app per vedere i nuovi colori.'));
    }
  };

  const { user, token, logout, deleteAccount } = useAuth();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const textSize = useTextSize();
  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>({
    favor_accepted: true, favor_completed: true, new_message: true, new_review: true, skill_match: true,
  });

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      api.getNotificationPreferences(token)
        .then(setNotifPrefs)
        .catch((err) => logger.debug('Error loading notification prefs:', err));
    }, [token])
  );

  const handleLogout = () => {
    Alert.alert(tt('Logout'), tt('Sei sicuro di voler uscire?'), [
      { text: tt('Annulla'), style: 'cancel' },
      { text: tt('Esci'), style: 'destructive', onPress: async () => { await logout(); } },
    ]);
  };

  const handleToggleNotifPref = async (key: string) => {
    if (!token) return;
    const previous = notifPrefs;
    const updated = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(updated);
    try {
      await api.updateNotificationPreferences(updated, token);
    } catch (err) {
      setNotifPrefs(previous);
      notify(tt('Errore'), tt('Impossibile aggiornare le preferenze'));
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ScreenHeader title={tt('Impostazioni')} onBack={() => goBackOrHome(router)} />

        <View style={styles.section} data-testid="notification-preferences-section">
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitleInline}>{tt('Preferenze Notifiche')}</Text>
            <InfoButton title="Che notifiche ricevi?" lines={NOTIFICATION_OPTIONS.map((item) => ({ icon: item.icon, text: `${item.label}: ${item.desc}` }))} testID="notif-info" />
          </View>
          <View style={styles.notifPrefsContainer}>
            {NOTIFICATION_OPTIONS.map((item) => (
              <View key={item.key} style={styles.notifPrefRow}>
                <View style={styles.notifPrefIcon}>
                  <Ionicons name={item.icon} size={20} color={themeColors.accent} />
                </View>
                <View style={styles.notifPrefText}>
                  <Text style={styles.notifPrefLabel}>{tt(item.label)}</Text>
                </View>
                <Switch
                  value={!!notifPrefs[item.key]}
                  onValueChange={() => handleToggleNotifPref(item.key)}
                  trackColor={{ false: themeColors.backgroundLight, true: themeColors.accent }}
                  thumbColor={themeColors.white}
                  data-testid={`notif-toggle-${item.key}`}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.languageSection} data-testid="theme-section">
          <View style={styles.languageLabelRow}>
            <Ionicons name="contrast" size={20} color={themeColors.textSecondary} />
            <Text style={styles.languageLabel}>{tt('Aspetto')}</Text>
          </View>
          <PillTabs
            fill
            items={THEME_PREFERENCES.map((option) => ({ key: option.key, label: option.label }))}
            value={themePreference}
            onChange={handleThemeChange}
            testIDPrefix="theme"
          />
        </View>

        <View style={styles.languageSection}>
          <View style={styles.languageLabelRow}>
            <Ionicons name="language" size={20} color={themeColors.textSecondary} />
            <Text style={styles.languageLabel}>{t('settings.language')}</Text>
          </View>
          <PillTabs
            fill
            items={SUPPORTED_LANGUAGES.map((lang) => ({ key: lang.code, label: `${lang.flag} ${lang.label}` }))}
            value={i18n.language as string}
            onChange={(code) => changeLanguage(code as (typeof SUPPORTED_LANGUAGES)[number]['code'])}
            testIDPrefix="language"
          />
        </View>

        <View style={styles.languageSection}>
          <View style={styles.languageLabelRow}>
            <Ionicons name="text" size={20} color={themeColors.textSecondary} />
            <Text style={styles.languageLabel}>{tt('Dimensione del testo')}</Text>
          </View>
          <PillTabs
            fill
            items={TEXT_SIZES.map((option) => ({ key: option.key, label: option.label }))}
            value={textSize}
            onChange={setTextSize}
            testIDPrefix="text-size"
          />
        </View>

        <BlockedUsersSection token={token} />

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out" size={20} color={themeColors.accent} />
          <Text style={styles.logoutText}>{t('profile.logout')}</Text>
        </TouchableOpacity>

        {/* Delete account (GDPR right to erasure; required by Google Play) */}
        <TouchableOpacity
          style={styles.deleteAccountButton}
          onPress={() => setShowDeleteModal(true)}
          accessibilityRole="button"
          accessibilityLabel={tt('Elimina il mio account')}
        >
          <Text style={styles.deleteAccountText}>{tt('Elimina account')}</Text>
        </TouchableOpacity>
      </ScrollView>

      <DeleteAccountModal
        visible={showDeleteModal}
        email={user?.email ?? ''}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={async (confirmEmail) => {
          await deleteAccount(confirmEmail);
          setShowDeleteModal(false);
        }}
      />
    </SafeAreaView>
  );
}
