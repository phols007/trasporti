// test/icons.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICONS, svg } from '../js/icons.js';

test('ICONS has every nav name', () => {
  for (const n of ['rifiuti','veicoli','personale','clienti','destinatari','azienda','scadenzario','ordini','nuovo']) {
    assert.equal(typeof ICONS[n], 'string', `missing icon ${n}`);
  }
});

test('svg returns an inline svg using currentColor', () => {
  const out = svg('ordini');
  assert.match(out, /^<svg /);
  assert.match(out, /stroke="currentColor"/);
  assert.match(out, /width="18"/);
  assert.ok(out.includes(ICONS.ordini));
});

test('svg honors a custom size', () => {
  assert.match(svg('nuovo', 24), /width="24"/);
});
