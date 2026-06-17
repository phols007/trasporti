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

export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function list(entity) {
  return read(KEYS[entity]) || [];
}

export function getById(entity, id) {
  return list(entity).find((r) => r.id === id) || null;
}

export function save(entity, record) {
  const items = list(entity);
  if (record.id) {
    const i = items.findIndex((r) => r.id === record.id);
    if (i >= 0) items[i] = record; else items.push(record);
  } else {
    record.id = genId();
    items.push(record);
  }
  write(KEYS[entity], items);
  return record;
}

export function remove(entity, id) {
  write(KEYS[entity], list(entity).filter((r) => r.id !== id));
}

export function getAzienda() {
  return read(KEYS.azienda) || {};
}

export function saveAzienda(obj) {
  write(KEYS.azienda, obj);
  return obj;
}

export function exportAll() {
  const out = {};
  for (const key of Object.values(KEYS)) {
    const value = read(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

export function importAll(data) {
  for (const key of Object.values(KEYS)) {
    if (key in data) write(key, data[key]);
  }
}
