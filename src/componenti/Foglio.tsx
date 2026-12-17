import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { Modo, Segno } from '../tipi';
import { confronta, dist, lunghezza, riferimenti, riquadro, TOLLERANZA, valuta, type Pt, type Valutazione } from '../motore/tratti';
import { similiA } from '../motore/simili';
import { useStato } from '../stato/stato';

export interface EsitoFoglio { ok: boolean; voto?: number; dettaglio: string; errore?: string; simile?: string }
export interface ComandiFoglio { annulla(): void; pulisci(): void; verifica(): void; aiuto(): void; rivedi(): void }
interface Props {
  segno: Segno; modo: Modo; ref?: Ref<ComandiFoglio>;
  onEsito(e: EsitoFoglio): void; onMsg(t: string, tipo?: 'ok' | 'no'): void; onTratti?(n: number): void;
}
type Punto = [number, number, number];
interface Tratto { pts: Punto[]; no?: boolean; si?: boolean }

/**
 * Il foglio di scrittura. Il disegno vive in riferimenti mutabili e va direttamente sul canvas:
 * React non ridisegna mai mentre la penna si muove.
 */
export function Foglio({ segno, modo, ref, onEsito, onMsg, onTratti }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const imp = useStato(s => s.imp), imposta = useStato(s => s.imposta);
  const rif = riferimenti(segno);
  const st = useRef({ tratti: [] as Tratto[], cur: null as null | { id: number; pts: Punto[] }, passo: 0, errori: 0, dopo: 0, finito: false });
  const [passo, setPasso] = useState(0);
  const [traccia, setTraccia] = useState(false);   // guidata: mostra il tratto da fare
  const [lampo, setLampo] = useState<{ i: number; k: number } | null>(null);
  const [giro, setGiro] = useState(0);             // riavvia la dimostrazione
  const [sopra, setSopra] = useState<string | null>(null); // modello sovrapposto dopo la verifica
  const cb = useRef({ onEsito, onMsg, onTratti, imp }); cb.current = { onEsito, onMsg, onTratti, imp };

  const colori = () => { const c = getComputedStyle(tela.current!); return { ink: c.getPropertyValue('--ink'), no: c.getPropertyValue('--no'), si: c.getPropertyValue('--si') }; };
  const largo = (p: number) => 4.1 * (.55 + .9 * p);
  const segmento = (x: CanvasRenderingContext2D, a: Punto, b: Punto) => { x.lineWidth = largo((a[2] + b[2]) / 2); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
  const disegna = () => {
    const t = tela.current; if (!t) return; const x = t.getContext('2d')!, c = colori();
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, t.width, t.height); x.restore();
    x.lineCap = x.lineJoin = 'round';
    for (const s of [...st.current.tratti, ...(st.current.cur ? [st.current.cur as Tratto] : [])]) {
      x.strokeStyle = x.fillStyle = s.no ? c.no : s.si ? c.si : c.ink;
      if (s.pts.length === 1) { x.beginPath(); x.arc(s.pts[0][0], s.pts[0][1], largo(s.pts[0][2]) / 2, 0, 7); x.fill(); }
      for (let i = 1; i < s.pts.length; i++) segmento(x, s.pts[i - 1], s.pts[i]);
    }
  };

  useEffect(() => {
    const t = tela.current!;
    const misura = () => {
      const r = t.getBoundingClientRect(); if (!r.width) return;
      const d = window.devicePixelRatio || 1; t.width = Math.round(r.width * d); t.height = Math.round(r.height * d);
      t.getContext('2d')!.setTransform(d * r.width / 109, 0, 0, d * r.width / 109, 0, 0); disegna();
    };
    const ro = new ResizeObserver(misura); ro.observe(t);
    const tema = new MutationObserver(disegna); tema.observe(document.documentElement, { attributes: true });
    return () => { ro.disconnect(); tema.disconnect(); };
  }, []);

  const messaggio = (m: string, n: number) => ({
    direzione: `Al contrario: il tratto ${n} parte dal punto rosso`, ordine: `Ora tocca al tratto ${n}`, corto: `Tratto ${n} troppo corto`, lungo: `Tratto ${n} troppo lungo`, forma: `Riprova il tratto ${n}`
  }[m] || `Riprova il tratto ${n}`);

  const fine = (s: Tratto) => {
    const a = st.current, xy = s.pts.map(p => [p[0], p[1]] as Pt), K = cb.current;
    if (lunghezza(xy) < 1.5) return disegna();
    if (modo === 'memoria') { a.tratti.push(s); disegna(); K.onTratti?.(a.tratti.length); return; }
    const T = (modo === 'ricalca' ? 11 : 15) * TOLLERANZA[K.imp.tolleranza], m = confronta(xy, rif[a.passo], T);
    if (m.ok) {
      a.tratti.push(s); a.passo++; a.dopo = 0; disegna(); setPasso(a.passo); setTraccia(false); setLampo(null); K.onTratti?.(a.tratti.length);
      if (a.passo >= rif.length) { a.finito = true; K.onEsito({ ok: a.errori === 0, dettaglio: a.errori ? `${a.errori === 1 ? 'Un tratto ripetuto' : a.errori + ' tratti ripetuti'} prima di finire.` : '' }); } else K.onMsg('');
      return;
    }
    let perche: string = m.motivo!;
    if (perche !== 'direzione') for (let j = a.passo + 1; j < rif.length; j++) if (confronta(xy, rif[j], T).ok) { perche = 'ordine'; break; }
    a.errori++; a.dopo++; disegna(); setLampo({ i: a.passo, k: a.errori }); if (a.dopo >= 2) setTraccia(true);
    if (K.imp.vibra) navigator.vibrate?.(30);
    K.onMsg(messaggio(perche, a.passo + 1), 'no');
  };
  const punto = (e: { clientX: number; clientY: number; pressure: number; pointerType: string }, r: DOMRect): Punto =>
    [(e.clientX - r.left) * 109 / r.width, (e.clientY - r.top) * 109 / r.height, e.pointerType === 'pen' ? e.pressure || .5 : .5];

  // Ascoltatori nativi: servono eventi non passivi e i punti intermedi della penna.
  useEffect(() => {
    if (modo === 'guarda') return;
    const t = tela.current!;
    const giu = (e: PointerEvent) => {
      const a = st.current, i = cb.current.imp; if (a.finito) return;
      if (e.pointerType === 'pen') {
        if (!i.pennaVista) imposta({ pennaVista: true });
        if (a.cur) a.cur = null;  // il palmo ha toccato un attimo prima della penna: vince la penna
      } else if (a.cur) return;
      if (e.pointerType === 'touch' && (i.scrivi === 'penna' || (i.scrivi === 'auto' && i.pennaVista))) { cb.current.onMsg('Sto ascoltando solo la penna. Per usare il dito: Impostazioni.'); return; }
      if (e.button > 0) return;
      e.preventDefault(); try { t.setPointerCapture(e.pointerId); } catch { /* già rilasciato */ }
      a.cur = { id: e.pointerId, pts: [punto(e, t.getBoundingClientRect())] }; disegna();
    };
    const muovi = (e: PointerEvent) => {
      const a = st.current; if (!a.cur || a.cur.id !== e.pointerId) return; e.preventDefault();
      const r = t.getBoundingClientRect(), x = t.getContext('2d')!, ev = e.getCoalescedEvents?.() || [];
      x.strokeStyle = colori().ink; x.lineCap = x.lineJoin = 'round';
      for (const q of ev.length ? ev : [e]) { const p = punto(q, r), u = a.cur.pts.at(-1)!; if (dist(p, u) < .35) continue; a.cur.pts.push(p); segmento(x, u, p); }
    };
    const su = (e: PointerEvent) => { const a = st.current; if (!a.cur || a.cur.id !== e.pointerId) return; const s = a.cur; a.cur = null; if (e.type === 'pointercancel') disegna(); else fine({ pts: s.pts }); };
    const no = (e: Event) => e.preventDefault();
    t.addEventListener('pointerdown', giu); t.addEventListener('pointermove', muovi); t.addEventListener('pointerup', su); t.addEventListener('pointercancel', su); t.addEventListener('contextmenu', no);
    return () => { t.removeEventListener('pointerdown', giu); t.removeEventListener('pointermove', muovi); t.removeEventListener('pointerup', su); t.removeEventListener('pointercancel', su); t.removeEventListener('contextmenu', no); };
  }, []);

  const verifica = () => {
    const a = st.current; if (modo !== 'memoria' || a.finito || !a.tratti.length) return;
    const u = a.tratti.map(s => s.pts.map(p => [p[0], p[1]] as Pt)), v: Valutazione = valuta(u, segno, cb.current.imp.tolleranza, similiA(segno));
    a.finito = true; a.tratti.forEach((s, i) => { s.no = !v.ok && (v.sbagliati.includes(i) || v.errore === 'scambio'); s.si = v.ok; }); disegna();
    const ub = riquadro(u), rb = riquadro(rif.map(r => r.pts));
    setSopra(`translate(${ub.cx} ${ub.cy}) scale(${ub.lato / rb.lato}) translate(${-rb.cx} ${-rb.cy})`);
    cb.current.onEsito({ ok: v.ok, voto: v.voto, dettaglio: v.dettaglio, errore: v.errore, simile: v.simile });
  };
  useImperativeHandle(ref, () => ({
    annulla() { const a = st.current; if (a.finito || !a.tratti.length) return; a.tratti.pop(); if (modo !== 'memoria') { a.passo--; a.dopo = 0; setPasso(a.passo); } disegna(); onTratti?.(a.tratti.length); },
    pulisci() { const a = st.current; if (a.finito) return; a.tratti = []; a.passo = a.dopo = 0; setPasso(0); setTraccia(false); setLampo(null); disegna(); onTratti?.(0); onMsg(''); },
    verifica,
    /** Guidata: mostra il prossimo tratto. Memoria: mostra la soluzione e vale come «non lo ricordo». */
    aiuto() {
      if (modo === 'guidata') { setTraccia(true); return; }
      const a = st.current; if (a.finito) return; a.finito = true; a.tratti = []; disegna(); setGiro(g => g + 1);
      onEsito({ ok: false, dettaglio: 'Guarda come si scrive: tra poco lo riprovi.', errore: 'vuoto' });
    },
    rivedi() { setGiro(g => g + 1); }
  }));

  const mostraPunto = passo < rif.length && (modo === 'ricalca' || (modo === 'guidata' && traccia));
  const r = rif[Math.min(passo, rif.length - 1)], p0 = r.pts[0], p1 = r.pts[Math.min(5, r.pts.length - 1)], l = dist(p0, p1) || 1, dx = (p1[0] - p0[0]) / l, dy = (p1[1] - p0[1]) / l;
  let ritardo = .25;
  const dimostra = modo === 'guarda' || giro > 0;
  return (
    <div className={`foglio ${dimostra && modo !== 'guarda' ? 'soluzione' : ''}`}>
      <svg viewBox="0 0 109 109" aria-hidden>
        <g className="griglia"><path d="M54.5 0V109M0 54.5H109" />{imp.diagonali && <path d="M0 0L109 109M109 0L0 109" />}</g>
        {modo === 'ricalca' && <g className="guida">{rif.map((q, i) => <path key={i} d={q.d} className={i < passo ? 'fatto' : ''} />)}{segno.n.map((n, i) => <text key={i} x={n[0]} y={n[1]}>{i + 1}</text>)}</g>}
        {sopra && <g className="modello" transform={sopra}>{rif.map((q, i) => <path key={i} d={q.d} />)}</g>}
        {mostraPunto && <g className="partenza" key={passo}>
          {modo === 'guidata' && <path className="ombra" d={r.d} />}
          <polygon points={`${p0[0] + dx * 12},${p0[1] + dy * 12} ${p0[0] + dx * 6.5 - dy * 3},${p0[1] + dy * 6.5 + dx * 3} ${p0[0] + dx * 6.5 + dy * 3},${p0[1] + dy * 6.5 - dx * 3}`} />
          <circle className="onda" cx={p0[0]} cy={p0[1]} r="2.6" /><circle cx={p0[0]} cy={p0[1]} r="2.2" />
        </g>}
        {lampo && <path key={lampo.k} className="lampo" d={rif[lampo.i].d} pathLength={1} />}
        {dimostra && <g className="dimostra" key={'d' + giro}>{rif.map((q, i) => {
          const dur = .28 + q.len * .009, d = ritardo; ritardo += dur + .26;
          return <g key={i}><path d={q.d} pathLength={1} style={{ animationDuration: dur + 's', animationDelay: d + 's' }} /><text x={segno.n[i][0]} y={segno.n[i][1]} style={{ animationDelay: d + 's' }}>{i + 1}</text></g>;
        })}</g>}
      </svg>
      <canvas ref={tela} aria-label={modo === 'guarda' ? `Come si scrive ${segno.c}` : 'Foglio: scrivi qui'} role="img" />
    </div>
  );
}
