// Estrae i contenuti del corso da kakikata-originale/index.html e li scrive in src/dati/*.json.
// L'originale non viene mai modificato. Da rilanciare solo se serve ripartire dai testi originali:
// sovrascrive i JSON, comprese le eventuali correzioni fatte a mano.
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('kakikata-originale/index.html', 'utf8');
const src = html.slice(html.indexOf("'use strict';"), html.indexOf('const CH = DATA.chars;'));
const a = html.indexOf('const HTIPS = {');
const tips = html.slice(a, html.indexOf('\n};', a) + 3);
const out = {};
vm.runInNewContext(src + '\n' + tips + '\nObject.assign(out,{DATA,KJDATA,LESSONS,LESSONS2,WORDS,SFX,KTIPS,HTIPS,MNEMO,PAIRS,TAPPE,KANJI});', { out });
const w = (n, d) => { fs.writeFileSync(`src/dati/${n}.json`, JSON.stringify(d, null, 1)); console.log(n, Array.isArray(d) ? d.length : Object.keys(d).length); };
const kana = out.DATA.chars.map(c => ({ c: c.c, r: c.r.replace(/ ?\(?piccolo\)?/, '').trim(), k: c.k, g: c.g, ...(c.sm ? { sm: true } : {}), s: c.s, n: c.n }));
const kanji = out.KJDATA.map(o => { const f = out.KANJI[o.c]; return { c: o.c, r: f[0], k: 'kanji', g: -1, kun: f[1], on: f[2], ex: f[3], s: o.s, n: o.n }; });
w('gruppi', out.DATA.groups); w('kana', kana); w('kanji', kanji);
w('lezioni', [...out.LESSONS.map(l => ({ ...l, tp: 1 })), ...out.LESSONS2]);
w('parole', out.WORDS); w('onomatopee', out.SFX); w('tappe', out.TAPPE); w('coppie', out.PAIRS);
w('mnemoniche', out.MNEMO); w('spiegazioni', { ...out.HTIPS, ...out.KTIPS });
const cmds = new Set([...kana, ...kanji].flatMap(c => c.s.flatMap(d => d.match(/[a-zA-Z]/g)))); console.log('comandi path:', [...cmds].join(' '));
console.log('piccoli:', kana.filter(c => c.sm).map(c => c.c + c.r).join(' '), '| rari:', kana.filter(c => /[^a-z]/.test(c.r)).map(c => c.c + c.r).join(' '));
console.log('campi kana:', [...new Set(out.DATA.chars.flatMap(Object.keys))].join(), 'numeri/tratti diversi:', [...kana, ...kanji].filter(c => c.n.length !== c.s.length).map(c => c.c).join(''));
