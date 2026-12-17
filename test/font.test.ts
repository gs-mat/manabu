import fs from 'node:fs';
import { expect, it } from 'vitest';
it('font: ci sono tutti i caratteri usati nei contenuti', () => {
  const ha = new Set(fs.readFileSync('src/font/caratteri.txt', 'utf8'));
  const usati = fs.readdirSync('src/dati').filter(f => f.endsWith('.json')).map(f => fs.readFileSync('src/dati/' + f, 'utf8')).join('');
  expect([...new Set(usati)].filter(c => /[぀-ヿ一-鿿]/.test(c) && !ha.has(c))).toEqual([]);
});
