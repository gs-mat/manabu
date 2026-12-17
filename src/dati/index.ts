import type { Lezione, Onomatopea, Parola, Segno } from '../tipi';
import kanaJ from './kana.json';
import kanjiJ from './kanji.json';
import gruppiJ from './gruppi.json';
import lezioniJ from './lezioni.json';
import paroleJ from './parole.json';
import onomJ from './onomatopee.json';
import tappeJ from './tappe.json';
import coppieJ from './coppie.json';
import mnemoJ from './mnemoniche.json';
import spiegJ from './spiegazioni.json';
import { kanaDi } from '../motore/testo';

export const KANA = kanaJ as Segno[];
export const KANJI = kanjiJ as Segno[];
export const SEGNI = [...KANA, ...KANJI];
export const SEGNO: Record<string, Segno> = Object.fromEntries(SEGNI.map(s => [s.c, s]));
export const GRUPPI = gruppiJ as { t: string; k: 'h' | 'k' }[];
export const TAPPE = tappeJ as { n: number; t: string; d: string }[];
export const ONOMATOPEE = onomJ as Onomatopea[];
export const COPPIE = coppieJ as string[];
export const MNEMO = mnemoJ as Record<string, string>;
export const SPIEGA = spiegJ as Record<string, string>;

const conta: Record<number, number> = {};
export const LEZIONI: Lezione[] = (lezioniJ as Omit<Lezione, 'i' | 'num'>[]).map((l, i) => {
  if (!l.check) conta[l.tp] = (conta[l.tp] || 0) + 1;
  return { ...l, i, num: l.check ? 0 : conta[l.tp] };
});
export const LEZIONE: Record<string, Lezione> = Object.fromEntries(LEZIONI.map(l => [l.id, l]));

/** Indice della lezione in cui ogni segno viene insegnato. */
export const LEZIONE_DI: Record<string, number> = {};
for (const l of LEZIONI) for (const c of [...(l.kana || ''), ...(l.kj || [])]) LEZIONE_DI[c] ??= l.i;

export const PAROLE_KANA: Parola[] = (paroleJ as { k: string; m: string }[]).map(p => ({ w: p.k, k: p.k, m: p.m }));
export const VOCABOLI: Parola[] = LEZIONI.flatMap(l => (l.v || []).map(([w, m]) => ({ w, k: kanaDi(w).replace(/\s/g, ''), m, lid: l.id })));

/** Tutte le parole senza doppioni: se una parola c'è in entrambi gli elenchi vince la prima. */
export const PAROLA: Record<string, Parola> = {};
for (const p of [...PAROLE_KANA, ...VOCABOLI]) PAROLA[p.k] ??= p;
export const PAROLE = Object.values(PAROLA);

export const segniDi = (l: Lezione) => [...(l.kana || ''), ...(l.kj || [])].map(c => SEGNO[c]);
