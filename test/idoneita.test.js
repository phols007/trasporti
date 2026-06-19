import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWarnings } from '../js/idoneita.js';

const today = new Date('2026-06-17T12:00:00');

function codes(w) { return w.map((x) => x.code); }

test('no warnings for a clean non-hazardous order', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301', pericoloso: false }],
    trattoreId: 't1', autistaId: 'p1', destinatario: { rifId: 'd1' },
  };
  const anagrafiche = {
    azienda: { albo: { scadenza: '2027-01-01' }, rentri: { stato: 'attivo' }, consulenteADR: { nominativo: 'X' } },
    trattori: [{ id: 't1', categoriaAlbo: '4', geoloc: false, scadenze: { revisione: '2027-01-01' } }],
    personale: [{ id: 'p1', nominativo: 'A' }],
    destinatari: [{ id: 'd1', autorizzazioni: '200301 R13' }],
  };
  assert.deepEqual(getWarnings(ordine, anagrafiche, today), []);
});

test('hazardous order surfaces consulente, veicolo categoria, autista ADR', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '150110', pericoloso: true }],
    trattoreId: 't1', autistaId: 'p1', destinatario: { rifId: 'd1' },
  };
  const anagrafiche = {
    azienda: { albo: { scadenza: '2027-01-01' }, rentri: { stato: 'attivo' } }, // no consulenteADR
    trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: {} }],                   // not cat 5
    personale: [{ id: 'p1', patentinoADR: { presente: false } }],               // no ADR licence
    destinatari: [{ id: 'd1', autorizzazioni: '150110' }],
  };
  const c = codes(getWarnings(ordine, anagrafiche, today));
  assert.ok(c.includes('consulente_adr'));
  assert.ok(c.includes('veicolo_categoria'));
  assert.ok(c.includes('autista_adr'));
});

test('expired albo is critico, soon-expiring is attenzione', () => {
  const base = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const expired = getWarnings(base, { azienda: { albo: { scadenza: '2026-05-01' } } }, today);
  assert.equal(expired.find((w) => w.code === 'albo_scaduto').level, 'critico');
  const soon = getWarnings(base, { azienda: { albo: { scadenza: '2026-07-01' } } }, today);
  assert.equal(soon.find((w) => w.code === 'albo_in_scadenza').level, 'attenzione');
});

test('expired vehicle revisione at transport date is critico', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }], trattoreId: 't1' };
  const anagrafiche = { azienda: {}, trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: { revisione: '2026-06-10' } }] };
  assert.ok(codes(getWarnings(ordine, anagrafiche, today)).includes('veicolo_scadenza'));
});

test('legacy ordine.veicoloId still resolves the trattore', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '150110', pericoloso: true }], veicoloId: 't1' };
  const anagrafiche = { azienda: {}, trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: {} }] };
  assert.ok(getWarnings(ordine, anagrafiche, today).some((w) => w.code === 'veicolo_categoria'));
});

test('destinatario without the EER in its authorizations is attenzione', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '150110', pericoloso: false }], destinatario: { rifId: 'd1' } };
  const anagrafiche = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '200301 R13' }] };
  assert.ok(codes(getWarnings(ordine, anagrafiche, today)).includes('destinatario_eer'));
});

test('getWarnings aggregates lines across tappe', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    tappe: [
      { righe: [{ codiceEER: '200301', pericoloso: false }] },
      { righe: [{ codiceEER: '150110', pericoloso: true }] },
    ],
    destinatario: { rifId: 'd1' },
  };
  const anagrafiche = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '200301' }] };
  const c = codes(getWarnings(ordine, anagrafiche, today));
  assert.ok(c.includes('consulente_adr'));      // hazardous line in tappa 2
  assert.ok(c.includes('destinatario_eer'));    // 150110 not authorized
});
