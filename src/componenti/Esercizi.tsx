import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Eraser, Info, RotateCcw, Undo2 } from 'lucide-react';
import type { Esercizio, Modo, Segno } from '../tipi';
import { LEZIONE, MNEMO, SEGNO } from '../dati';
import { mescola, perVoce, plurale, romaji } from '../motore/testo';
import { parla, siSente } from '../motore/voce';
import type { Voto } from '../motore/srs';
import { useStato } from '../stato/stato';
import { Ascolta, Dialogo, Jp, Spiegazione } from './base';
import { Foglio, type ComandiFoglio, type EsitoFoglio } from './Foglio';
import { SchedaInfo } from './SchedaInfo';

/** Cosa comunica un esercizio alla sessione. `extra` = riga di spiegazione sotto l'esito. */
export interface Risposta { ok: boolean; titolo?: string; extra?: ReactNode; voto?: number; srs?: Voto; errore?: string; simile?: string; subito?: boolean }
interface P<T extends Esercizio['tipo']> { es: Extract<Esercizio, { tipo: T }>; rispondi(r: Risposta): void; avanti(): void; risposto: boolean }

/** Il pulsante in fondo: sempre nello stesso posto, a portata di pollice. */
export const Fondo = ({ children }: { children: ReactNode }) => <div className="fondo">{children}</div>;

export function InfoEs({ es, avanti }: P<'info'>) {
  return <><div className="centro">
    <p className="sopra">{es.sopra}</p>
    {es.grande && <div className={'kana-lista jp n' + Math.min(3, Math.ceil([...es.grande].length / 4))} lang="ja">{es.grande}</div>}
    <h2>{es.titolo}</h2>{es.testo && <p className="testo"><Spiegazione t={es.testo} /></p>}
  </div><Fondo><button className="btn pieno" onClick={avanti}>{es.bottone || 'Avanti'}</button></Fondo></>;
}
export function VocaboliEs({ es, avanti }: P<'vocaboli'>) {
  return <><div className="scorri"><h2>Parole nuove</h2><ul className="righe">{es.parole.map(p => <li key={p.w}><Jp t={p.w} furi="sempre" /><span>{p.m}</span><Ascolta t={p.k.replace(/[～・]/g, ' ')} /></li>)}</ul></div>
    <Fondo><button className="btn pieno" onClick={avanti}>Avanti</button></Fondo></>;
}
export function RegolaEs({ es, avanti }: P<'regola'>) {
  const g = LEZIONE[es.id].g!;
  return <><div className="scorri"><h2><Jp t={g.t} /></h2><p className="testo largo"><Spiegazione t={g.h} /></p></div><Fondo><button className="btn pieno" onClick={avanti}>Gli esempi</button></Fondo></>;
}
export const Frasi = ({ ex }: { ex: string[][] }) => <ul className="frasi">{ex.map(([jp, it]) => <li key={jp}><div><Jp t={jp} /><p>{it}</p></div><Ascolta t={perVoce(jp)} /></li>)}</ul>;
export function EsempiEs({ es, avanti }: P<'esempi'>) {
  const g = LEZIONE[es.id].g!;
  return <><div className="scorri"><h2><Jp t={g.t} /></h2><Frasi ex={g.ex} /></div><Fondo><button className="btn pieno" onClick={avanti}>Avanti</button></Fondo></>;
}
export function LetturaEs({ es, avanti }: P<'lettura'>) {
  const l = LEZIONE[es.id].read!, [tr, setTr] = useState(false);
  return <><div className="scorri"><h2>Leggi con calma</h2><ul className="frasi">{l.jp.map((jp, i) => <li key={i}><div><Jp t={jp} />{tr && <p>{l.it[i]}</p>}</div><Ascolta t={perVoce(jp)} /></li>)}</ul>
    <button className="btn lieve" onClick={() => setTr(!tr)}>{tr ? 'Nascondi la traduzione' : 'Mostra la traduzione'}</button></div>
    <Fondo><button className="btn pieno" onClick={avanti}>Alle domande</button></Fondo></>;
}

const GIAPP = /[぀-ヿ一-鿿]/;
export function SceltaEs({ es, rispondi, risposto }: P<'scelta'>) {
  const [scelta, setScelta] = useState(-1), scambio = useStato(s => s.scambio);
  useEffect(() => { if (es.audio) parla(es.audio); }, []);
  const tocca = (i: number) => {
    if (risposto || scelta >= 0) return; setScelta(i); const o = es.opzioni[i];
    if (!o.ok && es.confondi && o.c) scambio(es.confondi, o.c);
    if (es.voceDopo) parla(es.voceDopo);
    rispondi({ ok: !!o.ok, extra: es.dopo && <Testo t={es.dopo} /> });
  };
  return <div className="centro">
    <p className="domanda">{es.domanda}</p>
    {es.q && <div className={es.grande ? 'gigante' : [...es.q].length > 9 ? 'frase' : 'parola'}><Testo t={es.q} /></div>}
    {es.audio && <div className="audio"><Ascolta t={es.audio} grande /><Ascolta t={es.audio} lento /></div>}
    <div className={'opzioni' + (es.dueColonne ? ' due' : '') + (es.jp ? ' jpg' : '')}>{es.opzioni.map((o, i) =>
      <button key={i} disabled={risposto || scelta >= 0} className={(risposto || scelta >= 0) ? o.ok ? 'si' : i === scelta ? 'no' : 'spento' : ''} onClick={() => tocca(i)}><Testo t={o.t} /></button>)}</div>
  </div>;
}
const Testo = ({ t }: { t: string }) => GIAPP.test(t) ? <Jp t={t} /> : <>{t}</>;

export function OrdinaEs({ es, rispondi, risposto }: P<'ordina'>) {
  const ordine = useMemo(() => { const g = es.tessere.map((_, i) => i); let o = mescola(g); for (let k = 0; k < 6 && o.every((v, i) => es.tessere[v] === es.tessere[i]); k++) o = mescola(g); return o; }, []);
  const [presi, setPresi] = useState<number[]>([]);
  const ok = presi.map(i => es.tessere[i]).join('/') === es.tessere.join('/');
  const controlla = () => { parla(perVoce(es.jp)); rispondi({ ok, extra: ok ? undefined : <Jp t={es.jp} /> }); };
  return <><div className="centro">
    <p className="domanda">Metti in ordine</p><p className="traduci">{es.it}</p>
    <div className={'risposta ' + (risposto ? ok ? 'si' : 'no' : '')}>{presi.map((i, j) => <button key={i} disabled={risposto} onClick={() => setPresi(presi.filter((_, x) => x !== j))}><Jp t={es.tessere[i]} /></button>)}</div>
    <div className="tessere">{ordine.map(i => <button key={i} disabled={risposto || presi.includes(i)} className={presi.includes(i) ? 'usata' : ''} onClick={() => setPresi([...presi, i])}><Jp t={es.tessere[i]} /></button>)}</div>
  </div>{!risposto && <Fondo><button className="btn pieno" disabled={presi.length < es.tessere.length} onClick={controlla}>Verifica</button></Fondo>}</>;
}

export function CartaEs({ es, rispondi, risposto }: P<'scheda'>) {
  const [vista, setVista] = useState(false), p = es.parola, jp = <><div className="parola"><Jp t={p.w} /></div><Ascolta t={p.k.replace(/[～・]/g, ' ')} /></>;
  const gira = () => { setVista(true); parla(p.k.replace(/[～・]/g, ' ')); };
  const voti: [string, Voto][] = [['No', 'no'], ['A fatica', 'fatica'], ['Sì', 'bene'], ['Subito', 'facile']];
  return <><button className="carta" disabled={vista} onClick={gira}>
    {es.verso === 'jp' ? <div className="parola"><Jp t={p.w} /></div> : <div className="traduci">{p.m}</div>}
    {vista ? <><hr />{es.verso === 'jp' ? <><div className="traduci">{p.m}</div>{/^[぀-ヿ]+$/.test(p.k) && <small>{romaji(p.k)}</small>}</> : jp}</> : <small>Tocca per girare</small>}
  </button>{vista && !risposto && <Fondo><p className="nota">Te la ricordavi?</p><div className="fila">{voti.map(([t, v]) => <button key={v} className={'btn ' + (v === 'bene' ? 'pieno' : 'lieve')} onClick={() => rispondi({ ok: v !== 'no', srs: v, subito: true })}>{t}</button>)}</div></Fondo>}</>;
}

/* ---- Scrittura ---- */
const DI: Record<Modo, string> = { guarda: 'Guarda ordine e direzione', ricalca: 'Parti dal punto rosso', guidata: 'Un tratto per volta, senza traccia', memoria: '' };
const suonoDi = (c: Segno) => c.k === 'kanji' ? c.ex!.split(' ')[0].replace(/\{[^|]+\|([^}]+)\}/g, '$1') : c.sm || c.c === 'ー' ? '' : c.c;

export function Scrittura({ segno, modo, onEsito, onVisto, testa }: { segno: Segno; modo: Modo; onEsito(e: EsitoFoglio): void; onVisto?(): void; testa?: ReactNode }) {
  const f = useRef<ComandiFoglio>(null), [msg, setMsg] = useState<{ t: string; k?: string }>({ t: '' }), [n, setN] = useState(0), [finito, setFinito] = useState(false), [info, setInfo] = useState(false);
  const voce = suonoDi(segno), kj = segno.k === 'kanji';
  useEffect(() => { if (modo === 'guarda') parla(voce); }, []);
  const esito = (e: EsitoFoglio) => { setFinito(true); setMsg({ t: '' }); if (modo !== 'guarda') parla(voce); onEsito(e); };
  return <>
    <div className="scrittura">
      {testa ?? (modo === 'memoria'
        ? <div className="chiede"><div><b>{segno.r}</b>{segno.sm && ' piccolo'}<small>{kj ? <span className="jp">{segno.kun} · {segno.on}</span> : segno.k === 'k' ? 'katakana' : 'hiragana'}</small></div>{voce && !kj && <Ascolta t={voce} />}</div>
        : <div className="chiede"><span className="jp segno">{segno.c}</span><div><b>{segno.r}</b>{segno.sm && ' piccolo'}<small>{plurale(segno.s.length, 'tratto', 'tratti')}{kj && <span className="jp"> · {segno.kun}</span>}</small></div>{voce && <Ascolta t={voce} />}<button className="tondo" aria-label="Spiegazione" onClick={() => setInfo(true)}><Info /></button></div>)}
      <Foglio ref={f} segno={segno} modo={modo} onEsito={esito} onMsg={(t, k) => setMsg({ t, k })} onTratti={setN} />
      <p className={'detto ' + (msg.k || '')} aria-live="polite">{msg.t || (finito ? '' : modo === 'guarda' ? MNEMO[segno.c] || DI.guarda : modo === 'memoria' ? (n ? plurale(n, 'tratto', 'tratti') : '') : DI[modo])}</p>
    </div>
    {!finito && <Fondo>{modo === 'guarda'
      ? <div className="fila"><button className="btn lieve" onClick={() => f.current!.rivedi()}><RotateCcw />Rivedi</button><button className="btn pieno" onClick={onVisto}>Avanti</button></div>
      : <div className="fila"><button className="btn lieve icona" aria-label="Annulla tratto" disabled={!n} onClick={() => f.current!.annulla()}><Undo2 /></button><button className="btn lieve icona" aria-label="Cancella tutto" disabled={!n} onClick={() => f.current!.pulisci()}><Eraser /></button>
        {modo === 'memoria' && (n ? <button className="btn pieno" onClick={() => f.current!.verifica()}>Verifica</button> : <button className="btn lieve" onClick={() => f.current!.aiuto()}>Non lo ricordo</button>)}
        {modo === 'guidata' && <button className="btn lieve" onClick={() => f.current!.aiuto()}>Aiuto</button>}</div>}</Fondo>}
    {info && <Dialogo chiudi={() => setInfo(false)}><SchedaInfo segno={segno} /><button className="btn pieno" onClick={() => setInfo(false)}>Chiudi</button></Dialogo>}
  </>;
}
export const titoloScrittura = (e: EsitoFoglio) => e.ok ? (e.voto == null ? 'Senza errori' : e.voto >= 90 ? 'Ottimo' : e.voto >= 75 ? 'Giusto' : 'Giusto, ma si può migliorare') : e.errore === 'vuoto' ? 'Si scrive così' : 'Non ancora';

export function ScriviEs({ es, rispondi, avanti }: P<'scrivi'>) {
  const segno = SEGNO[es.c], scambio = useStato(s => s.scambio);
  return <Scrittura segno={segno} modo={es.modo} onVisto={avanti} onEsito={e => {
    if (e.simile) scambio(segno.c, e.simile);
    // in ricalco e guidata qualche tratto ripetuto è normale: si va avanti, non è un errore da recuperare
    const ok = e.ok || es.modo === 'ricalca' || es.modo === 'guidata';
    rispondi({ ok, titolo: es.modo === 'memoria' ? titoloScrittura(e) : e.ok ? 'Senza errori' : 'Fatto', extra: e.dettaglio, voto: e.voto, errore: e.errore, simile: e.simile, srs: !ok ? 'no' : e.voto != null && e.voto < 75 ? 'fatica' : 'bene' });
  }} />;
}

export function DettatoEs({ es, rispondi }: P<'dettato'>) {
  const segni = useMemo(() => [...es.k].map(c => SEGNO[c]), []), [fatti, setFatti] = useState<boolean[]>([]), [esito, setEsito] = useState<EsitoFoglio | null>(null);
  const pratica = useStato(s => s.pratica), i = fatti.length, vede = es.mostra || !siSente(), k = segni[0].k === 'k' ? 'katakana' : 'hiragana';
  useEffect(() => { if (!es.mostra) parla(es.k); }, []);
  const ora = segni[i];
  const prossimo = (e: EsitoFoglio) => {
    const f = [...fatti, e.ok]; setEsito(null); setFatti(f);
    if (f.length === segni.length) { parla(es.k); const ok = f.every(Boolean); rispondi({ ok, titolo: ok ? 'Tutto giusto' : 'Quasi', extra: <><Jp t={es.k} /> · {romaji(es.k)} · {es.m}</> }); }
  };
  const testa = <div className="dettato"><div className="fila stretta">{siSente() && <Ascolta t={es.k} />}<p>{vede ? <>{es.m} · <b>{romaji(es.k)}</b></> : 'Ascolta e scrivi'} <small>{k}{ora?.sm && ' · piccolo'}</small></p></div>
    <div className="caselle jp">{segni.map((s, j) => <span key={j} className={(s.sm ? 'sm ' : '') + (j < i ? fatti[j] ? 'si' : 'no' : j === i ? 'ora' : '')}>{j < i || (j === i && esito) ? s.c : ''}</span>)}</div></div>;
  if (!ora) return <div className="scrittura">{testa}</div>;
  return <><Scrittura key={i} segno={ora} modo="memoria" testa={testa} onEsito={e => { pratica(ora.c, e.ok, e.voto, false, e.errore); setEsito(e); }} />
    {esito && <Fondo><p className={'nota ' + (esito.ok ? 'si' : 'no')}><b>{titoloScrittura(esito)}</b> {esito.dettaglio}</p><button className="btn pieno" onClick={() => prossimo(esito)}>Continua</button></Fondo>}</>;
}
