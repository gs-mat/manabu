// Ritaglia Klee One ai soli caratteri usati nell'app (da 2 MB a poche centinaia di KB), così funziona offline.
// Da rilanciare se nei contenuti entrano kanji nuovi: `npm run font`. Il test "font" avvisa se ne manca uno.
import fs from 'node:fs'; import subsetFont from 'subset-font';
const testi = [...fs.readdirSync('src/dati').filter(f => f.endsWith('.json')).map(f => 'src/dati/' + f), ...['pagine', 'componenti', 'motore'].flatMap(d => fs.readdirSync('src/' + d).map(f => `src/${d}/${f}`))].map(f => fs.readFileSync(f, 'utf8')).join('');
let kana = ''; for (let i = 0x3040; i <= 0x30ff; i++) kana += String.fromCharCode(i);
const usati = [...new Set([...testi + kana].filter(c => c.codePointAt(0) >= 0x2010 && c.codePointAt(0) < 0xfff0))].sort().join('');
const out = await subsetFont(fs.readFileSync('node_modules/@fontsource/klee-one/files/klee-one-japanese-600-normal.woff2'), usati, { targetFormat: 'woff2' });
fs.writeFileSync('src/font/klee-manabu.woff2', out); fs.writeFileSync('src/font/caratteri.txt', usati); console.log(usati.length, 'caratteri,', Math.round(out.length / 1024), 'KB');
