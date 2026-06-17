import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../js/validate.js';

const schema = {
  fields: [
    { key: 'codiceEER', label: 'Codice EER', type: 'eer', required: true },
    { key: 'descrizione', label: 'Descrizione', type: 'text', required: true },
    { key: 'hp', label: 'HP', type: 'multiselect' },
  ],
};

test('required empty fields are reported', () => {
  const errs = validate(schema, { codiceEER: '', descrizione: '' });
  assert.equal(errs.length, 2);
  assert.ok(errs.some((e) => e.key === 'codiceEER'));
  assert.ok(errs.some((e) => e.key === 'descrizione'));
});

test('eer must be exactly 6 digits', () => {
  const errs = validate(schema, { codiceEER: '1501', descrizione: 'x' });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'codiceEER');
});

test('valid record yields no errors', () => {
  assert.deepEqual(validate(schema, { codiceEER: '150110', descrizione: 'x', hp: [] }), []);
});

test('empty array counts as empty for required', () => {
  const s = { fields: [{ key: 'hp', label: 'HP', type: 'multiselect', required: true }] };
  assert.equal(validate(s, { hp: [] }).length, 1);
});
