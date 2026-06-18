import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, SEZIONI_RUOLO, puoVedere, authenticate, seedAdminIfEmpty } from '../js/auth.js';

const utenti = [
  { id: 'u1', username: 'admin', password: 'admin', ruolo: 'admin', nome: 'Amm' },
  { id: 'u2', username: 'mario', password: 'pw', ruolo: 'autista', nome: 'Mario', autistaId: 'p1' },
];

test('authenticate matches username (trimmed) + password', () => {
  assert.equal(authenticate(utenti, ' mario ', 'pw').id, 'u2');
  assert.equal(authenticate(utenti, 'mario', 'wrong'), null);
  assert.equal(authenticate(utenti, 'nobody', 'x'), null);
});

test('seedAdminIfEmpty creates default admin only when empty', () => {
  const seeded = seedAdminIfEmpty([]);
  assert.equal(seeded.length, 1);
  assert.equal(seeded[0].username, 'admin');
  assert.equal(seeded[0].ruolo, 'admin');
  assert.deepEqual(seedAdminIfEmpty(utenti), utenti);
});

test('puoVedere reflects role sections', () => {
  assert.equal(puoVedere('admin', 'utenti'), true);
  assert.equal(puoVedere('ufficio', 'utenti'), false);
  assert.equal(puoVedere('autista', 'anagrafiche'), false);
  assert.equal(puoVedere('autista', 'mieiordini'), true);
});

test('ROLES has the three roles', () => {
  assert.deepEqual(ROLES, ['admin', 'ufficio', 'autista']);
});
