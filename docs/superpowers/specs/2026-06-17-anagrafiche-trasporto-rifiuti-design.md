# Modulo #1 — Fondamenta + Anagrafiche (Gestionale Trasporto Rifiuti)

> Spec di design. Data: 2026-06-17. Primo sotto-progetto del gestionale completo.

## 1. Contesto e scope

Gestionale per trasporto rifiuti, HTML puro + localStorage (offline, single-user, zero backend/build). Il gestionale completo è decomposto in 4 sotto-progetti indipendenti:

| # | Sotto-progetto | Dipende da |
|---|---|---|
| **1** | **Fondamenta + Anagrafiche** (questo spec) | — |
| 2 | Ordine di lavoro + controlli idoneità | #1 |
| 3 | Generazione FIR | #1, #2 |
| 4 | Registro carico/scarico | #3 |

**Questo spec copre solo #1.** Ogni altro modulo avrà spec+piano+implementazione propri.

### Fuori scope (#1)
- Controlli di idoneità incrociati (veicolo↔rifiuto, autista↔ADR) → modulo #2.
- Generazione FIR → modulo #3.
- Trasmissione RENTRI / xFIR digitale (richiede integrazione gov/server, impossibile con solo localStorage).

## 2. Architettura

```
trasporto rifiuti/
├── index.html        # shell: nav top (Anagrafiche | Ordini | FIR | Registro) — solo Anagrafiche attiva in #1
├── style.css         # stile unico
├── js/
│   ├── app.js        # router tab/sub-tab, render liste + form
│   ├── store.js      # CRUD localStorage + export/import JSON + getScadenze()
│   └── eer.js        # carica catalogo EER, ricerca/autocomplete
└── data/
    └── eer.json      # ~840 codici EER (Decisione 2000/532/CE)
```

- Vanilla JS, nessuna dipendenza, nessun build step. Aprire `index.html` nel browser e funziona offline.
- Nav top predispone i moduli futuri (#2–#4): in #1 solo la sezione **Anagrafiche** è attiva; le altre voci sono placeholder disabilitati.

## 3. Storage (localStorage)

Una key per entità (array JSON), tranne azienda (oggetto singolo). Catalogo EER caricato da file, **non** salvato in localStorage.

| Key | Tipo | Contenuto |
|-----|------|-----------|
| `tr_rifiuti` | array | anagrafica rifiuti |
| `tr_veicoli` | array | fascicolo veicoli |
| `tr_personale` | array | personale |
| `tr_clienti` | array | clienti/produttori |
| `tr_destinatari` | array | destinatari/impianti |
| `tr_azienda` | oggetto | dati azienda trasportatrice (singolo) |

Ogni record di lista ha `id` univoco (timestamp + suffisso random).

## 4. Entità e campi

### 4.1 Rifiuto
| Campo | Note |
|-------|------|
| codiceEER | autocomplete su catalogo; 6 cifre |
| descrizione | auto-compilata dal catalogo (modificabile) |
| pericoloso | auto-derivato da `*` nel codice EER (read-only) |
| HP[] | caratteristiche HP 1–15, se pericoloso |
| statoFisico | solido / fangoso / liquido / ... |
| scheda/analisi | note caratterizzazione (voci "a specchio") |
| ADR | { UN, classe, gruppoImballaggio, esente_1_1_3_6 } |
| operazioneRD | codice operazione recupero/smaltimento (R/D) |

### 4.2 Veicolo
| Campo | Note |
|-------|------|
| targa | obbligatoria |
| rimorchio | targa rimorchio opzionale |
| categoriaAlbo | 1 / 2-bis / 4 / 5 / 6 |
| tipiRifiutoTrasportabili | testo/lista |
| geoloc | flag |
| dotazioneADR | flag |
| portata | |
| volume | |
| scadenze | { revisione, assicurazione, bollo, adr } — date |

### 4.3 Personale
| Campo | Note |
|-------|------|
| nominativo | obbligatorio |
| ruolo | autista / responsabile tecnico / consulente ADR |
| patentinoADR | { flag, scadenza, specializzazioni } |
| abilitazioneRT | { categorie, validità } |
| formazione | note |

### 4.4 Cliente/Produttore
| Campo | Note |
|-------|------|
| denominazione | obbligatoria |
| pivaCf | P.IVA / Codice Fiscale |
| indirizzo | |
| unitaLocali[] | elenco indirizzi unità locali |
| contatti | |

### 4.5 Destinatario/Impianto
| Campo | Note |
|-------|------|
| denominazione | obbligatoria |
| piva | |
| indirizzoImpianto | |
| autorizzazioni[] | elenco { EER, operazioneRD } conferibili |

### 4.6 Azienda mia (config singola)
| Campo | Note |
|-------|------|
| denominazione | |
| piva | |
| albo | { numero, categorie, classi, scadenza, garanzia } |
| rentri | { stato, data } |
| consulenteADR | { nominativo, validità } |

## 5. UI / interazioni

**Linguaggio visivo:** ispirato al gestionale "Demo Laboratorio" esistente. Light theme, accento verde, pannelli grigio chiaro arrotondati (~14px), bordi sottili, tipografia di sistema con testo secondario grigio.

- **Sidebar sinistra** (~260px, bianca, bordo destro sottile): gruppi con etichetta uppercase grigia.
  - Gruppo **ANAGRAFICHE** (attivo): Rifiuti · Veicoli · Personale · Clienti · Destinatari · Azienda · **Scadenzario**. Ogni voce = icona + testo; stato attivo evidenziato (tinta verde tenue).
  - Gruppi **ORDINI · FIR · REGISTRO**: placeholder disabilitati (moduli #2–#4).
  - In fondo: card utente + versione.
- **Area principale**: breadcrumb (es. `Anagrafiche / Rifiuti`) + titolo sezione. Header sezione con icona + label uppercase.
- Ogni voce entità: tabella lista + bottoni **Nuovo / Modifica / Elimina** (Elimina con conferma). Form inline.
- **Rifiuto**: campo EER con ricerca live sul catalogo; alla selezione auto-compila descrizione, pericoloso, e mostra HP se pericoloso.
- **Validazione base**: campi obbligatori; formato P.IVA, targa, EER (6 cifre). Blocco salvataggio se invalido.
- **Stato scadenza** come pill colorata: 🔴 scaduto · 🟡 ≤30gg · 🟢 ok. Badge contatore (scaduti+in scadenza) sulla voce Scadenzario in sidebar.

## 6. Scadenzario (vista aggregata)

Sub-tab **Scadenzario** dentro Anagrafiche. `store.js` espone `getScadenze()` che scansiona tutte le key e normalizza ogni documento datato in righe.

Fonti aggregate:

| Fonte | Documenti |
|-------|-----------|
| Veicolo | revisione, assicurazione, bollo, ADR |
| Personale | patentino ADR, abilitazione RT |
| Azienda mia | iscrizione Albo, consulente ADR |

- Tabella unica: **Tipo · Entità (targa/nominativo) · Documento · Scadenza · Giorni residui · Stato**.
- Ordinata per scadenza crescente.
- Stato colore: 🔴 scaduto · 🟡 ≤30gg · 🟢 ok. Soglia 30 giorni fissa (parametrizzabile in futuro).
- Filtro: Tutti / Scaduti / In scadenza (≤30gg).
- Click su riga → apre il record relativo nel sub-tab corretto.
- Badge contatore su nav = numero (scaduti + in scadenza).

## 7. Backup (export/import)

- Bottone **Esporta**: scarica `backup-AAAA-MM-GG.json` contenente tutte le key localStorage.
- Bottone **Importa**: carica file JSON, **sovrascrive** i dati esistenti previa conferma.
- Motivazione: localStorage si perde se la cache del browser viene pulita; export/import dà backup manuale, ripristino, e trasferimento tra PC.

## 8. Dato esterno: catalogo EER

`data/eer.json` = elenco completo codici EER (Decisione 2000/532/CE, ~840 voci). Struttura per voce:
```json
{ "codice": "150110", "descrizione": "imballaggi contenenti residui di sostanze pericolose...", "pericoloso": true }
```
`pericoloso` derivato dalla presenza di `*` nella fonte ufficiale. Generato in fase di implementazione.

## 9. Criteri di completamento (#1)

- [ ] index.html apre offline, nav + sub-tab funzionanti.
- [ ] CRUD completo per le 5 entità lista + config azienda, persistito in localStorage.
- [ ] Catalogo EER caricato; autocomplete rifiuto auto-compila descrizione/pericoloso.
- [ ] Scadenzario aggrega e ordina scadenze, stato colore + filtro, contatore nav.
- [ ] Export/Import JSON funzionante (round-trip senza perdita dati).
- [ ] Validazione base blocca salvataggi invalidi.
