# Trasporti per Categoria (Modulo F) — Design

> Spec di design. Data: 2026-06-19. Generalizza l'ordine di lavoro a due categorie — **rifiuti** e **trasporto merci** — entrambe ordini di lavoro, distinte per categoria, raccolte in una sezione "Trasporti" con due liste (Trasporti, Rifiuti).

## 1. Scope e decisioni

- L'ordine acquisisce un campo **`categoria: 'rifiuti' | 'trasporto'`**. Gli ordini esistenti sono `rifiuti` (default).
- Entrambe le categorie riusano la struttura a **tappe** (modulo B): ogni tappa ha cliente/punto/note e righe; cambia solo il **contenuto delle righe**.
  - rifiuti: righe attuali (EER, pericoloso, ADR, qtà/colli/imballaggio).
  - trasporto: righe = **merce** `{ descrizione, colli, peso, volume, note }`.
- **Presa in carico**: per entrambe (conferma ritiro; righe presa per categoria).
- **Idoneità**: solo per `rifiuti` (controlli Albo/EER/DGSA/veicolo). Per `trasporto` nessun pannello idoneità in questa fase.
- **Stati + timeline**, **trattore/rimorchio**, **autista**, **destinatario**, anagrafiche **Clienti/Destinatari**: condivisi tra le due categorie.

Fuori scope: idoneità trasporto (ADR merce, ecc.), FIR, listini/tariffe, fatturazione.

## 2. Modello ordine

```js
{
  id, numero, categoria,            // 'rifiuti' | 'trasporto'
  stato, dataCreazione,
  destinatario: { rifId, denominazione },
  trattoreId, rimorchioId, autistaId, dataOraTrasporto, note,
  tappe: [
    {
      cliente: { rifId, denominazione }, punto, note,
      righe: [ /* per categoria, vedi §3 */ ],
      presaInCarico?: { ... }        // come B/D2
    }
  ],
  timeline: [ { stato, ts, operatore } ]
}
```

`normalizzaOrdine` imposta `categoria = ordine.categoria || 'rifiuti'` (retrocompat) oltre a creare le tappe.

## 3. Righe per categoria

- **rifiuti** (invariato): `{ source, rifiutoId?, codiceEER, descrizione, pericoloso, statoFisico, adr, qtaStimata, colli, imballaggio }`.
- **trasporto** (nuovo): `{ descrizione, colli, peso, volume, note }`.

Helper puro `righeOrdine(ordine)` (in `ordini.js`) resta agnostico: itera `tappe[].righe`. `summary(ordine) → { tappe, tipologie, colli }` funziona su entrambe (conta righe e somma `colli`).

## 4. Navigazione

- La sezione nav **Ordini** diventa **Trasporti**, con due voci:
  - **Trasporti** → lista ordini con `categoria==='trasporto'` (+ "Nuovo trasporto").
  - **Rifiuti** → lista ordini con `categoria==='rifiuti'` (+ "Nuovo rifiuti").
- L'autista (**I miei ordini**) vede i propri ordini di entrambe le categorie, con una pill categoria.
- Permessi ruolo invariati (la sezione resta sotto `'ordini'` in `SEZIONI_RUOLO`).

## 5. UI

- **`ordini-ui.js` `showList(filterAutistaId, categoria)`**: filtra anche per categoria (se passata). Colonna categoria nelle viste miste (autista). "Nuovo" crea un ordine della categoria corrente.
- **`showForm(categoria, id)`**: il form porta `o.categoria`. Sezione tappe comune; l'editor righe rami­fica:
  - rifiuti → controlli attuali (da anagrafica Rifiuti / catalogo EER).
  - trasporto → campi merce (descrizione, colli, peso, volume, note) con "+ Aggiungi merce".
- **`showDetail`**: pill categoria nel titolo; pannelli per tappa con righe rese secondo la categoria (rifiuti: EER/pericoloso; trasporto: merce). Idoneità mostrata **solo** se `categoria==='rifiuti'`. Presa per tappa per entrambe.
- **`presa-ui.js`**: le righe della presa derivano dalle righe della tappa; per rifiuti la chiave è `codiceEER`, per trasporto `descrizione`. Il form mostra l'etichetta riga adeguata.

## 6. Logica

- `ordini.js`: `normalizzaOrdine` aggiunge `categoria` default; `summary`/`isADR` invariati (operano sulle righe; per trasporto `isADR` è false perché le merci non hanno `pericoloso`/`adr`). `nextNumero` può restare unico, oppure prefisso per categoria — **scelta: numerazione unica `OL-NNNN`** per entrambe (semplice).
- `idoneita.js`: invariato; chiamato solo per ordini `rifiuti`.
- `app.js`: nav Trasporti con le due voci + i due `select*`; `showForm` riceve la categoria.

## 7. Demo

`data/demo.json`: aggiungere almeno un ordine `categoria: 'trasporto'` con 2 tappe merce (es. pallet, colli) e i campi merce; gli ordini esistenti ricevono `categoria: 'rifiuti'`.

## 8. Criteri di completamento

- [ ] `normalizzaOrdine` imposta `categoria` default 'rifiuti'; testato.
- [ ] Righe merce per trasporto; `summary` conta righe/colli per entrambe; testato.
- [ ] Nav sezione **Trasporti** con voci Trasporti + Rifiuti, liste filtrate per categoria.
- [ ] Form ramificato: editor righe rifiuti (EER) vs merce; categoria salvata.
- [ ] Dettaglio: pill categoria, righe per categoria, idoneità solo rifiuti, presa per tappa entrambe.
- [ ] Autista vede entrambe le categorie con pill.
- [ ] Retrocompat: ordini esistenti = rifiuti, si aprono correttamente.
- [ ] Demo con un ordine trasporto 2-tappe.
- [ ] `node --test` verde; verifica in browser (creazione trasporto + rifiuti).
