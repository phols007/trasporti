# Quantità Tipizzata (Modulo K) — Design

> Spec di design. Data: 2026-07-26. Le quantità passano da testo libero (`"200 kg"`) a un valore numerico con unità di misura (`{ valore: 200, unita: 'kg' }`), rendendole sommabili, confrontabili e trasmissibili. È il prerequisito di FIR e registro cronologico.

## 1. Il problema

Le quantità sono stringhe scritte a mano in tre punti del ciclo dell'ordine:

| Dove | Campo attuale | Esempio |
|------|---------------|---------|
| Riga d'ordine | `righe[].qtaStimata` | `"200 kg"` |
| Presa in carico | `presaInCarico.righe[].qtaEffettiva` | `"205 kg"` |
| Consegna a destino | `consegna.righe[].qtaAccettata` | `"295 kg"` |

Nulla di calcolabile: non si sommano, non si confrontano stimato ed effettivo, non si trasmettono in un formato tipizzato. Il FIR e il registro cronologico richiedono entrambi un valore con unità di misura, quindi finché le quantità restano testo quei moduli non sono realizzabili.

Nota: lo schema `rifiuti` ha già `caratterizzazione.unitaMisura` (`js/schemas.js`), ma è un dato dell'anagrafica e le righe d'ordine non lo usano.

## 2. Decisioni

Prese esplicitamente in fase di design:

- **Forma del dato**: oggetto `{ valore: number|null, unita: string }`, coerente con lo stile già usato sulle righe (`adr: { un, classe }`). Ogni riga porta la propria unità: un ordine può contenere un rifiuto in kg e uno in litri, che è normale.
- **Nessuna migrazione dei dati salvati**: si riscrive `data/demo.json` nel nuovo formato; le quantità testuali eventualmente presenti nel `localStorage` di chi ha già usato l'app non vengono convertite. È accettabile perché il gestionale è una demo.
- **Rinomina dei campi**: i tre campi diventano tutti `qta`. Un vecchio record conserva `qtaStimata` come stringa, un nuovo record ha `qta` come oggetto: nessun campo contiene mai due tipi diversi, quindi non serve codice a doppio percorso. I valori legacy semplicemente non vengono più letti.
- **Difesa minima**: se in un campo `qta` arriva comunque una stringa, la lettura non deve rompere la pagina. Un solo punto di normalizzazione se ne occupa, senza reintrodurre un percorso legacy completo.

## 3. Logica (pura, testata) — `js/quantita.js`

Nuovo modulo puro, nessun accesso a DOM o storage.

```js
export const UNITA = ['kg', 't', 'l', 'mc'];
export function creaQta(valore, unita) → { valore: number|null, unita: string }
export function leggiQta(x)            → { valore: number|null, unita: string }
export function formattaQta(x)         → string
```

`creaQta(valore, unita)`: normalizza l'input di un form. Accetta numeri e stringhe; la virgola decimale italiana è ammessa (`'1,5'` → `1.5`). Un valore non numerico o vuoto dà `valore: null`. L'unità viene accettata solo se compresa in `UNITA`, altrimenti diventa `''`.

| Input | Risultato |
|-------|-----------|
| `creaQta('200', 'kg')` | `{ valore: 200, unita: 'kg' }` |
| `creaQta('1,5', 't')` | `{ valore: 1.5, unita: 't' }` |
| `creaQta('', 'kg')` | `{ valore: null, unita: 'kg' }` |
| `creaQta('abc', 'kg')` | `{ valore: null, unita: 'kg' }` |
| `creaQta('10', 'quintali')` | `{ valore: 10, unita: '' }` |

`leggiQta(x)`: normalizza qualunque cosa a `{ valore, unita }`. Un oggetto valido passa invariato; `undefined`, `null`, un numero o una stringa legacy danno `{ valore: null, unita: '' }`. È il punto di difesa unico citato al §2.

`formattaQta(x)`: `'200 kg'` quando c'è valore e unità, `'200'` quando manca l'unità, `'—'` quando manca il valore. Il numero è formattato in stile italiano (virgola decimale, nessuno zero superfluo): `1.5` → `'1,5'`.

## 4. Controllo di inserimento — `js/qta-field.js`

Nuovo modulo, solo DOM. Serve un controllo identico in tre viste (form ordine, presa in carico, consegna): duplicarlo tre volte sarebbe la ragione per cui il difetto dei rimorchi è nato nello Slice J.

```js
export function qtaField(label, qta, onChange) → HTMLLabelElement
```

Rende un `<label>` con lo `<span>` del titolo, un `input[type=number][step=any][min=0]` per il valore e un `<select>` con le voci di `UNITA`. A ogni modifica di uno dei due controlli chiama `onChange(creaQta(valoreCorrente, unitaCorrente))`.

Segue i pattern esistenti: `label > span` + controlli, nessuna classe nuova oltre a un contenitore `.qta-field` che affianca i due controlli con `display: flex`.

## 5. Punti di consumo

| File | Cambiamento |
|------|-------------|
| `js/ordini-ui.js` | Form riga: `field('Qtà stimata', ...)` → `qtaField('Quantità', r.qta, ...)`. Campo `Colli` con `type='number'`. Nuove righe create con `qta: creaQta(null, '')` e `colli: null` invece di stringhe vuote. Tabella di dettaglio: `esc(r.qtaStimata)` → `formattaQta(r.qta)`. Riepilogo consegna: `formattaQta(r.qta)`. |
| `js/presa-ui.js` | La riga di presa porta `qta` invece di `qtaEffettiva`; input testuale sostituito da `qtaField`. La quantità stimata mostrata accanto usa `formattaQta`. |
| `js/consegna-ui.js` | La riga di consegna porta `qta` invece di `qtaAccettata`; stesso controllo. La quantità ritirata mostrata accanto usa `formattaQta`. |
| `data/demo.json` | Tutte le quantità riscritte come oggetti; `colli` come numero. |
| `style.css` | Regola `.qta-field`. |

`summary()` in `js/ordini.js` continua a sommare `colli` con `Number(r.colli) || 0`: funziona già sia con numeri sia con stringhe, non va toccata.

## 6. Fuori scope

- **Peso e volume delle righe merce dei trasporti** (`righe[].peso`, `righe[].volume`): appartengono al documento di trasporto (DDT), non al FIR. Restano testo libero.
- **Somme e totali per unità di misura**: nessun consumatore attuale. Diventeranno necessari con il registro cronologico.
- **Scarto fra quantità stimata, effettiva e accettata**: reso possibile da questo slice, ma è una funzione a sé (soglie, respingimento parziale) e va progettata con la sua spec.
- **Conversioni fra unità** (kg ↔ t): non servono finché non si sommano quantità di unità diverse.
- **FIR e registro cronologico**: gli slice che questo abilita.

## 7. Architettura

```
js/quantita.js       # NEW — UNITA, creaQta, leggiQta, formattaQta (puro)
js/qta-field.js      # NEW — qtaField(label, qta, onChange) (solo DOM)
js/ordini-ui.js      # MODIFY — form riga, tabella dettaglio, riepilogo consegna, colli numerico
js/presa-ui.js       # MODIFY — riga.qta + qtaField
js/consegna-ui.js    # MODIFY — riga.qta + qtaField
style.css            # MODIFY — .qta-field
data/demo.json       # MODIFY — quantità e colli nel nuovo formato
test/quantita.test.js # NEW
```

Nessun cambiamento a `store.js`, agli schemi delle anagrafiche o alla logica degli ordini.

## 8. Criteri di accettazione

1. `creaQta('1,5', 't')` dà `{ valore: 1.5, unita: 't' }`; `creaQta('abc', 'kg')` dà `valore: null`.
2. `creaQta('10', 'quintali')` scarta l'unità non ammessa e dà `unita: ''`.
3. `formattaQta({ valore: 1.5, unita: 't' })` dà `'1,5 t'`; `formattaQta({ valore: null, unita: 'kg' })` dà `'—'`.
4. `leggiQta('200 kg')` e `leggiQta(undefined)` danno entrambi `{ valore: null, unita: '' }` senza lanciare.
5. Nel form di un ordine rifiuti la riga mostra un campo numerico e una tendina di unità, non un campo di testo libero.
6. Salvando una riga con quantità 200 kg, il record in `localStorage` contiene `qta: { valore: 200, unita: 'kg' }` con `valore` di tipo `number`.
7. La tabella di dettaglio dell'ordine mostra `200 kg`, e `—` per una riga senza quantità.
8. La presa in carico mostra la quantità stimata formattata e registra la quantità effettiva come oggetto tipizzato.
9. La consegna a destino registra la quantità accettata come oggetto tipizzato.
10. I dati demo si caricano e ogni quantità appare formattata correttamente in tutte e tre le viste.
11. `node --test` verde con il nuovo file di test.

## 9. Limiti noti dopo questo slice

- Le quantità inserite prima di questo slice e ancora nel `localStorage` dell'utente non vengono recuperate: appaiono come `—`. Scelta consapevole, il gestionale è una demo.
- Nessuna validazione di coerenza fra le unità delle tre fasi: si può registrare una stima in kg e un ritiro in litri. Il controllo appartiene allo slice sullo scarto.
- Le autorizzazioni del destinatario restano testo libero (limite ereditato dallo Slice J).
