// Pilota automatico per le prove in `npm run dev`: si carica dalla console con
//   await import('/scripts/prova-browser.js')
// Disegna i tratti del modello come farebbe una penna e completa una sessione da solo.
import { riferimenti } from '/src/motore/tratti.ts';
import { SEGNO } from '/src/dati/index.ts';
const W = window.W = ms => new Promise(r => setTimeout(r, ms));
const B = window.B = t => [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t) && !b.disabled);
window.traccia = async (c, o = {}) => {
  const cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(); let l = riferimenti(SEGNO[c]).map(x => x.pts); if (o.solo) l = l.slice(0, o.solo);
  for (const p of l) {
    const ev = (t, q) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: o.tipo || 'pen', pressure: .5, bubbles: true, cancelable: true, button: t === 'pointermove' ? -1 : 0, clientX: r.left + q[0] * r.width / 109, clientY: r.top + q[1] * r.height / 109 }));
    ev('pointerdown', p[0]); p.slice(1).forEach(q => ev('pointermove', q)); ev('pointerup', p.at(-1)); await W(12);
  }
};
window.voceFinta = () => { speechSynthesis.getVoices = () => [{ lang: 'ja-JP', localService: true, name: 'finta' }]; speechSynthesis.dispatchEvent(new Event('voiceschanged')); };
window.pilota = async (posto, pErr = 0, fermaSu = () => false) => {
  const conta = {}; let k = 0;
  for (; k < 500; k++) {
    const s = ST.getState().sessioni[posto]; if (!s || s.i >= s.esercizi.length) break;
    const e = s.esercizi[s.i], sb = !e.ripetuto && Math.random() < pErr, n = e.tipo + (e.modo ? ':' + e.modo : '') + (e.ripetuto ? '*' : ''); if (fermaSu(e)) return { fermo: n, k }; conta[n] = (conta[n] || 0) + 1;
    if (e.tipo === 'scrivi' && e.modo !== 'guarda') { if (e.modo === 'memoria' && sb) B('Non lo ricordo').click(); else { await traccia(e.c); if (e.modo === 'memoria') { await W(25); B('Verifica').click(); } } }
    else if (e.tipo === 'scelta') document.querySelectorAll('.opzioni button')[e.opzioni.findIndex(o => sb ? !o.ok : o.ok)].click();
    else if (e.tipo === 'ordina') { for (const t of e.tessere) { [...document.querySelectorAll('.tessere button:not(:disabled)')].find(b => b.textContent === t.replace(/\{([^|]+)\|([^}]+)\}/g, '$1$2')).click(); await W(15); } B('Verifica').click(); }
    else if (e.tipo === 'scheda') { document.querySelector('.carta').click(); await W(25); B(sb ? 'No' : 'Sì').click(); await W(25); continue; }
    else if (e.tipo === 'dettato') for (const c of e.k) { await traccia(c); await W(25); B('Verifica').click(); await W(40); B('Continua').click(); await W(40); }
    else { document.querySelector('.fondo .btn.pieno').click(); await W(30); continue; }
    await W(30); const av = document.querySelector('.esito .btn'); if (!av) return { BLOCCO: e, conta, vista: document.body.innerText.slice(0, 300) }; av.click(); await W(30);
  }
  return { k, conta, vista: document.body.innerText.slice(0, 160) };
};
