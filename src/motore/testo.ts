import { SEGNO } from '../dati';

/** Notazione dei testi: {漢字|よみ} = kanji con la sua lettura. Gli spazi separano i blocchi della frase. */
const RUBY = /\{([^|}]+)\|([^}]+)\}/g;
export const kanaDi = (s: string) => s.replace(RUBY, '$2');
/** Testo da far leggere alla voce: forma scritta vera, senza spazi, così は e へ particelle si leggono bene. */
export const perVoce = (s: string) => s.replace(RUBY, '$1').replace(/\s+/g, '').replace(/[～＿]/g, '');

export type Pezzo = { t: string; f?: string };
export function pezzi(s: string): Pezzo[] {
  const out: Pezzo[] = []; let i = 0;
  for (const m of s.matchAll(RUBY)) {
    if (m.index > i) out.push({ t: s.slice(i, m.index) });
    out.push({ t: m[1], f: m[2] }); i = m.index + m[0].length;
  }
  if (i < s.length) out.push({ t: s.slice(i) });
  return out;
}

const Y: Record<string, string> = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o', 'ャ': 'a', 'ュ': 'u', 'ョ': 'o' };
const base = (c?: string) => { const x = c ? SEGNO[c] : undefined; return x && !x.sm ? x.r : ''; };
export function romaji(w: string): string {
  let out = ''; const a = [...w];
  for (let i = 0; i < a.length; i++) {
    const c = a[i], nx = a[i + 1];
    if (c === 'っ' || c === 'ッ') { const r = base(nx); out += r ? (r.startsWith('ch') ? 't' : r[0]) : ''; continue; }
    if (c === 'ー') { out += out.match(/[aeiou]$/)?.[0] ?? '-'; continue; }
    let r = base(c);
    if (nx && Y[nx]) { r = /^(sh|ch|j)i$/.test(r) ? r.slice(0, -1) + Y[nx] : r.slice(0, -1) + 'y' + Y[nx]; i++; }
    if (r === 'n' && /^[aiueoy]/.test(base(a[i + 1]))) r = "n'";
    if (r === 'wo') r = 'o';
    out += r;
  }
  return out;
}
export const mescola = <T,>(x: T[]): T[] => { const a = [...x]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pesca = <T,>(x: T[], n: number) => mescola(x).slice(0, n);
export const plurale = (n: number, uno: string, piu: string) => `${n} ${n === 1 ? uno : piu}`;
