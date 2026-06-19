# Integrità Referenziale (Modulo I) — Design

> Spec di design. Data: 2026-06-19. Avvisa prima di eliminare un record di anagrafica referenziato da ordini (o account utente), evitando riferimenti orfani silenziosi.

## 1. Scope

Eliminando un record di anagrafica usato altrove, l'app **avvisa e chiede conferma** ("Usato in N elementi. Eliminare comunque?"). Confermando, elimina comunque; i riferimenti orfani restano e si mostrano come "—" (comportamento attuale). Nessun blocco.

Fuori scope: cascade delete, ripristino riferimenti, blocco rigido.

## 2. Logica (pura, testata) — `riferimenti.js`

`contaRiferimenti(entity, id, ordini, utenti = []) → number`: conta gli elementi che referenziano `id`.

| entity | conta come riferimento |
|--------|------------------------|
| `trattori` | ordini con `(o.trattoreId \|\| o.veicoloId) === id` |
| `rimorchi` | ordini con `o.rimorchioId === id` |
| `personale` | ordini con `o.autistaId === id` **+** utenti con `u.autistaId === id` |
| `clienti` | ordini con una tappa avente `tappa.cliente.rifId === id` (o, legacy, `o.cliente.rifId === id`) |
| `destinatari` | ordini con `o.destinatario && o.destinatario.rifId === id` |
| `rifiuti` | ordini con una riga (in qualunque tappa, o legacy `o.righe`) avente `riga.rifiutoId === id` |
| `tipologie` | ordini con `o.tipologiaId === id` |

Per le entità non in tabella ritorna `0`. Funzione pura (nessun DOM/storage): riceve gli array `ordini`/`utenti` dal chiamante. Gestisce ordini sia in forma a tappe sia legacy (`o.tappe` oppure `o.righe`/`o.cliente`).

## 3. UI

Nell'eliminazione delle anagrafiche (`app.js` `renderList` voce *Elimina*, e `renderTipologie` voce *Elimina*): prima di rimuovere, calcolare
`n = contaRiferimenti(entity, id, list('ordini'), list('utenti'))`.
- Se `n > 0`: `confirm('Usato in ' + n + ' elementi (ordini/account). Eliminare comunque?')`.
- Se `n === 0`: la conferma standard attuale ("Eliminare?").
Solo se l'utente conferma, eseguire `remove(...)` e ridisegnare la lista.

Si applica alle entità di anagrafica con riferimenti (trattori, rimorchi, personale, clienti, destinatari, rifiuti, tipologie). Le anagrafiche senza riferimenti (azienda) e gli ordini/utenti mantengono il comportamento attuale.

## 4. Architettura

```
js/riferimenti.js  # NEW — contaRiferimenti(entity, id, ordini, utenti?) (puro)
js/app.js          # MODIFY — Elimina in renderList e renderTipologie usano contaRiferimenti
test/riferimenti.test.js # NEW
```

Nessun cambiamento a ordini/store; nessun dato nuovo.

## 5. Criteri di completamento

- [ ] `contaRiferimenti` puro e testato: un caso per ciascuna entità (trattori via trattoreId e legacy veicoloId, personale via ordini+utenti, clienti via tappa, rifiuti via riga, tipologie, destinatari, rimorchi); 0 se non referenziato.
- [ ] Eliminazione anagrafica referenziata → conferma con conteggio; non referenziata → conferma standard.
- [ ] Confermando si elimina; i riferimenti orfani restano (mostrati come —).
- [ ] `node --test` verde; verifica in browser (elimina un trattore usato → avviso col conteggio).
