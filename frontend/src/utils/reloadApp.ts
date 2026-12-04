import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

/** Riavvia l'app (serve per cambiare l'aspetto). Ritorna false se non è possibile: allora si chiede di riaprirla a mano. */
export async function reloadApp(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      window.location.reload();
      return true;
    }
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}
