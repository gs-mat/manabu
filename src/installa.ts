import { useSyncExternalStore } from 'react';

/** L'invito del browser a installare l'app arriva una volta sola: si conserva finché serve. */
interface Invito extends Event { prompt(): Promise<unknown> }
let invito: Invito | null = null; const chi = new Set<() => void>(), avvisa = () => chi.forEach(f => f());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invito = e as Invito; avvisa(); });
addEventListener('appinstalled', () => { invito = null; avvisa(); });
export const useInstallabile = () => useSyncExternalStore(f => { chi.add(f); return () => { chi.delete(f); }; }, () => !!invito);
export async function installa() { const i = invito; invito = null; await i?.prompt(); avvisa(); }
