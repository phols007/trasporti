import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATI, nextNumero, nextStato, prevStato, isADR, summary, applicaPresaInCarico } from '../js/ordini.js';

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

const now = new Date('2026-06-20T08:00:00.000Z');

test('bozza presa does not change state', () => {
  const o = { stato: 'Confermato', timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: false, compilataDa: 'Mario' }, now);
  assert.equal(o.stato, 'Confermato');
  assert.equal(o.timeline.length, 1);
  assert.equal(o.presaInCarico.confermata, false);
});

test('confirmed presa advances to In trasporto with a timeline event', () => {
  const o = { stato: 'Confermato', timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Ufficio', firmaAutista: 'Mario Rossi' }, now);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 2);
  assert.equal(o.timeline[1].stato, 'In trasporto');
  assert.equal(o.timeline[1].operatore, 'Mario Rossi');
  assert.equal(o.timeline[1].ts, '2026-06-20T08:00:00.000Z');
});

test('confirming when already In trasporto is idempotent', () => {
  const o = { stato: 'In trasporto', timeline: [{ stato: 'In trasporto', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Mario' }, now);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 1);
});

test('operatore falls back to compilataDa when no firma', () => {
  const o = { stato: 'Bozza', timeline: [] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Ufficio Operativo' }, now);
  assert.equal(o.timeline[0].operatore, 'Ufficio Operativo');
});

test('unknown stato is left unchanged on confirm', () => {
  const o = { stato: 'Sconosciuto', timeline: [] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'X' }, new Date('2026-06-20T08:00:00'));
  assert.equal(o.stato, 'Sconosciuto');
  assert.equal(o.timeline.length, 0);
});
