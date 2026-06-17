import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setBackend, KEYS } from '../js/store.js';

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
