# Coerenza Controlli e Stati (Modulo J) — Design

> Spec di design. Data: 2026-07-26. Chiude sette difetti di coerenza fra moduli: transizioni di stato che saltano passaggi, consegna possibile senza ritiri, rimorchi ignorati dall'idoneità, scadenze coperte a metà, match approssimativo sulle autorizzazioni del destinatario, validazione che salta i campi annidati, operatore sbagliato in timeline.

## 1. Scope

Sette interventi correttivi su logica esistente. Nessuna nuova entità, nessun campo nuovo, nessuna migrazione di dati salvati.

I difetti, tutti verificati nel codice:

| # | Difetto | Dove | Tipo |
|---|---------|------|------|
| 1 | Presa in carico su ordine in Bozza porta a `In trasporto` saltando `Confermato`: timeline con un buco | `ordini.js:49` | difetto |
| 2 | Consegna a destino possibile con nessuna presa in carico confermata | `ordini.js:59` | difetto |
| 3 | `applicaConsegna` non chiama `normalizzaOrdine`, a differenza delle altre due funzioni di applicazione | `ordini.js:59` | incoerenza |
| 4 | Rimorchi mai controllati dall'idoneità, mentre lo scadenzario li traccia | `ordini-ui.js:17`, `idoneita.js:9` | incoerenza |
| 5 | Scadenze mezzi solo se già scadute (nessun preavviso), bollo non controllato, abilitazione RT mai controllata | `idoneita.js:41` | difetto |
| 6 | Autorizzazioni destinatario confrontate per sottostringa: falsi positivi e falsi negativi | `idoneita.js` | difetto |
| 7 | `validate` salta `type === 'group'`: i `required` annidati non sono mai validati | `validate.js:4` | latente |
| 8 | `changeStato` registra in timeline `getSettings().operatore` invece dell'utente autenticato | `ordini-ui.js:220` | difetto |

(Otto righe per sette interventi: i punti 2 e 3 si correggono nella stessa funzione.)

Fuori scope: quantità tipizzata (Slice 2), autorizzazioni destinatario strutturate (Slice 2), responsive mobile (Slice 3).

## 2. Decisioni di comportamento

Prese esplicitamente in fase di design:

- **Presa in carico**: bloccata sugli ordini non ancora `Confermato`. L'ufficio deve confermare prima che la merce si muova. Nessuno stallo operativo: il pulsante `Avanza a Confermato →` (`ordini-ui.js:177`) esiste già.
- **Consegna a destino**: richiede **almeno una** tappa con presa in carico confermata, non tutte. La consegna parziale è ammessa perché nella realtà una tappa può essere annullata o respinta.
- **Scadenze mezzi**: revisione, assicurazione e ADR scadute sono `critico`; il bollo scaduto è `attenzione`, perché comporta una sanzione ma non invalida l'idoneità al trasporto. Preavviso a 30 giorni su tutte, stessa soglia già usata per l'Albo.
- **Autorizzazioni destinatario**: fix chirurgico con match esatto sui codici a sei cifre. Il campo resta testo libero; il limite residuo è documentato al §6.

## 3. Logica (pura, testata) — `ordini.js`

Due nuovi predicati esportati. Entrambi puri, ricevono l'ordine e ritornano un esito con motivo leggibile, così la UI può mostrarlo senza duplicare la regola.

```js
puoPrendereInCarico(ordine) → { ok: boolean, motivo: string }
puoConsegnare(ordine)       → { ok: boolean, motivo: string }
```

`puoPrendereInCarico(ordine)`:

| Condizione | Esito |
|------------|-------|
| `STATI.indexOf(ordine.stato) < STATI.indexOf('Confermato')` | `{ ok: false, motivo: "Ordine in Bozza: va prima confermato dall'ufficio" }` |
| altrimenti | `{ ok: true, motivo: '' }` |

`puoConsegnare(ordine)`, valutate in quest'ordine:

| Condizione | Esito |
|------------|-------|
| `STATI.indexOf(ordine.stato) < STATI.indexOf('In trasporto')` | `{ ok: false, motivo: 'Trasporto non ancora iniziato' }` |
| nessuna tappa con `presaInCarico.confermata === true` | `{ ok: false, motivo: 'Nessuna merce ritirata: manca la presa in carico' }` |
| altrimenti | `{ ok: true, motivo: '' }` |

Entrambi chiamano `normalizzaOrdine(ordine)` prima di leggere `tappe`, per gestire gli ordini in forma legacy.

Modifiche alle funzioni esistenti:

- `applicaPresaInCarico(ordine, tappaIndex, presa, now)`: se `!puoPrendereInCarico(ordine).ok`, ritorna l'ordine **senza** scrivere la presa e senza avanzare lo stato. Quando invece è ammessa e `presa.confermata` è vero, l'avanzamento a `In trasporto` avviene solo dallo stato `Confermato`, quindi non può più saltare passaggi.
- `applicaConsegna(ordine, consegna, now)`: chiama `normalizzaOrdine(ordine)` come prima istruzione; se `!puoConsegnare(ordine).ok`, ritorna l'ordine senza scrivere la consegna e senza avanzare a `Concluso`.

Il comportamento in caso di rifiuto è silenzioso a livello di dominio (nessuna eccezione): la UI previene l'azione a monte disabilitando il pulsante, e i predicati restano usabili come guardia difensiva.

## 4. Idoneità — `idoneita.js`

### 4.1 Rimorchi

`getWarnings(ordine, anagrafiche, today)` destruttura anche `rimorchi = []` e risolve `rimorchi.find((r) => r.id === ordine.rimorchioId)`. I chiamanti passano l'elenco:

- `anagrafiche()` in `ordini-ui.js:17` aggiunge `rimorchi: list('rimorchi')`.
- La chiamata inline nel form (`ordini-ui.js:262`) aggiunge `rimorchi: list('rimorchi')`.

Se l'ordine non ha `rimorchioId`, nessun controllo sul rimorchio: assenza di rimorchio non è un'anomalia.

### 4.2 Copertura scadenze mezzi

Stessa funzione di controllo applicata a trattore e rimorchio, con riferimento temporale `refTrasp` (data del trasporto) già in uso.

| Documento | Scaduto | Entro 30 giorni | Codici |
|-----------|---------|-----------------|--------|
| Revisione, assicurazione, ADR | `critico` | `attenzione` | `veicolo_scadenza`, `veicolo_scadenza_vicina`, `rimorchio_scadenza`, `rimorchio_scadenza_vicina` |
| Bollo | `attenzione` | `attenzione` | `veicolo_bollo`, `rimorchio_bollo` |

Il rimorchio non ha campo `scadenze.adr` nello schema (`schemas.js`, entità `rimorchi`): si controllano revisione, assicurazione e bollo. La dotazione ADR del rimorchio resta un flag booleano, non una scadenza.

Messaggi: `"{Documento} del trattore {targa} scaduta alla data del trasporto."` e la variante `"in scadenza ({n} giorni)."`; analoghe per il rimorchio. La targa rende il messaggio azionabile quando un ordine ha entrambi i mezzi.

### 4.3 Abilitazione Responsabile Tecnico

Controllo a livello aziendale, non di singolo ordine: se **nessun** record in `personale` ha `ruolo === 'responsabile tecnico'` con `abilitazioneRT.validita` valorizzata e non scaduta alla data di creazione dell'ordine, aggiungi `attenzione` / `rt_mancante` / `"Nessun responsabile tecnico con abilitazione valida."`.

Richiede che `getWarnings` riceva `personale` (già presente) e usi `creazRef` come riferimento, coerentemente con il controllo sull'Albo.

### 4.4 Autorizzazioni destinatario: match esatto

Sostituisce `String(dest.autorizzazioni).includes(r.codiceEER)`:

```js
const codiciAutorizzati = new Set(String(dest.autorizzazioni).match(/\b\d{6}\b/g) || []);
// per ogni riga: codiciAutorizzati.has(r.codiceEER)
```

Elimina i falsi match (`150110` che risulta autorizzato perché contenuto in un altro numero) e i falsi negativi dovuti alla spaziatura. Comportamento invariato quando `dest.autorizzazioni` è vuoto: nessun avviso.

Il warning `destinatario_eer` resta un solo avviso per ordine (primo codice non autorizzato trovato), come oggi.

## 5. Validazione campi annidati — `validate.js`

`validate(schema, record)` scende nei gruppi invece di saltarli:

- Per `f.type === 'group'`, itera `f.fields` leggendo `(record[f.key] || {})[sub.key]`.
- Applica le stesse regole del livello superiore: `required` su valore vuoto, formato EER a sei cifre.
- Messaggio con il percorso: `"Albo Gestori Ambientali (ANGA) → Numero obbligatorio"`.
- Un solo livello di annidamento, che è quanto lo schema usa oggi.

Nessun campo `required` è attualmente annidato: la correzione non cambia il comportamento visibile, chiude una trappola per le modifiche future. Va coperta da test proprio per questo.

## 6. UI: blocchi spiegati — `ordini-ui.js`

I pulsanti che aprono le due azioni consultano i predicati:

- **Presa in carico** (pulsante per tappa, `ordini-ui.js:115`): quando `!puoPrendereInCarico(o).ok`, il pulsante è `disabled` e accanto compare il `motivo` in testo muted.
- **Consegna a destino** (`ordini-ui.js:186`): la condizione attuale `STATI.indexOf(o.stato) >= STATI.indexOf('In trasporto')` è sostituita da `puoConsegnare(o)`. Il pulsante resta visibile ma `disabled`, con il `motivo` accanto, così l'utente capisce cosa manca invece di non trovare il comando.

Nessun `alert`: il motivo è inline, coerente con il pattern `.warn` già usato nel pannello Idoneità.

`changeStato(o, stato)` (`ordini-ui.js:220`) registra in timeline il nome dell'utente autenticato invece di `getSettings().operatore`. Il modulo ha già `currentUser` come variabile di modulo (`ordini-ui.js:9`, impostata da `setCurrentUser`) e la usa per `openPresa`/`openConsegna`: l'operatore diventa `currentUser?.nome || currentUser?.username || getSettings().operatore || ''`, con il fallback che preserva il comportamento quando l'utente non è disponibile.

## 7. Architettura

```
js/ordini.js       # MODIFY — puoPrendereInCarico, puoConsegnare (nuovi, puri);
                   #          applicaPresaInCarico e applicaConsegna rispettano i predicati;
                   #          applicaConsegna normalizza l'ordine
js/idoneita.js     # MODIFY — rimorchi; preavviso 30gg; bollo; rt_mancante; match EER esatto
js/validate.js     # MODIFY — ricorsione nei gruppi
js/ordini-ui.js    # MODIFY — anagrafiche() passa rimorchi; pulsanti disabilitati con motivo;
                   #          changeStato usa l'utente autenticato
test/ordini.test.js    # EXTEND — predicati, nessun salto di stato, consegna parziale
test/idoneita.test.js  # EXTEND — rimorchi, preavviso, bollo, RT, EER esatto
test/validate.test.js  # EXTEND — required e formato EER dentro i gruppi
```

Nessun cambiamento a `store.js`, agli schemi o a `data/demo.json`. Nessuna migrazione: i predicati leggono i dati esistenti e `normalizzaOrdine` copre le forme legacy.

## 8. Criteri di accettazione

1. Un ordine in `Bozza` non permette la presa in carico: pulsante disabilitato con motivo; `applicaPresaInCarico` invocata direttamente non modifica l'ordine.
2. Confermando la presa su un ordine `Confermato`, lo stato passa a `In trasporto` e la timeline contiene `Bozza`, `Confermato`, `In trasporto` senza buchi.
3. Un ordine portato manualmente a `In trasporto` senza alcuna presa confermata non permette la consegna: motivo `"Nessuna merce ritirata: manca la presa in carico"`.
4. Un ordine multitappa con una sola presa confermata permette la consegna.
5. Un ordine con rimorchio a revisione scaduta produce un avviso `critico`; con revisione entro 30 giorni, un `attenzione`. Lo stesso record compare nello Scadenzario: le due viste concordano.
6. Bollo scaduto del trattore produce `attenzione`, non `critico`.
7. Con nessun responsabile tecnico abilitato in anagrafica, l'ordine mostra `rt_mancante`.
8. Destinatario con autorizzazioni `"1501100 R13"` **non** risulta autorizzato al codice `150110`.
9. Un `required` dentro un gruppo dello schema blocca il salvataggio con messaggio `"Gruppo → Campo obbligatorio"`.
10. Avanzando lo stato come utente `admin`, la timeline riporta il nome dell'utente autenticato.
11. `node --test` verde, suite estesa.

## 9. Limiti noti dopo questo slice

- Le autorizzazioni del destinatario restano testo libero: si verifica il codice EER, non l'operazione R/D associata. Risoluzione prevista nello Slice 2.
- Le quantità restano testo libero, quindi nessun controllo di conformità può confrontare quantità stimate ed effettive. Slice 2.
- L'idoneità resta consultiva: nessun avviso, nemmeno `critico`, impedisce di confermare un ordine. Solo presa in carico e consegna hanno vincoli veri.
