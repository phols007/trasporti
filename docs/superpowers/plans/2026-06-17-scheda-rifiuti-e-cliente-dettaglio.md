# Scheda Rifiuti + Dettaglio Cliente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the Rifiuti anagrafica (auto-pericoloso from EER, save-blocking validation, multi-select HP, characterization fields, grouped UX) and add a hover popover + click-through read-only detail to the Clienti list.

**Architecture:** Extends the existing vanilla-JS / localStorage app. A new pure `validate.js` (unit-tested) backs save-blocking validation. `schemas.js` gains a `multiselect` field type, a `readonly` flag, `required` flags, and a `caratterizzazione` group on Rifiuti. The schema-driven form renderer in `app.js` learns to render `multiselect`/`readonly` and to validate on submit. A new generic `renderDetail(entity, record)` plus a Clienti-only row popover round out the UI.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. Browser loads ES modules directly. `package.json` already has `{ "type": "module" }`.
- `multiselect` field values are stored as an **array** of selected option strings. Reading a non-array legacy value treats it as a single selection.
- Rifiuto `pericoloso` is **derived and read-only**: set from the EER catalogue, never hand-toggled.
- Validation **blocks save**: a field with `required: true` must be non-empty; a `type: 'eer'` field must match `/^\d{6}$/`.
- The popover and detail view are wired for **Clienti only**; `renderDetail` itself is generic (schema-driven) for future reuse.
- No `#000`/`#fff`; reuse existing CSS tokens. Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
trasporto rifiuti/
├── js/
│   ├── validate.js     # NEW — pure: validate(schema, record) → errors[]
│   ├── schemas.js      # MODIFY — Rifiuti: multiselect HP, readonly pericoloso, required, caratterizzazione group
│   ├── app.js          # MODIFY — render multiselect/readonly, validate on submit, renderDetail, Clienti popover
│   └── ...
├── data/demo.json      # MODIFY — Rifiuti hp → arrays, optional caratterizzazione
├── style.css           # MODIFY — multiselect, form errors, popover
└── test/
    ├── validate.test.js# NEW
    └── schemas.test.js # MODIFY — assert HP multiselect + required flags
```

Run app: `python3 -m http.server 8000` → `http://localhost:8000`. Run tests: `node --test`.

---

## Task 1: Validation module (pure)

**Files:**
- Create: `js/validate.js`
- Test: `test/validate.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `validate(schema, record) → Array<{ key, msg }>`. Empty array = valid. Rules: top-level field with `required: true` is invalid when its value is `undefined`/`null`/`''`/empty array; a field with `type: 'eer'` is invalid when its value is non-empty and not `/^\d{6}$/`. Group fields are not recursed (group sub-fields are optional in these schemas).

- [ ] **Step 1: Write the failing tests**

```js
// test/validate.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../js/validate.js';

const schema = {
  fields: [
    { key: 'codiceEER', label: 'Codice EER', type: 'eer', required: true },
    { key: 'descrizione', label: 'Descrizione', type: 'text', required: true },
    { key: 'hp', label: 'HP', type: 'multiselect' },
  ],
};

test('required empty fields are reported', () => {
  const errs = validate(schema, { codiceEER: '', descrizione: '' });
  assert.equal(errs.length, 2);
  assert.ok(errs.some((e) => e.key === 'codiceEER'));
  assert.ok(errs.some((e) => e.key === 'descrizione'));
});

test('eer must be exactly 6 digits', () => {
  const errs = validate(schema, { codiceEER: '1501', descrizione: 'x' });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'codiceEER');
});

test('valid record yields no errors', () => {
  assert.deepEqual(validate(schema, { codiceEER: '150110', descrizione: 'x', hp: [] }), []);
});

test('empty array counts as empty for required', () => {
  const s = { fields: [{ key: 'hp', label: 'HP', type: 'multiselect', required: true }] };
  assert.equal(validate(s, { hp: [] }).length, 1);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/validate.test.js`
Expected: FAIL — `Cannot find module '../js/validate.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/validate.js
export function validate(schema, record) {
  const errors = [];
  for (const f of schema.fields) {
    if (f.type === 'group') continue;
    const v = record[f.key];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (f.required && empty) errors.push({ key: f.key, msg: `${f.label} obbligatorio` });
    if (f.type === 'eer' && v && !/^\d{6}$/.test(String(v))) {
      errors.push({ key: f.key, msg: `${f.label} deve essere di 6 cifre` });
    }
  }
  return errors;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/validate.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add js/validate.js test/validate.test.js
git commit -m "feat: pure schema validation module

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Rifiuti schema upgrade + demo

**Files:**
- Modify: `js/schemas.js` (rifiuti fields)
- Modify: `test/schemas.test.js`
- Modify: `data/demo.json` (rifiuti `hp` → arrays)

**Interfaces:**
- Consumes: nothing.
- Produces: updated `SCHEMAS.rifiuti` with `codiceEER`/`descrizione` `required: true`, `pericoloso` `readonly: true`, `hp` `type: 'multiselect'`, and a new `caratterizzazione` group. New field types relied on by Task 3: `multiselect` and the `readonly` flag.

- [ ] **Step 1: Write the failing test additions**

```js
// append to test/schemas.test.js
test('rifiuti HP is multiselect and key fields are required', () => {
  const r = SCHEMAS.rifiuti;
  const hp = r.fields.find((f) => f.key === 'hp');
  assert.equal(hp.type, 'multiselect');
  assert.ok(Array.isArray(hp.options) && hp.options.length === 15);
  assert.equal(r.fields.find((f) => f.key === 'codiceEER').required, true);
  assert.equal(r.fields.find((f) => f.key === 'descrizione').required, true);
  assert.equal(r.fields.find((f) => f.key === 'pericoloso').readonly, true);
  assert.ok(r.fields.find((f) => f.key === 'caratterizzazione' && f.type === 'group'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/schemas.test.js`
Expected: FAIL — `hp.type` is `'select'`, `required`/`readonly` undefined.

- [ ] **Step 3: Update the rifiuti schema**

In `js/schemas.js`, replace the entire `rifiuti.fields` array with:

```js
    fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer', required: true },
      { key: 'descrizione', label: 'Descrizione', type: 'text', required: true },
      { key: 'pericoloso', label: 'Pericoloso', type: 'checkbox', readonly: true },
      { key: 'statoFisico', label: 'Stato fisico', type: 'select',
        options: ['solido', 'fangoso palabile', 'liquido', 'polverulento', 'vischioso', 'gassoso'] },
      { key: 'hp', label: 'Caratteristiche HP', type: 'multiselect', options: [
        'HP1 - Esplosivo', 'HP2 - Comburente', 'HP3 - Infiammabile', 'HP4 - Irritante',
        'HP5 - Tossicità specifica per organi bersaglio', 'HP6 - Tossicità acuta', 'HP7 - Cancerogeno',
        'HP8 - Corrosivo', 'HP9 - Infettivo', 'HP10 - Tossico per la riproduzione', 'HP11 - Mutageno',
        'HP12 - Liberazione di gas a tossicità acuta', 'HP13 - Sensibilizzante', 'HP14 - Ecotossico',
        'HP15 - Capace di produrre un’altra sostanza pericolosa' ] },
      { key: 'schedaAnalisi', label: 'Scheda/analisi (voci a specchio)', type: 'text' },
      { key: 'operazioneRD', label: 'Operazione R/D', type: 'select', options: [
        'R1 - Utilizzo come combustibile', 'R2 - Rigenerazione solventi', 'R3 - Riciclo sostanze organiche',
        'R4 - Riciclo metalli e composti', 'R5 - Riciclo altre sostanze inorganiche', 'R6 - Rigenerazione acidi o basi',
        'R7 - Recupero prodotti disinquinanti', 'R8 - Recupero catalizzatori', 'R9 - Rigenerazione oli',
        'R10 - Spandimento sul suolo', 'R11 - Utilizzo rifiuti da R1-R10', 'R12 - Scambio per operazioni R1-R11',
        'R13 - Messa in riserva', 'D1 - Deposito sul o nel suolo', 'D2 - Trattamento in ambiente terrestre',
        'D3 - Iniezione in profondità', 'D4 - Lagunaggio', 'D5 - Messa in discarica',
        'D6 - Scarico in corpi idrici', 'D7 - Scarico in mare', 'D8 - Trattamento biologico',
        'D9 - Trattamento fisico-chimico', 'D10 - Incenerimento a terra', 'D11 - Incenerimento in mare',
        'D12 - Deposito permanente', 'D13 - Raggruppamento preliminare', 'D14 - Ricondizionamento preliminare',
        'D15 - Deposito preliminare' ] },
      { key: 'caratterizzazione', label: 'Caratterizzazione', type: 'group', fields: [
        { key: 'provenienza', label: 'Provenienza / processo', type: 'text' },
        { key: 'unitaMisura', label: 'Unità di misura', type: 'select', options: ['kg', 't', 'l', 'mc', 'n. colli'] },
        { key: 'dataAnalisi', label: 'Data analisi', type: 'date' },
        { key: 'nRapporto', label: 'N. rapporto di prova', type: 'text' },
        { key: 'aSpecchio', label: 'Voce a specchio', type: 'checkbox' },
      ] },
      { key: 'adr', label: 'ADR', type: 'group', fields: [
        { key: 'un', label: 'Numero UN', type: 'text' },
        { key: 'classe', label: 'Classe', type: 'select', options: [
          '1 - Materie esplosive', '2 - Gas', '3 - Liquidi infiammabili', '4.1 - Solidi infiammabili',
          '4.2 - Materie soggette ad accensione spontanea', '4.3 - Materie che a contatto con acqua emettono gas infiammabili',
          '5.1 - Materie comburenti', '5.2 - Perossidi organici', '6.1 - Materie tossiche', '6.2 - Materie infettanti',
          '7 - Materie radioattive', '8 - Materie corrosive', '9 - Materie e oggetti pericolosi diversi' ] },
        { key: 'gruppoImballaggio', label: 'Gruppo imballaggio', type: 'select', options: [
          'I - Pericolo elevato', 'II - Pericolo medio', 'III - Pericolo basso' ] },
        { key: 'esente11336', label: 'Esente 1.1.3.6', type: 'checkbox' },
      ] },
    ],
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/schemas.test.js`
Expected: PASS (existing 3 + new = 4).

- [ ] **Step 5: Update demo rifiuti `hp` to arrays**

In `data/demo.json`, change the two hazardous rifiuti `hp` values from strings to single-element arrays:
- `r1`: `"hp": "HP14 - Ecotossico"` → `"hp": ["HP14 - Ecotossico"]`
- `r3`: `"hp": "HP8 - Corrosivo"` → `"hp": ["HP8 - Corrosivo"]`

- [ ] **Step 6: Validate demo + commit**

```bash
node -e "require('./data/demo.json'); console.log('demo ok')"
git add js/schemas.js test/schemas.test.js data/demo.json
git commit -m "feat: Rifiuti schema with multiselect HP, validation flags, caratterizzazione

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Renderer — multiselect, readonly, save-blocking validation

**Files:**
- Modify: `js/app.js` (imports, `fieldNode`, `readControl`, `renderForm` submit)
- Modify: `style.css` (multiselect + error styles)

**Interfaces:**
- Consumes: `validate` (validate.js); `SCHEMAS` field types `multiselect` and `readonly` flag.
- Produces: form renders `multiselect` (checkbox group) and disables `readonly` inputs; submit runs `validate` and blocks on errors, showing messages.

- [ ] **Step 1: Import validate**

In `js/app.js`, add to the imports:

```js
import { validate } from './validate.js';
```

- [ ] **Step 2: Render multiselect + readonly in fieldNode**

In `fieldNode`, add a `multiselect` branch and a `readonly` disable. Locate the existing select/checkbox/eer/else chain. Add, before the final `else`:

```js
  } else if (f.type === 'multiselect') {
    const arr = Array.isArray(value) ? value : (value ? [value] : []);
    const box = document.createElement('div');
    box.className = 'multiselect'; box.dataset.name = f.key;
    for (const o of f.options) {
      const opt = document.createElement('label'); opt.className = 'ms-opt';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = o; cb.checked = arr.includes(o);
      opt.append(cb, document.createTextNode(' ' + o));
      box.append(opt);
    }
    label.append(box);
    return label;
```

Then, where the non-multiselect input is finalized (the `label.append(input)` path), disable readonly fields. After `input.name = f.key; input.dataset.type = f.type;` add:

```js
  if (f.readonly) input.disabled = true;
```

- [ ] **Step 3: Read multiselect in readControl**

In `readControl(scope, f)`, handle multiselect first:

```js
function readControl(scope, f) {
  if (f.type === 'multiselect') {
    const box = scope.querySelector(`[data-name="${f.key}"]`);
    return box ? [...box.querySelectorAll('input:checked')].map((c) => c.value) : [];
  }
  const el = scope.querySelector(`[name="${f.key}"]`);
  if (!el) return undefined;
  if (f.type === 'checkbox') return el.checked;
  return el.value || '';
}
```

- [ ] **Step 4: Validate on submit (block + show errors)**

In `renderForm`, replace the submit handler with one that validates:

```js
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm(schema, form);
    data.id = record.id;
    const errors = validate(schema, data);
    const old = form.querySelector('.form-errors');
    if (old) old.remove();
    if (errors.length) {
      const box = document.createElement('div'); box.className = 'form-errors';
      box.innerHTML = errors.map((e) => `<div>• ${e.msg}</div>`).join('');
      form.prepend(box);
      box.scrollIntoView({ block: 'nearest' });
      return;
    }
    save(entity, data);
    selectEntity(entity);
  });
```

- [ ] **Step 5: Add multiselect + error CSS**

Append to `style.css`:

```css
.multiselect { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; border: 1px solid var(--line); border-radius: 10px; padding: 0.5rem 0.7rem; }
.ms-opt { display: flex; align-items: center; gap: 0.3rem; margin: 0; font-size: 0.9rem; }
.ms-opt input { width: auto; }
.form-errors { background: var(--rosso-bg); color: var(--rosso); border-radius: 10px; padding: 0.6rem 0.9rem; margin-bottom: 1rem; font-size: 0.9rem; }
input:disabled { background: var(--panel); color: var(--muted); }
```

- [ ] **Step 6: Verify in browser**

Run: `python3 -m http.server 8000`, open `http://localhost:8000`. Rifiuti → + Nuovo → Salva with empty fields: a red error box lists "Codice EER obbligatorio" / "Descrizione obbligatorio" and save is blocked. Type EER `1501` → error "di 6 cifre". Pick EER `150110` from autocomplete → Pericoloso checks itself and is disabled (not clickable). Caratteristiche HP shows a checkbox group; tick HP4 + HP14, save, reopen → both stay ticked. Confirm `node --test` green.

- [ ] **Step 7: Commit**

```bash
git add js/app.js style.css
git commit -m "feat: multiselect + readonly fields and save-blocking validation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: Cliente detail view + hover popover

**Files:**
- Modify: `js/app.js` (`renderDetail`, `renderList` Clienti special-case, popover helpers)
- Modify: `style.css` (popover)

**Interfaces:**
- Consumes: `SCHEMAS`, `getById`, `remove`, `renderForm`, `selectEntity`, `setBreadcrumb`.
- Produces: `renderDetail(entity, record)` (generic read-only view) and Clienti rows that open it on click and show a popover on hover.

- [ ] **Step 1: Add a read-only value formatter + renderDetail**

In `js/app.js`, add:

```js
function displayValue(f, value) {
  if (f.type === 'checkbox') return value ? 'Sì' : 'No';
  if (f.type === 'multiselect') return Array.isArray(value) ? value.join(', ') : (value || '—');
  return (value ?? '') === '' ? '—' : value;
}

function renderDetail(entity, record) {
  const schema = SCHEMAS[entity];
  // NOTE: in app.js `view` and `breadcrumb` are element constants (document.getElementById), NOT functions.
  breadcrumb.innerHTML = `Anagrafiche / ${schema.label} / <b>${record.denominazione || ''}</b>`;
  const titleRow = document.createElement('div'); titleRow.className = 'title-row';
  titleRow.innerHTML = `<h2>${record.denominazione || schema.label}</h2>`;
  const panel = document.createElement('div'); panel.className = 'panel';
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const fs = document.createElement('div');
      fs.innerHTML = `<div class="section-head">${f.label}</div>`;
      for (const sub of f.fields) {
        const row = document.createElement('div');
        row.innerHTML = `<span style="color:var(--muted)">${sub.label}:</span> ${displayValue(sub, (record[f.key] || {})[sub.key])}`;
        fs.append(row);
      }
      panel.append(fs);
    } else {
      const row = document.createElement('div'); row.style.margin = '0.3rem 0';
      row.innerHTML = `<span style="color:var(--muted)">${f.label}:</span> ${displayValue(f, record[f.key])}`;
      panel.append(row);
    }
  }
  const actions = document.createElement('div'); actions.className = 'form-actions';
  const edit = btn('Modifica', () => renderForm(entity, record)); edit.className = 'btn btn-primary';
  const del = btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, record.id); selectEntity(entity); } });
  actions.append(edit, del);
  view.innerHTML = '';
  view.append(titleRow, panel, actions);
}
```

Note: `view`, `breadcrumb`, `btn`, `renderForm`, `selectEntity`, `remove`, `getById`, `SCHEMAS` already exist in `app.js`. `view` and `breadcrumb` are element constants (`document.getElementById(...)`), used directly (no call parentheses). `.title-row` CSS exists from Module #2.

- [ ] **Step 2: Make Clienti rows clickable + popover in renderList**

In `renderList`, after building each `tr`, special-case `clienti`. Find the row-construction loop and add, for `entity === 'clienti'`, the linkrow behaviour. Replace the per-row block so it reads:

```js
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = schema.listColumns.map((c) => `<td>${fmt(r[c])}</td>`).join('');
    const td = document.createElement('td');
    td.append(btn('Modifica', () => renderForm(entity, r)), btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, r.id); selectEntity(entity); } }));
    tr.append(td);
    if (entity === 'clienti') {
      tr.classList.add('linkrow');
      tr.addEventListener('click', (ev) => { if (ev.target.tagName !== 'BUTTON') renderDetail('clienti', r); });
      tr.addEventListener('mouseenter', () => showPopover(tr, r));
      tr.addEventListener('mouseleave', hidePopover);
    }
    tbody.append(tr);
  }
```

- [ ] **Step 3: Add popover helpers**

In `js/app.js`, add:

```js
let popoverEl = null;
function showPopover(anchor, r) {
  hidePopover();
  popoverEl = document.createElement('div');
  popoverEl.className = 'popover';
  popoverEl.innerHTML = `<strong>${r.denominazione || ''}</strong>`
    + `<div>P.IVA/C.F.: ${r.pivaCf || '—'}</div>`
    + `<div>${r.indirizzo || '—'}</div>`
    + `<div>${r.contatti || '—'}</div>`;
  document.body.append(popoverEl);
  const rect = anchor.getBoundingClientRect();
  popoverEl.style.top = `${window.scrollY + rect.bottom + 4}px`;
  popoverEl.style.left = `${window.scrollX + rect.left + 24}px`;
}
function hidePopover() { if (popoverEl) { popoverEl.remove(); popoverEl = null; } }
```

- [ ] **Step 4: Add popover CSS**

Append to `style.css`:

```css
.popover { position: absolute; z-index: 50; background: var(--bg); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: 0 6px 24px rgba(0,0,0,0.08); padding: 0.7rem 0.9rem; font-size: 0.88rem; max-width: 22rem; pointer-events: none; }
.popover strong { display: block; margin-bottom: 0.25rem; }
.popover div { color: var(--muted); }
```

- [ ] **Step 5: Verify in browser**

Run server, open app, Clienti tab. Hover a row → popover appears with denominazione/P.IVA/indirizzo/contatti, disappears on leave. Click a row (not on the buttons) → detail view with all fields + Modifica/Elimina; Modifica opens the form, Elimina removes after confirm. Other anagrafiche (Veicoli, Rifiuti) still behave as before (no popover, inline buttons). Confirm `node --test` green.

- [ ] **Step 6: Commit**

```bash
git add js/app.js style.css
git commit -m "feat: Clienti hover popover and click-through detail view

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage (A — scheda rifiuti):**
- §2 auto-pericoloso + validation → Task 2 (`readonly` flag), Task 3 (disable + applyEer already sets pericoloso; validate on submit), Task 1 (`validate.js`).
- §3 HP multiselect → Task 2 (schema), Task 3 (render/read).
- §4 caratterizzazione group → Task 2.
- §5 UX grouping → Task 2 (caratterizzazione + adr groups; identification fields flat).
- §6 renderer impacts → Task 3.
- §7 demo/legacy → Task 2 (hp arrays; non-array legacy read handled in Task 3 `Array.isArray(value) ? ... : value ? [value] : []`).

**Spec coverage (C — cliente detail):**
- §2 detail view → Task 4 `renderDetail`.
- §3 popover → Task 4 `showPopover`/`hidePopover`.
- §4 UI impacts (linkrow, generic detail, css) → Task 4.

**Placeholder scan:** No TBD/TODO; every code step shows full code. The `applyEer` already-sets-pericoloso behavior is existing code (Module #1 Task 10); Task 3 only adds the disable, so pericoloso is set by EER selection and not hand-editable — consistent with spec §2.

**Type consistency:** `validate(schema, record) → [{key,msg}]` consistent (Tasks 1, 3). `multiselect` stored as array, read as array (Tasks 2, 3). `readonly` flag set in schema (Task 2), consumed in `fieldNode` (Task 3). `renderDetail(entity, record)` defined and called with `'clienti'` (Task 4). `displayValue(f, value)` handles every field type used by the Clienti schema (text/checkbox; no multiselect/group on clienti, but generic for reuse).

**Note:** Clienti has no `required` fields in its schema, so validation does not change Clienti save behavior — only Rifiuti gains blocking. This matches the specs (validation is general but only Rifiuti declares `required`).
