import { useSyncExternalStore } from 'react';

/** Voce giapponese del dispositivo. Se manca non si ripiega mai sulla voce italiana: si avvisa. */
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;
let ja: SpeechSynthesisVoice | undefined, caricate = false, vel = .85;
const ascoltatori = new Set<() => void>();
function cerca() {
  const v = synth?.getVoices() || []; if (v.length) caricate = true;
  const tutte = v.filter(x => /^ja/i.test(x.lang));
  ja = tutte.find(x => x.localService) || tutte[0];
  ascoltatori.forEach(f => f());
}
if (synth) { cerca(); synth.addEventListener?.('voiceschanged', cerca); }
export type StatoVoce = 'ok' | 'manca' | 'attesa';
const stato = (): StatoVoce => !synth ? 'manca' : ja ? 'ok' : caricate ? 'manca' : 'attesa';
/** Su alcuni telefoni l'elenco delle voci arriva tardi o mai: in quel caso si prova comunque. */
export const siSente = () => stato() !== 'manca';
export const useVoce = () => useSyncExternalStore(f => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; }, stato);
export const impostaVelocita = (v: number) => { vel = v; };
export function parla(t: string | undefined, lento = false) {
  if (!synth || !siSente() || !t) return;
  try {
    synth.cancel(); const u = new SpeechSynthesisUtterance(t);
    u.lang = 'ja-JP'; if (ja) u.voice = ja; u.rate = lento ? vel * .65 : vel; synth.speak(u);
  } catch { /* la voce è un aiuto: se manca si va avanti */ }
}
export const zitto = () => { try { synth?.cancel(); } catch { /* niente */ } };
