import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useStato, type Posto, type SessioneViva } from '../stato/stato';
import { LEZIONE, LEZIONI } from '../dati';
import { zitto } from '../motore/voce';
import { Barra, Jp, sostituisci, vai } from '../componenti/base';
import { CartaEs, DettatoEs, EsempiEs, Fondo, InfoEs, LetturaEs, OrdinaEs, RegolaEs, ScriviEs, SceltaEs, VocaboliEs, type Risposta } from '../componenti/Esercizi';
import type { Esercizio } from '../tipi';

export function PaginaSessione({ posto }: { posto: Posto }) {
  const ses = useStato(s => s.sessioni[posto]), { rispondi, avanti, concludi } = useStato.getState();
  const vibra = useStato(s => s.imp.vibra), [risp, setRisp] = useState<Risposta | null>(null), [fine, setFine] = useState<SessioneViva | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), prossimo = useRef<HTMLButtonElement>(null);
  const finita = !!ses && ses.i >= ses.esercizi.length;
  useEffect(() => { if (finita && ses) { setFine(ses); concludi(posto); } }, [finita]);
  useEffect(() => { if (!ses && !fine) sostituisci(''); }, []);
  useEffect(() => () => { clearTimeout(timer.current); zitto(); }, []);
  useEffect(() => { if (risp) prossimo.current?.focus({ preventScroll: true }); }, [risp]);

  if (fine) return <Riepilogo s={fine} />;
  if (!ses || finita) return null;
  const es = ses.esercizi[ses.i];
  const vaiAvanti = () => { clearTimeout(timer.current); zitto(); setRisp(null); avanti(posto); };
  const registra = (r: Risposta) => {
    rispondi(posto, es, r.ok, { voto: r.voto, srs: r.srs, errore: r.errore });
    if (vibra) navigator.vibrate?.(r.ok ? 12 : [30, 50, 30]);
    if (r.subito) return vaiAvanti();
    setRisp(r);
    if (r.ok && es.tipo === 'scrivi' && !r.extra) timer.current = setTimeout(vaiAvanti, 1300);
  };
  return <div className="sessione">
    <header><button className="tondo" aria-label="Esci e continua dopo" onClick={() => vai(ses.ritorno)}><X /></button><Barra v={ses.i / ses.esercizi.length} /><span>{es.tipo === 'info' ? '' : es.passo}</span></header>
    <main key={ses.id + ses.i}><Uno es={es} rispondi={registra} avanti={vaiAvanti} risposto={!!risp} /></main>
    {risp && <div className={'esito ' + (risp.ok ? 'si' : 'no')} role="status"><div><h3>{risp.ok && <Check />}{risp.titolo || (risp.ok ? 'Giusto' : 'Non è questa')}{risp.voto != null && risp.voto > 0 && <span className="voto">{risp.voto}</span>}</h3>{risp.extra && <p>{risp.extra}</p>}</div>
      <button ref={prossimo} className="btn pieno" onClick={vaiAvanti}>Avanti</button></div>}
  </div>;
}
function Uno(p: { es: Esercizio; rispondi(r: Risposta): void; avanti(): void; risposto: boolean }) {
  const { es } = p;
  switch (es.tipo) {
    case 'info': return <InfoEs {...p} es={es} />;
    case 'vocaboli': return <VocaboliEs {...p} es={es} />;
    case 'regola': return <RegolaEs {...p} es={es} />;
    case 'esempi': return <EsempiEs {...p} es={es} />;
    case 'lettura': return <LetturaEs {...p} es={es} />;
    case 'scrivi': return <ScriviEs {...p} es={es} />;
    case 'scelta': return <SceltaEs {...p} es={es} />;
    case 'ordina': return <OrdinaEs {...p} es={es} />;
    case 'dettato': return <DettatoEs {...p} es={es} />;
    case 'scheda': return <CartaEs {...p} es={es} />;
    case 'prime-parole': return null; // sostituito dagli esercizi veri quando ci si arriva
  }
}

function Riepilogo({ s }: { s: SessioneViva }) {
  const giusti = s.esiti.filter(e => e.ok).length, tot = s.esiti.length, pct = tot ? Math.round(giusti / tot * 100) : 100;
  const bocciata = s.genere === 'verifica' && pct < 80, l = s.lezione ? LEZIONE[s.lezione] : undefined;
  const deboli = [...new Set(s.esiti.filter(e => !e.ok && e.lid).map(e => e.lid!))].map(i => LEZIONE[i]).filter(x => !x.check);
  const visti = new Map<string, boolean>(); for (const e of s.esiti) if (e.c) visti.set(e.c, (visti.get(e.c) ?? true) && e.ok);
  const dopo = l && !bocciata ? LEZIONI[l.i + 1] : undefined;
  return <div className="sessione riepilogo"><main><div className="scorri">
    <p className="festa jp" lang="ja">{bocciata ? 'もう一度' : s.genere === 'verifica' ? '合格' : 'お疲れさま'}</p>
    <p className="sotto-festa">{bocciata ? 'Mō ichido: ancora una volta' : s.genere === 'verifica' ? 'Gōkaku: verifica superata' : 'Otsukaresama: ben fatto'}</p>
    {tot > 0 && <p className="numeroni"><b>{giusti}</b> su {tot} al primo colpo</p>}
    {bocciata && <p className="testo">Serve l'80%, hai fatto {pct}%.{deboli.length > 0 && <> Da riguardare: {deboli.map(d => d.t).join(', ')}.</>}</p>}
    {visti.size > 0 && <div className="visti">{[...visti].sort((a, b) => Number(a[1]) - Number(b[1])).slice(0, 36).map(([c, ok]) => <span key={c} className={ok ? '' : 'no'}><Jp t={c} />{!ok && <small>da rivedere</small>}</span>)}</div>}
    {dopo && <p className="nota">La prossima: {dopo.t}</p>}
  </div><Fondo><button className="btn pieno" onClick={() => vai(s.ritorno)}>Fine</button></Fondo></main></div>;
}
