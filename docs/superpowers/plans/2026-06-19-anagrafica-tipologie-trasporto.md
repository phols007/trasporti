# Anagrafica Trasporti — Tipologie (G) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `tipologie` catalog (transport service types) shown under a "Trasporti" nav folder split into two macro-categories (Rifiuti, Trasporti), and reference a tipologia optionally from a work order.

**Architecture:** Adds a schema-driven `tipologie` entity (store key + schema). `app.js` gets a "Trasporti" nav folder with two items that render a category-filtered tipologie list (reusing the generic form for create/edit). `ordini-ui.js` adds an optional "Tipologia" select to the order form and a detail row.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- New storage key `tr_tipologie`. Entity `tipologie` reuses the generic CRUD (`list/getById/save/remove`).
- Tipologia fields: `nome` (required), `categoria` (select `rifiuti`|`trasporto`), `descrizione`, `tariffaBase`, `modalita` (select `a viaggio`|`a km`|`a peso`), `requisiti`, `attivo` (checkbox).
- The "Trasporti" folder filters the same `tipologie` entity by categoria — it is NOT in `ENTITIES` (does not appear under Anagrafiche).
- Order gets optional `tipologiaId`; no automatic preset of order categoria/tariffa.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── store.js     # MODIFY — KEYS.tipologie
├── schemas.js   # MODIFY — SCHEMAS.tipologie
├── app.js       # MODIFY — Trasporti nav folder + renderTipologie(categoria); renderForm returns to filtered view for tipologie
├── icons.js     # MODIFY — tipologie icon
└── ordini-ui.js # MODIFY — order form Tipologia select + detail row
data/demo.json   # MODIFY — tr_tipologie + tipologiaId on a couple of orders
test/
├── store.test.js   # MODIFY — tipologie key
└── schemas.test.js # MODIFY — tipologie schema
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: store key + schema for tipologie

**Files:**
- Modify: `js/store.js`
- Modify: `js/schemas.js`
- Test: `test/store.test.js`, `test/schemas.test.js`

**Interfaces:**
- Produces: `KEYS.tipologie = 'tr_tipologie'`; `SCHEMAS.tipologie` (label 'Trasporti', the fields above).

- [ ] **Step 1: Write failing tests**

```js
// append to test/store.test.js
test('tipologie uses generic CRUD', () => {
  setBackend(memoryBackend());
  const t = save('tipologie', { nome: 'Pallet', categoria: 'trasporto' });
  assert.equal(list('tipologie')[0].nome, 'Pallet');
  assert.equal(getById('tipologie', t.id).categoria, 'trasporto');
});
```

```js
// append to test/schemas.test.js
test('tipologie schema has nome required + categoria select', () => {
  const s = SCHEMAS.tipologie;
  assert.ok(s);
  assert.equal(s.fields.find((f) => f.key === 'nome').required, true);
  const cat = s.fields.find((f) => f.key === 'categoria');
  assert.deepEqual(cat.options, ['rifiuti', 'trasporto']);
  assert.ok(s.fields.find((f) => f.key === 'attivo' && f.type === 'checkbox'));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js test/schemas.test.js`
Expected: FAIL — `KEYS.tipologie` undefined / `SCHEMAS.tipologie` undefined.

- [ ] **Step 3: Add the key + schema**

In `js/store.js` `KEYS`, add:

```js
  tipologie: 'tr_tipologie',
```

In `js/schemas.js`, add a `tipologie` entry to `SCHEMAS`:

```js
  tipologie: {
    label: 'Trasporti',
    listColumns: ['nome', 'tariffaBase'],
    fields: [
      { key: 'nome', label: 'Nome', type: 'text', required: true },
      { key: 'categoria', label: 'Categoria', type: 'select', options: ['rifiuti', 'trasporto'] },
      { key: 'descrizione', label: 'Descrizione', type: 'text' },
      { key: 'tariffaBase', label: 'Tariffa base', type: 'text' },
      { key: 'modalita', label: 'Modalità', type: 'select', options: ['a viaggio', 'a km', 'a peso'] },
      { key: 'requisiti', label: 'Requisiti (ADR, cat. Albo, dotazioni)', type: 'text' },
      { key: 'attivo', label: 'Attivo', type: 'checkbox' },
    ],
  },
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js test/schemas.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/store.js js/schemas.js test/store.test.js test/schemas.test.js
git commit -m "feat: tipologie entity (store key + schema)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Trasporti nav folder + filtered tipologie views

**Files:**
- Modify: `js/app.js`
- Modify: `js/icons.js`

**Interfaces:**
- Consumes: `SCHEMAS`, `list`, `remove`, `renderForm`, `btn`, `fmt`, `labelOf`, `view`, `breadcrumb`, `buildSidebar`, `appendFolder`, `navItem`, `svg`.
- Produces: `renderTipologie(categoria)` renders the category-filtered tipologie list; "+ Nuovo" opens `renderForm('tipologie', { categoria })`; `renderForm` returns to `renderTipologie(categoria)` after save/cancel for the tipologie entity.

- [ ] **Step 1: Add a tipologie icon**

In `js/icons.js`, add to `ICONS`:

```js
  tipologie: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
```

- [ ] **Step 2: Add the Trasporti nav folder**

In `js/app.js` `buildSidebar`, after the Veicoli folder (inside `if (can('anagrafiche'))`), add:

```js
    appendFolder('Trasporti', svg('tipologie'), [
      navItem('Rifiuti', '', current === 'tip_rifiuti', () => renderTipologie('rifiuti')),
      navItem('Trasporti', '', current === 'tip_trasporto', () => renderTipologie('trasporto')),
    ]);
```

- [ ] **Step 3: Add renderTipologie**

Add near `renderList` in `js/app.js`:

```js
function renderTipologie(categoria) {
  current = 'tip_' + categoria; buildSidebar();
  const label = categoria === 'rifiuti' ? 'Rifiuti' : 'Trasporti';
  breadcrumb.innerHTML = `Trasporti / <b>${label}</b>`;
  const schema = SCHEMAS.tipologie;
  const rows = list('tipologie').filter((t) => t.categoria === categoria);
  const table = document.createElement('table');
  table.innerHTML = `<thead><tr>${schema.listColumns.map((c) => `<th>${labelOf(schema, c)}</th>`).join('')}<th></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = schema.listColumns.map((c) => `<td>${fmt(r[c])}</td>`).join('');
    const td = document.createElement('td');
    td.append(
      btn('Modifica', () => renderForm('tipologie', r)),
      btn('Elimina', () => { if (confirm('Eliminare?')) { remove('tipologie', r.id); renderTipologie(categoria); } }),
    );
    tr.append(td); tbody.append(tr);
  }
  table.append(tbody);
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Trasporti — ${label}`;
  const nuovo = btn('+', () => renderForm('tipologie', { categoria })); nuovo.className = 'btn btn-primary btn-add';
  nuovo.title = 'Nuova tipologia'; head.append(nuovo);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, panel);
}
```

- [ ] **Step 4: Make renderForm return to the filtered view for tipologie**

In `js/app.js` `renderForm`, the submit handler ends with `save(entity, data); selectEntity(entity);` and the Annulla button calls `selectEntity(entity)`. Add a tipologie branch so it returns to the filtered list. Replace the submit tail:

```js
    save(entity, data);
    if (entity === 'tipologie') renderTipologie(data.categoria || 'rifiuti');
    else selectEntity(entity);
```

and the Annulla button:

```js
  actions.append(save_, btn('Annulla', () => { if (entity === 'tipologie') renderTipologie(record.categoria || 'rifiuti'); else selectEntity(entity); }));
```

- [ ] **Step 5: Verify in browser**

Run server, reload, login admin. Sidebar shows a **Trasporti** folder with **Rifiuti** and **Trasporti**. Open Trasporti → empty list + "+". Create a tipologia (nome, tariffa, attivo) → appears in the Trasporti list; not in Rifiuti. Edit/Elimina work and return to the same filtered list. Confirm `node --test` green, `node --check js/app.js` clean.

- [ ] **Step 6: Commit**

```bash
git add js/app.js js/icons.js
git commit -m "feat: Trasporti nav folder with category-filtered tipologie catalog

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Order Tipologia reference + demo

**Files:**
- Modify: `js/ordini-ui.js`
- Modify: `data/demo.json`

**Interfaces:**
- Consumes: `list('tipologie')`, `getById`, `selectField`, `esc`.
- Produces: order form has a "Tipologia" select (active tipologie); detail shows the tipologia name; `ordine.tipologiaId` saved.

- [ ] **Step 1: Add the Tipologia select to the order form**

In `js/ordini-ui.js` `showForm`, in the order-level header fieldset (where destinatario/trattore/autista selects are), add a Tipologia select bound to `o.tipologiaId`, listing only active tipologie:

```js
    selectField('Tipologia (trasporti)', o.tipologiaId, list('tipologie').filter((tp) => tp.attivo).map((tp) => [tp.id, `${tp.nome} (${tp.categoria})`]), (x) => { o.tipologiaId = x; }),
```

(Insert it alongside the existing destinatario/trattore/rimorchio/autista selects — it applies to both order categories.)

- [ ] **Step 2: Show the tipologia in the detail**

In `js/ordini-ui.js` `showDetail`, after the trattore/rimorchio meta line, append the tipologia name:

```js
  const tip = o.tipologiaId ? getById('tipologie', o.tipologiaId) : null;
  if (tip) meta.textContent += ` · Tipologia: ${esc(tip.nome)}`;
```

- [ ] **Step 3: Demo tipologie + references**

In `data/demo.json`, add a `tr_tipologie` array (alongside the other top-level keys):

```json
  "tr_tipologie": [
    { "id": "tp1", "nome": "Trasporto rifiuti speciali", "categoria": "rifiuti", "descrizione": "Rifiuti pericolosi su gomma", "tariffaBase": "250", "modalita": "a viaggio", "requisiti": "ADR, Albo cat. 5", "attivo": true },
    { "id": "tp2", "nome": "Rifiuti non pericolosi", "categoria": "rifiuti", "descrizione": "", "tariffaBase": "150", "modalita": "a viaggio", "requisiti": "Albo cat. 4", "attivo": true },
    { "id": "tp3", "nome": "Merci pallettizzate", "categoria": "trasporto", "descrizione": "Pallet/colli", "tariffaBase": "1.20", "modalita": "a km", "requisiti": "", "attivo": true },
    { "id": "tp4", "nome": "Trasporto cisterna", "categoria": "trasporto", "descrizione": "Liquidi alimentari", "tariffaBase": "300", "modalita": "a viaggio", "requisiti": "cisterna certificata", "attivo": false }
  ],
```

Add `"tipologiaId": "tp1"` to order `o1` and `"tipologiaId": "tp3"` to order `o5` (as siblings of their other order keys).

- [ ] **Step 4: Verify**

Run: `node --check js/ordini-ui.js` clean; `node --test` green; `node -e "require('./data/demo.json')"` valid.
Browser: clear storage + reload, login admin → Ordini di lavoro → open OL-0001 detail shows "Tipologia: Trasporto rifiuti speciali"; edit an order → Tipologia select lists the active tipologie (tp4 cisterna, inactive, is absent). Trasporti folder → Rifiuti shows tp1/tp2, Trasporti shows tp3/tp4.

- [ ] **Step 5: Commit**

```bash
git add js/ordini-ui.js data/demo.json
git commit -m "feat: order Tipologia reference (select + detail) and demo tipologie

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 tipologie entity (key + schema) → Task 1.
- §3 Trasporti folder + two filtered views + preset-categoria new → Task 2.
- §4 order tipologiaId select + detail → Task 3.
- §5 demo → Task 3.
- §6 architecture → Tasks 1-3.

**Placeholder scan:** No TBD/TODO. Task 2's `renderTipologie` is full code mirroring `renderList`; the renderForm tipologie branch is shown verbatim. Task 3 inserts into existing selects (named).

**Type consistency:** `tipologie` key + `SCHEMAS.tipologie` consistent (Tasks 1, 2, 3). `renderTipologie(categoria)` consistent (Task 2 def + renderForm return). `ordine.tipologiaId` consistent (Task 3 form + detail + demo). Tipologia categoria values `rifiuti|trasporto` align with order categoria values. `selectField(label,value,options,oninput)` matches existing ordini-ui helper.
