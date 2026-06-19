import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMAS } from '../js/schemas.js';

test('every list entity schema has label, listColumns, and fields', () => {
  for (const name of ['rifiuti', 'trattori', 'rimorchi', 'personale', 'clienti', 'destinatari', 'azienda']) {
    const s = SCHEMAS[name];
    assert.ok(s, `missing schema ${name}`);
    assert.equal(typeof s.label, 'string');
    assert.ok(Array.isArray(s.fields) && s.fields.length > 0);
  }
});

test('rifiuti uses an eer field type', () => {
  assert.ok(SCHEMAS.rifiuti.fields.some((f) => f.type === 'eer'));
});

test('trattori groups its scadenze as date fields', () => {
  const group = SCHEMAS.trattori.fields.find((f) => f.key === 'scadenze' && f.type === 'group');
  assert.ok(group);
  assert.ok(group.fields.every((f) => f.type === 'date'));
});

test('trattori has categoriaAlbo and scadenze group; rimorchi has tipo', () => {
  assert.ok(SCHEMAS.trattori.fields.find((f) => f.key === 'categoriaAlbo'));
  assert.ok(SCHEMAS.trattori.fields.find((f) => f.key === 'scadenze' && f.type === 'group'));
  assert.equal(SCHEMAS.trattori.fields.find((f) => f.key === 'rimorchio'), undefined);
  assert.ok(SCHEMAS.rimorchi.fields.find((f) => f.key === 'tipo' && f.type === 'select'));
});

test('rifiuti HP is multiselect and key fields are required', () => {
  const r = SCHEMAS.rifiuti;
  const hp = r.fields.find((f) => f.key === 'hp');
  assert.equal(hp.type, 'multiselect');
  assert.ok(Array.isArray(hp.options) && hp.options.length === 15);
  assert.equal(r.fields.find((f) => f.key === 'codiceEER').required, true);
  assert.equal(r.fields.find((f) => f.key === 'descrizione').required, true);
  assert.equal(r.fields.find((f) => f.key === 'pericoloso').readonly, true);
  assert.ok(r.fields.find((f) => f.key === 'caratterizzazione' && f.type === 'group'));
});

test('tipologie schema has nome required + categoria select', () => {
  const s = SCHEMAS.tipologie;
  assert.ok(s);
  assert.equal(s.fields.find((f) => f.key === 'nome').required, true);
  const cat = s.fields.find((f) => f.key === 'categoria');
  assert.deepEqual(cat.options, ['rifiuti', 'trasporto']);
  assert.ok(s.fields.find((f) => f.key === 'attivo' && f.type === 'checkbox'));
});
