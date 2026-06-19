# Consegna a Destino (H) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the delivery-to-destination step that closes the order cycle: from "In trasporto" the operator records accepted quantities, outcome, and the recipient's signature, advancing the order to "Concluso".

**Architecture:** Mirrors the presa-in-carico pattern but at order level. A pure `applicaConsegna` in `ordini.js` (unit-tested) applies the delivery; a new `consegna-ui.js` renders the delivery form over all order lines (flattened from tappe); `ordini-ui.js` adds a "Consegna a destino" button (from In trasporto) and a delivery panel.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- `ordine.consegna` stored on the order: `{ compilataDa, ruoloCompilatore, dataOraConsegna, esito, motivoEsito, righe:[{rif,qtaAccettata}], note, confermata, firmaDestinatario }`. `esito ∈ 'accettata'|'parziale'|'respinta'`.
- `applicaConsegna(ordine, consegna, now?)`: sets `ordine.consegna`; if confermata and order state is before 'Concluso' (known state), set `stato='Concluso'` + timeline `{stato:'Concluso',ts,operatore: firmaDestinatario||compilataDa}`; idempotent.
- Delivery rows = all `tappe[].righe` flattened; row label/key = `codiceEER || descrizione`.
- "Consegna a destino" button visible only from state 'In trasporto' onward. Available to autista and ufficio.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/
├── ordini.js     # MODIFY — applicaConsegna(ordine, consegna, now?) (pure, tested)
├── consegna-ui.js# NEW — openConsegna(ordine, utente, onDone): delivery form
├── ordini-ui.js  # MODIFY — "Consegna a destino" button (from In trasporto) + delivery panel in showDetail
└── ...
data/demo.json    # MODIFY — example consegna on a Concluso order (o2)
style.css         # MODIFY — esito pills (accettata/respinta)
test/ordini.test.js # MODIFY — applicaConsegna
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: applicaConsegna (pure)

**Files:**
- Modify: `js/ordini.js`
- Test: `test/ordini.test.js`

**Interfaces:**
- Consumes: `STATI`.
- Produces: `applicaConsegna(ordine, consegna, now = new Date()) → ordine`. Sets `ordine.consegna = consegna`; if `consegna.confermata` and the order's state index is before 'Concluso', sets `stato='Concluso'` and appends `{ stato:'Concluso', ts: now.toISOString(), operatore: consegna.firmaDestinatario || consegna.compilataDa }`. Idempotent; unknown state ignored.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/ordini.test.js
import { applicaConsegna } from '../js/ordini.js';

const nowC = new Date('2026-07-02T16:00:00');

test('confirmed consegna advances to Concluso with a timeline event', () => {
  const o = { stato: 'In trasporto', timeline: [{ stato: 'In trasporto', ts: 'x', operatore: 'A' }] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio', firmaDestinatario: 'Bianchi' }, nowC);
  assert.equal(o.consegna.confermata, true);
  assert.equal(o.stato, 'Concluso');
  assert.equal(o.timeline.length, 2);
  assert.equal(o.timeline[1].stato, 'Concluso');
  assert.equal(o.timeline[1].operatore, 'Bianchi');
});

test('bozza consegna does not change state', () => {
  const o = { stato: 'In trasporto', timeline: [] };
  applicaConsegna(o, { confermata: false, compilataDa: 'X' }, nowC);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.consegna.confermata, false);
});

test('consegna is idempotent once Concluso', () => {
  const o = { stato: 'Concluso', timeline: [{ stato: 'Concluso', ts: 'x', operatore: 'A' }] };
  applicaConsegna(o, { confermata: true, compilataDa: 'X' }, nowC);
  assert.equal(o.timeline.length, 1);
});

test('consegna operatore falls back to compilataDa', () => {
  const o = { stato: 'In trasporto', timeline: [] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio' }, nowC);
  assert.equal(o.timeline[0].operatore, 'Ufficio');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/ordini.test.js`
Expected: FAIL — `applicaConsegna is not a function`.

- [ ] **Step 3: Write the implementation**

```js
// append to js/ordini.js
export function applicaConsegna(ordine, consegna, now = new Date()) {
  ordine.consegna = consegna;
  if (consegna && consegna.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('Concluso');
    if (cur >= 0 && cur < target) {
      ordine.stato = 'Concluso';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'Concluso', ts: now.toISOString(), operatore: consegna.firmaDestinatario || consegna.compilataDa,
      });
    }
  }
  return ordine;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/ordini.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: applicaConsegna advances order to Concluso on confirmation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Delivery form + detail button/panel + demo

**Files:**
- Create: `js/consegna-ui.js`
- Modify: `js/ordini-ui.js` (detail button + panel)
- Modify: `style.css` (esito pills)
- Modify: `data/demo.json` (consegna on o2)

**Interfaces:**
- Consumes: store `save`; ordini `applicaConsegna`, `normalizzaOrdine`, `STATI`.
- Produces: `consegna-ui.js` exports `openConsegna(ordine, utente, onDone)`. ordini-ui detail shows a "Consegna a destino" button (state ≥ In trasporto) and a consegna panel.

- [ ] **Step 1: Write consegna-ui.js**

```js
// js/consegna-ui.js
import { save } from './store.js';
import { applicaConsegna, normalizzaOrdine } from './ordini.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const ESITI = ['accettata', 'parziale', 'respinta'];

export function openConsegna(ordine, utente, onDone) {
  normalizzaOrdine(ordine);
  crumb().innerHTML = `Consegna / <b>${esc(ordine.numero)}</b>`;
  const ruolo = utente && utente.ruolo === 'autista' ? 'autista' : 'ufficio';
  const nome = (utente && utente.nome) || '';
  const righeFlat = ordine.tappe.flatMap((t) => t.righe || []);
  const prev = ordine.consegna || {};
  const c = {
    compilataDa: nome, ruoloCompilatore: ruolo,
    dataOraConsegna: prev.dataOraConsegna || new Date().toISOString().slice(0, 16),
    esito: prev.esito || 'accettata', motivoEsito: prev.motivoEsito || '',
    note: prev.note || '',
    righe: righeFlat.map((r, i) => ({ rif: r.codiceEER || r.descrizione, qtaAccettata: (prev.righe && prev.righe[i] && prev.righe[i].qtaAccettata) || '' })),
    confermata: false, firmaDestinatario: prev.firmaDestinatario || '',
  };

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Consegna a destino — ${esc(ordine.numero)}`;
  const meta = document.createElement('div'); meta.className = 'ord-meta'; meta.textContent = `Compilata da: ${nome} (${ruolo})`;

  const field = (label, value, type, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value)); l.append(i); return l;
  };

  const dt = field('Data/ora consegna', c.dataOraConsegna, 'datetime-local', (x) => { c.dataOraConsegna = x; });

  const el = document.createElement('label'); el.innerHTML = '<span>Esito</span>';
  const es = document.createElement('select');
  es.innerHTML = ESITI.map((e) => `<option${e === c.esito ? ' selected' : ''}>${e}</option>`).join('');
  el.append(es);
  const motivo = field('Motivo', c.motivoEsito, 'text', (x) => { c.motivoEsito = x; });
  const syncMotivo = () => { motivo.style.display = es.value === 'accettata' ? 'none' : ''; };
  es.addEventListener('change', () => { c.esito = es.value; syncMotivo(); });
  syncMotivo();

  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità accettate a destino</legend>';
  righeFlat.forEach((r, i) => {
    const row = document.createElement('label');
    row.innerHTML = `<span>${esc(r.codiceEER || r.descrizione)} (ritirata: ${esc(r.qtaStimata || r.peso || '')})</span>`;
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = c.righe[i].qtaAccettata; inp.placeholder = 'qtà accettata';
    inp.addEventListener('input', () => { c.righe[i].qtaAccettata = inp.value; });
    row.append(inp); righeBox.append(row);
  });

  const note = field('Note consegna', c.note, 'text', (x) => { c.note = x; });

  const confLabel = document.createElement('label'); confLabel.className = 'ms-opt';
  const conf = document.createElement('input'); conf.type = 'checkbox';
  confLabel.append(conf, document.createTextNode(' Confermo la consegna'));
  const firma = field('Firma destinatario', c.firmaDestinatario, 'text', (x) => { c.firmaDestinatario = x; });

  const err = document.createElement('div'); err.className = 'form-errors'; err.hidden = true;
  const actions = document.createElement('div'); actions.className = 'form-actions';
  const bozza = document.createElement('button'); bozza.type = 'button'; bozza.className = 'btn'; bozza.textContent = 'Salva bozza';
  const conferma = document.createElement('button'); conferma.type = 'submit'; conferma.className = 'btn btn-primary'; conferma.textContent = 'Conferma consegna';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.onclick = () => onDone();
  actions.append(conferma, bozza, annulla);

  function persist(confermata) {
    const errs = [];
    if (c.esito !== 'accettata' && !c.motivoEsito.trim()) errs.push('Indica il motivo (esito non accettata).');
    if (confermata && !conf.checked) errs.push('Spunta "Confermo la consegna" per confermare.');
    if (confermata && !((c.firmaDestinatario || '').trim())) errs.push('La firma del destinatario è obbligatoria per confermare.');
    if (errs.length) { err.hidden = false; err.innerHTML = errs.map((e) => `<div>• ${e}</div>`).join(''); return; }
    c.confermata = confermata;
    applicaConsegna(ordine, c);
    save('ordini', ordine);
    onDone();
  }
  bozza.onclick = () => persist(false);
  form.addEventListener('submit', (ev) => { ev.preventDefault(); persist(true); });

  form.append(meta, dt, el, motivo, righeBox, note, confLabel, firma, err, actions);
  v.append(head, form);
}
```

- [ ] **Step 2: Add the button + panel to showDetail**

In `js/ordini-ui.js`, import `openConsegna` and `STATI`:

```js
import { openConsegna } from './consegna-ui.js';
```

(ensure `STATI` is already imported from `./ordini.js`; it is.)

In `showDetail`, add a consegna panel (after the presa/tappe area, before timeline) and a "Consegna a destino" button in the actions row. Build the panel:

```js
  const consegna = o.consegna;
  const consegnaBox = document.createElement('div');
  const ch = document.createElement('div'); ch.className = 'section-head'; ch.textContent = 'Consegna a destino';
  const cp = document.createElement('div'); cp.className = 'panel';
  if (!consegna) {
    cp.innerHTML = '<div class="ord-meta" style="margin:0">Non ancora consegnato.</div>';
  } else {
    const righe = (consegna.righe || []).map((r) => `${esc(r.rif)}: ${esc(r.qtaAccettata) || '—'}`).join(' · ');
    cp.innerHTML = `<div><span class="pill pill-${esc(consegna.esito)}">${esc(consegna.esito)}</span>${consegna.motivoEsito ? ' — ' + esc(consegna.motivoEsito) : ''}</div>`
      + `<div class="ord-meta" style="margin:0.4rem 0">${esc((consegna.dataOraConsegna || '').replace('T', ' '))} · accettate: ${righe}</div>`
      + `${consegna.note ? `<div>Note: ${esc(consegna.note)}</div>` : ''}`
      + `<div class="ord-meta" style="margin:0.4rem 0 0">Ricevuta da ${esc(consegna.firmaDestinatario)} · ${esc(consegna.compilataDa)} (${esc(consegna.ruoloCompilatore)})${consegna.confermata ? ' · confermata' : ' · bozza'}</div>`;
  }
  consegnaBox.append(ch, cp);
```

Add `consegnaBox` to the detail `stack.append(...)` (after the presa/tappe wrapper, before the timeline `statoBox`).

In the actions row (where Modifica/Elimina/Presa are appended), add the consegna button only from In trasporto onward:

```js
  if (STATI.indexOf(o.stato) >= STATI.indexOf('In trasporto')) {
    const cbtn = document.createElement('button'); cbtn.className = 'btn'; cbtn.textContent = 'Consegna a destino';
    cbtn.addEventListener('click', () => openConsegna(o, currentUser, () => showDetail(o.id)));
    actions.append(cbtn);
  }
```

- [ ] **Step 3: Add esito pill CSS**

Append to `style.css`:

```css
.pill-accettata { background: var(--accent-bg); color: var(--accent-ink); }
.pill-respinta { background: var(--rosso-bg); color: var(--rosso); }
```

(`.pill-parziale` already exists from the presa module.)

- [ ] **Step 4: Demo consegna on o2**

In `data/demo.json`, add a `consegna` to order `o2` (Concluso), as a sibling of its `timeline`/`tappe`:

```json
      "consegna": {
        "compilataDa": "Luca Bianchi", "ruoloCompilatore": "autista",
        "dataOraConsegna": "2026-05-22T15:20", "esito": "accettata", "motivoEsito": "",
        "righe": [ { "rif": "200301", "qtaAccettata": "295 kg" } ],
        "note": "Consegna regolare.", "confermata": true, "firmaDestinatario": "Resp. impianto"
      }
```

(o2 has one tappa with one riga EER 200301; add a comma so the JSON stays valid.)

- [ ] **Step 5: Verify**

Run: `node --check js/consegna-ui.js js/ordini-ui.js` clean; `node --test` green; `node -e "require('./data/demo.json')"` valid.
Browser: clear storage + reload, login admin → Ordini di lavoro → open OL-0001 (In trasporto) → "Consegna a destino" button present → fill accepted quantities, esito accettata, sign destinatario, confirm → order becomes Concluso, consegna panel shows. Open OL-0002 → consegna panel shows the demo delivery. A Bozza order shows no consegna button.

- [ ] **Step 6: Commit**

```bash
git add js/consegna-ui.js js/ordini-ui.js style.css data/demo.json
git commit -m "feat: consegna a destino form, detail button/panel, demo

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 consegna data shape → Task 2 (form builds it), Task 1 stores it.
- §3 applicaConsegna (Concluso + timeline, idempotent) → Task 1.
- §4 form (flatten tappe rows, esito/motivo, qta accettate, note, conferma+firma) → Task 2; detail button (from In trasporto) + panel → Task 2.
- §5 demo → Task 2.

**Placeholder scan:** No TBD/TODO. Task 2 mirrors the existing presa-ui structure; all helpers (`save`, `applicaConsegna`, `normalizzaOrdine`, `esc`, `STATI`, `currentUser`) are defined/imported.

**Type consistency:** `applicaConsegna(ordine, consegna, now?)` consistent (Tasks 1, 2). `openConsegna(ordine, utente, onDone)` consistent (Task 2 def + ordini-ui caller). `consegna` shape (`compilataDa, ruoloCompilatore, dataOraConsegna, esito, motivoEsito, righe[{rif,qtaAccettata}], note, confermata, firmaDestinatario`) consistent across form (Task 2), panel (Task 2), demo (Task 2), pure applier (Task 1). esito pill classes `pill-accettata/parziale/respinta` defined (Task 2 CSS, parziale pre-existing) and used. Button gate uses `STATI.indexOf(o.stato) >= STATI.indexOf('In trasporto')`.
