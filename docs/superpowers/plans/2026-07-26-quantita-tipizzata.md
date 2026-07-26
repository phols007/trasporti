# Quantità Tipizzata (Modulo K) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portare le quantità dell'ordine da testo libero a valore numerico con unità di misura, rendendole calcolabili e sbloccando FIR e registro cronologico.

**Architecture:** Un modulo puro `js/quantita.js` definisce la forma del dato e le sue conversioni; un modulo DOM `js/qta-field.js` fornisce l'unico controllo di inserimento usato dalle tre viste che raccolgono quantità. I tre campi testuali (`qtaStimata`, `qtaEffettiva`, `qtaAccettata`) vengono sostituiti da un unico nome `qta` che contiene sempre un oggetto, così nessun campo ospita due tipi diversi e non serve codice a doppio percorso.

**Tech Stack:** JavaScript ES modules puri, nessuna dipendenza, test con `node --test`.

**Spec:** `docs/superpowers/specs/2026-07-26-quantita-tipizzata-design.md`

## Global Constraints

- Nessuna dipendenza esterna, nessun build step.
- `js/quantita.js` deve restare puro: nessun accesso a DOM o `localStorage`.
- Unità ammesse, esattamente: `['kg', 't', 'l', 'mc']`.
- Numeri mostrati in stile italiano: virgola decimale, nessuno zero superfluo (`1.5` → `'1,5'`).
- Segnaposto per quantità assente: `'—'` (em dash, U+2014).
- Copy UI in italiano; colori solo da custom properties di `:root`.
- Baseline: 85 test verdi prima di iniziare.
- Commit in inglese, prefissi `feat:` / `fix:` / `test:`.

---

### Task 1: Modulo quantità

**Files:**
- Create: `js/quantita.js`
- Test: `test/quantita.test.js`

**Interfaces:**
- Produces: `UNITA` (array di stringhe), `creaQta(valore, unita) → { valore, unita }`, `leggiQta(x) → { valore, unita }`, `formattaQta(x) → string`.

- [ ] **Step 1: Scrivere i test**

Creare `test/quantita.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITA, creaQta, leggiQta, formattaQta } from '../js/quantita.js';

test('UNITA elenca le unità ammesse', () => {
  assert.deepEqual(UNITA, ['kg', 't', 'l', 'mc']);
});

test('creaQta converte numeri e stringhe', () => {
  assert.deepEqual(creaQta('200', 'kg'), { valore: 200, unita: 'kg' });
  assert.deepEqual(creaQta(200, 'kg'), { valore: 200, unita: 'kg' });
  assert.deepEqual(creaQta('1,5', 't'), { valore: 1.5, unita: 't' });
  assert.deepEqual(creaQta('1.5', 't'), { valore: 1.5, unita: 't' });
});

test('creaQta azzera i valori non numerici o vuoti', () => {
  assert.deepEqual(creaQta('', 'kg'), { valore: null, unita: 'kg' });
  assert.deepEqual(creaQta('abc', 'kg'), { valore: null, unita: 'kg' });
  assert.deepEqual(creaQta(null, 'kg'), { valore: null, unita: 'kg' });
});

test('creaQta scarta le unità non ammesse', () => {
  assert.deepEqual(creaQta('10', 'quintali'), { valore: 10, unita: '' });
  assert.deepEqual(creaQta('10', ''), { valore: 10, unita: '' });
});

test('creaQta rifiuta i valori negativi', () => {
  assert.deepEqual(creaQta('-5', 'kg'), { valore: null, unita: 'kg' });
});

test('leggiQta normalizza qualunque input senza lanciare', () => {
  assert.deepEqual(leggiQta({ valore: 200, unita: 'kg' }), { valore: 200, unita: 'kg' });
  assert.deepEqual(leggiQta('200 kg'), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(undefined), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(null), { valore: null, unita: '' });
  assert.deepEqual(leggiQta(200), { valore: null, unita: '' });
  assert.deepEqual(leggiQta({}), { valore: null, unita: '' });
});

test('formattaQta compone valore e unità', () => {
  assert.equal(formattaQta({ valore: 200, unita: 'kg' }), '200 kg');
  assert.equal(formattaQta({ valore: 1.5, unita: 't' }), '1,5 t');
  assert.equal(formattaQta({ valore: 200, unita: '' }), '200');
});

test('formattaQta usa il segnaposto quando manca il valore', () => {
  assert.equal(formattaQta({ valore: null, unita: 'kg' }), '—');
  assert.equal(formattaQta(undefined), '—');
  assert.equal(formattaQta('200 kg'), '—');
});
```

- [ ] **Step 2: Eseguire i test per verificare che falliscano**

Run: `node --test test/quantita.test.js`
Expected: FAIL, il modulo `../js/quantita.js` non esiste (`ERR_MODULE_NOT_FOUND`).

- [ ] **Step 3: Implementare il modulo**

Creare `js/quantita.js`:

```js
// js/quantita.js — forma e conversioni della quantità (puro)
export const UNITA = ['kg', 't', 'l', 'mc'];

const VUOTA = { valore: null, unita: '' };

function numero(x) {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(String(x).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function creaQta(valore, unita) {
  return { valore: numero(valore), unita: UNITA.includes(unita) ? unita : '' };
}

export function leggiQta(x) {
  if (!x || typeof x !== 'object') return { ...VUOTA };
  return { valore: numero(x.valore), unita: UNITA.includes(x.unita) ? x.unita : '' };
}

export function formattaQta(x) {
  const q = leggiQta(x);
  if (q.valore === null) return '—';
  const n = String(q.valore).replace('.', ',');
  return q.unita ? `${n} ${q.unita}` : n;
}
```

- [ ] **Step 4: Eseguire i test per verificare che passino**

Run: `node --test test/quantita.test.js`
Expected: PASS, 8 test.

- [ ] **Step 5: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS, 93 test.

- [ ] **Step 6: Commit**

```bash
git add js/quantita.js test/quantita.test.js
git commit -m "feat: quantita module with typed value and unit"
```

---

### Task 2: Controllo di inserimento condiviso

**Files:**
- Create: `js/qta-field.js`
- Modify: `style.css` (regola `.qta-field`)

**Interfaces:**
- Consumes: `UNITA`, `creaQta`, `leggiQta` dal Task 1.
- Produces: `qtaField(label, qta, onChange) → HTMLLabelElement`. `onChange` riceve un oggetto `{ valore, unita }` già normalizzato.

Nessun test automatico: è codice DOM, non coperto dalla suite di questo progetto. La verifica avviene nel Task 6 con lo smoke test.

- [ ] **Step 1: Creare il modulo**

Creare `js/qta-field.js`:

```js
// js/qta-field.js — controllo condiviso per l'inserimento di una quantità
import { UNITA, creaQta, leggiQta } from './quantita.js';

export function qtaField(label, qta, onChange) {
  const q = leggiQta(qta);
  const wrap = document.createElement('label');
  wrap.innerHTML = `<span>${label}</span>`;

  const row = document.createElement('div');
  row.className = 'qta-field';

  const num = document.createElement('input');
  num.type = 'number'; num.step = 'any'; num.min = '0';
  num.placeholder = 'quantità';
  num.value = q.valore === null ? '' : String(q.valore);

  const sel = document.createElement('select');
  sel.innerHTML = '<option value="">unità</option>'
    + UNITA.map((u) => `<option value="${u}"${u === q.unita ? ' selected' : ''}>${u}</option>`).join('');

  const notifica = () => onChange(creaQta(num.value, sel.value));
  num.addEventListener('input', notifica);
  sel.addEventListener('change', notifica);

  row.append(num, sel);
  wrap.append(row);
  return wrap;
}
```

- [ ] **Step 2: Aggiungere lo stile**

In `style.css`, dopo la riga `.form-actions { ... }`, aggiungere:

```css
.qta-field { display: flex; gap: 0.5rem; }
.qta-field input { flex: 1; }
.qta-field select { flex: none; width: 6rem; }
```

- [ ] **Step 3: Verificare la sintassi**

Run: `node --check js/qta-field.js && node --test`
Expected: nessun output da `node --check`; test PASS, 93 test.

- [ ] **Step 4: Commit**

```bash
git add js/qta-field.js style.css
git commit -m "feat: shared qtaField control for entering a quantity"
```

---

### Task 3: Form e dettaglio dell'ordine

**Files:**
- Modify: `js/ordini-ui.js` (import; tabella dettaglio riga ~111; riepilogo consegna riga ~160; form riga ~323; creazione righe ~335 e ~345)

**Interfaces:**
- Consumes: `formattaQta` dal Task 1, `qtaField` dal Task 2.
- Produces: le righe d'ordine dei rifiuti portano `qta: { valore, unita }` e `colli` numerico. Le viste che leggono le righe devono usare `formattaQta(r.qta)`.

- [ ] **Step 1: Aggiungere gli import**

In `js/ordini-ui.js`, dopo la riga `import { openConsegna } from './consegna-ui.js';`, aggiungere:

```js
import { creaQta, formattaQta } from './quantita.js';
import { qtaField } from './qta-field.js';
```

- [ ] **Step 2: Tabella di dettaglio dell'ordine**

Sostituire la riga della tabella righe rifiuti (contiene `esc(r.qtaStimata)`):

```js
        tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td><td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td><td>${esc(formattaQta(r.qta))}</td><td>${esc(r.colli)}</td>`;
```

- [ ] **Step 3: Riepilogo della consegna**

Sostituire la riga che compone il riepilogo consegna (contiene `r.qtaAccettata`):

```js
    const righe = (consegna.righe || []).map((r) => `${esc(r.rif)}: ${esc(formattaQta(r.qta))}`).join(' · ');
```

`formattaQta` restituisce già `'—'` quando la quantità manca, quindi il fallback `|| '—'` precedente non serve più.

- [ ] **Step 4: Form della riga**

Sostituire le tre chiamate `field(...)` della card riga:

```js
          card.append(
            qtaField('Quantità', r.qta, (q) => { r.qta = q; }),
            field('Colli', r.colli, (x) => { r.colli = x === '' ? null : Number(x); }, 'number'),
            field('Imballaggio', r.imballaggio, (x) => { r.imballaggio = x; }),
          );
```

- [ ] **Step 5: Creazione di nuove righe**

Nelle due creazioni di riga (da anagrafica e da catalogo EER), sostituire `qtaStimata: '', colli: ''` con la forma tipizzata. Riga da anagrafica:

```js
        tappa.righe.push({ source: 'anagrafica', rifiutoId: r.id, codiceEER: r.codiceEER, descrizione: r.descrizione, pericoloso: !!r.pericoloso, statoFisico: r.statoFisico, adr: r.adr || {}, qta: creaQta(null, ''), colli: null, imballaggio: '' });
```

Riga da catalogo EER:

```js
          opt.onclick = () => { tappa.righe.push({ source: 'eer', codiceEER: e.codice, descrizione: e.descrizione, pericoloso: !!e.pericoloso, statoFisico: '', adr: {}, qta: creaQta(null, ''), colli: null, imballaggio: '' }); eerInput.value = ''; eerRes.hidden = true; renderRighe(); renderWarns(); };
```

- [ ] **Step 6: Verificare sintassi e suite**

Run: `node --check js/ordini-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 93 test.

- [ ] **Step 7: Commit**

```bash
git add js/ordini-ui.js
git commit -m "feat: typed quantity in order form and detail"
```

---

### Task 4: Presa in carico

**Files:**
- Modify: `js/presa-ui.js` (import; costruzione righe riga 21; blocco quantità righe 49-57)

**Interfaces:**
- Consumes: `formattaQta` dal Task 1, `qtaField` dal Task 2.
- Produces: `presaInCarico.righe[]` porta `{ codiceEER, qta }` invece di `{ codiceEER, qtaEffettiva }`.

- [ ] **Step 1: Aggiungere gli import**

In `js/presa-ui.js`, dopo `import { applicaPresaInCarico } from './ordini.js';`:

```js
import { formattaQta, creaQta } from './quantita.js';
import { qtaField } from './qta-field.js';
```

- [ ] **Step 2: Costruire le righe nel nuovo formato**

Sostituire la riga che costruisce `righe` in `p`:

```js
    righe: (tappa.righe || []).map((r, i) => ({
      codiceEER: r.codiceEER || r.descrizione,
      qta: (prev.righe && prev.righe[i] && prev.righe[i].qta) || creaQta(null, ''),
    })),
```

- [ ] **Step 3: Usare il controllo condiviso**

Sostituire il blocco `righeBox` (le righe che creano `row`, `inp` e i relativi listener):

```js
  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità effettive</legend>';
  (tappa.righe || []).forEach((r, i) => {
    const etichetta = `${esc(r.codiceEER || r.descrizione)} — ${esc(r.descrizione)} (stimata: ${esc(formattaQta(r.qta))})`;
    righeBox.append(qtaField(etichetta, p.righe[i].qta, (q) => { p.righe[i].qta = q; }));
  });
```

- [ ] **Step 4: Verificare sintassi e suite**

Run: `node --check js/presa-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 93 test.

- [ ] **Step 5: Commit**

```bash
git add js/presa-ui.js
git commit -m "feat: typed quantity in presa in carico"
```

---

### Task 5: Consegna a destino

**Files:**
- Modify: `js/consegna-ui.js` (import; costruzione righe riga 22; blocco quantità righe 48-55)

**Interfaces:**
- Consumes: `formattaQta` dal Task 1, `qtaField` dal Task 2.
- Produces: `consegna.righe[]` porta `{ rif, qta }` invece di `{ rif, qtaAccettata }`.

- [ ] **Step 1: Aggiungere gli import**

In `js/consegna-ui.js`, subito dopo gli import esistenti:

```js
import { formattaQta, creaQta } from './quantita.js';
import { qtaField } from './qta-field.js';
```

- [ ] **Step 2: Costruire le righe nel nuovo formato**

Sostituire la riga che costruisce `righe` in `c`:

```js
    righe: righeFlat.map((r, i) => ({
      rif: r.codiceEER || r.descrizione,
      qta: (prev.righe && prev.righe[i] && prev.righe[i].qta) || creaQta(null, ''),
    })),
```

- [ ] **Step 3: Usare il controllo condiviso**

Sostituire il blocco `righeBox`:

```js
  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità accettate a destino</legend>';
  righeFlat.forEach((r, i) => {
    const etichetta = `${esc(r.codiceEER || r.descrizione)} (ritirata: ${esc(formattaQta(r.qta))})`;
    righeBox.append(qtaField(etichetta, c.righe[i].qta, (q) => { c.righe[i].qta = q; }));
  });
```

Il vecchio fallback `r.qtaStimata || r.peso` viene rimosso: le righe merce dei trasporti restano fuori scope e la consegna a destino riguarda gli ordini rifiuti.

- [ ] **Step 4: Verificare sintassi e suite**

Run: `node --check js/consegna-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 93 test.

- [ ] **Step 5: Commit**

```bash
git add js/consegna-ui.js
git commit -m "feat: typed quantity in consegna a destino"
```

---

### Task 6: Dati demo e verifica end-to-end

**Files:**
- Modify: `data/demo.json`

**Interfaces:**
- Consumes: la forma `{ valore, unita }` definita nel Task 1.
- Produces: dati demo in cui ogni quantità è tipizzata, così le tre viste mostrano valori formattati invece del segnaposto.

- [ ] **Step 1: Convertire le quantità dei dati demo**

In `data/demo.json`, per ogni riga d'ordine dei rifiuti sostituire `"qtaStimata": "<n> <u>"` con `"qta": { "valore": <n>, "unita": "<u>" }` e rendere `colli` un numero. Conversioni esatte da applicare:

| Ordine | Riga | Prima | Dopo |
|--------|------|-------|------|
| OL-0001 tappa 1 | 150110 | `"qtaStimata": "200 kg", "colli": "4"` | `"qta": { "valore": 200, "unita": "kg" }, "colli": 4` |
| OL-0001 tappa 1 presa | 150110 | `"qtaEffettiva": "205 kg"` | `"qta": { "valore": 205, "unita": "kg" }` |
| OL-0001 tappa 2 | 200301 | `"qtaStimata": "120 kg", "colli": "2"` | `"qta": { "valore": 120, "unita": "kg" }, "colli": 2` |
| OL-0002 tappa 1 | 200301 | `"qtaStimata": "300 kg", "colli": "6"` | `"qta": { "valore": 300, "unita": "kg" }, "colli": 6` |
| OL-0002 tappa 1 presa | 200301 | `"qtaEffettiva": "295 kg"` | `"qta": { "valore": 295, "unita": "kg" }` |
| OL-0002 consegna | 200301 | `"qtaAccettata": "295 kg"` | `"qta": { "valore": 295, "unita": "kg" }` |
| OL-0003 tappa 1 | 160601 | `"qtaStimata": "150 kg", "colli": "3"` | `"qta": { "valore": 150, "unita": "kg" }, "colli": 3` |
| OL-0004 tappa 1 | 170405 | `"qtaStimata": "500 kg", "colli": "1"` | `"qta": { "valore": 500, "unita": "kg" }, "colli": 1` |

Verificare con `grep -n 'qtaStimata\|qtaEffettiva\|qtaAccettata' data/demo.json` che non resti nessuna occorrenza. Le righe merce degli ordini di categoria `trasporto` (`peso`, `volume`) non si toccano.

- [ ] **Step 2: Validare il JSON**

Run: `python3 -c "import json; json.load(open('data/demo.json')); print('ok')"`
Expected: `ok`

- [ ] **Step 3: Verificare che nessun consumatore usi più i vecchi nomi**

Run: `grep -rn 'qtaStimata\|qtaEffettiva\|qtaAccettata' js/ data/ test/`
Expected: nessun risultato.

- [ ] **Step 4: Verificare la suite**

Run: `node --test`
Expected: PASS, 93 test.

- [ ] **Step 5: Verifica end-to-end nel browser**

Aprire `http://localhost:8001` con hard refresh (Cmd+Shift+R), accedere con `admin` / `admin`, poi controllare:

1. **Ordini di lavoro → OL-0001**: la tabella righe mostra `200 kg` e `120 kg`.
2. **OL-0004 → Modifica**: la riga presenta un campo numerico e una tendina di unità. Inserendo `250` e `kg` e salvando, riaprendo il dettaglio si legge `250 kg`.
3. **OL-0001 → Presa in carico**: l'etichetta riporta `(stimata: 200 kg)` e il campo effettivo è numerico con unità.
4. **OL-0001 → Consegna a destino**: le righe mostrano la quantità ritirata formattata.
5. **OL-0002** (concluso): il riepilogo consegna mostra `200301: 295 kg`.

- [ ] **Step 6: Commit**

```bash
git add data/demo.json
git commit -m "feat: demo data uses typed quantities"
```

---

## Verifica finale

- [ ] **Suite verde**

Run: `node --test`
Expected: PASS, 93 test, 0 fail.

- [ ] **Criteri di accettazione della spec**

Ripercorrere i punti 1-11 del §8 della spec. In particolare il punto 6: salvata una riga con 200 kg, il record in `localStorage` deve contenere `qta: { valore: 200, unita: 'kg' }` con `valore` di tipo `number`, non stringa.

- [ ] **Limiti noti confermati**

Restano aperti per design (§9 della spec): le quantità testuali già nel `localStorage` dell'utente appaiono come `—`; nessuna verifica di coerenza fra le unità delle tre fasi; peso e volume delle righe merce dei trasporti restano testo libero.
