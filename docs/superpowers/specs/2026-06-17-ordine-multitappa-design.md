# Ordine Multi-tappa (Modulo #2.1) — Design

> Spec di design. Data: 2026-06-17 (rivista 2026-06-18 per presa-in-carico per-tappa e coerenza con E trattore/rimorchio). Evolve l'ordine di lavoro (Modulo #2) verso la raccolta da più punti in un unico giro (microraccolta / trasporto multiplo, rif. art. 193).

## 1. Scope

Un ordine può raccogliere rifiuti da **più tappe** (punti/produttori) in un solo giro. Ogni tappa ha il proprio produttore, punto di ritiro, righe rifiuto **e presa in carico**. Destinatario, trattore/rimorchio, autista, data trasporto e stato/timeline restano a livello ordine.

Fuori scope: generazione FIR per tappa (Modulo #3), registro C/S, RENTRI.

## 2. Modello ordine (modifica)

I campi a livello ordine `cliente`, `puntoRitiro`, `righe`, `presaInCarico` vengono **sostituiti** da `tappe[]` (ogni tappa porta i suoi). Il trattore/rimorchio (modulo E) restano a livello ordine.

```js
{
  id, numero, stato, dataCreazione,
  destinatario: { rifId, denominazione },
  trattoreId, rimorchioId, autistaId, dataOraTrasporto, note,  // (E) trattore+rimorchio
  tappe: [
    {
      cliente: { rifId, denominazione },
      punto,            // indirizzo di ritiro della tappa
      note,             // note di tappa
      righe: [ { source, rifiutoId?, codiceEER, descrizione, pericoloso, statoFisico, adr, qtaStimata, colli, imballaggio } ],
      presaInCarico?: { compilataDa, ruoloCompilatore, dataOraRitiro, esito, motivoEsito, note, righe:[{codiceEER,qtaEffettiva}], confermata, firmaAutista }  // D2, ora per tappa
    }
  ],
  timeline: [ { stato, ts, operatore } ]
}
```

## 3. Retrocompatibilità

Gli ordini esistenti hanno `cliente`/`puntoRitiro`/`righe`/`presaInCarico` a livello ordine (Moduli #2/D2). Helper puro `normalizzaOrdine(ordine) → ordine`:
- se `ordine.tappe` manca ma esiste `ordine.righe`, costruisce una tappa singola `{ cliente: ordine.cliente||{}, punto: ordine.puntoRitiro||'', note:'', righe: ordine.righe, presaInCarico: ordine.presaInCarico }` e la espone in `tappe`.
- idempotente se `tappe` già presente.
Lista, dettaglio, idoneità e presa chiamano `normalizzaOrdine` in lettura → nessuna migrazione distruttiva. Il demo viene riscritto in forma multi-tappa.

## 4. Logica (moduli puri)

- `ordini.js`:
  - `summary(ordine)` → `{ tappe, tipologie, colli }` calcolato su tutte le `tappe[].righe` (tipologie = somma righe; colli = somma colli); `tappe` = numero tappe. Opera su ordine normalizzato.
  - `isADR(ordine)` → true se una qualsiasi riga di una qualsiasi tappa è pericolosa o ha dati ADR.
  - `nextNumero`, `STATI`, `nextStato`, `prevStato` invariati.
- `idoneita.js`: `getWarnings` itera su tutte le `tappe[].righe`:
  - `hasPericoloso`/`adr` valutati sull'unione delle righe di tutte le tappe;
  - `destinatario_eer`: confronta gli EER di tutte le righe (di tutte le tappe) con le autorizzazioni del destinatario;
  - gli altri check (Albo, RENTRI, trattore, autista, geoloc, consulente) restano a livello ordine (il trattore via `trattoreId||veicoloId`, modulo E).

## 4b. Presa in carico per tappa (D2 → per-tappa)

- Ogni tappa ha la propria `presaInCarico` (stessa forma di D2). L'autista, su un ordine, compila la presa **tappa per tappa**.
- `applicaPresaInCarico(ordine, tappaIndex, presa, now?)` (sostituisce la versione D2 a livello ordine): imposta `ordine.tappe[tappaIndex].presaInCarico = presa`; se `presa.confermata` e l'ordine è prima di "In trasporto", porta l'ordine a "In trasporto" + evento timeline (operatore = firma/compilataDa). Idempotente (la conferma di una seconda tappa non riaggiunge l'evento). In pratica: **la prima tappa confermata avvia il trasporto**.
- Una tappa è "presa" quando `presaInCarico.confermata`. Il dettaglio mostra quante tappe sono state prese (es. "2/3").

## 5. UI (`ordini-ui.js` + `presa-ui.js`)

- **Form**: sezione *Tappe* con bottone "+ Aggiungi tappa". Ogni tappa è un blocco: cliente (select da anagrafica Clienti) + punto (indirizzo) + note + righe (aggiungi da anagrafica/EER come ora) + "Rimuovi tappa". Pannello idoneità live su tutte le tappe. Almeno una tappa per salvare.
- **Presa (autista)**: dal dettaglio della tappa (in "I miei ordini" → ordine → ogni tappa ha un bottone "Presa in carico"), `presa-ui.openPresa(ordine, tappaIndex, utente, onDone)` apre il form per quella tappa (righe della tappa). Fallback ufficio idem dal dettaglio ordine.
- **Dettaglio** (stile Laboratorio): riepilogo *n. tappe · tipologie · colli · prese X/N*; **un pannello per tappa** (produttore + punto + tabella righe + stato presa + bottone Presa); pannello idoneità (aggregato); timeline a livello ordine + bottoni stato/elimina invariati.
- **Lista ordini**: colonna "Cliente" → mostra il primo produttore + "(+N)" se più tappe; colonna "Tappe" (numero); resto invariato.

## 6. Demo

`data/demo.json`: ordini riscritti in forma multi-tappa. Almeno un ordine con 2 tappe (due produttori diversi, ciascuno con righe) per mostrare la funzione; gli altri con tappa singola.

## 7. Criteri di completamento

- [ ] `normalizzaOrdine` puro e testato (ordine vecchio cliente/righe/presaInCarico→1 tappa; multi-tappa invariato).
- [ ] `summary`/`isADR` operano su tappe; `idoneita` itera tappe; tutti testati.
- [ ] `applicaPresaInCarico(ordine, tappaIndex, presa, now?)` per-tappa: prima tappa confermata → ordine In trasporto + timeline; idempotente; testato.
- [ ] Form con tappe multiple (aggiungi/rimuovi tappa, righe per tappa), idoneità live aggregata, salvataggio con ≥1 tappa.
- [ ] Presa in carico per tappa (autista + fallback ufficio); dettaglio mostra stato presa per tappa + conteggio prese X/N.
- [ ] Dettaglio con un pannello per tappa + riepilogo n. tappe; timeline/stati invariati.
- [ ] Lista mostra produttore principale + conteggio tappe.
- [ ] Retrocompatibilità: ordini Moduli #2/D2 salvati si aprono senza errori (normalizzati).
- [ ] Demo con un ordine 2-tappe (con presa su una tappa).
- [ ] `node --test` verde; dettaglio verificato in browser.
