import { GranelloIcon } from '../../src/components/GranelloIcon';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Modal,
  Image,
  StyleSheet,
} from 'react-native';
import { AppTextInput as TextInput } from '../../src/components/AppTextInput';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { openPhoneVerificationIfNeeded } from '../../src/utils/phoneRequired';
import { DescriptionPrompts, PrePublishCheck } from '../../src/components/create/FavorHelp';
import { ComposerSheets, ComposerSheetName } from '../../src/components/create/ComposerSheets';
import { ComposerToolbar, ToolbarTool } from '../../src/components/create/ComposerToolbar';
import { ComposerTopBar } from '../../src/components/create/ComposerTopBar';
import { InfoLine } from '../../src/components/InfoButton';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useAuth } from '../../src/context/AuthContext';
import { useNetworkStatus } from '../../src/hooks/useNetworkStatus';
import { useTranslation } from 'react-i18next';
import { api, Category, Favor, CURRENCY_NAME, getImageUrl } from '../../src/services/api';
import { styles } from '../../src/styles/create.styles';
import { avatarColors } from '../../src/utils/avatarColor';
import { getTitleExamples } from '../../src/utils/favorExamples';
import { getSafetyTips } from '../../src/utils/favorHelp';
import { granelliWord } from '../../src/utils/granelli';
import { goBackOrHome } from '../../src/utils/navigation';
import {
  DEFAULT_VALIDITY_HOURS, HOURS_PER_DAY, formatValidity, nearestValidityStep, validityDaysFor,
} from '../../src/utils/favorValidity';
import colors from '../../src/theme/colors';
import { logger } from '../../src/utils/logger';
import { notify, showRefusal } from '../../src/utils/notify';
import { tt, tx } from '../../src/i18n/tt';

const DEBT_LIMIT = -3; // Social debt threshold

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 500;
const HOUR_MS = 60 * 60 * 1000;
const MIN_HOURS = 1; // si va di ora in ora, niente mezze ore
const AVATAR_SIZE = 44;
const TYPE_BUTTONS: readonly { kind: 'offer' | 'request'; icon: keyof typeof Ionicons.glyphMap; label: string; hint: string }[] = [
  { kind: 'offer', icon: 'gift', label: 'Dono un favore', hint: 'Guadagni' },
  { kind: 'request', icon: 'hand-left', label: 'Ricevo un favore', hint: 'Spendi' },
];

// Durata dell'annuncio: da 1 ora a 5 giorni (poi scade e i Granelli tornano liberi). Le regole stanno in favorValidity.
const PREFILL_KEYS = ['editId', 'title', 'description', 'category', 'type', 'durationHours', 'validityDays', 'validityHours'] as const;

export default function CreateFavorScreen() {
  const { user, token, refreshUser } = useAuth();
  const { isOffline } = useNetworkStatus();
  const { t } = useTranslation();
  const router = useRouter();
  // "Ripubblica" e "Modifica" da I Miei aprono questa pagina con i dati già compilati.
  // Con editId il favore esistente viene aggiornato; senza, se ne pubblica uno nuovo.
  const prefill = useLocalSearchParams<{
    editId?: string; title?: string; description?: string; category?: string; type?: string; durationHours?: string; validityDays?: string; validityHours?: string;
  }>();
  const editingId = prefill.editId ? String(prefill.editId) : null;
  const editing = editingId !== null;
  const [type, setType] = useState<'offer' | 'request'>('offer');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [durationHours, setDurationHours] = useState('1');
  const [validityHours, setValidityHours] = useState(DEFAULT_VALIDITY_HOURS); // Durata annuncio (1 ora - 5 giorni)
  const [address, setAddress] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [sheet, setSheet] = useState<ComposerSheetName | null>(null);

  // Check if user has zero granelli (can only offer, not request)
  // Granelli già promessi a favori in corso (richieste pubblicate e offerte accettate): non si possono promettere due volte
  const [committed, setCommitted] = useState(0);
  useEffect(() => {
    if (!token || !user) return;
    api.getMyFavors(token).then((mine) => {
      // Impegnati solo i Granelli di favori già accettati: le richieste in attesa non impegnano niente
      const total = mine
        .filter((favor) => favor.status === 'accepted'
          && ((favor.type === 'request' && favor.creator_id === user.user_id)
            || (favor.type === 'offer' && favor.accepted_by === user.user_id)))
        .reduce((sum, favor) => sum + (favor.granelli_cost || 1), 0);
      setCommitted(total);
    }).catch(() => setCommitted(0));
  }, [token, user?.user_id, user?.granelli]);
  const availableGranelli = Math.max(0, (user?.granelli || 0) - committed);
  const hasZeroGranelli = (user?.granelli || 0) === 0;
  
  // Check if user is in social debt
  const isInDebt = (user?.granelli || 0) <= DEBT_LIMIT;
  // Un debito sociale impedisce di pubblicare nuove richieste, non di correggere una già pubblicata
  const blocked = !editing && type === 'request' && isInDebt;

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (prefill.title) setTitle(String(prefill.title).slice(0, TITLE_MAX));
    if (prefill.description) setDescription(String(prefill.description).slice(0, DESCRIPTION_MAX));
    if (prefill.type === 'offer' || prefill.type === 'request') setType(prefill.type);
    if (prefill.durationHours && /^\d{1,3}$/.test(String(prefill.durationHours))) setDurationHours(String(prefill.durationHours));
    if (prefill.validityHours && Number.isFinite(Number(prefill.validityHours))) setValidityHours(nearestValidityStep(Number(prefill.validityHours)));
    else if (prefill.validityDays && Number.isFinite(Number(prefill.validityDays))) setValidityHours(nearestValidityStep(Number(prefill.validityDays) * HOURS_PER_DAY));
  }, [prefill.title, prefill.description, prefill.type, prefill.durationHours, prefill.validityDays, prefill.validityHours]);

  // Uscendo dalla pagina i dati precompilati vanno via: tornando su "Crea" si riparte da un favore nuovo.
  const hasPrefillRef = useRef(false);
  hasPrefillRef.current = PREFILL_KEYS.some((key) => Boolean(prefill[key]));
  const clearPrefill = useCallback(() => {
    setTitle('');
    setDescription('');
    setDurationHours('1');
    setValidityHours(DEFAULT_VALIDITY_HOURS);
    router.setParams(Object.fromEntries(PREFILL_KEYS.map((key) => [key, undefined])) as any);
  }, [router]);
  useFocusEffect(
    useCallback(() => () => {
      if (hasPrefillRef.current) clearPrefill();
    }, [clearPrefill])
  );

  const loadCategories = async () => {
    try {
      const data = await api.getCategories();
      setCategories(data);
      const wanted = data.find((cat) => cat.name === prefill.category);
      if (wanted) setCategory(wanted.name);
      else if (data.length > 0) setCategory(data[0].name);
    } catch (error) {
      logger.debug('Error loading categories:', error);
    }
  };

  const getLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        notify(tt('Permesso negato'), tt('Abilita la localizzazione per aggiungere la posizione'));
        return;
      }

      let loc: Location.LocationObject | null = null;
      try {
        loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      } catch {
        // Se il GPS non risponde, usa l'ultima posizione nota del dispositivo
        loc = await Location.getLastKnownPositionAsync();
      }
      if (!loc) {
        notify(
          tt('Posizione non disponibile'),
          tt('Il dispositivo non riesce a darci la posizione. Controlla che la localizzazione e il Wi-Fi o il GPS siano attivi e riprova.')
        );
        return;
      }
      setLocation({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      try {
        const [addr] = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (addr) {
          setAddress(`${addr.street || ''} ${addr.streetNumber || ''}, ${addr.city || ''}`.trim());
        }
      } catch {
        setAddress('Posizione attuale');
      }
    } catch (error) {
      notify(tt('Errore'), tt('Impossibile ottenere la posizione'));
    } finally {
      setGettingLocation(false);
    }
  };

  /** Titolo, descrizione e categoria obbligatori: mostra l'errore e dice se si può andare avanti. */
  const validateTexts = (): boolean => {
    if (!title.trim()) {
      notify(t('common.error'), t('create.errorTitle'));
      return false;
    }
    if (!category) {
      notify(t('common.error'), t('create.errorCategory'));
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!editingId || !token) return;
    if (isOffline) {
      notify(t('common.offline'), t('create.offlineError'));
      return;
    }
    if (!validateTexts()) return;
    if (type === 'request' && availableGranelli < currentHours) {
      notify(tx('{0} insufficienti', [CURRENCY_NAME]), tx('Hai solo {0} {1} disponibili. Servono {2} {3}.', [availableGranelli, CURRENCY_NAME, currentHours, CURRENCY_NAME]));
      return;
    }
    setIsLoading(true);
    try {
      await api.updateFavor(
        editingId,
        { title: title.trim(), description: details, category, duration_hours: currentHours, validity_hours: validityHours, validity_days: validityDaysFor(validityHours) },
        token
      );
      notify(t('common.success'), tt('Favore aggiornato!'));
      clearPrefill();
      router.push('/(tabs)/my-favors');
    } catch (error: any) {
      notify(t('common.error'), error.message || t('create.errorTitle'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEdit = () => {
    clearPrefill();
    router.push('/(tabs)/my-favors');
  };

  const handleCreate = async () => {
    if (isOffline) {
      notify(t('common.offline'), t('create.offlineError'));
      return;
    }
    // Check zero granelli - can only offer, not request
    if (type === 'request' && hasZeroGranelli) {
      Alert.alert(
        tt('Granelli Insufficienti'),
        tt('Hai 0 Granelli! Non puoi ricevere favori. Inizia donando un favore agli altri per guadagnare Granelli.'),
        [{ text: tt('Ho capito') }]
      );
      return;
    }
    
    // Check social debt before allowing request
    if (type === 'request' && isInDebt) {
      setShowDebtModal(true);
      return;
    }

    if (!validateTexts()) return;
    if (!location) {
      notify(t('common.error'), t('create.errorLocation'));
      return;
    }

    const duration = currentHours;
    const granelliNeeded = Math.max(1, Math.round(duration));

    if (type === 'request' && availableGranelli < granelliNeeded) {
      notify(tx('{0} insufficienti', [CURRENCY_NAME]), tx('Hai solo {0} {1} disponibili. Servono {2} {3}.', [availableGranelli, CURRENCY_NAME, granelliNeeded, CURRENCY_NAME]));
      return;
    }

    if (!token) return;

    setIsLoading(true);
    try {
      await api.createFavor(
        {
          type,
          title: title.trim(),
          description: details,
          category,
          duration_hours: duration,
          validity_hours: validityHours,
          validity_days: validityDaysFor(validityHours),
          latitude: location?.latitude,
          longitude: location?.longitude,
          address: address || undefined,
        },
        token
      );

      await refreshUser();
      
      Alert.alert(
        tt('Successo'),
        type === 'offer' 
          ? tt('Il tuo favore da donare è stato pubblicato!') 
          : tt('Il tuo favore da ricevere è stato pubblicato!'),
        [
          {
            text: tt('OK'),
            onPress: () => {
              setTitle('');
              setDescription('');
              setDurationHours('1');
              setValidityHours(DEFAULT_VALIDITY_HOURS);
              setAddress('');
              setLocation(null);
              router.push('/(tabs)');
            },
          },
        ]
      );
    } catch (error: any) {
      if (!openPhoneVerificationIfNeeded(error, router)) {
        showRefusal(t('common.error'), error.message || t('create.errorTitle'), tt('Ho capito'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Ore intere, almeno 1: un campo vuoto o 0 vale 1.
  const currentHours = Math.max(MIN_HOURS, parseInt(durationHours, 10) || MIN_HOURS);
  const granelliPreview = currentHours;
  const titleExamples = getTitleExamples(category);
  // I dettagli sono facoltativi: senza, il titolo fa anche da descrizione
  const details = description.trim() || title.trim();

  // Scheda di anteprima costruita dai campi del form, con segnaposto finché non si scrive.
  const previewFavor: Favor = {
    favor_id: 'preview',
    creator_id: user?.user_id ?? '',
    creator_name: user?.name || '?',
    creator_title: '',
    creator_is_supporter: false,
    type,
    title: title.trim() || tt('Il titolo del tuo favore'),
    description: description.trim() || tt('Qui comparirà la descrizione.'),
    category: category || 'Altro',
    duration_hours: currentHours,
    granelli_cost: granelliPreview,
    status: 'active',
    creator_in_debt: false,
    validity_days: validityDaysFor(validityHours),
    validity_hours: validityHours,
    expires_at: new Date(Date.now() + validityHours * HOUR_MS).toISOString(),
    checkin_completed: false,
    created_at: new Date().toISOString(),
  };

  const ready = title.trim().length > 0 && !!category && (editing || !!location);
  const hoursLabel = `${currentHours} ${currentHours === 1 ? tt('ora') : tt('ore')}`;

  // Barra «Aggiungi al tuo favore»: la posizione, obbligatoria, sta qui in basso come in un compositore di post
  const tools: ToolbarTool[] = [
    ...(editing ? [] : [{ key: 'location', icon: 'location' as const, label: location ? 'Posizione aggiunta' : 'Posizione', onPress: getLocation, needed: !location, done: !!location, busy: gettingLocation }]),
    { key: 'category', icon: 'pricetag' as const, label: category || 'Scegli', caption: 'Categoria', onPress: () => setSheet('category') },
    { key: 'duration', icon: 'time' as const, label: hoursLabel, caption: 'Durata favore', onPress: () => setSheet('duration') },
    { key: 'validity', icon: 'hourglass' as const, label: formatValidity(validityHours), caption: 'Visibile per', onPress: () => setSheet('validity') },
    { key: 'preview', icon: 'eye' as const, label: 'Anteprima', onPress: () => setSheet('preview') },
  ];

  // Le spiegazioni stanno dietro la «i» in alto
  const infoLines: InfoLine[] = [
    { icon: 'shield-checkmark', text: 'Gli altri vedranno solo una zona approssimata sulla mappa, non il tuo indirizzo. L\'indirizzo esatto lo condividi tu in chat.' },
    { icon: 'time-outline', text: '1 ora = 1 Granello (Parità di Valore). L\'annuncio scade da solo dopo il tempo che scegli.' },
    ...getSafetyTips(category).map((tip) => ({ icon: 'bulb-outline' as const, text: tip })),
    { icon: 'shield-checkmark-outline', text: 'Pubblicando, confermi che il favore rispetta i nostri standard etici e di sicurezza' },
  ];

  const firstName = (user?.name || '').split(' ')[0];
  const avatar = user?.picture ? (
    <Image source={{ uri: getImageUrl(user.picture) }} style={local.avatar} />
  ) : (
    <View style={[local.avatar, { backgroundColor: avatarColors(user?.name).backgroundColor }]}>
      <Text style={[local.avatarText, { color: avatarColors(user?.name).color }]}>{user?.name?.charAt(0).toUpperCase() || 'U'}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Barra in alto come nel compositore di Facebook: chiudi, titolo, Pubblica */}
        <ComposerTopBar
          title={editing ? tt('Modifica il favore') : t('create.title')}
          publishLabel={editing ? tt('Salva') : tt('Pubblica')}
          ready={ready}
          loading={isLoading}
          disabled={blocked}
          onClose={editing ? handleCancelEdit : () => goBackOrHome(router)}
          onPublish={editing ? handleSave : handleCreate}
          info={infoLines}
        />

        <ScrollView contentContainerStyle={local.content} keyboardShouldPersistTaps="handled">
          {/* Debt Warning Banner */}
          {isInDebt && (
            <TouchableOpacity
              style={styles.debtBanner}
              onPress={() => setShowDebtModal(true)}
              data-testid="debt-warning-banner"
            >
              <Ionicons name="warning" size={20} color={colors.accent} />
              <View style={styles.debtBannerText}>
                <Text style={styles.debtBannerTitle}>{tt('Sei in Debito Sociale')}</Text>
                <Text style={styles.debtBannerSubtitle}>{tt('Non puoi fare nuove richieste. Tocca per saperne di più.')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.accent} />
            </TouchableOpacity>
          )}

          {/* Chi sei e che tipo di favore è: la «tendina» come il pubblico di un post */}
          <View style={local.authorRow}>
            {avatar}
            <View style={local.authorText}>
              <Text style={local.authorName} numberOfLines={1}>{user?.name}</Text>
            </View>
          </View>

          {/* I due tipi di favore, sempre visibili: si sceglie con un tocco */}
          <View style={local.typeRow} accessibilityRole="radiogroup">
            {TYPE_BUTTONS.map((option) => {
              const active = type === option.kind;
              return (
                <TouchableOpacity
                  key={option.kind}
                  style={[local.typeButton, active && local.typeButtonActive, editing && !active && local.typeButtonLocked]}
                  onPress={() => setType(option.kind)}
                  disabled={editing}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active, disabled: editing }}
                  data-testid={`create-type-${option.kind}`}
                >
                  <Ionicons name={option.icon} size={22} color={active ? colors.background : option.kind === 'offer' ? colors.accent : colors.primary} />
                  <Text style={[local.typeLabel, active && local.typeLabelActive]}>{tt(option.label)}</Text>
                  <Text style={[local.typeHint, active && local.typeHintActive]}>{tt(option.hint)} {CURRENCY_NAME}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Una grande casella, senza etichette: il testo guida dice cosa scrivere */}
          <TextInput
            style={local.titleInput}
            placeholder={type === 'offer' ? tx('Cosa puoi offrire, {0}?', [firstName]) : tx('Di cosa hai bisogno, {0}?', [firstName])}
            placeholderTextColor={colors.textMuted}
            value={title}
            onChangeText={setTitle}
            maxLength={TITLE_MAX}
            multiline
            accessibilityLabel={t('create.titleLabel')}
            data-testid="create-title"
          />
          {title.length === 0 && titleExamples.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={local.examples}>
              {titleExamples.map((example) => (
                <TouchableOpacity key={example} style={styles.exampleChip} onPress={() => setTitle(example)} accessibilityRole="button" accessibilityLabel={example}>
                  <Text style={styles.exampleChipText}>{example}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <TextInput
            style={local.detailsInput}
            placeholder={tt('Aggiungi dettagli (facoltativo)')}
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
            maxLength={DESCRIPTION_MAX}
            accessibilityLabel={t('create.descriptionLabel')}
            data-testid="create-details"
          />
          {description.length > 0 || title.length > 0 ? (
            <DescriptionPrompts category={category} description={description} max={DESCRIPTION_MAX} onChange={setDescription} />
          ) : null}

          {/* Quanto vale: una riga sola */}
          <View style={local.granelliRow}>
            <GranelloIcon size={16} />
            <Text style={local.granelliText}>
              {type === 'offer' ? tt('Guadagnerai:') : tt('Spenderai:')} {granelliPreview} {granelliWord(granelliPreview)}
            </Text>
          </View>
          {type === 'request' && availableGranelli < granelliPreview && (
            <Text style={[styles.fieldHint, { color: colors.accent }]}>
              {tt('Non ti bastano: aiuta prima un vicino con «Dona un favore» per guadagnarne.')}
            </Text>
          )}
          {type === 'request' && committed > 0 && (
            <TouchableOpacity onPress={() => router.push('/my-favors' as any)} accessibilityRole="link" data-testid="create-see-waiting">
              <Text style={[styles.fieldHint, { color: colors.accent, fontWeight: '700' }]}>{tt('Vedi i tuoi favori in corso')}</Text>
            </TouchableOpacity>
          )}

          {/* Promemoria su cosa manca o non scrivere: compare solo quando serve */}
          <PrePublishCheck title={title} description={description} />
        </ScrollView>

        {/* In basso: «Aggiungi al tuo favore» con posizione, categoria, durata, scadenza e anteprima */}
        <ComposerToolbar tools={tools} />
      </KeyboardAvoidingView>

      <ComposerSheets
        sheet={sheet}
        onClose={() => setSheet(null)}
        categories={categories}
        category={category}
        onCategory={setCategory}
        hours={currentHours}
        onHours={(hours) => setDurationHours(String(hours))}
        validityHours={validityHours}
        onValidity={setValidityHours}
        previewFavor={previewFavor}
      />

      {/* Social Debt Modal */}
      <Modal
        visible={showDebtModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDebtModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconContainer}>
                <Ionicons name="warning" size={40} color={colors.accent} />
              </View>
              <Text style={styles.modalTitle}>{tt('Debito Sociale')}</Text>
            </View>
            
            <Text style={styles.modalText}>{tt('Il tuo saldo di')}{' '}{CURRENCY_NAME}{' '}{tt('è sceso a')}{' '}{user?.granelli || 0}{tt(', superando il limite di debito consentito (')}{DEBT_LIMIT}).
            </Text>

            <View style={styles.modalInfoBox}>
              <Text style={styles.modalInfoTitle}>{tt('Come tornare in positivo:')}</Text>
              <View style={styles.modalInfoItem}>
                <Ionicons name="gift-outline" size={20} color={colors.primary} />
                <Text style={styles.modalInfoText}>{tt('Dona favori alla community')}</Text>
              </View>
              <View style={styles.modalInfoItem}>
                <Ionicons name="heart-outline" size={20} color={colors.primary} />
                <Text style={styles.modalInfoText}>{tt('Ricevi aiuto dal Fondo Solidarietà')}</Text>
              </View>
            </View>

            <Text style={styles.modalWarning}>{tt('Le tue offerte sono evidenziate nel feed per aiutarti a guadagnare')}{' '}{CURRENCY_NAME}{' '}{tt('più rapidamente.')}</Text>

            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => setShowDebtModal(false)}
              data-testid="close-debt-modal"
            >
              <Text style={styles.modalButtonText}>{tt('Ho capito')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '800' },
  authorText: { flex: 1, gap: 4 },
  authorName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeButton: {
    flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 16,
    backgroundColor: colors.backgroundCard, borderWidth: 1.5, borderColor: colors.inputBorder,
  },
  typeButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  typeButtonLocked: { opacity: 0.4 },
  typeLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  typeLabelActive: { color: colors.onAccent },
  typeHint: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  typeHintActive: { color: colors.onAccent },
  titleInput: {
    backgroundColor: colors.backgroundCard, color: colors.textPrimary, fontSize: 20, fontWeight: '700',
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, minHeight: 64, textAlignVertical: 'top',
  },
  examples: { gap: 8 },
  detailsInput: {
    backgroundColor: colors.backgroundCard, color: colors.textPrimary, fontSize: 16,
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, minHeight: 120,
  },
  granelliRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  granelliText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
});
