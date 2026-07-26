# Scarto Quantità (Modulo L) — Design

> Spec di design. Data: 2026-07-26. Mostra la differenza fra quantità stimata, effettivamente ritirata e accettata a destino. Reso possibile dallo Slice K (quantità tipizzate): finché erano testo libero non c'era niente da sottrarre.

## 1. Scope

Il ciclo di un ordine rileva la stessa quantità tre volte:

| Fase | Dove | Confronto |
|------|------|-----------|
| Stima in ordine | `righe[].qta` | riferimento iniziale |
| Ritiro | `presaInCarico.righe[].qta` | contro la stima |
| Accettazione a destino | `consegna.righe[].qta` | contro il ritirato |

Lo scarto è informazione operativa e legalmente rilevante: il FIR prevede l'indicazione «peso da verificarsi a destino», e una differenza fra ritirato e accettato è il presupposto di un'accettazione parziale o di un respingimento.

Fuori scope: soglie di tolleranza, blocchi, conversioni fra unità, ricalcoli automatici degli esiti.

## 2. Decisioni

- **Nessuna soglia di tolleranza.** Una differenza fra pesato alla partenza e pesato all'arrivo è normale e non esiste una soglia legale universale: inventarne una darebbe un falso segnale di allarme. Lo scarto viene quindi mostrato in modo neutro, come informazione.
- **Le unità incompatibili sono invece un errore** e vanno segnalate: una stima in kg con un ritiro in litri è un dato sbagliato, non una tolleranza. Unico caso evidenziato.
- **Visibile dove nasce e dove si rilegge**: in tempo reale nei form di presa e consegna mentre si digita, e nel dettaglio dell'ordine quando si rivede la pratica.
- **Nessun avviso in Idoneità.** L'idoneità valuta la conformità *prima* del trasporto; lo scarto è un rilievo successivo. Mescolarli confonderebbe i due significati.

## 3. Logica (pura, testata)

### 3.1 `js/quantita.js` — due funzioni nuove

```js
export function scartoQta(riferimento, rilevata) → null | { incompatibile: true } | { differenza, percentuale, unita }
export function formattaScarto(scarto) → string
```

`scartoQta(riferimento, rilevata)`:

| Caso | Risultato |
|------|-----------|
| Uno dei due valori manca | `null` (niente da confrontare) |
| Unità diverse e entrambe valorizzate | `{ incompatibile: true }` |
| Unità uguali (o entrambe vuote) | `{ differenza, percentuale, unita }` |

`differenza` = `rilevata.valore - riferimento.valore`, arrotondata a 3 decimali per evitare artefatti in virgola mobile. `percentuale` = `differenza / riferimento.valore * 100`, arrotondata a 1 decimale; è `null` se il riferimento è `0`, per non dividere per zero.

`formattaScarto(scarto)`:

| Input | Output |
|-------|--------|
| `null` | `''` (stringa vuota: niente da mostrare) |
| `{ incompatibile: true }` | `'unità non confrontabili'` |
| differenza `0` | `'nessuno scarto'` |
| `{ differenza: 5, percentuale: 2.5, unita: 'kg' }` | `'+5 kg (+2,5%)'` |
| `{ differenza: -5, percentuale: -2.5, unita: 'kg' }` | `'-5 kg (-2,5%)'` |
| percentuale `null` | `'+5 kg'` |

Numeri in stile italiano (virgola decimale), coerenti con `formattaQta`.

### 3.2 `js/ordini.js` — una funzione nuova

```js
export function qtaRitirateFlat(ordine) → Array<{ valore, unita } | null>
```

Le righe della consegna sono una lista piatta su tutte le tappe (`ordine.tappe.flatMap(t => t.righe)`), mentre le quantità ritirate stanno dentro ogni tappa in `presaInCarico.righe[]`, allineate per indice alle righe di quella tappa. Per confrontare consegna e ritiro serve la stessa lista piatta delle quantità ritirate, nello stesso ordine.

Ritorna un elemento per ogni riga della lista piatta: la quantità ritirata quando la presa esiste, `null` quando quella tappa non ha una presa in carico. Chiama `normalizzaOrdine` per gestire gli ordini legacy.

## 4. Interfaccia

| Vista | Cosa compare |
|-------|--------------|
| **Presa in carico** (`presa-ui.js`) | Sotto ogni campo quantità, lo scarto rispetto alla stima, aggiornato mentre si digita |
| **Consegna a destino** (`consegna-ui.js`) | Sotto ogni campo, lo scarto rispetto alla quantità ritirata, aggiornato mentre si digita |
| **Dettaglio ordine** (`ordini-ui.js`) | Nella tabella righe di ogni tappa, una colonna `Ritirata` con la quantità e lo scarto quando la presa è compilata |

Stile: testo piccolo e muted (`.qta-scarto`), come le altre annotazioni. Le unità incompatibili usano il colore di errore già in uso (`--rosso`), unico caso evidenziato.

## 5. Architettura

```
js/quantita.js       # MODIFY — scartoQta, formattaScarto
js/ordini.js         # MODIFY — qtaRitirateFlat
js/presa-ui.js       # MODIFY — scarto live sotto ogni quantità
js/consegna-ui.js    # MODIFY — scarto live sotto ogni quantità
js/ordini-ui.js      # MODIFY — colonna Ritirata nel dettaglio
style.css            # MODIFY — .qta-scarto
test/quantita.test.js # EXTEND
test/ordini.test.js   # EXTEND
```

Nessun campo nuovo, nessun dato nuovo salvato: lo scarto è sempre calcolato al momento. Se una quantità cambia, lo scarto si aggiorna da sé senza rischio di valori memorizzati e diventati incoerenti.

## 6. Criteri di accettazione

1. `scartoQta({valore:200,unita:'kg'}, {valore:205,unita:'kg'})` dà `differenza: 5` e `percentuale: 2.5`.
2. `scartoQta({valore:200,unita:'kg'}, {valore:5,unita:'l'})` dà `{ incompatibile: true }`.
3. `scartoQta({valore:null,unita:'kg'}, {valore:5,unita:'kg'})` dà `null`.
4. `scartoQta({valore:0,unita:'kg'}, {valore:5,unita:'kg'})` dà `percentuale: null` e nessuna divisione per zero.
5. `formattaScarto` di una differenza di 5 kg su 200 dà `'+5 kg (+2,5%)'`; di `-5` dà `'-5 kg (-2,5%)'`; di `0` dà `'nessuno scarto'`; di `null` dà `''`.
6. `qtaRitirateFlat` su un ordine a due tappe, con presa solo sulla prima, ritorna la quantità ritirata al primo indice e `null` al secondo.
7. Nel form di presa in carico, digitando 205 su una stima di 200 kg compare `+5 kg (+2,5%)` senza ricaricare la pagina.
8. Nel form di consegna, digitando 195 su un ritirato di 205 kg compare `-10 kg (-4,9%)`.
9. Selezionando un'unità diversa da quella di riferimento compare `unità non confrontabili` in rosso.
10. Nel dettaglio di OL-0001 la riga 150110 mostra la quantità ritirata `205 kg` con scarto `+5 kg (+2,5%)`.
11. `node --test` verde.

## 7. Limiti noti

- Nessuna conversione fra unità: 1 t e 1000 kg restano non confrontabili. Serve solo se in futuro si sommeranno quantità di unità diverse.
- Lo scarto non modifica automaticamente l'esito della presa o della consegna: resta una scelta dell'operatore.
- Le righe merce degli ordini di categoria `trasporto` (peso e volume come testo libero) non hanno scarto, coerentemente con lo Slice K.
