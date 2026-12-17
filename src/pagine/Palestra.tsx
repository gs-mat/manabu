import { useState } from 'react';
import { ArrowLeftRight, AudioLines, ChevronRight, Ear, Layers, ListOrdered, PenLine, Sparkles, Zap, type LucideIcon } from 'lucide-react';
import { prossima, useStato } from '../stato/stato';
import { LEZIONE, LEZIONI, ONOMATOPEE, SEGNO, segniDi } from '../dati';
import type { Esercizio, Segno } from '../tipi';
import { allenaCoppie, allenaSegni, alterna, ascolto, carte, coppie, daScheda, dettabile, dettati, frasiMiste, paroleNoteFinoA, ripasso, scriviOnomatopea } from '../motore/esercizi';
import { oggetto, SECONDI, competenza } from '../motore/srs';
import { romaji } from '../motore/testo';
import { siSente, useVoce } from '../motore/voce';
import { Ascolta, Scelte, Testata, vai } from '../componenti/base';

function parti(titolo: string, esercizi: Esercizio[]) {
  if (!esercizi.length) return;
  useStato.getState().avvia('altro', { genere: titolo === 'Su misura' ? 'ripasso' : 'palestra', titolo, ritorno: 'palestra', esercizi }); vai('studio/altro');
}
const VOCI: [string, string, string, LucideIcon][] = [
  ['scrittura', 'Scrittura', 'Ricalca, guidata o a memoria', PenLine], ['carte', 'Carte', 'Parole da girare', Layers], ['dettato', 'Dettato', 'Ascolta e scrivi con la penna', AudioLines],
  ['ascolto', 'Ascolto', 'Segni, parole e frasi', Ear], ['frasi', 'Frasi', 'Riordina e grammatica', ListOrdered], ['coppie', 'Segni simili', 'Quelli che si confondono', ArrowLeftRight], ['onomatopee', 'Onomatopee', 'I suoni dei manga', Zap]
];

export function Palestra({ quale }: { quale?: string }) {
  const s = useStato(), { schede, lezioni, scambi } = s, voce = useVoce();
  const [min, setMin] = useState(10), [quanti, setQuanti] = useState(10), [modo, setModo] = useState<'ricalca' | 'guidata' | 'memoria'>('memoria'), [verso, setVerso] = useState<'jp' | 'it'>('jp'), [lez, setLez] = useState('tutte');
  const ora = prossima(lezioni), fatte = LEZIONI.filter(l => lezioni[l.id] && !l.check), ultimo = fatte.at(-1);
  const segni = [...new Set(Object.keys(schede).filter(k => k[0] === 's').map(oggetto))].map(c => SEGNO[c]).filter(Boolean) as Segno[];
  const nulla = !fatte.length && !segni.length;

  if (!quale) {
    const suMisura = () => {
      const base = ripasso(schede, min), usate = new Set(base.map(e => e.scheda)); let t = base.reduce((a, e) => a + (e.scheda ? SECONDI[competenza(e.scheda)] : 8), 0);
      // se le scadenze non bastano, si riempie con le cose meno solide
      const deboli = Object.values(schede).filter(x => !usate.has(x.id)).sort((a, b) => a.st - b.st).filter(x => { if (t > min * 60) return false; t += SECONDI[competenza(x.id)]; return true; }).map(x => x.id);
      parti('Su misura', [...base, ...alterna(deboli).map(i => daScheda(i, schede)).filter((e): e is Esercizio => !!e)]);
    };
    return <div className="pagina"><Testata titolo="Palestra" />
      {nulla ? <p className="vuoto">Fai la prima lezione: qui troverai i segni e le parole che hai incontrato.</p> : <>
        <section className="riquadro"><div className="riga"><Sparkles /><h2>Su misura</h2></div><p>Quello che stai per dimenticare e quello che sbagli di più.</p><Scelte nome="Durata" v={min} opz={[[5, '5 min'], [10, '10 min'], [15, '15 min']]} onCambia={v => setMin(v)} /><button className="btn pieno" onClick={suMisura}>Inizia</button></section>
        {VOCI.map(([id, t, d, I]) => <button className="voce" key={id} onClick={() => { setLez('tutte'); vai('palestra/' + id); }}><span className="ico"><I /></span><span><b>{t}</b><small>{d}</small></span><ChevronRight /></button>)}</>}
    </div>;
  }
  const v = VOCI.find(x => x[0] === quale); if (!v) return null;
  if (quale === 'onomatopee') {
    const so = (k: string) => [...k].every(c => schede['s:' + c]), l = [...ONOMATOPEE].sort((a, b) => Number(so(b.k)) - Number(so(a.k)));
    return <div className="pagina"><Testata titolo="Onomatopee" sotto="In katakana suonano dure, in hiragana morbide" indietro="palestra" /><ul className="righe suoni">{l.map(o => <li key={o.k}><span className="jp">{o.k}</span><span>{o.m}<small>{romaji(o.k)} · {o.u}</small></span><Ascolta t={o.k} />{so(o.k) && <button className="ascolta" aria-label={'Scrivi ' + o.k} onClick={() => parti('Onomatopea', scriviOnomatopea(o.k))}><PenLine /></button>}</li>)}</ul></div>;
  }
  const parole = lez === 'tutte' ? ultimo ? paroleNoteFinoA(ultimo.i) : [] : paroleNoteFinoA(LEZIONE[lez].i).filter(p => p.lid ? p.lid === lez : [...p.k].some(c => LEZIONE[lez].kana?.includes(c)));
  const deboli = segni.filter(c => (schede['s:' + c.c]?.no || 0) > 0).sort((a, b) => schede['s:' + b.c].no - schede['s:' + a.c].no).slice(0, 20);
  const daScrivere = lez === 'tutte' ? segni : lez === 'difficili' ? deboli : segniDi(LEZIONE[lez]), cp = quale === 'coppie' ? coppie(schede, scambi) : [];
  const conFrasi = fatte.filter(l => l.g), elenco = quale === 'scrittura' ? [...fatte, ...(ora && !ora.check && segniDi(ora).length ? [ora] : [])].filter(l => segniDi(l).length) : quale === 'frasi' ? conFrasi : fatte;
  const crea = (): Esercizio[] => (({
    scrittura: () => allenaSegni(daScrivere, modo, quanti), carte: () => carte(parole, verso, quanti), dettato: () => dettati(parole, Math.min(quanti, 10)), ascolto: () => ascolto(ultimo?.i ?? 0, quanti),
    frasi: () => frasiMiste(lez === 'tutte' ? conFrasi : [LEZIONE[lez]], quanti), coppie: () => allenaCoppie(cp.slice(0, 4))
  } as Record<string, () => Esercizio[]>)[quale]?.() || []);
  const manca = quale === 'ascolto' && !siSente() ? 'Sul telefono manca la voce giapponese: guarda in Impostazioni come aggiungerla.' : quale === 'frasi' && !conFrasi.length ? 'Le frasi arrivano con la tappa 2.' : quale === 'coppie' && !cp.length ? 'Si apre quando avrai scritto due segni che si somigliano, come さ e ち.'
    : quale === 'scrittura' && !daScrivere.length ? 'Nessun segno qui per ora.' : quale === 'carte' && parole.length < 1 ? 'Le parole arrivano dopo la prima lezione.' : quale === 'dettato' && !parole.some(dettabile) ? 'Le parole da dettare arrivano dopo la prima lezione.' : quale === 'ascolto' && !ultimo ? 'Si apre dopo la prima lezione.' : '';
  return <div className="pagina"><Testata titolo={v[1]} sotto={v[2]} indietro="palestra" /><div className="modulo" data-voce={voce}>
    {quale !== 'ascolto' && quale !== 'coppie' && <label>Cosa<select value={lez} onChange={e => setLez(e.target.value)}><option value="tutte">Tutto quello che ho visto</option>{quale === 'scrittura' && deboli.length > 0 && <option value="difficili">Quelli che sbaglio di più</option>}{elenco.slice().reverse().map(l => <option key={l.id} value={l.id}>Tappa {l.tp}, lez. {l.num}: {l.t}</option>)}</select></label>}
    {quale === 'scrittura' && <Scelte nome="Modo" v={modo} opz={[['ricalca', 'Ricalca'], ['guidata', 'Guidata'], ['memoria', 'A memoria']]} onCambia={v => setModo(v)} />}
    {quale === 'carte' && <Scelte nome="Verso" v={verso} opz={[['jp', 'Da giapponese'], ['it', 'Da italiano']]} onCambia={v => setVerso(v)} />}
    {quale !== 'coppie' && <Scelte nome="Quanti" v={quanti} opz={[[5, '5'], [10, '10'], [20, '20']]} onCambia={v => setQuanti(v)} />}
    {quale === 'coppie' && cp.length > 0 && <p className="coppie jp">{cp.slice(0, 4).map(([a, b]) => <span key={a.c + b.c}>{a.c} {b.c}</span>)}</p>}
    {manca ? <p className="vuoto">{manca}</p> : <button className="btn pieno" onClick={() => parti(v[1], crea())}>Inizia</button>}
  </div></div>;
}
