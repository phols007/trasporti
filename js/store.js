export const KEYS = {
  rifiuti: 'tr_rifiuti',
  veicoli: 'tr_veicoli',
  personale: 'tr_personale',
  clienti: 'tr_clienti',
  destinatari: 'tr_destinatari',
  azienda: 'tr_azienda',
};

let backend = (typeof localStorage !== 'undefined') ? localStorage : null;

export function setBackend(b) { backend = b; }

function read(key) {
  const raw = backend.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function write(key, value) {
  backend.setItem(key, JSON.stringify(value));
}
