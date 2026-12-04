import { Platform } from 'react-native';

/**
 * The Supporter perk (golden-heart badge) is paid through Stripe. Google Play requires Google Play Billing for
 * digital benefits sold inside an app, so on Android the purchase is hidden. Web (and later iOS) keep it.
 * Existing supporters keep their badge everywhere.
 */
export const SUPPORTER_PURCHASE_ENABLED: boolean = Platform.OS !== 'android';

/**
 * On Android the in-app purchase is hidden (see above); a plain link to the project's web page lets people who want to
 * help find it. The page describes a voluntary contribution that unlocks nothing inside the app.
 */
export const SUPPORT_WEB_LINK_ENABLED: boolean = Platform.OS === 'android';
export const SUPPORT_WEB_URL = 'https://scambiofavori.it/sostieni';
/** Pagina di pagamento Stripe del contributo (la stessa del pulsante nella pagina «Sostieni» del sito). */
export const SUPPORT_PAYMENT_URL = 'https://buy.stripe.com/aFa28seycbsB1Qza5ogYU00';
