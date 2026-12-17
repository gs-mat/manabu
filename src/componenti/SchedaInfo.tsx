import type { Segno } from '../tipi';
import { GRUPPI, MNEMO, SEGNO, SPIEGA } from '../dati';
import { Ascolta, Jp } from './base';
import { kanaDi } from '../motore/testo';

/** Forma, trucco per ricordarlo e letture di un segno. */
export function SchedaInfo({ segno: s }: { segno: Segno }) {
  if (s.k === 'kanji') return <div className="scheda-info"><h2><span className="jp">{s.c}</span> {s.r}</h2>
    <dl><dt>Lettura giapponese (kun)</dt><dd className="jp">{s.kun}</dd><dt>Lettura cinese (on)</dt><dd className="jp">{s.on}</dd><dt>Esempio</dt><dd><Jp t={s.ex!} furi="sempre" /> <Ascolta t={kanaDi(s.ex!.split(' ')[0])} /></dd></dl></div>;
  return <div className="scheda-info"><h2><span className="jp">{s.c}</span> {s.r}{s.sm && ' piccolo'}</h2>{MNEMO[s.c] && <p className="trucco">{MNEMO[s.c]}</p>}<p>{(SPIEGA[s.c] || derivato(s)).replace('&lt;', '<')}</p></div>;
}
function derivato(s: Segno) {
  const b = SEGNO[s.c.normalize('NFD')[0]], han = GRUPPI[s.g].t.startsWith('Handakuten');
  const t = han ? `È ${b.c} (${b.r}) con l'handakuten ゜, un cerchietto in alto a destra scritto per ultimo: «${b.r}» diventa «${s.r}».` : `È ${b.c} (${b.r}) con il dakuten ゛, due trattini in alto a destra scritti per ultimi: «${b.r}» diventa «${s.r}».`;
  return t + ('ぢづヂヅ'.includes(s.c) ? ' È raro: «ji» e «zu» si scrivono quasi sempre con じ/ず.' : '');
}
