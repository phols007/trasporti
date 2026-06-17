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
