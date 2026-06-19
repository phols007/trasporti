export const KEYS = {
  rifiuti: 'tr_rifiuti',
  veicoli: 'tr_veicoli',
  trattori: 'tr_trattori',
  rimorchi: 'tr_rimorchi',
  personale: 'tr_personale',
  clienti: 'tr_clienti',
  destinatari: 'tr_destinatari',
  azienda: 'tr_azienda',
  ordini: 'tr_ordini',
  settings: 'tr_settings',
  utenti: 'tr_utenti',
  session: 'tr_session',
  tipologie: 'tr_tipologie',
};

let backend = (typeof localStorage !== 'undefined') ? localStorage : null;

export function setBackend(b) { backend = b; }

function read(key) {
  if (!backend) throw new Error('setBackend() must be called before using the store');
  const raw = backend.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function write(key, value) {
  if (!backend) throw new Error('setBackend() must be called before using the store');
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
    record = { ...record, id: genId() };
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

export function getSettings() {
  return read(KEYS.settings) || {};
}

export function saveSettings(obj) {
  write(KEYS.settings, obj);
  return obj;
}

export function getSession() {
  return read(KEYS.session) || {};
}

export function saveSession(obj) {
  write(KEYS.session, obj);
  return obj;
}

export function clearSession() {
  backend.removeItem(KEYS.session);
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

function daysUntil(dateStr, today) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}

function statoOf(giorni) {
  if (giorni < 0) return 'scaduto';
  if (giorni <= 30) return 'in_scadenza';
  return 'ok';
}

export function getScadenze(today = new Date()) {
  const rows = [];
  const push = (tipo, entita, documento, scadenza) => {
    if (!scadenza) return;
    const giorni = daysUntil(scadenza, today);
    rows.push({ tipo, entita, documento, scadenza, giorni, stato: statoOf(giorni) });
  };

  for (const t of list('trattori')) {
    const s = t.scadenze || {};
    push('Trattore', t.targa, 'Revisione', s.revisione);
    push('Trattore', t.targa, 'Assicurazione', s.assicurazione);
    push('Trattore', t.targa, 'Bollo', s.bollo);
    push('Trattore', t.targa, 'ADR', s.adr);
  }
  for (const r of list('rimorchi')) {
    const s = r.scadenze || {};
    push('Rimorchio', r.targa, 'Revisione', s.revisione);
    push('Rimorchio', r.targa, 'Assicurazione', s.assicurazione);
    push('Rimorchio', r.targa, 'Bollo', s.bollo);
  }
  for (const p of list('personale')) {
    if (p.patentinoADR) push('Personale', p.nominativo, 'Patentino ADR', p.patentinoADR.scadenza);
    if (p.abilitazioneRT) push('Personale', p.nominativo, 'Abilitazione RT', p.abilitazioneRT.validita);
  }
  const az = getAzienda();
  if (az.albo) push('Azienda', az.denominazione || '', 'Iscrizione Albo', az.albo.scadenza);
  if (az.consulenteADR) push('Azienda', az.denominazione || '', 'Consulente ADR', az.consulenteADR.validita);

  return rows.sort((a, b) => a.scadenza.localeCompare(b.scadenza));
}

export function migraVeicoli() {
  if (list('trattori').length === 0) {
    const v = list('veicoli');
    if (v.length) {
      write(KEYS.trattori, v.map(({ rimorchio, ...rest }) => rest));
    }
  }
}
