import { avatarColors } from '../../utils/avatarColor';
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image, ActivityIndicator, StyleSheet } from 'react-native';
import { AppTextInput as TextInput } from '../AppTextInput';
import { Ionicons } from '@expo/vector-icons';
import { getImageUrl, User } from '../../services/api';
import { SupporterProfileBorder, SupporterBadge } from '../SupporterBadge';
import { styles } from '../../styles/profile.styles';
import { tt } from '../../i18n/tt';
import { hasRatings } from '../../utils/profileProgress';
import { PhoneStatus } from './PhoneStatus';
import colors from '../../theme/colors';
import { InfoButton, InfoLine } from '../InfoButton';

const SELFIE_INFO: readonly InfoLine[] = [
  { icon: 'happy-outline', text: 'Con una foto del tuo viso i vicini ti riconoscono e si fidano di più: così ricevi più aiuto dalla comunità.' },
  { icon: 'eye-outline', text: 'La foto la vedono gli altri vicini, nel tuo profilo.' },
];

const NAME_MIN = 2;
const NAME_MAX = 50;

interface ProfileHeroProps {
  user: User | null;
  /** Foto appena scelta, mostrata subito mentre si carica. */
  profileImage: string | null;
  uploadingImage: boolean;
  onPickImage: () => void;
  /** Salva il nome; restituisce true se è andata a buon fine. */
  onSaveName: (name: string) => Promise<boolean>;
}

const Stars = ({ value }: { value: number }) => (
  <View style={styles.starsRow}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Ionicons key={star} name={star <= value ? 'star' : 'star-outline'} size={16} color={colors.primary} />
    ))}
  </View>
);

/** Foto, nome, titolo e valutazioni. Le stelle compaiono solo quando esiste almeno una valutazione. */
export function ProfileHero({ user, profileImage, uploadingImage, onPickImage, onSaveName }: ProfileHeroProps) {
  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  const [savingName, setSavingName] = useState(false);

  const hasPhoto = !!(profileImage || user?.picture);
  const trimmed = newName.trim();
  const canSaveName = trimmed.length >= NAME_MIN && trimmed !== user?.name && !savingName;

  const startEditing = () => {
    setNewName(user?.name || '');
    setEditingName(true);
  };

  const saveName = async () => {
    if (!canSaveName) return;
    setSavingName(true);
    const saved = await onSaveName(trimmed);
    setSavingName(false);
    if (saved) setEditingName(false);
  };

  return (
    <View style={styles.profileCard}>
      <View style={styles.avatarContainer}>
        <TouchableOpacity
          onPress={onPickImage}
          disabled={uploadingImage}
          accessibilityRole="button"
          accessibilityLabel={tt('Cambia la foto del profilo')}
        >
          <SupporterProfileBorder isSupporter={user?.is_supporter || false} size={80}>
            {profileImage || user?.picture ? (
              <Image source={{ uri: profileImage || getImageUrl(user?.picture) }} style={styles.avatarImage} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: avatarColors(user?.name).backgroundColor }]}>
                <Text style={[styles.avatarText, { color: avatarColors(user?.name).color }]}>{user?.name?.charAt(0).toUpperCase() || 'U'}</Text>
              </View>
            )}
          </SupporterProfileBorder>
          <View style={styles.cameraIconContainer}>
            {uploadingImage ? <ActivityIndicator size="small" color={colors.white} /> : <Ionicons name="camera" size={16} color={colors.white} />}
          </View>
        </TouchableOpacity>
      </View>

      {hasPhoto ? null : (
        <View style={local.selfieRow} data-testid="selfie-prompt">
          <TouchableOpacity
            style={local.selfieButton}
            onPress={onPickImage}
            disabled={uploadingImage}
            accessibilityRole="button"
            data-testid="selfie-prompt-button"
          >
            <Ionicons name="camera" size={16} color={colors.accent} />
            <Text style={local.selfieText}>{tt('Aggiungi un tuo selfie')}</Text>
          </TouchableOpacity>
          <InfoButton title="Perché un selfie?" lines={SELFIE_INFO} size={18} testID="selfie-info" />
        </View>
      )}

      <View style={styles.nameContainer}>
        {editingName ? (
          <View style={local.nameEdit}>
            <TextInput
              style={[styles.userName, local.nameInput]}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              maxLength={NAME_MAX}
              returnKeyType="done"
              onSubmitEditing={saveName}
              accessibilityLabel={tt('Il tuo nome')}
            />
            <TouchableOpacity
              onPress={saveName}
              disabled={!canSaveName}
              accessibilityRole="button"
              accessibilityLabel={tt('Salva il nome')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {savingName ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="checkmark-circle" size={26} color={canSaveName ? colors.primary : colors.textMuted} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setEditingName(false)}
              accessibilityRole="button"
              accessibilityLabel={tt('Annulla')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={26} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={startEditing}
            style={local.nameRow}
            accessibilityRole="button"
            accessibilityLabel={`${user?.name ?? ''}, ${tt('Modifica il nome')}`}
          >
            <Text style={styles.userName}>{user?.name}</Text>
            <Ionicons name="pencil" size={14} color={colors.textMuted} />
          </TouchableOpacity>
        )}
        {user?.is_supporter && <SupporterBadge size="medium" showLabel style={{ marginLeft: 8 }} />}
      </View>
      <Text style={styles.userTitle}>{tt(user?.title || 'Nuovo Vicino')}</Text>
      <Text style={styles.userEmail}>{user?.email}</Text>
      <PhoneStatus verified={!!user?.phone_verified} masked={user?.phone_masked ?? null} />
      {user?.identity_verified && (
        <View style={local.verified}>
          <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
          <Text style={local.verifiedText}>{tt('Identità verificata')}</Text>
        </View>
      )}

      {hasRatings(user) ? (
        <View style={styles.ratingsContainer}>
          <View style={styles.ratingItem}>
            <Text style={styles.ratingLabel}>{tt('Efficienza')}</Text>
            <Stars value={Math.round(user?.average_rating || 0)} />
          </View>
          <View style={styles.ratingItem}>
            <Text style={styles.ratingLabel}>{tt('Gentilezza')}</Text>
            <Stars value={Math.round(user?.average_kindness || 0)} />
          </View>
          <View style={styles.ratingItem}>
            <Text style={styles.ratingLabel}>{tt('Impatto')}</Text>
            <Stars value={Math.round(user?.average_impact || 0)} />
          </View>
        </View>
      ) : (
        <View style={local.noRatingsRow}>
          <Text style={local.noRatings}>{tt('Ancora nessuna valutazione')}</Text>
          <InfoButton title="Ancora nessuna valutazione" lines={[{ text: 'Le valutazioni compariranno dopo i primi favori completati.' }]} size={16} testID="ratings-info" />
        </View>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameEdit: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameInput: { borderBottomWidth: 1, borderBottomColor: colors.primary, minWidth: 140, color: colors.white },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  verifiedText: { color: colors.primary, fontSize: 12.5, fontWeight: '700' },
  selfieRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4, marginBottom: 6 },
  selfieButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 14,
    borderRadius: 999, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.backgroundLight,
  },
  selfieText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  noRatingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  noRatings: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
});
