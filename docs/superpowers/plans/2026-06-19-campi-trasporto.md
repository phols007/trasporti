# Campi Extra Ordine Trasporto (F.1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add management fields (vettore, tariffa, riferimento cliente, tipo servizio, consegna prevista) to `trasporto`-category orders, shown in the order form and detail; rifiuti orders unaffected.

**Architecture:** UI/data-only change in `ordini-ui.js`: the order form renders a "Dettagli trasporto" fieldset when the category is `trasporto`, and the detail renders a matching panel. No new modules, no pure logic, no new tests.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` has `{ "type": "module" }`.
- New fields exist only on `categoria === 'trasporto'` orders, at order level, all optional: `vettore{nominativo,piva,targa}`, `tariffa{imponibile,iva,modalita}` (modalita ∈ 'a viaggio'|'a peso'|'a km'), `riferimentoCliente`, `tipoServizio` (∈ 'completo'|'groupage'|'espresso'|'dedicato'), `consegnaPrevista` (datetime).
- rifiuti orders unchanged. No logic/idoneità/numbering changes.
- Tests run with `node --test`; app served via `python3 -m http.server`.

---

## File Structure

```
js/ordini-ui.js   # MODIFY — showForm: trasporto-only "Dettagli trasporto" fieldset; showDetail: trasporto-only panel
data/demo.json    # MODIFY — example values on o5 (trasporto)
```

Run app: `python3 -m http.server 8000`. Run tests: `node --test`.

---

## Task 1: Trasporto fields in form + detail + demo

**Files:**
- Modify: `js/ordini-ui.js`
- Modify: `data/demo.json`

**Interfaces:**
- Consumes: existing `field`, `selectField`, `esc` helpers; `cat` (resolved category in showForm); `o.categoria` (showDetail).
- Produces: the trasporto order carries `vettore/tariffa/riferimentoCliente/tipoServizio/consegnaPrevista`; form edits them; detail displays them.

- [ ] **Step 1: Add the "Dettagli trasporto" fieldset to showForm**

In `js/ordini-ui.js` `showForm`, build a trasporto-only fieldset and include it in the form append only when `cat === 'trasporto'`. Note: the local `field(label, value, oninput)` helper builds a text input; for the datetime field build the input manually. Add this block before the final `form.append(...)`:

```js
  let fsTrasporto = null;
  if (cat === 'trasporto') {
    o.vettore = o.vettore || {}; o.tariffa = o.tariffa || {};
    fsTrasporto = document.createElement('fieldset');
    fsTrasporto.innerHTML = '<legend>Dettagli trasporto</legend>';

    const vfs = document.createElement('fieldset'); vfs.innerHTML = '<legend>Vettore (vuoto = mezzo proprio)</legend>';
    vfs.append(
      field('Nominativo', o.vettore.nominativo, (x) => { o.vettore.nominativo = x; }),
      field('P.IVA', o.vettore.piva, (x) => { o.vettore.piva = x; }),
      field('Targa esterna', o.vettore.targa, (x) => { o.vettore.targa = x; }),
    );

    const tfs = document.createElement('fieldset'); tfs.innerHTML = '<legend>Tariffa</legend>';
    tfs.append(
      field('Imponibile', o.tariffa.imponibile, (x) => { o.tariffa.imponibile = x; }),
      field('IVA', o.tariffa.iva, (x) => { o.tariffa.iva = x; }),
      selectField('Modalità', o.tariffa.modalita, [['a viaggio', 'a viaggio'], ['a peso', 'a peso'], ['a km', 'a km']], (x) => { o.tariffa.modalita = x; }),
    );

    // consegna prevista — datetime-local built manually
    const cl = document.createElement('label'); cl.innerHTML = '<span>Consegna prevista</span>';
    const ci = document.createElement('input'); ci.type = 'datetime-local'; ci.value = o.consegnaPrevista || '';
    ci.addEventListener('input', () => { o.consegnaPrevista = ci.value; });
    cl.append(ci);

    fsTrasporto.append(
      vfs, tfs,
      field('Riferimento cliente / commessa', o.riferimentoCliente, (x) => { o.riferimentoCliente = x; }),
      selectField('Tipo servizio', o.tipoServizio, [['completo', 'completo'], ['groupage', 'groupage'], ['espresso', 'espresso'], ['dedicato', 'dedicato']], (x) => { o.tipoServizio = x; }),
      cl,
    );
  }
```

Then include `fsTrasporto` in the form's append list when present. Find the existing `form.append(...)` (e.g. `form.append(fsHead, tappeBox, addTappa, fsWarn, actions)` or the rifiuti/trasporto split from F) and insert `fsTrasporto` before `actions` when `cat === 'trasporto'`. For example, build the parts array:

```js
  const parts = [fsHead, tappeBox, addTappa];
  if (cat !== 'trasporto') parts.push(fsWarn);
  if (fsTrasporto) parts.push(fsTrasporto);
  parts.push(actions);
  form.append(...parts);
```

(Adapt to the actual variable names in the current function; the key is: append `fsTrasporto` for trasporto, keep `fsWarn` only for rifiuti.)

- [ ] **Step 2: Add the "Dettaglio trasporto" panel to showDetail**

In `js/ordini-ui.js` `showDetail`, after the tappe panels are built and before the idoneità/timeline, add a trasporto-only panel and include it in the `stack.append(...)`:

```js
  let trasportoBox = null;
  if (o.categoria === 'trasporto') {
    const v = o.vettore || {}; const t = o.tariffa || {};
    const vettoreTxt = (v.nominativo || v.piva || v.targa)
      ? [v.nominativo, v.piva, v.targa].filter(Boolean).map(esc).join(' · ')
      : 'mezzo proprio';
    const tariffaTxt = [t.imponibile ? '€ ' + esc(t.imponibile) : '', t.iva ? 'IVA ' + esc(t.iva) : '', t.modalita ? esc(t.modalita) : '']
      .filter(Boolean).join(' · ') || '—';
    trasportoBox = document.createElement('div');
    const th = document.createElement('div'); th.className = 'section-head'; th.textContent = 'Dettaglio trasporto';
    const tp = document.createElement('div'); tp.className = 'panel';
    tp.innerHTML = `<div>Vettore: ${vettoreTxt}</div>`
      + `<div>Tariffa: ${tariffaTxt}</div>`
      + `<div>Riferimento: ${esc(o.riferimentoCliente) || '—'}</div>`
      + `<div>Tipo servizio: ${esc(o.tipoServizio) || '—'}</div>`
      + `<div>Consegna prevista: ${esc((o.consegnaPrevista || '').replace('T', ' ')) || '—'}</div>`;
    trasportoBox.append(th, tp);
  }
```

Insert `trasportoBox` into the existing `stack.append(...)` call — e.g. add `...(trasportoBox ? [trasportoBox] : [])` to the arguments, placed after the tappe wrapper and before the timeline/state box.

- [ ] **Step 3: Add example values to demo o5**

In `data/demo.json`, on order `o5` (the trasporto order), add these keys (as siblings of `tappe`/`timeline`):

```json
      "vettore": { "nominativo": "", "piva": "", "targa": "" },
      "tariffa": { "imponibile": "350", "iva": "22%", "modalita": "a viaggio" },
      "riferimentoCliente": "ORD-2026-114",
      "tipoServizio": "dedicato",
      "consegnaPrevista": "2026-07-04T16:00",
```

(Add a comma so the JSON stays valid.)

- [ ] **Step 4: Verify**

Run: `node --check js/ordini-ui.js` → clean. `node --test` → 53 pass. `node -e "require('./data/demo.json')"` → valid.
Browser: server, clear storage + reload, login admin → Trasporti → OL-0005 → detail shows "Dettaglio trasporto" panel (Vettore: mezzo proprio, Tariffa: € 350 · IVA 22% · a viaggio, Riferimento ORD-2026-114, Tipo servizio dedicato, Consegna 2026-07-04 16:00). "+ Nuovo trasporto" form shows the "Dettagli trasporto" fieldset; a Rifiuti order shows neither.

- [ ] **Step 5: Commit**

```bash
git add js/ordini-ui.js data/demo.json
git commit -m "feat: trasporto order fields (vettore, tariffa, riferimento, servizio, consegna)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:** §2 fields → Step 1 (form) + Step 3 (demo); §3 form fieldset → Step 1; §3 detail panel → Step 2; §4 demo → Step 3. All covered.

**Placeholder scan:** No TBD/TODO. Each step shows full code. The "adapt to actual variable names" note in Step 1 is bounded: the only requirement is that `fsTrasporto` is appended for trasporto and `fsWarn` stays rifiuti-only (already the F behavior).

**Type consistency:** Field paths `o.vettore.{nominativo,piva,targa}`, `o.tariffa.{imponibile,iva,modalita}`, `o.riferimentoCliente`, `o.tipoServizio`, `o.consegnaPrevista` identical between form (Step 1), detail (Step 2), and demo (Step 3). `field(label,value,oninput)` / `selectField(label,value,options,oninput)` match existing ordini-ui helper signatures.
