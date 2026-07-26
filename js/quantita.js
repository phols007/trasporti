// js/quantita.js — forma e conversioni della quantità (puro)
export const UNITA = ['kg', 't', 'l', 'mc'];

const VUOTA = { valore: null, unita: '' };

function numero(x) {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(String(x).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function creaQta(valore, unita) {
  return { valore: numero(valore), unita: UNITA.includes(unita) ? unita : '' };
}

export function leggiQta(x) {
  if (!x || typeof x !== 'object') return { ...VUOTA };
  return { valore: numero(x.valore), unita: UNITA.includes(x.unita) ? x.unita : '' };
}

export function formattaQta(x) {
  const q = leggiQta(x);
  if (q.valore === null) return '—';
  const n = String(q.valore).replace('.', ',');
  return q.unita ? `${n} ${q.unita}` : n;
}

function arrotonda(n, decimali) {
  const f = 10 ** decimali;
  return Math.round(n * f) / f;
}

export function scartoQta(riferimento, rilevata) {
  const a = leggiQta(riferimento);
  const b = leggiQta(rilevata);
  if (a.valore === null || b.valore === null) return null;
  if (a.unita !== b.unita) return { incompatibile: true };
  const differenza = arrotonda(b.valore - a.valore, 3);
  const percentuale = a.valore === 0 ? null : arrotonda((differenza / a.valore) * 100, 1);
  return { differenza, percentuale, unita: a.unita };
}

export function formattaScarto(scarto) {
  if (!scarto) return '';
  if (scarto.incompatibile) return 'unità non confrontabili';
  if (scarto.differenza === 0) return 'nessuno scarto';
  const segno = scarto.differenza > 0 ? '+' : '-';
  const valore = String(Math.abs(scarto.differenza)).replace('.', ',');
  const testo = `${segno}${valore}${scarto.unita ? ' ' + scarto.unita : ''}`;
  if (scarto.percentuale === null) return testo;
  const perc = String(Math.abs(scarto.percentuale)).replace('.', ',');
  return `${testo} (${segno}${perc}%)`;
}
