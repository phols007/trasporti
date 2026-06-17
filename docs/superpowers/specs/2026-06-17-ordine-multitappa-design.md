# Ordine Multi-tappa (Modulo #2.1) — Design

> Spec di design. Data: 2026-06-17. Evolve l'ordine di lavoro (Modulo #2) verso la raccolta da più punti in un unico giro (microraccolta / trasporto multiplo, rif. art. 193).

## 1. Scope

Un ordine può raccogliere rifiuti da **più tappe** (punti/produttori) in un solo giro. Ogni tappa ha il proprio produttore, punto di ritiro e righe rifiuto. Destinatario, veicolo, autista, data trasporto e stato/timeline restano a livello ordine.

Fuori scope: generazione FIR per tappa (Modulo #3), registro C/S, RENTRI.

## 2. Modello ordine (modifica)

I campi a livello ordine `cliente`, `puntoRitiro`, `righe` vengono **sostituiti** da `tappe[]`:

```js
{
  id, numero, stato, dataCreazione,
  destinatario: { rifId, denominazione },
  veicoloId, autistaId, dataOraTrasporto, note,
  tappe: [
    {
      cliente: { rifId, denominazione },
      punto,            // indirizzo di ritiro della tappa
      note,             // note di tappa
      righe: [ { source, rifiutoId?, codiceEER, descrizione, pericoloso, statoFisico, adr, qtaStimata, colli, imballaggio } ]
    }
  ],
  timeline: [ { stato, ts, operatore } ]
}
```

## 3. Retrocompatibilità

Gli ordini esistenti (Modulo #2) hanno `cliente`/`puntoRitiro`/`righe` a livello ordine. Helper puro `normalizzaOrdine(ordine) → ordine`:
- se `ordine.tappe` manca ma esiste `ordine.righe`, costruisce una tappa singola `{ cliente: ordine.cliente||{}, punto: ordine.puntoRitiro||'', note:'', righe: ordine.righe }` e la espone in `tappe`.
- idempotente se `tappe` già presente.
Lista, dettaglio e idoneità chiamano `normalizzaOrdine` in lettura → nessuna migrazione distruttiva dei dati salvati. Il demo viene riscritto in forma multi-tappa.

## 4. Logica (moduli puri)

- `ordini.js`:
  - `summary(ordine)` → `{ tappe, tipologie, colli }` calcolato su tutte le `tappe[].righe` (tipologie = somma righe; colli = somma colli); `tappe` = numero tappe. Opera su ordine normalizzato.
  - `isADR(ordine)` → true se una qualsiasi riga di una qualsiasi tappa è pericolosa o ha dati ADR.
  - `nextNumero`, `STATI`, `nextStato`, `prevStato` invariati.
- `idoneita.js`: `getWarnings` itera su tutte le `tappe[].righe`:
  - `hasPericoloso`/`adr` valutati sull'unione delle righe di tutte le tappe;
  - `destinatario_eer`: confronta gli EER di tutte le righe (di tutte le tappe) con le autorizzazioni del destinatario;
  - gli altri check (Albo, RENTRI, veicolo, autista, geoloc, consulente) restano a livello ordine.

## 5. UI (`ordini-ui.js`)

- **Form**: sezione *Tappe* con bottone "+ Aggiungi tappa". Ogni tappa è un blocco: cliente (select da anagrafica Clienti) + punto (indirizzo) + note + righe (aggiungi da anagrafica/EER come ora) + "Rimuovi tappa". Pannello idoneità live su tutte le tappe. Almeno una tappa per salvare.
- **Dettaglio** (stile Laboratorio): riepilogo *n. tappe · tipologie · colli*; **un pannello per tappa** (produttore + punto + tabella righe); pannello idoneità (aggregato); timeline a livello ordine + bottoni stato/elimina invariati.
- **Lista ordini**: colonna "Cliente" → mostra il primo produttore + "(+N)" se più tappe; colonna "Tappe" (numero); resto invariato.

## 6. Demo

`data/demo.json`: ordini riscritti in forma multi-tappa. Almeno un ordine con 2 tappe (due produttori diversi, ciascuno con righe) per mostrare la funzione; gli altri con tappa singola.

## 7. Criteri di completamento

- [ ] `normalizzaOrdine` puro e testato (ordine vecchio→1 tappa; ordine già multi-tappa invariato).
- [ ] `summary`/`isADR` operano su tappe; `idoneita` itera tappe; tutti testati.
- [ ] Form con tappe multiple (aggiungi/rimuovi tappa, righe per tappa), idoneità live aggregata, salvataggio con ≥1 tappa.
- [ ] Dettaglio con un pannello per tappa + riepilogo n. tappe; timeline/stati invariati.
- [ ] Lista mostra produttore principale + conteggio tappe.
- [ ] Retrocompatibilità: ordini Modulo #2 salvati si aprono senza errori (normalizzati).
- [ ] Demo con un ordine 2-tappe.
- [ ] `node --test` verde; dettaglio verificato in browser.
