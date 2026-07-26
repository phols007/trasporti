# Coerenza Controlli e Stati (Modulo J) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chiudere sette difetti di coerenza fra moduli: transizioni di stato che saltano passaggi, consegna possibile senza ritiri, rimorchi ignorati dall'idoneità, scadenze coperte a metà, match approssimativo sulle autorizzazioni del destinatario, validazione che salta i campi annidati, operatore sbagliato in timeline.

**Architecture:** Le regole di transizione diventano **predicati puri** esportati da `js/ordini.js` (`puoPrendereInCarico`, `puoConsegnare`), consumati sia dalle funzioni di applicazione del dominio sia dalla UI. L'idoneità (`js/idoneita.js`) resta consultiva ma estende la copertura ai rimorchi e ai preavvisi. Nessuna nuova entità, nessun campo nuovo, nessuna migrazione di dati salvati.

**Tech Stack:** JavaScript ES modules puri (nessuna dipendenza, nessun build step). Test con il runner nativo `node --test`. UI in vanilla DOM API.

**Spec:** `docs/superpowers/specs/2026-07-26-coerenza-controlli-e-stati-design.md`

## Global Constraints

- Nessuna dipendenza esterna, nessun build step: solo ES modules importati da `index.html`.
- I moduli di dominio (`ordini.js`, `idoneita.js`, `validate.js`, `riferimenti.js`) restano **puri**: nessun accesso a DOM o `localStorage`, i dati arrivano come argomenti.
- Test con `node --test` dalla root del progetto. La suite deve restare verde: 66 test prima di iniziare.
- Copy UI in italiano, coerente coi termini esistenti (Presa in carico, Consegna a destino, Idoneità, Scadenzario).
- Colori solo tramite le custom properties in `:root` di `style.css`. Mai valori hardcoded.
- Soglia di preavviso scadenze: **30 giorni**, identica a quella già usata per l'Albo.
- Livelli di avviso ammessi: `'critico'` e `'attenzione'`.
- Messaggi di commit in inglese, prefissi `feat:` / `fix:` / `test:` come nella history esistente.

---

### Task 1: Predicati di dominio e transizioni di stato

Introduce `puoPrendereInCarico` e `puoConsegnare` e li fa rispettare dalle funzioni di applicazione. Chiude i difetti 1, 2 e 3 della spec.

**Files:**
- Modify: `js/ordini.js` (aggiunta di due funzioni; `applicaPresaInCarico:43-57`, `applicaConsegna:59-72`)
- Test: `test/ordini.test.js` (nuovi test + aggiornamento di 4 fixture esistenti)

**Interfaces:**
- Consumes: `STATI`, `normalizzaOrdine` già esportati da `js/ordini.js`.
- Produces:
  - `puoPrendereInCarico(ordine) → { ok: boolean, motivo: string }`
  - `puoConsegnare(ordine) → { ok: boolean, motivo: string }`
  - `applicaPresaInCarico(ordine, tappaIndex, presa, now?) → ordine` — invariata nella firma, ora no-op se il predicato è falso
  - `applicaConsegna(ordine, consegna, now?) → ordine` — invariata nella firma, ora no-op se il predicato è falso

**Attenzione:** quattro test esistenti in `test/ordini.test.js` usano ordini **senza tappe con presa confermata** e si aspettano che la consegna vada a buon fine. Con questa modifica non passerebbero più. Lo Step 1 li aggiorna prima di toccare l'implementazione: è parte del cambiamento di comportamento voluto, non una regressione.

- [ ] **Step 1: Aggiornare le fixture dei test di consegna esistenti**

In `test/ordini.test.js`, sostituire l'intero blocco dei quattro test di consegna (dalla riga `test('confirmed consegna advances to Concluso with a timeline event', ...` fino alla fine del test `'consegna operatore falls back to compilataDa'`) con questa versione, che aggiunge a ogni ordine una tappa con presa in carico confermata:

```js
test('confirmed consegna advances to Concluso with a timeline event', () => {
  const o = {
    stato: 'In trasporto',
    tappe: [{ righe: [], presaInCarico: { confermata: true } }],
    timeline: [{ stato: 'In trasporto', ts: 'x', operatore: 'A' }],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio', firmaDestinatario: 'Bianchi' }, nowC);
  assert.equal(o.consegna.confermata, true);
  assert.equal(o.stato, 'Concluso');
  assert.equal(o.timeline.length, 2);
  assert.equal(o.timeline[1].stato, 'Concluso');
  assert.equal(o.timeline[1].operatore, 'Bianchi');
});

test('bozza consegna does not change state', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [], presaInCarico: { confermata: true } }], timeline: [] };
  applicaConsegna(o, { confermata: false, compilataDa: 'X' }, nowC);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.consegna.confermata, false);
});

test('consegna is idempotent once Concluso', () => {
  const o = {
    stato: 'Concluso',
    tappe: [{ righe: [], presaInCarico: { confermata: true } }],
    timeline: [{ stato: 'Concluso', ts: 'x', operatore: 'A' }],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'X' }, nowC);
  assert.equal(o.timeline.length, 1);
});

test('consegna operatore falls back to compilataDa', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [], presaInCarico: { confermata: true } }], timeline: [] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio' }, nowC);
  assert.equal(o.timeline[0].operatore, 'Ufficio');
});
```

Lasciare invariata la riga `const nowC = new Date('2026-07-02T16:00:00');` che precede il blocco.

- [ ] **Step 2: Eseguire i test per confermare che passano ancora**

Run: `node --test test/ordini.test.js`
Expected: PASS, 13 test. Le fixture aggiornate sono compatibili con l'implementazione attuale (la presa in carico in più viene semplicemente ignorata).

- [ ] **Step 3: Scrivere i test dei nuovi predicati**

Aggiungere alla riga 3 di `test/ordini.test.js` i due nuovi import, sostituendo la riga esistente:

```js
import { STATI, nextNumero, nextStato, prevStato, normalizzaOrdine, isADR, summary, applicaPresaInCarico, applicaConsegna, puoPrendereInCarico, puoConsegnare } from '../js/ordini.js';
```

Aggiungere in fondo al file:

```js
test('puoPrendereInCarico blocca gli ordini non ancora confermati', () => {
  const bozza = puoPrendereInCarico({ stato: 'Bozza', tappe: [] });
  assert.equal(bozza.ok, false);
  assert.match(bozza.motivo, /confermato/i);
  assert.equal(puoPrendereInCarico({ stato: 'Confermato', tappe: [] }).ok, true);
  assert.equal(puoPrendereInCarico({ stato: 'In trasporto', tappe: [] }).ok, true);
});

test('applicaPresaInCarico non scrive nulla su un ordine in Bozza', () => {
  const o = { stato: 'Bozza', tappe: [{ righe: [] }], timeline: [] };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.stato, 'Bozza');
  assert.equal(o.tappe[0].presaInCarico, undefined);
  assert.equal(o.timeline.length, 0);
});

test('applicaPresaInCarico da Confermato avanza senza saltare stati', () => {
  const o = {
    stato: 'Confermato',
    tappe: [{ righe: [] }],
    timeline: [{ stato: 'Bozza', ts: 'x', operatore: 'A' }, { stato: 'Confermato', ts: 'y', operatore: 'A' }],
  };
  applicaPresaInCarico(o, 0, { confermata: true, compilataDa: 'Mario' }, now2);
  assert.equal(o.stato, 'In trasporto');
  assert.deepEqual(o.timeline.map((t) => t.stato), ['Bozza', 'Confermato', 'In trasporto']);
});

test('puoConsegnare richiede il trasporto iniziato e almeno un ritiro', () => {
  const nonPartito = puoConsegnare({ stato: 'Confermato', tappe: [{ presaInCarico: { confermata: true } }] });
  assert.equal(nonPartito.ok, false);
  assert.match(nonPartito.motivo, /non ancora iniziato/i);

  const senzaRitiri = puoConsegnare({ stato: 'In trasporto', tappe: [{ righe: [] }, { righe: [] }] });
  assert.equal(senzaRitiri.ok, false);
  assert.match(senzaRitiri.motivo, /Nessuna merce ritirata/i);

  const bozzaDiPresa = puoConsegnare({ stato: 'In trasporto', tappe: [{ presaInCarico: { confermata: false } }] });
  assert.equal(bozzaDiPresa.ok, false);
});

test('puoConsegnare ammette la consegna parziale', () => {
  const parziale = {
    stato: 'In trasporto',
    tappe: [{ presaInCarico: { confermata: true } }, { righe: [] }],
  };
  assert.equal(puoConsegnare(parziale).ok, true);
});

test('applicaConsegna non conclude un ordine senza ritiri', () => {
  const o = { stato: 'In trasporto', tappe: [{ righe: [] }], timeline: [] };
  applicaConsegna(o, { confermata: true, compilataDa: 'Mario' }, nowC);
  assert.equal(o.stato, 'In trasporto');
  assert.equal(o.consegna, undefined);
  assert.equal(o.timeline.length, 0);
});

test('applicaConsegna normalizza un ordine in forma legacy', () => {
  const o = {
    stato: 'In trasporto',
    righe: [{ codiceEER: '200301' }],
    presaInCarico: { confermata: true },
    timeline: [],
  };
  applicaConsegna(o, { confermata: true, compilataDa: 'Ufficio' }, nowC);
  assert.equal(o.tappe.length, 1);
  assert.equal(o.stato, 'Concluso');
});
```

I riferimenti `now2` e `nowC` sono costanti già definite nel file (`now2` sopra i test di presa in carico, `nowC` sopra quelli di consegna). Non ridefinirle.

- [ ] **Step 4: Eseguire i test per verificare che falliscano**

Run: `node --test test/ordini.test.js`
Expected: FAIL. I test sui predicati falliscono con `TypeError: puoPrendereInCarico is not a function`; i due test sul comportamento di `applicaPresaInCarico`/`applicaConsegna` falliscono sulle asserzioni perché l'implementazione attuale non blocca nulla.

- [ ] **Step 5: Implementare i predicati e adeguare le funzioni di applicazione**

In `js/ordini.js`, inserire le due funzioni **prima** di `applicaPresaInCarico` (cioè dopo `isADR`):

```js
export function puoPrendereInCarico(ordine) {
  normalizzaOrdine(ordine);
  if (STATI.indexOf(ordine.stato) < STATI.indexOf('Confermato')) {
    return { ok: false, motivo: "Ordine in Bozza: va prima confermato dall'ufficio" };
  }
  return { ok: true, motivo: '' };
}

export function puoConsegnare(ordine) {
  normalizzaOrdine(ordine);
  if (STATI.indexOf(ordine.stato) < STATI.indexOf('In trasporto')) {
    return { ok: false, motivo: 'Trasporto non ancora iniziato' };
  }
  const conRitiro = ordine.tappe.some((t) => t && t.presaInCarico && t.presaInCarico.confermata);
  if (!conRitiro) {
    return { ok: false, motivo: 'Nessuna merce ritirata: manca la presa in carico' };
  }
  return { ok: true, motivo: '' };
}
```

Nota su `STATI.indexOf`: uno stato assente o non riconosciuto dà `-1`, quindi risulta minore di qualunque soglia e l'azione viene bloccata. È il comportamento voluto: in dubbio si blocca.

Poi sostituire le due righe iniziali di `applicaPresaInCarico`:

```js
export function applicaPresaInCarico(ordine, tappaIndex, presa, now = new Date()) {
  normalizzaOrdine(ordine);
  if (!puoPrendereInCarico(ordine).ok) return ordine;
  if (ordine.tappe[tappaIndex]) ordine.tappe[tappaIndex].presaInCarico = presa;
```

Il resto della funzione resta identico.

E sostituire le due righe iniziali di `applicaConsegna`:

```js
export function applicaConsegna(ordine, consegna, now = new Date()) {
  normalizzaOrdine(ordine);
  if (!puoConsegnare(ordine).ok) return ordine;
  ordine.consegna = consegna;
```

Il resto della funzione resta identico.

- [ ] **Step 6: Eseguire i test per verificare che passino**

Run: `node --test test/ordini.test.js`
Expected: PASS, 20 test.

- [ ] **Step 7: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS. Nessun altro file di test importa `applicaConsegna` o `applicaPresaInCarico`, quindi il totale sale da 66 a 73 test senza rotture.

- [ ] **Step 8: Commit**

```bash
git add js/ordini.js test/ordini.test.js
git commit -m "feat: puoPrendereInCarico/puoConsegnare gate order transitions

Presa in carico requires Confermato, so the order can no longer jump from
Bozza to In trasporto leaving a hole in the timeline. Consegna a destino
requires at least one confirmed pickup (partial delivery allowed), and
applicaConsegna now normalizes legacy orders like its siblings."
```

---

### Task 2: Validazione dei campi annidati

`validate` salta i gruppi, quindi un `required` annidato non viene mai controllato. Chiude il difetto 7 della spec.

**Files:**
- Modify: `js/validate.js:1-14` (intera funzione)
- Test: `test/validate.test.js`

**Interfaces:**
- Consumes: nulla dai task precedenti.
- Produces: `validate(schema, record) → Array<{ key: string, msg: string }>` — firma invariata; le chiavi dei campi annidati sono riportate come `'gruppo.campo'`.

- [ ] **Step 1: Scrivere il test che falisce**

Aggiungere in fondo a `test/validate.test.js`:

```js
const schemaConGruppo = {
  fields: [
    { key: 'denominazione', label: 'Denominazione', type: 'text' },
    { key: 'albo', label: 'Albo Gestori', type: 'group', fields: [
      { key: 'numero', label: 'Numero', type: 'text', required: true },
      { key: 'scadenza', label: 'Scadenza', type: 'date' },
    ] },
    { key: 'rifiuto', label: 'Rifiuto', type: 'group', fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer' },
    ] },
  ],
};

test('required dentro un gruppo viene validato', () => {
  const errs = validate(schemaConGruppo, { denominazione: 'X', albo: { numero: '' } });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'albo.numero');
  assert.equal(errs[0].msg, 'Albo Gestori → Numero obbligatorio');
});

test('gruppo assente conta come campo vuoto', () => {
  const errs = validate(schemaConGruppo, { denominazione: 'X' });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'albo.numero');
});

test('formato EER validato anche dentro un gruppo', () => {
  const errs = validate(schemaConGruppo, { albo: { numero: 'CA 001' }, rifiuto: { codiceEER: '12' } });
  assert.equal(errs.length, 1);
  assert.equal(errs[0].key, 'rifiuto.codiceEER');
  assert.equal(errs[0].msg, 'Rifiuto → Codice EER deve essere di 6 cifre');
});

test('gruppo valido non produce errori', () => {
  const errs = validate(schemaConGruppo, { albo: { numero: 'MI012345' }, rifiuto: { codiceEER: '150110' } });
  assert.deepEqual(errs, []);
});
```

- [ ] **Step 2: Eseguire il test per verificare che falisca**

Run: `node --test test/validate.test.js`
Expected: FAIL. `required dentro un gruppo viene validato` riporta `errs.length === 0` invece di 1, perché i gruppi vengono saltati.

- [ ] **Step 3: Implementare la ricorsione**

Sostituire l'intero contenuto di `js/validate.js`:

```js
function controllaCampo(f, valore, prefissoKey, prefissoLabel, errors) {
  const key = prefissoKey ? `${prefissoKey}.${f.key}` : f.key;
  const label = prefissoLabel ? `${prefissoLabel} → ${f.label}` : f.label;
  const empty = valore === undefined || valore === null || valore === ''
    || (Array.isArray(valore) && valore.length === 0);
  if (f.required && empty) errors.push({ key, msg: `${label} obbligatorio` });
  if (f.type === 'eer' && valore && !/^\d{6}$/.test(String(valore))) {
    errors.push({ key, msg: `${label} deve essere di 6 cifre` });
  }
}

export function validate(schema, record) {
  const errors = [];
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const gruppo = record[f.key] || {};
      for (const sub of f.fields || []) controllaCampo(sub, gruppo[sub.key], f.key, f.label, errors);
      continue;
    }
    controllaCampo(f, record[f.key], '', '', errors);
  }
  return errors;
}
```

Un solo livello di annidamento, che è quanto gli schemi usano oggi (`js/schemas.js`).

- [ ] **Step 4: Eseguire i test per verificare che passino**

Run: `node --test test/validate.test.js`
Expected: PASS, 8 test. I 4 test preesistenti continuano a passare: per i campi di primo livello `prefissoKey`/`prefissoLabel` sono vuoti, quindi `key` e `msg` restano identici a prima.

- [ ] **Step 5: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS, 77 test.

- [ ] **Step 6: Commit**

```bash
git add js/validate.js test/validate.test.js
git commit -m "fix: validate nested group fields instead of skipping them

validate skipped type === 'group' entirely, so a required field inside a
group was never checked. Errors now report the path as 'gruppo.campo' with
the message 'Gruppo → Campo obbligatorio'."
```

---

### Task 3: Idoneità — rimorchi e copertura completa delle scadenze

Il rimorchio non viene mai controllato, e per i mezzi si segnalano solo le scadenze già superate. Chiude i difetti 4 e 5 (parte scadenze) della spec.

**Files:**
- Modify: `js/idoneita.js:9` (destrutturazione), `js/idoneita.js:38-46` (blocco scadenze veicolo)
- Modify: `js/ordini-ui.js:17-19` (`anagrafiche()`), `js/ordini-ui.js:262` (chiamata inline nel form)
- Test: `test/idoneita.test.js`

**Interfaces:**
- Consumes: nulla dai task precedenti.
- Produces: `getWarnings(ordine, anagrafiche, today?)` accetta in `anagrafiche` anche `rimorchi: Array` e risolve `ordine.rimorchioId`. Nuovi `code` emessi: `veicolo_scadenza_vicina`, `veicolo_bollo`, `rimorchio_scadenza`, `rimorchio_scadenza_vicina`, `rimorchio_bollo`. I `code` esistenti (`veicolo_scadenza`, `veicolo_categoria`, `albo_scaduto`, `albo_in_scadenza`, `rentri_inattivo`, `autista_adr`, `geoloc_cat5`, `destinatario_eer`, `consulente_adr`) restano invariati.

- [ ] **Step 1: Scrivere i test che falliscono**

Aggiungere in fondo a `test/idoneita.test.js`:

```js
test('rimorchio con revisione scaduta è critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1', rimorchioId: 'rim1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { revisione: '2027-01-01' } }],
    rimorchi: [{ id: 'rim1', targa: 'RM012AB', scadenze: { revisione: '2026-06-10' } }],
  };
  const w = getWarnings(ordine, anagrafiche, today);
  const r = w.find((x) => x.code === 'rimorchio_scadenza');
  assert.ok(r, 'atteso un avviso rimorchio_scadenza');
  assert.equal(r.level, 'critico');
  assert.match(r.msg, /RM012AB/);
});

test('scadenza mezzo entro 30 giorni è attenzione, non critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { revisione: '2026-06-25' } }],
  };
  const w = getWarnings(ordine, anagrafiche, today);
  const r = w.find((x) => x.code === 'veicolo_scadenza_vicina');
  assert.ok(r, 'atteso un avviso veicolo_scadenza_vicina');
  assert.equal(r.level, 'attenzione');
  assert.equal(w.some((x) => x.code === 'veicolo_scadenza'), false);
});

test('bollo scaduto è attenzione, non critico', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', targa: 'AB123CD', categoriaAlbo: '4', scadenze: { bollo: '2026-05-01' } }],
  };
  const r = getWarnings(ordine, anagrafiche, today).find((x) => x.code === 'veicolo_bollo');
  assert.ok(r, 'atteso un avviso veicolo_bollo');
  assert.equal(r.level, 'attenzione');
});

test('ordine senza rimorchio non produce avvisi sul rimorchio', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '200301' }], trattoreId: 't1',
  };
  const anagrafiche = {
    azienda: {},
    trattori: [{ id: 't1', categoriaAlbo: '4', scadenze: { revisione: '2027-01-01' } }],
    rimorchi: [{ id: 'rim1', targa: 'RM012AB', scadenze: { revisione: '2020-01-01' } }],
  };
  const c = codes(getWarnings(ordine, anagrafiche, today));
  assert.equal(c.some((x) => x.startsWith('rimorchio')), false);
});
```

- [ ] **Step 2: Eseguire i test per verificare che falliscano**

Run: `node --test test/idoneita.test.js`
Expected: FAIL. I primi tre test riportano `atteso un avviso ...` perché i `code` nuovi non esistono ancora.

- [ ] **Step 3: Implementare il controllo unificato dei mezzi**

In `js/idoneita.js`, aggiungere questa funzione subito dopo `function days(...)` (prima di `export function getWarnings`):

```js
function controllaMezzo(mezzo, tipo, refTrasp, add) {
  if (!mezzo || !mezzo.scadenze) return;
  const prefisso = tipo === 'rimorchio' ? 'rimorchio' : 'veicolo';
  const soggetto = tipo === 'rimorchio' ? 'del rimorchio' : 'del trattore';
  const targa = mezzo.targa ? ` ${mezzo.targa}` : '';
  const documenti = tipo === 'rimorchio'
    ? [['revisione', 'Revisione'], ['assicurazione', 'Assicurazione']]
    : [['revisione', 'Revisione'], ['assicurazione', 'Assicurazione'], ['adr', 'ADR']];

  for (const [chiave, etichetta] of documenti) {
    const g = days(mezzo.scadenze[chiave], refTrasp);
    if (g === null) continue;
    if (g < 0) add('critico', `${prefisso}_scadenza`, `${etichetta} ${soggetto}${targa} scaduta alla data del trasporto.`);
    else if (g <= 30) add('attenzione', `${prefisso}_scadenza_vicina`, `${etichetta} ${soggetto}${targa} in scadenza (${g} giorni).`);
  }

  const gb = days(mezzo.scadenze.bollo, refTrasp);
  if (gb === null) return;
  if (gb < 0) add('attenzione', `${prefisso}_bollo`, `Bollo ${soggetto}${targa} scaduto alla data del trasporto.`);
  else if (gb <= 30) add('attenzione', `${prefisso}_bollo`, `Bollo ${soggetto}${targa} in scadenza (${gb} giorni).`);
}
```

Il rimorchio non ha `scadenze.adr` nello schema (`js/schemas.js`, entità `rimorchi`): per questo l'elenco documenti differisce.

Modificare la destrutturazione alla riga 9 aggiungendo `rimorchi`:

```js
  const { azienda = {}, trattori = [], rimorchi = [], personale = [], destinatari = [] } = anagrafiche || {};
```

Subito dopo la riga che risolve `veicolo`, aggiungere la risoluzione del rimorchio:

```js
  const rimorchio = rimorchi.find((r) => r.id === ordine.rimorchioId);
```

Sostituire l'intero blocco delle scadenze veicolo (le righe da `// Veicolo scadenze` fino alla chiusura del `for`) con:

```js
  // Scadenze mezzi (trattore + rimorchio)
  controllaMezzo(veicolo, 'trattore', refTrasp, add);
  controllaMezzo(rimorchio, 'rimorchio', refTrasp, add);
```

- [ ] **Step 4: Eseguire i test per verificare che passino**

Run: `node --test test/idoneita.test.js`
Expected: PASS, 11 test. Il test preesistente `expired vehicle revisione at transport date is critico` continua a passare: il `code` `veicolo_scadenza` è invariato e nessun test asserisce il testo del messaggio.

- [ ] **Step 5: Passare i rimorchi da entrambi i chiamanti**

In `js/ordini-ui.js`, sostituire la funzione `anagrafiche()` (righe 17-19):

```js
function anagrafiche() {
  return {
    azienda: getAzienda(),
    trattori: list('trattori'),
    rimorchi: list('rimorchi'),
    personale: list('personale'),
    destinatari: list('destinatari'),
  };
}
```

Nel form, sostituire la chiamata inline a `getWarnings` (riga 262) in modo che riusi lo stesso helper, eliminando la duplicazione che ha causato la dimenticanza:

```js
    const warns = getWarnings(probe, anagrafiche());
```

- [ ] **Step 6: Verificare la sintassi e la suite**

Run: `node --check js/ordini-ui.js && node --check js/idoneita.js && node --test`
Expected: nessun output da `node --check`; test PASS, 81 test.

- [ ] **Step 7: Verifica manuale nel browser**

Avviare il server statico se non è attivo (`python3 -m http.server 8001` dalla root del progetto), aprire `http://localhost:8001`, accedere con `admin` / `admin` (hard refresh con Cmd+Shift+R: il server non manda header no-cache). Aprire l'ordine `OL-0001`, che usa il rimorchio `RM012AB` con revisione `2026-06-28`. Nel pannello **Idoneità** deve comparire un avviso sul rimorchio, coerente con la riga già presente nello Scadenzario.

- [ ] **Step 8: Commit**

```bash
git add js/idoneita.js js/ordini-ui.js test/idoneita.test.js
git commit -m "feat: idoneita covers rimorchi, expiry notice and bollo

getWarnings ignored rimorchi entirely while the scadenzario tracked them,
so the two views contradicted each other. Mezzi checks are now shared by
trattore and rimorchio, report a 30-day notice (same threshold as Albo)
and include bollo at attenzione level. Both callers pass rimorchi via the
anagrafiche() helper, removing the duplicated call that caused the miss."
```

---

### Task 4: Idoneità — responsabile tecnico e match esatto delle autorizzazioni

Aggiunge il controllo sull'abilitazione RT e rende esatto il confronto sui codici EER autorizzati. Chiude i difetti 5 (parte RT) e 6 della spec.

**Files:**
- Modify: `js/idoneita.js` (nuovo controllo RT; blocco `destinatario_eer`)
- Test: `test/idoneita.test.js` (nuovi test + aggiornamento di 1 fixture esistente)

**Interfaces:**
- Consumes: `getWarnings(ordine, anagrafiche, today?)` come esteso dal Task 3.
- Produces: nuovo `code` `rt_mancante` (level `attenzione`). Il `code` `destinatario_eer` resta invariato nel nome e nel livello, cambia solo il criterio di confronto.

**Attenzione:** `rt_mancante` è un controllo a livello aziendale e scatta su qualunque ordine se in anagrafica non c'è un responsabile tecnico abilitato. Il test esistente `no warnings for a clean non-hazardous order` asserisce `deepEqual(..., [])` e quindi va aggiornato con un RT valido nella fixture. Gli altri test preesistenti usano `includes`/`some`/`find` e tollerano avvisi aggiuntivi.

- [ ] **Step 1: Aggiornare la fixture del test "clean order"**

In `test/idoneita.test.js`, nel test `no warnings for a clean non-hazardous order`, sostituire la riga di `personale`:

```js
    personale: [
      { id: 'p1', nominativo: 'A' },
      { id: 'p9', nominativo: 'RT', ruolo: 'responsabile tecnico', abilitazioneRT: { categorie: '4, 5', validita: '2028-01-01' } },
    ],
```

- [ ] **Step 2: Scrivere i test che falliscono**

Aggiungere in fondo a `test/idoneita.test.js`:

```js
test('nessun responsabile tecnico abilitato è attenzione', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const senzaRT = { azienda: {}, personale: [{ id: 'p1', nominativo: 'A', ruolo: 'autista' }] };
  const r = getWarnings(ordine, senzaRT, today).find((x) => x.code === 'rt_mancante');
  assert.ok(r, 'atteso un avviso rt_mancante');
  assert.equal(r.level, 'attenzione');
});

test('responsabile tecnico con abilitazione scaduta non conta', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const scaduta = {
    azienda: {},
    personale: [{ id: 'p9', ruolo: 'responsabile tecnico', abilitazioneRT: { validita: '2026-01-01' } }],
  };
  assert.ok(codes(getWarnings(ordine, scaduta, today)).includes('rt_mancante'));
});

test('responsabile tecnico abilitato non produce avvisi', () => {
  const ordine = { dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20', righe: [{ codiceEER: '200301' }] };
  const valido = {
    azienda: {},
    personale: [{ id: 'p9', ruolo: 'responsabile tecnico', abilitazioneRT: { validita: '2028-01-01' } }],
  };
  assert.equal(codes(getWarnings(ordine, valido, today)).includes('rt_mancante'), false);
});

test('autorizzazioni destinatario confrontate per codice esatto', () => {
  const ordine = {
    dataCreazione: '2026-06-17', dataOraTrasporto: '2026-06-20',
    righe: [{ codiceEER: '150110' }], destinatario: { rifId: 'd1' },
  };
  // '1501100' contiene '150110' come sottostringa ma è un codice diverso
  const falsoPositivo = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '1501100 R13' }] };
  assert.ok(codes(getWarnings(ordine, falsoPositivo, today)).includes('destinatario_eer'));

  const autorizzato = { azienda: {}, destinatari: [{ id: 'd1', autorizzazioni: '150110 R13, 200301 D15' }] };
  assert.equal(codes(getWarnings(ordine, autorizzato, today)).includes('destinatario_eer'), false);
});
```

- [ ] **Step 3: Eseguire i test per verificare che falliscano**

Run: `node --test test/idoneita.test.js`
Expected: FAIL. I test su `rt_mancante` riportano `atteso un avviso rt_mancante`; il test sul falso positivo delle autorizzazioni fallisce perché `includes('150110')` è vero su `'1501100 R13'` e quindi nessun avviso viene emesso.

- [ ] **Step 4: Implementare i due controlli**

In `js/idoneita.js`, sostituire il blocco del destinatario:

```js
  // Destinatario autorizzato all'EER: confronto esatto sui codici a 6 cifre
  if (dest && dest.autorizzazioni) {
    const codiciAutorizzati = new Set(String(dest.autorizzazioni).match(/\b\d{6}\b/g) || []);
    for (const r of righe) {
      if (r.codiceEER && !codiciAutorizzati.has(String(r.codiceEER))) {
        add('attenzione', 'destinatario_eer', `Destinatario non autorizzato al codice EER ${r.codiceEER}.`);
        break;
      }
    }
  }
```

E aggiungere, subito dopo il controllo sul consulente ADR (in fondo alla funzione, prima di `return W;`):

```js
  // Responsabile tecnico: requisito aziendale, valutato alla data dell'ordine
  const rtAbilitato = personale.some((p) => p.ruolo === 'responsabile tecnico'
    && p.abilitazioneRT && p.abilitazioneRT.validita
    && days(p.abilitazioneRT.validita, creazRef) >= 0);
  if (!rtAbilitato) add('attenzione', 'rt_mancante', 'Nessun responsabile tecnico con abilitazione valida.');
```

`creazRef` è già calcolato all'inizio di `getWarnings` e usato dal controllo sull'Albo: il requisito RT si valuta alla stessa data.

- [ ] **Step 5: Eseguire i test per verificare che passino**

Run: `node --test test/idoneita.test.js`
Expected: PASS, 15 test.

- [ ] **Step 6: Eseguire l'intera suite**

Run: `node --test`
Expected: PASS, 85 test.

- [ ] **Step 7: Verifica manuale nel browser**

Con l'anagrafica demo (che contiene `Anna Verdi` come responsabile tecnico con `abilitazioneRT.validita` = `2028-01-01`), aprire un ordine: **non** deve comparire `rt_mancante`. Eliminando o scadendo quella abilitazione da Anagrafiche → Personale, l'avviso deve comparire.

- [ ] **Step 8: Commit**

```bash
git add js/idoneita.js test/idoneita.test.js
git commit -m "feat: check responsabile tecnico, match destinatario EER exactly

Autorizzazioni were compared with a substring includes(), so '150110' was
considered authorized by '1501100'. Codes are now extracted with a
six-digit word-boundary match and compared for equality. Adds rt_mancante:
the Albo requires a responsabile tecnico with a valid abilitazione, checked
at the order date like the Albo itself."
```

---

### Task 5: UI — azioni bloccate con il motivo visibile

I pulsanti che aprono presa in carico e consegna consultano i predicati e, quando l'azione non è ammessa, restano visibili ma disabilitati con la spiegazione accanto.

**Files:**
- Modify: `js/ordini-ui.js:3` (import), `js/ordini-ui.js:115-116` (pulsante presa), `js/ordini-ui.js:186-190` (pulsante consegna)
- Modify: `style.css` (stato disabilitato dei pulsanti)

**Interfaces:**
- Consumes: `puoPrendereInCarico(ordine)` e `puoConsegnare(ordine)` dal Task 1, entrambi con forma `{ ok, motivo }`.
- Produces: nessuna nuova interfaccia.

Nessun test automatico: la UI di questo progetto non è coperta da test. La verifica è `node --check` più il controllo manuale nel browser descritto agli Step 4 e 5.

- [ ] **Step 1: Importare i predicati**

In `js/ordini-ui.js`, sostituire la riga 3:

```js
import { STATI, summary, nextNumero, nextStato, prevStato, normalizzaOrdine, puoPrendereInCarico, puoConsegnare } from './ordini.js';
```

- [ ] **Step 2: Disabilitare il pulsante di presa in carico con il motivo**

Sostituire le due righe del pulsante presa (righe 115-116) e l'append successivo:

```js
    const pbtn = document.createElement('button'); pbtn.className = 'btn'; pbtn.textContent = 'Presa in carico';
    const esitoPresa = puoPrendereInCarico(o);
    pbtn.disabled = !esitoPresa.ok;
    pbtn.onclick = () => openPresa(o, ti, currentUser, () => showDetail(o.id));
    panel.append(pr, pbtn);
    if (!esitoPresa.ok) {
      const motivo = document.createElement('span');
      motivo.className = 'action-motivo';
      motivo.textContent = esitoPresa.motivo;
      panel.append(motivo);
    }
```

La riga `panel.append(pr, pbtn);` preesistente viene sostituita da questa versione: non lasciarla duplicata.

- [ ] **Step 3: Rendere sempre visibile il pulsante di consegna, disabilitato quando non ammessa**

Sostituire il blocco condizionale della consegna (righe 186-190):

```js
  const esitoConsegna = puoConsegnare(o);
  const cbtn = document.createElement('button'); cbtn.className = 'btn'; cbtn.textContent = 'Consegna a destino';
  cbtn.disabled = !esitoConsegna.ok;
  cbtn.addEventListener('click', () => openConsegna(o, currentUser, () => showDetail(o.id)));
  actions.append(cbtn);
  if (!esitoConsegna.ok) {
    const motivo = document.createElement('span');
    motivo.className = 'action-motivo';
    motivo.textContent = esitoConsegna.motivo;
    actions.append(motivo);
  }
```

Il pulsante prima appariva solo da `In trasporto` in poi; ora è sempre presente. Chi lo cerca capisce cosa manca invece di non trovare il comando.

- [ ] **Step 4: Aggiungere lo stile per disabilitato e per il motivo**

In `style.css`, dopo la riga `.btn-primary:hover { background: var(--accent-ink); }`, aggiungere:

```css
.btn:disabled { color: var(--muted); border-color: var(--line); background: var(--panel); cursor: not-allowed; }
.btn:disabled:hover { background: var(--panel); }
.action-motivo { align-self: center; color: var(--muted); font-size: 0.85rem; }
```

Serve perché `style.css` oggi definisce solo `input:disabled`: senza questa regola un pulsante disabilitato sembrerebbe ancora cliccabile.

- [ ] **Step 5: Verificare sintassi e suite**

Run: `node --check js/ordini-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 85 test (la UI non è testata, il totale non cambia).

- [ ] **Step 6: Verifica manuale nel browser**

Con hard refresh (Cmd+Shift+R):

1. Aprire l'ordine `OL-0004`, che è in **Bozza**: il pulsante *Presa in carico* è disabilitato e accanto compare `Ordine in Bozza: va prima confermato dall'ufficio`. Il pulsante *Consegna a destino* è disabilitato con `Trasporto non ancora iniziato`.
2. Premere *Avanza a Confermato →*: *Presa in carico* diventa attivo.
3. Aprire l'ordine `OL-0003` (**Confermato**, nessuna presa) e portarlo a *In trasporto* con il pulsante di avanzamento: *Consegna a destino* resta disabilitato con `Nessuna merce ritirata: manca la presa in carico`.
4. Aprire l'ordine `OL-0001` (**In trasporto**, prima tappa con presa confermata): *Consegna a destino* è attivo.

- [ ] **Step 7: Commit**

```bash
git add js/ordini-ui.js style.css
git commit -m "feat: disable presa/consegna actions with the reason shown

Both buttons now consult the domain predicates. Consegna a destino is
always rendered instead of appearing only from In trasporto, so the user
reads what is missing rather than hunting for a command that is not there.
Adds the .btn:disabled style the sheet was missing."
```

---

### Task 6: Timeline con l'operatore autenticato

`changeStato` registra `getSettings().operatore` invece dell'utente che compie l'azione. Chiude il difetto 8 della spec.

**Files:**
- Modify: `js/ordini-ui.js:218-224` (`changeStato`)

**Interfaces:**
- Consumes: `currentUser`, variabile di modulo in `js/ordini-ui.js:9` impostata da `setCurrentUser`, già usata per `openPresa` e `openConsegna`.
- Produces: nessuna nuova interfaccia.

- [ ] **Step 1: Usare l'utente autenticato con fallback**

In `js/ordini-ui.js`, sostituire la prima riga del corpo di `changeStato`:

```js
function changeStato(o, stato) {
  const op = (currentUser && (currentUser.nome || currentUser.username)) || getSettings().operatore || '';
  o.stato = stato;
  o.timeline = (o.timeline || []).concat({ stato, ts: new Date().toISOString(), operatore: op });
  save('ordini', o);
  showDetail(o.id);
}
```

Il fallback su `getSettings().operatore` preserva il comportamento attuale quando `currentUser` non è disponibile, così la funzione resta usabile anche fuori da una sessione autenticata.

- [ ] **Step 2: Verificare sintassi e suite**

Run: `node --check js/ordini-ui.js && node --test`
Expected: nessun output da `node --check`; test PASS, 85 test.

- [ ] **Step 3: Verifica manuale nel browser**

Accedere come `admin` / `admin`, aprire l'ordine `OL-0004` e premere *Avanza a Confermato →*. Nella sezione **Stato dell'ordine** il nuovo evento in timeline deve riportare `Amministratore` (il `nome` dell'utente), non `Mario` (il valore di `tr_settings.operatore` nei dati demo).

- [ ] **Step 4: Commit**

```bash
git add js/ordini-ui.js
git commit -m "fix: timeline records the authenticated user, not settings operator

changeStato wrote getSettings().operatore, so every state change was
attributed to the settings operator regardless of who performed it."
```

---

## Verifica finale

- [ ] **Suite completa verde**

Run: `node --test`
Expected: PASS, 85 test, 0 fail.

- [ ] **Criteri di accettazione della spec**

Ripercorrere i punti 1-11 del §8 della spec (`docs/superpowers/specs/2026-07-26-coerenza-controlli-e-stati-design.md`) verificando ciascuno nel browser. In particolare il punto 5, che è la ragione principale di questo slice: un rimorchio con revisione scaduta deve comparire **sia** nello Scadenzario **sia** nell'Idoneità dell'ordine, senza più contraddizione fra le due viste.

- [ ] **Limiti noti confermati**

I punti del §9 della spec restano aperti per design e passano allo Slice 2: autorizzazioni del destinatario come testo libero (si verifica il codice EER, non l'operazione R/D), quantità come testo libero, idoneità consultiva che non blocca la conferma dell'ordine.
