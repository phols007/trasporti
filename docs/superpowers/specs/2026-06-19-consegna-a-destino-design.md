# Consegna a Destino — Chiusura Ciclo Ordine (Modulo H) — Design

> Spec di design. Data: 2026-06-19. Completa il ciclo dell'ordine di lavoro: dopo la presa in carico (In trasporto), la consegna a destino porta l'ordine a Concluso. Estende i Moduli #2/D2/B.

## 1. Scope

Aggiunge la **consegna a destino** all'ordine (livello ordine, un destinatario riceve l'intero carico): quantità accettate per riga, data/ora ed esito, note, conferma con firma del destinatario. Alla conferma l'ordine passa a **Concluso**.

Contesto: l'app è una **demo** (localStorage + JSON). Nessun backend. La consegna chiude il ciclo per mostrare il flusso completo al cliente; è anche la base per FIR/DDT futuri.

Fuori scope: generazione FIR/DDT, pre-fattura, backend.

## 2. Dato consegna (dentro l'ordine, livello ordine)

```js
ordine.consegna = {
  compilataDa,         // nome utente loggato
  ruoloCompilatore,    // 'autista' | 'ufficio'
  dataOraConsegna,     // ISO datetime, default ora
  esito,               // 'accettata' | 'parziale' | 'respinta'
  motivoEsito,         // richiesto se esito != 'accettata'
  righe: [ { rif, qtaAccettata } ],  // una voce per ogni riga di tutte le tappe; rif = codiceEER || descrizione
  note,
  confermata,          // boolean
  firmaDestinatario    // nome di chi riceve
}
```

Salvata dentro il record ordine; nessuna nuova key storage.

## 3. Logica (pura, testata) — `ordini.js`

`applicaConsegna(ordine, consegna, now = new Date()) → ordine`:
- imposta `ordine.consegna = consegna`;
- se `consegna.confermata` e lo stato dell'ordine è prima di 'Concluso' (indice < Concluso, stato noto), imposta `stato = 'Concluso'` e accoda alla timeline `{ stato:'Concluso', ts: now.toISOString(), operatore: consegna.firmaDestinatario || consegna.compilataDa }`;
- idempotente (riconferma non duplica l'evento); stato sconosciuto ignorato.

(Stesso pattern di `applicaPresaInCarico`, ma porta a Concluso.)

## 4. UI

### Form consegna — `consegna-ui.js`
`openConsegna(ordine, utente, onDone)`:
- compilatore precompilato dall'utente loggato (nome + ruolo).
- **Righe**: una per ogni riga di tutte le tappe (flatten `tappe[].righe`), con etichetta `codiceEER || descrizione` (+ qta stimata/ritirata read-only se presente) e campo **qta accettata**.
- **Data/ora consegna** (default ora), **esito** (select accettata/parziale/respinta), **motivo** (se ≠ accettata), **note**.
- **Conferma** (checkbox "Confermo la consegna") + **firma destinatario** (nome). Firma richiesta per confermare; motivo richiesto se esito ≠ accettata.
- **Salva bozza** (confermata=false, niente cambio stato) / **Conferma consegna** (valida → `applicaConsegna` → `save('ordini', o)` → onDone → ordine Concluso).

### Dettaglio ordine — `ordini-ui.js`
- Bottone **"Consegna a destino"** nel dettaglio, **abilitato da stato 'In trasporto' in poi** (per Bozza/Confermato è nascosto/disabilitato), per autista e ufficio → apre `openConsegna(o, currentUser, () => showDetail(o.id))`.
- Pannello **"Consegna"** (se `o.consegna` presente): esito (pill accettata verde / parziale giallo / respinta rosso), data/ora, righe con qta accettata, note, "ricevuta da <firma> (<ruolo>)".

## 5. Demo

`data/demo.json`: aggiungere una `consegna` confermata d'esempio a un ordine **Concluso** (es. o2) con qta accettate per riga ed esito "accettata", firma destinatario.

## 6. Architettura

```
js/
├── ordini.js     # MODIFY — applicaConsegna(ordine, consegna, now?) (puro, testato)
├── consegna-ui.js# NEW — form consegna a destino (openConsegna)
├── ordini-ui.js  # MODIFY — bottone "Consegna a destino" (da In trasporto) + pannello consegna nel dettaglio
data/demo.json    # MODIFY — consegna d'esempio su un ordine concluso
```

Riusa `currentUser` (già impostato in ordini-ui da `setCurrentUser`); passare l'utente a `openConsegna`. Pill esito riusano le classi esistenti (`pill-accettato` ≈; aggiungere `pill-accettata/parziale/respinta` se necessario).

## 7. Criteri di completamento

- [ ] `applicaConsegna` puro e testato (conferma→Concluso + timeline; idempotente; bozza non cambia stato; stato sconosciuto ignorato).
- [ ] Form consegna: righe (flatten tappe) con qta accettata, esito+motivo, note, conferma+firma destinatario; salva bozza e conferma.
- [ ] Conferma porta l'ordine a Concluso con evento timeline.
- [ ] Bottone "Consegna a destino" visibile solo da 'In trasporto'; autista e ufficio.
- [ ] Pannello consegna nel dettaglio.
- [ ] Demo con una consegna confermata.
- [ ] `node --test` verde; verifica in browser (consegna → Concluso).
