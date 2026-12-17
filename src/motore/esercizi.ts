import { COPPIE, GRUPPI, KANA, KANJI, LEZIONE, LEZIONI, MNEMO, ONOMATOPEE, PAROLA, PAROLE, PAROLE_KANA, SEGNO, VOCABOLI, segniDi } from '../dati';
import type { Esercizio, Lezione, Parola, Segno } from '../tipi';
import { competenza, oggetto, oggi, ricordo, scaduta, SECONDI, type Scheda } from './srs';
import { kanaDi, mescola, perVoce, pesca, romaji } from './testo';
import { similiA } from './simili';
import { siSente } from './voce';

type Schede = Record<string, Scheda>;
const info = (sopra: string, titolo: string, testo = '', x: { grande?: string; bottone?: string } = {}): Esercizio => ({ tipo: 'info', sopra, titolo, testo, ...x });
const unici = <T,>(a: T[], k: (x: T) => string) => { const v = new Set<string>(); return a.filter(x => !v.has(k(x)) && v.add(k(x))); };
const suono = (c: Segno) => c.r === 'wo' ? 'o' : c.r;
const pieni = (e: (Esercizio | null)[]) => e.filter((x): x is Esercizio => x !== null);

/* ---- Segni ---- */
/** Distrattori: prima i segni che si somigliano davvero, poi altri dello stesso sistema. Mai due risposte con lo stesso suono. */
function distrattori(ch: Segno, fra: Segno[], n: number, k: (x: Segno) => string) {
  const ok = (c: Segno) => c.c !== ch.c && !c.sm && c.k === ch.k && k(c) !== k(ch) && c.c !== 'ー';
  const noti = new Set(fra.map(x => x.c));
  return unici([...mescola(similiA(ch).filter(c => ok(c) && noti.has(c.c))).slice(0, 2), ...mescola(fra.filter(ok)), ...mescola((ch.k === 'kanji' ? KANJI : KANA).filter(ok))], k).slice(0, n);
}
export function leggiSegno(ch: Segno, fra: Segno[], passo = 'Lettura'): Esercizio {
  const kj = ch.k === 'kanji';
  return {
    tipo: 'scelta', passo, scheda: 'l:' + ch.c, domanda: kj ? 'Che cosa significa?' : ch.c === 'ー' ? 'Che cosa fa?' : 'Come si legge?', q: ch.c, grande: true, dueColonne: true, confondi: ch.c,
    opzioni: mescola([{ t: ch.r, ok: true, c: ch.c }, ...distrattori(ch, fra, 3, kj ? x => x.r : suono).map(o => ({ t: o.r, c: o.c }))]),
    dopo: kj ? `kun ${ch.kun} · on ${ch.on}` : undefined, voceDopo: kj ? kanaDi(ch.ex!.split(' ')[0]) : ch.c
  };
}
const sentiSegno = (ch: Segno, fra: Segno[], passo = 'Ascolto'): Esercizio => ({
  tipo: 'scelta', passo, domanda: 'Quale segno senti?', audio: ch.c, jp: true, dueColonne: true, confondi: ch.c, dopo: `${ch.c} = ${ch.r}`,
  opzioni: mescola([{ t: ch.c, ok: true, c: ch.c }, ...distrattori(ch, fra, 3, suono).map(o => ({ t: o.c, c: o.c }))])
});
const aMemoria = (c: Segno, passo = 'A memoria'): Esercizio => ({ tipo: 'scrivi', c: c.c, modo: 'memoria', scheda: 's:' + c.c, passo });
/** Segni con un suono proprio: i piccoli e ー si scrivono, ma non si ascoltano da soli. */
const colSuono = (l: Segno[]) => l.filter(c => !c.sm && c.c !== 'ー');

/* ---- Parole ---- */
export const voceParola = (p: Parola) => p.k.replace(/[～・]/g, ' ').trim();
export function significato(p: Parola, fra: Parola[], passo = 'Parole'): Esercizio {
  const altre = unici(mescola([...fra, ...PAROLE]).filter(x => x.m !== p.m && x.k !== p.k), x => x.m).slice(0, 3);
  return { tipo: 'scelta', passo, scheda: 'p:' + p.k, domanda: 'Che cosa significa?', q: p.w, voceDopo: voceParola(p), lid: p.lid, opzioni: mescola([{ t: p.m, ok: true }, ...altre.map(o => ({ t: o.m }))]) };
}
const soloKana = (p: Parola) => [...p.k].every(c => SEGNO[c]);
function leggiParola(p: Parola, fra: Parola[], passo = 'Leggi'): Esercizio {
  const r = romaji(p.k), vicine = (l: Parola[]) => mescola(l.filter(x => soloKana(x) && romaji(x.k) !== r && Math.abs(x.k.length - p.k.length) <= 2));
  const altre = unici([...vicine(fra), ...vicine(PAROLE_KANA)], x => romaji(x.k)).slice(0, 3);
  return { tipo: 'scelta', passo, domanda: 'Come si legge?', q: p.k, voceDopo: p.k, dopo: `Vuol dire «${p.m}»`, opzioni: mescola([{ t: r, ok: true }, ...altre.map(o => ({ t: romaji(o.k) }))]), dueColonne: true };
}
const sentiParola = (p: Parola, fra: Parola[]): Esercizio => ({
  tipo: 'scelta', passo: 'Ascolto', domanda: 'Che parola senti?', audio: voceParola(p), dopo: p.w, lid: p.lid,
  opzioni: mescola([{ t: p.m, ok: true }, ...unici(mescola(fra.filter(x => x.m !== p.m && x.k !== p.k)), x => x.m).slice(0, 2).map(o => ({ t: o.m }))])
});
export const dettabile = (p: Parola) => p.k.length <= 6 && soloKana(p);
const dettato = (p: { k: string; m: string }, mostra = false): Esercizio => ({ tipo: 'dettato', passo: 'Dettato', k: p.k, m: p.m, mostra });

/* ---- Frasi ---- */
interface Frase { jp: string; it: string; o?: string; lid: string }
const frasi = (ls: Lezione[]): Frase[] => ls.flatMap(l => (l.g?.ex || []).map(([jp, it, o]) => ({ jp, it, o, lid: l.id })));
const capisci = (f: Frase, fra: Frase[], ascolta: boolean): Esercizio => ({
  tipo: 'scelta', passo: ascolta ? 'Ascolto' : 'Frasi', domanda: ascolta ? 'Ascolta: che cosa significa?' : 'Che cosa significa?', lid: f.lid,
  ...(ascolta ? { audio: perVoce(f.jp), dopo: f.jp } : { q: f.jp, voceDopo: perVoce(f.jp) }),
  opzioni: mescola([{ t: f.it, ok: true }, ...unici(mescola(fra.filter(x => x.it !== f.it)), x => x.it).slice(0, 2).map(x => ({ t: x.it }))])
});
const ordina = (f: Frase): Esercizio => ({ tipo: 'ordina', passo: 'Riordina', tessere: f.o!.split('/'), it: f.it, jp: f.jp, lid: f.lid });
function regola(q: string[], id: string, passo = 'Grammatica'): Esercizio {
  const [d, a, b, c, perche] = q;
  return {
    tipo: 'scelta', passo, scheda: 'g:' + id, domanda: 'Scegli la risposta giusta', q: d, lid: id, dopo: perche,
    opzioni: mescola([{ t: a, ok: true }, { t: b }, { t: c }]), voceDopo: /[A-Za-z0-9]/.test(kanaDi(a)) ? undefined : perVoce(a)
  };
}
export const rimescola = (e: Esercizio): Esercizio => e.tipo === 'scelta' ? { ...e, opzioni: mescola(e.opzioni) } : e;

/* ---- Cosa si conosce ---- */
const finoA = (i: number) => LEZIONI.slice(0, i + 1);
const segniFinoA = (i: number) => finoA(i).flatMap(segniDi);
function paroleFinoA(i: number) {
  const n = new Set(segniFinoA(i).map(s => s.c)), ids = new Set(finoA(i).map(l => l.id));
  return PAROLE.filter(p => p.lid ? ids.has(p.lid) : [...p.k].every(c => n.has(c)));
}
/** Una parola in kana entra nel ripasso solo quando ogni suo segno è già stato scritto a memoria in un giorno precedente. */
const pronta = (p: Parola, sc: Schede) => [...p.k].every(c => { const s = sc['s:' + c]; return s && s.bene && (s.reps > 1 || s.giorno < oggi()); });
const segniNoti = (sc: Schede) => Object.keys(sc).filter(i => i[0] === 's' || i[0] === 'l').map(i => SEGNO[oggetto(i)]).filter(Boolean);
const paroleNote = (sc: Schede) => Object.keys(sc).filter(i => i[0] === 'p').map(i => PAROLA[oggetto(i)]).filter(Boolean);

/* ---- Ripasso ---- */
export function daScheda(id: string, sc: Schede): Esercizio | null {
  const o = oggetto(id);
  switch (competenza(id)) {
    case 's': return SEGNO[o] ? aMemoria(SEGNO[o], 'Scrittura') : null;
    case 'l': return SEGNO[o] ? leggiSegno(SEGNO[o], segniNoti(sc)) : null;
    case 'p': return PAROLA[o] ? significato(PAROLA[o], paroleNote(sc)) : null;
    case 'g': { const l = LEZIONE[o]; return l?.ch ? regola(pesca(l.ch, 1)[0], o) : null; }
  }
}
/** Le schede in scadenza, dalla più a rischio. Si ferma al tempo dato: dopo un'assenza il resto aspetta domani. */
export function coda(sc: Schede, minuti: number, escludi?: Set<string>): string[] {
  const g = oggi();
  const l = Object.values(sc).filter(s => scaduta(s, g) && !escludi?.has(oggetto(s.id))).map(s => ({ id: s.id, r: ricordo(s) })).sort((a, b) => a.r - b.r);
  const out: string[] = []; let t = 0;
  for (const x of l) { t += SECONDI[competenza(x.id)]; if (out.length && t > minuti * 60) break; out.push(x.id); }
  return out;
}
/** Distribuisce scrittura, lettura e parole, e tiene lontane due schede dello stesso segno. */
export function alterna(ids: string[]): string[] {
  const g: Record<string, string[]> = {}; for (const i of ids) (g[i[0]] ||= []).push(i);
  const out: { id: string; p: number }[] = [];
  const gruppi = Object.values(g);
  gruppi.forEach((p, gi) => p.forEach((id, k) => out.push({ id, p: ((k + .5) / p.length + gi / gruppi.length) % 1 })));
  const r = out.sort((a, b) => a.p - b.p).map(x => x.id);
  for (let i = 1; i < r.length; i++) if (oggetto(r[i]) === oggetto(r[i - 1])) {
    const j = r.findIndex((x, n) => n > i && oggetto(x) !== oggetto(r[i - 1])); if (j > 0) [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
export function ripasso(sc: Schede, minuti: number): Esercizio[] {
  const ids = coda(sc, minuti), fra = paroleNote(sc);
  const nuove = ids.length < 40 ? PAROLE_KANA.filter(p => !sc['p:' + p.k] && pronta(p, sc)).slice(0, 3) : [];
  return [...pieni(alterna(ids).map(i => daScheda(i, sc))), ...nuove.flatMap(p => [leggiParola(p, fra, 'Parola nuova'), significato(p, fra, 'Parola nuova')])];
}

/* ---- Lezioni ---- */
export function primeParole(l: Lezione, sc: Schede): Esercizio[] {
  const nuovi = new Set(l.kana || ''), so = (p: Parola) => [...p.k].every(c => nuovi.has(c) || !!sc['s:' + c]);
  const p = pesca(PAROLE_KANA.filter(x => so(x) && [...x.k].some(c => nuovi.has(c))), 4);
  if (!p.length) return [];
  const fra = PAROLE_KANA.filter(so);
  return [info('Prime parole', 'Ora leggi parole intere', 'Sono fatte solo di segni che hai già scritto.'), ...p.map(x => leggiParola(x, fra))];
}
const primaIlRipasso = (sc: Schede, l: Lezione) => {
  const r = pieni(alterna(coda(sc, 3, new Set(segniDi(l).map(c => c.c)))).map(i => daScheda(i, sc)));
  return r.length ? [info('Ripasso', 'Prima un ripasso veloce'), ...r] : [];
};
const missione = (l: Lezione) => l.mission ? [info('Missione', 'Fuori dall\'app', l.mission, { bottone: 'Fine lezione' })] : [];

function lezioneKana(l: Lezione, sc: Schede): Esercizio[] {
  const nuovi = segniDi(l), fra = colSuono(segniFinoA(l.i)), t: Esercizio[] = [...primaIlRipasso(sc, l), info('Oggi', l.t, l.intro, { grande: l.kana })];
  // una riga per volta: guarda, ricalca, e subito richiamo mescolato
  for (let i = 0; i < nuovi.length; i += 5) {
    const blocco = nuovi.slice(i, i + 5), v = colSuono(blocco), base = v.length > 3 ? v : fra;
    blocco.forEach((c, j) => {
      t.push({ tipo: 'scrivi', c: c.c, modo: 'guarda', passo: 'Guarda' });
      if (!l.dk || j === 0) t.push({ tipo: 'scrivi', c: c.c, modo: 'ricalca', passo: 'Ricalca' });
    });
    if (siSente()) pesca(v, 3).forEach(c => t.push(sentiSegno(c, base)));
    mescola(v).forEach(c => t.push(leggiSegno(c, base)));
    mescola(blocco).forEach(c => t.push(aMemoria(c)));
  }
  const v = colSuono(nuovi);
  if (v.length > 5) t.push(info('Tutti insieme', 'Ora mescolati'), ...pesca(v, 6).map((c, i) => siSente() && i % 2 ? sentiSegno(c, fra, 'Tutti insieme') : { ...leggiSegno(c, fra, 'Tutti insieme'), scheda: undefined }));
  return [...t, { tipo: 'prime-parole', id: l.id }, ...missione(l)];
}
function lezioneFrasi(l: Lezione, sc: Schede): Esercizio[] {
  const kj = segniDi(l), parole = VOCABOLI.filter(p => p.lid === l.id);
  const t: Esercizio[] = [...primaIlRipasso(sc, l), info('Oggi', l.t, l.intro), { tipo: 'vocaboli', passo: 'Parole nuove', parole }];
  mescola(parole).forEach(p => t.push(significato(p, parole)));
  if (siSente()) pesca(parole, 2).forEach(p => t.push(sentiParola(p, parole)));
  if (kj.length) {
    t.push(info('Kanji', kj.length === 1 ? 'Il kanji di oggi' : 'I kanji di oggi', kj.map(c => `${c.c} = ${c.r}`).join('\n'), { grande: kj.map(c => c.c).join('') }));
    kj.forEach(c => t.push({ tipo: 'scrivi', c: c.c, modo: 'guarda', passo: 'Guarda' }, { tipo: 'scrivi', c: c.c, modo: 'ricalca', passo: 'Ricalca' }));
    mescola(kj).forEach(c => t.push(leggiSegno(c, segniFinoA(l.i), 'Kanji')));
  }
  t.push({ tipo: 'regola', id: l.id, passo: 'Grammatica' }, { tipo: 'esempi', id: l.id, passo: 'Esempi' });
  const ex = frasi([l]), tutte = frasi(finoA(l.i)), [a, b] = pesca(ex, 2);
  l.ch!.forEach(q => t.push(regola(q, l.id)));
  ex.filter(f => f.o).forEach(f => t.push(ordina(f)));
  t.push(capisci(a, tutte, false)); if (siSente() && b) t.push(capisci(b, tutte, true));
  mescola(kj).forEach(c => t.push(aMemoria(c)));
  if (siSente()) pesca(parole.filter(dettabile), 1).forEach(p => t.push(dettato(p)));
  return [...t, ...missione(l)];
}
function verifica(l: Lezione): Esercizio[] {
  if (l.read) {
    const ls = LEZIONI.filter(x => x.tp === l.tp && !x.check), ids = new Set(ls.map(x => x.id)), kj = ls.flatMap(segniDi), parole = VOCABOLI.filter(p => ids.has(p.lid!)), ff = frasi(ls);
    return [{ tipo: 'lettura', id: l.id, passo: 'Lettura' },
      ...l.read.q.map((q): Esercizio => ({ tipo: 'scelta', passo: 'Comprensione', domanda: q[0], opzioni: mescola([{ t: q[1], ok: true }, { t: q[2] }, { t: q[3] }]) })),
      ...pesca(parole, 6).map(p => significato(p, parole)), ...pesca(kj, 4).map(c => leggiSegno(c, kj, 'Kanji')), ...pesca(kj, 3).map(c => aMemoria(c)),
      ...pesca(ls.flatMap(x => x.ch!.map(q => [q, x.id] as const)), 6).map(([q, id]) => regola(q, id)),
      ...(siSente() ? pesca(ff, 2).map(f => capisci(f, ff, true)) : [])];
  }
  const prec = LEZIONI.slice(0, l.i).map(x => !!x.check).lastIndexOf(true), ambito = LEZIONI.slice(prec + 1, l.i).flatMap(segniDi), v = colSuono(ambito), fra = colSuono(segniFinoA(l.i));
  const set = new Set(ambito.map(c => c.c)), parole = paroleFinoA(l.i).filter(p => !p.lid && [...p.k].some(c => set.has(c)));
  return [info('Verifica', l.t, l.intro), ...pesca(v, 10).map(c => leggiSegno(c, fra)), ...(siSente() ? pesca(v, 4).map(c => sentiSegno(c, fra)) : []),
    ...pesca(ambito, 8).map(c => aMemoria(c)), ...pesca(parole, 4).map(p => leggiParola(p, parole))];
}
export const costruisci = (l: Lezione, sc: Schede) => l.check ? verifica(l) : l.kana ? lezioneKana(l, sc) : lezioneFrasi(l, sc);
const TEMPI: Record<Esercizio['tipo'], number> = { info: 12, vocaboli: 45, regola: 50, esempi: 40, lettura: 90, scrivi: 16, scelta: 7, ordina: 18, dettato: 40, scheda: 8, 'prime-parole': 35 };
/** Durata stimata in minuti, dai secondi medi per tipo di esercizio. */
export const durata = (es: Esercizio[]) => Math.max(1, Math.round(es.reduce((t, e) => t + TEMPI[e.tipo], 0) / 60));

/* ---- Palestra ---- */
export const allenaSegni = (segni: Segno[], modo: 'ricalca' | 'guidata' | 'memoria', n: number): Esercizio[] =>
  pesca(segni, n).map(c => modo === 'memoria' ? aMemoria(c, 'Scrittura') : { tipo: 'scrivi', c: c.c, modo, passo: modo === 'ricalca' ? 'Ricalca' : 'Guidata' });
export const carte = (p: Parola[], verso: 'jp' | 'it', n: number): Esercizio[] =>
  pesca(p, n).map(parola => ({ tipo: 'scheda', parola, verso, scheda: verso === 'jp' ? 'p:' + parola.k : undefined, passo: 'Carte' }));
export const dettati = (p: Parola[], n: number) => pesca(p.filter(dettabile), n).map(x => dettato(x, !siSente()));
export const paroleNoteFinoA = paroleFinoA;
export function ascolto(i: number, n: number): Esercizio[] {
  const parole = paroleFinoA(i), ff = frasi(finoA(i)), kana = colSuono(segniFinoA(i)).filter(s => s.k !== 'kanji');
  const a = ff.length > 3 ? pesca(ff, Math.round(n * .5)).map(f => capisci(f, ff, true)) : [], b = parole.length > 3 ? pesca(parole, Math.round(n * .4)).map(p => sentiParola(p, parole)) : [];
  return mescola([...a, ...b, ...pesca(kana, n - a.length - b.length).map(c => sentiSegno(c, kana))]);
}
export function frasiMiste(ls: Lezione[], n: number): Esercizio[] {
  const ff = frasi(ls), tutte = frasi(LEZIONI);
  return mescola([...pesca(ff.filter(f => f.o), Math.ceil(n * .35)).map(ordina), ...pesca(ls.flatMap(l => (l.ch || []).map(q => [q, l.id] as const)), Math.ceil(n * .4)).map(([q, id]) => regola(q, id)),
    ...pesca(ff, Math.floor(n * .25)).map(f => capisci(f, ff.length > 4 ? ff : tutte, false))]);
}
/** Coppie che si confondono: prima quelle sbagliate davvero, poi quelle note. Solo segni già incontrati. */
export function coppie(sc: Schede, scambi: Record<string, { n: number }>): [Segno, Segno][] {
  const m = new Map<string, number>(), ord = (a: string, b: string) => [a, b].sort().join('');
  for (const p of COPPIE) { const [a, b] = [...p]; m.set(ord(a, b), 0); }
  for (const [k, v] of Object.entries(scambi)) { const [a, b] = k.split('>'), o = ord(a, b); if (m.has(o) || v.n > 1) m.set(o, (m.get(o) || 0) + v.n); }
  return [...m].filter(([k]) => [...k].every(c => sc['s:' + c] || sc['l:' + c])).map(([k, n]) => ({ k, n, x: Math.random() })).sort((a, b) => b.n - a.n || a.x - b.x).map(({ k }) => [...k].map(c => SEGNO[c]) as [Segno, Segno]);
}
export function allenaCoppie(cp: [Segno, Segno][]): Esercizio[] {
  const riga = (c: Segno) => `${c.c} = ${c.r}${MNEMO[c.c] ? ' · ' + MNEMO[c.c] : ''}`;
  const q = (x: Segno, y: Segno): Esercizio => ({
    tipo: 'scelta', passo: 'Coppie', domanda: x.k === 'kanji' ? 'Che cosa significa?' : 'Come si legge?', q: x.c, grande: true, dueColonne: true, confondi: x.c, voceDopo: x.k === 'kanji' ? undefined : x.c,
    opzioni: mescola([{ t: x.r, ok: true, c: x.c }, { t: y.r, c: y.c }])
  });
  return cp.flatMap(([a, b]) => [info('Si somigliano', `${a.r} e ${b.r}`, riga(a) + '\n' + riga(b), { grande: a.c + b.c }), ...mescola([q(a, b), q(b, a)]), ...mescola([a, b]).map(c => aMemoria(c, 'Coppie'))]);
}
export const scriviOnomatopea = (k: string): Esercizio[] => { const o = ONOMATOPEE.find(x => x.k === k)!; return [info('Onomatopea', o.m, o.u, { grande: o.k }), dettato(o, true)]; };
export const nomeGruppo = (c: Segno) => c.k === 'kanji' ? 'Kanji' : GRUPPI[c.g].t;
