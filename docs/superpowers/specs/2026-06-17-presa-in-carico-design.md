# Presa in Carico Autista (Modulo D2) — Design

> Spec di design. Data: 2026-06-17. L'autista (o, in fallback, l'ufficio) compila la presa in carico della merce al ritiro; interagisce con l'ordine di lavoro (Modulo #2) e il suo stato. Login/account (D1) rinviati: qui si usa un selettore autista.

## 1. Scope e decisioni

- Nuova sezione di menu **Autisti**, separata da Anagrafiche. Mostra gli ordini dell'autista selezionato, filtrabili per stato.
- L'autista è scelto con un **selettore "Sei: [autista]"** (lista Personale con ruolo *autista*); memorizzato in `settings.autistaCorrente`. (Gli account/login arriveranno con D1.)
- L'autista, sull'ordine, compila la **presa in carico**: quantità effettive per riga, data/ora ed esito del ritiro, note, conferma con firma. Alla conferma l'ordine passa a **In trasporto** con evento in timeline.
- **Fallback ufficio**: dal dettaglio ordine (sezione Ordini) lo stesso form è apribile dall'amministrazione (`ruoloCompilatore='ufficio'`).
- L'app è già interamente offline (localStorage); nessuna rete richiesta.

Fuori scope: account/login/ruoli (D1), generazione FIR (Modulo #3), multi-tappa (B — quando arriverà, la presa in carico diventerà per tappa).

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

## 3. Sezione Autisti

- Gruppo nav **Autisti** in sidebar (icona dedicata), separato da Anagrafiche/Ordini.
- In cima: selettore **"Sei:"** popolato da `list('personale').filter(p => p.ruolo === 'autista')`. La scelta è salvata in `settings.autistaCorrente` (id personale) e ripristinata all'avvio.
- Sotto: tabella ordini con `autistaId === settings.autistaCorrente`, colonne Numero · Cliente · Data trasporto · Stato (pill) · Presa in carico (✓ se `confermata`). Filtro per stato (Tutti / Confermato / In trasporto / Concluso).
- Click su un ordine → **vista Presa in carico** (form, §4).
- Se nessun autista selezionato: messaggio "Seleziona l'autista".

## 4. Form presa in carico

Riusabile (modulo `presa-ui.js`), aperto dalla sezione Autisti e dal dettaglio ordine.

Campi:
- **Compilata da** / ruolo: precompilato (autista selezionato → ruolo autista; da ufficio → operatore corrente, ruolo ufficio). Read-only.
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

- Nel **dettaglio ordine** (`ordini-ui.js`): bottone **"Presa in carico"** che apre il form (ruoloCompilatore='ufficio', compilataDa = `getSettings().operatore`).
- Pannello **"Presa in carico"** (se presente): esito (pill colorata: accettato verde, parziale giallo, rifiutato rosso), data/ora, righe con qtà effettiva vs stimata, note, e "compilata da X (autista/ufficio)".

## 6. Architettura

```
js/
├── ordini.js       # MODIFY — applicaPresaInCarico(ordine, presa) (puro, testato)
├── presa-ui.js     # NEW — form presa in carico (riusato da Autisti e da dettaglio ordine)
├── autisti-ui.js   # NEW — sezione Autisti (selettore + lista ordini)
├── ordini-ui.js    # MODIFY — bottone "Presa in carico" + pannello presa nel dettaglio
└── app.js          # MODIFY — gruppo nav Autisti + selectAutisti delega
```

`store`: usa `getSettings/saveSettings` per `autistaCorrente`. La presa è dentro l'ordine.

## 7. Demo

`data/demo.json`: aggiungere a un ordine "In trasporto" o "Concluso" un `presaInCarico` confermato d'esempio (esito accettato, righe con qtà effettive, firma autista) per mostrare il pannello.

## 8. Criteri di completamento

- [ ] `applicaPresaInCarico` puro e testato (conferma→stato In trasporto + timeline; idempotente; bozza non cambia stato).
- [ ] Sezione Autisti: selettore autista persistito, lista ordini filtrata per autista + stato, colonna presa in carico.
- [ ] Form presa in carico: righe con qtà effettiva, esito+motivo, note, conferma+firma; salva bozza e conferma.
- [ ] Conferma porta l'ordine a "In trasporto" con evento timeline.
- [ ] Fallback ufficio dal dettaglio ordine apre lo stesso form (ruolo ufficio).
- [ ] Pannello presa in carico nel dettaglio ordine.
- [ ] Demo con una presa in carico d'esempio.
- [ ] `node --test` verde; verifica in browser (sezione Autisti + form + pannello).
