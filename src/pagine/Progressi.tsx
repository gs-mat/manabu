import { useEffect, useMemo, useState } from 'react';
import { scadenze, serie, useStato } from '../stato/stato';
import { db, type Riga } from '../stato/db';
import { KANA, KANJI, LEZIONI, PAROLE, SEGNO } from '../dati';
import { livello, oggi, piuGiorni } from '../motore/srs';
import { plurale } from '../motore/testo';
import { Testata, vai } from '../componenti/base';

const giornoIt = (k: string, o: Intl.DateTimeFormatOptions) => { const [a, m, g] = k.split('-').map(Number); return new Date(a, m - 1, g).toLocaleDateString('it-IT', o); };
const ABILITA: [string, string[]][] = [['Lettura e parole', ['scelta', 'scheda']], ['Scrittura', ['scrivi', 'dettato']], ['Frasi', ['ordina']]];
const ERRORI: Record<string, string> = { numero: 'Numero di tratti', ordine: 'Ordine', direzione: 'Direzione', forma: 'Forma', scambio: 'Scambiato con un altro', vuoto: 'Non ricordato' };

export function Progressi() {
  const { giorni, schede, lezioni } = useStato(), [righe, setRighe] = useState<Riga[] | null>(null);
  const da = piuGiorni(oggi(), -29);
  useEffect(() => { db.registro.where('g').aboveOrEqual(da).toArray().then(setRighe, () => setRighe([])); }, [da]);
  const tot = Object.values(giorni).reduce((a, d) => ({ sec: a.sec + d.sec, ex: a.ex + d.ex }), { sec: 0, ex: 0 }), attivi = Object.values(giorni).filter(d => d.ex > 0).length;
  const impara = (ids: string[]) => ids.filter(i => livello(schede[i]) >= 2).length;
  const abil = useMemo(() => ABILITA.map(([t, tipi]) => { const r = (righe || []).filter(x => tipi.includes(x.tipo)); return { t, n: r.length, p: r.length ? Math.round(r.filter(x => x.ok).length / r.length * 100) : 0 }; }), [righe]);
  const errori = useMemo(() => { const m: Record<string, number> = {}; for (const r of righe || []) if (r.errore) m[r.errore] = (m[r.errore] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); }, [righe]);
  const difficili = Object.values(schede).filter(s => s.id[0] === 's' && s.no > 1).sort((a, b) => b.no / (b.ok + b.no) - a.no / (a.ok + a.no)).slice(0, 8);
  const min = Array.from({ length: 14 }, (_, i) => { const k = piuGiorni(oggi(), i - 13); return { k, n: Math.round((giorni[k]?.sec || 0) / 60) }; }), prossimi = scadenze(schede, 7);
  const ore = Math.floor(tot.sec / 3600), m = Math.round(tot.sec % 3600 / 60);
  if (!tot.ex) return <div className="pagina"><Testata titolo="Progressi" /><p className="vuoto">Qui vedrai come stai andando, dopo la prima lezione.</p></div>;
  return <div className="pagina"><Testata titolo="Progressi" sotto={`${plurale(attivi, 'giorno', 'giorni')} di studio · ${ore ? ore + ' h ' : ''}${m} min`} />
    <div className="numeri"><div><b>{serie(giorni)}</b><span>giorni di fila</span></div><div><b>{Object.keys(lezioni).length}<small>/{LEZIONI.length}</small></b><span>lezioni</span></div><div><b>{tot.ex}</b><span>esercizi</span></div></div>
    <section className="riquadro"><h2>Imparati</h2><p className="nota">Cose che ti restano in mente da almeno una settimana.</p>
      <Riempi t="Kana" n={impara(KANA.map(k => 's:' + k.c))} su={KANA.length} /><Riempi t="Kanji" n={impara(KANJI.map(k => 's:' + k.c))} su={KANJI.length} /><Riempi t="Parole" n={impara(PAROLE.map(k => 'p:' + k.k))} su={PAROLE.length} /></section>
    <section className="riquadro"><h2>Minuti al giorno</h2><Colonne dati={min.map(d => ({ et: giornoIt(d.k, { day: 'numeric', month: 'long' }), sotto: giornoIt(d.k, { weekday: 'narrow' }), n: d.n }))} unita="min" /></section>
    <section className="riquadro"><h2>Costanza</h2><Calendario /></section>
    <section className="riquadro"><h2>Ripassi in arrivo</h2><Colonne dati={prossimi.map((n, i) => { const k = piuGiorni(oggi(), i); return { et: i ? giornoIt(k, { weekday: 'long' }) : 'Oggi', sotto: i ? giornoIt(k, { weekday: 'short' }) : 'oggi', n }; })} unita="ripassi" valori /></section>
    <section className="riquadro"><h2>Risposte giuste</h2><p className="nota">Ultimi 30 giorni.</p>{abil.map(a => a.n < 5 ? <p className="riempi" key={a.t}><span>{a.t}</span><small>ancora pochi esercizi</small></p> : <Riempi key={a.t} t={a.t} n={a.p} su={100} perc />)}</section>
    {(errori.length > 0 || difficili.length > 0) && <section className="riquadro"><h2>Scrittura: dove inciampi</h2>{errori.map(([k, n]) => <Riempi key={k} t={ERRORI[k] || k} n={n} su={errori[0][1]} solo />)}
      {difficili.length > 0 && <div className="griglia-segni piccola">{difficili.map(s => SEGNO[s.id.slice(2)]).filter(Boolean).map(s => <button key={s.c} onClick={() => vai('segno/' + s.c)}><span className="jp">{s.c}</span><small>{s.r.split(';')[0]}</small></button>)}</div>}</section>}
  </div>;
}
const Riempi = ({ t, n, su, perc, solo }: { t: string; n: number; su: number; perc?: boolean; solo?: boolean }) => <div className="riempi"><span>{t}</span><b>{n}{perc ? '%' : solo ? '' : <small> di {su}</small>}</b><div className="barra"><i style={{ width: n / su * 100 + '%' }} /></div></div>;

function Colonne({ dati, unita, valori }: { dati: { et: string; sotto: string; n: number }[]; unita: string; valori?: boolean }) {
  const [sel, setSel] = useState(valori ? 0 : dati.length - 1), max = Math.max(...dati.map(d => d.n), 1), s = dati[sel];
  return <div className="colonne"><p className="lettura"><b>{s.n}</b> {unita} · {s.et}</p><div>{dati.map((d, i) => <button key={i} aria-label={`${d.et}: ${d.n} ${unita}`} className={i === sel ? 'on' : ''} onClick={() => setSel(i)} onPointerEnter={() => setSel(i)}><span>{d.n > 0 && <i style={{ height: Math.max(4, d.n / max * 100) + '%' }} />}</span><small>{d.sotto}</small></button>)}</div></div>;
}
function Calendario() {
  const giorni = useStato(s => s.giorni), imp = useStato(s => s.imp), o = oggi(), [a, me, g] = o.split('-').map(Number), dow = (new Date(a, me - 1, g).getDay() + 6) % 7, sett = 15, inizio = piuGiorni(o, -(sett - 1) * 7 - dow);
  const [sel, setSel] = useState(o), liv = (k: string) => { const d = giorni[k]; if (!d?.ex) return 0; const q = d.sec / 60 / imp.minuti; return q >= 1 ? 3 : q >= .5 ? 2 : 1; }, d = giorni[sel];
  return <div className="calendario"><p className="lettura">{giornoIt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}: {d?.ex ? <><b>{Math.round(d.sec / 60)}</b> min, {plurale(d.ex, 'esercizio', 'esercizi')}</> : 'niente'}</p><div>{Array.from({ length: sett * 7 }, (_, i) => { const k = piuGiorni(inizio, i); return k > o ? <span key={k} /> : <button key={k} aria-label={k} className={'g' + liv(k) + (k === sel ? ' on' : '')} onClick={() => setSel(k)} />; })}</div></div>;
}
