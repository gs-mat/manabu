import { COPPIE, SEGNI, SEGNO } from '../dati';
import type { Segno } from '../tipi';

/** Scambi trovati provando ogni segno contro tutti gli altri (test/tratti.test.ts). */
const ALTRE = ['るそ', 'ろそ', 'らち', 'ずぢ', 'リク', 'ヒセ', 'ヤセ', 'リソ', 'ヤナ', 'キヲ', 'ゼビ'];
const KANJI_SIMILI = ['人入', '入八', '天元', '午手', '大犬', '日目', '土上', '木本', '千十', '午牛', '右石', '万方', '休体'];
/** Segni che si confondono facilmente con quello dato (solo quelli presenti nel corso). */
export function similiA(s: Segno): Segno[] {
  const out = new Set<string>();
  for (const p of [...COPPIE, ...ALTRE, ...KANJI_SIMILI]) if (p.includes(s.c)) for (const c of p) if (c !== s.c && SEGNO[c]) out.add(c);
  // dakuten/handakuten della stessa base: は ば ぱ, カ ガ
  const b = s.c.normalize('NFD')[0];
  if (s.k !== 'kanji') for (const x of SEGNI) if (x.c !== s.c && x.k === s.k && x.c.normalize('NFD')[0] === b) out.add(x.c);
  return [...out].map(c => SEGNO[c]);
}
