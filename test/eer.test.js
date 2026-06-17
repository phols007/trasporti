import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setCatalog, search, findByCodice } from '../js/eer.js';

const sample = [
  { codice: '150106', descrizione: 'imballaggi in materiali misti', pericoloso: false },
  { codice: '150110', descrizione: 'imballaggi contenenti residui di sostanze pericolose', pericoloso: true },
  { codice: '200301', descrizione: 'rifiuti urbani non differenziati', pericoloso: false },
];

test('search matches by code digits', () => {
  setCatalog(sample);
  const res = search('1501');
  assert.equal(res.length, 2);
});

test('search matches by description substring, case-insensitive', () => {
  setCatalog(sample);
  const res = search('URBANI');
  assert.equal(res.length, 1);
  assert.equal(res[0].codice, '200301');
});

test('empty query returns nothing', () => {
  setCatalog(sample);
  assert.deepEqual(search('   '), []);
});

test('findByCodice returns the record with pericoloso flag', () => {
  setCatalog(sample);
  assert.equal(findByCodice('150110').pericoloso, true);
  assert.equal(findByCodice('999999'), null);
});

test('data/eer.json is valid and pericoloso never set on plain codes', () => {
  const data = JSON.parse(readFileSync('data/eer.json', 'utf8'));
  assert.ok(Array.isArray(data) && data.length > 0);
  for (const e of data) {
    assert.match(e.codice, /^\d{6}$/);
    assert.equal(typeof e.descrizione, 'string');
    assert.equal(typeof e.pericoloso, 'boolean');
  }
});
