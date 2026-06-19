# Anagrafica Trasporti — Tipologie (Modulo G) — Design

> Spec di design. Data: 2026-06-19. Aggiunge il catalogo delle **tipologie di trasporto** in una sezione "Trasporti" con due macro-categorie (Rifiuti, Trasporti); le tipologie alimentano un riferimento opzionale nell'ordine di lavoro.

## 1. Scope e decisioni

- Nuova anagrafica **tipologie** (catalogo dei servizi che l'azienda può fare).
- La sezione nav **Trasporti** contiene **due macro-categorie**: **Rifiuti** e **Trasporti**, ciascuna mostra le tipologie di quella categoria. (È solo un filtro di presentazione sulla stessa anagrafica `tipologie`.)
- L'ordine di lavoro acquisisce un campo **`tipologiaId`** opzionale (select dalle tipologie `attivo`), come riferimento. **Nessun preset automatico** (categoria/tariffa dell'ordine restano indipendenti).

Fuori scope: preset automatici da tipologia, DDT/pre-fattura.

## 2. Anagrafica `tipologie`

Storage `tr_tipologie`. Schema (renderer CRUD generico esistente):

| Campo | Tipo | Note |
|-------|------|------|
| nome | text (required) | es. "Trasporto rifiuti speciali", "Merci pallettizzate" |
| categoria | select | `rifiuti` / `trasporto` (allineata ai valori categoria ordine) |
| descrizione | text | |
| tariffaBase | text | |
| modalita | select | a viaggio / a km / a peso |
| requisiti | text | es. ADR, cat. Albo minima, dotazioni |
| attivo | checkbox | solo le attive compaiono nella select ordine |

`listColumns`: nome · tariffaBase. (La categoria è implicita dalla lista filtrata.)

## 3. Navigazione

- Nuova **cartella "Trasporti"** in sidebar (stesso pattern collassabile delle altre, `appendFolder`), con due voci:
  - **Rifiuti** → tipologie con `categoria==='rifiuti'`.
  - **Trasporti** → tipologie con `categoria==='trasporto'`.
- Ogni voce mostra una **lista filtrata** delle tipologie di quella categoria, con "+ Nuovo" che crea una tipologia **preimpostata** a quella categoria. Modifica/Elimina come le altre anagrafiche.
- La cartella sta nell'area anagrafiche (permesso `'anagrafiche'`).

Implementazione: una funzione `renderTipologie(categoria)` (in `app.js`) che riusa la tabella/azioni standard ma filtra `list('tipologie')` per categoria e, su "+ Nuovo", apre `renderForm('tipologie', { categoria })` (categoria preimpostata). Modifica usa `renderForm('tipologie', record)`.

## 4. Collegamento all'ordine di lavoro

- `ordine.tipologiaId` (opzionale). Nel **form ordine** (`ordini-ui.js`, entrambe le categorie): select **"Tipologia"** dalle tipologie `attivo`, etichetta `nome (categoria)`. Nel **dettaglio**: riga "Tipologia: <nome>" (— se assente).
- Nessun effetto automatico su categoria/tariffa dell'ordine (solo riferimento).

## 5. Demo

`data/demo.json`: `tr_tipologie` con 3-4 tipologie d'esempio (alcune `rifiuti`, alcune `trasporto`, `attivo: true`); aggiungere `tipologiaId` di riferimento a un paio di ordini.

## 6. Architettura

- `js/schemas.js`: aggiungi schema `tipologie`.
- `js/app.js`: cartella nav "Trasporti" (due voci) + `renderTipologie(categoria)` + icona.
- `js/ordini-ui.js`: select Tipologia nel form ordine + riga nel dettaglio.
- `data/demo.json`: tipologie + riferimenti.
- Nessuna logica pura nuova; renderer CRUD/form riusato.

## 7. Criteri di completamento

- [ ] Anagrafica `tipologie` con i campi indicati; CRUD funzionante.
- [ ] Cartella nav **Trasporti** con voci **Rifiuti** e **Trasporti**, liste filtrate per categoria; "+ Nuovo" preimposta la categoria.
- [ ] Ordine: select **Tipologia** (solo attive) nel form; riga nel dettaglio; salvata come `tipologiaId`.
- [ ] Demo con tipologie + qualche ordine collegato.
- [ ] `node --test` verde; verifica in browser (catalogo + select ordine).
