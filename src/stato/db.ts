import Dexie, { type Table } from 'dexie';
import type { Scheda } from '../motore/srs';

/** Una riga per ogni risposta data: è lo storico da cui escono i Progressi. Non si modifica mai. */
export interface Riga { n?: number; t: number; g: string; tipo: string; scheda?: string; c?: string; ok: boolean; voto?: number; errore?: string }
class Archivio extends Dexie {
  kv!: Table<{ k: string; v: unknown }, string>;
  schede!: Table<Scheda, string>;
  registro!: Table<Riga, number>;
  constructor() {
    super('manabu');
    // Per cambiare struttura: aggiungere this.version(2).stores(...).upgrade(...), mai modificare la versione 1.
    this.version(1).stores({ kv: 'k', schede: 'id', registro: '++n, g' });
  }
}
export const db = new Archivio();
