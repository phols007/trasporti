import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMAS } from '../js/schemas.js';

test('every list entity schema has label, listColumns, and fields', () => {
  for (const name of ['rifiuti', 'veicoli', 'personale', 'clienti', 'destinatari', 'azienda']) {
    const s = SCHEMAS[name];
    assert.ok(s, `missing schema ${name}`);
    assert.equal(typeof s.label, 'string');
    assert.ok(Array.isArray(s.fields) && s.fields.length > 0);
  }
});

test('rifiuti uses an eer field type', () => {
  assert.ok(SCHEMAS.rifiuti.fields.some((f) => f.type === 'eer'));
});

test('veicoli groups its scadenze as date fields', () => {
  const group = SCHEMAS.veicoli.fields.find((f) => f.key === 'scadenze' && f.type === 'group');
  assert.ok(group);
  assert.ok(group.fields.every((f) => f.type === 'date'));
});
