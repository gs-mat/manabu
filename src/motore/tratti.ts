import type { Segno } from '../tipi';

/**
 * Valutazione della scrittura. Tutto avviene sui tracciati vettoriali di KanjiVG (riquadro 109x109):
 * si confrontano forma, ordine, direzione, proporzioni, numero dei tratti e posizione.
 * Non certifica la bella calligrafia: dice se il segno è quello giusto e quali tratti rivedere.
 */
export type Pt = [number, number];
export interface Rif { d: string; len: number; pts: Pt[] }
export type Tolleranza = 'permissiva' | 'normale' | 'rigorosa';
export const TOLLERANZA: Record<Tolleranza, number> = { rigorosa: 0.8, normale: 1, permissiva: 1.3 };

export const dist = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lunghezza = (p: Pt[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; };

/** Campiona un tracciato SVG (comandi M C c S s, gli unici usati da KanjiVG). */
function campiona(d: string): Pt[] {
  const tok = d.match(/[MCcSs]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const out: Pt[] = []; let i = 0, cmd = '', x = 0, y = 0, cx = 0, cy = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { x = num(); y = num(); cx = x; cy = y; out.push([x, y]); continue; }
    const rx = cmd === 'c' || cmd === 's' ? x : 0, ry = cmd === 'c' || cmd === 's' ? y : 0;
    let x1: number, y1: number;
    if (cmd === 'C' || cmd === 'c') { x1 = rx + num(); y1 = ry + num(); } else { x1 = 2 * x - cx; y1 = 2 * y - cy; }
    const x2 = rx + num(), y2 = ry + num(), x3 = rx + num(), y3 = ry + num();
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      out.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    cx = x2; cy = y2; x = x3; y = y3;
  }
  return out;
}

/** n punti a distanza uniforme lungo la linea. */
export function ricampiona(src: Pt[], n: number): Pt[] {
  const tot = lunghezza(src);
  if (src.length < 2 || tot === 0) return Array.from({ length: n }, () => [src[0][0], src[0][1]] as Pt);
  const out: Pt[] = []; let seg = 1, fatto = 0, l = dist(src[0], src[1]);
  for (let k = 0; k < n; k++) {
    const s = tot * k / (n - 1);
    while (seg < src.length - 1 && fatto + l < s) { fatto += l; seg++; l = dist(src[seg - 1], src[seg]); }
    const t = l ? Math.min(1, (s - fatto) / l) : 0, a = src[seg - 1], b = src[seg];
    out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
  }
  return out;
}
const cache = new Map<string, Rif[]>();
export function riferimenti(s: Segno): Rif[] {
  let r = cache.get(s.c);
  if (!r) { r = s.s.map(d => { const p = campiona(d); return { d, len: lunghezza(p), pts: ricampiona(p, N) }; }); cache.set(s.c, r); }
  return r;
}
const N = 32;
/** Toglie il tremolio: ricampiona fitto, così l'effetto non dipende da quanti punti manda la penna. */
function liscia(src: Pt[]): Pt[] {
  const p = ricampiona(src, 128);
  return p.map((_, i) => { let x = 0, y = 0, k = 0; for (let j = Math.max(0, i - 3); j <= Math.min(p.length - 1, i + 3); j++) { x += p[j][0]; y += p[j][1]; k++; } return [x / k, y / k]; });
}
export type Motivo = 'direzione' | 'corto' | 'lungo' | 'forma';
export interface Confronto { ok: boolean; motivo?: Motivo; err: number; inv: number }

/** Differenza media di direzione lungo il tratto, in gradi: distingue curve e anelli che i soli punti confondono. */
function angoli(a: Pt[], b: Pt[]) {
  let s = 0, k = 0;
  for (let i = 3; i < N; i += 2) {
    const u = [a[i][0] - a[i - 3][0], a[i][1] - a[i - 3][1]], v = [b[i][0] - b[i - 3][0], b[i][1] - b[i - 3][1]];
    const lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
    if (lu < .01 || lv < .01) continue;
    s += Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / lu / lv))); k++;
  }
  return k ? s / k * 180 / Math.PI : 0;
}

export function confronta(u: Pt[], rif: Rif, T: number): Confronto {
  const a = ricampiona(u, N), b = rif.pts;
  let f = 0, r = 0;
  for (let i = 0; i < N; i++) { f += dist(a[i], b[i]); r += dist(a[i], b[N - 1 - i]); }
  f /= N; r /= N;
  const lu = lunghezza(liscia(u)), lr = rif.len;
  const lenOk = lu >= lr * 0.4 - 3 && lu <= lr * 1.9 + 8;
  const angOk = lr < 18 || angoli(ricampiona(liscia(u), N), ricampiona(liscia(b), N)) < 42 * Math.max(1, T / 15);
  if (f <= T && dist(a[0], b[0]) <= T * 1.7 && dist(a[N - 1], b[N - 1]) <= T * 1.9 && lenOk && angOk) return { ok: true, err: f, inv: r };
  if (r <= T && r < f * 0.7) return { ok: false, motivo: 'direzione', err: f, inv: r };
  if (!lenOk && f <= T * 1.4) return { ok: false, motivo: lu < lr ? 'corto' : 'lungo', err: f, inv: r };
  return { ok: false, motivo: 'forma', err: f, inv: r };
}

interface Box { x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; w: number; h: number; lato: number }
export function riquadro(l: Pt[][]): Box {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of l) for (const p of s) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, lato: Math.max(x1 - x0, y1 - y0, 10) };
}

/** Assegnazione a costo minimo (ungherese): quale tratto dell'utente corrisponde a quale tratto del modello. */
function assegna(costo: number[][]): number[] {
  const n = costo.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), via = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const min = Array(n + 1).fill(Infinity), usato = Array(n + 1).fill(false);
    do {
      usato[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!usato[j]) {
        const c = costo[i0 - 1][j - 1] - u[i0] - v[j];
        if (c < min[j]) { min[j] = c; via[j] = j0; }
        if (min[j] < d) { d = min[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (usato[j]) { u[p[j]] += d; v[j] -= d; } else min[j] -= d;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = via[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const res = Array(n).fill(-1);
  for (let j = 1; j <= n; j++) res[p[j] - 1] = j - 1;
  return res;
}

export interface Valutazione {
  ok: boolean; voto: number; dettaglio: string;
  /** tratti dell'utente da rivedere (indici da 0) */
  sbagliati: number[];
  parti: { forma: number; ordine: number; proporzioni: number; direzione: number; numero: number; posizione: number };
  /** segno simile a cui il disegno assomiglia di più, se l'errore è uno scambio */
  simile?: string;
  errore?: 'numero' | 'ordine' | 'direzione' | 'forma' | 'scambio';
}
const PESI = { forma: .35, ordine: .2, proporzioni: .15, direzione: .15, numero: .1, posizione: .05 };
const limita = (x: number) => Math.max(0, Math.min(1, x));

/** Porta il disegno alla scala e al centro del modello, in modo uniforme per tutto il segno. */
function normalizza(utente: Pt[][], rif: Rif[]) {
  const a = riquadro(utente), b = riquadro(rif.map(r => r.pts)), k = b.lato / a.lato;
  return { a, b, k, n: utente.map(s => s.map(p => [(p[0] - a.cx) * k + b.cx, (p[1] - a.cy) * k + b.cy] as Pt)) };
}
/** Errore medio di forma contro un segno con lo stesso numero di tratti, nell'ordine scritto. */
function errore(utente: Pt[][], s: Segno): { err: number; ok: boolean } {
  const rif = riferimenti(s);
  if (rif.length !== utente.length) return { err: Infinity, ok: false };
  const { n } = normalizza(utente, rif);
  const c = n.map((t, i) => confronta(t, rif[i], 17));
  return { err: c.reduce((x, y) => x + y.err, 0) / c.length, ok: c.every(x => x.ok) };
}

export function valuta(utente: Pt[][], segno: Segno, tol: Tolleranza = 'normale', simili: Segno[] = []): Valutazione {
  const rif = riferimenti(segno), T = 17 * TOLLERANZA[tol];
  const { a, b, n: norm } = normalizza(utente, rif);
  const nu = utente.length, nr = rif.length, m = Math.max(nu, nr);
  const conf = norm.map(t => rif.map(r => confronta(t, r, T)));
  const costo = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) =>
    i < nu && j < nr ? Math.min(conf[i][j].err, conf[i][j].inv + 4) + (i === j ? 0 : 1.5) : 60));
  const ass = assegna(costo);

  let forma = 0, dirOk = 0, ordOk = 0; const sbagliati: number[] = [], forme: number[] = [], direz: number[] = [], ordine: number[] = [];
  for (let i = 0; i < nu; i++) {
    const j = ass[i];
    if (j < 0 || j >= nr) { sbagliati.push(i); forme.push(i); continue; }
    const c = conf[i][j], inv = c.motivo === 'direzione', buono = c.ok || inv;
    if (buono) forma += limita(1 - Math.max(0, Math.min(c.err, inv ? c.inv : c.err) - 2.5) / (T * 1.25)); else forme.push(i);
    if (!inv) dirOk++; else direz.push(i);
    if (i === j) ordOk++; else ordine.push(i);
    if (!buono || inv) sbagliati.push(i);
  }
  const propU = Math.atan2(Math.max(a.h, 4), Math.max(a.w, 4)), propR = Math.atan2(Math.max(b.h, 4), Math.max(b.w, 4));
  const parti = {
    forma: forma / m, ordine: ordOk / m, direzione: dirOk / m,
    proporzioni: limita(1 - Math.max(0, Math.abs(propU - propR) - .05) * 2.2),
    numero: limita(1 - Math.abs(nu - nr) / nr),
    posizione: limita(1 - Math.max(0, dist([a.cx, a.cy], [b.cx, b.cy]) - 8) / 45)
  };
  let voto = Math.round(100 * (Object.keys(PESI) as (keyof typeof PESI)[]).reduce((s, k) => s + PESI[k] * parti[k], 0));
  const lista = (x: number[]) => x.map(i => i + 1).join(', ');
  const fine = (ok: boolean, dettaglio: string, err?: Valutazione['errore'], simile?: string): Valutazione => {
    // un errore che blocca non deve nascondersi dietro una media alta
    if (!ok) voto = Math.min(voto, 59);
    return { ok, voto, dettaglio, sbagliati, parti, errore: err, simile };
  };
  // Il disegno è buono per un segno simile e nettamente più vicino a quello che al segno chiesto?
  const mio = errore(utente, segno);
  for (const s of simili) {
    const e = errore(utente, s);
    if (e.ok && (!mio.ok || e.err < mio.err * .62)) return fine(false, `Questo sembra ${s.c} (${s.r}), non ${segno.c}.`, 'scambio', s.c);
  }
  if (nu !== nr) return fine(false, `${nu === 1 ? 'Hai fatto 1 tratto' : `Hai fatto ${nu} tratti`}, ${nr === 1 ? 'ne serve 1' : `ne servono ${nr}`}.`, 'numero');
  if (forme.length) return fine(false, `Da rivedere: ${forme.length === 1 ? 'tratto' : 'tratti'} ${lista(forme)}.`, 'forma');
  if (tol !== 'permissiva') {
    if (ordine.length) return fine(false, `La forma c'è, ma l'ordine no: guarda ${ordine.length === 1 ? 'il tratto' : 'i tratti'} ${lista(ordine)}.`, 'ordine');
    if (direz.length) return fine(false, `${direz.length === 1 ? 'Il tratto' : 'I tratti'} ${lista(direz)} ${direz.length === 1 ? 'va' : 'vanno'} nella direzione opposta.`, 'direzione');
  }
  const consiglio = parti.proporzioni < .6 ? (propU < propR ? 'Un po\' troppo largo.' : 'Un po\' troppo stretto.') : '';
  return fine(true, consiglio);
}
