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

const schemaConGruppo = {
  fields: [
    { key: 'denominazione', label: 'Denominazione', type: 'text' },
    { key: 'albo', label: 'Albo Gestori', type: 'group', fields: [
      { key: 'numero', label: 'Numero', type: 'text', required: true },
      { key: 'scadenza', label: 'Scadenza', type: 'date' },
    ] },
    { key: 'rifiuto', label: 'Rifiuto', type: 'group', fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer' },
    ] },
  ],
};

test('required dentro un gruppo viene validato', () => {
  const errs = validate(schemaConGruppo, { denominazione: 'X', albo: { numero: '' } });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'albo.numero');
  assert.equal(errs[0].msg, 'Albo Gestori → Numero obbligatorio');
});

test('gruppo assente conta come campo vuoto', () => {
  const errs = validate(schemaConGruppo, { denominazione: 'X' });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'albo.numero');
});

test('formato EER validato anche dentro un gruppo', () => {
  const errs = validate(schemaConGruppo, { albo: { numero: 'CA 001' }, rifiuto: { codiceEER: '12' } });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'rifiuto.codiceEER');
  assert.equal(errs[0].msg, 'Rifiuto → Codice EER deve essere di 6 cifre');
});

test('gruppo valido non produce errori', () => {
  const errs = validate(schemaConGruppo, { albo: { numero: 'CA 00181' }, rifiuto: { codiceEER: '150110' } });
  assert.deepEqual(errs, []);
});
