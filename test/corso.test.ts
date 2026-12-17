import { describe, expect, it } from 'vitest';
import { KANA, KANJI, LEZIONI, PAROLA, PAROLE, PAROLE_KANA, SEGNI, SEGNO, VOCABOLI } from '../src/dati';
import { costruisci, primeParole, ripasso, coda, alterna, durata } from '../src/motore/esercizi';
import { chiave, piuGiorni, valutaScheda, type Scheda } from '../src/motore/srs';
import { kanaDi, romaji } from '../src/motore/testo';
import type { Esercizio } from '../src/tipi';

const G = 864e5;
describe('contenuti', () => {
  it('niente doppioni o riferimenti rotti', () => {
    expect(new Set(SEGNI.map(s => s.c)).size).toBe(SEGNI.length);
    expect(new Set(LEZIONI.map(l => l.id)).size).toBe(LEZIONI.length);
    for (const s of SEGNI) { expect(s.s.length, s.c).toBeGreaterThan(0); expect(s.n.length).toBe(s.s.length); }
    const insegnati = LEZIONI.flatMap(l => [...(l.kana || ''), ...(l.kj || [])]);
    for (const c of insegnati) expect(SEGNO[c], c).toBeTruthy();
    expect(KANA.filter(c => !insegnati.includes(c.c)).map(c => c.c)).toEqual([]);
    expect(KANJI.filter(c => !insegnati.includes(c.c)).map(c => c.c)).toEqual([]);
    expect(insegnati.length).toBe(new Set(insegnati).size);
  });
  it('ogni lezione è completa', () => {
    for (const l of LEZIONI) {
      if (l.check || l.kana) continue;
      expect(l.v!.length, l.id).toBeGreaterThan(3); expect(l.g!.ex.length).toBeGreaterThan(2); expect(l.ch!.length).toBeGreaterThan(2);
      for (const q of l.ch!) { expect(q.length, l.id + q[0]).toBe(5); expect(new Set(q.slice(1, 4)).size, q[0]).toBe(3); }
      for (const [jp, , o] of l.g!.ex) if (o) expect(kanaDi(o).replace(/[\s/]/g, ''), l.id + jp).toBe(kanaDi(jp).replace(/[\s。、！？]/g, ''));
    }
  });
  it('significati diversi della stessa parola', () => {
    const d = VOCABOLI.filter(v => PAROLA[v.k].m !== v.m).map(v => `${v.k}: ${PAROLA[v.k].m} / ${v.m} (${v.lid})`);
    console.log('parole totali', PAROLE.length, '\nstessa parola, significato scritto diverso:\n' + d.join('\n'));
  });
  it('rōmaji', () => { expect(['きって', 'しゃしん', 'コーヒー', 'ほんや', 'ちょっと', 'ラーメン'].map(romaji)).toEqual(['kitte', 'shashin', 'koohii', "hon'ya", 'chotto', 'raamen']); for (const p of PAROLE_KANA) expect(romaji(p.k), p.k).toMatch(/^[a-z']+$/); });
});
const controlla = (e: Esercizio, dove: string) => {
  if (e.tipo !== 'scelta') return;
  const t = e.opzioni.map(o => o.t);
  expect(new Set(t).size, dove + JSON.stringify(e)).toBe(t.length); expect(t.length, dove + e.q).toBeGreaterThan(1);
  expect(e.opzioni.filter(o => o.ok).length, dove).toBe(1); expect(t.every(Boolean)).toBe(true);
};
describe('lezioni generate', () => {
  it('tutte costruibili, risposte uniche, durata ragionevole', () => {
    const d: string[] = [];
    for (let k = 0; k < 5; k++) for (const l of LEZIONI) { const es = [...costruisci(l, {}), ...(l.kana ? primeParole(l, {}) : [])]; expect(es.length, l.id).toBeGreaterThan(8); es.forEach(e => controlla(e, l.id)); if (!k) d.push(`${l.id} ${es.length}/${durata(es)}m`); }
    console.log(d.join('  '));
  });
});
describe('ripassi FSRS', () => {
  const t0 = new Date(2026, 11, 17, 12).getTime();
  it('la giornata finisce alle 4', () => { expect(chiave(new Date(2026, 11, 18, 2).getTime())).toBe('2026-12-17'); expect(chiave(new Date(2026, 11, 18, 5).getTime())).toBe('2026-12-18'); expect(piuGiorni('2026-12-31', 1)).toBe('2027-01-01'); });
  it('una risposta giusta allontana, una sbagliata riporta a domani', () => {
    let s: Scheda = valutaScheda(undefined, 's:あ', 'bene', .9, t0); const int = [s.intervallo];
    for (let i = 0; i < 5; i++) { s = valutaScheda(s, s.id, 'bene', .9, s.due); int.push(s.intervallo); }
    console.log('intervalli con sole risposte giuste:', int.join(', ')); for (let i = 1; i < int.length; i++) expect(int[i]).toBeGreaterThan(int[i - 1]);
    const n = valutaScheda(s, s.id, 'no', .9, s.due); expect(n.intervallo).toBeLessThan(s.intervallo / 3); expect(n.lapses).toBe(1);
  });
  it('una sola valutazione al giorno, ma l\'errore vince', () => {
    const a = valutaScheda(undefined, 's:あ', 'bene', .9, t0), b = valutaScheda(a, a.id, 'bene', .9, t0 + 6e5); expect(b).toBe(a);
    const c = valutaScheda(a, a.id, 'no', .9, t0 + 6e5); expect(c.bene).toBe(false); expect(c.due).toBeLessThanOrEqual(a.due);
    expect(valutaScheda(c, c.id, 'bene', .9, t0 + 7e5).due).toBe(c.due);
  });
  it('leggere e scrivere sono schede separate, e il ripasso rispetta il tempo', () => {
    const sc: Record<string, Scheda> = {}; const ora = Date.now() - 20 * G;
    for (const c of KANA.slice(0, 60)) for (const x of ['s:', 'l:']) sc[x + c.c] = valutaScheda(undefined, x + c.c, 'bene', .9, ora);
    const dieci = coda(sc, 10), tutto = coda(sc, 999); expect(tutto.length).toBe(120); expect(dieci.length).toBeLessThan(70);
    const r = alterna(dieci); expect(r.length).toBe(dieci.length); for (let i = 1; i < r.length; i++) expect(r[i].slice(2)).not.toBe(r[i - 1].slice(2));
    const es = ripasso(sc, 10); es.forEach(e => controlla(e, 'ripasso')); expect(es.length).toBeGreaterThanOrEqual(dieci.length);
  });
});
