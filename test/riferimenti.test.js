import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contaRiferimenti } from '../js/riferimenti.js';

const ordini = [
  { trattoreId: 't1', rimorchioId: 'rm1', autistaId: 'p1', destinatario: { rifId: 'd1' }, tipologiaId: 'tp1',
    tappe: [{ cliente: { rifId: 'c1' }, righe: [{ rifiutoId: 'r1' }] }] },
  { veicoloId: 't1', autistaId: 'p2', tappe: [{ cliente: { rifId: 'c2' }, righe: [{ rifiutoId: 'r2' }] }] },
  // legacy order (no tappe)
  { cliente: { rifId: 'c1' }, righe: [{ rifiutoId: 'r1' }] },
];
const utenti = [{ autistaId: 'p1' }, { autistaId: 'p1' }];

test('trattori counts trattoreId and legacy veicoloId', () => {
  assert.equal(contaRiferimenti('trattori', 't1', ordini), 2);
});

test('rimorchi', () => {
  assert.equal(contaRiferimenti('rimorchi', 'rm1', ordini), 1);
});

test('personale counts orders + accounts', () => {
  assert.equal(contaRiferimenti('personale', 'p1', ordini, utenti), 1 + 2);
});

test('clienti counts via tappe and legacy', () => {
  assert.equal(contaRiferimenti('clienti', 'c1', ordini), 2); // order 1 + legacy order
});

test('rifiuti counts via tappe rows and legacy', () => {
  assert.equal(contaRiferimenti('rifiuti', 'r1', ordini), 2);
});

test('destinatari and tipologie', () => {
  assert.equal(contaRiferimenti('destinatari', 'd1', ordini), 1);
  assert.equal(contaRiferimenti('tipologie', 'tp1', ordini), 1);
});

test('unknown entity or unused id is 0', () => {
  assert.equal(contaRiferimenti('azienda', 'x', ordini), 0);
  assert.equal(contaRiferimenti('trattori', 'zzz', ordini), 0);
});
