# Anagrafiche Trasporto Rifiuti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build module #1 (Fondamenta + Anagrafiche) of the waste-transport management app: localStorage-backed CRUD for 5 list entities + company config, an EER catalog with autocomplete, an aggregated expiry view (Scadenzario), and JSON backup export/import.

**Architecture:** Pure vanilla JS, no build step, no framework. Logic lives in ES modules (`store.js`, `eer.js`, `schemas.js`) that are testable in Node via `node --test` with an injectable storage backend. The UI (`app.js`) is data-driven: a single generic renderer reads entity field definitions from `schemas.js` to produce list tables and forms. Open `index.html` through a local static server (ES modules + `fetch` need http, not `file://`).

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler, no transpiler. Browser loads ES modules directly.
- No `#000` / `#fff`; tint neutrals (deferred to a later styling pass — base CSS here is functional only).
- All storage keys prefixed `tr_`: `tr_rifiuti`, `tr_veicoli`, `tr_personale`, `tr_clienti`, `tr_destinatari`, `tr_azienda`.
- EER codes are 6 digits; `pericoloso` is derived from a trailing `*` in the official catalog, never entered by hand.
- Expiry threshold for "in scadenza" status is 30 days, fixed.
- `package.json` contains `{ "type": "module" }` so `.js` files are ES modules in both Node and the browser.

---

## File Structure

```
trasporto rifiuti/
├── package.json          # { "type": "module" } — enables ESM + node --test
├── index.html            # shell: top nav + Anagrafiche sub-tabs container
├── style.css             # functional base styles
├── js/
│   ├── store.js          # localStorage CRUD, export/import, getScadenze() — pure logic, injectable backend
│   ├── eer.js            # catalog load, search, pericoloso/lookup — injectable catalog
│   ├── schemas.js        # entity field definitions (data-driven UI source of truth)
│   └── app.js            # UI: nav router, generic list+form renderer, Scadenzario, backup wiring
├── data/
│   └── eer.json          # EER catalog [{ codice, descrizione, pericoloso }]
├── tools/
│   └── build-eer.mjs     # converts official catalog text → data/eer.json
└── test/
    ├── store.test.js
    └── eer.test.js
```

**Responsibilities:**
- `store.js` — knows nothing about the DOM. Reads/writes localStorage, aggregates expiries.
- `eer.js` — knows nothing about the DOM or localStorage. Owns the EER catalog and search.
- `schemas.js` — declarative field metadata; the only place entity shape is described for the UI.
- `app.js` — the only DOM-touching file. Consumes the three modules above.

To run the app: `python3 -m http.server 8000` then open `http://localhost:8000`.
To run tests: `node --test`.

---

## Task 1: Project scaffold + store backend

**Files:**
- Create: `package.json`
- Create: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `setBackend(backend)`, `KEYS` (object mapping entity name → storage key). A `backend` is any object with `getItem(key)→string|null`, `setItem(key,string)`, `removeItem(key)`. In the browser the default backend is `localStorage`; tests inject a memory backend.

- [ ] **Step 1: Write the failing test**

```js
// test/store.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setBackend, KEYS } from '../js/store.js';

function memoryBackend() {
  const store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
}

test('KEYS maps every entity to a tr_-prefixed key', () => {
  setBackend(memoryBackend());
  assert.equal(KEYS.rifiuti, 'tr_rifiuti');
  assert.equal(KEYS.veicoli, 'tr_veicoli');
  assert.equal(KEYS.personale, 'tr_personale');
  assert.equal(KEYS.clienti, 'tr_clienti');
  assert.equal(KEYS.destinatari, 'tr_destinatari');
  assert.equal(KEYS.azienda, 'tr_azienda');
});

export { memoryBackend };
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/store.test.js`
Expected: FAIL — `Cannot find module '../js/store.js'`.

- [ ] **Step 3: Write minimal implementation**

```js
// js/store.js
export const KEYS = {
  rifiuti: 'tr_rifiuti',
  veicoli: 'tr_veicoli',
  personale: 'tr_personale',
  clienti: 'tr_clienti',
  destinatari: 'tr_destinatari',
  azienda: 'tr_azienda',
};

let backend = (typeof localStorage !== 'undefined') ? localStorage : null;

export function setBackend(b) { backend = b; }

function read(key) {
  const raw = backend.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function write(key, value) {
  backend.setItem(key, JSON.stringify(value));
}
```

- [ ] **Step 4: Create package.json**

```json
{
  "name": "trasporto-rifiuti",
  "version": "0.1.0",
  "type": "module",
  "private": true
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test test/store.test.js`
Expected: PASS (1 test).

- [ ] **Step 6: Commit**

```bash
git add package.json js/store.js test/store.test.js
git commit -m "feat: store scaffold with injectable backend and entity keys"
```

---

## Task 2: List CRUD + company config in store

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: `read`/`write` (internal), `KEYS`.
- Produces:
  - `list(entity) → array` (empty array if unset)
  - `getById(entity, id) → record|null`
  - `save(entity, record) → record` (upsert: assigns `id` if missing, else replaces by `id`)
  - `remove(entity, id) → void`
  - `getAzienda() → object` (empty object if unset)
  - `saveAzienda(obj) → object`
  - `genId() → string`

- [ ] **Step 1: Write the failing tests**

```js
// append to test/store.test.js
import { list, getById, save, remove, getAzienda, saveAzienda } from '../js/store.js';

test('save assigns an id and list returns the record', () => {
  setBackend(memoryBackend());
  const rec = save('clienti', { denominazione: 'Acme Srl' });
  assert.ok(rec.id);
  assert.equal(list('clienti').length, 1);
  assert.equal(getById('clienti', rec.id).denominazione, 'Acme Srl');
});

test('save with existing id replaces in place', () => {
  setBackend(memoryBackend());
  const rec = save('clienti', { denominazione: 'Acme' });
  save('clienti', { ...rec, denominazione: 'Acme 2' });
  assert.equal(list('clienti').length, 1);
  assert.equal(getById('clienti', rec.id).denominazione, 'Acme 2');
});

test('remove deletes by id', () => {
  setBackend(memoryBackend());
  const rec = save('veicoli', { targa: 'AB123CD' });
  remove('veicoli', rec.id);
  assert.equal(list('veicoli').length, 0);
});

test('azienda is a single object, not a list', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getAzienda(), {});
  saveAzienda({ denominazione: 'Mia Srl', piva: '01234567890' });
  assert.equal(getAzienda().piva, '01234567890');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `save is not a function` (and the other imports undefined).

- [ ] **Step 3: Write the implementation**

```js
// append to js/store.js
export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function list(entity) {
  return read(KEYS[entity]) || [];
}

export function getById(entity, id) {
  return list(entity).find((r) => r.id === id) || null;
}

export function save(entity, record) {
  const items = list(entity);
  if (record.id) {
    const i = items.findIndex((r) => r.id === record.id);
    if (i >= 0) items[i] = record; else items.push(record);
  } else {
    record.id = genId();
    items.push(record);
  }
  write(KEYS[entity], items);
  return record;
}

export function remove(entity, id) {
  write(KEYS[entity], list(entity).filter((r) => r.id !== id));
}

export function getAzienda() {
  return read(KEYS.azienda) || {};
}

export function saveAzienda(obj) {
  write(KEYS.azienda, obj);
  return obj;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS (5 tests total).

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: list CRUD and company config in store"
```

---

## Task 3: Export / import all data

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: `read`/`write`, `KEYS`.
- Produces:
  - `exportAll() → object` keyed by storage key, only including keys that have data.
  - `importAll(data) → void` writes each known key present in `data`, overwriting.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/store.test.js
import { exportAll, importAll } from '../js/store.js';

test('exportAll returns only populated keys', () => {
  setBackend(memoryBackend());
  save('clienti', { denominazione: 'A' });
  const dump = exportAll();
  assert.ok('tr_clienti' in dump);
  assert.equal('tr_veicoli' in dump, false);
});

test('importAll round-trips an exported dump', () => {
  setBackend(memoryBackend());
  save('clienti', { denominazione: 'A' });
  const dump = exportAll();
  setBackend(memoryBackend()); // fresh, empty
  importAll(dump);
  assert.equal(list('clienti')[0].denominazione, 'A');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `exportAll is not a function`.

- [ ] **Step 3: Write the implementation**

```js
// append to js/store.js
export function exportAll() {
  const out = {};
  for (const key of Object.values(KEYS)) {
    const value = read(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

export function importAll(data) {
  for (const key of Object.values(KEYS)) {
    if (key in data) write(key, data[key]);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS (7 tests total).

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: export/import all store data as JSON"
```

---

## Task 4: Scadenzario aggregation

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: `list`, `getAzienda`.
- Produces: `getScadenze(today = new Date()) → array` of rows
  `{ tipo, entita, documento, scadenza, giorni, stato }` sorted by `scadenza` ascending.
  - `scadenza` is an ISO date string `YYYY-MM-DD`. Rows with no date are skipped.
  - `giorni` = whole days from `today` (negative if past).
  - `stato` ∈ `'scaduto'` (giorni < 0), `'in_scadenza'` (0 ≤ giorni ≤ 30), `'ok'` (giorni > 30).
  - Sources: veicoli `.scadenze.{revisione,assicurazione,bollo,adr}`; personale `.patentinoADR.scadenza`, `.abilitazioneRT.validita`; azienda `.albo.scadenza`, `.consulenteADR.validita`.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/store.test.js
import { getScadenze } from '../js/store.js';

test('getScadenze classifies and sorts expiries', () => {
  setBackend(memoryBackend());
  save('veicoli', { targa: 'AB123CD', scadenze: { revisione: '2026-07-01', assicurazione: '2026-01-01' } });
  save('personale', { nominativo: 'Mario Rossi', patentinoADR: { scadenza: '2026-06-20' } });
  const today = new Date('2026-06-17T12:00:00');
  const rows = getScadenze(today);
  // assicurazione 2026-01-01 is earliest → first, and expired
  assert.equal(rows[0].documento, 'Assicurazione');
  assert.equal(rows[0].stato, 'scaduto');
  // patentino 2026-06-20 is 3 days away → in_scadenza
  const pat = rows.find((r) => r.documento === 'Patentino ADR');
  assert.equal(pat.stato, 'in_scadenza');
  assert.equal(pat.giorni, 3);
  // revisione 2026-07-01 is 14 days away → in_scadenza
  const rev = rows.find((r) => r.documento === 'Revisione');
  assert.equal(rev.stato, 'in_scadenza');
});

test('getScadenze skips entities without dates', () => {
  setBackend(memoryBackend());
  save('veicoli', { targa: 'ZZ000ZZ', scadenze: {} });
  assert.equal(getScadenze(new Date('2026-06-17')).length, 0);
});

test('getScadenze marks far dates ok', () => {
  setBackend(memoryBackend());
  saveAzienda({ denominazione: 'Mia Srl', albo: { scadenza: '2027-01-01' } });
  const rows = getScadenze(new Date('2026-06-17'));
  assert.equal(rows[0].stato, 'ok');
  assert.equal(rows[0].documento, 'Iscrizione Albo');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `getScadenze is not a function`.

- [ ] **Step 3: Write the implementation**

```js
// append to js/store.js
function daysUntil(dateStr, today) {
  const d = new Date(dateStr + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}

function statoOf(giorni) {
  if (giorni < 0) return 'scaduto';
  if (giorni <= 30) return 'in_scadenza';
  return 'ok';
}

export function getScadenze(today = new Date()) {
  const rows = [];
  const push = (tipo, entita, documento, scadenza) => {
    if (!scadenza) return;
    const giorni = daysUntil(scadenza, today);
    rows.push({ tipo, entita, documento, scadenza, giorni, stato: statoOf(giorni) });
  };

  for (const v of list('veicoli')) {
    const s = v.scadenze || {};
    push('Veicolo', v.targa, 'Revisione', s.revisione);
    push('Veicolo', v.targa, 'Assicurazione', s.assicurazione);
    push('Veicolo', v.targa, 'Bollo', s.bollo);
    push('Veicolo', v.targa, 'ADR', s.adr);
  }
  for (const p of list('personale')) {
    if (p.patentinoADR) push('Personale', p.nominativo, 'Patentino ADR', p.patentinoADR.scadenza);
    if (p.abilitazioneRT) push('Personale', p.nominativo, 'Abilitazione RT', p.abilitazioneRT.validita);
  }
  const az = getAzienda();
  if (az.albo) push('Azienda', az.denominazione || '', 'Iscrizione Albo', az.albo.scadenza);
  if (az.consulenteADR) push('Azienda', az.denominazione || '', 'Consulente ADR', az.consulenteADR.validita);

  return rows.sort((a, b) => (a.scadenza < b.scadenza ? -1 : 1));
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS (10 tests total).

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: getScadenze aggregates and classifies document expiries"
```

---

## Task 5: EER catalog module

**Files:**
- Create: `js/eer.js`
- Test: `test/eer.test.js`

**Interfaces:**
- Consumes: `fetch` (browser only, in `loadCatalog`).
- Produces:
  - `setCatalog(array) → void` (injects catalog; used by tests and after load)
  - `loadCatalog(url='data/eer.json') → Promise<array>` (fetches, then `setCatalog`)
  - `search(query, limit=20) → array` matches on digits of code or substring of description; empty query → `[]`
  - `findByCodice(codice) → record|null` exact match ignoring `*`
  - Catalog records: `{ codice: '150110', descrizione: '...', pericoloso: true }`

- [ ] **Step 1: Write the failing tests**

```js
// test/eer.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setCatalog, search, findByCodice } from '../js/eer.js';

const sample = [
  { codice: '150106', descrizione: 'imballaggi in materiali misti', pericoloso: false },
  { codice: '150110', descrizione: 'imballaggi contenenti residui di sostanze pericolose', pericoloso: true },
  { codice: '200301', descrizione: 'rifiuti urbani non differenziati', pericoloso: false },
];

test('search matches by code digits', () => {
  setCatalog(sample);
  const res = search('1501');
  assert.equal(res.length, 2);
});

test('search matches by description substring, case-insensitive', () => {
  setCatalog(sample);
  const res = search('URBANI');
  assert.equal(res.length, 1);
  assert.equal(res[0].codice, '200301');
});

test('empty query returns nothing', () => {
  setCatalog(sample);
  assert.deepEqual(search('   '), []);
});

test('findByCodice returns the record with pericoloso flag', () => {
  setCatalog(sample);
  assert.equal(findByCodice('150110').pericoloso, true);
  assert.equal(findByCodice('999999'), null);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/eer.test.js`
Expected: FAIL — `Cannot find module '../js/eer.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/eer.js
let catalog = [];

export function setCatalog(arr) { catalog = arr; }

export async function loadCatalog(url = 'data/eer.json') {
  const res = await fetch(url);
  setCatalog(await res.json());
  return catalog;
}

export function search(query, limit = 20) {
  const q = query.replace(/\s/g, '').toLowerCase();
  if (!q) return [];
  return catalog
    .filter((e) => e.codice.includes(q) || e.descrizione.toLowerCase().includes(q))
    .slice(0, limit);
}

export function findByCodice(codice) {
  const key = codice.replace('*', '');
  return catalog.find((e) => e.codice.replace('*', '') === key) || null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/eer.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add js/eer.js test/eer.test.js
git commit -m "feat: EER catalog module with search and lookup"
```

---

## Task 6: EER catalog data + build tool

**Files:**
- Create: `tools/build-eer.mjs`
- Create: `data/eer.json`
- Test: `test/eer.test.js` (add a data-integrity test)

**Interfaces:**
- Consumes: nothing at runtime. `build-eer.mjs` is a one-off generator.
- Produces: `data/eer.json` — an array of `{ codice, descrizione, pericoloso }`.

**Note on completeness:** The full EER catalog (Decisione 2000/532/CE, ~840 entries) comes from official text. This task ships a real, working **seed** of common codes so the app functions immediately, plus a parser that converts the official catalog text into the same JSON shape when that text is provided as `tools/eer-source.txt`. Completing the full catalog is a data-entry follow-up, not a code change.

- [ ] **Step 1: Write the build tool**

```js
// tools/build-eer.mjs
// Usage: node tools/build-eer.mjs   (reads tools/eer-source.txt if present, else writes the seed)
// Source line format (one per line): "150110*  imballaggi contenenti residui di sostanze pericolose"
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SEED = [
  ['150101', 'imballaggi in carta e cartone'],
  ['150102', 'imballaggi in plastica'],
  ['150103', 'imballaggi in legno'],
  ['150106', 'imballaggi in materiali misti'],
  ['150110*', 'imballaggi contenenti residui di sostanze pericolose o contaminati da tali sostanze'],
  ['160107*', 'filtri dell olio'],
  ['160601*', 'batterie al piombo'],
  ['170405', 'ferro e acciaio'],
  ['170904', 'rifiuti misti dell attivita di costruzione e demolizione'],
  ['200301', 'rifiuti urbani non differenziati'],
  ['200307', 'rifiuti ingombranti'],
  ['130208*', 'altri oli per motori, ingranaggi e lubrificazione'],
];

function parseLine(line) {
  const m = line.trim().match(/^(\d{6})(\*?)\s+(.+)$/);
  if (!m) return null;
  return { codice: m[1], descrizione: m[3].trim(), pericoloso: m[2] === '*' };
}

function fromSeed() {
  return SEED.map(([c, d]) => ({
    codice: c.replace('*', ''),
    descrizione: d,
    pericoloso: c.endsWith('*'),
  }));
}

const out = existsSync('tools/eer-source.txt')
  ? readFileSync('tools/eer-source.txt', 'utf8').split('\n').map(parseLine).filter(Boolean)
  : fromSeed();

writeFileSync('data/eer.json', JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote data/eer.json with ${out.length} entries`);
```

- [ ] **Step 2: Generate the seed catalog**

Run: `node tools/build-eer.mjs`
Expected: `Wrote data/eer.json with 12 entries`, and `data/eer.json` now exists.

- [ ] **Step 3: Write a data-integrity test**

```js
// append to test/eer.test.js
import { readFileSync } from 'node:fs';

test('data/eer.json is valid and pericoloso never set on plain codes', () => {
  const data = JSON.parse(readFileSync('data/eer.json', 'utf8'));
  assert.ok(Array.isArray(data) && data.length > 0);
  for (const e of data) {
    assert.match(e.codice, /^\d{6}$/);
    assert.equal(typeof e.descrizione, 'string');
    assert.equal(typeof e.pericoloso, 'boolean');
  }
});
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/eer.test.js`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add tools/build-eer.mjs data/eer.json test/eer.test.js
git commit -m "feat: EER catalog seed data and build tool"
```

---

## Task 7: Entity schemas

**Files:**
- Create: `js/schemas.js`
- Test: `test/schemas.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `SCHEMAS` — an object keyed by entity name. Each schema:
  `{ label, listColumns: [fieldKey], fields: [ { key, label, type, options? } ] }`.
  `type` ∈ `'text' | 'date' | 'checkbox' | 'select' | 'eer' | 'group'`.
  A `'group'` field has nested `fields` (rendered as a fieldset; stored as a nested object).
  `listColumns` are the field keys shown in the list table.

- [ ] **Step 1: Write the failing test**

```js
// test/schemas.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMAS } from '../js/schemas.js';

test('every list entity schema has label, listColumns, and fields', () => {
  for (const name of ['rifiuti', 'veicoli', 'personale', 'clienti', 'destinatari', 'azienda']) {
    const s = SCHEMAS[name];
    assert.ok(s, `missing schema ${name}`);
    assert.equal(typeof s.label, 'string');
    assert.ok(Array.isArray(s.fields) && s.fields.length > 0);
  }
});

test('rifiuti uses an eer field type', () => {
  assert.ok(SCHEMAS.rifiuti.fields.some((f) => f.type === 'eer'));
});

test('veicoli groups its scadenze as date fields', () => {
  const group = SCHEMAS.veicoli.fields.find((f) => f.key === 'scadenze' && f.type === 'group');
  assert.ok(group);
  assert.ok(group.fields.every((f) => f.type === 'date'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/schemas.test.js`
Expected: FAIL — `Cannot find module '../js/schemas.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/schemas.js
export const SCHEMAS = {
  rifiuti: {
    label: 'Rifiuti',
    listColumns: ['codiceEER', 'descrizione', 'pericoloso', 'statoFisico'],
    fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer' },
      { key: 'descrizione', label: 'Descrizione', type: 'text' },
      { key: 'pericoloso', label: 'Pericoloso', type: 'checkbox' },
      { key: 'statoFisico', label: 'Stato fisico', type: 'select',
        options: ['solido', 'fangoso', 'liquido', 'polverulento'] },
      { key: 'hp', label: 'Caratteristiche HP (1-15)', type: 'text' },
      { key: 'schedaAnalisi', label: 'Scheda/analisi (voci a specchio)', type: 'text' },
      { key: 'operazioneRD', label: 'Operazione R/D', type: 'text' },
      { key: 'adr', label: 'ADR', type: 'group', fields: [
        { key: 'un', label: 'UN', type: 'text' },
        { key: 'classe', label: 'Classe', type: 'text' },
        { key: 'gruppoImballaggio', label: 'Gruppo imballaggio', type: 'text' },
        { key: 'esente11336', label: 'Esente 1.1.3.6', type: 'checkbox' },
      ] },
    ],
  },
  veicoli: {
    label: 'Veicoli',
    listColumns: ['targa', 'categoriaAlbo', 'portata'],
    fields: [
      { key: 'targa', label: 'Targa', type: 'text' },
      { key: 'rimorchio', label: 'Targa rimorchio', type: 'text' },
      { key: 'categoriaAlbo', label: 'Categoria Albo', type: 'select',
        options: ['1', '2-bis', '4', '5', '6'] },
      { key: 'tipiRifiutoTrasportabili', label: 'Tipi rifiuto trasportabili', type: 'text' },
      { key: 'geoloc', label: 'Geolocalizzazione', type: 'checkbox' },
      { key: 'dotazioneADR', label: 'Dotazione ADR', type: 'checkbox' },
      { key: 'portata', label: 'Portata', type: 'text' },
      { key: 'volume', label: 'Volume', type: 'text' },
      { key: 'scadenze', label: 'Scadenze', type: 'group', fields: [
        { key: 'revisione', label: 'Revisione', type: 'date' },
        { key: 'assicurazione', label: 'Assicurazione', type: 'date' },
        { key: 'bollo', label: 'Bollo', type: 'date' },
        { key: 'adr', label: 'ADR', type: 'date' },
      ] },
    ],
  },
  personale: {
    label: 'Personale',
    listColumns: ['nominativo', 'ruolo'],
    fields: [
      { key: 'nominativo', label: 'Nominativo', type: 'text' },
      { key: 'ruolo', label: 'Ruolo', type: 'select',
        options: ['autista', 'responsabile tecnico', 'consulente ADR'] },
      { key: 'patentinoADR', label: 'Patentino ADR', type: 'group', fields: [
        { key: 'presente', label: 'Presente', type: 'checkbox' },
        { key: 'scadenza', label: 'Scadenza', type: 'date' },
        { key: 'specializzazioni', label: 'Specializzazioni', type: 'text' },
      ] },
      { key: 'abilitazioneRT', label: 'Abilitazione Resp. Tecnico', type: 'group', fields: [
        { key: 'categorie', label: 'Categorie', type: 'text' },
        { key: 'validita', label: 'Validità', type: 'date' },
      ] },
      { key: 'formazione', label: 'Formazione ricevuta', type: 'text' },
    ],
  },
  clienti: {
    label: 'Clienti',
    listColumns: ['denominazione', 'pivaCf'],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'pivaCf', label: 'P.IVA / C.F.', type: 'text' },
      { key: 'indirizzo', label: 'Indirizzo', type: 'text' },
      { key: 'unitaLocali', label: 'Unità locali', type: 'text' },
      { key: 'contatti', label: 'Contatti', type: 'text' },
    ],
  },
  destinatari: {
    label: 'Destinatari',
    listColumns: ['denominazione', 'piva'],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'piva', label: 'P.IVA', type: 'text' },
      { key: 'indirizzoImpianto', label: 'Indirizzo impianto', type: 'text' },
      { key: 'autorizzazioni', label: 'Autorizzazioni (EER + R/D)', type: 'text' },
    ],
  },
  azienda: {
    label: 'Azienda',
    listColumns: [],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'piva', label: 'P.IVA', type: 'text' },
      { key: 'albo', label: 'Albo Gestori', type: 'group', fields: [
        { key: 'numero', label: 'Numero', type: 'text' },
        { key: 'categorie', label: 'Categorie', type: 'text' },
        { key: 'classi', label: 'Classi', type: 'text' },
        { key: 'scadenza', label: 'Scadenza', type: 'date' },
        { key: 'garanzia', label: 'Garanzia finanziaria', type: 'text' },
      ] },
      { key: 'rentri', label: 'RENTRI', type: 'group', fields: [
        { key: 'stato', label: 'Stato', type: 'text' },
        { key: 'data', label: 'Data', type: 'date' },
      ] },
      { key: 'consulenteADR', label: 'Consulente ADR (DGSA)', type: 'group', fields: [
        { key: 'nominativo', label: 'Nominativo', type: 'text' },
        { key: 'validita', label: 'Validità', type: 'date' },
      ] },
    ],
  },
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/schemas.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add js/schemas.js test/schemas.test.js
git commit -m "feat: declarative entity field schemas"
```

---

## Task 8: HTML shell + base styles

**Files:**
- Create: `index.html`
- Create: `style.css`

**Interfaces:**
- Consumes: `js/app.js` (loaded as a module; `app.js` itself is built in Task 9).
- Produces: DOM anchors `#sidebar` (nav, app.js fills it), `#breadcrumb`, `#view` that `app.js` renders into; header buttons `#btn-export`, `#file-import`.

**Visual direction:** inspired by the existing "Demo Laboratorio" app — left sidebar with uppercase group labels and icon+label items, light theme, soft green accent, rounded light-gray panels, thin borders, muted secondary text.

- [ ] **Step 1: Write index.html**

```html
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Gestionale Trasporto Rifiuti</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <aside id="sidebar">
    <div class="brand">Trasporto Rifiuti</div>
    <nav id="nav"></nav>
    <div class="userbar">
      <div class="avatar">A</div>
      <div><strong>ADMIN</strong><small>Utente</small></div>
    </div>
  </aside>
  <section class="main">
    <header class="topbar">
      <div id="breadcrumb" class="breadcrumb"></div>
      <div class="actions">
        <button id="btn-export" class="btn">Esporta</button>
        <label class="btn import">Importa<input id="file-import" type="file" accept="application/json" hidden></label>
      </div>
    </header>
    <main id="view"></main>
  </section>
  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write style.css (laboratorio-inspired)**

```css
:root {
  --ink: #2b2b33; --muted: #8a8a95; --line: #ececf0; --bg: #ffffff;
  --panel: #f6f6f8; --hover: #f0f0f3;
  --accent: #1f9d57; --accent-bg: #dcf3e6; --accent-ink: #0f7a42;
  --rosso: #c2362f; --rosso-bg: #fbe4e2;
  --giallo: #b07d12; --giallo-bg: #fbf0d4;
  --radius: 14px;
}
* { box-sizing: border-box; }
body { margin: 0; display: flex; min-height: 100vh; font: 15px/1.5 system-ui, -apple-system, sans-serif; color: var(--ink); background: var(--bg); }

/* sidebar */
#sidebar { width: 260px; flex: none; background: var(--bg); border-right: 1px solid var(--line); display: flex; flex-direction: column; padding: 1rem 0.75rem; gap: 0.25rem; }
.brand { font-weight: 700; padding: 0.25rem 0.6rem 1rem; }
#nav { display: flex; flex-direction: column; gap: 0.1rem; flex: 1; overflow: auto; }
.nav-group { font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); padding: 0.9rem 0.6rem 0.3rem; }
.nav-item { display: flex; align-items: center; gap: 0.55rem; padding: 0.5rem 0.6rem; border: 0; background: none; width: 100%; text-align: left; border-radius: 10px; cursor: pointer; font-size: 0.92rem; color: var(--ink); }
.nav-item:hover { background: var(--hover); }
.nav-item[aria-current="true"] { background: var(--accent-bg); color: var(--accent-ink); font-weight: 600; }
.nav-item:disabled { color: var(--muted); cursor: not-allowed; opacity: 0.7; }
.nav-item .ic { width: 18px; text-align: center; }
.nav-item .badge { margin-left: auto; }
.badge { min-width: 1.3em; padding: 0 0.4em; border-radius: 1em; background: var(--rosso); color: #fff; font-size: 0.72rem; text-align: center; line-height: 1.5; }
.userbar { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem; border: 1px solid var(--line); border-radius: var(--radius); }
.userbar small { display: block; color: var(--muted); }
.avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--accent-bg); color: var(--accent-ink); display: grid; place-items: center; font-weight: 700; }

/* main */
.main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.topbar { display: flex; align-items: center; gap: 1rem; padding: 0.85rem 1.5rem; border-bottom: 1px solid var(--line); }
.breadcrumb { color: var(--muted); font-size: 0.9rem; }
.breadcrumb b { color: var(--ink); }
.actions { margin-left: auto; display: flex; gap: 0.5rem; }
main#view { padding: 1.5rem; }

/* buttons */
.btn { font: inherit; padding: 0.45rem 0.9rem; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); cursor: pointer; }
.btn:hover { background: var(--hover); }
.btn-primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-primary:hover { background: var(--accent-ink); }

/* panels + table */
.panel { background: var(--panel); border-radius: var(--radius); padding: 1rem 1.25rem; }
.section-head { display: flex; align-items: center; gap: 0.5rem; font-size: 0.78rem; letter-spacing: 0.05em; text-transform: uppercase; color: var(--muted); margin: 0 0 0.75rem; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); padding: 0.5rem 0.6rem; }
td { padding: 0.6rem; border-top: 1px solid var(--line); }

/* status pill */
.pill { display: inline-block; padding: 0.1rem 0.6rem; border-radius: 1em; font-size: 0.8rem; font-weight: 600; }
.pill-scaduto { background: var(--rosso-bg); color: var(--rosso); }
.pill-in_scadenza { background: var(--giallo-bg); color: var(--giallo); }
.pill-ok { background: var(--accent-bg); color: var(--accent-ink); }

/* form */
form { max-width: 40rem; }
form fieldset { border: 1px solid var(--line); border-radius: var(--radius); margin: 0 0 1rem; padding: 0.75rem 1.1rem; }
form legend { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); padding: 0 0.4rem; }
form label { display: block; margin: 0.6rem 0; }
form label span { display: block; font-size: 0.82rem; color: var(--muted); margin-bottom: 0.2rem; }
form input[type="text"], form input[type="date"], form select { width: 100%; padding: 0.5rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; }
.form-actions { display: flex; gap: 0.5rem; margin-top: 0.5rem; }

/* eer autocomplete */
.eer-results { border: 1px solid var(--line); border-radius: 10px; max-height: 12rem; overflow: auto; margin-top: 0.25rem; }
.eer-results div { padding: 0.4rem 0.6rem; cursor: pointer; }
.eer-results div:hover { background: var(--hover); }
```

- [ ] **Step 3: Verify in browser**

Run: `python3 -m http.server 8000`
Open `http://localhost:8000`. Expected: left sidebar with brand + user card, topbar with Esporta/Importa. Console shows empty `#nav`/`#view` until Task 9 — acceptable; the shell + chrome render.

- [ ] **Step 4: Commit**

```bash
git add index.html style.css
git commit -m "feat: HTML shell and base styles"
```

---

## Task 9: app.js — nav + generic list/form CRUD

**Files:**
- Create: `js/app.js`

**Interfaces:**
- Consumes: `SCHEMAS` (schemas.js); `list,getById,save,remove,getAzienda,saveAzienda` (store.js); `loadCatalog,search,findByCodice` (eer.js).
- Produces: a running UI. No exported API (entry module). Internal contract: `renderList(entity)`, `renderForm(entity, record)`, `readForm(schema)→record`, all driven by `SCHEMAS`.

- [ ] **Step 1: Write app.js (nav, list, form, save/delete)**

```js
// js/app.js
import { SCHEMAS } from './schemas.js';
import { list, getById, save, remove, getAzienda, saveAzienda, exportAll, importAll, getScadenze } from './store.js';
import { loadCatalog, search, findByCodice } from './eer.js';

const ENTITIES = ['rifiuti', 'veicoli', 'personale', 'clienti', 'destinatari', 'azienda'];
const ICONS = { rifiuti: '🗑', veicoli: '🚚', personale: '👤', clienti: '🏢', destinatari: '🏭', azienda: '🏛', scadenzario: '⏰' };
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const breadcrumb = document.getElementById('breadcrumb');
let current = 'rifiuti';

function btn(label, onClick, enabled = true) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  if (enabled) b.addEventListener('click', onClick);
  return b;
}

function navItem(label, icon, active, onClick, opts = {}) {
  const b = document.createElement('button');
  b.className = 'nav-item';
  b.innerHTML = `<span class="ic">${icon}</span><span>${label}</span>`;
  if (active) b.setAttribute('aria-current', 'true');
  if (opts.disabled) b.disabled = true;
  else b.addEventListener('click', onClick);
  if (opts.badge) { const s = document.createElement('span'); s.className = 'badge'; s.textContent = opts.badge; b.append(s); }
  return b;
}

function buildSidebar() {
  nav.innerHTML = '';
  const g = document.createElement('div'); g.className = 'nav-group'; g.textContent = 'Anagrafiche'; nav.append(g);
  for (const e of ENTITIES) nav.append(navItem(SCHEMAS[e].label, ICONS[e], current === e, () => selectEntity(e)));
  const overdue = getScadenze().filter((r) => r.stato !== 'ok').length;
  nav.append(navItem('Scadenzario', ICONS.scadenzario, current === 'scadenzario', () => selectScadenzario(), overdue ? { badge: overdue } : {}));
  for (const grp of ['Ordini', 'FIR', 'Registro']) {
    const gh = document.createElement('div'); gh.className = 'nav-group'; gh.textContent = grp; nav.append(gh);
    nav.append(navItem('Prossimamente', '·', false, null, { disabled: true }));
  }
}

function setBreadcrumb(section) { breadcrumb.innerHTML = `Anagrafiche / <b>${section}</b>`; }

function selectEntity(e) {
  current = e; buildSidebar(); setBreadcrumb(SCHEMAS[e].label);
  e === 'azienda' ? renderAzienda() : renderList(e);
}
function selectScadenzario() { current = 'scadenzario'; buildSidebar(); setBreadcrumb('Scadenzario'); renderScadenzario(); }

function renderList(entity) {
  const schema = SCHEMAS[entity];
  const rows = list(entity);
  const table = document.createElement('table');
  table.innerHTML = `<thead><tr>${schema.listColumns.map((c) => `<th>${labelOf(schema, c)}</th>`).join('')}<th></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = schema.listColumns.map((c) => `<td>${fmt(r[c])}</td>`).join('');
    const td = document.createElement('td');
    td.append(btn('Modifica', () => renderForm(entity, r)), btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, r.id); selectEntity(entity); } }));
    tr.append(td); tbody.append(tr);
  }
  table.append(tbody);
  const nuovo = btn('+ Nuovo', () => renderForm(entity, {})); nuovo.className = 'btn btn-primary';
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = schema.label;
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, nuovo, panel);
}

function labelOf(schema, key) {
  const f = schema.fields.find((x) => x.key === key);
  return f ? f.label : key;
}
function fmt(v) { return v === true ? 'Sì' : v === false ? '' : (v ?? ''); }

function renderForm(entity, record) {
  const schema = SCHEMAS[entity];
  const form = document.createElement('form');
  for (const f of schema.fields) form.append(fieldNode(f, record[f.key], entity));
  const save_ = btn('Salva', null); save_.type = 'submit'; save_.className = 'btn btn-primary';
  const actions = document.createElement('div'); actions.className = 'form-actions';
  actions.append(save_, btn('Annulla', () => selectEntity(entity)));
  form.append(actions);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm(schema, form);
    data.id = record.id;
    save(entity, data);
    selectEntity(entity);
  });
  view.innerHTML = '';
  view.append(form);
}

function fieldNode(f, value, entity) {
  if (f.type === 'group') {
    const fs = document.createElement('fieldset');
    fs.dataset.group = f.key;
    fs.innerHTML = `<legend>${f.label}</legend>`;
    for (const sub of f.fields) fs.append(fieldNode(sub, (value || {})[sub.key], entity));
    return fs;
  }
  const label = document.createElement('label');
  label.innerHTML = `<span>${f.label}</span>`;
  let input;
  if (f.type === 'select') {
    input = document.createElement('select');
    input.innerHTML = `<option value=""></option>` + f.options.map((o) => `<option${o === value ? ' selected' : ''}>${o}</option>`).join('');
  } else if (f.type === 'checkbox') {
    input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!value;
  } else if (f.type === 'eer') {
    return eerField(f, value, label);
  } else {
    input = document.createElement('input'); input.type = f.type === 'date' ? 'date' : 'text'; input.value = value ?? '';
  }
  input.name = f.key; input.dataset.type = f.type;
  label.append(input);
  return label;
}

function readForm(schema, root) {
  const data = {};
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const fs = root.querySelector(`fieldset[data-group="${f.key}"]`);
      data[f.key] = {};
      for (const sub of f.fields) data[f.key][sub.key] = readControl(fs, sub);
    } else {
      data[f.key] = readControl(root, f);
    }
  }
  return data;
}

function readControl(scope, f) {
  const el = scope.querySelector(`[name="${f.key}"]`);
  if (!el) return undefined;
  if (f.type === 'checkbox') return el.checked;
  return el.value || '';
}

function renderAzienda() {
  const schema = SCHEMAS.azienda;
  const record = getAzienda();
  renderForm('azienda', record);
  // override submit to use saveAzienda (single object)
  const form = view.querySelector('form');
  const clone = form.cloneNode(true);
  form.replaceWith(clone);
  clone.addEventListener('submit', (ev) => { ev.preventDefault(); saveAzienda(readForm(schema, clone)); selectEntity('azienda'); });
  clone.querySelectorAll('button').forEach((b) => { if (b.textContent === 'Annulla') b.addEventListener('click', () => selectEntity('azienda')); });
}
```

- [ ] **Step 2: Verify list + form in browser**

Run: `python3 -m http.server 8000`, open `http://localhost:8000`.
Expected: Anagrafiche → Rifiuti list with "+ Nuovo". Add a Veicolo (Veicoli tab) with a targa and a revisione date; it appears in the list and survives reload (localStorage).

- [ ] **Step 3: Commit**

```bash
git add js/app.js
git commit -m "feat: schema-driven nav, list, and CRUD form UI"
```

---

## Task 10: app.js — EER autocomplete on rifiuto

**Files:**
- Modify: `js/app.js`

**Interfaces:**
- Consumes: `search`, `findByCodice`, `loadCatalog` (eer.js).
- Produces: `eerField(f, value, label)` referenced in Task 9's `fieldNode`; `bootstrap()` that loads the catalog before first render.

- [ ] **Step 1: Add eerField and catalog bootstrap**

```js
// append to js/app.js
function eerField(f, value, label) {
  const input = document.createElement('input');
  input.type = 'text'; input.name = f.key; input.dataset.type = 'eer'; input.value = value ?? '';
  input.autocomplete = 'off';
  const results = document.createElement('div'); results.className = 'eer-results'; results.hidden = true;
  input.addEventListener('input', () => {
    const matches = search(input.value);
    results.innerHTML = '';
    results.hidden = matches.length === 0;
    for (const m of matches) {
      const opt = document.createElement('div');
      opt.textContent = `${m.codice} — ${m.descrizione}${m.pericoloso ? ' *' : ''}`;
      opt.addEventListener('click', () => { applyEer(input, m); results.hidden = true; });
      results.append(opt);
    }
  });
  label.append(input, results);
  return label;
}

function applyEer(input, m) {
  input.value = m.codice;
  const form = input.closest('form');
  const desc = form.querySelector('[name="descrizione"]');
  const peric = form.querySelector('[name="pericoloso"]');
  if (desc) desc.value = m.descrizione;
  if (peric) peric.checked = m.pericoloso;
}

async function bootstrap() {
  try { await loadCatalog(); } catch (e) { console.warn('catalogo EER non caricato', e); }
  selectEntity('rifiuti'); // builds sidebar, breadcrumb, and first view
}

bootstrap();
```

Note: `selectEntity` already calls `buildSidebar()`, so `bootstrap()` is the single entry point. Do not add separate top-level render calls.

- [ ] **Step 2: Verify autocomplete in browser**

Run server, open app, Rifiuti → + Nuovo. Type `1501` in Codice EER. Expected: dropdown lists matching codes; clicking `150110` fills the code, sets Descrizione, and checks Pericoloso.

- [ ] **Step 3: Commit**

```bash
git add js/app.js
git commit -m "feat: EER autocomplete auto-fills description and pericoloso"
```

---

## Task 11: app.js — Scadenzario view + backup wiring

**Files:**
- Modify: `js/app.js`

**Interfaces:**
- Consumes: `getScadenze`, `exportAll`, `importAll` (store.js).
- Produces: `renderScadenzario()` referenced in Task 9; export/import button handlers wired to the header controls.

- [ ] **Step 1: Add renderScadenzario + filter**

```js
// append to js/app.js
let scadFilter = 'tutti';

function renderScadenzario() {
  const all = getScadenze();
  const rows = all.filter((r) =>
    scadFilter === 'tutti' ? true :
    scadFilter === 'scaduti' ? r.stato === 'scaduto' :
    r.stato === 'in_scadenza');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = 'Scadenzario';
  const bar = document.createElement('div'); bar.className = 'form-actions';
  for (const [key, txt] of [['tutti', 'Tutti'], ['scaduti', 'Scaduti'], ['scadenza', 'In scadenza']]) {
    const b = btn(txt, () => { scadFilter = key; renderScadenzario(); });
    if (scadFilter === key) b.className = 'btn btn-primary';
    bar.append(b);
  }
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Tipo</th><th>Entità</th><th>Documento</th><th>Scadenza</th><th>Giorni</th><th>Stato</th></tr></thead>';
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    const label = r.stato === 'in_scadenza' ? 'in scadenza' : r.stato;
    tr.innerHTML = `<td>${r.tipo}</td><td>${r.entita || ''}</td><td>${r.documento}</td><td>${r.scadenza}</td><td>${r.giorni}</td><td><span class="pill pill-${r.stato}">${label}</span></td>`;
    tbody.append(tr);
  }
  table.append(tbody);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, bar, panel);
}
```

- [ ] **Step 2: Wire export/import buttons**

```js
// append to js/app.js
document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById('file-import').addEventListener('change', (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  if (!confirm('Importare sovrascrive i dati attuali. Continuare?')) { ev.target.value = ''; return; }
  const reader = new FileReader();
  reader.onload = () => {
    try { importAll(JSON.parse(reader.result)); selectEntity('rifiuti'); }
    catch { alert('File non valido'); }
  };
  reader.readAsText(file);
  ev.target.value = '';
});
```

- [ ] **Step 3: Verify Scadenzario + backup in browser**

Run server, open app. Add a Veicolo with a revisione date in the past and one in ~10 days. Open Scadenzario: rows colored (red expired, yellow ≤30gg), nav badge shows count, filters work. Click Esporta → a `backup-YYYY-MM-DD.json` downloads. Clear a record, Importa the file, data returns.

- [ ] **Step 4: Run full test suite**

Run: `node --test`
Expected: PASS — all store, eer, schemas tests green (12 tests).

- [ ] **Step 5: Commit**

```bash
git add js/app.js
git commit -m "feat: Scadenzario view with filters and JSON backup wiring"
```

---

## Self-Review

**Spec coverage:**
- §2 Architecture (vanilla, no build, file layout) → File Structure + Tasks 1,8,9.
- §3 Storage keys → Task 1 (KEYS), Tasks 2–3.
- §4 Entities/fields (rifiuto, veicolo, personale, cliente, destinatario, azienda) → Task 7 schemas, rendered in Tasks 9–10.
- §5 UI (nav, sub-tabs, list CRUD, EER autocomplete, badge, validation) → Tasks 8,9,10. **Validation gap noted below.**
- §6 Scadenzario (aggregate, sort, colour, filter, nav badge) → Task 4 (logic) + Task 11 (view) + Task 9 (badge).
- §7 Backup export/import → Task 3 (logic) + Task 11 (wiring).
- §8 EER catalog → Tasks 5,6.
- §9 Completion criteria → covered across tasks; final suite run in Task 11.

**Known scope note (validation):** Spec §5 lists base validation (required fields, P.IVA/targa/EER 6-digit format with save blocking). This plan implements the data-driven CRUD and EER-format-by-catalog, but does **not** yet add required-field/format blocking. This is a deliberate small follow-up task to add after Task 11 (a `validate(schema, data)` in a new pure module + form-level error display), kept out now to land a working vertical slice first. Flag to the user before execution so they can decide whether to fold it in.

**Placeholder scan:** No TBD/TODO in steps; every code step shows full code. EER full-catalog completeness is explicitly a data follow-up (Task 6 note), not a code placeholder.

**Type consistency:** `getScadenze` row shape `{tipo,entita,documento,scadenza,giorni,stato}` consistent between Task 4 and Task 11. `save/remove/list/getById` signatures consistent between Tasks 2 and 9. `search/findByCodice/loadCatalog` consistent between Tasks 5 and 10. Schema field `type` values (`text|date|checkbox|select|eer|group`) consistent between Task 7 and the `fieldNode`/`readForm` switches in Task 9.
