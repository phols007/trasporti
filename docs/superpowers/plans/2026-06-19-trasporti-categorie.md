# Trasporti per Categoria (F) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generalize the work order to two categories — `rifiuti` and `trasporto` (merci) — sharing the tappe structure but with category-specific line content, surfaced as a "Trasporti" nav section with two filtered lists (Trasporti, Rifiuti).

**Architecture:** Extends the multi-tappa order app. `ordini.js` defaults `categoria` in `normalizzaOrdine`. `ordini-ui.js` branches the line editor (EER vs merce) and detail rendering by category, and filters lists by category. `app.js` replaces the single Ordini nav with a Trasporti section (Trasporti + Rifiuti). `presa-ui.js` labels presa rows by category.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- `ordine.categoria ∈ 'rifiuti' | 'trasporto'`; legacy/missing → `'rifiuti'`.
- rifiuti righe unchanged; trasporto righe = `{ descrizione, colli, peso, volume, note }`.
- Idoneità computed/shown only for `rifiuti`. Presa in carico available for both. Numbering stays unified `OL-NNNN`.
- Stato/timeline, trattore/rimorchio, autista, destinatario, Clienti/Destinatari anagrafiche shared.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── ordini.js     # MODIFY — normalizzaOrdine sets categoria default 'rifiuti'
├── ordini-ui.js  # MODIFY — showList(filterAutistaId, categoria); showForm(categoria, id) line editor branch; showDetail category pill + merce table + idoneità gate
├── presa-ui.js   # MODIFY — presa row label = codiceEER || descrizione
└── app.js        # MODIFY — Trasporti nav section (Trasporti + Rifiuti); select* per category
data/demo.json    # MODIFY — add a 'trasporto' order; existing orders get categoria 'rifiuti'
test/ordini.test.js # MODIFY — categoria default
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: ordini.js — categoria default

**Files:**
- Modify: `js/ordini.js`
- Test: `test/ordini.test.js`

**Interfaces:**
- Produces: `normalizzaOrdine(ordine)` also sets `ordine.categoria = ordine.categoria || 'rifiuti'`.

- [ ] **Step 1: Write the failing test**

```js
// append to test/ordini.test.js
test('normalizzaOrdine defaults categoria to rifiuti', () => {
  const o = { tappe: [] };
  normalizzaOrdine(o);
  assert.equal(o.categoria, 'rifiuti');
  const t = { categoria: 'trasporto', tappe: [] };
  normalizzaOrdine(t);
  assert.equal(t.categoria, 'trasporto');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/ordini.test.js`
Expected: FAIL — `categoria` undefined.

- [ ] **Step 3: Update normalizzaOrdine**

In `js/ordini.js`, in `normalizzaOrdine`, add a line (before `return ordine;`):

```js
  ordine.categoria = ordine.categoria || 'rifiuti';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/ordini.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: normalizzaOrdine defaults order categoria to rifiuti

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: ordini-ui.js — category-aware list, form, detail

**Files:**
- Modify: `js/ordini-ui.js`

**Interfaces:**
- Consumes: `normalizzaOrdine`, `summary` (ordini); store CRUD; `openPresa` (presa-ui); `getWarnings` (idoneita).
- Produces:
  - `showList(filterAutistaId, categoria)` — filters by autista and/or categoria; "+ Nuovo" creates an order of `categoria`; autista mode shows a categoria pill column.
  - `showForm(categoria, id)` — new order gets `o.categoria = categoria`; editing uses the order's own categoria. Per-tappa line editor branches: rifiuti = EER/anagrafica (existing); trasporto = merce fields.
  - `showDetail(id)` — categoria pill in title; per-tappa righe table per category; idoneità panel only when `categoria==='rifiuti'`.

- [ ] **Step 1: Category filter in showList**

Change `showList(filterAutistaId)` to `showList(filterAutistaId, categoria)`. Update the filter and the breadcrumb/title and the Nuovo button:

```js
export function showList(filterAutistaId, categoria) {
  const ordini = list('ordini').map((o) => normalizzaOrdine(o))
    .filter((o) => (!filterAutistaId || o.autistaId === filterAutistaId) && (!categoria || o.categoria === categoria));
  const titolo = categoria === 'trasporto' ? 'Trasporti' : categoria === 'rifiuti' ? 'Rifiuti' : 'I miei ordini';
  crumb().innerHTML = `Trasporti / <b>${titolo}</b>`;
  const autistaMode = !!filterAutistaId;
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = titolo;
  const nuovo = document.createElement('button'); nuovo.className = 'btn btn-primary';
  nuovo.textContent = categoria === 'trasporto' ? '+ Nuovo trasporto' : '+ Nuovo rifiuti';
  nuovo.addEventListener('click', () => showForm(categoria || 'rifiuti', null));
  // ... build the table; in autista mode add a "Categoria" column showing o.categoria ...
```

In the table header, when `autistaMode`, add `<th>Categoria</th>`; in the row, when `autistaMode`, add `<td><span class="pill">${esc(o.categoria)}</span></td>`. Keep the existing Prese column. Keep the office (non-autista) rows clicking to `showDetail`. The Nuovo button is appended only when `!autistaMode` (per the existing hide-for-autista behavior).

- [ ] **Step 2: Branch the line editor in showForm**

Change `showForm(id)` to `showForm(categoria, id)`. Resolve the category and seed it on the order:

```js
export function showForm(categoria, id) {
  const existing = id ? getById('ordini', id) : null;
  if (existing) normalizzaOrdine(existing);
  const cat = existing ? existing.categoria : (categoria || 'rifiuti');
  const o = existing
    ? JSON.parse(JSON.stringify(existing))
    : { numero: nextNumero(list('ordini')), categoria: cat, stato: 'Bozza', destinatario: {}, tappe: [] };
  o.categoria = cat;
  if (!o.tappe) normalizzaOrdine(o);
  if (!o.tappe.length) o.tappe = [emptyTappa()];
  // ... rest as before ...
```

In `renderTappe()` (the per-tappa block builder), branch the line controls by `cat`. Keep the existing rifiuti controls (renderRighe with qta/colli/imballaggio, add-from-anagrafica, add-from-EER) when `cat === 'rifiuti'`. When `cat === 'trasporto'`, replace them with a merce editor:

```js
      if (cat === 'trasporto') {
        const merciList = document.createElement('div');
        const renderMerci = () => {
          merciList.innerHTML = '';
          tappa.righe.forEach((r, ri) => {
            const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.5rem';
            card.append(
              field('Descrizione merce', r.descrizione, (x) => { r.descrizione = x; }),
              field('Colli', r.colli, (x) => { r.colli = x; }),
              field('Peso', r.peso, (x) => { r.peso = x; }),
              field('Volume', r.volume, (x) => { r.volume = x; }),
              field('Note', r.note, (x) => { r.note = x; }),
            );
            const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi merce';
            del.onclick = () => { tappa.righe.splice(ri, 1); renderMerci(); };
            card.append(del); merciList.append(card);
          });
        };
        renderMerci();
        const addMerce = document.createElement('button'); addMerce.type = 'button'; addMerce.className = 'btn'; addMerce.textContent = '+ Aggiungi merce';
        addMerce.onclick = () => { tappa.righe.push({ descrizione: '', colli: '', peso: '', volume: '', note: '' }); renderMerci(); };
        fs.append(merciList, addMerce, delTappa);
      } else {
        // existing rifiuti controls: fs.append(righeList, addAnag, eerWrap, delTappa);
      }
```

(Move the existing `fs.append(righeList, addAnag, eerWrap, delTappa);` into the `else` branch; keep `delTappa` created before the branch.) The live idoneità panel (`renderWarns`) should only run for rifiuti — guard it: in `renderWarns`, `if (o.categoria === 'trasporto') { warnBox.innerHTML = ''; return; }` at the top.

- [ ] **Step 3: Category-aware showDetail**

In `showDetail(id)` (after `normalizzaOrdine(o)`), add a categoria pill to the title row and branch the per-tappa righe table and the idoneità panel:

```js
  // title row: append a pill
  titleRow.innerHTML += ` <span class="pill">${esc(o.categoria)}</span>`;
```

In the per-tappa table build, branch columns by `o.categoria`:

```js
    if (o.categoria === 'trasporto') {
      tbl.innerHTML = '<thead><tr><th>Descrizione</th><th>Colli</th><th>Peso</th><th>Volume</th></tr></thead>';
      for (const r of (tappa.righe || [])) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${esc(r.descrizione)}</td><td>${esc(r.colli)}</td><td>${esc(r.peso)}</td><td>${esc(r.volume)}</td>`;
        tb.append(tr);
      }
    } else {
      // existing rifiuti columns (EER/Descrizione/Pericoloso/Qtà/Colli) ...
    }
```

Wrap the idoneità section so it only renders for rifiuti:

```js
  if (o.categoria !== 'trasporto') {
    // ... existing idoneità panel build + append ...
  }
```

(Presa per-tappa buttons + state/timeline stay for both.)

- [ ] **Step 4: Verify in browser**

Run server, reload, login admin. (Nav comes in Task 3; for now test via DevTools or wait.) Confirm `node --test` green and `node --check js/ordini-ui.js` clean.

- [ ] **Step 5: Commit**

```bash
git add js/ordini-ui.js
git commit -m "feat: category-aware order list, form, and detail

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: nav Trasporti section + presa label + demo

**Files:**
- Modify: `js/app.js` (nav + select functions)
- Modify: `js/presa-ui.js` (row label)
- Modify: `data/demo.json` (trasporto order + categoria on existing)

**Interfaces:**
- Consumes: `ordiniUI.showList(filterAutistaId, categoria)`, `ordiniUI.showForm(categoria, id)`.
- Produces: nav "Trasporti" group with Trasporti + Rifiuti items.

- [ ] **Step 1: Replace the Ordini nav block with a Trasporti section**

In `js/app.js` `buildSidebar`, replace the `if (can('ordini')) { ... }` block:

```js
  if (can('ordini')) {
    const og = document.createElement('div'); og.className = 'nav-group'; og.textContent = 'Trasporti'; nav.append(og);
    nav.append(navItem('Trasporti', svg('ordini'), current === 'trasporti', () => selectCat('trasporti', 'trasporto')));
    nav.append(navItem('Rifiuti', svg('rifiuti'), current === 'rifiutiord', () => selectCat('rifiutiord', 'rifiuti')));
  }
```

Replace `selectOrdini` with `selectCat`:

```js
function selectCat(key, categoria) { current = key; buildSidebar(); ordiniUI.showList(null, categoria); }
```

Update the autista entry (`selectMieiOrdini`) — unchanged call `ordiniUI.showList(activeUser && activeUser.autistaId)` (no categoria = both). Remove the old standalone "Nuovo ordine" nav item (the per-list Nuovo button replaces it). If any code references `selectOrdini`, point it at `selectCat('rifiutiord', 'rifiuti')`.

- [ ] **Step 2: presa-ui row label by category**

In `js/presa-ui.js`, where the presa builds `righe` from the tappa and where the quantity rows are labeled, use `r.codiceEER || r.descrizione` as the row key/label so merce rows render:

```js
    righe: (tappa.righe || []).map((r, i) => ({ codiceEER: r.codiceEER || r.descrizione, qtaEffettiva: (prev.righe && prev.righe[i] && prev.righe[i].qtaEffettiva) || '' })),
```

and in the quantity-row label, show `${esc(r.codiceEER || r.descrizione)}` instead of only `r.codiceEER`.

- [ ] **Step 3: Add a trasporto order to demo + categoria on existing**

In `data/demo.json`, add `"categoria": "rifiuti"` to each existing order (o1..o4), and append a new trasporto order:

```json
    {
      "id": "o5", "numero": "OL-0005", "categoria": "trasporto", "stato": "Confermato", "dataCreazione": "2026-06-18T09:00:00",
      "destinatario": { "rifId": "d2", "denominazione": "Recupero Metalli Srl" },
      "trattoreId": "t2", "rimorchioId": "rim1", "autistaId": "p2", "dataOraTrasporto": "2026-07-04T07:30", "note": "Consegna pallet",
      "tappe": [
        { "cliente": { "rifId": "c1", "denominazione": "Officina Rossi Srl" }, "punto": "Via Esempio 12, Milano", "note": "", "righe": [ { "descrizione": "Pallet ricambi", "colli": "6", "peso": "420 kg", "volume": "3 mc", "note": "fragile" } ] },
        { "cliente": { "rifId": "c2", "denominazione": "Carrozzeria Bianchi" }, "punto": "Via Officine 8, Monza", "note": "", "righe": [ { "descrizione": "Cartoni accessori", "colli": "12", "peso": "180 kg", "volume": "2 mc", "note": "" } ] }
      ],
      "timeline": [ { "stato": "Bozza", "ts": "2026-06-18T09:00:00", "operatore": "Mario" }, { "stato": "Confermato", "ts": "2026-06-18T10:00:00", "operatore": "Mario" } ]
    }
```

(Use existing ids `t2`/`rim1`/`p2`/`c1`/`c2`/`d2`. Add a comma after the previous last order.)

- [ ] **Step 4: Verify in browser**

Run server, clear storage + reload, login admin. Sidebar shows a **Trasporti** group with **Trasporti** and **Rifiuti**. Click Trasporti → OL-0005 listed; open it → categoria pill "trasporto", per-tappa merce tables (Descrizione/Colli/Peso/Volume), **no idoneità panel**, presa buttons present. Click Rifiuti → the waste orders; open OL-0001 → EER tables + idoneità. "+ Nuovo trasporto" creates a merce-form order; "+ Nuovo rifiuti" the EER form. Confirm `node --test` green, `node -e "require('./data/demo.json')"` ok.

- [ ] **Step 5: Commit**

```bash
git add js/app.js js/presa-ui.js data/demo.json
git commit -m "feat: Trasporti nav (Trasporti+Rifiuti), presa merce label, demo trasporto

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §1 categoria field + default → Task 1.
- §2 model (categoria) → Task 1 (+ form seeds it Task 2).
- §3 righe per category → Task 2 (form), Task 2/3 (detail/presa).
- §4 nav Trasporti/Rifiuti → Task 3.
- §5 UI (list filter, form branch, detail branch, presa label) → Tasks 2, 3.
- §6 logic (normalizzaOrdine, summary unchanged, idoneità only rifiuti) → Tasks 1, 2.
- §7 demo → Task 3.

**Placeholder scan:** No TBD/TODO. Task 2 references existing helpers (`field`, `selectField`, `search`, `getById`, `esc`, `summary`, `nextNumero`, `emptyTappa`, `renderWarns`, `openPresa`, `currentUser`) from Modules #2/D2/B; the "existing rifiuti controls" go into the `else` branch unchanged.

**Type consistency:** `showList(filterAutistaId, categoria)` consistent (Task 2 def, Task 3 callers). `showForm(categoria, id)` consistent (Task 2 def, Task 3 nav new-order, internal Modifica calls — note: internal `showForm` calls from showDetail "Modifica" must pass `(o.categoria, o.id)`; update them in Task 2). `ordine.categoria` consistent across form/detail/demo/normalize. merce riga shape `{descrizione,colli,peso,volume,note}` consistent (Task 2 form, Task 2 detail, Task 3 demo). presa row key `codiceEER || descrizione` consistent (Task 3).

**Fix applied inline:** Task 2 must also update the `showDetail` "Modifica" button and any internal `showForm(null)`/`showForm(o.id)` calls to the new 2-arg form `showForm(o.categoria, o.id)` (Modifica) and the Nuovo buttons to `showForm(categoria, null)`.
