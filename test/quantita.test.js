import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITA, creaQta, leggiQta, formattaQta } from '../js/quantita.js';

test('UNITA elenca le unità ammesse', () => {
  assert.deepEqual(UNITA, ['kg', 't', 'l', 'mc']);
});

test('creaQta converte numeri e stringhe', () => {
  assert.deepEqual(creaQta('200', 'kg'), { valore: 200, unita: 'kg' });
  assert.deepEqual(creaQta(200, 'kg'), { valore: 200, unita: 'kg' });
  assert.deepEqual(creaQta('1,5', 't'), { valore: 1.5, unita: 't' });
  assert.deepEqual(creaQta('1.5', 't'), { valore: 1.5, unita: 't' });
});

test('creaQta azzera i valori non numerici o vuoti', () => {
  assert.deepEqual(creaQta('', 'kg'), { valore: null, unita: 'kg' });
  assert.deepEqual(creaQta('abc', 'kg'), { valore: null, unita: 'kg' });
  assert.deepEqual(creaQta(null, 'kg'), { valore: null, unita: 'kg' });
});

test('creaQta scarta le unità non ammesse', () => {
  assert.deepEqual(creaQta('10', 'quintali'), { valore: 10, unita: '' });
  assert.deepEqual(creaQta('10', ''), { valore: 10, unita: '' });
});

test('creaQta rifiuta i valori negativi', () => {
  assert.deepEqual(creaQta('-5', 'kg'), { valore: null, unita: 'kg' });
});

test('leggiQta normalizza qualunque input senza lanciare', () => {
  assert.deepEqual(leggiQta({ valore: 200, unita: 'kg' }), { valore: 200, unita: 'kg' });
  assert.deepEqual(leggiQta('200 kg'), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(undefined), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(null), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(200), { valore: null, unita: '' });
  assert.deepEqual(leggiQta({}), { valore: null, unita: '' });
});

test('formattaQta compone valore e unità', () => {
  assert.equal(formattaQta({ valore: 200, unita: 'kg' }), '200 kg');
  assert.equal(formattaQta({ valore: 1.5, unita: 't' }), '1,5 t');
  assert.equal(formattaQta({ valore: 200, unita: '' }), '200');
});

test('formattaQta usa il segnaposto quando manca il valore', () => {
  assert.equal(formattaQta({ valore: null, unita: 'kg' }), '—');
  assert.equal(formattaQta(undefined), '—');
  assert.equal(formattaQta('200 kg'), '—');
});
