# Scheda Cliente: Popover + Dettaglio (Modulo #1.2) — Design

> Spec di design. Data: 2026-06-17. Aggiunge un popover rapido (hover) e una vista dettaglio (click) alla scheda Cliente. Estende il Modulo #1.

## 1. Scope

Nella lista **Clienti**:
- **hover** su una riga → piccolo popover con i dati chiave;
- **click** su una riga → vista **dettaglio** read-only (stile Laboratorio) con tutti i campi + azioni Modifica/Elimina.

Solo l'anagrafica Clienti. Il dettaglio è costruito in modo generico (schema-driven) così da poter essere esteso ad altre anagrafiche in futuro, ma in questa spec è cablato solo per Clienti.

Fuori scope: altre anagrafiche, ordini, modifiche ai dati cliente (la modifica resta nel form esistente).

## 2. Vista dettaglio (click)

Nuova funzione generica in `app.js`: `renderDetail(entity, record)` che rende i campi dello schema in sola lettura.

- Breadcrumb: `Anagrafiche / Clienti / <denominazione>`.
- Titolo: denominazione + (se presente) P.IVA come sottotitolo.
- Corpo: i campi dello schema in un pannello, etichetta + valore. Rendering per tipo:
  - `text` / `select` / `date` / `eer`: valore così com'è (vuoto → "—");
  - `checkbox`: "Sì" / "No";
  - `multiselect`: valori uniti da `, `;
  - `group`: sotto-pannello con i campi annidati.
- Azioni in fondo: **Modifica** (apre `renderForm(entity, record)`) e **Elimina** (conferma → `remove` → torna alla lista).
- Click su una riga della lista Clienti → `renderDetail('clienti', record)`.

I campi Cliente mostrati: denominazione, P.IVA/C.F., indirizzo, unità locali, contatti.

## 3. Popover (hover)

- Al `mouseenter` su una riga Clienti compare una piccola card (`mouseleave` la nasconde).
- Contenuto chiave: denominazione (bold), P.IVA/C.F., indirizzo, contatti.
- Posizionamento: assoluto, ancorato vicino alla riga (sotto/destra del cursore o della riga), non deve coprire i controlli; `z-index` sopra la tabella.
- Solo lettura, nessuna azione nel popover (le azioni stanno nel dettaglio/lista).
- Non deve interferire con il click (che apre il dettaglio).

## 4. Impatti UI (`app.js` + `style.css`)

- `renderList`: per l'entità `clienti`, le righe diventano cliccabili (classe `linkrow`, già stilizzata) e ricevono gli handler hover (popover) e click (dettaglio). Le altre anagrafiche restano invariate (bottoni Modifica/Elimina inline).
- `renderDetail`: nuova funzione generica schema-driven (read-only).
- `style.css`: stile `.popover` (card piccola arrotondata, ombra leggera, bordo sottile) e riuso classi pannello/`.summary` per il dettaglio.
- Coerenza visiva con il dettaglio ordine (stesso linguaggio: breadcrumb, titolo, pannelli arrotondati).

## 5. Criteri di completamento

- [ ] Hover su riga Cliente → popover con denominazione, P.IVA, indirizzo, contatti; scompare all'uscita.
- [ ] Click su riga Cliente → dettaglio read-only con tutti i campi + Modifica/Elimina.
- [ ] Modifica apre il form esistente; Elimina chiede conferma e torna alla lista.
- [ ] `renderDetail` generico (schema-driven), cablato solo per Clienti.
- [ ] Nessuna regressione su altre anagrafiche, scadenzario, ordini.
- [ ] App offline ok; nessun nuovo test logico necessario (cambiamento solo UI) — verifica in browser.
