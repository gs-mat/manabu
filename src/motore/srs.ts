import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Competenza } from '../tipi';

/** La giornata di studio finisce alle 4 di notte: chi studia a mezzanotte e mezza è ancora "ieri". */
const SPOSTA = 4 * 36e5;
const due2 = (n: number) => String(n).padStart(2, '0');
const scritta = (d: Date) => `${d.getFullYear()}-${due2(d.getMonth() + 1)}-${due2(d.getDate())}`;
export const chiave = (t: number) => scritta(new Date(t - SPOSTA));
export const oggi = () => chiave(Date.now());
export const piuGiorni = (k: string, n: number) => { const [a, m, g] = k.split('-').map(Number); return scritta(new Date(a, m - 1, g + n, 12)); };

/** Stato FSRS ridotto a numeri semplici, così si salva e si esporta senza sorprese. */
export interface Scheda {
  id: string; due: number; st: number; df: number; stato: number; reps: number; lapses: number; ult: number; intervallo: number; passi: number;
  ok: number; no: number;
  /** giorno dell'ultima valutazione, se era giusta, e stato precedente: al massimo una valutazione al giorno */
  giorno: string; bene: boolean; pre?: Omit<Scheda, 'pre'>;
}
export type Voto = 'no' | 'fatica' | 'bene' | 'facile';
const G: Record<Voto, Grade> = { no: Rating.Again, fatica: Rating.Hard, bene: Rating.Good, facile: Rating.Easy };

export const competenza = (id: string) => id[0] as Competenza;
export const oggetto = (id: string) => id.slice(2);

const motori = new Map<number, ReturnType<typeof fsrs>>();
function motore(ritenzione: number) {
  let m = motori.get(ritenzione);
  // senza passi "a minuti": gli errori della giornata li ripropone già la sessione stessa
  if (!m) motori.set(ritenzione, m = fsrs({ request_retention: ritenzione, enable_short_term: false, enable_fuzz: true, maximum_interval: 365 }));
  return m;
}
const versoCard = (s: Omit<Scheda, 'pre'>): Card => ({
  due: new Date(s.due), stability: s.st, difficulty: s.df, elapsed_days: 0, scheduled_days: s.intervallo, learning_steps: s.passi,
  reps: s.reps, lapses: s.lapses, state: s.stato, last_review: s.ult ? new Date(s.ult) : undefined
} as Card);

/**
 * Aggiorna la scheda dopo una risposta. Una sola valutazione al giorno: ripetere subito lo stesso esercizio
 * non allunga gli intervalli. Se però nella stessa giornata arriva un errore dopo una risposta giusta, vale l'errore.
 */
export function valutaScheda(prec: Scheda | undefined, id: string, voto: Voto, ritenzione: number, ora = Date.now()): Scheda {
  const g = chiave(ora);
  let base: Omit<Scheda, 'pre'> | undefined;
  if (prec) { const { pre, ...senza } = prec; base = senza; void pre; }
  if (prec && prec.giorno === g) {
    if (voto !== 'no') return prec;
    if (!prec.bene) return { ...prec, no: prec.no + 1 };
    base = prec.pre;
  }
  const c = motore(ritenzione).next(base ? versoCard(base) : createEmptyCard(new Date(ora)), new Date(ora), G[voto]).card;
  return {
    id, due: c.due.getTime(), st: c.stability, df: c.difficulty, stato: c.state, reps: c.reps, lapses: c.lapses, ult: ora,
    intervallo: c.scheduled_days, passi: c.learning_steps || 0,
    ok: (prec?.ok || 0) + (voto === 'no' ? 0 : 1), no: (prec?.no || 0) + (voto === 'no' ? 1 : 0),
    giorno: g, bene: voto !== 'no', pre: base
  };
}
export const giornoScadenza = (s: Scheda) => chiave(s.due);
export const scaduta = (s: Scheda, g = oggi()) => giornoScadenza(s) <= g;
/** Probabilità stimata di ricordare adesso (0-1). */
export const ricordo = (s: Scheda, ritenzione = .9) => motore(ritenzione).retrievability(versoCard(s), new Date());

export type Livello = 0 | 1 | 2 | 3;
export const LIVELLI = ['Nuovo', 'In studio', 'Imparato', 'Solido'] as const;
/** Imparato = resta in mente almeno una settimana; solido = almeno un mese. */
export const livello = (s?: Scheda): Livello => !s ? 0 : s.st >= 30 && s.bene ? 3 : s.st >= 7 && s.bene ? 2 : 1;
export const SECONDI: Record<Competenza, number> = { s: 18, l: 6, p: 9, g: 14 };
export const minuti = (ids: string[]) => Math.max(1, Math.round(ids.reduce((t, i) => t + SECONDI[competenza(i)], 0) / 60));
