// Icona: il kanji 学 (primo di 学ぶ, "manabu") disegnato con i tracciati KanjiVG.
import fs from 'node:fs'; import sharp from 'sharp';
const k = JSON.parse(fs.readFileSync('src/dati/kanji.json', 'utf8')).find(x => x.c === '学');
const svg = (scala, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109"><rect width="109" height="109" rx="${r}" fill="#28483d"/><g transform="translate(54.5 54.5) scale(${scala}) translate(-54.5 -54.5)" fill="none" stroke="#f5f1e8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${k.s.map(d => `<path d="${d}"/>`).join('')}</g></svg>`;
fs.writeFileSync('public/icone/icona.svg', svg(.78, 24));
for (const [n, s, r, px] of [['192', .78, 24, 192], ['512', .78, 24, 512], ['maschera-512', .6, 0, 512]]) await sharp(Buffer.from(svg(s, r)), { density: 500 }).resize(px, px).png().toFile(`public/icone/${n}.png`);
