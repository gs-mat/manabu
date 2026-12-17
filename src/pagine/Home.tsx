import { useMemo } from 'react';
import { ArrowLeftRight, ChevronRight, RotateCcw, Settings } from 'lucide-react';
import { daRipassare, prossima, serie, useStato } from '../stato/stato';
import { LEZIONI, SEGNO, TAPPE } from '../dati';
import type { Lezione } from '../tipi';
import { allenaCoppie, coda, costruisci, durata, paroleNoteFinoA, ripasso, voceParola } from '../motore/esercizi';
import { minuti, oggi, piuGiorni } from '../motore/srs';
import { plurale, romaji } from '../motore/testo';
import { Ascolta, Barra, Jp, vai } from '../componenti/base';

export function avviaLezione(l: Lezione) {
  const s = useStato.getState();
  s.avvia('corso', { genere: l.check ? 'verifica' : 'lezione', titolo: l.t, lezione: l.id, ritorno: '', esercizi: costruisci(l, s.schede) });
  vai('studio/corso');
}
export const tempoRipasso = (min: number) => Math.max(5, Math.round(min / 2));

export function Home() {
  const { giorni, lezioni, schede, imp, sessioni, scambi, avvia } = useStato();
  const g = giorni[oggi()], fatti = Math.floor((g?.sec || 0) / 60), l = prossima(lezioni), ora = new Date().getHours();
  const [ciao, it] = ora >= 4 && ora < 11 ? ['おはよう', 'Buongiorno'] : ora >= 11 && ora < 18 ? ['こんにちは', 'Ciao'] : ['こんばんは', 'Buonasera'];
  const n = serie(giorni), due = daRipassare(schede).length, lista = useMemo(() => coda(schede, tempoRipasso(imp.minuti)), [schede, imp.minuti]);
  const corso = sessioni.corso, altro = sessioni.altro, min = useMemo(() => l ? durata(costruisci(l, {})) : 0, [l]);
  const scambio = useMemo(() => {
    const da = piuGiorni(oggi(), -14), m = new Map<string, number>();
    for (const [k, v] of Object.entries(scambi)) if (v.g >= da) { const c = k.split('>').sort().join(''); m.set(c, (m.get(c) || 0) + v.n); }
    const x = [...m].sort((a, b) => b[1] - a[1])[0]; return x && x[1] >= 2 ? { c: [...x[0]].map(q => SEGNO[q]), n: x[1] } : null;
  }, [scambi]);
  const parola = useMemo(() => { const p = paroleNoteFinoA(l ? l.i : LEZIONI.length - 1).filter(x => !x.k.includes('～')); const s = [...oggi()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return p[s % p.length]; }, [l]);
  // con molto arretrato il ripasso passa davanti alla lezione nuova
  const primaRipasso = lista.length > 0 && (due > 40 || !!g?.lez);
  const avviaRipasso = () => { avvia('altro', { genere: 'ripasso', titolo: 'Ripasso', ritorno: '', esercizi: ripasso(schede, tempoRipasso(imp.minuti)) }); vai('studio/altro'); };

  const lezione = corso ? <button className="scheda-grande" onClick={() => vai('studio/corso')}>
    <span className="sopra">Hai lasciato a metà</span><h2>{corso.titolo}</h2><Barra v={corso.i / corso.esercizi.length} /><span className="btn chiaro">Continua</span></button>
    : l ? <button className="scheda-grande" onClick={() => avviaLezione(l)}>
      <span className="sopra">{g?.lez ? 'Se ne hai voglia, la prossima' : l.check ? `Tappa ${l.tp}` : `Tappa ${l.tp}, lezione ${l.num}`}</span><h2>{l.t}</h2>
      <p className={l.kana || l.kj?.length ? 'jp segni' : ''}>{l.kana || l.kj?.join('') || (l.check ? 'Per passare serve l\'80%' : TAPPE[l.tp - 1].d)}</p>
      <span className="riga"><span className="btn chiaro">Inizia</span><small>circa {min} min</small></span></button>
      : <div className="scheda-grande"><span className="sopra">Corso completato</span><h2>Hai finito tutte le lezioni</h2><p>Da qui in poi contano i ripassi.</p></div>;
  const rip = due > 0 && <button className="voce" onClick={avviaRipasso}><span className="ico"><RotateCcw /></span><span><b>Ripasso</b><small>{lista.length < due ? `${lista.length} di ${due}, il resto poi` : plurale(due, 'cosa', 'cose') + ' da ripassare'} · {minuti(lista)} min</small></span><ChevronRight /></button>;

  return <div className="pagina">
    <header className="testata casa"><div><p className="saluto jp" lang="ja">{ciao}</p><p>{it}{n > 1 && <> · {n} giorni di fila</>}</p></div><button className="tondo" aria-label="Impostazioni" onClick={() => vai('impostazioni')}><Settings /></button></header>
    <div className="obiettivo"><div><span>Oggi</span><span><b>{fatti}</b> di {imp.minuti} min</span></div><Barra v={fatti / imp.minuti} /></div>
    {primaRipasso ? <>{rip}{lezione}</> : <>{lezione}{rip}</>}
    {altro && <button className="voce" onClick={() => vai('studio/altro')}><span className="ico"><ChevronRight /></span><span><b>Riprendi: {altro.titolo}</b><small>{plurale(altro.esercizi.length - altro.i, 'esercizio rimasto', 'esercizi rimasti')}</small></span></button>}
    {scambio && <button className="voce" onClick={() => { avvia('altro', { genere: 'palestra', titolo: 'Segni simili', ritorno: '', esercizi: allenaCoppie([[scambio.c[0], scambio.c[1]]]) }); vai('studio/altro'); }}>
      <span className="ico"><ArrowLeftRight /></span><span><b>Confondi <span className="jp">{scambio.c[0].c}</span> e <span className="jp">{scambio.c[1].c}</span></b><small>Successo {scambio.n} volte di recente · 2 min</small></span><ChevronRight /></button>}
    {parola && <section className="parola-giorno"><span className="sopra">Parola del giorno</span><div><div className="parola"><Jp t={parola.w} furi="sempre" /></div><p>{parola.m}{!/[^぀-ヿ]/.test(parola.k) && <small>{romaji(parola.k)}</small>}</p><Ascolta t={voceParola(parola)} /></div></section>}
  </div>;
}
