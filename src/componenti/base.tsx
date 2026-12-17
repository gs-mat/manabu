import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeft, Turtle, Volume2 } from 'lucide-react';
import { useStato, livelloSegno } from '../stato/stato';
import { pezzi } from '../motore/testo';
import { parla, useVoce } from '../motore/voce';
import { LIVELLI, type Livello } from '../motore/srs';

/* ---- Navigazione: indirizzi #/pagina/parametro ---- */
const leggi = () => location.hash.replace(/^#\/?/, '');
export const useRotta = () => useSyncExternalStore(f => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, leggi).split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
export const vai = (p: string) => { location.hash = '/' + p; };
export const sostituisci = (p: string) => { history.replaceState(null, '', '#/' + p); dispatchEvent(new HashChangeEvent('hashchange')); };

export function Testata({ titolo, sotto, indietro, children }: { titolo: ReactNode; sotto?: ReactNode; indietro?: string; children?: ReactNode }) {
  return <header className="testata">
    {indietro != null && <button className="tondo" aria-label="Indietro" onClick={() => vai(indietro)}><ArrowLeft /></button>}
    <div><h1>{titolo}</h1>{sotto && <p>{sotto}</p>}</div>{children}
  </header>;
}

/** Testo giapponese con furigana. In automatico la lettura sparisce sui kanji che sai già; un tocco la mostra. */
export function Jp({ t, furi }: { t: string; furi?: 'sempre' }) {
  const auto = useStato(s => s.imp.furigana) === 'auto' && furi !== 'sempre', schede = useStato(s => s.schede);
  return <span className="jp" lang="ja">{pezzi(t).map((p, i) => p.f
    ? <Furigana key={i} t={p.t} f={p.f} nascosta={auto && [...p.t].every(c => livelloSegno(schede, c) >= 2)} />
    : <span key={i}>{p.t}</span>)}</span>;
}
function Furigana({ t, f, nascosta }: { t: string; f: string; nascosta: boolean }) {
  const [vista, setVista] = useState(false);
  return <ruby onClick={nascosta ? e => { e.stopPropagation(); setVista(!vista); } : undefined}>{t}<rt className={nascosta && !vista ? 'via' : ''}>{f}</rt></ruby>;
}

/** Testo italiano di una spiegazione, con **grassetti** HTML <b> e pezzi in giapponese con furigana. */
export function Spiegazione({ t }: { t: string }) {
  return <>{t.split(/(<b>.*?<\/b>|<br>)/g).map((x, i) => x === '<br>' ? <br key={i} /> : x.startsWith('<b>') ? <b key={i}><Jp t={x.slice(3, -4)} /></b> : <Misto key={i} t={x} />)}</>;
}
const Misto = ({ t }: { t: string }) => /\{/.test(t) ? <Jp t={t} /> : <>{t}</>;

export function Ascolta({ t, lento, grande }: { t: string; lento?: boolean; grande?: boolean }) {
  const v = useVoce(); if (v === 'manca') return null;
  return <button type="button" className={grande ? 'ascolta grande' : 'ascolta'} aria-label={lento ? 'Ascolta lentamente' : 'Ascolta'} onClick={e => { e.stopPropagation(); parla(t, lento); }}>{lento ? <Turtle /> : <Volume2 />}</button>;
}

export function Punti({ l }: { l: Livello }) {
  return <span className={'punti l' + l} role="img" aria-label={LIVELLI[l]}>{[1, 2, 3].map(i => <i key={i} className={l >= i ? 'on' : ''} />)}</span>;
}
export const Barra = ({ v }: { v: number }) => <div className="barra"><i style={{ width: `${Math.min(100, Math.max(0, v * 100))}%` }} /></div>;

export function Scelte<T extends string | number>({ v, opz, onCambia, nome }: { v: T; opz: [T, string][]; onCambia(v: T): void; nome: string }) {
  return <div className="segmenti" role="radiogroup" aria-label={nome}>{opz.map(([k, t]) => <button key={k} role="radio" aria-checked={k === v} className={k === v ? 'on' : ''} onClick={() => onCambia(k)}>{t}</button>)}</div>;
}

export function Dialogo({ chiudi, children }: { chiudi(): void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close(); }, []);
  return <dialog ref={d} onCancel={e => { e.preventDefault(); chiudi(); }} onClick={e => { if (e.target === d.current) chiudi(); }}><div className="dentro">{children}</div></dialog>;
}
