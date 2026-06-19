# Ordine Multi-tappa (B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let one order collect from multiple tappe (producer + pickup point + waste lines + its own presa in carico), keeping destinatario/trattore/rimorchio/autista/state at order level, with full backward compatibility for existing single-point orders.

**Architecture:** Extends the vanilla-JS / localStorage app. A pure `normalizzaOrdine` (in `ordini.js`) lifts legacy orders into a single tappa on read, so nothing saved breaks. `summary`/`isADR`/`applicaPresaInCarico` and `idoneita.getWarnings` operate across `tappe[].righe`. `ordini-ui.js` renders multi-tappa forms and per-tappa detail panels; `presa-ui.js` compiles a presa per tappa.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- Order shape: `cliente`/`puntoRitiro`/`righe`/`presaInCarico` move **into** `tappe[]`. `destinatario`, `trattoreId`/`rimorchioId` (E), `autistaId`, `dataOraTrasporto`, `stato`, `timeline` stay at order level.
- `normalizzaOrdine(ordine)` is idempotent: returns the order with `tappe`; if `tappe` missing but `righe` present, builds one tappa `{ cliente, punto, note:'', righe, presaInCarico }` from the legacy fields. All read paths normalize first.
- `applicaPresaInCarico(ordine, tappaIndex, presa, now?)`: sets that tappa's presa; the first confirmed tappa advances the order to **In trasporto** with a timeline event (idempotent; unknown state ignored).
- Idoneità iterates all `tappe[].righe`; order-level checks (Albo, RENTRI, trattore, autista, geoloc, consulente) unchanged. The trattore is read via `trattoreId || veicoloId`.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── ordini.js     # MODIFY — normalizzaOrdine; summary/isADR over tappe; applicaPresaInCarico(ordine, tappaIndex, presa, now?)
├── idoneita.js   # MODIFY — getWarnings iterates tappe[].righe (legacy righe fallback)
├── ordini-ui.js  # MODIFY — multi-tappa form; per-tappa detail panels + presa buttons; list cliente "(+N)"
├── presa-ui.js   # MODIFY — openPresa(ordine, tappaIndex, utente, onDone)
data/demo.json    # MODIFY — orders to tappe form; one order with 2 tappe
test/
├── ordini.test.js   # MODIFY — normalizzaOrdine, summary/isADR/applicaPresaInCarico over tappe
└── idoneita.test.js # MODIFY — add a multi-tappa warning test
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: ordini.js — tappe model + per-tappa presa

**Files:**
- Modify: `js/ordini.js`
- Test: `test/ordini.test.js`

**Interfaces:**
- Produces:
  - `normalizzaOrdine(ordine) → ordine` (idempotent; legacy → 1 tappa with `cliente/punto/righe/presaInCarico`).
  - `summary(ordine) → { tappe, tipologie, colli }` over all tappe righe.
  - `isADR(ordine) → boolean` over all tappe righe.
  - `applicaPresaInCarico(ordine, tappaIndex, presa, now = new Date()) → ordine` — sets `ordine.tappe[tappaIndex].presaInCarico = presa`; first confirmed tappa advances order to 'In trasporto' (idempotent; unknown state ignored).

- [ ] **Step 1: Update + add tests**

In `test/ordini.test.js`: the existing `summary`/`isADR`/`applicaPresaInCarico` tests use order-level `righe`/no-tappe and the old `applicaPresaInCarico(o, presa, now)` 3-arg signature. Replace those tests with tappe-based versions:

```js
import { normalizzaOrdine } from '../js/ordini.js';

test('normalizzaOrdine lifts legacy fields into one tappa', () => {
  const o = { cliente: { denominazione: 'A' }, puntoRitiro: 'Via 1', righe: [{ colli: '2' }], presaInCarico: { confermata: true } };
  normalizzaOrdine(o);
  assert.equal(o.tappe.length, 1);
  assert.equal(o.tappe[0].cliente.denominazione, 'A');
  assert.equal(o.tappe[0].punto, 'Via 1');
  assert.equal(o.tappe[0].righe.length, 1);
  assert.equal(o.tappe[0].presaInCarico.confermata, true);
});

test('normalizzaOrdine is idempotent when tappe present', () => {
  const o = { tappe: [{ righe: [{ colli: '1' }] }] };
  normalizzaOrdine(o);
  assert.equal(o.tappe.length, 1);
});

test('summary aggregates across tappe', () => {
  const o = { tappe: [{ righe: [{ colli: '2' }, { colli: '1' }] }, { righe: [{ colli: '3' }] }] };
  assert.deepEqual(summary(o), { tappe: 2, tipologie: 3, colli: 6 });
});

test('isADR true when any tappa has a hazardous line', () => {
  assert.equal(isADR({ tappe: [{ righe: [{ pericoloso: false }] }, { righe: [{ pericoloso: true }] }] }), true);
  assert.equal(isADR({ tappe: [{ righe: [{ pericoloso: false }] }] }), false);
});

const now2 = new Date('2026-06-20T08:00:00');

test('applicaPresaInCarico per tappa advances on first confirmation', () => {
  const o = { stato: 'Confermato', tappe: [{ righe: [] }, { righe: [] }], timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.tappe[0].presaInCarico.confermata, true);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 2);
  // confirming a second tappa does not re-advance
  applicaPresaInCarico(o, 1, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.timeline.length, 2);
});

test('applicaPresaInCarico bozza does not advance', () => {
  const o = { stato: 'Confermato', tappe: [{ righe: [] }], timeline: [] };
  applicaPresaInCarico(o, 0, { confermata: false }, now2);
  assert.equal(o.stato, 'Confermato');
});
```

Delete the previous `summary`, `isADR`, and the four old `applicaPresaInCarico` tests (the 3-arg ones) so they don't conflict.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/ordini.test.js`
Expected: FAIL — `normalizzaOrdine` undefined / signature mismatch.

- [ ] **Step 3: Update ordini.js**

Add `normalizzaOrdine`, rewrite `summary`/`isADR`, and change `applicaPresaInCarico` to per-tappa:

```js
export function normalizzaOrdine(ordine) {
  if (!ordine.tappe) {
    ordine.tappe = ordine.righe
      ? [{ cliente: ordine.cliente || {}, punto: ordine.puntoRitiro || '', note: '', righe: ordine.righe, presaInCarico: ordine.presaInCarico }]
      : [];
  }
  return ordine;
}

export function summary(ordine) {
  normalizzaOrdine(ordine);
  const righe = ordine.tappe.flatMap((t) => t.righe || []);
  const colli = righe.reduce((s, r) => s + (Number(r.colli) || 0), 0);
  return { tappe: ordine.tappe.length, tipologie: righe.length, colli };
}

export function isADR(ordine) {
  normalizzaOrdine(ordine);
  return ordine.tappe.some((t) => (t.righe || []).some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe))));
}

export function applicaPresaInCarico(ordine, tappaIndex, presa, now = new Date()) {
  normalizzaOrdine(ordine);
  if (ordine.tappe[tappaIndex]) ordine.tappe[tappaIndex].presaInCarico = presa;
  if (presa && presa.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('In trasporto');
    if (cur >= 0 && cur < target) {
      ordine.stato = 'In trasporto';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'In trasporto', ts: now.toISOString(), operatore: presa.firmaAutista || presa.compilataDa,
      });
    }
  }
  return ordine;
}
```

Replace the existing `summary`, `isADR`, and `applicaPresaInCarico` definitions. Keep `STATI`, `nextNumero`, `nextStato`, `prevStato` unchanged.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/ordini.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: tappe model — normalizzaOrdine, summary/isADR/presa over tappe

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: idoneita.js — iterate tappe

**Files:**
- Modify: `js/idoneita.js`
- Test: `test/idoneita.test.js`

**Interfaces:**
- Produces: `getWarnings` reads all lines via `ordine.tappe` (fallback to legacy `ordine.righe`); order-level checks unchanged.

- [ ] **Step 1: Add a multi-tappa test**

In `test/idoneita.test.js`, add:

```js
test('getWarnings aggregates lines across tappe', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    tappe: [
      { righe: [{ codiceEER: '200301', pericoloso: false }] },
      { righe: [{ codiceEER: '150110', pericoloso: true }] },
    ],
    destinatario: { rifId: 'd1' },
  };
  const anagrafiche = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '200301' }] };
  const codes = getWarnings(ordine, anagrafiche, today).map((w) => w.code);
  assert.ok(codes.includes('consulente_adr'));      // hazardous line in tappa 2
  assert.ok(codes.includes('destinatario_eer'));    // 150110 not authorized
});
```

(The existing single-`righe` tests keep working via the legacy fallback.)

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/idoneita.test.js`
Expected: FAIL — warnings empty because `tappe` lines aren't read.

- [ ] **Step 3: Update getWarnings**

In `js/idoneita.js`, near the top of `getWarnings`, replace the line that reads `const righe = ordine.righe || [];` with:

```js
  const tappe = ordine.tappe || (ordine.righe ? [{ righe: ordine.righe }] : []);
  const righe = tappe.flatMap((t) => t.righe || []);
```

Leave the rest of the function unchanged — `hasPericoloso`, `adr`, and the `destinatario_eer` loop already operate on `righe`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/idoneita.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/idoneita.js test/idoneita.test.js
git commit -m "feat: idoneità iterates tappe lines

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: presa-ui.js — per-tappa presa

**Files:**
- Modify: `js/presa-ui.js`

**Interfaces:**
- Consumes: `save` (store), `applicaPresaInCarico` (ordini).
- Produces: `openPresa(ordine, tappaIndex, utente, onDone)` — form for that tappa's lines; on confirm/bozza calls `applicaPresaInCarico(ordine, tappaIndex, presa)` + `save('ordini', ordine)` + `onDone()`.

- [ ] **Step 1: Change openPresa to take a tappaIndex**

In `js/presa-ui.js`, change the signature and the `ordine.righe` references to the tappa's lines:

```js
export function openPresa(ordine, tappaIndex, utente, onDone) {
  const tappa = ordine.tappe[tappaIndex];
  crumb().innerHTML = `Presa in carico / <b>${esc(ordine.numero)}</b> · tappa ${tappaIndex + 1}`;
  const ruolo = utente && utente.ruolo === 'autista' ? 'autista' : 'ufficio';
  const nome = (utente && utente.nome) || '';
  const prev = tappa.presaInCarico || {};
  const p = {
    compilataDa: nome, ruoloCompilatore: ruolo,
    dataOraRitiro: prev.dataOraRitiro || new Date().toISOString().slice(0, 16),
    esito: prev.esito || 'accettato', motivoEsito: prev.motivoEsito || '',
    note: prev.note || '',
    righe: (tappa.righe || []).map((r, i) => ({ codiceEER: r.codiceEER, qtaEffettiva: (prev.righe && prev.righe[i] && prev.righe[i].qtaEffettiva) || '' })),
    confermata: false, firmaAutista: prev.firmaAutista || nome,
  };
  // ... build the form exactly as before, but iterate `tappa.righe` instead of `ordine.righe` for the quantity rows ...
```

Find the quantity-rows loop `(ordine.righe || []).forEach(...)` and change it to `(tappa.righe || []).forEach(...)`. In `persist`, change the apply call to:

```js
    applicaPresaInCarico(ordine, tappaIndex, p);
    save('ordini', ordine);
    onDone();
```

Everything else in the form (esito/motivo/note/conferma/firma/validation) stays the same.

- [ ] **Step 2: Verify syntax**

Run: `node --check js/presa-ui.js`
Expected: clean. (Callers updated in Task 4.)

- [ ] **Step 3: Commit**

```bash
git add js/presa-ui.js
git commit -m "feat: presa-ui compiles a presa per tappa

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: ordini-ui.js — multi-tappa form + per-tappa detail

**Files:**
- Modify: `js/ordini-ui.js`

**Interfaces:**
- Consumes: `normalizzaOrdine`, `summary`, `STATI`, `nextStato`, `prevStato` (ordini); `getWarnings` (idoneita); `openPresa` (presa-ui); store CRUD.
- Produces: order form builds `o.tappe`; detail renders one panel per tappa with a Presa button; list shows first producer + "(+N)".

- [ ] **Step 1: Import normalizzaOrdine + normalize on read**

In `js/ordini-ui.js`, add `normalizzaOrdine` to the ordini import. In `showList`, `showDetail`, after fetching the order(s), call `normalizzaOrdine(o)` on each so `o.tappe` exists. In `showList`'s row build, derive the displayed client from the first tappa:

```js
    const t0 = (o.tappe && o.tappe[0]) || {};
    const cliente = ((t0.cliente && t0.cliente.denominazione) || '') + (o.tappe && o.tappe.length > 1 ? ` (+${o.tappe.length - 1})` : '');
```

and use `summary(o).tappe` for a "Tappe" column value if present (keep the existing Righe column = `summary(o).tipologie`).

- [ ] **Step 2: Rewrite showForm's producer/lines section into tappe**

In `showForm`, replace the single Cliente/PuntoRitiro and the single righe section with a tappe section. Initialize `o.tappe` (normalize existing; for a new order start `o.tappe = [emptyTappa()]`). Build, for each tappa, a block with: cliente select (from `list('clienti')`), punto text, note text, the existing "add from anagrafica / add from EER" line controls (operating on `tappa.righe`), and a "Rimuovi tappa" button; plus a top-level "+ Aggiungi tappa" button. Keep destinatario/trattore/rimorchio/autista/data/note at order level (unchanged). The idoneità live panel (`renderWarns`) already reads via getWarnings — it now sees `o.tappe`.

```js
  function emptyTappa() { return { cliente: {}, punto: '', note: '', righe: [] }; }
  if (!o.tappe) normalizzaOrdine(o);
  if (!o.tappe.length) o.tappe = [emptyTappa()];

  const tappeBox = document.createElement('div');
  function renderTappe() {
    tappeBox.innerHTML = '';
    o.tappe.forEach((tappa, ti) => {
      const fs = document.createElement('fieldset');
      fs.innerHTML = `<legend>Tappa ${ti + 1}</legend>`;
      fs.append(
        selectField('Cliente / produttore', tappa.cliente.rifId, list('clienti').map((c) => [c.id, c.denominazione]), (x) => {
          const c = getById('clienti', x); tappa.cliente = { rifId: x, denominazione: c ? c.denominazione : '' };
        }),
        field('Punto di ritiro', tappa.punto, (x) => { tappa.punto = x; }),
        field('Note tappa', tappa.note, (x) => { tappa.note = x; }),
      );
      // righe of this tappa
      const righeList = document.createElement('div');
      const renderRighe = () => {
        righeList.innerHTML = '';
        tappa.righe.forEach((r, ri) => {
          const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.5rem';
          card.innerHTML = `<strong>${esc(r.codiceEER || '—')}</strong> ${esc(r.descrizione || '')} ${r.pericoloso ? '<span class="pill pill-scaduto">pericoloso</span>' : ''}`;
          card.append(
            field('Qtà stimata', r.qtaStimata, (x) => { r.qtaStimata = x; }),
            field('Colli', r.colli, (x) => { r.colli = x; }),
            field('Imballaggio', r.imballaggio, (x) => { r.imballaggio = x; }),
          );
          const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi riga';
          del.onclick = () => { tappa.righe.splice(ri, 1); renderRighe(); renderWarns(); };
          card.append(del); righeList.append(card);
        });
      };
      renderRighe();
      const addAnag = selectField('Aggiungi da anagrafica Rifiuti', '', list('rifiuti').map((r) => [r.id, `${r.codiceEER} ${r.descrizione || ''}`]), (x) => {
        const r = getById('rifiuti', x); if (!r) return;
        tappa.righe.push({ source: 'anagrafica', rifiutoId: r.id, codiceEER: r.codiceEER, descrizione: r.descrizione, pericoloso: !!r.pericoloso, statoFisico: r.statoFisico, adr: r.adr || {}, qtaStimata: '', colli: '', imballaggio: '' });
        renderRighe(); renderWarns();
      });
      const eerWrap = document.createElement('label'); eerWrap.innerHTML = '<span>Aggiungi da catalogo EER</span>';
      const eerInput = document.createElement('input'); eerInput.type = 'text'; eerInput.autocomplete = 'off';
      const eerRes = document.createElement('div'); eerRes.className = 'eer-results'; eerRes.hidden = true;
      eerInput.addEventListener('input', () => {
        const m = search(eerInput.value); eerRes.innerHTML = ''; eerRes.hidden = m.length === 0;
        for (const e of m) {
          const opt = document.createElement('div'); opt.textContent = `${e.codice} — ${e.descrizione}${e.pericoloso ? ' *' : ''}`;
          opt.onclick = () => { tappa.righe.push({ source: 'eer', codiceEER: e.codice, descrizione: e.descrizione, pericoloso: !!e.pericoloso, statoFisico: '', adr: {}, qtaStimata: '', colli: '', imballaggio: '' }); eerInput.value = ''; eerRes.hidden = true; renderRighe(); renderWarns(); };
          eerRes.append(opt);
        }
      });
      eerWrap.append(eerInput, eerRes);
      const delTappa = document.createElement('button'); delTappa.type = 'button'; delTappa.className = 'btn'; delTappa.textContent = 'Rimuovi tappa';
      delTappa.onclick = () => { o.tappe.splice(ti, 1); if (!o.tappe.length) o.tappe.push(emptyTappa()); renderTappe(); renderWarns(); };
      fs.append(righeList, addAnag, eerWrap, delTappa);
      tappeBox.append(fs);
    });
  }
  renderTappe();
  const addTappa = document.createElement('button'); addTappa.type = 'button'; addTappa.className = 'btn'; addTappa.textContent = '+ Aggiungi tappa';
  addTappa.onclick = () => { o.tappe.push(emptyTappa()); renderTappe(); renderWarns(); };
```

Append `tappeBox` and `addTappa` to the form where the old single righe section was. Remove the old top-level Cliente/PuntoRitiro fields and the old single `righe` controls. On submit, `o.tappe` is already populated; `save('ordini', o)` then `showDetail(saved.id)`. (Keep `numero`/`stato`/`dataCreazione`/initial timeline init for new orders as in Module #2.)

- [ ] **Step 3: Rewrite showDetail to per-tappa panels + presa buttons**

In `showDetail(id)`, after `normalizzaOrdine(o)`, replace the single "Righe rifiuto" panel with one panel per tappa. Each tappa panel: header "Tappa N — <produttore> · <punto>", the lines table, the tappa's presa status (`presaInCarico.confermata ? pill confermata : '—'`), and a "Presa in carico" button calling `openPresa(o, ti, currentUser, () => showDetail(o.id))`. Update the summary line to include `prese X/N` where X = count of tappe with confirmed presa, N = tappe count. Keep idoneità (aggregate), timeline, and state/delete actions unchanged.

```js
  const s = summary(o);
  const prese = o.tappe.filter((t) => t.presaInCarico && t.presaInCarico.confermata).length;
  // in the summary panel cells, replace the "Righe / Colli" cell value with:
  //   `${s.tappe} tappe · ${s.tipologie} tipologie · ${s.colli} colli · prese ${prese}/${s.tappe}`

  const tappeWrap = document.createElement('div');
  o.tappe.forEach((tappa, ti) => {
    const box = document.createElement('div');
    const h = document.createElement('div'); h.className = 'section-head';
    h.textContent = `Tappa ${ti + 1} — ${(tappa.cliente && tappa.cliente.denominazione) || ''}${tappa.punto ? ' · ' + tappa.punto : ''}`;
    const panel = document.createElement('div'); panel.className = 'panel';
    const tbl = document.createElement('table');
    tbl.innerHTML = '<thead><tr><th>EER</th><th>Descrizione</th><th>Pericoloso</th><th>Qtà</th><th>Colli</th></tr></thead>';
    const tb = document.createElement('tbody');
    for (const r of (tappa.righe || [])) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td><td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td><td>${esc(r.qtaStimata)}</td><td>${esc(r.colli)}</td>`;
      tb.append(tr);
    }
    tbl.append(tb); panel.append(tbl);
    const presa = tappa.presaInCarico;
    const pr = document.createElement('div'); pr.className = 'ord-meta'; pr.style.margin = '0.5rem 0';
    pr.innerHTML = presa
      ? `Presa: <span class="pill pill-${esc(presa.esito)}">${esc(presa.esito)}</span>${presa.confermata ? ' · confermata' : ' · bozza'} (${esc(presa.compilataDa)})`
      : 'Presa: non compilata';
    const pbtn = document.createElement('button'); pbtn.className = 'btn'; pbtn.textContent = 'Presa in carico';
    pbtn.onclick = () => openPresa(o, ti, currentUser, () => showDetail(o.id));
    panel.append(pr, pbtn);
    box.append(h, panel); tappeWrap.append(box);
  });
```

Insert `tappeWrap` into the detail `stack.append(...)` where the old single righe block was. Remove the old order-level "Presa in carico" button + single presa panel (now per tappa).

- [ ] **Step 4: Autista "I miei ordini" → order detail (not direct presa)**

In `showList`, the autista-mode row click currently calls `openPresa(...)`. Change it to `showDetail(o.id)` (since an order now has multiple tappe, the autista opens the order and picks a tappa's Presa button). Keep the office mode click as `showDetail`. Remove the now-unused autistaMode presa-column-direct-open behavior (the presa column can show count `prese X/N`).

```js
    tr.addEventListener('click', () => showDetail(o.id));
```

and the autista presa column cell becomes `prese ${prese}/${o.tappe.length}` using `o.tappe.filter(t => t.presaInCarico && t.presaInCarico.confermata).length`.

- [ ] **Step 5: Verify in browser**

Run server, clear storage + reload. Login admin → Ordini → new order: add 2 tappe, each with a cliente + righe → save → detail shows 2 tappe panels + "2 tappe · … · prese 0/2". Login mario → I miei ordini → open OL-0001 → each tappa has a Presa button → compile one tappa → order goes In trasporto, detail shows "prese 1/N". Confirm `node --test` green, `node --check js/ordini-ui.js` clean.

- [ ] **Step 6: Commit**

```bash
git add js/ordini-ui.js
git commit -m "feat: multi-tappa order form and per-tappa detail with presa

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: demo multi-tappa

**Files:**
- Modify: `data/demo.json`

**Interfaces:**
- Produces: orders in tappe form; one order with 2 tappe; presa moved into a tappa.

- [ ] **Step 1: Convert demo orders to tappe**

In `data/demo.json`, for each order replace `cliente`/`puntoRitiro`/`righe`/`presaInCarico` with a `tappe` array. Make **o1 have 2 tappe** (split its two lines into two producers, and put its existing `presaInCarico` into tappa 0 with the matching line). Example for o1:

```json
      "tappe": [
        {
          "cliente": { "rifId": "c1", "denominazione": "Officina Rossi Srl" }, "punto": "Via Esempio 12, Milano", "note": "",
          "righe": [ { "source": "anagrafica", "rifiutoId": "r1", "codiceEER": "150110", "descrizione": "Imballaggi contaminati da sostanze pericolose", "pericoloso": true, "statoFisico": "solido", "adr": { "un": "3509", "classe": "9" }, "qtaStimata": "200 kg", "colli": "4", "imballaggio": "fusti" } ],
          "presaInCarico": { "compilataDa": "Mario Rossi", "ruoloCompilatore": "autista", "dataOraRitiro": "2026-07-01T08:05", "esito": "accettato", "motivoEsito": "", "note": "Ritiro regolare.", "righe": [ { "codiceEER": "150110", "qtaEffettiva": "205 kg" } ], "confermata": true, "firmaAutista": "Mario Rossi" }
        },
        {
          "cliente": { "rifId": "c3", "denominazione": "Supermercato Centro" }, "punto": "Piazza Mercato 3, Bergamo", "note": "",
          "righe": [ { "source": "eer", "codiceEER": "200301", "descrizione": "Rifiuti urbani non differenziati", "pericoloso": false, "statoFisico": "solido", "adr": {}, "qtaStimata": "120 kg", "colli": "2", "imballaggio": "bancale" } ]
        }
      ],
```

For o2/o3/o4: wrap their existing single `cliente`/`puntoRitiro`/`righe` (and o-level presa if any) into a single-element `tappe` array of the same shape, and remove the old order-level `cliente`/`puntoRitiro`/`righe`/`presaInCarico` keys. Keep `destinatario`, `trattoreId`, `rimorchioId`, `autistaId`, `dataOraTrasporto`, `note`, `stato`, `timeline` at order level.

- [ ] **Step 2: Verify demo + suite**

Run: `node -e "require('./data/demo.json')"` → no error.
Run: `node --test` → green.

- [ ] **Step 3: Verify in browser**

Clear storage + reload. Login admin → Ordini → OL-0001 detail shows 2 tappe (Officina Rossi + Supermercato Centro), tappa 1 presa confermata, "prese 1/2". Other orders show 1 tappa. Scadenzario/idoneità unaffected.

- [ ] **Step 4: Commit**

```bash
git add data/demo.json
git commit -m "feat: multi-tappa demo orders (o1 with 2 tappe)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 model (tappe with cliente/punto/note/righe/presa; order-level destinatario/trattore/rimorchio) → Task 1 (+5 demo).
- §3 normalizzaOrdine (legacy→1 tappa incl. presa) → Task 1.
- §4 summary/isADR/idoneità over tappe → Tasks 1, 2.
- §4b per-tappa presa + first-confirmed advances → Task 1 (applicaPresaInCarico), Task 3 (form), Task 4 (buttons).
- §5 UI (form tappe, per-tappa detail, list +N, presa per tappa) → Task 4.
- §6 demo → Task 5.

**Placeholder scan:** No TBD/TODO. Task 3/4 reference existing helpers (`field`, `selectField`, `search`, `getById`, `esc`, `summary`, `currentUser`, `renderWarns`) defined in Modules #2/D2. The "build the form as before" note in Task 3 is bounded: only the signature, the `prev`/`righe` source, and the apply call change; the rest is the existing function body.

**Type consistency:** `normalizzaOrdine(ordine)` consistent (Tasks 1,2,4). `summary→{tappe,tipologie,colli}` consistent (Tasks 1,4). `applicaPresaInCarico(ordine, tappaIndex, presa, now?)` consistent (Tasks 1,3). `openPresa(ordine, tappaIndex, utente, onDone)` consistent (Tasks 3,4). Tappa shape `{cliente:{rifId,denominazione}, punto, note, righe[], presaInCarico?}` consistent across form (4), detail (4), demo (5), and the pure layer (1). Order-level `trattoreId||veicoloId` unchanged from E.
