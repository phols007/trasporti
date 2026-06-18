# Veicoli → Trattori / Rimorchi (E) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the single Veicoli anagrafica into two — Trattori (the powered unit) and Rimorchi — migrate existing data, aggregate both into the Scadenzario, drive idoneità from the trattore, and assign trattore (required) + rimorchio (optional) to an order.

**Architecture:** Extends the existing vanilla-JS / localStorage app. `store.js` gains `trattori`/`rimorchi` keys, a one-time `migraVeicoli()`, and a `getScadenze` that aggregates both. `schemas.js` renames `veicoli`→`trattori` and adds `rimorchi`. `idoneita.js` reads the trattore (via `trattoreId || veicoloId`). `app.js` updates the nav + runs the migration; `ordini-ui.js` swaps the order's vehicle select for trattore + optional rimorchio. Backward compatibility is preserved by reading `o.trattoreId || o.veicoloId` everywhere.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- New storage keys `tr_trattori`, `tr_rimorchi`; `tr_veicoli` kept only for migration reads.
- `migraVeicoli()` is one-time + idempotent: only copies `tr_veicoli`→`tr_trattori` when `trattori` is empty and `veicoli` non-empty, dropping the obsolete `rimorchio` text field.
- Order vehicle ref: `veicoloId` → `trattoreId` (+ optional `rimorchioId`). Read everywhere as `o.trattoreId || o.veicoloId`.
- Idoneità uses the trattore; rimorchio scadenze appear only in the Scadenzario (not in warnings). Warning `code`s are unchanged.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── store.js      # MODIFY — KEYS trattori/rimorchi; migraVeicoli(); getScadenze aggregates both
├── schemas.js    # MODIFY — rename veicoli→trattori (drop rimorchio field); add rimorchi
├── idoneita.js   # MODIFY — anagrafiche.trattori; lookup trattoreId||veicoloId
├── icons.js      # MODIFY — trattori, rimorchi icons
├── app.js        # MODIFY — ENTITIES/ICON_NAME; migraVeicoli at bootstrap; pass trattori (via ordini-ui)
└── ordini-ui.js  # MODIFY — order form trattore+rimorchio selects; detail shows them; getWarnings gets trattori
data/demo.json    # MODIFY — tr_veicoli→tr_trattori, add tr_rimorchi, orders use trattoreId/rimorchioId
test/
├── store.test.js     # MODIFY — getScadenze trattori+rimorchi; migraVeicoli
├── schemas.test.js   # MODIFY — trattori + rimorchi
└── idoneita.test.js  # MODIFY — trattori key + trattoreId
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: store — keys, migration, getScadenze

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Produces: `KEYS.trattori='tr_trattori'`, `KEYS.rimorchi='tr_rimorchi'`; `migraVeicoli()→void` (one-time copy veicoli→trattori, dropping `rimorchio` field); `getScadenze(today?)` now aggregates Trattori (revisione/assicurazione/bollo/adr) + Rimorchi (revisione/assicurazione/bollo) + personale + azienda, with `tipo` 'Trattore'/'Rimorchio'.

- [ ] **Step 1: Update getScadenze + migration tests**

Replace the existing `getScadenze` test block and add migration tests. In `test/store.test.js`, change the existing getScadenze fixtures from `save('veicoli', …)` to `save('trattori', …)` and add a rimorchio + migration test:

```js
// in the existing "getScadenze classifies and sorts expiries" test, change:
//   save('veicoli', { targa: 'AB123CD', scadenze: {...} })
// to:
//   save('trattori', { targa: 'AB123CD', scadenze: {...} })

import { migraVeicoli } from '../js/store.js';

test('getScadenze includes rimorchi (no ADR row)', () => {
  setBackend(memoryBackend());
  save('rimorchi', { targa: 'RM01', scadenze: { revisione: '2026-06-20', bollo: '2026-07-01' } });
  const rows = getScadenze(new Date('2026-06-17'));
  assert.ok(rows.some((r) => r.tipo === 'Rimorchio' && r.documento === 'Revisione'));
  assert.equal(rows.some((r) => r.tipo === 'Rimorchio' && r.documento === 'ADR'), false);
});

test('migraVeicoli copies veicoli to trattori once, dropping rimorchio field', () => {
  setBackend(memoryBackend());
  save('veicoli', { id: 'v1', targa: 'AB123CD', rimorchio: 'OLD', categoriaAlbo: '5', scadenze: {} });
  migraVeicoli();
  const t = list('trattori');
  assert.equal(t.length, 1);
  assert.equal(t[0].targa, 'AB123CD');
  assert.equal('rimorchio' in t[0], false);
  // idempotent: a second run does not duplicate or overwrite
  save('trattori', { targa: 'NEW' });
  migraVeicoli();
  assert.equal(list('trattori').length, 2);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `migraVeicoli is not a function` / rimorchi rows absent.

- [ ] **Step 3: Update getScadenze + add migraVeicoli + keys**

In `js/store.js` add to `KEYS`:

```js
  trattori: 'tr_trattori',
  rimorchi: 'tr_rimorchi',
```

Replace the `for (const v of list('veicoli'))` loop in `getScadenze` with trattori + rimorchi loops:

```js
  for (const t of list('trattori')) {
    const s = t.scadenze || {};
    push('Trattore', t.targa, 'Revisione', s.revisione);
    push('Trattore', t.targa, 'Assicurazione', s.assicurazione);
    push('Trattore', t.targa, 'Bollo', s.bollo);
    push('Trattore', t.targa, 'ADR', s.adr);
  }
  for (const r of list('rimorchi')) {
    const s = r.scadenze || {};
    push('Rimorchio', r.targa, 'Revisione', s.revisione);
    push('Rimorchio', r.targa, 'Assicurazione', s.assicurazione);
    push('Rimorchio', r.targa, 'Bollo', s.bollo);
  }
```

Add `migraVeicoli` (near `getScadenze`):

```js
export function migraVeicoli() {
  if (list('trattori').length === 0) {
    const v = list('veicoli');
    if (v.length) {
      write(KEYS.trattori, v.map(({ rimorchio, ...rest }) => rest));
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: trattori/rimorchi keys, migration, getScadenze aggregation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: schemas — trattori + rimorchi

**Files:**
- Modify: `js/schemas.js`
- Test: `test/schemas.test.js`

**Interfaces:**
- Produces: `SCHEMAS.trattori` (the old `veicoli` schema, label 'Trattori', without the `rimorchio` field) and `SCHEMAS.rimorchi` (new).

- [ ] **Step 1: Update tests**

In `test/schemas.test.js`, the existing test `'every list entity schema has label, listColumns, and fields'` iterates a list of entity names that includes `'veicoli'`. Change that list to use `'trattori'` and `'rimorchi'` instead of `'veicoli'`. Add:

```js
test('trattori has categoriaAlbo and scadenze group; rimorchi has tipo', () => {
  assert.ok(SCHEMAS.trattori.fields.find((f) => f.key === 'categoriaAlbo'));
  assert.ok(SCHEMAS.trattori.fields.find((f) => f.key === 'scadenze' && f.type === 'group'));
  assert.equal(SCHEMAS.trattori.fields.find((f) => f.key === 'rimorchio'), undefined);
  assert.ok(SCHEMAS.rimorchi.fields.find((f) => f.key === 'tipo' && f.type === 'select'));
});
```

Also update the existing veicoli-specific test (`'veicoli groups its scadenze as date fields'`) to reference `SCHEMAS.trattori` instead of `SCHEMAS.veicoli`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/schemas.test.js`
Expected: FAIL — `SCHEMAS.trattori` undefined.

- [ ] **Step 3: Rename veicoli→trattori and add rimorchi**

In `js/schemas.js`, rename the `veicoli:` key to `trattori:`, set its `label` to `'Trattori'`, and remove the `{ key: 'rimorchio', ... }` field. Then add a `rimorchi` schema after it:

```js
  rimorchi: {
    label: 'Rimorchi',
    listColumns: ['targa', 'tipo', 'portata'],
    fields: [
      { key: 'targa', label: 'Targa', type: 'text' },
      { key: 'tipo', label: 'Tipo', type: 'select',
        options: ['cassone scarrabile', 'cisterna', 'centinato', 'pianale', 'ribaltabile'] },
      { key: 'portata', label: 'Portata', type: 'text' },
      { key: 'volume', label: 'Volume', type: 'text' },
      { key: 'dotazioneADR', label: 'Dotazione ADR', type: 'checkbox' },
      { key: 'scadenze', label: 'Scadenze', type: 'group', fields: [
        { key: 'revisione', label: 'Revisione', type: 'date' },
        { key: 'assicurazione', label: 'Assicurazione', type: 'date' },
        { key: 'bollo', label: 'Bollo', type: 'date' },
      ] },
    ],
  },
```

(The `trattori` schema keeps: targa, categoriaAlbo, tipiRifiutoTrasportabili, geoloc, dotazioneADR, portata, volume, scadenze{revisione,assicurazione,bollo,adr}.)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/schemas.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/schemas.js test/schemas.test.js
git commit -m "feat: split veicoli schema into trattori + rimorchi

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: idoneità — drive from trattore

**Files:**
- Modify: `js/idoneita.js`
- Test: `test/idoneita.test.js`

**Interfaces:**
- Consumes: `anagrafiche.trattori` (was `.veicoli`).
- Produces: `getWarnings` looks up the trattore via `trattori.find(t => t.id === (ordine.trattoreId || ordine.veicoloId))`; the veicolo_* checks operate on it.

- [ ] **Step 1: Update tests**

In `test/idoneita.test.js`, change every `anagrafiche` object's `veicoli: [...]` to `trattori: [...]`, and every `ordine.veicoloId` to `ordine.trattoreId`. Add a back-compat test:

```js
test('legacy ordine.veicoloId still resolves the trattore', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '150110', pericoloso: true }], veicoloId: 't1' };
  const anagrafiche = { azienda: {}, trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: {} }] };
  assert.ok(getWarnings(ordine, anagrafiche, today).some((w) => w.code === 'veicolo_categoria'));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/idoneita.test.js`
Expected: FAIL — checks no longer fire because `veicoli` key is ignored.

- [ ] **Step 3: Update getWarnings**

In `js/idoneita.js`:
- change the destructure `const { azienda = {}, veicoli = [], personale = [], destinatari = [] } = anagrafiche || {};` to use `trattori = []` instead of `veicoli = []`;
- change `const veicolo = veicoli.find((v) => v.id === ordine.veicoloId);` to:

```js
  const veicolo = trattori.find((t) => t.id === (ordine.trattoreId || ordine.veicoloId));
```

(Leave the rest — the `veicolo` variable name and the checks — unchanged; it now refers to the trattore.)

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/idoneita.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/idoneita.js test/idoneita.test.js
git commit -m "feat: idoneità reads trattore (trattoreId||veicoloId)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: nav + icons + migration wiring

**Files:**
- Modify: `js/app.js` (`ENTITIES`, `ICON_NAME`, bootstrap migration)
- Modify: `js/icons.js` (trattori, rimorchi icons)

**Interfaces:**
- Consumes: `migraVeicoli` (store.js), `svg`.
- Produces: sidebar shows Trattori + Rimorchi; migration runs at bootstrap.

- [ ] **Step 1: Add icons**

In `js/icons.js`, add:

```js
  trattori: '<path d="M3 13h9V7H3zM12 10h4l3 3v1h-7z"/><circle cx="6.5" cy="17" r="1.6"/><circle cx="16.5" cy="17" r="1.6"/>',
  rimorchi: '<path d="M2 14h14V8H2zM16 14h6M18 14v3M9 17a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"/>',
```

- [ ] **Step 2: Update ENTITIES + ICON_NAME + migration**

In `js/app.js`:
- change `ENTITIES` from `['rifiuti', 'veicoli', 'personale', 'clienti', 'destinatari', 'azienda']` to `['rifiuti', 'trattori', 'rimorchi', 'personale', 'clienti', 'destinatari', 'azienda']`.
- in `ICON_NAME`, remove `veicoli` and add `trattori: 'trattori', rimorchi: 'rimorchi'`.
- import `migraVeicoli`: add it to the store import.
- in `bootstrap`, after `seedIfEmpty();` (and before `seedUsers();`), add `migraVeicoli();`.

- [ ] **Step 3: Verify in browser**

Run server, reload, login admin. Sidebar Anagrafiche shows **Trattori** and **Rimorchi** (the old single Veicoli is gone). Any pre-existing veicoli data appears under Trattori (migrated). Confirm `node --test` green + `node --check js/app.js` clean.

- [ ] **Step 4: Commit**

```bash
git add js/app.js js/icons.js
git commit -m "feat: Trattori/Rimorchi nav sections + migration at bootstrap

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: order trattore+rimorchio + idoneità wiring + demo

**Files:**
- Modify: `js/ordini-ui.js` (form selects, detail display, getWarnings anagrafiche)
- Modify: `data/demo.json`

**Interfaces:**
- Consumes: `list('trattori')`, `list('rimorchi')`, `getById`.
- Produces: order form assigns `trattoreId` + `rimorchioId`; detail shows both; idoneità is computed with `trattori`.

- [ ] **Step 1: Update the order form selects**

In `js/ordini-ui.js` `showForm`, the header fieldset currently has a Veicolo select bound to `o.veicoloId`. Replace it with a Trattore select bound to `o.trattoreId` (default from `o.trattoreId || o.veicoloId`) plus an optional Rimorchio select:

```js
    selectField('Trattore', o.trattoreId || o.veicoloId, list('trattori').map((t) => [t.id, t.targa]), (x) => { o.trattoreId = x; renderWarns(); }),
    selectField('Rimorchio (opzionale)', o.rimorchioId, list('rimorchi').map((r) => [r.id, r.targa]), (x) => { o.rimorchioId = x; }),
```

(Replace the existing single Veicolo `selectField(...)` line; keep Autista, data/ora, note.)

- [ ] **Step 2: Update getWarnings calls + anagrafiche helper**

In `js/ordini-ui.js`, the `anagrafiche()` helper (used by `showDetail`) returns `{ azienda, veicoli, personale, destinatari }`. Change `veicoli: list('veicoli')` to `trattori: list('trattori')`. In `showForm`'s `renderWarns`, change the inline anagrafiche `veicoli: list('veicoli')` to `trattori: list('trattori')`.

- [ ] **Step 3: Show trattore + rimorchio in the detail summary**

In `showDetail`, the summary panel has three cells (Cliente / Righe·Colli / Destinatario). Add a line under the meta showing the assigned vehicles. After the `meta` element is built, append vehicle info:

```js
  const trId = o.trattoreId || o.veicoloId;
  const trat = trId ? getById('trattori', trId) : null;
  const rim = o.rimorchioId ? getById('rimorchi', o.rimorchioId) : null;
  meta.textContent += ` · Trattore: ${esc(trat ? trat.targa : '—')}${rim ? ' + Rimorchio ' + esc(rim.targa) : ''}`;
```

- [ ] **Step 4: Update demo**

In `data/demo.json`: rename `tr_veicoli` → `tr_trattori` and remove each trattore's `rimorchio` text field. Add `tr_rimorchi`:

```json
  "tr_rimorchi": [
    { "id": "rim1", "targa": "RM012AB", "tipo": "cassone scarrabile", "portata": "60 q", "volume": "30 mc", "dotazioneADR": false, "scadenze": { "revisione": "2026-06-28", "assicurazione": "2026-12-31", "bollo": "2027-02-01" } },
    { "id": "rim2", "targa": "RM345CD", "tipo": "cisterna", "portata": "90 q", "volume": "45 mc", "dotazioneADR": true, "scadenze": { "revisione": "2027-01-10", "assicurazione": "2027-01-10", "bollo": "2027-03-01" } }
  ],
```

In each order, rename `veicoloId` → `trattoreId`, and add `"rimorchioId": "rim1"` to order `o1`.

- [ ] **Step 5: Verify in browser**

Run server, clear storage + reload (seeds new demo). Login admin → Trattori (3) + Rimorchi (2) sections populated; Scadenzario shows rimorchio scadenze (RM012AB revisione is near). Ordini → OL-0001 detail shows "Trattore: AB123CD + Rimorchio RM012AB"; idoneità still computes (geoloc/categoria on the trattore). Edit an order → Trattore + Rimorchio selects. Confirm `node --test` green, `node -e "require('./data/demo.json')"` ok.

- [ ] **Step 6: Commit**

```bash
git add js/ordini-ui.js data/demo.json
git commit -m "feat: order trattore+rimorchio assignment, detail display, demo

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 anagrafiche fields (trattore without rimorchio; rimorchio new) → Task 2.
- §3 store keys + migration → Task 1.
- §4 schema rename + nav → Tasks 2, 4.
- §5 order trattore+rimorchio + retrocompat → Task 5 (+ idoneità lookup Task 3).
- §6 getScadenze trattori+rimorchi → Task 1.
- §7 idoneità trattore → Task 3 (+ ordini-ui wiring Task 5).
- §8 demo → Task 5.

**Placeholder scan:** No TBD/TODO; each modify step shows the exact replacement. Edits reference existing functions (`selectField`, `anagrafiche()`, `renderWarns`, `getById`, `push`) defined in earlier modules.

**Type consistency:** `migraVeicoli()` (Task 1) called in Task 4. `getScadenze` row `tipo` values 'Trattore'/'Rimorchio' (Task 1) match the Scadenzario renderer (reads `r.tipo` generically). `anagrafiche.trattori` consistent between idoneità (Task 3) and its callers in ordini-ui (Task 5). Order ref `trattoreId || veicoloId` consistent (Tasks 3, 5). `SCHEMAS.trattori`/`SCHEMAS.rimorchi` (Task 2) consumed by nav `ENTITIES` (Task 4) and the generic CRUD renderer. Icon names `trattori`/`rimorchi` defined (Task 4 icons) and referenced in `ICON_NAME` (Task 4).
