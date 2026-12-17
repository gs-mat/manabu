export type Sistema = 'h' | 'k' | 'kanji';
/** Un carattere: kana o kanji. `s` = tracciati SVG dei tratti (KanjiVG, riquadro 109x109), `n` = posizione dei numeri. */
export interface Segno {
  c: string; r: string; k: Sistema; g: number; sm?: boolean;
  kun?: string; on?: string; ex?: string; s: string[]; n: number[][];
}
/** `w` = forma scritta (può contenere {漢字|よみ}), `k` = solo kana, `lid` = lezione in cui viene insegnata. */
export interface Parola { w: string; k: string; m: string; lid?: string }
export interface Onomatopea { k: string; m: string; u: string }
export interface Grammatica { t: string; h: string; ex: string[][] }
export interface Lezione {
  id: string; tp: number; t: string; intro: string; i: number; num: number;
  kana?: string; dk?: boolean; check?: boolean; mission?: string;
  v?: string[][]; kj?: string[]; g?: Grammatica; ch?: string[][];
  read?: { jp: string[]; it: string[]; q: string[][] };
}
export type Modo = 'guarda' | 'ricalca' | 'guidata' | 'memoria';

/** Competenze ripassate separatamente: s = scrivere a memoria, l = leggere/riconoscere, p = parola, g = regola. */
export type Competenza = 's' | 'l' | 'p' | 'g';

export interface Opzione { t: string; ok?: boolean; c?: string }
interface Base {
  passo?: string;
  /** scheda FSRS che la risposta aggiorna (es. "s:あ"); senza, l'esercizio è solo pratica */
  scheda?: string;
  /** riproposto dopo un errore: non conta nei risultati e non cambia il ripasso */
  ripetuto?: boolean;
  /** lezione di provenienza, per dire cosa ripetere dopo una verifica */
  lid?: string;
}
export type Esercizio = Base & (
  | { tipo: 'info'; sopra: string; titolo: string; testo?: string; grande?: string; bottone?: string }
  | { tipo: 'vocaboli'; parole: Parola[] }
  | { tipo: 'regola'; id: string }
  | { tipo: 'esempi'; id: string }
  | { tipo: 'lettura'; id: string }
  | { tipo: 'scrivi'; c: string; modo: Modo }
  | { tipo: 'scelta'; domanda: string; q?: string; grande?: boolean; audio?: string; opzioni: Opzione[]; jp?: boolean; dueColonne?: boolean; dopo?: string; voceDopo?: string; confondi?: string }
  | { tipo: 'ordina'; tessere: string[]; it: string; jp: string }
  | { tipo: 'dettato'; k: string; m: string; mostra?: boolean }
  | { tipo: 'scheda'; parola: Parola; verso: 'jp' | 'it' }
  | { tipo: 'prime-parole'; id: string }
);
export interface Esito { c: string; ok: boolean; tipo: string; lid?: string }
export interface Sessione {
  id: string; genere: 'lezione' | 'verifica' | 'ripasso' | 'palestra'; titolo: string; lezione?: string; ritorno: string;
  esercizi: Esercizio[]; i: number; esiti: Esito[];
}
