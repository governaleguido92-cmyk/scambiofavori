import { Platform } from 'react-native';
import Constants from 'expo-constants';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const MAX_REPORTS_PER_SESSION = 10;
const MAX_MESSAGE = 500;
const MAX_STACK = 4000;
const REPORT_TIMEOUT_MS = 8000;

export interface ErrorContext {
  route?: string;
  fatal?: boolean;
}

export interface ErrorPayload {
  message: string;
  stack: string;
  app_version: string;
  platform: string;
  route: string;
  fatal: boolean;
}

const alreadySent = new Set<string>();
let sentCount = 0;

/** Il testo dell'errore, accorciato: il server toglie comunque email e token. */
export function buildPayload(error: unknown, context: ErrorContext = {}): ErrorPayload {
  const isError = error instanceof Error;
  const message = (isError ? error.message : String(error ?? '')).trim() || 'Errore sconosciuto';
  return {
    message: message.slice(0, MAX_MESSAGE),
    stack: (isError ? error.stack ?? '' : '').slice(0, MAX_STACK),
    app_version: Constants.expoConfig?.version ?? '',
    platform: Platform.OS,
    route: (context.route ?? '').slice(0, 100),
    fatal: context.fatal ?? false,
  };
}

/**
 * Segnala un errore al nostro server, in silenzio: non deve mai causare altri errori né rallentare l'app.
 * Al massimo 10 segnalazioni per avvio e mai due volte lo stesso errore nello stesso avvio.
 */
export function reportError(error: unknown, context: ErrorContext = {}): void {
  if (__DEV__ || !API_URL || sentCount >= MAX_REPORTS_PER_SESSION) return;
  const payload = buildPayload(error, context);
  const key = `${payload.message}|${payload.stack.split('\n')[0]}`;
  if (alreadySent.has(key)) return;
  alreadySent.add(key);
  sentCount += 1;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REPORT_TIMEOUT_MS) : null;
  fetch(`${API_URL}/api/client-errors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: controller?.signal,
  })
    .catch(() => undefined) // senza rete l'errore non si segnala, e va bene così
    .finally(() => { if (timer) clearTimeout(timer); });
}

type GlobalErrorHandler = (error: unknown, isFatal?: boolean) => void;
interface ErrorUtilsLike {
  getGlobalHandler: () => GlobalErrorHandler;
  setGlobalHandler: (handler: GlobalErrorHandler) => void;
}

let installed = false;

/** Intercetta gli errori JavaScript non gestiti, li segnala e lascia fare al gestore di prima (la schermata rossa o la chiusura). */
export function installErrorReporting(): void {
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (installed || !errorUtils) return;
  installed = true;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    reportError(error, { fatal: !!isFatal });
    previous(error, isFatal);
  });
}
