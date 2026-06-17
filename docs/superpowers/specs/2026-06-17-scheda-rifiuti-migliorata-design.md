# Scheda Rifiuti Migliorata (Modulo #1.1) — Design

> Spec di design. Data: 2026-06-17. Migliorie alla scheda anagrafica Rifiuti dell'app trasporto rifiuti. Estende il Modulo #1.

## 1. Scope

Quattro migliorie alla scheda Rifiuti, tutte sul renderer data-driven esistente (`schemas.js` + form generico in `app.js`):

1. Auto-pericoloso dal catalogo EER + validazione campi.
2. HP a selezione multipla.
3. Campi di caratterizzazione (gruppo nuovo).
4. UX: raggruppamento campi.

Fuori scope: modifiche a veicoli/personale/clienti/destinatari, ordini, FIR.

## 2. Auto-pericoloso + validazione

- **Pericoloso derivato e read-only.** Il campo `pericoloso` non è più una spunta libera: è valorizzato dal catalogo EER quando si seleziona/compila il `codiceEER` (`*` nel catalogo → pericoloso true). Schema: il campo `pericoloso` riceve `readonly: true`; il renderer lo disabilita; `applyEer` (in `app.js`) lo imposta. In modifica riflette il valore salvato.
- **Validazione al salvataggio.** Nuovo modulo puro `js/validate.js`: `validate(schema, record) → [{ key, msg }]`. Regole derivate dallo schema:
  - campo con `required: true` → errore se vuoto;
  - campo `type: 'eer'` → errore se il valore non è esattamente 6 cifre (`/^\d{6}$/`).
  - Per Rifiuti: `codiceEER` (eer, required) e `descrizione` (required).
- Il form mostra gli errori (lista sotto il campo o in cima) e **blocca il salvataggio** finché ci sono errori. Questo recupera la validazione deferita dal Modulo #1; vale per qualsiasi schema con `required`.

## 3. HP multi-selezione

- Nuovo tipo campo `multiselect` nel renderer: gruppo di checkbox con etichette dalle `options`. Valore salvato come **array** di stringhe selezionate.
- `hp` passa da `select` a `multiselect`. Un rifiuto può avere più HP (es. `["HP4 - Irritante", "HP14 - Ecotossico"]`).
- `readForm`/`readControl` gestiscono `multiselect` (raccolgono i checkbox spuntati). Lista/dettaglio mostrano i valori uniti da `, `.
- Opzioni HP: le 15 già definite (HP1…HP15 con descrizione, univoche).

## 4. Campi caratterizzazione

Nuovo gruppo (`type: 'group'`) `caratterizzazione` nello schema Rifiuti, salvato come oggetto annidato `rifiuto.caratterizzazione`:

| Campo | Tipo | Note |
|-------|------|------|
| provenienza | text | processo/attività di origine |
| unitaMisura | select | kg · t · l · mc · n. colli |
| dataAnalisi | date | data rapporto di prova |
| nRapporto | text | numero rapporto di prova/analisi |
| aSpecchio | checkbox | voce "a specchio" (richiede caratterizzazione) |

Il campo testo `schedaAnalisi` esistente viene assorbito in questo gruppo come nota libera (`note`), oppure mantenuto: si mantiene `schedaAnalisi` top-level per non rompere dati esistenti, e si aggiunge il gruppo `caratterizzazione`.

## 5. UX / raggruppamento

I campi Rifiuti restano con le chiavi core top-level (per non rompere `listColumns` e i dati esistenti: `codiceEER`, `descrizione`, `pericoloso`, `statoFisico`, `hp`, `schedaAnalisi`, `operazioneRD`), più due gruppi annidati: `caratterizzazione` (nuovo) e `adr` (esistente). L'ordine di rendering raggruppa visivamente: prima i campi identificativi, poi *Caratterizzazione*, poi *ADR*. Nessun campo core spostato dentro un gruppo (evita rotture).

## 6. Impatti renderer (`app.js`)

- `fieldNode`: gestire `multiselect` (checkbox group) e l'attributo `readonly` (disabilita input).
- `readForm`/`readControl`: leggere `multiselect` come array.
- `applyEer`: oltre a descrizione/pericoloso, lasciare `pericoloso` coerente col catalogo (già fatto) e renderlo non modificabile.
- submit: chiamare `validate(schema, data)`; se errori, mostrarli e non salvare.

## 7. Dati esistenti / demo

- Rifiuti demo: `hp` diventa array (es. `["HP14 - Ecotossico"]`); aggiungere `caratterizzazione` opzionale. Record vecchi con `hp` stringa: il renderer multiselect tratta valore non-array come selezione singola (compatibilità in lettura).
- `pericoloso` già presente nei demo; resta, ora derivato in form ma il valore salvato non cambia.

## 8. Criteri di completamento

- [ ] `validate.js` puro, testato (required vuoto, EER non-6-cifre, caso valido).
- [ ] `pericoloso` read-only e derivato dall'EER; non modificabile a mano.
- [ ] Salvataggio bloccato con errori; messaggi mostrati.
- [ ] `hp` multiselect: selezione multipla, salvata come array, mostrata unita.
- [ ] Gruppo `caratterizzazione` con i 5 campi; salvato annidato.
- [ ] Form raggruppato (Identificazione / Caratterizzazione / ADR), nessuna regressione su lista/scadenzario/altri form.
- [ ] `node --test` verde; app offline ok.
