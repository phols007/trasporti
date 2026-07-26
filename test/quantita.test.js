import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITA, creaQta, leggiQta, formattaQta, scartoQta, formattaScarto } from '../js/quantita.js';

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

test('scartoQta calcola differenza e percentuale', () => {
  assert.deepEqual(
    scartoQta({ valore: 200, unita: 'kg' }, { valore: 205, unita: 'kg' }),
    { differenza: 5, percentuale: 2.5, unita: 'kg' },
  );
  assert.deepEqual(
    scartoQta({ valore: 205, unita: 'kg' }, { valore: 195, unita: 'kg' }),
    { differenza: -10, percentuale: -4.9, unita: 'kg' },
  );
});

test('scartoQta segnala le unità incompatibili', () => {
  assert.deepEqual(scartoQta({ valore: 200, unita: 'kg' }, { valore: 5, unita: 'l' }), { incompatibile: true });
  assert.deepEqual(scartoQta({ valore: 1, unita: 't' }, { valore: 1000, unita: 'kg' }), { incompatibile: true });
});

test('scartoQta ritorna null quando manca un valore', () => {
  assert.equal(scartoQta({ valore: null, unita: 'kg' }, { valore: 5, unita: 'kg' }), null);
  assert.equal(scartoQta({ valore: 5, unita: 'kg' }, { valore: null, unita: 'kg' }), null);
  assert.equal(scartoQta(undefined, { valore: 5, unita: 'kg' }), null);
  assert.equal(scartoQta({ valore: 5, unita: 'kg' }, '5 kg'), null);
});

test('scartoQta non divide per zero', () => {
  assert.deepEqual(
    scartoQta({ valore: 0, unita: 'kg' }, { valore: 5, unita: 'kg' }),
    { differenza: 5, percentuale: null, unita: 'kg' },
  );
});

test('scartoQta evita gli artefatti in virgola mobile', () => {
  assert.equal(scartoQta({ valore: 0.3, unita: 'kg' }, { valore: 0.1, unita: 'kg' }).differenza, -0.2);
});

test('formattaScarto compone il testo', () => {
  assert.equal(formattaScarto({ differenza: 5, percentuale: 2.5, unita: 'kg' }), '+5 kg (+2,5%)');
  assert.equal(formattaScarto({ differenza: -10, percentuale: -4.9, unita: 'kg' }), '-10 kg (-4,9%)');
  assert.equal(formattaScarto({ differenza: 5, percentuale: null, unita: 'kg' }), '+5 kg');
  assert.equal(formattaScarto({ differenza: 0, percentuale: 0, unita: 'kg' }), 'nessuno scarto');
  assert.equal(formattaScarto({ incompatibile: true }), 'unità non confrontabili');
  assert.equal(formattaScarto(null), '');
  assert.equal(formattaScarto(undefined), '');
});
