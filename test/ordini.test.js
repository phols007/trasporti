import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATI, nextNumero, nextStato, prevStato, isADR, summary } from '../js/ordini.js';

test('nextNumero starts at OL-0001 and increments from max', () => {
  assert.equal(nextNumero([]), 'OL-0001');
  assert.equal(nextNumero([{ numero: 'OL-0003' }, { numero: 'OL-0001' }]), 'OL-0004');
});

test('nextStato / prevStato walk the linear states', () => {
  assert.equal(nextStato('Bozza'), 'Confermato');
  assert.equal(nextStato('Concluso'), null);
  assert.equal(prevStato('Confermato'), 'Bozza');
  assert.equal(prevStato('Bozza'), null);
});

test('isADR true when a line is pericoloso or has ADR data', () => {
  assert.equal(isADR({ righe: [{ pericoloso: false }] }), false);
  assert.equal(isADR({ righe: [{ pericoloso: true }] }), true);
  assert.equal(isADR({ righe: [{ pericoloso: false, adr: { un: '1203' } }] }), true);
});

test('summary counts lines and sums colli', () => {
  assert.deepEqual(summary({ righe: [{ colli: '4' }, { colli: 2 }] }), { tipologie: 2, colli: 6 });
  assert.deepEqual(summary({}), { tipologie: 0, colli: 0 });
});
