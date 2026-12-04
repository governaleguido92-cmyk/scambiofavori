import { GranelloIcon } from '../../src/components/GranelloIcon';
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
 Image } from 'react-native';
import { AppTextInput as TextInput } from '../../src/components/AppTextInput';
import { useRouter, Link, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';
import RegistrationOnboarding from '../../src/components/RegistrationOnboarding';
import { routeAfterRegistration } from '../../src/utils/afterRegistration';
import { checkBirthDate, formatBirthInput, MIN_AGE } from '../../src/utils/birthDate';
import colors from '../../src/theme/colors';
import { notify } from '../../src/utils/notify';
import { tt, tx } from '../../src/i18n/tt';
import { hitSlopFor } from '../../src/utils/touch';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { verify } = useLocalSearchParams<{ verify?: string }>();
  // Se si arriva dal login con un'email da verificare, si parte direttamente dal passo del codice
  const verifyUserId = typeof verify === 'string' && verify ? verify : null;
  const [showOnboarding, setShowOnboarding] = useState(!verifyUserId);
  const [verificationStep, setVerificationStep] = useState(!!verifyUserId);
  const [userId, setUserId] = useState<string | null>(verifyUserId);
  const [verificationCode, setVerificationCode] = useState('');
  const [resending, setResending] = useState(false);
  const { register, loginWithToken } = useAuth();
  const router = useRouter();

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
  };

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      notify(tt('Errore'), tt('Compila tutti i campi'));
      return;
    }

    const birth = checkBirthDate(birthDate);
    if (!birth.ok) {
      notify(
        tt('Errore'),
        birth.reason === 'underage'
          ? tx('Devi avere almeno {0} anni per iscriverti.', [MIN_AGE])
          : tt('Inserisci la tua data di nascita nel formato gg/mm/aaaa')
      );
      return;
    }

    if (password !== confirmPassword) {
      notify(tt('Errore'), tt('Le password non corrispondono'));
      return;
    }

    if (password.length < 8) {
      notify(tt('Errore'), tt('La password deve essere di almeno 8 caratteri'));
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      notify(tt('Errore'), tt('Inserisci un indirizzo email valido'));
      return;
    }

    setIsLoading(true);
    try {
      const result = await register(email.trim(), password, name.trim(), referralCode || undefined, birth.iso);
      if (result.requiresVerification && result.userId) {
        setUserId(result.userId);
        setVerificationStep(true);
      } else {
        router.replace((await routeAfterRegistration()) as never);
      }
    } catch (error: any) {
      notify(tt('Errore'), error.message || tt('Registrazione fallita'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode || verificationCode.length !== 6 || !userId) {
      notify(tt('Errore'), tt('Inserisci il codice a 6 cifre'));
      return;
    }
    setIsLoading(true);
    try {
      const response = await api.verifyEmailCode(userId, verificationCode);
      if (response.token && response.user) {
        // La destinazione si decide prima dell'accesso, così termini e slide non compaiono per un attimo sopra la pagina
        const nextRoute = await routeAfterRegistration();
        await loginWithToken(response.token, response.user);
        router.replace(nextRoute as never);
      }
    } catch (error: any) {
      notify(tt('Errore'), error.message || tt('Codice non valido'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!userId) return;
    setResending(true);
    try {
      await api.resendVerificationCode(userId);
      notify(tt('Fatto'), tt('Nuovo codice inviato alla tua email'));
    } catch (error: any) {
      notify(tt('Errore'), error.message || tt('Impossibile reinviare il codice'));
    } finally {
      setResending(false);
    }
  };

  // Show onboarding slides first
  if (showOnboarding) {
    return <RegistrationOnboarding onComplete={handleOnboardingComplete} />;
  }

  // Verification step
  if (verificationStep) {
    return (
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setVerificationStep(false)}
            >
              <Ionicons name="arrow-back" size={24} color={colors.white} />
            </TouchableOpacity>

            <View style={styles.header}>
              <View style={styles.verifyIconContainer}>
                <Ionicons name="mail" size={40} color={colors.accent} />
              </View>
              <Text style={styles.title}>{tt('Verifica Email')}</Text>
              <Text style={styles.subtitle}>{tt('Abbiamo inviato un codice a')}{'\n'}
                <Text style={styles.emailHighlight}>{email}</Text>
              </Text>
            </View>

            <View style={styles.form}>
              <View style={styles.codeInputContainer}>
                <TextInput
                  style={styles.codeInput}
                  placeholder="000000"
                  placeholderTextColor={colors.textMuted}
                  value={verificationCode}
                  onChangeText={setVerificationCode}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                  data-testid="verification-code-input"
                />
              </View>

              <TouchableOpacity
                style={styles.registerButton}
                onPress={handleVerifyCode}
                disabled={isLoading}
                data-testid="verify-code-button"
              >
                {isLoading ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Text style={styles.registerButtonText}>{tt('Verifica')}</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendButton}
                onPress={handleResendCode}
                disabled={resending}
              >
                <Text style={styles.resendText}>{tt('Non hai ricevuto il codice?')}{' '}
                  <Text style={styles.resendLink}>
                    {resending ? tt('Invio...') : tt('Reinvia')}
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login'))}
            accessibilityRole="button"
            accessibilityLabel={tt('Indietro')}
          >
            <Ionicons name="arrow-back" size={24} color={colors.white} />
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Image
                source={require('../../assets/images/logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.title}>{tt('Crea Account')}</Text>
            <Text style={styles.subtitle}>{tt('Unisciti alla community')}</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Nome')}
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Email')}
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Password')}
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} hitSlop={hitSlopFor(20)} accessibilityRole="button" accessibilityLabel={showPassword ? tt('Nascondi la password') : tt('Mostra la password')}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Conferma Password')}
                placeholderTextColor={colors.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
              />
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="calendar-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Data di nascita (gg/mm/aaaa)')}
                placeholderTextColor={colors.textMuted}
                value={birthDate}
                onChangeText={(value) => setBirthDate(formatBirthInput(value))}
                keyboardType="number-pad"
                maxLength={10}
                accessibilityLabel={tt('Data di nascita')}
                data-testid="birth-date-input"
              />
            </View>
            <Text style={styles.birthHint}>{tx('Serve per verificare che tu sia maggiorenne ({0}+). Non la mostriamo a nessuno.', [MIN_AGE])}</Text>

            <View style={styles.inputContainer}>
              <Ionicons name="gift-outline" size={20} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={tt('Codice Referral (opzionale)')}
                placeholderTextColor={colors.textMuted}
                value={referralCode}
                onChangeText={setReferralCode}
                autoCapitalize="characters"
                maxLength={8}
              />
            </View>

            <TouchableOpacity
              style={styles.registerButton}
              onPress={handleRegister}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={styles.registerButtonText}>{tt('Registrati')}</Text>
              )}
            </TouchableOpacity>

            <View style={styles.bonusContainer}>
              <GranelloIcon size={28} />
              <Text style={styles.bonusText}>{tt('Riceverai 3 Granelli di benvenuto!')}</Text>
            </View>

            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>{tt('Hai già un account?')}{' '}</Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.loginLink}>{tt('Accedi')}</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.white,
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textMuted,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 24,
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: colors.white,
    fontSize: 16,
  },
  birthHint: { color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: -8, marginBottom: 14, paddingHorizontal: 4 },
  registerButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  registerButtonText: {
    color: colors.onAccent,
    fontSize: 18,
    fontWeight: 'bold',
  },
  bonusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 8,
  },
  bonusIcon: {
    fontSize: 24,
  },
  bonusText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '600',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  loginText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  loginLink: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  logoImage: {
    width: 100,
    height: 100,
  },
  // Verification styles
  verifyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.accent + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emailHighlight: {
    color: colors.accent,
    fontWeight: '600',
  },
  codeInputContainer: {
    marginBottom: 24,
  },
  codeInput: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    height: 70,
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.white,
    letterSpacing: 12,
    paddingHorizontal: 20,
  },
  resendButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  resendText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  resendLink: {
    color: colors.accent,
    fontWeight: '600',
  },
});
