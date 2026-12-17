import { describe, expect, it } from 'vitest';
import { KANA, KANJI, SEGNI, SEGNO, COPPIE } from '../src/dati';
import { riferimenti, valuta, type Pt } from '../src/motore/tratti';
import { similiA } from '../src/motore/simili';
import type { Segno } from '../src/tipi';

let seme = 7;
const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647 - .5;
/** Mano "umana" finta: sposta, ridimensiona, inclina e ondeggia ogni tratto. Non prova l'accuratezza con una mano vera. */
function mano(s: Segno, f = 1): Pt[][] {
  const k = .75 + .2 * caso(), dx = 8 * caso(), dy = 8 * caso(), incl = .12 * f * caso();
  return riferimenti(s).map(r => {
    const ox = 6 * f * caso(), oy = 6 * f * caso(), fase = caso() * 6;
    return r.pts.map(([x, y], i) => [
      (x - 54) * k + 54 + dx + incl * (y - 54) + ox + f * Math.sin(i / 5 + fase), (y - 54) * k + 54 + dy + oy + f * Math.cos(i / 6 + fase)] as Pt);
  });
}
describe('valutazione della scrittura', () => {
  it('accetta il modello esatto di ogni segno con voto alto', () => {
    for (const s of SEGNI) { const v = valuta(riferimenti(s).map(r => r.pts), s, 'rigorosa', similiA(s)); expect(v.ok, s.c + v.dettaglio).toBe(true); expect(v.voto).toBeGreaterThan(95); }
  });
  it('accetta varianti naturali', () => {
    let no: string[] = [], tot = 0;
    for (const s of SEGNI) for (let i = 0; i < 10; i++) { tot++; const v = valuta(mano(s), s, 'normale', similiA(s)); if (!v.ok) no.push(s.c + ':' + v.dettaglio); }
    console.log(`varianti rifiutate ${no.length}/${tot}`, no.slice(0, 12)); expect(no.length / tot).toBeLessThan(.03);
  });
  it('rifiuta un altro segno', () => {
    const presi: string[] = []; let tot = 0;
    for (const gr of [KANA.filter(c => c.k === 'h' && !c.sm), KANA.filter(c => c.k === 'k' && !c.sm), KANJI])
      for (const atteso of gr) for (const altro of gr) if (atteso !== altro && atteso.s.length === altro.s.length) {
        tot++; if (valuta(mano(altro, .5), atteso, 'normale', similiA(atteso)).ok) presi.push(altro.c + '→' + atteso.c);
      }
    console.log(`scambi accettati ${presi.length}/${tot}`, presi.join(' ')); expect(presi.length / tot).toBeLessThan(.01);
  });
  it('rifiuta gli scambi fra coppie simili', () => {
    const presi: string[] = []; let n = 0;
    for (const p of COPPIE) { const [a, b] = [...p].map(c => SEGNO[c]); for (const [x, y] of [[a, b], [b, a]]) for (let i = 0; i < 10; i++) { n++; if (valuta(mano(x, .7), y, 'normale', similiA(y)).ok) presi.push(x.c + '→' + y.c); } }
    console.log(`coppie accettate ${presi.length}/${n}`, [...new Set(presi)].join(' ')); expect(presi.length / n).toBeLessThan(.03);
  });
  it('riconosce ordine, direzione e numero sbagliati', () => {
    const ki = SEGNO['き'], m = riferimenti(ki).map(r => r.pts);
    expect(valuta([m[1], m[0], m[2], m[3]], ki).errore).toBe('ordine');
    expect(valuta([m[1], m[0], m[2], m[3]], ki, 'permissiva').ok).toBe(true);
    expect(valuta([[...m[0]].reverse(), m[1], m[2], m[3]], ki).errore).toBe('direzione');
    expect(valuta(m.slice(0, 3), ki).errore).toBe('numero');
  });
  it('rifiuta gli scarabocchi', () => {
    let presi = 0, tot = 0;
    for (const s of SEGNI.filter(x => x.s.length > 1)) { tot++; const sc = s.s.map(() => { let x = 55 + 60 * caso(), y = 55 + 60 * caso(); return Array.from({ length: 30 }, () => [x += 14 * caso(), y += 14 * caso()] as Pt); }); if (valuta(sc, s).ok) presi++; }
    console.log(`scarabocchi accettati ${presi}/${tot}`); expect(presi).toBeLessThan(3);
  });
});
