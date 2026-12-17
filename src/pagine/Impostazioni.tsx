import { useRef, useState, type ReactNode } from 'react';
import { IMP, useStato } from '../stato/stato';
import { impostaVelocita, parla, useVoce } from '../motore/voce';
import { oggi } from '../motore/srs';
import { Dialogo, Scelte, Testata, vai } from '../componenti/base';
import { installa, useInstallabile } from '../installa';

const Riga = ({ t, d, children }: { t: string; d?: string; children: ReactNode }) => <div className="imposta"><div><b>{t}</b>{d && <small>{d}</small>}</div>{children}</div>;
const Interruttore = ({ v, su, nome }: { v: boolean; su(v: boolean): void; nome: string }) => <button role="switch" aria-checked={v} aria-label={nome} className={'interruttore' + (v ? ' on' : '')} onClick={() => su(!v)} />;

export async function scaricaBackup() {
  const s = useStato.getState(), url = URL.createObjectURL(new Blob([await s.esporta()], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = `manabu-${oggi()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); s.imposta({ ultimoBackup: Date.now() });
}
export function Impostazioni() {
  const { imp, imposta, importa, azzera } = useStato(), voce = useVoce(), file = useRef<HTMLInputElement>(null), [chiedi, setChiedi] = useState<null | { t: string } | 'azzera'>(null), [esito, setEsito] = useState(''), inst = useInstallabile();
  const fai = async () => {
    try { if (chiedi === 'azzera') { await azzera(); setChiedi(null); vai(''); return; } if (chiedi) { await importa(chiedi.t); setEsito('Progressi ripristinati.'); } } catch (e) { setEsito((e as Error).message); }
    setChiedi(null);
  };
  return <div className="pagina"><Testata titolo="Impostazioni" indietro="" />
    <section className="riquadro"><h2>Studio</h2>
      <Riga t="Minuti al giorno"><Scelte nome="Minuti al giorno" v={imp.minuti} opz={[[10, '10'], [20, '20'], [30, '30'], [45, '45'], [60, '60']]} onCambia={v => imposta({ minuti: v })} /></Riga>
      <Riga t="Ripassi" d="Più fitti: dimentichi meno, ma ne fai di più."><Scelte nome="Ripassi" v={imp.ritenzione} opz={[[.85, 'Radi'], [.9, 'Normali'], [.94, 'Fitti']]} onCambia={v => imposta({ ritenzione: v })} /></Riga>
      <Riga t="Letture sui kanji" d="In automatico spariscono sui kanji che sai: toccali per rivederle."><Scelte nome="Letture sui kanji" v={imp.furigana} opz={[['auto', 'Automatiche'], ['sempre', 'Sempre']]} onCambia={v => imposta({ furigana: v })} /></Riga></section>
    <section className="riquadro"><h2>Scrittura</h2>
      <Riga t="Scrivo con" d={imp.scrivi === 'auto' ? 'Appena usi la S Pen il dito viene ignorato, così puoi appoggiare la mano.' : undefined}><Scelte nome="Scrivo con" v={imp.scrivi} opz={[['auto', 'Automatico'], ['penna', 'Solo penna'], ['tutto', 'Anche dito']]} onCambia={v => imposta({ scrivi: v, pennaVista: false })} /></Riga>
      <Riga t="Correzione" d={{ permissiva: 'Guarda la forma, non l\'ordine dei tratti.', normale: 'Guarda forma, ordine e direzione.', rigorosa: 'Vuole tratti precisi.' }[imp.tolleranza]}><Scelte nome="Correzione" v={imp.tolleranza} opz={[['permissiva', 'Permissiva'], ['normale', 'Normale'], ['rigorosa', 'Rigorosa']]} onCambia={v => imposta({ tolleranza: v })} /></Riga>
      <div className="imposta riga"><b>Diagonali sul foglio</b><Interruttore nome="Diagonali sul foglio" v={imp.diagonali} su={v => imposta({ diagonali: v })} /></div>
      <div className="imposta riga"><b>Vibrazione</b><Interruttore nome="Vibrazione" v={imp.vibra} su={v => imposta({ vibra: v })} /></div></section>
    <section className="riquadro"><h2>Voce</h2>
      {voce === 'manca' ? <p>Su questo dispositivo manca la voce giapponese. Su Samsung: Impostazioni, Gestione generale, Sintesi vocale, motore di Google, poi scarica il giapponese e riapri Manabu.</p> : <><Riga t="Velocità"><Scelte nome="Velocità" v={imp.velocita} opz={[[.65, 'Lenta'], [.85, 'Normale'], [1, 'Naturale']]} onCambia={v => { imposta({ velocita: v }); impostaVelocita(v); parla('こんにちは'); }} /></Riga></>}</section>
    <section className="riquadro"><h2>Aspetto</h2><Scelte nome="Tema" v={imp.tema} opz={[['auto', 'Come il telefono'], ['chiaro', 'Chiaro'], ['scuro', 'Scuro']]} onCambia={v => imposta({ tema: v })} /></section>
    <section className="riquadro"><h2>I tuoi progressi</h2><p>Stanno solo su questo dispositivo. {imp.ultimoBackup ? `Ultima copia: ${new Date(imp.ultimoBackup).toLocaleDateString('it-IT')}.` : 'Non hai ancora fatto una copia.'}</p>
      <div className="fila"><button className="btn pieno" onClick={scaricaBackup}>Salva una copia</button><button className="btn lieve" onClick={() => file.current!.click()}>Ripristina</button></div>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setChiedi({ t: await f.text() }); }} />{esito && <p className="nota" role="status">{esito}</p>}
      <button className="btn rischio" onClick={() => setChiedi('azzera')}>Ricomincia da zero</button></section>
    {inst && <section className="riquadro"><h2>Installa</h2><p>Con l'icona sul telefono, a schermo intero.</p><button className="btn pieno" onClick={installa}>Installa Manabu</button></section>}
    <p className="crediti">Tratti dei caratteri: <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer">KanjiVG</a> © Ulrich Apel, <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.it" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>. Caratteri: Klee One (Fontworks) e Inter, licenza OFL. Manabu {__VERSIONE__}</p>
    {chiedi && <Dialogo chiudi={() => setChiedi(null)}><h2>{chiedi === 'azzera' ? 'Cancellare tutti i progressi?' : 'Sostituire i progressi?'}</h2><p>{chiedi === 'azzera' ? 'Lezioni, ripassi e statistiche spariscono da questo dispositivo. Senza una copia non si recuperano.' : 'Quello che c\'è ora su questo dispositivo verrà sostituito dalla copia.'}</p><div className="fila"><button className="btn lieve" onClick={() => setChiedi(null)}>Annulla</button><button className="btn rischio pieno" onClick={fai}>{chiedi === 'azzera' ? 'Cancella tutto' : 'Sostituisci'}</button></div></Dialogo>}
  </div>;
}

/** Primo avvio: le due cose che cambiano davvero lo studio, il resto sta in Impostazioni. */
export function Benvenuto() {
  const { imp, imposta } = useStato();
  return <div className="benvenuto"><div><p className="marchio jp" lang="ja">学ぶ</p><h1>Manabu</h1><p>Un carattere alla volta.</p></div>
    <div className="modulo"><p><b>Quanto tempo al giorno?</b></p><Scelte nome="Minuti al giorno" v={imp.minuti} opz={[[10, '10 min'], [20, '20 min'], [30, '30 min'], [45, '45 min']]} onCambia={v => imposta({ minuti: v })} />
      <p><b>Come scrivi?</b></p><Scelte nome="Scrivo con" v={imp.scrivi === 'auto' ? 'penna' : imp.scrivi} opz={[['penna', 'S Pen'], ['tutto', 'Dito']]} onCambia={v => imposta({ scrivi: v === 'penna' ? IMP.scrivi : v })} /></div>
    <button className="btn pieno" onClick={() => { imposta({ iniziato: oggi() }); navigator.storage?.persist?.(); }}>Inizia</button></div>;
}
