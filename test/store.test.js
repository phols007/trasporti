import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setBackend, KEYS, getSettings, saveSettings, getSession, saveSession, clearSession } from '../js/store.js';

function memoryBackend() {
  const store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
}

test('KEYS maps every entity to a tr_-prefixed key', () => {
  setBackend(memoryBackend());
  assert.equal(KEYS.rifiuti, 'tr_rifiuti');
  assert.equal(KEYS.veicoli, 'tr_veicoli');
  assert.equal(KEYS.personale, 'tr_personale');
  assert.equal(KEYS.clienti, 'tr_clienti');
  assert.equal(KEYS.destinatari, 'tr_destinatari');
  assert.equal(KEYS.azienda, 'tr_azienda');
});

export { memoryBackend };

import { list, getById, save, remove, getAzienda, saveAzienda } from '../js/store.js';

test('save assigns an id and list returns the record', () => {
  setBackend(memoryBackend());
  const rec = save('clienti', { denominazione: 'Acme Srl' });
  assert.ok(rec.id);
  assert.equal(list('clienti').length, 1);
  assert.equal(getById('clienti', rec.id).denominazione, 'Acme Srl');
});

test('save with existing id replaces in place', () => {
  setBackend(memoryBackend());
  const rec = save('clienti', { denominazione: 'Acme' });
  save('clienti', { ...rec, denominazione: 'Acme 2' });
  assert.equal(list('clienti').length, 1);
  assert.equal(getById('clienti', rec.id).denominazione, 'Acme 2');
});

test('remove deletes by id', () => {
  setBackend(memoryBackend());
  const rec = save('veicoli', { targa: 'AB123CD' });
  remove('veicoli', rec.id);
  assert.equal(list('veicoli').length, 0);
});

test('azienda is a single object, not a list', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getAzienda(), {});
  saveAzienda({ denominazione: 'Mia Srl', piva: '01234567890' });
  assert.equal(getAzienda().piva, '01234567890');
});

import { exportAll, importAll } from '../js/store.js';

test('exportAll returns only populated keys', () => {
  setBackend(memoryBackend());
  save('clienti', { denominazione: 'A' });
  const dump = exportAll();
  assert.ok('tr_clienti' in dump);
  assert.equal('tr_veicoli' in dump, false);
});

test('importAll round-trips an exported dump', () => {
  setBackend(memoryBackend());
  save('clienti', { denominazione: 'A' });
  const dump = exportAll();
  setBackend(memoryBackend()); // fresh, empty
  importAll(dump);
  assert.equal(list('clienti')[0].denominazione, 'A');
});

import { getScadenze, migraVeicoli } from '../js/store.js';

test('getScadenze classifies and sorts expiries', () => {
  setBackend(memoryBackend());
  save('trattori', { targa: 'AB123CD', scadenze: { revisione: '2026-07-01', assicurazione: '2026-01-01' } });
  save('personale', { nominativo: 'Mario Rossi', patentinoADR: { scadenza: '2026-06-20' } });
  const today = new Date('2026-06-17T12:00:00');
  const rows = getScadenze(today);
  // assicurazione 2026-01-01 is earliest → first, and expired
  assert.equal(rows[0].documento, 'Assicurazione');
  assert.equal(rows[0].stato, 'scaduto');
  // patentino 2026-06-20 is 3 days away → in_scadenza
  const pat = rows.find((r) => r.documento === 'Patentino ADR');
  assert.equal(pat.stato, 'in_scadenza');
  assert.equal(pat.giorni, 3);
  // revisione 2026-07-01 is 14 days away → in_scadenza
  const rev = rows.find((r) => r.documento === 'Revisione');
  assert.equal(rev.stato, 'in_scadenza');
});

test('getScadenze includes rimorchi (no ADR row)', () => {
  setBackend(memoryBackend());
  save('rimorchi', { targa: 'RM01', scadenze: { revisione: '2026-06-20', bollo: '2026-07-01' } });
  const rows = getScadenze(new Date('2026-06-17'));
  assert.ok(rows.some((r) => r.tipo === 'Rimorchio' && r.documento === 'Revisione'));
  assert.equal(rows.some((r) => r.tipo === 'Rimorchio' && r.documento === 'ADR'), false);
});

test('migraVeicoli copies veicoli to trattori once, dropping rimorchio field', () => {
  setBackend(memoryBackend());
  save('veicoli', { id: 'v1', targa: 'AB123CD', rimorchio: 'OLD', categoriaAlbo: '5', scadenze: {} });
  migraVeicoli();
  const t = list('trattori');
  assert.equal(t.length, 1);
  assert.equal(t[0].targa, 'AB123CD');
  assert.equal('rimorchio' in t[0], false);
  // idempotent: a second run does not duplicate or overwrite
  save('trattori', { targa: 'NEW' });
  migraVeicoli();
  assert.equal(list('trattori').length, 2);
});

test('getScadenze skips entities without dates', () => {
  setBackend(memoryBackend());
  save('trattori', { targa: 'ZZ000ZZ', scadenze: {} });
  assert.equal(getScadenze(new Date('2026-06-17')).length, 0);
});

test('getScadenze marks far dates ok', () => {
  setBackend(memoryBackend());
  saveAzienda({ denominazione: 'Mia Srl', albo: { scadenza: '2027-01-01' } });
  const rows = getScadenze(new Date('2026-06-17'));
  assert.equal(rows[0].stato, 'ok');
  assert.equal(rows[0].documento, 'Iscrizione Albo');
});

test('ordini uses generic list/save via its key', () => {
  setBackend(memoryBackend());
  const o = save('ordini', { numero: 'OL-0001' });
  assert.ok(o.id);
  assert.equal(list('ordini')[0].numero, 'OL-0001');
});

test('settings is a single object', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getSettings(), {});
  saveSettings({ operatore: 'Mario' });
  assert.equal(getSettings().operatore, 'Mario');
});

test('utenti uses generic CRUD', () => {
  setBackend(memoryBackend());
  const u = save('utenti', { username: 'a', ruolo: 'admin' });
  assert.equal(list('utenti')[0].username, 'a');
  assert.equal(getById('utenti', u.id).ruolo, 'admin');
});

test('session save/get/clear', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getSession(), {});
  saveSession({ utenteId: 'u1' });
  assert.equal(getSession().utenteId, 'u1');
  clearSession();
  assert.deepEqual(getSession(), {});
});

test('tipologie uses generic CRUD', () => {
  setBackend(memoryBackend());
  const t = save('tipologie', { nome: 'Pallet', categoria: 'trasporto' });
  assert.equal(list('tipologie')[0].nome, 'Pallet');
  assert.equal(getById('tipologie', t.id).categoria, 'trasporto');
});
