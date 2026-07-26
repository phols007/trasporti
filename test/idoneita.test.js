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
    personale: [
      { id: 'p1', nominativo: 'A' },
      { id: 'p9', nominativo: 'RT', ruolo: 'responsabile tecnico', abilitazioneRT: { categorie: '4, 5', validita: '2028-01-01' } },
    ],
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

test('rimorchio con revisione scaduta è critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1', rimorchioId: 'rim1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { revisione: '2027-01-01' } }],
    rimorchi: [{ id: 'rim1', targa: 'RM012AB', scadenze: { revisione: '2026-06-10' } }],
  };
  const w = getWarnings(ordine, anagrafiche, today);
  const r = w.find((x) => x.code === 'rimorchio_scadenza');
  assert.ok(r, 'atteso un avviso rimorchio_scadenza');
  assert.equal(r.level, 'critico');
  assert.match(r.msg, /RM012AB/);
});

test('scadenza mezzo entro 30 giorni è attenzione, non critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { revisione: '2026-06-25' } }],
  };
  const w = getWarnings(ordine, anagrafiche, today);
  const r = w.find((x) => x.code === 'veicolo_scadenza_vicina');
  assert.ok(r, 'atteso un avviso veicolo_scadenza_vicina');
  assert.equal(r.level, 'attenzione');
  assert.equal(w.some((x) => x.code === 'veicolo_scadenza'), false);
});

test('bollo scaduto è attenzione, non critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { bollo: '2026-05-01' } }],
  };
  const r = getWarnings(ordine, anagrafiche, today).find((x) => x.code === 'veicolo_bollo');
  assert.ok(r, 'atteso un avviso veicolo_bollo');
  assert.equal(r.level, 'attenzione');
});

test('ordine senza rimorchio non produce avvisi sul rimorchio', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: { revisione: '2027-01-01' } }],
    rimorchi: [{ id: 'rim1', targa: 'RM012AB', scadenze: { revisione: '2020-01-01' } }],
  };
  const c = codes(getWarnings(ordine, anagrafiche, today));
  assert.equal(c.some((x) => x.startsWith('rimorchio')), false);
});

test('nessun responsabile tecnico abilitato è attenzione', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const senzaRT = { azienda: {}, personale: [{ id: 'p1', nominativo: 'A', ruolo: 'autista' }] };
  const r = getWarnings(ordine, senzaRT, today).find((x) => x.code === 'rt_mancante');
  assert.ok(r, 'atteso un avviso rt_mancante');
  assert.equal(r.level, 'attenzione');
});

test('responsabile tecnico con abilitazione scaduta non conta', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const scaduta = {
    azienda: {},
    personale: [{ id: 'p9', ruolo: 'responsabile tecnico', abilitazioneRT: { validita: '2026-01-01' } }],
  };
  assert.ok(codes(getWarnings(ordine, scaduta, today)).includes('rt_mancante'));
});

test('responsabile tecnico abilitato non produce avvisi', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const valido = {
    azienda: {},
    personale: [{ id: 'p9', ruolo: 'responsabile tecnico', abilitazioneRT: { validita: '2028-01-01' } }],
  };
  assert.equal(codes(getWarnings(ordine, valido, today)).includes('rt_mancante'), false);
});

test('autorizzazioni destinatario confrontate per codice esatto', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '150110' }], destinatario: { rifId: 'd1' },
  };
  // '1501100' contiene '150110' come sottostringa ma è un codice diverso
  const falsoPositivo = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '1501100 R13' }] };
  assert.ok(codes(getWarnings(ordine, falsoPositivo, today)).includes('destinatario_eer'));

  const autorizzato = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '150110 R13, 200301 D15' }] };
  assert.equal(codes(getWarnings(ordine, autorizzato, today)).includes('destinatario_eer'), false);
});
