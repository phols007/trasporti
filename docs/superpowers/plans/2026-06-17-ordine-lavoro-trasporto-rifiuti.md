# Ordine di Lavoro (Modulo #2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add work-order management to the waste-transport app: order CRUD with multi-source waste lines, linear states with an operator-stamped timeline, and soft (never-blocking) idoneità warnings computed from the Module #1 anagrafiche.

**Architecture:** Extends the existing vanilla-JS / localStorage app. New pure, unit-tested logic modules (`ordini.js` order helpers, `idoneita.js` warning engine) stay DOM-agnostic; a new `ordini-ui.js` owns all order DOM (list, form, Laboratorio-style detail); `store.js` gains `ordini` + `settings` keys; `app.js` activates the ORDINI nav group and delegates. A new `icons.js` replaces the Module #1 emoji nav icons with minimal inline-SVG line icons.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler, no transpiler. Browser loads ES modules directly. `package.json` already has `{ "type": "module" }`.
- New storage keys: `tr_ordini` (array), `tr_settings` (single object). Existing `tr_`-prefix convention.
- Order states are linear: `Bozza → Confermato → In trasporto → Concluso`. Advance/retreat one step at a time.
- Idoneità checks are **warnings only**, never block saving. Levels: `critico` | `attenzione`.
- Timeline events carry the operator name from `tr_settings.operatore` (no login system).
- Order number format: `OL-` + 4-digit zero-padded progressive, max existing + 1.
- Nav/section icons: minimal inline-SVG line icons, `stroke="currentColor"`, `fill="none"`, ~18px — NOT emoji. The Module #1 emoji `ICONS` map in `app.js` is removed.
- Tests run with `node --test`. App served via `python3 -m http.server` (ESM + fetch need http, not `file://`).

---

## File Structure

```
trasporto rifiuti/
├── js/
│   ├── icons.js        # NEW — inline-SVG line-icon map + svg(name) helper (shared)
│   ├── store.js        # MODIFY — add 'ordini' + 'settings' keys; getSettings/saveSettings
│   ├── ordini.js       # NEW — pure order logic: nextNumero, STATI, next/prevStato, isADR, summary
│   ├── idoneita.js     # NEW — pure: getWarnings(ordine, anagrafiche, today) → warning[]
│   ├── ordini-ui.js    # NEW — order views (list, form, detail); the only order DOM file
│   └── app.js          # MODIFY — use icons.js; activate ORDINI nav group; delegate to ordini-ui
└── test/
    ├── store.test.js   # MODIFY — settings helpers
    ├── ordini.test.js  # NEW
    ├── idoneita.test.js# NEW
    └── icons.test.js   # NEW
```

**Responsibilities:** `icons.js`, `ordini.js`, `idoneita.js` are pure (no DOM, no storage) and unit-tested. `ordini-ui.js` is the only DOM consumer for orders; it reads store/eer/ordini/idoneita/icons. `app.js` coordinates navigation only.

Run app: `python3 -m http.server 8000` → `http://localhost:8000`. Run tests: `node --test`.

---

## Task 1: Minimal SVG icons + replace emoji nav icons

**Files:**
- Create: `js/icons.js`
- Create: `test/icons.test.js`
- Modify: `js/app.js` (imports + `ICONS` map + `navItem`/`buildSidebar`)

**Interfaces:**
- Consumes: nothing.
- Produces: `ICONS` (object: name → inner-SVG string), `svg(name, size=18) → string` (full `<svg>` markup with `stroke="currentColor"`). Names: `rifiuti, veicoli, personale, clienti, destinatari, azienda, scadenzario, ordini, nuovo`.

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/icons.test.js`
Expected: FAIL — `Cannot find module '../js/icons.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/icons.js
export const ICONS = {
  rifiuti: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  veicoli: '<path d="M3 13h11V6H3zM14 9h4l3 3v1h-7z"/><circle cx="7" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/>',
  personale: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  clienti: '<path d="M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 11h3a1 1 0 0 1 1 1v9M8 8h2M8 12h2M8 16h2"/>',
  destinatari: '<path d="M3 21V9l6-3v3l6-3v3l6-3v15M7 21v-4h3v4M14 13h2M14 17h2"/>',
  azienda: '<path d="M4 21h16M5 21V10l7-5 7 5v11M9 21v-6h6v6"/>',
  scadenzario: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M12 13l3 2M9 3h6"/>',
  ordini: '<path d="M9 4h6v3H9zM7 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1M9 12h6M9 16h6"/>',
  nuovo: '<path d="M12 5v14M5 12h14"/>',
};

export function svg(name, size = 18) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" `
    + `stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">`
    + `${ICONS[name] || ''}</svg>`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/icons.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Wire icons into app.js (remove emoji)**

In `js/app.js`: add `import { svg } from './icons.js';` to the imports. Replace the emoji map line

```js
const ICONS = { rifiuti: '🗑', veicoli: '🚚', personale: '👤', clienti: '🏢', destinatari: '🏭', azienda: '🏛', scadenzario: '⏰' };
```

with a name map:

```js
const ICON_NAME = { rifiuti: 'rifiuti', veicoli: 'veicoli', personale: 'personale', clienti: 'clienti', destinatari: 'destinatari', azienda: 'azienda', scadenzario: 'scadenzario' };
```

In `navItem`, change the icon span to render an SVG. The current line:

```js
b.innerHTML = `<span class="ic">${icon}</span><span>${label}</span>`;
```

becomes:

```js
b.innerHTML = `<span class="ic-wrap">${icon}</span><span>${label}</span>`;
```

and update the two `navItem(...)` calls in `buildSidebar` to pass SVG markup instead of an emoji:

```js
for (const e of ENTITIES) nav.append(navItem(SCHEMAS[e].label, svg(ICON_NAME[e]), current === e, () => selectEntity(e)));
const overdue = getScadenze().filter((r) => r.stato !== 'ok').length;
nav.append(navItem('Scadenzario', svg('scadenzario'), current === 'scadenzario', () => selectScadenzario(), overdue ? { badge: overdue } : {}));
```

For the disabled placeholder groups, pass an empty icon:

```js
nav.append(navItem('Prossimamente', '', false, null, { disabled: true }));
```

- [ ] **Step 6: Verify in browser**

Run: `python3 -m http.server 8000`, open `http://localhost:8000`.
Expected: sidebar shows thin line icons (no emoji); active item still green; Scadenzario badge intact.

- [ ] **Step 7: Commit**

```bash
git add js/icons.js test/icons.test.js js/app.js
git commit -m "feat: minimal SVG line icons, replace emoji nav icons

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Store — ordini + settings keys

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: existing `read`/`write`, `KEYS`, `list/save/remove/getById`.
- Produces: `KEYS.ordini = 'tr_ordini'`, `KEYS.settings = 'tr_settings'`; `getSettings() → object` (empty object if unset), `saveSettings(obj) → object`. `ordini` reuses the generic `list/save/remove/getById`.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/store.test.js (imports grouped at top with the others)
import { getSettings, saveSettings } from '../js/store.js';

test('ordini uses generic list/save via its key', () => {
  setBackend(memoryBackend());
  const o = save('ordini', { numero: 'OL-0001' });
  assert.ok(o.id);
  assert.equal(list('ordini')[0].numero, 'OL-0001');
});

test('settings is a single object', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getSettings(), {});
  saveSettings({ operatore: 'Mario' });
  assert.equal(getSettings().operatore, 'Mario');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `getSettings is not a function` (and `KEYS.ordini` undefined makes the first test throw).

- [ ] **Step 3: Write the implementation**

In `js/store.js`, add two entries to the `KEYS` object:

```js
  ordini: 'tr_ordini',
  settings: 'tr_settings',
```

Then add the settings helpers (next to `getAzienda`/`saveAzienda`):

```js
export function getSettings() {
  return read(KEYS.settings) || {};
}

export function saveSettings(obj) {
  write(KEYS.settings, obj);
  return obj;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS (existing 10 + 2 new = 12).

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: ordini and settings keys in store

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Order logic module (pure)

**Files:**
- Create: `js/ordini.js`
- Test: `test/ordini.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `STATI = ['Bozza','Confermato','In trasporto','Concluso']`
  - `nextNumero(ordini) → string` (`OL-NNNN`, max existing + 1, `OL-0001` if empty)
  - `nextStato(stato) → string|null`, `prevStato(stato) → string|null`
  - `isADR(ordine) → boolean` (any line `pericoloso`, or with `adr.un`/`adr.classe`)
  - `summary(ordine) → { tipologie, colli }` (line count; sum of numeric `colli`)

- [ ] **Step 1: Write the failing tests**

```js
// test/ordini.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATI, nextNumero, nextStato, prevStato, isADR, summary } from '../js/ordini.js';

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

test('isADR true when a line is pericoloso or has ADR data', () => {
  assert.equal(isADR({ righe: [{ pericoloso: false }] }), false);
  assert.equal(isADR({ righe: [{ pericoloso: true }] }), true);
  assert.equal(isADR({ righe: [{ pericoloso: false, adr: { un: '1203' } }] }), true);
});

test('summary counts lines and sums colli', () => {
  assert.deepEqual(summary({ righe: [{ colli: '4' }, { colli: 2 }] }), { tipologie: 2, colli: 6 });
  assert.deepEqual(summary({}), { tipologie: 0, colli: 0 });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/ordini.test.js`
Expected: FAIL — `Cannot find module '../js/ordini.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/ordini.js
export const STATI = ['Bozza', 'Confermato', 'In trasporto', 'Concluso'];

export function nextNumero(ordini) {
  const nums = (ordini || [])
    .map((o) => parseInt(String(o.numero || '').replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return 'OL-' + String(max + 1).padStart(4, '0');
}

export function nextStato(stato) {
  const i = STATI.indexOf(stato);
  return i >= 0 && i < STATI.length - 1 ? STATI[i + 1] : null;
}

export function prevStato(stato) {
  const i = STATI.indexOf(stato);
  return i > 0 ? STATI[i - 1] : null;
}

export function isADR(ordine) {
  return (ordine.righe || []).some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe)));
}

export function summary(ordine) {
  const righe = ordine.righe || [];
  const colli = righe.reduce((s, r) => s + (Number(r.colli) || 0), 0);
  return { tipologie: righe.length, colli };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/ordini.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: pure order logic (numbering, states, ADR, summary)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: Idoneità warning engine (pure)

**Files:**
- Create: `js/idoneita.js`
- Test: `test/idoneita.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `getWarnings(ordine, anagrafiche, today = new Date()) → Array<{ level, code, msg }>` where
  `anagrafiche = { azienda, veicoli, personale, destinatari }` and `level ∈ 'critico'|'attenzione'`.
  Date fields are ISO `YYYY-MM-DD` (datetime strings are sliced to the date). Checks reference: Albo vs `ordine.dataCreazione`; veicolo scadenze / autista ADR / geoloc vs `ordine.dataOraTrasporto`. Lookups: `veicoli.find(v=>v.id===ordine.veicoloId)`, `personale.find(p=>p.id===ordine.autistaId)`, `destinatari.find(d=>d.id===ordine.destinatario?.rifId)`. `destinatari` `autorizzazioni` is a free-text field (Module #1 schema), so the EER check is a substring match.

- [ ] **Step 1: Write the failing tests**

```js
// test/idoneita.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWarnings } from '../js/idoneita.js';

const today = new Date('2026-06-17T12:00:00');

function codes(w) { return w.map((x) => x.code); }

test('no warnings for a clean non-hazardous order', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301', pericoloso: false }],
    veicoloId: 'v1', autistaId: 'p1', destinatario: { rifId: 'd1' },
  };
  const anagrafiche = {
    azienda: { albo: { scadenza: '2027-01-01' }, rentri: { stato: 'attivo' }, consulenteADR: { nominativo: 'X' } },
    veicoli: [{ id: 'v1', categoriaAlbo: '4', geoloc: false, scadenze: { revisione: '2027-01-01' } }],
    personale: [{ id: 'p1', nominativo: 'A' }],
    destinatari: [{ id: 'd1', autorizzazioni: '200301 R13' }],
  };
  assert.deepEqual(getWarnings(ordine, anagrafiche, today), []);
});

test('hazardous order surfaces consulente, veicolo categoria, autista ADR', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '150110', pericoloso: true }],
    veicoloId: 'v1', autistaId: 'p1', destinatario: { rifId: 'd1' },
  };
  const anagrafiche = {
    azienda: { albo: { scadenza: '2027-01-01' }, rentri: { stato: 'attivo' } }, // no consulenteADR
    veicoli: [{ id: 'v1', categoriaAlbo: '4', scadenze: {} }],                   // not cat 5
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
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }], veicoloId: 'v1' };
  const anagrafiche = { azienda: {}, veicoli: [{ id: 'v1', categoriaAlbo: '4', scadenze: { revisione: '2026-06-10' } }] };
  assert.ok(codes(getWarnings(ordine, anagrafiche, today)).includes('veicolo_scadenza'));
});

test('destinatario without the EER in its authorizations is attenzione', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '150110', pericoloso: false }], destinatario: { rifId: 'd1' } };
  const anagrafiche = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '200301 R13' }] };
  assert.ok(codes(getWarnings(ordine, anagrafiche, today)).includes('destinatario_eer'));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/idoneita.test.js`
Expected: FAIL — `Cannot find module '../js/idoneita.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/idoneita.js
function days(dateStr, today) {
  if (!dateStr) return null;
  const d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}

export function getWarnings(ordine, anagrafiche, today = new Date()) {
  const { azienda = {}, veicoli = [], personale = [], destinatari = [] } = anagrafiche || {};
  const W = [];
  const add = (level, code, msg) => W.push({ level, code, msg });

  const righe = ordine.righe || [];
  const hasPericoloso = righe.some((r) => r.pericoloso);
  const adr = righe.some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe)));
  const refCreaz = new Date((ordine.dataCreazione || '').slice(0, 10) + 'T00:00:00');
  const refTrasp = ordine.dataOraTrasporto ? new Date(String(ordine.dataOraTrasporto).slice(0, 10) + 'T00:00:00') : today;
  const creazRef = ordine.dataCreazione ? refCreaz : today;

  const veicolo = veicoli.find((v) => v.id === ordine.veicoloId);
  const autista = personale.find((p) => p.id === ordine.autistaId);
  const dest = destinatari.find((d) => d.id === (ordine.destinatario && ordine.destinatario.rifId));

  // Albo
  if (azienda.albo && azienda.albo.scadenza) {
    const g = days(azienda.albo.scadenza, creazRef);
    if (g < 0) add('critico', 'albo_scaduto', "Iscrizione Albo scaduta alla data dell'ordine.");
    else if (g <= 30) add('attenzione', 'albo_in_scadenza', `Iscrizione Albo in scadenza (${g} giorni).`);
  }
  // RENTRI
  if (azienda.rentri && azienda.rentri.stato && azienda.rentri.stato.toLowerCase() !== 'attivo') {
    add('attenzione', 'rentri_inattivo', 'Iscrizione RENTRI non attiva.');
  }
  // Veicolo categoria
  if (veicolo && hasPericoloso && veicolo.categoriaAlbo !== '5') {
    add('critico', 'veicolo_categoria', 'Rifiuti pericolosi ma veicolo non in categoria Albo 5.');
  }
  // Veicolo scadenze
  if (veicolo && veicolo.scadenze) {
    for (const [k, lbl] of [['revisione', 'Revisione'], ['assicurazione', 'Assicurazione'], ['adr', 'ADR']]) {
      const g = days(veicolo.scadenze[k], refTrasp);
      if (g !== null && g < 0) add('critico', 'veicolo_scadenza', `${lbl} del veicolo scaduta alla data del trasporto.`);
    }
  }
  // Autista ADR
  if (adr && autista) {
    const lic = autista.patentinoADR;
    const g = lic ? days(lic.scadenza, refTrasp) : null;
    const valido = lic && lic.presente && (g === null || g >= 0);
    if (!valido) add('critico', 'autista_adr', "Trasporto ADR ma patentino ADR dell'autista mancante o scaduto.");
  }
  // Geoloc cat 5 (obbligo dal 30/06/2026)
  if (veicolo && veicolo.categoriaAlbo === '5' && !veicolo.geoloc) {
    const g = days('2026-06-30', refTrasp);
    if (g !== null && g <= 0) add('attenzione', 'geoloc_cat5', 'Veicolo cat. 5 senza geolocalizzazione (obbligo dal 30/06/2026).');
  }
  // Destinatario autorizzato all'EER (autorizzazioni è testo libero in #1)
  if (dest && dest.autorizzazioni) {
    for (const r of righe) {
      if (r.codiceEER && !String(dest.autorizzazioni).includes(r.codiceEER)) {
        add('attenzione', 'destinatario_eer', `Destinatario non autorizzato al codice EER ${r.codiceEER}.`);
        break;
      }
    }
  }
  // Consulente ADR
  if (hasPericoloso && !(azienda.consulenteADR && azienda.consulenteADR.nominativo)) {
    add('attenzione', 'consulente_adr', 'Rifiuti pericolosi ma nessun consulente ADR (DGSA) registrato.');
  }
  return W;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/idoneita.test.js`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add js/idoneita.js test/idoneita.test.js
git commit -m "feat: idoneità warning engine

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: Orders list + detail view, nav activation

**Files:**
- Create: `js/ordini-ui.js`
- Modify: `js/app.js` (activate ORDINI group, delegate)
- Modify: `style.css` (timeline + order detail helpers)

**Interfaces:**
- Consumes: store `list/getById/getAzienda`; ordini `STATI/summary/isADR`; idoneita `getWarnings`; icons `svg`. Reads DOM anchors `#view`, `#breadcrumb`.
- Produces: `showList()`, `showDetail(id)`, `showForm(id)` (form is built in Task 6 — Task 5 ships `showList`/`showDetail` and a `showForm` stub that Task 6 replaces). `app.js` calls `showList()` when the Ordini nav item is selected, `+ Nuovo ordine` calls `showForm(null)`.

- [ ] **Step 1: Add timeline + order CSS**

Append to `style.css`:

```css
/* order detail */
.summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
.summary .k { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
.summary .v { font-size: 1.05rem; margin-top: 0.2rem; }
.title-row { display: flex; align-items: center; gap: 0.75rem; margin: 0 0 0.4rem; }
.title-row h2 { margin: 0; font-size: 1.4rem; }
.ord-meta { color: var(--muted); font-size: 0.9rem; margin: 0 0 1.25rem; }
.stack { display: flex; flex-direction: column; gap: 1.25rem; }
.warn { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.35rem 0; }
.dot { width: 0.7rem; height: 0.7rem; border-radius: 50%; flex: none; margin-top: 0.45rem; }
.dot.critico { background: var(--rosso); } .dot.attenzione { background: var(--giallo); }
.timeline { list-style: none; margin: 0; padding: 0; }
.timeline li { position: relative; padding: 0 0 1.1rem 1.6rem; border-left: 1px solid var(--line); }
.timeline li:last-child { border-left-color: transparent; padding-bottom: 0; }
.timeline li::before { content: ""; position: absolute; left: -7px; top: 2px; width: 13px; height: 13px; border-radius: 50%; background: var(--accent-bg); border: 2px solid var(--accent); }
.timeline li.pending::before { background: var(--bg); border-color: var(--line); }
.timeline .st { font-weight: 600; }
.timeline .pending .st { color: var(--muted); font-weight: 500; }
.timeline .meta { color: var(--muted); font-size: 0.85rem; }
.ord-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 1rem; }
.pill-Bozza { background: var(--panel); color: var(--muted); }
.pill-Confermato { background: var(--accent-bg); color: var(--accent-ink); }
.pill-In.trasporto, .pill-trasporto { background: var(--giallo-bg); color: var(--giallo); }
.pill-Concluso { background: var(--accent-bg); color: var(--accent-ink); }
.linkrow { cursor: pointer; }
.linkrow:hover td { background: var(--hover); }
```

- [ ] **Step 2: Write ordini-ui.js (list + detail + stub form)**

```js
// js/ordini-ui.js
import { list, getById, getAzienda } from './store.js';
import { STATI, summary, isADR } from './ordini.js';
import { getWarnings } from './idoneita.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const statoClass = (s) => 'pill-' + s.replace(/\s+/g, '.');

function anagrafiche() {
  return { azienda: getAzienda(), veicoli: list('veicoli'), personale: list('personale'), destinatari: list('destinatari') };
}

export function showList() {
  crumb().innerHTML = 'Ordini / <b>Elenco</b>';
  const ordini = list('ordini');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = 'Ordini';
  const nuovo = document.createElement('button'); nuovo.className = 'btn btn-primary'; nuovo.textContent = '+ Nuovo ordine';
  nuovo.addEventListener('click', () => showForm(null));
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Numero</th><th>Cliente</th><th>Data</th><th>Righe</th><th>Stato</th></tr></thead>';
  const tb = document.createElement('tbody');
  for (const o of ordini) {
    const tr = document.createElement('tr'); tr.className = 'linkrow';
    const cliente = (o.cliente && o.cliente.denominazione) || '';
    tr.innerHTML = `<td>${esc(o.numero)}</td><td>${esc(cliente)}</td><td>${esc((o.dataCreazione || '').slice(0, 10))}</td>`
      + `<td>${summary(o).tipologie}</td><td><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span></td>`;
    tr.addEventListener('click', () => showDetail(o.id));
    tb.append(tr);
  }
  table.append(tb);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  const v = view(); v.innerHTML = ''; v.append(head, nuovo, panel);
}

export function showDetail(id) {
  const o = getById('ordini', id);
  if (!o) return showList();
  crumb().innerHTML = `Ordini / <b>${esc(o.numero)}</b>`;
  const s = summary(o);
  const warns = getWarnings(o, anagrafiche());
  const v = view(); v.innerHTML = '';

  const titleRow = document.createElement('div'); titleRow.className = 'title-row';
  titleRow.innerHTML = `<h2># ${esc(o.numero)}</h2><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span>`;
  const meta = document.createElement('div'); meta.className = 'ord-meta';
  meta.textContent = `${esc((o.dataOraTrasporto || '').replace('T', ' '))} · Ritiro: ${esc(o.puntoRitiro)} · Operatore: ${esc((o.timeline?.[o.timeline.length - 1] || {}).operatore)}`;

  const stack = document.createElement('div'); stack.className = 'stack';

  const sum = document.createElement('div'); sum.className = 'panel';
  sum.innerHTML = `<div class="summary">`
    + `<div><div class="k">Cliente</div><div class="v">${esc((o.cliente || {}).denominazione)}</div></div>`
    + `<div><div class="k">Righe / Colli</div><div class="v">${s.tipologie} tipologie · ${s.colli} colli</div></div>`
    + `<div><div class="k">Destinatario</div><div class="v">${esc((o.destinatario || {}).denominazione)}</div></div></div>`;

  const righe = document.createElement('div');
  const rh = document.createElement('div'); rh.className = 'section-head'; rh.textContent = `Righe rifiuto · ${s.tipologie} tipologie`;
  const rp = document.createElement('div'); rp.className = 'panel';
  const rt = document.createElement('table');
  rt.innerHTML = '<thead><tr><th>EER</th><th>Descrizione</th><th>Pericoloso</th><th>Stato fisico</th><th>Qtà</th><th>Colli</th><th>Imballaggio</th></tr></thead>';
  const rtb = document.createElement('tbody');
  for (const r of (o.righe || [])) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td>`
      + `<td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td>`
      + `<td>${esc(r.statoFisico)}</td><td>${esc(r.qtaStimata)}</td><td>${esc(r.colli)}</td><td>${esc(r.imballaggio)}</td>`;
    rtb.append(tr);
  }
  rt.append(rtb); rp.append(rt); righe.append(rh, rp);

  const idoneita = document.createElement('div');
  const ih = document.createElement('div'); ih.className = 'section-head'; ih.textContent = 'Idoneità';
  const ip = document.createElement('div'); ip.className = 'panel';
  if (!warns.length) ip.innerHTML = '<div class="warn"><span class="dot" style="background:var(--accent)"></span><span>Nessun rilievo.</span></div>';
  else {
    for (const w of warns) {
      const row = document.createElement('div'); row.className = 'warn';
      row.innerHTML = `<span class="dot ${w.level}"></span><span>${esc(w.msg)}</span>`;
      ip.append(row);
    }
    const note = document.createElement('div'); note.className = 'ord-meta'; note.style.margin = '0.4rem 0 0';
    note.textContent = "I rilievi non bloccano l'ordine: informano l'operatore.";
    ip.append(note);
  }
  idoneita.append(ih, ip);

  const statoBox = document.createElement('div');
  const sh = document.createElement('div'); sh.className = 'section-head'; sh.textContent = "Stato dell'ordine";
  const sp = document.createElement('div'); sp.className = 'panel';
  const ul = document.createElement('ul'); ul.className = 'timeline';
  const reached = new Map((o.timeline || []).map((e) => [e.stato, e]));
  for (const st of STATI) {
    const ev = reached.get(st);
    const li = document.createElement('li');
    if (!ev) li.className = 'pending';
    li.innerHTML = `<div class="st">${st}</div><div class="meta">${ev ? esc(ev.ts.replace('T', ' ')) + ' · ' + esc(ev.operatore) : '— in attesa'}</div>`;
    ul.append(li);
  }
  sp.append(ul);
  statoBox.append(sh, sp);

  stack.append(sum, righe, idoneita, statoBox);
  v.append(titleRow, meta, stack);
}

// replaced by Task 6
export function showForm(id) {
  view().innerHTML = '<div class="panel">Form ordine — in arrivo (Task 6).</div>';
}
```

- [ ] **Step 3: Activate ORDINI group in app.js**

In `js/app.js`: add `import * as ordiniUI from './ordini-ui.js';` and `import { svg } from './icons.js';` (already added in Task 1).

Add `'ordini'` handling. Add a `selectOrdini` function near `selectScadenzario`:

```js
function selectOrdini() { current = 'ordini'; buildSidebar(); ordiniUI.showList(); }
```

In `buildSidebar`, replace the three disabled placeholder groups loop with an active ORDINI group plus the two still-disabled groups:

```js
  const og = document.createElement('div'); og.className = 'nav-group'; og.textContent = 'Ordini'; nav.append(og);
  nav.append(navItem('Ordini', svg('ordini'), current === 'ordini', () => selectOrdini()));
  nav.append(navItem('Nuovo ordine', svg('nuovo'), false, () => { current = 'ordini'; buildSidebar(); ordiniUI.showForm(null); }));
  for (const grp of ['FIR', 'Registro']) {
    const gh = document.createElement('div'); gh.className = 'nav-group'; gh.textContent = grp; nav.append(gh);
    nav.append(navItem('Prossimamente', '', false, null, { disabled: true }));
  }
```

- [ ] **Step 4: Verify in browser**

Run server, open app. Click **Ordini** → empty list with **+ Nuovo ordine**. (No orders yet — that's expected; the form arrives in Task 6.) Confirm `node --test` still green (logic unchanged): `node --test`.

- [ ] **Step 5: Commit**

```bash
git add js/ordini-ui.js js/app.js style.css
git commit -m "feat: orders list and Laboratorio-style detail, ORDINI nav

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: Order form (header + multi-source lines)

**Files:**
- Modify: `js/ordini-ui.js` (replace the `showForm` stub)

**Interfaces:**
- Consumes: store `list/getById/save`; ordini `nextNumero/STATI`; eer `search`; (idoneita via a live re-render of the warnings panel).
- Produces: a working `showForm(id)` that creates/edits an order and saves it via `save('ordini', record)`, then opens its detail. New orders get `numero = nextNumero(list('ordini'))`, `stato = 'Bozza'`, `dataCreazione = new Date().toISOString()`, and an initial timeline event `{ stato:'Bozza', ts, operatore }` (operator from `getSettings().operatore || ''`).

- [ ] **Step 1: Replace showForm with the real form**

Replace the `showForm` stub in `js/ordini-ui.js`. Add `getSettings` and `save` to the store import, and `nextNumero` to the ordini import, and `search` from eer:

```js
// update imports at top of js/ordini-ui.js:
import { list, getById, save, getAzienda, getSettings } from './store.js';
import { STATI, summary, isADR, nextNumero } from './ordini.js';
import { getWarnings } from './idoneita.js';
import { search } from './eer.js';
```

```js
export function showForm(id) {
  const existing = id ? getById('ordini', id) : null;
  const o = existing
    ? JSON.parse(JSON.stringify(existing))
    : { numero: nextNumero(list('ordini')), stato: 'Bozza', cliente: {}, destinatario: {}, righe: [] };
  crumb().innerHTML = `Ordini / <b>${esc(o.numero)}</b>`;

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');

  const field = (label, value, oninput, type = 'text') => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value));
    l.append(i); return l;
  };
  const selectField = (label, value, options, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const s = document.createElement('select');
    s.innerHTML = '<option value=""></option>' + options.map(([val, txt]) => `<option value="${esc(val)}"${val === value ? ' selected' : ''}>${esc(txt)}</option>`).join('');
    s.addEventListener('change', () => oninput(s.value));
    l.append(s); return l;
  };

  const fsHead = document.createElement('fieldset');
  fsHead.innerHTML = '<legend>Ordine</legend>';
  fsHead.append(
    field('Cliente (denominazione)', o.cliente.denominazione, (x) => { o.cliente.denominazione = x; }),
    field('Unità locale', o.cliente.unitaLocale, (x) => { o.cliente.unitaLocale = x; }),
    field('Punto di ritiro', o.puntoRitiro, (x) => { o.puntoRitiro = x; }),
    selectField('Destinatario', o.destinatario.rifId, list('destinatari').map((d) => [d.id, d.denominazione]), (x) => {
      const d = getById('destinatari', x); o.destinatario = { rifId: x, denominazione: d ? d.denominazione : '' };
    }),
    selectField('Veicolo', o.veicoloId, list('veicoli').map((vv) => [vv.id, vv.targa]), (x) => { o.veicoloId = x; renderWarns(); }),
    selectField('Autista', o.autistaId, list('personale').map((p) => [p.id, p.nominativo]), (x) => { o.autistaId = x; renderWarns(); }),
    field('Data/ora trasporto', o.dataOraTrasporto, (x) => { o.dataOraTrasporto = x; renderWarns(); }, 'datetime-local'),
    field('Note', o.note, (x) => { o.note = x; }),
  );

  // righe
  const fsRighe = document.createElement('fieldset');
  fsRighe.innerHTML = '<legend>Righe rifiuto</legend>';
  const righeBox = document.createElement('div');
  function renderRighe() {
    righeBox.innerHTML = '';
    o.righe.forEach((r, idx) => {
      const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.6rem';
      card.innerHTML = `<strong>${esc(r.codiceEER || '—')}</strong> ${esc(r.descrizione || '')} ${r.pericoloso ? '<span class="pill pill-scaduto">pericoloso</span>' : ''}`;
      const qta = field('Qtà stimata', r.qtaStimata, (x) => { r.qtaStimata = x; });
      const colli = field('Colli', r.colli, (x) => { r.colli = x; });
      const imb = field('Imballaggio', r.imballaggio, (x) => { r.imballaggio = x; });
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi riga';
      del.addEventListener('click', () => { o.righe.splice(idx, 1); renderRighe(); renderWarns(); });
      card.append(qta, colli, imb, del);
      righeBox.append(card);
    });
  }
  renderRighe();

  // add from anagrafica
  const addAnag = selectField('Aggiungi da anagrafica Rifiuti', '', list('rifiuti').map((r) => [r.id, `${r.codiceEER} ${r.descrizione || ''}`]), (x) => {
    const r = getById('rifiuti', x); if (!r) return;
    o.righe.push({ source: 'anagrafica', rifiutoId: r.id, codiceEER: r.codiceEER, descrizione: r.descrizione, pericoloso: !!r.pericoloso, statoFisico: r.statoFisico, adr: r.adr || {}, qtaStimata: '', colli: '', imballaggio: '' });
    renderRighe(); renderWarns();
  });

  // add from EER catalogue
  const eerWrap = document.createElement('label'); eerWrap.innerHTML = '<span>Aggiungi da catalogo EER</span>';
  const eerInput = document.createElement('input'); eerInput.type = 'text'; eerInput.autocomplete = 'off';
  const eerRes = document.createElement('div'); eerRes.className = 'eer-results'; eerRes.hidden = true;
  eerInput.addEventListener('input', () => {
    const m = search(eerInput.value); eerRes.innerHTML = ''; eerRes.hidden = m.length === 0;
    for (const e of m) {
      const opt = document.createElement('div'); opt.textContent = `${e.codice} — ${e.descrizione}${e.pericoloso ? ' *' : ''}`;
      opt.addEventListener('click', () => {
        o.righe.push({ source: 'eer', codiceEER: e.codice, descrizione: e.descrizione, pericoloso: !!e.pericoloso, statoFisico: '', adr: {}, qtaStimata: '', colli: '', imballaggio: '' });
        eerInput.value = ''; eerRes.hidden = true; renderRighe(); renderWarns();
      });
      eerRes.append(opt);
    }
  });
  eerWrap.append(eerInput, eerRes);

  fsRighe.append(righeBox, addAnag, eerWrap);

  // live warnings
  const fsWarn = document.createElement('fieldset');
  fsWarn.innerHTML = '<legend>Idoneità</legend>';
  const warnBox = document.createElement('div');
  function renderWarns() {
    const probe = { ...o, dataCreazione: o.dataCreazione || new Date().toISOString() };
    const warns = getWarnings(probe, { azienda: getAzienda(), veicoli: list('veicoli'), personale: list('personale'), destinatari: list('destinatari') });
    warnBox.innerHTML = '';
    if (!warns.length) { warnBox.innerHTML = '<div class="warn"><span class="dot" style="background:var(--accent)"></span><span>Nessun rilievo.</span></div>'; return; }
    for (const w of warns) { const row = document.createElement('div'); row.className = 'warn'; row.innerHTML = `<span class="dot ${w.level}"></span><span>${esc(w.msg)}</span>`; warnBox.append(row); }
  }
  renderWarns();
  fsWarn.append(warnBox);

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const salva = document.createElement('button'); salva.type = 'submit'; salva.className = 'btn btn-primary'; salva.textContent = 'Salva';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.addEventListener('click', () => existing ? showDetail(existing.id) : showList());
  actions.append(salva, annulla);

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!existing) {
      const op = getSettings().operatore || '';
      o.dataCreazione = new Date().toISOString();
      o.timeline = [{ stato: 'Bozza', ts: o.dataCreazione, operatore: op }];
    }
    const saved = save('ordini', o);
    showDetail(saved.id);
  });

  form.append(fsHead, fsRighe, fsWarn, actions);
  v.append(form);
}
```

- [ ] **Step 2: Verify in browser**

Run server, open app, Ordini → + Nuovo ordine. Fill Cliente, pick a Veicolo/Autista (from #1 anagrafiche — add some first via the Anagrafiche tabs if empty), add a line from anagrafica and one from EER (type `1501`), set Qtà/Colli. The Idoneità panel updates live as you pick veicolo/autista/date. Save → detail view shows the order with its lines, warnings, and a Bozza timeline entry. Reload → order persists in the list.

- [ ] **Step 3: Run logic tests (unchanged) + commit**

Run: `node --test`
Expected: PASS (all suites green).

```bash
git add js/ordini-ui.js
git commit -m "feat: order form with multi-source lines and live idoneità

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 7: State transitions, delete, operator setting

**Files:**
- Modify: `js/ordini-ui.js` (state buttons + delete on detail)
- Modify: `js/app.js` (operator setting prompt)

**Interfaces:**
- Consumes: store `save/remove/getSettings/saveSettings`; ordini `nextStato/prevStato`.
- Produces: detail-view buttons that advance/retreat state (appending a timeline event with the operator) and delete the order; an operator-name setting editable from the sidebar user card.

- [ ] **Step 1: Add state-change + delete actions to showDetail**

Add `remove`, `getSettings` to the store import in `ordini-ui.js` (getSettings already added in Task 6; add `remove`). Add `nextStato, prevStato` to the ordini import. At the end of `showDetail`, after `statoBox.append(sh, sp);`, insert an actions row before `stack.append(...)`:

```js
  const actions = document.createElement('div'); actions.className = 'ord-actions';
  const prev = prevStato(o.stato || 'Bozza');
  const next = nextStato(o.stato || 'Bozza');
  if (prev) {
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = `↩ Torna a ${prev}`;
    b.addEventListener('click', () => changeStato(o, prev));
    actions.append(b);
  }
  if (next) {
    const b = document.createElement('button'); b.className = 'btn btn-primary'; b.textContent = `Avanza a ${next} →`;
    b.addEventListener('click', () => changeStato(o, next));
    actions.append(b);
  }
  const edit = document.createElement('button'); edit.className = 'btn'; edit.textContent = 'Modifica';
  edit.addEventListener('click', () => showForm(o.id));
  const del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Elimina';
  del.addEventListener('click', () => { if (confirm('Eliminare ordine?')) { remove('ordini', o.id); showList(); } });
  actions.append(edit, del);
  sp.append(actions);
```

Add the `changeStato` helper near the top-level functions:

```js
function changeStato(o, stato) {
  const op = getSettings().operatore || '';
  o.stato = stato;
  o.timeline = (o.timeline || []).concat({ stato, ts: new Date().toISOString(), operatore: op });
  save('ordini', o);
  showDetail(o.id);
}
```

Update the import line:

```js
import { list, getById, save, remove, getAzienda, getSettings } from './store.js';
import { STATI, summary, isADR, nextNumero, nextStato, prevStato } from './ordini.js';
```

- [ ] **Step 2: Operator setting in app.js**

In `js/app.js`, after `bootstrap()` wiring, make the sidebar user card editable. Add `getSettings, saveSettings` to the store import. After the DOM is first built (inside `bootstrap`, after `selectEntity('rifiuti')`), attach a click handler to the user card:

```js
  const userbar = document.querySelector('.userbar');
  if (userbar) {
    const nameEl = userbar.querySelector('strong');
    nameEl.textContent = getSettings().operatore || 'Operatore';
    userbar.style.cursor = 'pointer';
    userbar.title = 'Imposta nome operatore';
    userbar.addEventListener('click', () => {
      const v = prompt('Nome operatore (usato nello storico ordini):', getSettings().operatore || '');
      if (v !== null) { saveSettings({ ...getSettings(), operatore: v }); nameEl.textContent = v || 'Operatore'; }
    });
  }
```

Update the import:

```js
import { list, save, remove, getAzienda, saveAzienda, exportAll, importAll, getScadenze, getSettings, saveSettings } from './store.js';
```

- [ ] **Step 3: Verify in browser**

Run server. Click the user card (bottom-left) → set operator "Mario". Open an order → **Avanza a Confermato** appends a timeline entry stamped "Mario" with the current time; **Torna a Bozza** steps back; **Elimina** removes it after confirm. Reload → state and timeline persist.

- [ ] **Step 4: Run full suite + commit**

Run: `node --test`
Expected: PASS (icons 3 + store 12 + ordini 4 + idoneita 5 + eer 5 + schemas 3 = 32).

```bash
git add js/ordini-ui.js js/app.js
git commit -m "feat: order state transitions, delete, operator setting

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §1 decisions (warnings-only, states+timeline, operator from settings, both line sources) → Tasks 4, 5/7, 7, 6.
- §2 architecture / file split (icons/ordini/idoneita/ordini-ui pure vs DOM) → Tasks 1, 3, 4, 5.
- §3 storage (`tr_ordini`, `tr_settings`) → Task 2.
- §4 order record shape (numero, cliente, righe, veicoloId, autistaId, timeline, derived flags) → Tasks 3 (logic) + 6 (form builds the record).
- §5 states + timeline (linear, operator-stamped, pills, vertical timeline) → Tasks 3, 5, 7.
- §6 lines from anagrafica + EER → Task 6.
- §7 idoneità table (all 9 codes, levels, skip-when-unassigned, substring destinatario) → Task 4.
- §8 UI (nav ORDINI, list, form, Laboratorio detail) → Tasks 5, 6, 7.
- §9 icons retrofit → Task 1.
- §10 completion criteria → covered; final suite asserted in Task 7.

**Placeholder scan:** No TBD/TODO. The Task 5 `showForm` stub is explicitly replaced in Task 6 (named, with full code in Task 6) — not a placeholder left in the final code.

**Type consistency:** warning shape `{level,code,msg}` consistent (Tasks 4, 5, 6). `summary` returns `{tipologie,colli}` (Tasks 3, 5). `STATI`/`nextStato`/`prevStato` used consistently (Tasks 3, 5, 7). Order record keys (`cliente.denominazione`, `destinatario.rifId/denominazione`, `righe[].codiceEER/pericoloso/colli`, `timeline[].{stato,ts,operatore}`) consistent between the form that writes them (Task 6) and the detail/idoneità that read them (Tasks 4, 5). `getSettings/saveSettings` consistent (Tasks 2, 6, 7). Icon `svg(name)` consistent (Tasks 1, 5).

**Note on a #1 coupling (carried forward):** `destinatari.autorizzazioni` is a free-text field in the Module #1 schema, so the `destinatario_eer` check (Task 4) is a substring match, documented in §7 and the Task 4 interface. If a future module structures authorizations as `[{EER,operazioneRD}]`, update both the schema and this check together.
