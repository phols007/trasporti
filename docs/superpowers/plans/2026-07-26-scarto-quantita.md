# Scarto Quantità (Modulo L) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrare la differenza fra quantità stimata, ritirata e accettata a destino, in tempo reale nei form e in rilettura nel dettaglio dell'ordine.

**Architecture:** Due funzioni pure nuove in `js/quantita.js` calcolano e formattano lo scarto; una in `js/ordini.js` appiattisce le quantità ritirate nello stesso ordine delle righe di consegna. Le tre viste consumano queste funzioni. Nessun dato nuovo salvato: lo scarto è sempre derivato, quindi non può diventare incoerente.

**Tech Stack:** JavaScript ES modules puri, nessuna dipendenza, test con `node --test`.

**Spec:** `docs/superpowers/specs/2026-07-26-scarto-quantita-design.md`

## Global Constraints

- `js/quantita.js` e `js/ordini.js` restano puri: nessun DOM, nessuno storage.
- Numeri in stile italiano (virgola decimale), coerenti con `formattaQta`.
- Nessuna soglia di tolleranza: lo scarto è neutro. Solo le unità incompatibili sono evidenziate, col colore `--rosso`.
- Arrotondamenti: differenza a 3 decimali, percentuale a 1 decimale.
- Baseline: 93 test verdi prima di iniziare.
- Commit in inglese, prefisso `feat:`.

---

### Task 1: Calcolo e formattazione dello scarto

**Files:**
- Modify: `js/quantita.js` (due funzioni nuove in fondo)
- Test: `test/quantita.test.js`

**Interfaces:**
- Consumes: `leggiQta` già presente in `js/quantita.js`.
- Produces: `scartoQta(riferimento, rilevata) → null | { incompatibile: true } | { differenza, percentuale, unita }` e `formattaScarto(scarto) → string`.

- [ ] **Step 1: Scrivere i test**

Aggiungere in fondo a `test/quantita.test.js`, e sostituire la riga di import con quella che include le due funzioni nuove:

```js
import { UNITA, creaQta, leggiQta, formattaQta, scartoQta, formattaScarto } from '../js/quantita.js';
```

```js
test('scartoQta calcola differenza e percentuale', () => {
  assert.deepEqual(
    scartoQta({ valore: 200, unita: 'kg' }, { valore: 205, unita: 'kg' }),
    { differenza: 5, percentuale: 2.5, unita: 'kg' },
  );
  assert.deepEqual(
    scartoQta({ valore: 205, unita: 'kg' }, { valore: 195, unita: 'kg' }),
    { differenza: -10, percentuale: -4.9, unita: 'kg' },
  );
});

test('scartoQta segnala le unità incompatibili', () => {
  assert.deepEqual(scartoQta({ valore: 200, unita: 'kg' }, { valore: 5, unita: 'l' }), { incompatibile: true });
  assert.deepEqual(scartoQta({ valore: 1, unita: 't' }, { valore: 1000, unita: 'kg' }), { incompatibile: true });
});

test('scartoQta ritorna null quando manca un valore', () => {
  assert.equal(scartoQta({ valore: null, unita: 'kg' }, { valore: 5, unita: 'kg' }), null);
  assert.equal(scartoQta({ valore: 5, unita: 'kg' }, { valore: null, unita: 'kg' }), null);
  assert.equal(scartoQta(undefined, { valore: 5, unita: 'kg' }), null);
  assert.equal(scartoQta({ valore: 5, unita: 'kg' }, '5 kg'), null);
});

test('scartoQta non divide per zero', () => {
  assert.deepEqual(
    scartoQta({ valore: 0, unita: 'kg' }, { valore: 5, unita: 'kg' }),
    { differenza: 5, percentuale: null, unita: 'kg' },
  );
});

test('scartoQta evita gli artefatti in virgola mobile', () => {
  assert.equal(scartoQta({ valore: 0.3, unita: 'kg' }, { valore: 0.1, unita: 'kg' }).differenza, -0.2);
});

test('formattaScarto compone il testo', () => {
  assert.equal(formattaScarto({ differenza: 5, percentuale: 2.5, unita: 'kg' }), '+5 kg (+2,5%)');
  assert.equal(formattaScarto({ differenza: -10, percentuale: -4.9, unita: 'kg' }), '-10 kg (-4,9%)');
  assert.equal(formattaScarto({ differenza: 5, percentuale: null, unita: 'kg' }), '+5 kg');
  assert.equal(formattaScarto({ differenza: 0, percentuale: 0, unita: 'kg' }), 'nessuno scarto');
  assert.equal(formattaScarto({ incompatibile: true }), 'unità non confrontabili');
  assert.equal(formattaScarto(null), '');
  assert.equal(formattaScarto(undefined), '');
});
```

- [ ] **Step 2: Eseguire i test per verificare che falliscano**

Run: `node --test test/quantita.test.js`
Expected: FAIL. `scartoQta is not a function` (l'import non risolve, quindi il file intero fallisce).

- [ ] **Step 3: Implementare**

Aggiungere in fondo a `js/quantita.js`:

```js
function arrotonda(n, decimali) {
  const f = 10 ** decimali;
  return Math.round(n * f) / f;
}

export function scartoQta(riferimento, rilevata) {
  const a = leggiQta(riferimento);
  const b = leggiQta(rilevata);
  if (a.valore === null || b.valore === null) return null;
  if (a.unita !== b.unita) return { incompatibile: true };
  const differenza = arrotonda(b.valore - a.valore, 3);
  const percentuale = a.valore === 0 ? null : arrotonda((differenza / a.valore) * 100, 1);
  return { differenza, percentuale, unita: a.unita };
}

export function formattaScarto(scarto) {
  if (!scarto) return '';
  if (scarto.incompatibile) return 'unità non confrontabili';
  if (scarto.differenza === 0) return 'nessuno scarto';
  const segno = scarto.differenza > 0 ? '+' : '-';
  const valore = String(Math.abs(scarto.differenza)).replace('.', ',');
  const testo = `${segno}${valore}${scarto.unita ? ' ' + scarto.unita : ''}`;
  if (scarto.percentuale === null) return testo;
  const perc = String(Math.abs(scarto.percentuale)).replace('.', ',');
  return `${testo} (${segno}${perc}%)`;
}
```

- [ ] **Step 4: Eseguire i test per verificare che passino**

Run: `node --test test/quantita.test.js`
Expected: PASS, 14 test.

- [ ] **Step 5: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS, 99 test.

- [ ] **Step 6: Commit**

```bash
git add js/quantita.js test/quantita.test.js
git commit -m "feat: scartoQta computes the quantity discrepancy"
```

---

### Task 2: Quantità ritirate in lista piatta

**Files:**
- Modify: `js/ordini.js` (una funzione nuova dopo `summary`)
- Test: `test/ordini.test.js`

**Interfaces:**
- Consumes: `normalizzaOrdine` già presente in `js/ordini.js`.
- Produces: `qtaRitirateFlat(ordine) → Array<{valore, unita} | null>`, allineata per indice a `ordine.tappe.flatMap((t) => t.righe || [])`.

- [ ] **Step 1: Scrivere i test**

Sostituire la riga di import in `test/ordini.test.js` aggiungendo `qtaRitirateFlat`:

```js
import { STATI, nextNumero, nextStato, prevStato, normalizzaOrdine, isADR, summary, applicaPresaInCarico, applicaConsegna, puoPrendereInCarico, puoConsegnare, qtaRitirateFlat } from '../js/ordini.js';
```

Aggiungere in fondo al file:

```js
test('qtaRitirateFlat allinea le quantità ritirate alle righe piatte', () => {
  const o = {
    tappe: [
      {
        righe: [{ codiceEER: '150110' }, { codiceEER: '200301' }],
        presaInCarico: { confermata: true, righe: [{ qta: { valore: 205, unita: 'kg' } }, { qta: { valore: 50, unita: 'kg' } }] },
      },
      { righe: [{ codiceEER: '170405' }] },
    ],
  };
  assert.deepEqual(qtaRitirateFlat(o), [
    { valore: 205, unita: 'kg' },
    { valore: 50, unita: 'kg' },
    null,
  ]);
});

test('qtaRitirateFlat da null quando la presa non ha la riga', () => {
  const o = { tappe: [{ righe: [{ codiceEER: '150110' }, { codiceEER: '200301' }], presaInCarico: { righe: [{ qta: { valore: 205, unita: 'kg' } }] } }] };
  assert.deepEqual(qtaRitirateFlat(o), [{ valore: 205, unita: 'kg' }, null]);
});

test('qtaRitirateFlat normalizza gli ordini legacy', () => {
  const o = { righe: [{ codiceEER: '150110' }], presaInCarico: { righe: [{ qta: { valore: 99, unita: 'kg' } }] } };
  assert.deepEqual(qtaRitirateFlat(o), [{ valore: 99, unita: 'kg' }]);
});
```

- [ ] **Step 2: Eseguire i test per verificare che falliscano**

Run: `node --test test/ordini.test.js`
Expected: FAIL, `qtaRitirateFlat is not a function`.

- [ ] **Step 3: Implementare**

In `js/ordini.js`, aggiungere subito dopo la funzione `summary`:

```js
export function qtaRitirateFlat(ordine) {
  normalizzaOrdine(ordine);
  return ordine.tappe.flatMap((t) => {
    const righe = t.righe || [];
    const prese = (t.presaInCarico && t.presaInCarico.righe) || [];
    return righe.map((_, i) => (prese[i] && prese[i].qta) || null);
  });
}
```

- [ ] **Step 4: Eseguire i test per verificare che passino**

Run: `node --test test/ordini.test.js`
Expected: PASS, 23 test.

- [ ] **Step 5: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS, 102 test.

- [ ] **Step 6: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: qtaRitirateFlat aligns pickup quantities to flat rows"
```

---

### Task 3: Scarto nei form di presa e consegna

**Files:**
- Modify: `js/presa-ui.js` (import; blocco `righeBox`)
- Modify: `js/consegna-ui.js` (import; blocco `righeBox`)
- Modify: `style.css` (regola `.qta-scarto`)

**Interfaces:**
- Consumes: `scartoQta`, `formattaScarto` dal Task 1; `qtaRitirateFlat` dal Task 2; `qtaField` esistente.
- Produces: nessuna nuova interfaccia.

Nessun test automatico: codice DOM. Verifica nel Task 5.

- [ ] **Step 1: Aggiungere lo stile**

In `style.css`, dopo le regole `.qta-field`, aggiungere:

```css
.qta-scarto { font-size: 0.8rem; color: var(--muted); margin-top: 0.2rem; }
.qta-scarto.incompatibile { color: var(--rosso); }
```

- [ ] **Step 2: Scarto live nella presa in carico**

In `js/presa-ui.js`, sostituire la riga di import di `quantita.js`:

```js
import { formattaQta, creaQta, scartoQta, formattaScarto } from './quantita.js';
```

Sostituire il blocco `forEach` che costruisce le righe di `righeBox`:

```js
  (tappa.righe || []).forEach((r, i) => {
    const etichetta = `${esc(r.codiceEER || r.descrizione)} — ${esc(r.descrizione)} (stimata: ${esc(formattaQta(r.qta))})`;
    const hint = document.createElement('div'); hint.className = 'qta-scarto';
    const aggiornaHint = () => {
      const s = scartoQta(r.qta, p.righe[i].qta);
      hint.textContent = formattaScarto(s);
      hint.classList.toggle('incompatibile', !!(s && s.incompatibile));
    };
    const campo = qtaField(etichetta, p.righe[i].qta, (q) => { p.righe[i].qta = q; aggiornaHint(); });
    campo.append(hint);
    aggiornaHint();
    righeBox.append(campo);
  });
```

- [ ] **Step 3: Scarto live nella consegna**

In `js/consegna-ui.js`, sostituire le righe di import:

```js
import { applicaConsegna, normalizzaOrdine, qtaRitirateFlat } from './ordini.js';
import { formattaQta, creaQta, scartoQta, formattaScarto } from './quantita.js';
```

Subito dopo la riga che calcola `righeFlat`, aggiungere la lista delle quantità ritirate:

```js
  const ritirate = qtaRitirateFlat(ordine);
```

Sostituire il blocco `forEach` che costruisce le righe di `righeBox`:

```js
  righeFlat.forEach((r, i) => {
    const etichetta = `${esc(r.codiceEER || r.descrizione)} (ritirata: ${esc(formattaQta(ritirate[i]))})`;
    const hint = document.createElement('div'); hint.className = 'qta-scarto';
    const aggiornaHint = () => {
      const s = scartoQta(ritirate[i], c.righe[i].qta);
      hint.textContent = formattaScarto(s);
      hint.classList.toggle('incompatibile', !!(s && s.incompatibile));
    };
    const campo = qtaField(etichetta, c.righe[i].qta, (q) => { c.righe[i].qta = q; aggiornaHint(); });
    campo.append(hint);
    aggiornaHint();
    righeBox.append(campo);
  });
```

Nota: l'etichetta ora mostra la quantità **ritirata** (da `qtaRitirateFlat`) invece della stimata, perché a destino il riferimento corretto è ciò che è stato effettivamente caricato.

- [ ] **Step 4: Verificare sintassi e suite**

Run: `node --check js/presa-ui.js && node --check js/consegna-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 102 test.

- [ ] **Step 5: Commit**

```bash
git add js/presa-ui.js js/consegna-ui.js style.css
git commit -m "feat: live quantity discrepancy in presa and consegna forms"
```

---

### Task 4: Colonna Ritirata nel dettaglio dell'ordine

**Files:**
- Modify: `js/ordini-ui.js` (import; tabella righe delle tappe in `showDetail`)

**Interfaces:**
- Consumes: `scartoQta`, `formattaScarto` dal Task 1.
- Produces: nessuna nuova interfaccia.

- [ ] **Step 1: Aggiungere gli import**

In `js/ordini-ui.js`, sostituire la riga di import di `quantita.js`:

```js
import { creaQta, formattaQta, scartoQta, formattaScarto } from './quantita.js';
```

- [ ] **Step 2: Aggiungere la colonna alla tabella righe**

Nel ramo `else` della tabella righe delle tappe (quello dei rifiuti), sostituire l'intestazione e la riga:

```js
      tbl.innerHTML = '<thead><tr><th>EER</th><th>Descrizione</th><th>Pericoloso</th><th>Qtà</th><th>Ritirata</th><th>Colli</th></tr></thead>';
      const preseRighe = (tappa.presaInCarico && tappa.presaInCarico.righe) || [];
      for (const [ri, r] of (tappa.righe || []).entries()) {
        const tr = document.createElement('tr');
        const ritirata = (preseRighe[ri] && preseRighe[ri].qta) || null;
        const s = scartoQta(r.qta, ritirata);
        const testoScarto = formattaScarto(s);
        const classeScarto = s && s.incompatibile ? ' incompatibile' : '';
        const cellaRitirata = ritirata
          ? `${esc(formattaQta(ritirata))}${testoScarto ? `<div class="qta-scarto${classeScarto}">${esc(testoScarto)}</div>` : ''}`
          : '—';
        tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td><td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td><td>${esc(formattaQta(r.qta))}</td><td>${cellaRitirata}</td><td>${esc(r.colli)}</td>`;
        tb.append(tr);
      }
```

Il `for...of` su `.entries()` sostituisce il `for (const r of ...)` precedente perché serve l'indice per allineare la riga alla presa in carico.

- [ ] **Step 3: Verificare sintassi e suite**

Run: `node --check js/ordini-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 102 test.

- [ ] **Step 4: Commit**

```bash
git add js/ordini-ui.js
git commit -m "feat: order detail shows pickup quantity and discrepancy"
```

---

### Task 5: Verifica end-to-end

- [ ] **Step 1: Suite verde**

Run: `node --test`
Expected: PASS, 102 test, 0 fail.

- [ ] **Step 2: Verifica nel browser**

Aprire `http://localhost:8001` con hard refresh, accedere con `admin` / `admin`:

1. **OL-0001 → dettaglio**: la riga `150110` mostra `Qtà 200 kg`, `Ritirata 205 kg` e sotto `+5 kg (+2,5%)`.
2. **OL-0001 → Presa in carico**: modificando la quantità effettiva lo scarto sotto il campo si aggiorna a ogni cifra digitata.
3. **Presa in carico**: cambiando l'unità in `l` mentre la stima è in `kg` compare `unità non confrontabili` in rosso.
4. **OL-0001 → Consegna a destino**: l'etichetta riporta `(ritirata: 205 kg)` e digitando `195` compare `-10 kg (-4,9%)`.
5. **OL-0004** (nessuna presa): la colonna `Ritirata` mostra `—` e nessuno scarto.

- [ ] **Step 3: Criteri di accettazione della spec**

Ripercorrere i punti 1-11 del §6 della spec.
