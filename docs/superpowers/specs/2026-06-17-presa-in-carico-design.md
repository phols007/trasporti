# Presa in Carico Autista (Modulo D2) — Design

> Spec di design. Data: 2026-06-17 (rivista 2026-06-18 per integrare D1/login). L'autista (o, in fallback, l'ufficio) compila la presa in carico della merce al ritiro; interagisce con l'ordine di lavoro (Modulo #2) e il suo stato. **D1 (login/ruoli) è implementato**: l'autista è identificato dal login, non da un selettore.

## 1. Scope e decisioni

- L'autista loggato (ruolo `autista`) compila la presa in carico dalla sezione **I miei ordini** (già introdotta da D1): apre uno dei suoi ordini → form presa in carico.
- L'autista è identificato dall'utente loggato: `activeUser.autistaId` (id Personale) e `activeUser.nome`. Nessun selettore "Sei:".
- L'autista compila: quantità effettive per riga, data/ora ed esito del ritiro, note, conferma con firma. Alla conferma l'ordine passa a **In trasporto** con evento in timeline (operatore = nome utente loggato).
- **Fallback ufficio**: dal dettaglio ordine (sezione Ordini, ruoli admin/ufficio) lo stesso form è apribile (`ruoloCompilatore='ufficio'`, `compilataDa = activeUser.nome`).
- L'app è già interamente offline (localStorage); nessuna rete richiesta.

Fuori scope: generazione FIR (Modulo #3), multi-tappa (B — quando arriverà, la presa in carico diventerà per tappa).

## 2. Dato presa in carico (dentro l'ordine)

```js
ordine.presaInCarico = {
  compilataDa,         // nome di chi compila (autista o operatore ufficio)
  ruoloCompilatore,    // 'autista' | 'ufficio'
  dataOraRitiro,       // ISO datetime effettiva (default: ora di compilazione)
  esito,               // 'accettato' | 'parziale' | 'rifiutato'
  motivoEsito,         // stringa, richiesta se esito != 'accettato'
  note,                // note di ritiro
  righe: [ { codiceEER, qtaEffettiva } ],  // una voce per riga ordine, allineata per indice
  confermata,          // boolean
  firmaAutista         // nome digitato in conferma
}
```

La presa in carico è salvata **dentro** il record ordine (`save('ordini', o)`); nessuna nuova key di storage.

## 3. Accesso autista (sezione "I miei ordini")

- L'autista usa la sezione **I miei ordini** già esistente (D1), che mostra `list('ordini').filter(o => o.autistaId === activeUser.autistaId)`.
- La lista aggiunge una colonna **Presa in carico** (✓ se `presaInCarico.confermata`). Click su un ordine → **vista Presa in carico** (form, §4).
- Nessun selettore autista (l'identità viene dal login). Nessuna nuova voce di menu: la sezione è quella di D1.

## 4. Form presa in carico

Riusabile (modulo `presa-ui.js`), aperto da **I miei ordini** (autista) e dal **dettaglio ordine** (ufficio).

Campi:
- **Compilata da** / ruolo: precompilato dall'utente loggato (`activeUser.nome` + `activeUser.ruolo`: autista o ufficio/admin → `ruoloCompilatore` 'autista' o 'ufficio'). Read-only.
- **Data/ora ritiro**: datetime, default ora corrente.
- **Esito**: select `accettato | parziale | rifiutato`.
- **Motivo**: testo, mostrato/obbligatorio se esito ≠ accettato.
- **Righe** (una per riga dell'ordine): mostra EER + descrizione + qtà stimata (read-only) e un campo **qtà effettiva**.
- **Note ritiro**: testo.
- **Conferma**: checkbox "Confermo la presa in carico" + **firma** (nome). La firma è richiesta se confermata.

Azioni:
- **Salva bozza**: salva `presaInCarico` con `confermata=false`; l'ordine NON cambia stato. Permette di riprendere.
- **Conferma presa in carico**: valida (motivo se esito≠accettato; firma presente); salva `presaInCarico` con `confermata=true`; imposta `ordine.stato='In trasporto'` e aggiunge alla timeline `{ stato:'In trasporto', ts, operatore: firmaAutista || compilataDa }` (solo se non già in/oltre quello stato). Poi mostra il dettaglio.

Logica pura testabile in `ordini.js`: `applicaPresaInCarico(ordine, presa) → ordine` che, se `presa.confermata`, imposta stato e accoda l'evento timeline in modo idempotente (non duplica se già "In trasporto"/"Concluso").

## 5. Fallback ufficio + visualizzazione (dettaglio ordine)

- Nel **dettaglio ordine** (`ordini-ui.js`): bottone **"Presa in carico"** che apre il form (ruoloCompilatore='ufficio', compilataDa = utente loggato).
- Pannello **"Presa in carico"** (se presente): esito (pill colorata: accettato verde, parziale giallo, rifiutato rosso), data/ora, righe con qtà effettiva vs stimata, note, e "compilata da X (autista/ufficio)".

## 6. Architettura

```
js/
├── ordini.js       # MODIFY — applicaPresaInCarico(ordine, presa) (puro, testato)
├── presa-ui.js     # NEW — form presa in carico (riusato da I miei ordini e dal dettaglio ordine)
├── ordini-ui.js    # MODIFY — colonna/click presa in "I miei ordini"; bottone + pannello presa nel dettaglio
└── app.js          # MODIFY — espone l'utente loggato a presa-ui (compilataDa/ruolo); apertura form presa
```

La presa è salvata dentro l'ordine. L'identità (`compilataDa`, `ruoloCompilatore`) viene dall'utente loggato (D1), non da settings.

## 7. Demo

`data/demo.json`: aggiungere a un ordine "In trasporto" o "Concluso" un `presaInCarico` confermato d'esempio (esito accettato, righe con qtà effettive, firma autista) per mostrare il pannello.

## 8. Criteri di completamento

- [ ] `applicaPresaInCarico` puro e testato (conferma→stato In trasporto + timeline; idempotente; bozza non cambia stato).
- [ ] "I miei ordini" (autista): colonna Presa in carico; click ordine → form presa.
- [ ] Form presa in carico: compilatore da login, righe con qtà effettiva, esito+motivo, note, conferma+firma; salva bozza e conferma.
- [ ] Conferma porta l'ordine a "In trasporto" con evento timeline (operatore = utente loggato).
- [ ] Fallback ufficio dal dettaglio ordine apre lo stesso form (ruolo ufficio).
- [ ] Pannello presa in carico nel dettaglio ordine.
- [ ] Demo con una presa in carico d'esempio.
- [ ] `node --test` verde; verifica in browser (login autista → presa + pannello nel dettaglio).
