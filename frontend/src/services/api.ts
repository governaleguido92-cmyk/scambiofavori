import { Platform } from 'react-native';
import { getConfirmationPosition } from '../utils/confirmPosition';

// Production backend URL from environment variable
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const QR_REQUEST_TIMEOUT_MS = 15000;

if (!API_URL) {
  console.error('EXPO_PUBLIC_BACKEND_URL is not set!');
}

// Helper to get full URL for uploaded images
export const getImageUrl = (path: string | undefined | null): string | undefined => {
  if (!path) return undefined;
  if (path.startsWith('http')) return path;
  return `${API_URL}${path}`;
};

// Currency renamed to "Granelli"
export const CURRENCY_NAME = "Granelli";

// Ethical tags for reviews
export interface EthicalTag {
  id: string;
  label: string;
  icon: string;
}

// Chat Messages
export interface ChatMessage {
  message_id: string;
  favor_id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  is_system: boolean;
  blocked: boolean;
  off_app_contact?: boolean;
  created_at: string;
}

export interface BadgeRequirement {
  type: string;
  value: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  earned_at?: string;
  /** Cosa serve per ottenerlo (il server lo manda per tutti i badge). */
  requirement?: BadgeRequirement;
}

export interface BadgeProgress {
  current: number;
  target: number;
  earned: boolean;
  /** Per ora non si può ottenere (es. troppi annullamenti per "Puntuale"). */
  blocked: boolean;
}

export interface PublicProfile {
  user_id: string;
  bio?: string | null;
  name: string;
  picture?: string | null;
  title: string;
  badge_details: { id: string; name: string; icon: string; color: string }[];
  skills: string[];
  average_rating: number;
  total_favors_given: number;
  total_favors_received: number;
  reviews_count: number;
  recent_reviews: { reviewer_name: string; rating: number; comment?: string | null; created_at: string }[];
  member_since: string | null;
  phone_verified: boolean;
  identity_verified: boolean;
  late_cancellations: number;
  cancel_rate: number;
  is_supporter: boolean;
  vouch_count: number;
  trust_level: number;
}

export interface User {
  user_id: string;
  /** "Chi sono": breve presentazione pubblica. */
  bio?: string | null;
  email: string;
  name: string;
  picture?: string;
  phone_verified?: boolean;
  phone_masked?: string | null;
  granelli: number;  // Renamed to Granelli
  total_favors_given: number;
  total_favors_received: number;
  micro_favors_completed: number;
  total_hours_helped: number;
  total_donations: number;
  average_rating: number;
  average_kindness: number;
  average_impact: number;
  perfect_reviews_count: number;
  referral_code: string;
  referred_by?: string;
  successful_referrals: number;
  badges: string[];
  title: string;
  is_vulnerable: boolean;
  identity_verified: boolean;
  community_score: number;
  social_impact_score: number;  // New: Social Impact Bar
  can_access_solidarity_fund: boolean;
  is_supporter: boolean;  // Supporter subscription status
  // Social Debt Limit fields
  reliability_score: number;
  debt_start_date?: string;
  last_activity_date?: string;
  in_debt_recovery: boolean;
  /** Ha pubblicato o accettato almeno un favore: prima Quartiere, Messaggi e I Miei sono chiusi. */
  has_started?: boolean;
  approximate_latitude?: number;
  approximate_longitude?: number;
  neighborhood?: string;
  created_at: string;
}

export interface Category {
  name: string;
  icon: string;
  is_micro: boolean;
}

export interface AreaMessage {
  message_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
  mine: boolean;
  /** Distanza approssimata in km (arrotondata ai 5 km); null per i propri messaggi. */
  distance_km: number | null;
  off_app_contact: boolean;
  /** Se è una risposta: il messaggio originale (id) e un'anteprima del suo testo. */
  reply_to?: string | null;
  reply_preview?: { author_name: string; content: string } | null;
}

/** Conversazione privata nata da un avviso o da un evento del quartiere. */
export interface ContactThread {
  thread_id: string;
  kind: 'notice' | 'event';
  ref_id: string;
  ref_title: string;
  other_id: string;
  other_name: string;
}

export interface ContactSummary extends ContactThread {
  last_message: string | null;
  last_message_at: string;
  unread: boolean;
}

export interface ContactMessage {
  message_id: string;
  content: string;
  created_at: string;
  mine: boolean;
  sender_name: string;
}

export type AvailabilityStatus = 'none' | 'pending' | 'yes' | 'no';

export interface AvailabilityAnswer {
  status: AvailabilityStatus;
  check_id?: string;
}

/** Una domanda «è ancora disponibile?» che aspetta la risposta di chi ha pubblicato il favore. */
export interface PendingAvailability {
  check_id: string;
  favor_id: string;
  favor_title: string;
  asker_name: string;
  created_at: string;
}

export interface WeatherDay {
  min: number;
  max: number;
  rain_chance: number;
  description: string;
  icon: string;
}

export interface NeighborhoodWeather {
  temperature: number;
  feels_like: number;
  wind_kmh: number;
  description: string;
  icon: string;
  today: WeatherDay;
  tomorrow: WeatherDay;
  source: string;
}

export interface NeighborhoodNotice {
  notice_id: string;
  author_id: string;
  author_name: string;
  category: string;
  text: string;
  mine: boolean;
  created_at: string;
  distance_km: number | null;
}

export interface NeighborhoodEvent {
  event_id: string;
  kind: 'evento' | 'ritrovo';
  title: string;
  description: string;
  place: string;
  starts_at: string;
  author_id: string;
  author_name: string;
  mine: boolean;
  attendees: number;
  going: boolean;
  distance_km: number | null;
}

export interface NeighborhoodIntro {
  intro_id: string;
  author_id: string;
  author_name: string;
  text: string;
  mine: boolean;
  welcomes: number;
  welcomed: boolean;
  created_at: string;
  distance_km: number | null;
}

export interface ModerationReport {
  report_id: string;
  source: 'general' | 'chat';
  status: string;
  priority: 'high' | 'normal';
  reason: string | null;
  description: string | null;
  created_at: string;
  reporter_name: string;
  favor_id: string | null;
  target: { kind: string; type: string; id: string; summary: string };
  reported_user: { user_id: string; name: string; safety_hold: boolean; reports_total: number } | null;
}

export interface HeldUser {
  user_id: string;
  name: string | null;
  alerts: number;
  held_at: string | null;
}

export interface TrustStatus {
  trust_level: number;
  is_new_user: boolean;
  favors_to_next_level: number | null;
  max_open_favors: number | null;
  max_hours: number | null;
  vouch_count: number;
  safety_hold: boolean;
}

export interface Reputation {
  completed: number;
  late_cancellations: number;
  cancel_rate: number;
}

export interface Favor {
  favor_id: string;
  creator_id: string;
  creator_name: string;
  creator_title: string;
  creator_is_supporter: boolean;  // For golden badge display
  type: 'offer' | 'request';
  title: string;
  description: string;
  category: string;
  duration_hours: number;
  granelli_cost: number;  // Renamed from credits_cost
  status: 'active' | 'accepted' | 'completed' | 'cancelled';
  accepted_by?: string;
  accepted_by_name?: string;
  approximate_latitude?: number;
  approximate_longitude?: number;
  exact_latitude?: number;
  exact_longitude?: number;
  address?: string;
  distance_km?: number;
  creator_in_debt: boolean;  // For priority highlighting
  validity_days: number;  // Durata annuncio in giorni (1-5), per le app vecchie
  validity_hours?: number;  // Durata annuncio in ore (1-120); manca nei favori creati prima
  expires_at?: string;  // Data scadenza
  qr_code?: string;
  checkin_completed: boolean;
  created_at: string;
  completed_at?: string;
}

// Debt Status Response
export interface DebtStatus {
  granelli: number;
  in_debt: boolean;
  can_request: boolean;
  debt_limit: number;
  reliability_score: number;
  in_debt_recovery: boolean;
  message?: string;
}

export interface ThanksEntry {
  thanks_id: string;
  favor_id: string;
  favor_title: string;
  giver_id: string;
  giver_name: string;
  receiver_id: string;
  receiver_name: string;
  message: string;
  created_at: string;
}

export interface Review {
  review_id: string;
  favor_id: string;
  reviewer_id: string;
  reviewer_name: string;
  reviewed_id: string;
  rating: number;
  kindness_rating: number;
  impact_rating: number;
  comment?: string;
  public_thanks?: string;
  created_at: string;
}

export interface Donation {
  donation_id: string;
  donor_id: string;
  donor_name: string;
  recipient_id?: string;
  recipient_name?: string;
  amount: number;
  message?: string;
  is_solidarity_fund: boolean;
  created_at: string;
}

export interface AuthResponse {
  user?: User;
  token?: string;
  requiresVerification?: boolean;
  userId?: string;
  message?: string;
  demo_code?: string;  // Only in development
}

export interface FavorCreateData {
  type: 'offer' | 'request';
  title: string;
  description: string;
  category: string;
  duration_hours: number;
  validity_days?: number;
  validity_hours?: number;
  latitude?: number;
  longitude?: number;
  address?: string;
  is_micro?: boolean;
}

export type { ConversationSummary } from '../utils/conversations';

export interface ChatStatus {
  status: string;
  read_only: boolean;
  read_only_reason: string | null;
  favor_status: string;
  favor_title: string;
  granelli_cost: number;
}

export interface Notification {
  notification_id: string;
  user_id: string;
  type: string; // "skill_match", "favor_update", "system", "new_message", "favor_completed"
  title: string;
  message: string;
  favor_id?: string;
  related_id?: string;
  read: boolean;
  created_at: string;
}

export interface PattoContent {
  title: string;
  subtitle: string;
  encouraged: { title: string; icon: string; description: string }[];
  forbidden: { title: string; icon: string; description: string }[];
  currency_explanation: {
    name: string;
    symbol: string;
    meaning: string;
    exchange_rate: string;
  };
}

export interface CurrencyInfo {
  name: string;
  symbol: string;
  welcome_bonus: number;
  per_hour: number;
  referral_bonus: number;
  explanation: {
    name: string;
    symbol: string;
    meaning: string;
    exchange_rate: string;
  };
}

export interface FavorUpdateData {
  title?: string;
  description?: string;
  category?: string;
  duration_hours?: number;
  validity_days?: number;
  validity_hours?: number;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  category: string;
  distance_m: number;
  street?: string | null;
}

export interface PlacesResponse {
  places: PlaceSuggestion[];
  attribution: string;
  radius_km?: number;
}

/** Il server chiede di verificare il telefono prima di pubblicare o accettare un favore. */
export class PhoneRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhoneRequiredError';
  }
}

export class EmailUnverifiedError extends Error {
  userId: string;
  constructor(message: string, userId: string) {
    super(message);
    this.name = 'EmailUnverifiedError';
    this.userId = userId;
  }
}

const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Errore di rete' }));
    if (response.status === 403 && response.headers.get('x-email-unverified') === 'true') {
      throw new EmailUnverifiedError(error.detail || 'Verifica la tua email', response.headers.get('x-user-id') || '');
    }
    if (response.status === 403 && response.headers.get('x-phone-required') === 'true') {
      throw new PhoneRequiredError(error.detail || 'Verifica il tuo telefono');
    }
    throw new Error(error.detail || 'Si è verificato un errore');
  }
  return response.json();
};

const getHeaders = (token?: string) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Bypass-Tunnel-Reminder': 'true', // Required for localtunnel
    // Dice al server che questa app sa chiedere «è ancora disponibile?» prima di accettare un favore
    'X-Availability-Check': '1',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  // Auth
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email, password }),
      credentials: 'include',
    });
    return handleResponse(response);
  },

  register: async (email: string, password: string, name: string, referralCode?: string, birthDate?: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email, password, name, referral_code: referralCode, birth_date: birthDate }),
    });
    return handleResponse(response);
  },

  verifyEmailCode: async (userId: string, code: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_URL}/api/auth/verify-email`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ user_id: userId, code }),
    });
    return handleResponse(response);
  },

  resendVerificationCode: async (userId: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/auth/resend-code`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ user_id: userId }),
    });
    return handleResponse(response);
  },

  registerPushToken: async (pushToken: string, token: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/push-token`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ push_token: pushToken }),
    });
    return handleResponse(response);
  },

  getNotificationPreferences: async (token: string): Promise<Record<string, boolean>> => {
    const response = await fetch(`${API_URL}/api/notification-preferences`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  updateNotificationPreferences: async (prefs: Record<string, boolean>, token: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/notification-preferences`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify(prefs),
    });
    return handleResponse(response);
  },

  forgotPassword: async (email: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email }),
    });
    return handleResponse(response);
  },

  resetPassword: async (email: string, code: string, new_password: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email, code, new_password }),
    });
    return handleResponse(response);
  },

  recoverUsername: async (email: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/auth/recover-username`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email }),
    });
    return handleResponse(response);
  },

  verifyUsernameRecovery: async (email: string, code: string): Promise<{ username: string; message: string }> => {
    const response = await fetch(`${API_URL}/api/auth/verify-username-recovery`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email, code }),
    });
    return handleResponse(response);
  },

  /** Nonce monouso firmato dal server da mettere nella richiesta a Google. */
  getGoogleNonce: async (): Promise<{ nonce: string; enabled: boolean }> => {
    const response = await fetch(`${API_URL}/api/auth/google/nonce`, { headers: getHeaders() });
    return handleResponse(response);
  },

  googleLogin: async (idToken: string, nonce: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_URL}/api/auth/google`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ id_token: idToken, nonce }),
      credentials: 'include',
    });
    return handleResponse(response);
  },

  appleAuth: async (identityToken: string, userId: string, email?: string, fullName?: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_URL}/api/auth/apple`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ 
        identity_token: identityToken, 
        user_id: userId,
        email: email,
        full_name: fullName
      }),
      credentials: 'include',
    });
    return handleResponse(response);
  },

  getMe: async (token: string): Promise<User> => {
    const response = await fetch(`${API_URL}/api/auth/me`, {
      headers: getHeaders(token),
      credentials: 'include',
    });
    return handleResponse(response);
  },

  logout: async (token: string): Promise<void> => {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: 'POST',
      headers: getHeaders(token),
      credentials: 'include',
    });
  },

  // Categories
  getCategories: async (): Promise<Category[]> => {
    const response = await fetch(`${API_URL}/api/categories`);
    return handleResponse(response);
  },

  // Badges
  getAllBadges: async (): Promise<Badge[]> => {
    const response = await fetch(`${API_URL}/api/badges`);
    return handleResponse(response);
  },

  getBadgeProgress: async (token: string): Promise<Record<string, BadgeProgress>> => {
    const response = await fetch(`${API_URL}/api/badges/progress`, { headers: getHeaders(token) });
    const body: { progress: Record<string, BadgeProgress> } = await handleResponse(response);
    return body.progress;
  },

  getMyBadges: async (token: string): Promise<Badge[]> => {
    const response = await fetch(`${API_URL}/api/badges/my`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Ethical Tags for Reviews
  getEthicalTags: async (): Promise<EthicalTag[]> => {
    const response = await fetch(`${API_URL}/api/ethical-tags`);
    return handleResponse(response);
  },

  // Social Debt Limit System
  getDebtStatus: async (token: string): Promise<DebtStatus> => {
    const response = await fetch(`${API_URL}/api/debt-status`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  requestDebtRecovery: async (token: string): Promise<{ success: boolean; amount_received: number; new_balance: number; returned_positive: boolean; message: string }> => {
    const response = await fetch(`${API_URL}/api/debt-recovery/request`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Chat Messages
  getMessages: async (favorId: string, token: string): Promise<ChatMessage[]> => {
    const response = await fetch(`${API_URL}/api/messages/${favorId}`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  sendMessage: async (favorId: string, content: string, token: string): Promise<any> => {
    const response = await fetch(`${API_URL}/api/messages`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ favor_id: favorId, content }),
    });
    return handleResponse(response);
  },

  getChatStatus: async (favorId: string, token: string): Promise<ChatStatus> => {
    const response = await fetch(`${API_URL}/api/chat/status/${favorId}`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  /** Luoghi pubblici vicino al favore (OpenStreetMap), per scegliere il punto d'incontro. */
  getMeetingPlaces: async (
    favorId: string,
    search: { category?: string; q?: string },
    token: string,
    signal?: AbortSignal
  ): Promise<PlacesResponse> => {
    const params = new URLSearchParams();
    if (search.category) params.set('category', search.category);
    if (search.q) params.set('q', search.q);
    const response = await fetch(`${API_URL}/api/favors/${encodeURIComponent(favorId)}/places?${params.toString()}`, {
      headers: getHeaders(token),
      signal,
    });
    return handleResponse(response);
  },

  /** Luoghi pubblici entro 15 km dalla tua zona (OpenStreetMap), per eventi e avvisi del quartiere. */
  getNeighborhoodPlaces: async (
    search: { category?: string; q?: string },
    token: string,
    signal?: AbortSignal
  ): Promise<PlacesResponse> => {
    const params = new URLSearchParams();
    if (search.category) params.set('category', search.category);
    if (search.q) params.set('q', search.q);
    const response = await fetch(`${API_URL}/api/neighborhood/places?${params.toString()}`, { headers: getHeaders(token), signal });
    return handleResponse(response);
  },

  reportUserInChat: async (
    favorId: string, 
    reportedUserId: string, 
    reason: string, 
    description: string,
    token: string
  ): Promise<{ message: string; report_id: string }> => {
    const response = await fetch(`${API_URL}/api/chat/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({
        favor_id: favorId,
        reported_user_id: reportedUserId,
        reason,
        description,
      }),
    });
    return handleResponse(response);
  },

  getUnreadCount: async (favorId: string, token: string): Promise<{ unread: number }> => {
    const response = await fetch(`${API_URL}/api/messages/${favorId}/unread`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Il Nostro Patto
  getPatto: async (): Promise<PattoContent> => {
    const response = await fetch(`${API_URL}/api/patto`);
    return handleResponse(response);
  },

  // Currency Info
  getCurrencyInfo: async (): Promise<CurrencyInfo> => {
    const response = await fetch(`${API_URL}/api/currency`);
    return handleResponse(response);
  },

  // Favors
  getFavors: async (params?: {
    type?: string;
    category?: string;
    status?: string;
    is_micro?: boolean;
      latitude?: number;
    longitude?: number;
    max_distance_km?: number;
  }, token?: string): Promise<Favor[]> => {
    const searchParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value));
        }
      });
    }
    const url = `${API_URL}/api/favors${searchParams.toString() ? `?${searchParams}` : ''}`;
    const response = await fetch(url, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getFavor: async (favorId: string, token?: string): Promise<Favor> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}`, {
      headers: token ? getHeaders(token) : {},
    });
    return handleResponse(response);
  },

  getMyFavors: async (token: string): Promise<Favor[]> => {
    const response = await fetch(`${API_URL}/api/favors/my`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  createFavor: async (data: FavorCreateData, token: string): Promise<Favor> => {
    const response = await fetch(`${API_URL}/api/favors`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },

  /** Modifica un favore proprio che nessuno ha ancora accettato. Solo i campi inviati cambiano. */
  updateFavor: async (favorId: string, data: FavorUpdateData, token: string): Promise<Favor> => {
    const response = await fetch(`${API_URL}/api/favors/${encodeURIComponent(favorId)}`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },

  acceptFavor: async (favorId: string, token: string): Promise<Favor> => {
    const response = await fetch(`${API_URL}/api/favors/accept`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ favor_id: favorId }),
    });
    return handleResponse(response);
  },

  completeFavor: async (favorId: string, token: string): Promise<Favor> => {
    // La conferma richiede di essere vicini al luogo del favore: si manda la posizione se disponibile
    const position = await getConfirmationPosition();
    const response = await fetch(`${API_URL}/api/favors/complete`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({
        favor_id: favorId,
        ...(position ? { latitude: position.latitude, longitude: position.longitude, accuracy_meters: position.accuracy } : {}),
      }),
    });
    return handleResponse(response);
  },

  cancelFavor: async (favorId: string, token: string): Promise<void> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}`, {
      method: 'DELETE',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Reviews & Bacheca dei Grazie
  createReview: async (
    favorId: string,
    rating: number,
    kindnessRating: number,
    impactRating: number,
    comment: string | undefined,
    publicThanks: string | undefined,
    token: string
  ): Promise<Review> => {
    const response = await fetch(`${API_URL}/api/reviews`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({
        favor_id: favorId,
        rating,
        kindness_rating: kindnessRating,
        impact_rating: impactRating,
        comment,
        public_thanks: publicThanks,
      }),
    });
    return handleResponse(response);
  },

  getThanksBoard: async (token: string, limit: number = 20): Promise<ThanksEntry[]> => {
    const response = await fetch(`${API_URL}/api/thanks?limit=${limit}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getFavorReviews: async (favorId: string, token: string): Promise<Review[]> => {
    const response = await fetch(`${API_URL}/api/reviews/favor/${favorId}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getUserReviews: async (userId: string, token: string): Promise<Review[]> => {
    const response = await fetch(`${API_URL}/api/reviews/user/${userId}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  // Profilo pubblico di un utente (serve l'accesso)
  getUserPublicProfile: async (userId: string, token: string): Promise<PublicProfile> => {
    const response = await fetch(`${API_URL}/api/users/${userId}/public`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  /** Impostazioni pubbliche del server (senza accesso): oggi solo se il telefono va verificato alla registrazione. */
  getAppConfig: async (): Promise<{ phone_verification_required: boolean }> => {
    const response = await fetch(`${API_URL}/api/config`);
    return handleResponse(response);
  },

  // Quartiere: chat tra chi ha un favore attivo entro 15 km
  getAreaChat: async (token: string): Promise<{ messages: AreaMessage[]; radius_km: number }> => {
    const response = await fetch(`${API_URL}/api/area-chat`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getNeighborhoodNews: async (token: string): Promise<{ notices: NeighborhoodNotice[]; reason?: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/news`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  publishNotice: async (category: string, text: string, token: string): Promise<{ notice_id: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/notices`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ category, text }),
    });
    return handleResponse(response);
  },

  deleteNotice: async (noticeId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/notices/${noticeId}`, { method: 'DELETE', headers: getHeaders(token) });
    return handleResponse(response);
  },

  reportNotice: async (noticeId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/notices/${noticeId}/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    });
    return handleResponse(response);
  },

  getNeighborhoodEvents: async (token: string): Promise<{ events: NeighborhoodEvent[]; reason?: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/events`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  createNeighborhoodEvent: async (
    event: { kind: string; title: string; description: string; place: string; starts_at: string },
    token: string
  ): Promise<{ event_id: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/events`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify(event),
    });
    return handleResponse(response);
  },

  joinNeighborhoodEvent: async (eventId: string, token: string): Promise<{ going: boolean }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/events/${eventId}/join`, { method: 'POST', headers: getHeaders(token) });
    return handleResponse(response);
  },

  deleteNeighborhoodEvent: async (eventId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/events/${eventId}`, { method: 'DELETE', headers: getHeaders(token) });
    return handleResponse(response);
  },

  reportNeighborhoodEvent: async (eventId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/events/${eventId}/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    });
    return handleResponse(response);
  },

  getNeighborhoodIntros: async (token: string): Promise<{ intros: NeighborhoodIntro[]; reason?: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/intros`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  writeNeighborhoodIntro: async (text: string, token: string): Promise<{ intro_id: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/intro`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify({ text }),
    });
    return handleResponse(response);
  },

  withdrawNeighborhoodIntro: async (token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/intro`, { method: 'DELETE', headers: getHeaders(token) });
    return handleResponse(response);
  },

  welcomeNeighborhoodIntro: async (introId: string, token: string): Promise<{ welcomed: boolean }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/intros/${introId}/welcome`, { method: 'POST', headers: getHeaders(token) });
    return handleResponse(response);
  },

  reportNeighborhoodIntro: async (introId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/intros/${introId}/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    });
    return handleResponse(response);
  },

  // Moderazione: solo per gli account abilitati dal titolare
  getModerationMe: async (token: string): Promise<{ moderator: boolean }> => {
    const response = await fetch(`${API_URL}/api/admin/moderation/me`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getModerationReports: async (token: string, includeHandled: boolean): Promise<{ reports: ModerationReport[] }> => {
    const response = await fetch(`${API_URL}/api/admin/moderation/reports?status=${includeHandled ? 'all' : 'pending'}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getModerationHeldUsers: async (token: string): Promise<{ users: HeldUser[] }> => {
    const response = await fetch(`${API_URL}/api/admin/moderation/held-users`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  moderationAction: async (reportId: string, action: string, note: string, token: string): Promise<{ status: string }> => {
    const response = await fetch(`${API_URL}/api/admin/moderation/reports/${encodeURIComponent(reportId)}/action`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ action, note: note || null }),
    });
    return handleResponse(response);
  },

  getNeighborhoodWeather: async (token: string): Promise<{ weather: NeighborhoodWeather | null; reason?: string }> => {
    const response = await fetch(`${API_URL}/api/neighborhood/weather`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getNeighborhoodCity: async (
    token: string,
    position?: { latitude: number; longitude: number } | null
  ): Promise<{ city: string | null; reason?: string }> => {
    const query = position ? `?latitude=${position.latitude}&longitude=${position.longitude}` : '';
    const response = await fetch(`${API_URL}/api/neighborhood/city${query}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  postAreaChat: async (content: string, token: string, replyTo?: string): Promise<{ message_id: string }> => {
    const response = await fetch(`${API_URL}/api/area-chat`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ content, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    return handleResponse(response);
  },

  /** Quante risposte nuove hai nel quartiere (il numero sull'icona della casa). */
  getAreaUnread: async (token: string): Promise<{ count: number }> => {
    const response = await fetch(`${API_URL}/api/area-chat/unread`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  markAreaSeen: async (token: string): Promise<{ ok: boolean }> => {
    const response = await fetch(`${API_URL}/api/area-chat/seen`, { method: 'POST', headers: getHeaders(token), body: JSON.stringify({}) });
    return handleResponse(response);
  },

  // Contatto privato da un avviso o da un evento
  openContact: async (kind: 'notice' | 'event', refId: string, token: string): Promise<ContactThread> => {
    const response = await fetch(`${API_URL}/api/contacts`, { method: 'POST', headers: getHeaders(token), body: JSON.stringify({ kind, ref_id: refId }) });
    return handleResponse(response);
  },

  getContacts: async (token: string): Promise<{ threads: ContactSummary[] }> => {
    const response = await fetch(`${API_URL}/api/contacts`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getContact: async (threadId: string, token: string): Promise<{ thread: ContactThread; messages: ContactMessage[] }> => {
    const response = await fetch(`${API_URL}/api/contacts/${threadId}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  sendContactMessage: async (threadId: string, content: string, token: string): Promise<{ message_id: string }> => {
    const response = await fetch(`${API_URL}/api/contacts/${threadId}/messages`, { method: 'POST', headers: getHeaders(token), body: JSON.stringify({ content }) });
    return handleResponse(response);
  },

  // «Il favore è ancora disponibile?»
  askAvailability: async (favorId: string, token: string): Promise<AvailabilityAnswer> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}/availability`, { method: 'POST', headers: getHeaders(token), body: JSON.stringify({}) });
    return handleResponse(response);
  },

  getAvailability: async (favorId: string, token: string): Promise<AvailabilityAnswer> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}/availability`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getPendingAvailability: async (token: string): Promise<{ checks: PendingAvailability[] }> => {
    const response = await fetch(`${API_URL}/api/availability/pending`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  answerAvailability: async (checkId: string, available: boolean, token: string): Promise<{ status: AvailabilityStatus }> => {
    const response = await fetch(`${API_URL}/api/availability/${checkId}/answer`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ available }),
    });
    return handleResponse(response);
  },

  reportAreaMessage: async (messageId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/area-chat/${messageId}/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    });
    return handleResponse(response);
  },

  // Fiducia e sicurezza
  getDailyHours: async (token: string): Promise<{ limit: number; used: number; remaining: number }> => {
    const response = await fetch(`${API_URL}/api/users/me/daily-hours`, { headers: getHeaders(token) });
    if (!response.ok) throw new Error('Ore di oggi non disponibili');
    return response.json();
  },

  getMyTrust: async (token: string): Promise<TrustStatus> => {
    const response = await fetch(`${API_URL}/api/users/me/trust`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  getReputation: async (userId: string, token: string): Promise<Reputation> => {
    const response = await fetch(`${API_URL}/api/users/${userId}/reputation`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  vouchForUser: async (userId: string, token: string): Promise<{ message: string; vouch_count: number }> => {
    const response = await fetch(`${API_URL}/api/users/${userId}/vouch`, { method: 'POST', headers: getHeaders(token) });
    return handleResponse(response);
  },

  sendSafetyAlert: async (favorId: string, token: string): Promise<{ message: string; emergency_number: string }> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}/safety-alert`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({}),
    });
    return handleResponse(response);
  },

  remindConfirmation: async (favorId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/favors/${favorId}/remind-confirmation`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Donations
  createDonation: async (amount: number, recipientId?: string, message?: string, token?: string): Promise<Donation> => {
    const response = await fetch(`${API_URL}/api/donations`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ amount, recipient_id: recipientId, message }),
    });
    return handleResponse(response);
  },

  getSolidarityFund: async (): Promise<{ solidarity_fund_total: number; currency: string }> => {
    const response = await fetch(`${API_URL}/api/donations/fund`);
    return handleResponse(response);
  },

  getMyDonations: async (token: string): Promise<Donation[]> => {
    const response = await fetch(`${API_URL}/api/donations/my`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Users
  /** Il profilo completo si legge solo per sé: per gli altri c'è getUserPublicProfile. */
  getUserProfile: async (userId: string, token: string): Promise<User> => {
    const response = await fetch(`${API_URL}/api/users/${userId}`, { headers: getHeaders(token) });
    return handleResponse(response);
  },

  // Referral
  getReferralCode: async (token: string): Promise<{ referral_code: string; successful_referrals: number; bonus_per_referral: number; currency: string }> => {
    const response = await fetch(`${API_URL}/api/referral/code`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // QR Code (for favor check-in)
  getFavorQR: async (favorId: string, token: string): Promise<{ 
    qr_code: string; 
    qr_image: string;
    favor_id: string;
    favor_title: string;
    instructions: string;
  }> => {
    // Se il server non risponde, dopo qualche secondo si mostra un errore con «Riprova» invece di un'attesa infinita
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), QR_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${API_URL}/api/favors/${favorId}/qr-image`, {
        headers: getHeaders(token),
        signal: controller.signal,
      });
      return await handleResponse(response);
    } catch (error: any) {
      if (error?.name === 'AbortError') throw new Error('Il server ci mette troppo a rispondere. Riprova tra poco.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  },

  verifyAndCompleteQR: async (favorId: string, scannedCode: string, token: string): Promise<{
    message: string;
    favor_id: string;
    granelli_earned: number;
  }> => {
    // Chi scansiona deve essere sul posto: si manda la posizione (il server non la conserva)
    const position = await getConfirmationPosition();
    const response = await fetch(`${API_URL}/api/favors/${favorId}/verify-qr`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({
        qr_code: scannedCode,
        ...(position ? { latitude: position.latitude, longitude: position.longitude, accuracy_meters: position.accuracy } : {}),
      }),
    });
    return handleResponse(response);
  },

  // ========================
  // LEGAL & GDPR
  // ========================
  
  acceptLegalTerms: async (token: string): Promise<{ message: string; legal_accepted: boolean }> => {
    const response = await fetch(`${API_URL}/api/legal/accept`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  getLegalStatus: async (token: string): Promise<{ legal_accepted: boolean; legal_accepted_at: string | null }> => {
    const response = await fetch(`${API_URL}/api/legal/status`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  deleteAccount: async (confirmEmail: string, reason: string | undefined, token: string): Promise<{ message: string; details: string }> => {
    const response = await fetch(`${API_URL}/api/account`, {
      method: 'DELETE',
      headers: getHeaders(token),
      body: JSON.stringify({ confirm_email: confirmEmail, reason }),
    });
    return handleResponse(response);
  },

  // ========================
  // SKILLS & NOTIFICATIONS
  // ========================
  
  updateUserBio: async (bio: string, token: string): Promise<{ message: string; bio: string | null }> => {
    const response = await fetch(`${API_URL}/api/user/bio`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify({ bio }),
    });
    return handleResponse(response);
  },

  updateUserName: async (name: string, token: string): Promise<{ message: string; name: string }> => {
    const response = await fetch(`${API_URL}/api/user/name`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify({ name }),
    });
    return handleResponse(response);
  },

  updateUserSkills: async (skills: string[], token: string): Promise<{ message: string; skills: string[] }> => {
    const response = await fetch(`${API_URL}/api/user/skills`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify({ skills }),
    });
    return handleResponse(response);
  },

  getUserSkills: async (token: string): Promise<{ skills: string[] }> => {
    const response = await fetch(`${API_URL}/api/user/skills`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  requestPhoneCode: async (phone: string, token: string): Promise<{ message: string; sms_sent: boolean }> => {
    const response = await fetch(`${API_URL}/api/auth/phone/request`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ phone }),
    });
    return handleResponse(response);
  },

  verifyPhoneCode: async (code: string, phone: string, token: string): Promise<User> => {
    const response = await fetch(`${API_URL}/api/auth/phone/verify`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ code, phone }),
    });
    return handleResponse(response);
  },

  getConversations: async (token: string): Promise<import('../utils/conversations').ConversationSummary[]> => {
    const response = await fetch(`${API_URL}/api/conversations`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  getNotifications: async (token: string): Promise<any[]> => {
    const response = await fetch(`${API_URL}/api/notifications`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  markNotificationRead: async (notificationId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/notifications/read/${notificationId}`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  /** Aprendo l'elenco delle notifiche, tutte risultano lette (sparisce il pallino sulla campanella). */
  markAllNotificationsRead: async (token: string): Promise<{ message: string; marked: number }> => {
    const response = await fetch(`${API_URL}/api/notifications/read-all`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  getUnreadNotificationsCount: async (token: string): Promise<{ unread_count: number }> => {
    const response = await fetch(`${API_URL}/api/notifications/unread-count`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // ========================
  // REPORTING & BLOCKING (Store Compliance)
  // ========================

  reportContent: async (
    reportType: 'favor' | 'user',
    targetId: string,
    reason: string,
    description: string | undefined,
    token: string
  ): Promise<{ message: string; report_id: string }> => {
    const response = await fetch(`${API_URL}/api/report`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ report_type: reportType, target_id: targetId, reason, description }),
    });
    return handleResponse(response);
  },

  blockUser: async (userId: string, reason: string | undefined, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/users/block`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ user_id: userId, reason }),
    });
    return handleResponse(response);
  },

  unblockUser: async (userId: string, token: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_URL}/api/users/block/${userId}`, {
      method: 'DELETE',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  getBlockedUsers: async (token: string): Promise<{ blocked_users: { user_id: string; name: string; title: string }[] }> => {
    const response = await fetch(`${API_URL}/api/users/blocked`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  checkIfBlocked: async (userId: string, token: string): Promise<{ is_blocked: boolean }> => {
    const response = await fetch(`${API_URL}/api/users/${userId}/is-blocked`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // ========================
  // PROFILE COMPLETION
  // ========================

  getProfileCompletion: async (token: string): Promise<{
    percentage: number;
    items: { id: string; label: string; completed: boolean; points: number }[];
    completed_count: number;
    total_count: number;
    badge_earned: boolean;
    badge_name: string | null;
  }> => {
    const response = await fetch(`${API_URL}/api/users/me/profile-completion`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // ========================
  // DEBUG/REVIEWER MODE (Store Approval)
  // ========================

  isReviewerAccount: async (token: string): Promise<{
    is_reviewer: boolean;
    debug_features_enabled: boolean;
    features: string[];
  }> => {
    const response = await fetch(`${API_URL}/api/debug/is-reviewer`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  mockQrScan: async (favorId: string, token: string): Promise<{
    message: string;
    favor_id: string;
    granelli_transferred: number;
    debug_mode: boolean;
  }> => {
    const response = await fetch(`${API_URL}/api/debug/mock-qr-scan?favor_id=${favorId}`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // ========================
  // SUPPORTER SUBSCRIPTION
  // ========================

  createSubscriptionCheckout: async (originUrl: string, token: string): Promise<{
    checkout_url: string;
    session_id: string;
  }> => {
    const response = await fetch(`${API_URL}/api/subscription/create-checkout`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ origin_url: originUrl }),
    });
    return handleResponse(response);
  },

  getCheckoutStatus: async (sessionId: string, token: string): Promise<{
    status: string;
    payment_status: string;
    message: string;
    is_supporter?: boolean;
  }> => {
    const response = await fetch(`${API_URL}/api/subscription/status/${sessionId}`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  getMySubscriptionStatus: async (token: string): Promise<{
    is_supporter: boolean;
    subscription_status: string | null;
    supporter_since: string | null;
    subscription_id: string | null;
    /** Vero solo se l'abbonamento è collegato a Stripe e si può disdire da qui. */
    can_cancel: boolean;
    cancel_at_period_end: boolean;
    /** Fine del periodo pagato (se disdetto) o prossimo rinnovo. */
    period_end: string | null;
  }> => {
    const response = await fetch(`${API_URL}/api/subscription/my-status`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  cancelSubscription: async (token: string): Promise<{ cancel_at_period_end: boolean; period_end: string | null }> => {
    const response = await fetch(`${API_URL}/api/subscription/cancel`, { method: 'POST', headers: getHeaders(token) });
    return handleResponse(response);
  },

  resumeSubscription: async (token: string): Promise<{ cancel_at_period_end: boolean; period_end: string | null }> => {
    const response = await fetch(`${API_URL}/api/subscription/resume`, { method: 'POST', headers: getHeaders(token) });
    return handleResponse(response);
  },

  getSubscriptionManageUrl: async (token: string): Promise<{
    manage_url: string;
    message: string;
  }> => {
    const response = await fetch(`${API_URL}/api/subscription/manage-url`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Debug/Reviewer API
  checkReviewerStatus: async (token: string): Promise<{
    is_reviewer: boolean;
    debug_features_enabled: boolean;
    features: string[];
  }> => {
    const response = await fetch(`${API_URL}/api/debug/is-reviewer`, {
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  mockQRScan: async (favorId: string, token: string): Promise<{
    message: string;
    favor_id: string;
    debug_mode: boolean;
  }> => {
    const response = await fetch(`${API_URL}/api/debug/mock-qr-scan?favor_id=${favorId}`, {
      method: 'POST',
      headers: getHeaders(token),
    });
    return handleResponse(response);
  },

  // Profile Picture Upload
  uploadProfilePicture: async (imageUri: string, token: string): Promise<{ picture: string }> => {
    const formData = new FormData();
    const filename = imageUri.split('/').pop() || 'photo.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    if (Platform.OS === 'web') {
      // Browsers need a real Blob; the {uri, name, type} shape is React Native only.
      const blob = await (await fetch(imageUri)).blob();
      formData.append('file', blob, filename.includes('.') ? filename : `${filename}.jpg`);
    } else {
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type,
      } as any);
    }

    const response = await fetch(`${API_URL}/api/users/me/picture`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });
    return handleResponse(response);
  },
};
