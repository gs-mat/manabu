import { Component, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BookOpen, ChartNoAxesColumn, Dumbbell, House, LibraryBig } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import '@fontsource-variable/inter/wght.css';
import './stile.css';
import { useStato } from './stato/stato';
import { impostaVelocita } from './motore/voce';
import { useRotta, vai } from './componenti/base';
import { Home } from './pagine/Home';
import { Lezioni } from './pagine/Lezioni';
import { Palestra } from './pagine/Palestra';
import { Archivio, PaginaSegno } from './pagine/Archivio';
import { Progressi } from './pagine/Progressi';
import { Benvenuto, Impostazioni, scaricaBackup } from './pagine/Impostazioni';
import { PaginaSessione } from './pagine/Sessione';

const NAV = [['', 'Home', House], ['lezioni', 'Lezioni', BookOpen], ['palestra', 'Palestra', Dumbbell], ['archivio', 'Archivio', LibraryBig], ['progressi', 'Progressi', ChartNoAxesColumn]] as const;

/** Conta il tempo solo mentre si studia davvero: schermo acceso e un tocco negli ultimi 90 secondi. */
function useTempo(attivo: boolean) {
  useEffect(() => {
    if (!attivo) return; let ultimo = Date.now(); const tocco = () => { ultimo = Date.now(); };
    addEventListener('pointerdown', tocco, true); addEventListener('keydown', tocco, true);
    const t = setInterval(() => { if (!document.hidden && Date.now() - ultimo < 9e4) useStato.getState().tempo(5); }, 5000);
    return () => { clearInterval(t); removeEventListener('pointerdown', tocco, true); removeEventListener('keydown', tocco, true); };
  }, [attivo]);
}
function App() {
  const { pronto, errore, imp, carica, giorni } = useStato(), [p, a] = useRotta(), studio = p === 'studio';
  const { needRefresh: [nuova], updateServiceWorker } = useRegisterSW();
  useEffect(() => { void carica(); }, []);
  useEffect(() => { impostaVelocita(imp.velocita); }, [imp.velocita]);
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)'), f = () => {
      const scuro = imp.tema === 'scuro' || (imp.tema === 'auto' && m.matches); document.documentElement.dataset.tema = scuro ? 'scuro' : 'chiaro';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', scuro ? '#18201c' : '#f5f1e8');
    };
    f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f);
  }, [imp.tema]);
  useEffect(() => { scrollTo(0, 0); }, [p, a]);
  useTempo(studio || p === 'segno');
  if (!pronto) return null;
  if (!imp.iniziato) return <Benvenuto />;
  const copia = Object.keys(giorni).length >= 5 && Date.now() - imp.ultimoBackup > 14 * 864e5;
  const avvisi = !studio && <>{errore && <p className="avviso no" role="alert">{errore}</p>}{nuova && <p className="avviso"><span>C'è una versione nuova.</span><button className="btn lieve" onClick={() => updateServiceWorker(true)}>Aggiorna</button></p>}{!p && copia && <p className="avviso"><span>Salva una copia dei progressi: stanno solo qui.</span><button className="btn lieve" onClick={scaricaBackup}>Salva</button></p>}</>;
  const pagina = p === 'lezioni' ? <Lezioni /> : p === 'palestra' ? <Palestra key={a} quale={a} /> : p === 'archivio' ? <Archivio vista={(['kanji', 'parole', 'grammatica'] as const).find(x => x === a) || 'kana'} /> : p === 'segno' ? <PaginaSegno key={a} c={a || ''} />
    : p === 'progressi' ? <Progressi /> : p === 'impostazioni' ? <Impostazioni /> : studio ? <PaginaSessione key={a} posto={a === 'corso' ? 'corso' : 'altro'} /> : <Home />;
  if (studio) return pagina;
  const qui = p === 'segno' ? 'archivio' : p;
  return <>{avvisi}{pagina}<nav className="barra-nav">{NAV.map(([id, t, I]) => <button key={id} aria-current={qui === id ? 'page' : undefined} onClick={() => vai(id)}><I />{t}</button>)}</nav></>;
}
class Rete extends Component<{ children: ReactNode }, { e: Error | null }> {
  state = { e: null as Error | null };
  static getDerivedStateFromError(e: Error) { return { e }; }
  render() { return this.state.e ? <div className="benvenuto"><div><h1>Qualcosa si è inceppato</h1><p>I progressi sono salvati.</p><small>{this.state.e.message}</small></div><button className="btn pieno" onClick={() => { location.hash = ''; location.reload(); }}>Riapri</button></div> : this.props.children; }
}
if (import.meta.env.DEV) Object.assign(window, { ST: useStato }); // solo per le prove, non finisce nell'app vera
createRoot(document.getElementById('app')!).render(<Rete><App /></Rete>);
