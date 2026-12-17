import { useMemo, useState } from 'react';
import { Check, ChevronDown, Lock } from 'lucide-react';
import { lezioneAperta, prossima, useStato } from '../stato/stato';
import { LEZIONI, TAPPE } from '../dati';
import type { Lezione } from '../tipi';
import { costruisci, durata } from '../motore/esercizi';
import { Dialogo, Jp, Spiegazione, Testata, vai } from '../componenti/base';
import { avviaLezione } from './Home';

export function Lezioni() {
  const { lezioni, verifiche } = useStato(), ora = prossima(lezioni), [aperta, setAperta] = useState(ora?.tp ?? 1), [scelta, setScelta] = useState<Lezione | null>(null);
  return <div className="pagina"><Testata titolo="Lezioni" sotto={`${Object.keys(lezioni).length} di ${LEZIONI.length} fatte`} />
    {TAPPE.map(t => {
      const ls = LEZIONI.filter(l => l.tp === t.n), fatte = ls.filter(l => lezioni[l.id]).length, su = aperta === t.n;
      return <section className="tappa" key={t.n}><button className="capo" aria-expanded={su} onClick={() => setAperta(su ? 0 : t.n)}><span className={'num' + (fatte === ls.length ? ' ok' : ora?.tp === t.n ? ' ora' : '')}>{fatte === ls.length ? <Check /> : t.n}</span><span><b>{t.t}</b><small>{t.d}</small></span><small>{fatte}/{ls.length}</small><ChevronDown className={su ? 'su' : ''} /></button>
        {su && <ol>{ls.map(l => { const fatta = !!lezioni[l.id], libera = lezioneAperta(lezioni, l.i);
          return <li key={l.id}><button className={(fatta ? 'fatta' : l === ora ? 'ora' : '') + (libera ? '' : ' chiusa')} onClick={() => setScelta(l)}><span className="num">{fatta ? <Check /> : l.check ? '試' : l.num}</span><span><b>{l.t}</b><small>{l.kana || l.kj?.length ? <span className="jp">{l.kana || l.kj!.join(' ')}</span> : l.g ? <Jp t={l.g.t} /> : verifiche[l.id] != null ? `Ultimo risultato ${verifiche[l.id]}%` : 'Serve l\'80%'}</small></span>{!libera && <Lock aria-label="Non ancora aperta" />}</button></li>; })}</ol>}
      </section>;
    })}
    {scelta && <Anteprima l={scelta} chiudi={() => setScelta(null)} />}
  </div>;
}
function Anteprima({ l, chiudi }: { l: Lezione; chiudi(): void }) {
  const { lezioni, sessioni } = useStato(), libera = lezioneAperta(lezioni, l.i), mezza = sessioni.corso, questa = mezza?.lezione === l.id, min = useMemo(() => durata(costruisci(l, {})), [l]);
  return <Dialogo chiudi={chiudi}><p className="sopra">Tappa {l.tp}{!l.check && `, lezione ${l.num}`} · {min} min</p><h2>{l.t}</h2>{(l.kana || l.kj?.length) && <p className="jp segni">{l.kana || l.kj!.join('')}</p>}<p><Spiegazione t={l.intro} /></p>
    {!libera && <p className="nota">Viene dopo «{LEZIONI[l.i - 1].t}»: alcune cose potresti non averle ancora viste.</p>}
    {mezza && !questa && <p className="nota">Hai a metà «{mezza.titolo}»: se inizi questa, quella riparte da capo.</p>}
    <div className="fila"><button className="btn lieve" onClick={chiudi}>Chiudi</button>{questa ? <button className="btn pieno" onClick={() => vai('studio/corso')}>Continua</button> : <button className="btn pieno" onClick={() => avviaLezione(l)}>{lezioni[l.id] ? 'Rifai' : libera ? 'Inizia' : 'Falla lo stesso'}</button>}</div></Dialogo>;
}
