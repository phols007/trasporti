# Modello Dati per il Gestionale – Ordine di Lavoro + FIR

> Documento di sintesi operativa: traduce la normativa nei **dati e nelle relazioni** che il gestionale deve gestire per creare un **ordine di lavoro** e generare il **FIR** collegato, curando merce/rifiuto, personale e veicolo.

## 1. Entità principali e relazioni
```
CLIENTE/PRODUTTORE ──< ORDINE DI LAVORO >── VEICOLO
                              │
                              ├──< RIGHE RIFIUTO (1..n) >── ANAGRAFICA RIFIUTO (EER)
                              ├── AUTISTA (personale)
                              ├── DESTINATARIO (impianto)
                              └── genera ──> FIR ──> REGISTRO C/S ──> RENTRI
```

## 2. Anagrafica RIFIUTO
| Campo | Note / vincolo normativo |
|-------|--------------------------|
| Codice EER (6 cifre) | obbligatorio; vedi file 03 |
| Descrizione | obbligatoria |
| Pericoloso (flag) | derivato dall'asterisco `*` |
| Caratteristiche HP 1–15 | se pericoloso |
| Stato fisico | solido/fangoso/liquido/... |
| Scheda di caratterizzazione/analisi | per voci "a specchio" |
| Dati ADR | UN, classe, gruppo imballaggio, esenzione 1.1.3.6 (file 05) |
| Operazione destino (R/D) | codice recupero/smaltimento |

## 3. Anagrafica VEICOLO (fascicolo veicolo)
| Campo | Note |
|-------|------|
| Targa (+ rimorchio) | |
| Categoria Albo associata | 1 / 2-bis / 4 / 5 / 6 |
| Tipi di rifiuto trasportabili | coerenza con autorizzazione |
| Geolocalizzazione (flag) | requisito cat. 5 dal 30/06/2026 |
| Dotazione ADR (flag) | se trasporti ADR |
| Portata / volume | |
| Scadenze | revisione, assicurazione, bollo, ADR |

## 4. Anagrafica PERSONALE
| Campo | Note |
|-------|------|
| Nominativo, ruolo | autista / responsabile tecnico / consulente ADR |
| Patentino ADR (flag + scadenza + specializzazioni) | per trasporti ADR non in esenzione |
| Abilitazione Responsabile Tecnico (categorie, validità) | figura Albo |
| Formazione ricevuta | base ADR, sicurezza |

## 5. Anagrafica AZIENDA TRASPORTATRICE
- Iscrizione **Albo Gestori Ambientali**: numero, categorie, classi, scadenza, garanzia finanziaria.
- Iscrizione **RENTRI**: stato, data.
- **Consulente ADR (DGSA)**: nominativo, validità (se obbligato).

## 6. Anagrafica DESTINATARIO (impianto)
- Denominazione, P.IVA, indirizzo impianto.
- Autorizzazione e operazioni consentite (R/D) per i codici EER conferibili.

## 7. ORDINE DI LAVORO – campi
| Campo | Origine |
|-------|---------|
| Numero/data ordine | progressivo interno |
| Cliente/Produttore + unità locale | anagrafica |
| Punto di ritiro | indirizzo |
| Destinatario/impianto | anagrafica |
| Righe rifiuto (EER, qta stimata, colli/imballaggio, stato fisico) | anagrafica rifiuto |
| Veicolo assegnato | fascicolo veicolo (controllo idoneità + categoria) |
| Autista assegnato | personale (controllo patentino ADR se serve) |
| Data/ora trasporto pianificata | |
| Flag "FIR richiesto" | regola automatica |
| Flag "ADR" + livello (esente/non esente) | da anagrafica rifiuto |
| Note operative | |

### Controlli automatici consigliati (alert/blocco)
- Veicolo iscritto alla categoria Albo coerente con il rifiuto (es. pericoloso → cat. 5).
- Autista con patentino ADR valido se trasporto ADR non in esenzione.
- Iscrizione Albo/RENTRI dell'azienda valida alla data dell'ordine.
- Consulente ADR nominato se si spediscono rifiuti pericolosi.
- Geolocalizzazione presente per veicolo cat. 5 (dal 30/06/2026).
- Destinatario autorizzato al codice EER e all'operazione R/D.

## 8. FIR generato dall'ordine – campi (richiamo file 01)
Produttore/detentore · Trasportatore (n. Albo) · Destinatario · Codice EER + descrizione + stato fisico + HP · Quantità (peso/volume, "da verificarsi a destino") · N. colli/imballaggio · Operazione R/D · Autista + targa · Data/ora inizio · Percorso · Annotazioni · Dati di consegna a destino (qta accettata, esito, firma). Per ADR: UN/classe/gruppo + eventuale dicitura esenzione 1.1.3.6.

## 9. Flusso completo (ciclo del rifiuto)
1. Creazione **ordine di lavoro** con controlli di idoneità.
2. Generazione **FIR** (cartaceo vidimato o xFIR digitale a seconda della data – cfr. calendario RENTRI).
3. Trasporto; firma trasportatore; eventuale documento/dotazioni ADR.
4. Consegna a destino; firma destinatario; copia di ritorno / chiusura xFIR.
5. Annotazione nel **registro cronologico di carico/scarico**.
6. **Trasmissione dati al RENTRI** entro i termini mensili.
7. **Conservazione** dei documenti (3 anni FIR).

## 10. Date chiave da parametrizzare nel sistema
- 13/02/2025: nuovo modello FIR obbligatorio; registri digitali per iscritti.
- 15/09/2026: ultimo giorno FIR cartaceo ammesso; inizio sanzioni RENTRI.
- 16/09/2026: FIR solo digitale (xFIR).
- 30/06/2026: geolocalizzazione requisito cat. 5.
