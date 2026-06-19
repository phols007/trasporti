import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATI, nextNumero, nextStato, prevStato, normalizzaOrdine, isADR, summary, applicaPresaInCarico } from '../js/ordini.js';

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

test('normalizzaOrdine lifts legacy fields into one tappa', () => {
  const o = { cliente: { denominazione: 'A' }, puntoRitiro: 'Via 1', righe: [{ colli: '2' }], presaInCarico: { confermata: true } };
  normalizzaOrdine(o);
  assert.equal(o.tappe.length, 1);
  assert.equal(o.tappe[0].cliente.denominazione, 'A');
  assert.equal(o.tappe[0].punto, 'Via 1');
  assert.equal(o.tappe[0].righe.length, 1);
  assert.equal(o.tappe[0].presaInCarico.confermata, true);
});

test('normalizzaOrdine is idempotent when tappe present', () => {
  const o = { tappe: [{ righe: [{ colli: '1' }] }] };
  normalizzaOrdine(o);
  assert.equal(o.tappe.length, 1);
});

test('summary aggregates across tappe', () => {
  const o = { tappe: [{ righe: [{ colli: '2' }, { colli: '1' }] }, { righe: [{ colli: '3' }] }] };
  assert.deepEqual(summary(o), { tappe: 2, tipologie: 3, colli: 6 });
});

test('isADR true when any tappa has a hazardous line', () => {
  assert.equal(isADR({ tappe: [{ righe: [{ pericoloso: false }] }, { righe: [{ pericoloso: true }] }] }), true);
  assert.equal(isADR({ tappe: [{ righe: [{ pericoloso: false }] }] }), false);
});

const now2 = new Date('2026-06-20T08:00:00');

test('applicaPresaInCarico per tappa advances on first confirmation', () => {
  const o = { stato: 'Confermato', tappe: [{ righe: [] }, { righe: [] }], timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.tappe[0].presaInCarico.confermata, true);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 2);
  // confirming a second tappa does not re-advance
  applicaPresaInCarico(o, 1, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.timeline.length, 2);
});

test('applicaPresaInCarico bozza does not advance', () => {
  const o = { stato: 'Confermato', tappe: [{ righe: [] }], timeline: [] };
  applicaPresaInCarico(o, 0, { confermata: false }, now2);
  assert.equal(o.stato, 'Confermato');
});

test('normalizzaOrdine defaults categoria to rifiuti', () => {
  const o = { tappe: [] };
  normalizzaOrdine(o);
  assert.equal(o.categoria, 'rifiuti');
  const t = { categoria: 'trasporto', tappe: [] };
  normalizzaOrdine(t);
  assert.equal(t.categoria, 'trasporto');
});
