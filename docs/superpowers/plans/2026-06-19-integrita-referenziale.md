# Integrità Referenziale (I) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Warn (with a count) before deleting an anagrafica record referenced by orders or user accounts, instead of silently orphaning references.

**Architecture:** A pure `contaRiferimenti` (in a new `riferimenti.js`, unit-tested) counts how many orders/accounts reference a record. `app.js` uses it in the anagrafiche delete actions (`renderList` and `renderTipologie`) to show a count-aware confirm.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- `contaRiferimenti(entity, id, ordini, utenti = []) → number` is pure (no DOM/storage); handles both tappe-form and legacy orders; returns 0 for entities without references.
- Behavior is warn+confirm only (no hard block). Confirming deletes; orphan refs remain (shown as "—").
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/riferimenti.js  # NEW — contaRiferimenti(entity, id, ordini, utenti?)
js/app.js          # MODIFY — count-aware confirm in renderList + renderTipologie delete
test/riferimenti.test.js # NEW
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: riferimenti.js (pure)

**Files:**
- Create: `js/riferimenti.js`
- Test: `test/riferimenti.test.js`

**Interfaces:**
- Produces: `contaRiferimenti(entity, id, ordini, utenti = []) → number`.

- [ ] **Step 1: Write the failing tests**

```js
// test/riferimenti.test.js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/riferimenti.test.js`
Expected: FAIL — `Cannot find module '../js/riferimenti.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/riferimenti.js
function tappeOf(o) {
  if (o.tappe) return o.tappe;
  if (o.cliente || o.righe) return [{ cliente: o.cliente, righe: o.righe }];
  return [];
}

export function contaRiferimenti(entity, id, ordini, utenti = []) {
  const ords = ordini || [];
  const us = utenti || [];
  switch (entity) {
    case 'trattori': return ords.filter((o) => (o.trattoreId || o.veicoloId) === id).length;
    case 'rimorchi': return ords.filter((o) => o.rimorchioId === id).length;
    case 'personale': return ords.filter((o) => o.autistaId === id).length + us.filter((u) => u.autistaId === id).length;
    case 'destinatari': return ords.filter((o) => o.destinatario && o.destinatario.rifId === id).length;
    case 'clienti': return ords.filter((o) => tappeOf(o).some((t) => t && t.cliente && t.cliente.rifId === id)).length;
    case 'rifiuti': return ords.filter((o) => tappeOf(o).some((t) => ((t && t.righe) || []).some((r) => r.rifiutoId === id))).length;
    case 'tipologie': return ords.filter((o) => o.tipologiaId === id).length;
    default: return 0;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/riferimenti.test.js`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add js/riferimenti.js test/riferimenti.test.js
git commit -m "feat: contaRiferimenti counts references to an anagrafica record

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Count-aware delete confirm in app.js

**Files:**
- Modify: `js/app.js`

**Interfaces:**
- Consumes: `contaRiferimenti` (riferimenti.js), `list`, `remove`.
- Produces: `confermaElimina(entity, id) → boolean`; used by `renderList` and `renderTipologie` Elimina actions.

- [ ] **Step 1: Import contaRiferimenti + add confermaElimina helper**

In `js/app.js`, add the import:

```js
import { contaRiferimenti } from './riferimenti.js';
```

Add a helper near `renderList`:

```js
function confermaElimina(entity, id) {
  const n = contaRiferimenti(entity, id, list('ordini'), list('utenti'));
  return confirm(n > 0 ? `Usato in ${n} elementi (ordini/account). Eliminare comunque?` : 'Eliminare?');
}
```

- [ ] **Step 2: Use it in renderList delete**

In `renderList`, the Elimina button is:

```js
btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, r.id); selectEntity(entity); } })
```

Replace the `confirm('Eliminare?')` call with `confermaElimina(entity, r.id)`:

```js
btn('Elimina', () => { if (confermaElimina(entity, r.id)) { remove(entity, r.id); selectEntity(entity); } })
```

- [ ] **Step 3: Use it in renderTipologie delete**

In `renderTipologie`, the Elimina button is:

```js
btn('Elimina', () => { if (confirm('Eliminare?')) { remove('tipologie', r.id); renderTipologie(categoria); } })
```

Replace with:

```js
btn('Elimina', () => { if (confermaElimina('tipologie', r.id)) { remove('tipologie', r.id); renderTipologie(categoria); } })
```

- [ ] **Step 4: Verify in browser**

Run server, reload, login admin. Veicoli → Trattori: try deleting `AB123CD` (used by demo orders) → confirm reads "Usato in N elementi (ordini/account). Eliminare comunque?". Delete an unused record → standard "Eliminare?". Confirm `node --test` green, `node --check js/app.js` clean.

- [ ] **Step 5: Commit**

```bash
git add js/app.js
git commit -m "feat: count-aware delete confirm for referenced anagrafiche

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 contaRiferimenti table (all entities, tappe + legacy) → Task 1.
- §3 UI confirm in renderList + renderTipologie → Task 2.
- §4 architecture → Tasks 1, 2.

**Placeholder scan:** No TBD/TODO. Both tasks show full code; Task 2 quotes the exact current Elimina lines to replace.

**Type consistency:** `contaRiferimenti(entity, id, ordini, utenti=?)` consistent (Task 1 def, Task 2 caller via `confermaElimina`). Entity keys (`trattori, rimorchi, personale, clienti, destinatari, rifiuti, tipologie`) match the schema/store keys used elsewhere. `confermaElimina(entity, id)` used by both renderList and renderTipologie.
