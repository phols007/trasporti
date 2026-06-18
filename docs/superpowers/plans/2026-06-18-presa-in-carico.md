# Presa in Carico (D2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the logged-in autista (or, in fallback, the office) compile the pickup record (presa in carico) on a work order — effective quantities per line, outcome, notes, signed confirmation — which advances the order to "In trasporto" with a timeline event.

**Architecture:** Extends the existing vanilla-JS / localStorage app on top of D1 (login). A pure `applicaPresaInCarico` in `ordini.js` (unit-tested) applies the confirmation to an order. A new `presa-ui.js` renders the reusable pickup form, opened from the autista's "I miei ordini" list and from the office order detail. `ordini-ui.js` gains the presa column, the detail button, and the presa panel; `app.js` passes the logged user to `ordini-ui`.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- The presa is stored **inside the order** (`ordine.presaInCarico`); no new storage key.
- Identity comes from the logged-in user (D1): `compilataDa = utente.nome`; `ruoloCompilatore = utente.ruolo === 'autista' ? 'autista' : 'ufficio'`.
- `esito ∈ 'accettato' | 'parziale' | 'rifiutato'`. `motivoEsito` required when esito ≠ 'accettato'. Firma required when confermata.
- On confirmation, the order advances to **In trasporto** with timeline `{ stato:'In trasporto', ts, operatore: firmaAutista || compilataDa }`, only if not already at/after that state (idempotent).
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── ordini.js       # MODIFY — applicaPresaInCarico(ordine, presa, now?) (pure, tested)
├── presa-ui.js     # NEW — openPresa(ordine, utente, onDone): the pickup form
├── ordini-ui.js    # MODIFY — setCurrentUser; presa column + click in "I miei ordini"; detail button + panel
└── app.js          # MODIFY — ordiniUI.setCurrentUser(activeUser) in startApp
data/demo.json      # MODIFY — example presaInCarico on one order
style.css           # MODIFY — esito pills
test/ordini.test.js # MODIFY — applicaPresaInCarico
```

Run app: `python3 -m http.server 8000` → `http://localhost:8000`. Run tests: `node --test`.

---

## Task 1: applicaPresaInCarico (pure)

**Files:**
- Modify: `js/ordini.js`
- Test: `test/ordini.test.js`

**Interfaces:**
- Consumes: `STATI` (already in ordini.js).
- Produces: `applicaPresaInCarico(ordine, presa, now = new Date()) → ordine`. Sets `ordine.presaInCarico = presa`. If `presa.confermata` and the order's state index is before 'In trasporto', sets `stato='In trasporto'` and appends a timeline event `{ stato:'In trasporto', ts: now.toISOString(), operatore: presa.firmaAutista || presa.compilataDa }`. Idempotent: no change to state/timeline when already at/after 'In trasporto'. A non-confirmed presa never changes state.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/ordini.test.js
import { applicaPresaInCarico } from '../js/ordini.js';

const now = new Date('2026-06-20T08:00:00');

test('bozza presa does not change state', () => {
  const o = { stato: 'Confermato', timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: false, compilataDa: 'Mario' }, now);
  assert.equal(o.stato, 'Confermato');
  assert.equal(o.timeline.length, 1);
  assert.equal(o.presaInCarico.confermata, false);
});

test('confirmed presa advances to In trasporto with a timeline event', () => {
  const o = { stato: 'Confermato', timeline: [{ stato: 'Confermato', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Ufficio', firmaAutista: 'Mario Rossi' }, now);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 2);
  assert.equal(o.timeline[1].stato, 'In trasporto');
  assert.equal(o.timeline[1].operatore, 'Mario Rossi');
  assert.equal(o.timeline[1].ts, '2026-06-20T08:00:00.000Z');
});

test('confirming when already In trasporto is idempotent', () => {
  const o = { stato: 'In trasporto', timeline: [{ stato: 'In trasporto', ts: 'x', operatore: 'A' }] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Mario' }, now);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.timeline.length, 1);
});

test('operatore falls back to compilataDa when no firma', () => {
  const o = { stato: 'Bozza', timeline: [] };
  applicaPresaInCarico(o, { confermata: true, compilataDa: 'Ufficio Operativo' }, now);
  assert.equal(o.timeline[0].operatore, 'Ufficio Operativo');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/ordini.test.js`
Expected: FAIL — `applicaPresaInCarico is not a function`.

- [ ] **Step 3: Write the implementation**

```js
// append to js/ordini.js
export function applicaPresaInCarico(ordine, presa, now = new Date()) {
  ordine.presaInCarico = presa;
  if (presa && presa.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('In trasporto');
    if (cur < target) {
      ordine.stato = 'In trasporto';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'In trasporto',
        ts: now.toISOString(),
        operatore: presa.firmaAutista || presa.compilataDa,
      });
    }
  }
  return ordine;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/ordini.test.js`
Expected: PASS (existing 4 + 4 new = 8).

- [ ] **Step 5: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: applicaPresaInCarico advances order on confirmation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Pickup form + autista "I miei ordini" integration

**Files:**
- Create: `js/presa-ui.js`
- Modify: `js/ordini-ui.js` (`setCurrentUser`, autista list presa column + click)
- Modify: `js/app.js` (`ordiniUI.setCurrentUser` in startApp)
- Modify: `style.css` (esito pills)

**Interfaces:**
- Consumes: store `getById/save`; ordini `applicaPresaInCarico`.
- Produces: `presa-ui.js` exports `openPresa(ordine, utente, onDone)`. `ordini-ui.js` exports `setCurrentUser(u)`; its `showList(filterAutistaId)` renders, in autista mode (filter present), a "Presa in carico" column and routes row clicks to `openPresa(o, currentUser, () => showList(filterAutistaId))`.

- [ ] **Step 1: Write presa-ui.js**

```js
// js/presa-ui.js
import { save } from './store.js';
import { applicaPresaInCarico } from './ordini.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const ESITI = ['accettato', 'parziale', 'rifiutato'];

export function openPresa(ordine, utente, onDone) {
  crumb().innerHTML = `Presa in carico / <b>${esc(ordine.numero)}</b>`;
  const ruolo = utente && utente.ruolo === 'autista' ? 'autista' : 'ufficio';
  const nome = (utente && utente.nome) || '';
  const prev = ordine.presaInCarico || {};
  const p = {
    compilataDa: nome, ruoloCompilatore: ruolo,
    dataOraRitiro: prev.dataOraRitiro || new Date().toISOString().slice(0, 16),
    esito: prev.esito || 'accettato', motivoEsito: prev.motivoEsito || '',
    note: prev.note || '',
    righe: (ordine.righe || []).map((r, i) => ({ codiceEER: r.codiceEER, qtaEffettiva: (prev.righe && prev.righe[i] && prev.righe[i].qtaEffettiva) || '' })),
    confermata: false, firmaAutista: prev.firmaAutista || '',
  };

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Presa in carico — ${esc(ordine.numero)}`;

  const meta = document.createElement('div'); meta.className = 'ord-meta';
  meta.textContent = `Compilata da: ${nome} (${ruolo})`;

  const field = (label, value, type, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value)); l.append(i); return l;
  };

  const dt = field('Data/ora ritiro', p.dataOraRitiro, 'datetime-local', (x) => { p.dataOraRitiro = x; });

  const el = document.createElement('label'); el.innerHTML = '<span>Esito</span>';
  const es = document.createElement('select');
  es.innerHTML = ESITI.map((e) => `<option${e === p.esito ? ' selected' : ''}>${e}</option>`).join('');
  el.append(es);
  const motivo = field('Motivo', p.motivoEsito, 'text', (x) => { p.motivoEsito = x; });
  const syncMotivo = () => { motivo.style.display = es.value === 'accettato' ? 'none' : ''; };
  es.addEventListener('change', () => { p.esito = es.value; syncMotivo(); });
  syncMotivo();

  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità effettive</legend>';
  (ordine.righe || []).forEach((r, i) => {
    const row = document.createElement('label');
    row.innerHTML = `<span>${esc(r.codiceEER)} — ${esc(r.descrizione)} (stimata: ${esc(r.qtaStimata)})</span>`;
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = p.righe[i].qtaEffettiva;
    inp.placeholder = 'qtà effettiva';
    inp.addEventListener('input', () => { p.righe[i].qtaEffettiva = inp.value; });
    row.append(inp); righeBox.append(row);
  });

  const note = field('Note ritiro', p.note, 'text', (x) => { p.note = x; });

  const confLabel = document.createElement('label'); confLabel.className = 'ms-opt';
  const conf = document.createElement('input'); conf.type = 'checkbox';
  confLabel.append(conf, document.createTextNode(' Confermo la presa in carico'));
  const firma = field('Firma (nome)', p.firmaAutista || nome, 'text', (x) => { p.firmaAutista = x; });

  const err = document.createElement('div'); err.className = 'form-errors'; err.hidden = true;

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const bozza = document.createElement('button'); bozza.type = 'button'; bozza.className = 'btn'; bozza.textContent = 'Salva bozza';
  const conferma = document.createElement('button'); conferma.type = 'submit'; conferma.className = 'btn btn-primary'; conferma.textContent = 'Conferma presa in carico';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.onclick = () => onDone();
  actions.append(conferma, bozza, annulla);

  function persist(confermata) {
    const errs = [];
    if (p.esito !== 'accettato' && !p.motivoEsito.trim()) errs.push('Indica il motivo (esito non accettato).');
    if (confermata && !((p.firmaAutista || '').trim())) errs.push('La firma è obbligatoria per confermare.');
    if (errs.length) { err.hidden = false; err.innerHTML = errs.map((e) => `<div>• ${e}</div>`).join(''); return; }
    p.confermata = confermata;
    applicaPresaInCarico(ordine, p);
    save('ordini', ordine);
    onDone();
  }
  bozza.onclick = () => persist(false);
  form.addEventListener('submit', (ev) => { ev.preventDefault(); persist(true); });

  form.append(meta, dt, el, motivo, righeBox, note, confLabel, firma, err, actions);
  v.append(head, form);
}
```

- [ ] **Step 2: Add setCurrentUser + autista presa column/click to ordini-ui.js**

In `js/ordini-ui.js`, add the import and a module-level user, and import `openPresa`:

```js
import { openPresa } from './presa-ui.js';
let currentUser = null;
export function setCurrentUser(u) { currentUser = u; }
```

In `showList(filterAutistaId)`, when `filterAutistaId` is set (autista mode), add a "Presa in carico" column and route clicks to the presa form. Replace the table header and row loop so that, in autista mode, the extra column and click handler apply:

```js
  const autistaMode = !!filterAutistaId;
  table.innerHTML = '<thead><tr><th>Numero</th><th>Cliente</th><th>Data</th><th>Righe</th><th>Stato</th>'
    + (autistaMode ? '<th>Presa in carico</th>' : '') + '</tr></thead>';
  const tb = document.createElement('tbody');
  for (const o of ordini) {
    const tr = document.createElement('tr'); tr.className = 'linkrow';
    const cliente = (o.cliente && o.cliente.denominazione) || '';
    const presaCol = autistaMode
      ? `<td>${o.presaInCarico && o.presaInCarico.confermata ? '<span class="pill pill-ok">✓ confermata</span>' : '—'}</td>`
      : '';
    tr.innerHTML = `<td>${esc(o.numero)}</td><td>${esc(cliente)}</td><td>${esc((o.dataCreazione || '').slice(0, 10))}</td>`
      + `<td>${summary(o).tipologie}</td><td><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span></td>` + presaCol;
    tr.addEventListener('click', () => autistaMode ? openPresa(o, currentUser, () => showList(filterAutistaId)) : showDetail(o.id));
    tb.append(tr);
  }
```

Keep the rest of `showList` (the head/nuovo/panel assembly) as is.

- [ ] **Step 3: Wire setCurrentUser in app.js**

In `startApp(user)` in `js/app.js`, after `activeUser = user;`, add:

```js
  ordiniUI.setCurrentUser(user);
```

- [ ] **Step 4: Add esito pill CSS**

Append to `style.css`:

```css
.pill-accettato { background: var(--accent-bg); color: var(--accent-ink); }
.pill-parziale { background: var(--giallo-bg); color: var(--giallo); }
.pill-rifiutato { background: var(--rosso-bg); color: var(--rosso); }
```

- [ ] **Step 5: Verify in browser**

Run server. Clear storage + reload to seed users. Login `mario`/`mario` → I miei ordini shows the presa column. Click OL-0001 → pickup form: data/ora default now, esito select (choose "parziale" → Motivo appears), effective qty per line, note, confirm checkbox + firma (prefilled "Mario Rossi"). Click "Conferma presa in carico" → order becomes "In trasporto" (already was) and returns to the list with ✓ confermata. "Salva bozza" stores without confirming. Confirm `node --test` (8 ordini tests) green and `node --check js/presa-ui.js js/ordini-ui.js` clean.

- [ ] **Step 6: Commit**

```bash
git add js/presa-ui.js js/ordini-ui.js js/app.js style.css
git commit -m "feat: pickup form and autista I-miei-ordini presa integration

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Office fallback (detail button + panel) + demo

**Files:**
- Modify: `js/ordini-ui.js` (`showDetail`: "Presa in carico" button + presa panel)
- Modify: `data/demo.json` (example presaInCarico)

**Interfaces:**
- Consumes: `openPresa`, `currentUser` (from Task 2).
- Produces: detail view shows a "Presa in carico" action button and, when present, a presa panel.

- [ ] **Step 1: Add the button + panel to showDetail**

In `js/ordini-ui.js` `showDetail(id)`, add a presa panel before the timeline panel, and a "Presa in carico" button in the actions row. Insert the panel construction (after the idoneità block, before the `statoBox`):

```js
  const presa = o.presaInCarico;
  const presaBox = document.createElement('div');
  const ph = document.createElement('div'); ph.className = 'section-head'; ph.textContent = 'Presa in carico';
  const pp = document.createElement('div'); pp.className = 'panel';
  if (!presa) {
    pp.innerHTML = '<div class="ord-meta" style="margin:0">Non ancora compilata.</div>';
  } else {
    const righe = (presa.righe || []).map((r) => `${esc(r.codiceEER)}: ${esc(r.qtaEffettiva) || '—'}`).join(' · ');
    pp.innerHTML = `<div><span class="pill pill-${esc(presa.esito)}">${esc(presa.esito)}</span>`
      + `${presa.motivoEsito ? ' — ' + esc(presa.motivoEsito) : ''}</div>`
      + `<div class="ord-meta" style="margin:0.4rem 0">${esc((presa.dataOraRitiro || '').replace('T', ' '))} · quantità effettive: ${righe}</div>`
      + `${presa.note ? `<div>Note: ${esc(presa.note)}</div>` : ''}`
      + `<div class="ord-meta" style="margin:0.4rem 0 0">Compilata da ${esc(presa.compilataDa)} (${esc(presa.ruoloCompilatore)})${presa.confermata ? ' · confermata' : ' · bozza'}</div>`;
  }
  presaBox.append(ph, pp);
```

and add `presaBox` to the `stack.append(...)` call (between idoneità and statoBox), e.g. `stack.append(sum, righe, idoneita, presaBox, statoBox);`.

In the detail actions row (where Modifica/Elimina are appended), add:

```js
  const presaBtn = document.createElement('button'); presaBtn.className = 'btn'; presaBtn.textContent = 'Presa in carico';
  presaBtn.addEventListener('click', () => openPresa(o, currentUser, () => showDetail(o.id)));
  actions.append(presaBtn);
```

(append it alongside the existing edit/del buttons in that actions row).

- [ ] **Step 2: Add an example presa to demo**

In `data/demo.json`, add a `presaInCarico` to order `o1` (OL-0001), as a sibling of its `timeline`:

```json
      "presaInCarico": {
        "compilataDa": "Mario Rossi", "ruoloCompilatore": "autista",
        "dataOraRitiro": "2026-07-01T08:05", "esito": "accettato", "motivoEsito": "",
        "note": "Ritiro regolare.",
        "righe": [ { "codiceEER": "150110", "qtaEffettiva": "205 kg" }, { "codiceEER": "200301", "qtaEffettiva": "118 kg" } ],
        "confermata": true, "firmaAutista": "Mario Rossi"
      }
```

(Add a comma after the order's `timeline` array so the JSON stays valid.)

- [ ] **Step 3: Verify in browser**

Run server, reload. Login `admin` → Ordini → open OL-0001: a "Presa in carico" panel shows esito "accettato", effective quantities, note, "Compilata da Mario Rossi (autista) · confermata". Click the "Presa in carico" button → the form opens (ruolo ufficio). Open OL-0003 (no presa) → panel reads "Non ancora compilata.". Confirm `node -e "require('./data/demo.json')"` ok and `node --test` green.

- [ ] **Step 4: Commit**

```bash
git add js/ordini-ui.js data/demo.json
git commit -m "feat: presa-in-carico office button, detail panel, demo example

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 presa data shape → Task 2 (`openPresa` builds it), Task 1 stores it.
- §3 autista "I miei ordini" presa column + click → Task 2.
- §4 form fields, bozza/conferma, validation (motivo/firma) → Task 2; state advance + timeline → Task 1 (`applicaPresaInCarico`).
- §5 office fallback button + presa panel → Task 3.
- §6 architecture (ordini.js, presa-ui.js, ordini-ui.js, app.js) → Tasks 1-3.
- §7 demo example → Task 3.

**Placeholder scan:** No TBD/TODO. Task 2/3 reference existing `ordini-ui.js` functions (`summary`, `statoClass`, `esc`, `showDetail`, `showList`) defined in Module #2; the inserted blocks name them as consumed. No code step is abstract.

**Type consistency:** `applicaPresaInCarico(ordine, presa, now?)` consistent (Tasks 1, 2). `openPresa(ordine, utente, onDone)` consistent (Tasks 2, 3). `presaInCarico` shape (compilataDa, ruoloCompilatore, dataOraRitiro, esito, motivoEsito, note, righe[{codiceEER,qtaEffettiva}], confermata, firmaAutista) consistent across form (Task 2), panel (Task 3), demo (Task 3), and the pure applier (Task 1). `setCurrentUser(u)` / `currentUser` consistent (Task 2 defines, Tasks 2-3 use; app.js calls in Task 2). esito pill classes (`pill-accettato/parziale/rifiutato`) defined in Task 2 CSS, used in Tasks 2-3.
