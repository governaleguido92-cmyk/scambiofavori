/** Dopo quanti scambi conclusi (fatti + ricevuti) compare l'invito a sostenere il progetto. */
export const SUPPORT_INVITE_AFTER_EXCHANGES = 3;
/** Giorni di pausa dopo «Più tardi», prima che l'invito riappaia. */
export const SUPPORT_INVITE_SNOOZE_DAYS = 4;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface SupportInviteCopy {
  emoji: string;
  title: string;
  body: string;
  /** Riga in più sotto il testo: un grazie, con il numero di scambi al posto di {0}. */
  thanks: string;
}

/** Il testo è scritto per convincere con gentilezza: gratitudine, un'idea concreta (meno di un caffè), niente colpe. */
const COPIES: readonly ((exchanges: number) => SupportInviteCopy)[] = [
  (n) => ({
    emoji: '💚',
    title: 'Ti sta piacendo Scambio Favori?',
    body: 'Non ha pubblicità e vorremmo che restasse così. Con 1 € al mese aiuti a mantenerla viva e a farla crescere nel tuo quartiere.',
    thanks: n === 1 ? 'Hai già fatto 1 scambio tra vicini: grazie!' : 'Hai già fatto {0} scambi tra vicini: grazie!',
  }),
  () => ({
    emoji: '☕',
    title: 'Meno di un caffè al mese, per il tuo quartiere',
    body: 'Server, notifiche e verifiche hanno costi veri. Il tuo 1 € al mese li copre e tiene l\'app libera dalla pubblicità, per te e per i tuoi vicini.',
    thanks: 'Un piccolo gesto, ogni mese: grazie davvero.',
  }),
  () => ({
    emoji: '🤝',
    title: 'Scambio Favori cresce grazie a chi la usa',
    body: 'Se ti sei trovato bene, un piccolo gesto la mantiene attiva e senza pubblicità. Sei tu, insieme ai vicini, a farla andare avanti.',
    thanks: 'Grazie di essere dei nostri.',
  }),
];

export const SUPPORT_INVITE_CTA = 'Sostieni il progetto · 1 € al mese';
export const SUPPORT_INVITE_LATER = 'Più tardi';
/** Ragioni brevi, in elenco, sotto il testo. */
export const SUPPORT_INVITE_REASONS: readonly string[] = [
  'Nessuna pubblicità, mai',
  'Aiuti a coprire i costi dell\'app',
  'Si disdice quando vuoi',
];

/** Gli scambi conclusi: quelli in cui hai aiutato più quelli in cui sei stato aiutato. */
export const exchangesOf = (user: { total_favors_given?: number; total_favors_received?: number } | null | undefined): number =>
  Math.max(0, (user?.total_favors_given ?? 0) + (user?.total_favors_received ?? 0));

/** Mostra l'invito solo a chi non sostiene già, ha concluso abbastanza scambi e non ha chiesto una pausa ancora attiva. */
export function shouldShowSupportInvite(params: {
  exchanges: number;
  isSupporter: boolean;
  snoozedUntil: number | null;
  now: number;
}): boolean {
  if (params.isSupporter) return false;
  if (params.exchanges < SUPPORT_INVITE_AFTER_EXCHANGES) return false;
  return params.snoozedUntil === null || params.now >= params.snoozedUntil;
}

export const snoozeUntil = (now: number): number => now + SUPPORT_INVITE_SNOOZE_DAYS * MS_PER_DAY;

/** A ogni richiesta una frase diversa (in base a quante volte hai già detto «Più tardi»), così non è sempre la stessa. */
export function supportInviteCopy(timesPostponed: number, exchanges: number): SupportInviteCopy {
  const index = ((Math.max(0, timesPostponed) % COPIES.length) + COPIES.length) % COPIES.length;
  return COPIES[index](exchanges);
}
