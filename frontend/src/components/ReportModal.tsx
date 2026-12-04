import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { AppTextInput as TextInput } from './AppTextInput';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { notify } from '../utils/notify';
import { tt } from '../i18n/tt';
import { modalAnimation } from '../utils/reducedMotion';
import colors from '../theme/colors';
import { KeyboardSheetBackdrop } from './KeyboardSheetBackdrop';

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  reportType: 'favor' | 'user';
  targetId: string;
  targetName?: string;
  token: string;
}

const REPORT_REASONS = {
  favor: [
    { id: 'offensive', label: 'Contenuto offensivo', icon: 'warning' },
    { id: 'spam', label: 'Spam o pubblicità', icon: 'megaphone' },
    { id: 'fraud', label: 'Possibile frode', icon: 'alert-circle' },
    { id: 'inappropriate', label: 'Contenuto inappropriato', icon: 'eye-off' },
    { id: 'other', label: 'Altro', icon: 'ellipsis-horizontal' },
  ],
  user: [
    { id: 'offensive', label: 'Comportamento offensivo', icon: 'warning' },
    { id: 'spam', label: 'Spam o pubblicità', icon: 'megaphone' },
    { id: 'fraud', label: 'Possibile frode', icon: 'alert-circle' },
    { id: 'fake_profile', label: 'Profilo falso', icon: 'person-remove' },
    { id: 'inappropriate', label: 'Comportamento inappropriato', icon: 'eye-off' },
    { id: 'other', label: 'Altro', icon: 'ellipsis-horizontal' },
  ],
};

export const ReportModal: React.FC<ReportModalProps> = ({
  visible,
  onClose,
  reportType,
  targetId,
  targetName,
  token,
}) => {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reasons = REPORT_REASONS[reportType];

  const handleSubmit = async () => {
    if (!selectedReason) {
      notify(tt('Errore'), tt('Seleziona un motivo per la segnalazione'));
      return;
    }

    setSubmitting(true);
    try {
      await api.reportContent(
        reportType,
        targetId,
        selectedReason,
        description || undefined,
        token
      );
      Alert.alert(
        tt('Segnalazione inviata'),
        tt('Grazie per aiutarci a mantenere la community sicura. Esamineremo la segnalazione al più presto.'),
        [{ text: tt('OK'), onPress: onClose }]
      );
      setSelectedReason(null);
      setDescription('');
    } catch (error: any) {
      notify(tt('Errore'), error.message || tt('Impossibile inviare la segnalazione'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedReason(null);
    setDescription('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType={modalAnimation()}>
      <KeyboardSheetBackdrop style={styles.overlay} bottomSheet>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Ionicons name="flag" size={24} color={colors.accent} />
            <Text style={styles.title}>{tt('Segnala')}{' '}{reportType === 'favor' ? tt('Annuncio') : tt('Utente')}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {targetName && (
            <Text style={styles.targetInfo}>{tt('Stai segnalando:')}{' '}<Text style={styles.targetName}>{targetName}</Text>
            </Text>
          )}

          <Text style={styles.sectionTitle}>{tt('Motivo della segnalazione')}</Text>

          <View style={styles.reasonsList}>
            {reasons.map((reason) => (
              <TouchableOpacity
                key={reason.id}
                style={[
                  styles.reasonItem,
                  selectedReason === reason.id && styles.reasonItemSelected,
                ]}
                onPress={() => setSelectedReason(reason.id)}
                data-testid={`report-reason-${reason.id}`}
              >
                <View style={[
                  styles.reasonIcon,
                  selectedReason === reason.id && styles.reasonIconSelected,
                ]}>
                  <Ionicons
                    name={reason.icon as any}
                    size={20}
                    color={selectedReason === reason.id ? colors.white : colors.textMuted}
                  />
                </View>
                <Text style={[
                  styles.reasonLabel,
                  selectedReason === reason.id && styles.reasonLabelSelected,
                ]}>
                  {tt(reason.label)}
                </Text>
                {selectedReason === reason.id && (
                  <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                )}
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>{tt('Dettagli aggiuntivi (opzionale)')}</Text>
          <TextInput
            style={styles.descriptionInput}
            placeholder={tt('Descrivi il problema...')}
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            maxLength={500}
          />

          <View style={styles.buttons}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleClose}>
              <Text style={styles.cancelButtonText}>{tt('Annulla')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              data-testid="submit-report-button"
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <>
                  <Ionicons name="send" size={16} color={colors.onAccent} />
                  <Text style={styles.submitButtonText}>{tt('Invia Segnalazione')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardSheetBackdrop>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  closeButton: {
    padding: 4,
  },
  targetInfo: {
    color: colors.textMuted,
    fontSize: 14,
    marginBottom: 16,
  },
  targetName: {
    color: colors.white,
    fontWeight: '600',
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reasonsList: {
    marginBottom: 20,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  reasonItemSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.debtMuted,
  },
  reasonIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  reasonIconSelected: {
    backgroundColor: colors.accent,
  },
  reasonLabel: {
    flex: 1,
    color: colors.white,
    fontSize: 16,
  },
  reasonLabelSelected: {
    fontWeight: '600',
  },
  descriptionInput: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 14,
    color: colors.white,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.borderLight,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: colors.white,
    fontWeight: '600',
  },
  submitButton: {
    flex: 2,
    flexDirection: 'row',
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: colors.onAccent,
    fontWeight: '600',
  },
});
