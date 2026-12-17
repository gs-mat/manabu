import { create } from 'zustand';
import { LEZIONE, LEZIONI, LEZIONE_DI, SEGNO, segniDi } from '../dati';
import type { Esercizio, Sessione } from '../tipi';
import { giornoScadenza, livello, oggi, oggetto, piuGiorni, scaduta, valutaScheda, type Scheda, type Voto } from '../motore/srs';
import { primeParole, rimescola } from '../motore/esercizi';
import { db, type Riga } from './db';

export interface Impostazioni {
  minuti: number; tema: 'auto' | 'chiaro' | 'scuro'; scrivi: 'auto' | 'penna' | 'tutto'; pennaVista: boolean;
  tolleranza: 'permissiva' | 'normale' | 'rigorosa'; diagonali: boolean; furigana: 'auto' | 'sempre'; velocita: number; vibra: boolean;
  ritenzione: number; ultimoBackup: number; iniziato: string;
}
export interface Giorno { sec: number; ex: number; ok: number; lez?: number; rip?: number }
/** `risposto`: la risposta è già stata registrata, manca solo «Avanti». */
export type SessioneViva = Sessione & { risposto?: boolean };
export type Posto = 'corso' | 'altro';
export interface Dati {
  imp: Impostazioni; lezioni: Record<string, string>; verifiche: Record<string, number>; giorni: Record<string, Giorno>;
  /** scambi fra segni: "atteso>dato" -> quante volte e quando */
  scambi: Record<string, { n: number; g: string }>;
  sessioni: Partial<Record<Posto, SessioneViva>>;
}
export const IMP: Impostazioni = {
  minuti: 20, tema: 'auto', scrivi: 'auto', pennaVista: false, tolleranza: 'normale', diagonali: false, furigana: 'auto',
  velocita: .85, vibra: true, ritenzione: .9, ultimoBackup: 0, iniziato: ''
};
const vuoto = (): Dati => ({ imp: { ...IMP }, lezioni: {}, verifiche: {}, giorni: {}, scambi: {}, sessioni: {} });
const CHIAVI = ['imp', 'lezioni', 'verifiche', 'giorni', 'scambi', 'sessioni'] as const;
const GIORNO0: Giorno = { sec: 0, ex: 0, ok: 0 };

interface Stato extends Dati {
  pronto: boolean; errore: string; schede: Record<string, Scheda>;
  carica(): Promise<void>;
  imposta(p: Partial<Impostazioni>): void;
  avvia(posto: Posto, s: Pick<Sessione, 'genere' | 'titolo' | 'lezione' | 'ritorno' | 'esercizi'>): void;
  rispondi(posto: Posto, es: Esercizio, ok: boolean, extra?: { voto?: number; srs?: Voto; errore?: string }): void;
  avanti(posto: Posto): void;
  chiudi(posto: Posto): void;
  concludi(posto: Posto): void;
  pratica(c: string, ok: boolean, voto: number | undefined, conta: boolean, errore?: string): void;
  scambio(atteso: string, dato: string): void;
  tempo(sec: number): void;
  esporta(): Promise<string>;
  importa(testo: string): Promise<void>;
  azzera(): Promise<void>;
}

export const useStato = create<Stato>((set, get) => {
  // Le scritture partono in ordine, una dopo l'altra; un errore viene mostrato invece di sparire.
  let coda: Promise<unknown> = Promise.resolve();
  const fai = (f: () => Promise<unknown>) => { coda = coda.then(f).catch(e => { console.error(e); set({ errore: 'Non riesco a salvare i progressi su questo dispositivo.' }); }); };
  const salva = (...k: (typeof CHIAVI)[number][]) => { const s = get(); const righe = k.map(x => ({ k: x, v: s[x] as unknown })); fai(() => db.kv.bulkPut(righe)); };

  const registra = (tipo: string, ok: boolean, scheda: string | undefined, r: Partial<Riga>, srs?: Voto) => {
    const s = get(), g = oggi(), d = s.giorni[g] || GIORNO0;
    const giorni = { ...s.giorni, [g]: { ...d, ex: d.ex + 1, ok: d.ok + (ok ? 1 : 0) } };
    let schede = s.schede, nuova: Scheda | undefined;
    if (scheda) { nuova = valutaScheda(s.schede[scheda], scheda, srs || (ok ? 'bene' : 'no'), s.imp.ritenzione); schede = { ...s.schede, [scheda]: nuova }; }
    set({ giorni, schede });
    const riga: Riga = { t: Date.now(), g, tipo, ok, scheda, ...r };
    // risposta, scheda e giornata si salvano insieme o per niente
    fai(() => db.transaction('rw', db.kv, db.schede, db.registro, async () => {
      await db.registro.add(riga); await db.kv.put({ k: 'giorni', v: giorni }); if (nuova) await db.schede.put(nuova);
    }));
  };
  const mettiSessione = (posto: Posto, x?: SessioneViva) => { set({ sessioni: { ...get().sessioni, [posto]: x } }); salva('sessioni'); };
  const svuota = async () => { await Promise.all([db.kv.clear(), db.schede.clear(), db.registro.clear()]); };

  return {
    ...vuoto(), pronto: false, errore: '', schede: {},
    async carica() {
      try {
        const [kv, sc] = await Promise.all([db.kv.toArray(), db.schede.toArray()]);
        const m = Object.fromEntries(kv.map(r => [r.k, r.v])) as Partial<Dati>, v = vuoto();
        set({ ...v, ...m, imp: { ...v.imp, ...(m.imp || {}) }, schede: Object.fromEntries(sc.map(s => [s.id, s])), pronto: true });
        // se l'app si è chiusa dopo la risposta e prima di «Avanti», si riparte dall'esercizio dopo
        for (const p of ['corso', 'altro'] as Posto[]) if (get().sessioni[p]?.risposto) get().avanti(p);
      } catch (e) { console.error(e); set({ pronto: true, errore: 'Non riesco ad aprire i progressi salvati. Se sei in navigazione privata, apri l\'app normalmente.' }); }
    },
    imposta(p) { set({ imp: { ...get().imp, ...p } }); salva('imp'); },
    avvia(posto, s) { mettiSessione(posto, { ...s, id: Date.now().toString(36), i: 0, esiti: [] }); },
    rispondi(posto, es, ok, x = {}) {
      const ses = get().sessioni[posto]; if (!ses || ses.risposto) return;
      const esercizi = [...ses.esercizi]; let esiti = ses.esiti;
      const c = es.tipo === 'scrivi' ? es.c : es.tipo === 'dettato' ? es.k : es.scheda ? oggetto(es.scheda) : es.tipo === 'scelta' ? es.confondi : undefined;
      const lid = es.lid ?? (c && LEZIONE_DI[c] != null ? LEZIONI[LEZIONE_DI[c]].id : undefined);
      registra(es.tipo, ok, es.ripetuto ? undefined : es.scheda, { c, voto: x.voto, errore: x.errore }, x.srs);
      if (!es.ripetuto) {
        esiti = [...esiti, { c: es.scheda?.startsWith('g:') || !c ? '' : c, ok, tipo: es.tipo, lid }];
        // l'errore torna più avanti, non subito
        const ultimo = esercizi.at(-1), fondo = esercizi.length - (ultimo?.tipo === 'info' && ultimo.sopra === 'Missione' ? 1 : 0);
        if (!ok && ses.genere !== 'verifica') esercizi.splice(Math.min(fondo, ses.i + 6), 0, rimescola({ ...es, ripetuto: true, passo: 'Riproviamo' }));
      }
      mettiSessione(posto, { ...ses, esercizi, esiti, risposto: true });
    },
    avanti(posto) {
      const ses = get().sessioni[posto]; if (!ses) return;
      const i = ses.i + 1, esercizi = [...ses.esercizi];
      for (let e = esercizi[i]; e?.tipo === 'prime-parole'; e = esercizi[i]) esercizi.splice(i, 1, ...primeParole(LEZIONE[e.id], get().schede));
      mettiSessione(posto, { ...ses, esercizi, i, risposto: false });
    },
    chiudi(posto) { mettiSessione(posto, undefined); },
    concludi(posto) {
      const s = get(), ses = s.sessioni[posto]; if (!ses) return;
      const g = oggi(), d = s.giorni[g] || GIORNO0;
      const pct = ses.esiti.length ? ses.esiti.filter(e => e.ok).length / ses.esiti.length : 1;
      const lezioni = { ...s.lezioni }, verifiche = { ...s.verifiche }; let lez = 0;
      if (ses.genere === 'lezione' && ses.lezione) { lezioni[ses.lezione] ??= g; lez = 1; }
      if (ses.genere === 'verifica' && ses.lezione) { verifiche[ses.lezione] = Math.round(pct * 100); if (pct >= .8) { lezioni[ses.lezione] ??= g; lez = 1; } }
      set({ lezioni, verifiche, giorni: { ...s.giorni, [g]: { ...d, lez: (d.lez || 0) + lez, rip: (d.rip || 0) + (ses.genere === 'ripasso' ? 1 : 0) } } });
      salva('lezioni', 'verifiche', 'giorni'); mettiSessione(posto, undefined);
    },
    pratica(c, ok, voto, conta, errore) { registra('scrivi', ok, conta ? 's:' + c : undefined, { c, voto, errore }); },
    scambio(a, b) {
      if (a === b || !SEGNO[a] || !SEGNO[b]) return;
      const k = a + '>' + b, s = get().scambi; set({ scambi: { ...s, [k]: { n: (s[k]?.n || 0) + 1, g: oggi() } } }); salva('scambi');
    },
    tempo(sec) {
      const g = oggi(), s = get(), d = s.giorni[g] || GIORNO0;
      set({ giorni: { ...s.giorni, [g]: { ...d, sec: d.sec + sec } } }); salva('giorni');
    },
    async esporta() {
      await coda; const s = get();
      const dati = Object.fromEntries(CHIAVI.map(k => [k, s[k]]));
      return JSON.stringify({ app: 'manabu', v: 1, quando: new Date().toISOString(), dati, schede: Object.values(s.schede), registro: await db.registro.toArray() });
    },
    async importa(testo) {
      let o: { app?: string; v?: number; dati?: Partial<Dati>; schede?: Scheda[]; registro?: Riga[] };
      try { o = JSON.parse(testo); } catch { throw new Error('Il file non è leggibile.'); }
      if (o?.app !== 'manabu' || !o.dati || typeof o.dati !== 'object' || !Array.isArray(o.schede)) throw new Error('Questo non è un backup di Manabu.');
      if ((o.v || 1) > 1) throw new Error('Il backup viene da una versione più recente: aggiorna prima l\'app.');
      const schede = o.schede.filter(s => s && /^[slpg]:./.test(s.id) && Number.isFinite(s.due) && Number.isFinite(s.st));
      const kv = CHIAVI.filter(k => o.dati![k] && typeof o.dati![k] === 'object').map(k => ({ k: k as string, v: o.dati![k] as unknown }));
      const reg = (Array.isArray(o.registro) ? o.registro : []).map(r => { const x = { ...r }; delete x.n; return x; });
      await coda;
      await db.transaction('rw', db.kv, db.schede, db.registro, async () => {
        await svuota(); await db.kv.bulkPut(kv); await db.schede.bulkPut(schede); await db.registro.bulkAdd(reg);
      });
      await get().carica();
    },
    async azzera() {
      await coda; await db.transaction('rw', db.kv, db.schede, db.registro, svuota);
      set({ ...vuoto(), schede: {} });
    }
  };
});

/* ---- Letture dallo stato ---- */
type Schede = Record<string, Scheda>;
export const prossima = (lezioni: Record<string, string>) => LEZIONI.find(l => !lezioni[l.id]);
export const daRipassare = (schede: Schede) => { const g = oggi(); return Object.values(schede).filter(s => scaduta(s, g)); };
export function serie(giorni: Record<string, Giorno>) {
  let k = oggi(), n = 0; const attivo = (x: string) => (giorni[x]?.ex || 0) > 0;
  if (!attivo(k)) k = piuGiorni(k, -1);
  while (attivo(k)) { n++; k = piuGiorni(k, -1); }
  return n;
}
export const livelloSegno = (schede: Schede, c: string) => livello(schede['s:' + c]);
export const lezioneAperta = (lezioni: Record<string, string>, i: number) => i === 0 || !!lezioni[LEZIONI[i].id] || !!lezioni[LEZIONI[i - 1].id];
export const segniIncontrati = (lezioni: Record<string, string>) => LEZIONI.filter(l => lezioni[l.id]).flatMap(segniDi);
export function scadenze(schede: Schede, giorni: number) {
  const g = oggi(), chiavi = Array.from({ length: giorni }, (_, i) => piuGiorni(g, i)), out = chiavi.map(() => 0);
  for (const s of Object.values(schede)) { const d = giornoScadenza(s), i = d <= g ? 0 : chiavi.indexOf(d); if (i >= 0) out[i]++; }
  return out;
}
