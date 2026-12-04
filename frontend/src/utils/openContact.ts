import { api } from '../services/api';
import { showRefusal } from './notify';
import { tt } from '../i18n/tt';

interface RouterLike {
  push: (href: never) => void;
}

/** «Scrivi a…»: apre la conversazione con chi ha pubblicato l'avviso o l'evento (la crea se non c'è ancora). */
export async function openContact(kind: 'notice' | 'event', refId: string, token: string | null, router: RouterLike): Promise<void> {
  if (!token) return;
  try {
    const thread = await api.openContact(kind, refId, token);
    router.push(`/contact/${thread.thread_id}` as never);
  } catch (error: any) {
    showRefusal(tt('Impossibile scrivere'), error?.message || tt('Riprova tra poco.'), tt('Ho capito'));
  }
}
