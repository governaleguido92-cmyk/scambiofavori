import { Linking, Platform } from 'react-native';
import { api } from '../services/api';
import { SUPPORT_PAYMENT_URL, SUPPORT_WEB_LINK_ENABLED } from './features';
import { notify } from './notify';
import { tt } from '../i18n/tt';

interface StartSupportOptions {
  token: string | null;
  /** Se il pagamento non parte, si ripiega sulla schermata «Sostieni il Progetto». */
  fallback: () => void;
}

/**
 * «Sostieni il progetto» porta dritto al pagamento, senza passare da pagine informative.
 * Android: la pagina di pagamento Stripe (l'acquisto nell'app resta nascosto per Google Play Billing).
 * Web e iPhone: si crea il pagamento per l'utente collegato e si apre subito.
 */
export async function startSupport({ token, fallback }: StartSupportOptions): Promise<void> {
  try {
    if (SUPPORT_WEB_LINK_ENABLED) {
      await Linking.openURL(SUPPORT_PAYMENT_URL);
      return;
    }
    if (!token) {
      fallback();
      return;
    }
    // Su web Stripe deve tornare all'app, non al server
    const originUrl = Platform.OS === 'web' ? window.location.origin : process.env.EXPO_PUBLIC_BACKEND_URL;
    if (!originUrl) {
      fallback();
      return;
    }
    const result = await api.createSubscriptionCheckout(originUrl, token);
    await Linking.openURL(result.checkout_url);
  } catch (error: any) {
    notify(tt('Errore'), error?.message || tt('Impossibile aprire il pagamento'));
    fallback();
  }
}
