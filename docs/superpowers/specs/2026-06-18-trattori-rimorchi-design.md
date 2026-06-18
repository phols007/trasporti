# Veicoli → Trattori / Rimorchi (Modulo E) — Design

> Spec di design. Data: 2026-06-18. Divide l'anagrafica Veicoli in due sezioni separate, Trattori (motrice) e Rimorchi, e lega all'ordine un trattore (obbligatorio) + un rimorchio (opzionale). Estende i Moduli #1/#2.

## 1. Scope e decisioni

- Due anagrafiche separate: **Trattori** (la motrice, ex Veicolo) e **Rimorchi**.
- L'ordine assegna **trattore (obbligatorio) + rimorchio (opzionale)**.
- **Migrazione**: i Veicoli esistenti diventano Trattori; gli ordini con `veicoloId` sono letti come `trattoreId` (alias retrocompat). Nessuna perdita dati.
- Scadenzario aggrega scadenze di Trattori + Rimorchi. Idoneità usa il trattore.

Fuori scope: FIR (#3), multi-tappa (B). Le scadenze del rimorchio non entrano nei controlli di idoneità (solo nello scadenzario).

## 2. Anagrafiche

### Trattore (`tr_trattori`) — invariato rispetto all'attuale Veicolo
| Campo | Tipo |
|-------|------|
| targa | text |
| rimorchio | (RIMOSSO — i rimorchi sono ora un'anagrafica a sé) |
| categoriaAlbo | select 1/2-bis/4/5/6 |
| tipiRifiutoTrasportabili | text |
| geoloc | checkbox |
| dotazioneADR | checkbox |
| portata | text |
| volume | text |
| scadenze | group { revisione, assicurazione, bollo, adr } (date) |

(È lo schema `veicoli` attuale, senza il campo testo `rimorchio`. `listColumns`: targa, categoriaAlbo, portata.)

### Rimorchio (`tr_rimorchi`) — nuovo
| Campo | Tipo |
|-------|------|
| targa | text |
| tipo | select: cassone scarrabile · cisterna · centinato · pianale · ribaltabile |
| portata | text |
| volume | text |
| dotazioneADR | checkbox |
| scadenze | group { revisione, assicurazione, bollo } (date) |

(`listColumns`: targa, tipo, portata.)

## 3. Store + migrazione

- `KEYS`: aggiungi `trattori: 'tr_trattori'`, `rimorchi: 'tr_rimorchi'`. Mantieni `veicoli: 'tr_veicoli'` (solo per la migrazione di lettura).
- **Migrazione una-tantum** (`migraVeicoli()` in store, chiamata al bootstrap): se `list('trattori')` è vuoto e `list('veicoli')` ha elementi, copia i record in `tr_trattori` (eliminando il campo `rimorchio` testo) e svuota/lascia `tr_veicoli`. Idempotente (non rifà se trattori già popolato).
- `trattori`/`rimorchi` usano il CRUD generico (`list/getById/save/remove`).

## 4. Schema + nav

- `schemas.js`: rinomina la chiave `veicoli` → `trattori` (stesso oggetto, label "Trattori", rimosso il campo `rimorchio`); aggiungi `rimorchi`.
- `app.js`: in `ENTITIES` sostituisci `'veicoli'` con `'trattori'` e aggiungi `'rimorchi'`. Aggiungi icone `trattori` e `rimorchi` in `icons.js` (line-icon). `ICON_NAME` aggiornato.

## 5. Ordine: trattore + rimorchio

- Record ordine: `veicoloId` → **`trattoreId`**; nuovo **`rimorchioId`** (opzionale). Lettura retrocompat ovunque: `const trId = o.trattoreId || o.veicoloId`.
- `ordini-ui.js` form: select **Trattore** (da `list('trattori')`, per targa) — sostituisce l'attuale select Veicolo; nuovo select **Rimorchio** (da `list('rimorchi')`, opzionale). Salva `trattoreId`/`rimorchioId`.
- Dettaglio/lista ordine: mostra targa trattore (+ targa rimorchio se presente).

## 6. Scadenzario (`getScadenze`)

`getScadenze` (in store) aggrega:
- **Trattori**: revisione, assicurazione, bollo, ADR (come oggi per veicoli).
- **Rimorchi**: revisione, assicurazione, bollo.
Fonte (`tipo`) etichettata "Trattore" / "Rimorchio". (Aggiorna i test di `getScadenze` che oggi usano `veicoli`.)

## 7. Idoneità (`getWarnings`)

- `anagrafiche.trattori` invece di `.veicoli`. Lookup del trattore: `trattori.find(t => t.id === (ordine.trattoreId || ordine.veicoloId))`.
- I check `veicolo_categoria`, `veicolo_scadenza`, `geoloc_cat5`, e `autista_adr` (che dipende dalla pericolosità, invariato) operano sul trattore.
- I `code` restano gli stessi (es. `veicolo_categoria`); i messaggi possono dire "trattore".
- `app.js` passa `{ azienda, trattori, personale, destinatari }` a `getWarnings`. (Aggiorna i test di idoneità che usano `veicoli`.)

## 8. Demo

`data/demo.json`:
- `tr_veicoli` → `tr_trattori` (t1/t2/t3 con gli stessi dati, senza `rimorchio` testo).
- aggiungi `tr_rimorchi` (1-2 rimorchi con scadenze, una vicina per popolare lo scadenzario).
- ordini: `veicoloId` → `trattoreId`; aggiungi `rimorchioId` a un ordine.

## 9. Criteri di completamento

- [ ] Anagrafiche Trattori e Rimorchi (sezioni nav separate) con CRUD.
- [ ] Migrazione: veicoli esistenti → trattori (una-tantum, idempotente), testata.
- [ ] `getScadenze` aggrega Trattori + Rimorchi (test aggiornati).
- [ ] `getWarnings` usa il trattore (lookup trattoreId||veicoloId); test aggiornati.
- [ ] Ordine: select Trattore + Rimorchio; salva trattoreId/rimorchioId; dettaglio mostra entrambi.
- [ ] Retrocompat: ordini con veicoloId si aprono e mostrano il trattore corretto.
- [ ] Demo con trattori + rimorchi; ordini aggiornati.
- [ ] `node --test` verde; verifica in browser (sezioni + ordine + scadenzario).
