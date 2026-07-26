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
