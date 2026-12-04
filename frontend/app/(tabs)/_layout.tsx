import React, { useEffect, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import colors from '../../src/theme/colors';
import { tt } from '../../src/i18n/tt';
import { useHasStarted } from '../../src/hooks/useHasStarted';
import { useMessages } from '../../src/context/MessagesContext';
import { BadgeCelebration } from '../../src/components/BadgeCelebration';
import { SupportInvite } from '../../src/components/SupportInvite';
import { CreateMenu, CreateChoice } from '../../src/components/CreateMenu';


const TAB_BAR_CONTENT_HEIGHT = 50;
const TAB_BAR_PADDING_TOP = 10;
const TAB_BAR_MIN_PADDING_BOTTOM = 10;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, TAB_BAR_MIN_PADDING_BOTTOM);
  const { user, loading } = useAuth();
  const { unread } = useMessages();
  const hasStarted = useHasStarted();
  const router = useRouter();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);

  // Il tasto Crea apre un menu: un favore, oppure qualcosa nel «Il Nostro Quartiere»
  const handleCreateChoice = (choice: CreateChoice) => {
    setCreateMenuOpen(false);
    if (choice === 'favore') {
      router.push('/create' as any);
      return;
    }
    const tab = { avviso: 'avvisi', evento: 'eventi', presentazione: 'vicini', chat: 'chat' }[choice];
    // `compose` cambia a ogni scelta, così la finestra di scrittura si riapre anche se si sceglie due volte la stessa voce
    router.push({ pathname: '/quartiere', params: { tab, compose: choice === 'chat' ? '' : String(Date.now()) } } as any);
  };

  // Redirect to login when user logs out
  useEffect(() => {
    if (!loading && !user) {
      router.replace('/(auth)/login');
    }
  }, [user, loading]);

  // Don't render tabs if no user
  if (!user) return null;

  return (
    <>
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.lime,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.backgroundCard,
          borderTopWidth: 0,
          elevation: 0,
          // Sotto la barra va lo spazio dei tasti di sistema (Android) o della linea di Home (iPhone): altrimenti li copre.
          height: TAB_BAR_CONTENT_HEIGHT + TAB_BAR_PADDING_TOP + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: TAB_BAR_PADDING_TOP,
          // Su web (Chrome da computer) la barra non si allarga a tutto lo schermo: resta larga come un telefono, al centro.
          ...(Platform.OS === 'web' ? styles.webTabBar : null),
        },
        // Etichetta sempre sotto l'icona: su web, di default, finisce accanto e il tasto Crea risulta fuori asse.
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: tt('Home'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="heart" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: tt('Mappa'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        listeners={{
          tabPress: (event) => {
            event.preventDefault();
            setCreateMenuOpen(true);
          },
        }}
        options={{
          title: tt('Crea'),
          tabBarIcon: ({ color, size }) => (
            <View style={styles.createButton}>
              <Ionicons name="heart" size={28} color={colors.white} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="my-favors"
        options={{
          title: tt('I Miei'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontWeight: '900' },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name={hasStarted ? 'heart-half' : 'lock-closed'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: tt('Profilo'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
        }}
      />
      {/* Pagine che si aprono dentro l'app ma tengono sempre visibile la barra in basso (Home, Mappa, Crea, I Miei, Profilo) */}
      {['favor/[id]', 'vicino/[id]', 'chat/[favorId]', 'contact/[id]', 'conversations', 'quartiere', 'notifications', 'moderazione'].map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null, tabBarHideOnKeyboard: true }} />
      ))}
    </Tabs>
    <BadgeCelebration />
    <SupportInvite />
    <CreateMenu visible={createMenuOpen} onClose={() => setCreateMenuOpen(false)} onChoose={handleCreateChoice} />
    </>
  );
}

const WEB_TAB_BAR_MAX_WIDTH = 760; // come il contenuto della Home su web (home.styles.ts)

const styles = StyleSheet.create({
  webTabBar: {
    width: '100%',
    maxWidth: WEB_TAB_BAR_MAX_WIDTH,
    alignSelf: 'center',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  // Il cerchio sporge sopra la barra: 54 px di altezza meno 30 di margine = 24 px, come le altre icone,
  // così l'etichetta "Crea" resta sulla stessa riga delle altre voci.
  createButton: {
    backgroundColor: colors.accent,
    width: 54,
    height: 54,
    borderRadius: 27,
    marginTop: -30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: colors.background,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
});
