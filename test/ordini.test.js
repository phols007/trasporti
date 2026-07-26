import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATI, nextNumero, nextStato, prevStato, normalizzaOrdine, isADR, summary, applicaPresaInCarico, applicaConsegna, puoPrendereInCarico, puoConsegnare, qtaRitirateFlat } from '../js/ordini.js';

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

const nowC = new Date('2026-07-02T16:00:00');

test('confirmed consegna advances to Concluso with a timeline event', () => {
  const o = {
    stato: 'In trasporto',
    tappe: [{ righe: [], presaInCarico: { confermata: true } }],
    timeline: [{ stato: 'In trasporto', ts: 'x', operatore: 'A' }],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio', firmaDestinatario: 'Bianchi' }, nowC);
  assert.equal(o.consegna.confermata, true);
  assert.equal(o.stato, 'Concluso');
  assert.equal(o.timeline.length, 2);
  assert.equal(o.timeline[1].stato, 'Concluso');
  assert.equal(o.timeline[1].operatore, 'Bianchi');
});

test('bozza consegna does not change state', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [], presaInCarico: { confermata: true } }], timeline: [] };
  applicaConsegna(o, { confermata: false, compilataDa: 'X' }, nowC);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.consegna.confermata, false);
});

test('consegna is idempotent once Concluso', () => {
  const o = {
    stato: 'Concluso',
    tappe: [{ righe: [], presaInCarico: { confermata: true } }],
    timeline: [{ stato: 'Concluso', ts: 'x', operatore: 'A' }],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'X' }, nowC);
  assert.equal(o.timeline.length, 1);
});

test('consegna operatore falls back to compilataDa', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [], presaInCarico: { confermata: true } }], timeline: [] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio' }, nowC);
  assert.equal(o.timeline[0].operatore, 'Ufficio');
});

test('puoPrendereInCarico blocca gli ordini non ancora confermati', () => {
  const bozza = puoPrendereInCarico({ stato: 'Bozza', tappe: [] });
  assert.equal(bozza.ok, false);
  assert.match(bozza.motivo, /confermato/i);
  assert.equal(puoPrendereInCarico({ stato: 'Confermato', tappe: [] }).ok, true);
  assert.equal(puoPrendereInCarico({ stato: 'In trasporto', tappe: [] }).ok, true);
});

test('applicaPresaInCarico non scrive nulla su un ordine in Bozza', () => {
  const o = { stato: 'Bozza', tappe: [{ righe: [] }], timeline: [] };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.stato, 'Bozza');
  assert.equal(o.tappe[0].presaInCarico, undefined);
  assert.equal(o.timeline.length, 0);
});

test('applicaPresaInCarico da Confermato avanza senza saltare stati', () => {
  const o = {
    stato: 'Confermato',
    tappe: [{ righe: [] }],
    timeline: [{ stato: 'Bozza', ts: 'x', operatore: 'A' }, { stato: 'Confermato', ts: 'y', operatore: 'A' }],
  };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.stato, 'In trasporto');
  assert.deepEqual(o.timeline.map((t) => t.stato), ['Bozza', 'Confermato', 'In trasporto']);
});

test('puoConsegnare richiede il trasporto iniziato e almeno un ritiro', () => {
  const nonPartito = puoConsegnare({ stato: 'Confermato', tappe: [{ presaInCarico: { confermata: true } }] });
  assert.equal(nonPartito.ok, false);
  assert.match(nonPartito.motivo, /non ancora iniziato/i);

  const senzaRitiri = puoConsegnare({ stato: 'In trasporto', tappe: [{ righe: [] }, { righe: [] }] });
  assert.equal(senzaRitiri.ok, false);
  assert.match(senzaRitiri.motivo, /Nessuna merce ritirata/i);

  const bozzaDiPresa = puoConsegnare({ stato: 'In trasporto', tappe: [{ presaInCarico: { confermata: false } }] });
  assert.equal(bozzaDiPresa.ok, false);
});

test('puoConsegnare ammette la consegna parziale', () => {
  const parziale = {
    stato: 'In trasporto',
    tappe: [{ presaInCarico: { confermata: true } }, { righe: [] }],
  };
  assert.equal(puoConsegnare(parziale).ok, true);
});

test('applicaConsegna non conclude un ordine senza ritiri', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [] }], timeline: [] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Mario' }, nowC);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.consegna, undefined);
  assert.equal(o.timeline.length, 0);
});

test('qtaRitirateFlat allinea le quantità ritirate alle righe piatte', () => {
  const o = {
    tappe: [
      {
        righe: [{ codiceEER: '150110' }, { codiceEER: '200301' }],
        presaInCarico: { confermata: true, righe: [{ qta: { valore: 205, unita: 'kg' } }, { qta: { valore: 50, unita: 'kg' } }] },
      },
      { righe: [{ codiceEER: '170405' }] },
    ],
  };
  assert.deepEqual(qtaRitirateFlat(o), [
    { valore: 205, unita: 'kg' },
    { valore: 50, unita: 'kg' },
    null,
  ]);
});

test('qtaRitirateFlat da null quando la presa non ha la riga', () => {
  const o = { tappe: [{ righe: [{ codiceEER: '150110' }, { codiceEER: '200301' }], presaInCarico: { righe: [{ qta: { valore: 205, unita: 'kg' } }] } }] };
  assert.deepEqual(qtaRitirateFlat(o), [{ valore: 205, unita: 'kg' }, null]);
});

test('qtaRitirateFlat normalizza gli ordini legacy', () => {
  const o = { righe: [{ codiceEER: '150110' }], presaInCarico: { righe: [{ qta: { valore: 99, unita: 'kg' } }] } };
  assert.deepEqual(qtaRitirateFlat(o), [{ valore: 99, unita: 'kg' }]);
});

test('applicaConsegna normalizza un ordine in forma legacy', () => {
  const o = {
    stato: 'In trasporto',
    righe: [{ codiceEER: '200301' }],
    presaInCarico: { confermata: true },
    timeline: [],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio' }, nowC);
  assert.equal(o.tappe.length, 1);
  assert.equal(o.stato, 'Concluso');
});
