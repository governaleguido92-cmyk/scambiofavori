import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLiveRefresh } from './useLiveRefresh';

const AREA_UNREAD_REFRESH_MS = 20000;

/** Quante risposte nuove ci sono nel quartiere: il numero sull'icona della casa (0 = niente da mostrare). */
export function useAreaUnread(): number {
  const { token } = useAuth();
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      setCount((await api.getAreaUnread(token)).count);
    } catch {
      // Senza rete si tiene l'ultimo numero noto
    }
  }, [token]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  useLiveRefresh(refresh, AREA_UNREAD_REFRESH_MS);
  return count;
}
