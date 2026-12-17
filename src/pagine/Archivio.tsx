import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { livelloSegno, prossima, useStato } from '../stato/stato';
import { GRUPPI, KANA, KANJI, LEZIONI, LEZIONE_DI, PAROLE, SEGNO } from '../dati';
import type { Modo, Parola, Segno } from '../tipi';
import { nomeGruppo, voceParola } from '../motore/esercizi';
import { giornoScadenza, livello, LIVELLI, oggi, piuGiorni, type Scheda } from '../motore/srs';
import { kanaDi, romaji } from '../motore/testo';
import { similiA } from '../motore/simili';
import { Ascolta, Jp, Punti, Scelte, Spiegazione, Testata, vai } from '../componenti/base';
import { Fondo, Frasi, Scrittura, titoloScrittura } from '../componenti/Esercizi';
import { SchedaInfo } from '../componenti/SchedaInfo';
import type { EsitoFoglio } from '../componenti/Foglio';

type Vista = 'kana' | 'kanji' | 'parole' | 'grammatica';
export function Archivio({ vista }: { vista: Vista }) {
  const { schede, lezioni } = useStato(), [q, setQ] = useState(''), [regola, setRegola] = useState('');
  const t = q.trim().toLowerCase(), trovaS = (s: Segno) => !t || s.c === t || s.r.toLowerCase().startsWith(t) || (s.k === 'kanji' && (s.r.includes(t) || s.kun!.includes(t) || s.on!.includes(t)));
  const trovaP = (p: Parola) => !t || kanaDi(p.w).includes(t) || p.w.includes(t) || p.m.toLowerCase().includes(t) || romaji(p.k).startsWith(t);
  const limite = prossima(lezioni)?.i ?? 999, parole = PAROLE.filter(trovaP);
  const ordinate = [...parole.filter(p => schede['p:' + p.k]), ...parole.filter(p => !schede['p:' + p.k])];
  return <div className="pagina"><Testata titolo="Archivio" />
    <Scelte nome="Sezione" v={vista} opz={[['kana', 'Kana'], ['kanji', 'Kanji'], ['parole', 'Parole'], ['grammatica', 'Regole']]} onCambia={v => vai('archivio/' + v)} />
    <label className="cerca"><Search /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cerca" aria-label="Cerca nell'archivio" /></label>
    {vista === 'kana' && GRUPPI.map((g, i) => { const l = KANA.filter(k => k.g === i && trovaS(k)); return l.length > 0 && <section key={i}><h3>{!i ? 'Hiragana · ' : g.k === 'k' && GRUPPI[i - 1].k === 'h' ? 'Katakana · ' : ''}{g.t}</h3><Griglia l={l} /></section>; })}
    {vista === 'kanji' && <Griglia l={KANJI.filter(trovaS).sort((a, b) => LEZIONE_DI[a.c] - LEZIONE_DI[b.c])} />}
    {vista === 'parole' && <ul className="righe">{ordinate.slice(0, 150).map(p => <li key={p.k}><Jp t={p.w} furi="sempre" /><span>{p.m}{schede['p:' + p.k] && <small>{LIVELLI[livello(schede['p:' + p.k])]}</small>}</span><Ascolta t={voceParola(p)} /></li>)}</ul>}
    {vista === 'parole' && ordinate.length > 150 && <p className="nota">Altre {ordinate.length - 150}: usa la ricerca.</p>}
    {vista === 'grammatica' && <div className="regole">{LEZIONI.filter(l => l.g && (!t || (l.g.t + l.t + l.g.h).toLowerCase().includes(t))).map(l => <section key={l.id} className="tappa"><button className="capo" aria-expanded={regola === l.id} onClick={() => setRegola(regola === l.id ? '' : l.id)}><span><b><Jp t={l.g!.t} /></b><small>{l.t}{l.i > limite && ' · non ancora vista'}</small></span>{schede['g:' + l.id] && <Punti l={livello(schede['g:' + l.id])} />}<ChevronDown className={regola === l.id ? 'su' : ''} /></button>
      {regola === l.id && <div className="dentro"><p className="testo largo"><Spiegazione t={l.g!.h} /></p><Frasi ex={l.g!.ex} /></div>}</section>)}</div>}
    {t && ((vista === 'parole' && !ordinate.length) || (vista === 'kanji' && !KANJI.some(trovaS)) || (vista === 'kana' && !KANA.some(trovaS))) && <p className="vuoto">Niente che corrisponda a «{q}».</p>}
  </div>;
}
function Griglia({ l }: { l: Segno[] }) {
  const schede = useStato(s => s.schede);
  return <div className="griglia-segni">{l.map(s => { const v = livelloSegno(schede, s.c); return <button key={s.c} className={'l' + v} onClick={() => vai('segno/' + s.c)}><span className="jp">{s.c}</span><small>{s.k === 'kanji' ? s.r.split(';')[0] : s.c === 'ー' ? 'lungo' : s.r}</small><Punti l={v} /></button>; })}</div>;
}
const quando = (s: Scheda) => { const d = giornoScadenza(s), o = oggi(); if (d <= o) return 'oggi'; if (d === piuGiorni(o, 1)) return 'domani'; const [a, m, g] = d.split('-').map(Number); return new Date(a, m - 1, g).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }); };

export function PaginaSegno({ c }: { c: string }) {
  const { schede, pratica, scambio } = useStato(), s = SEGNO[c], [modo, setModo] = useState<Modo>('guarda'), [giro, setGiro] = useState(0), [es, setEs] = useState<EsitoFoglio | null>(null);
  if (!s) return <div className="pagina"><Testata titolo="Segno non trovato" indietro="archivio/kana" /></div>;
  const serie = s.k === 'kanji' ? KANJI : KANA.filter(x => x.k === s.k), i = serie.indexOf(s), sc = schede['s:' + c], le = schede['l:' + c];
  const cambia = (m: Modo) => { setModo(m); setEs(null); setGiro(giro + 1); };
  const simili = similiA(s).slice(0, 6), parole = PAROLE.filter(p => p.w.includes(c)).slice(0, 8);
  return <div className="pagina segno-pagina"><Testata titolo={<><span className="jp">{c}</span> {s.r}</>} sotto={nomeGruppo(s)} indietro={'archivio/' + (s.k === 'kanji' ? 'kanji' : 'kana')}>
    <button className="tondo" aria-label="Precedente" disabled={!i} onClick={() => vai('segno/' + serie[i - 1].c)}><ChevronLeft /></button><button className="tondo" aria-label="Successivo" disabled={i === serie.length - 1} onClick={() => vai('segno/' + serie[i + 1].c)}><ChevronRight /></button></Testata>
    <Scelte nome="Esercizio" v={modo} opz={[['guarda', 'Guarda'], ['ricalca', 'Ricalca'], ['guidata', 'Guidata'], ['memoria', 'A memoria']]} onCambia={cambia} />
    <div className="prova" key={modo + giro}><Scrittura segno={s} modo={modo} testa={<></>} onVisto={() => cambia('ricalca')} onEsito={e => { setEs(e); if (e.simile) scambio(c, e.simile); pratica(c, e.ok, e.voto, modo === 'memoria' && !!sc, e.errore); }} />
      {es && <Fondo><p className={'nota ' + (es.ok ? 'si' : 'no')}><b>{titoloScrittura(es)}{es.voto ? ' · ' + es.voto : ''}</b> {es.dettaglio}</p><button className="btn pieno" onClick={() => cambia(modo)}>Ancora</button></Fondo>}</div>
    <SchedaInfo segno={s} />
    {(sc || le) && <dl className="stato">{([['Scriverlo', sc], ['Riconoscerlo', le]] as const).map(([t, x]) => x && <div key={t}><dt>{t}</dt><dd><Punti l={livello(x)} /> {LIVELLI[livello(x)]}<small>{x.ok} giuste, {x.no} sbagliate · ripasso {quando(x)}</small></dd></div>)}</dl>}
    {simili.length > 0 && <><h3>Si confonde con</h3><div className="griglia-segni piccola">{simili.map(x => <button key={x.c} onClick={() => vai('segno/' + x.c)}><span className="jp">{x.c}</span><small>{x.r.split(';')[0]}</small></button>)}</div></>}
    {parole.length > 0 && <><h3>Nelle parole</h3><ul className="righe">{parole.map(p => <li key={p.k}><Jp t={p.w} furi="sempre" /><span>{p.m}</span><Ascolta t={voceParola(p)} /></li>)}</ul></>}
  </div>;
}
