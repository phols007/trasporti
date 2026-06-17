# Modulo #2 — Ordine di lavoro (Gestionale Trasporto Rifiuti)

> Spec di design. Data: 2026-06-17. Secondo sotto-progetto. Dipende da Modulo #1 (anagrafiche + store + eer).

## 1. Contesto e scope

Estende l'app HTML/localStorage del Modulo #1. Aggiunge la gestione **ordini di lavoro**: creazione, righe rifiuto, assegnazione veicolo/autista/destinatario, stati con timeline, e **controlli di idoneità** (solo warning) che leggono le anagrafiche di #1.

### Decisioni chiave (dal brainstorming)
- **Controlli idoneità = solo warning**, mai bloccanti. L'ordine si salva sempre; gli alert informano l'operatore.
- **Stati + timeline**: Bozza → Confermato → In trasporto → Concluso, con cronologia eventi (stile "Demo Laboratorio").
- **Operatore** registrato negli eventi timeline, preso da un'impostazione singola (`tr_settings.operatore`). Nessun login.
- **Righe rifiuto = entrambe le fonti**: da anagrafica Rifiuti (#1) oppure ricerca diretta dal catalogo EER.

### Fuori scope (#2)
- Generazione FIR → Modulo #3.
- Registro carico/scarico → Modulo #4.
- Trasmissione RENTRI / xFIR digitale.

## 2. Architettura

Estende i file di #1; aggiunge due moduli nuovi.

```
trasporto rifiuti/
├── js/
│   ├── store.js        # MODIFICA: aggiungi key 'ordini' (array) e 'settings' (oggetto singolo)
│   ├── idoneita.js     # NUOVO — puro/testabile: getWarnings(ordine, anagrafiche, today) → warning[]
│   ├── ordini-ui.js    # NUOVO — viste ordine (lista, form, dettaglio); mantiene app.js snello
│   ├── icons.js        # NUOVO — set icone inline-SVG monocrome (condiviso sidebar #1 e #2)
│   └── app.js          # MODIFICA: attiva gruppo nav ORDINI, delega a ordini-ui; mini-settings operatore
└── (resto invariato)
```

**Responsabilità:**
- `idoneita.js` — DOM-agnostico, storage-agnostico. Funzione pura: dato un ordine + le anagrafiche + una data, ritorna l'elenco warning. Unit-testabile con `node --test`.
- `ordini-ui.js` — l'unico file DOM per gli ordini. Importa store (CRUD), eer (ricerca), idoneita (warning), schemas non serve (form bespoke).
- `app.js` — coordina la nav; non contiene la logica ordini.

L'ordine ha righe (array) e timeline (array): NON usa il renderer generico schema-driven di #1 (che gestisce record piatti). Form e dettaglio ordine sono dedicati in `ordini-ui.js`.

## 3. Storage

| Key | Tipo | Contenuto |
|-----|------|-----------|
| `tr_ordini` | array | ordini di lavoro |
| `tr_settings` | oggetto | impostazioni app, per ora `{ operatore }` |

Riusa `list/save/remove/getById` di store per `ordini`. `settings` usa due helper nuovi (`getSettings`/`saveSettings`) sullo stesso modello di `getAzienda`/`saveAzienda`.

## 4. Record ordine (`tr_ordini`)

```js
{
  id,                       // store genId
  numero,                   // progressivo "OL-0001"
  stato,                    // 'Bozza' | 'Confermato' | 'In trasporto' | 'Concluso'
  dataCreazione,            // ISO datetime
  cliente: { rifId?, denominazione, unitaLocale },   // rifId = id anagrafica cliente, oppure libero
  puntoRitiro,              // indirizzo
  destinatario: { rifId?, denominazione },           // rifId = id anagrafica destinatario
  righe: [
    {
      source,               // 'anagrafica' | 'eer'
      rifiutoId?,           // se source='anagrafica': id rifiuto #1
      codiceEER, descrizione, pericoloso, statoFisico,
      adr: { un, classe, gruppoImballaggio, esente11336 },
      qtaStimata, colli, imballaggio
    }
  ],
  veicoloId,                // id veicolo #1
  autistaId,                // id personale #1
  dataOraTrasporto,         // ISO datetime pianificata
  note,
  timeline: [ { stato, ts, operatore } ]   // un evento per cambio stato
}
```

**Derivati (calcolati, non memorizzati):**
- `flagADR` = esiste una riga con `pericoloso` true o dati ADR valorizzati.
- `flagFIR` = true (ogni ordine di trasporto rifiuti genera FIR; il modulo #3 lo produrrà).
- Riepilogo: n. tipologie righe, pezzi totali (somma colli/qta).

**Numerazione:** `OL-` + progressivo zero-padded a 4 cifre, derivato dal max numero esistente +1.

## 5. Stati e timeline

- Transizioni lineari: Bozza → Confermato → In trasporto → Concluso. Avanti di uno alla volta; consentito tornare indietro di uno (correzione).
- Ogni cambio stato aggiunge `{ stato, ts: ISO, operatore: tr_settings.operatore }` alla timeline.
- Alla creazione, timeline parte con un evento `{ stato:'Bozza', ts, operatore }`.
- **Lista ordini**: pill stato colorata (Bozza grigio, Confermato verde, In trasporto giallo, Concluso verde scuro/neutro).
- **Dettaglio**: timeline verticale con pallini/check, ogni voce `stato · data ora · operatore` (stile Laboratorio).

## 6. Righe rifiuto

Due modalità per aggiungere una riga (entrambe disponibili):
1. **Da anagrafica Rifiuti**: dropdown dei rifiuti #1; alla selezione eredita `codiceEER`, `descrizione`, `pericoloso`, `statoFisico`, `adr`. `source='anagrafica'`, salva `rifiutoId`.
2. **Da catalogo EER**: campo ricerca live su `eer.search`; alla selezione compila `codiceEER`, `descrizione`, `pericoloso`. `source='eer'`, nessun `rifiutoId`.

In entrambi i casi l'operatore aggiunge: `qtaStimata`, `colli`, `imballaggio`, e può correggere `statoFisico`. Righe multiple (1..n), rimovibili singolarmente.

## 7. Idoneità — solo warning

`idoneita.js` espone `getWarnings(ordine, anagrafiche, today = new Date()) → [{ level, code, msg }]`, dove `anagrafiche = { azienda, veicoli, personale, destinatari, rifiuti }` e `level ∈ 'critico' | 'attenzione'`. Mai blocca il salvataggio.

| code | Condizione | level |
|------|-----------|-------|
| `albo_scaduto` | Albo azienda scaduto alla `dataCreazione` ordine | critico |
| `albo_in_scadenza` | Albo azienda scade ≤30gg | attenzione |
| `rentri_inattivo` | `azienda.rentri.stato` non "attivo" | attenzione |
| `veicolo_categoria` | una riga `pericoloso` ma `veicolo.categoriaAlbo` ≠ '5' | critico |
| `veicolo_scadenza` | revisione/assicurazione/ADR del veicolo scadute alla `dataOraTrasporto` | critico |
| `autista_adr` | ordine ADR ma autista senza patentino ADR valido alla `dataOraTrasporto` | critico |
| `geoloc_cat5` | veicolo cat.5 senza `geoloc` e `dataOraTrasporto` ≥ 2026-06-30 | attenzione |
| `destinatario_eer` | destinatario (da anagrafica) senza autorizzazione per l'EER/operazione R/D di una riga | attenzione |
| `consulente_adr` | esistono righe pericolose ma `azienda.consulenteADR.nominativo` assente | attenzione |

Note:
- Se veicolo/autista/destinatario non assegnati, i relativi check sono saltati (non generano warning di assenza in #2; assegnazione opzionale in Bozza).
- La coerenza categoria veicolo è euristica semplice (pericoloso→cat.5); regole più fini rinviate.
- Pannello idoneità mostrato nel form e nel dettaglio: lista warning con icona 🔴 critico / 🟡 attenzione. Se zero warning: stato verde "Nessun rilievo".

## 8. UI (stile Laboratorio)

- **Nav**: gruppo ORDINI attivato → voci **Ordini** (lista) e **+ Nuovo ordine**. (Gruppi FIR/Registro restano placeholder.)
- **Icone nav minimal**: inline-SVG monocrome stile line-icon (Feather/Lucide), `stroke="currentColor"`, ~18px, NON emoji. Vedi §9.
- **Lista ordini**: tabella in panel — Numero · Cliente · Data · Righe · Stato (pill). Riga cliccabile → dettaglio. Bottone **+ Nuovo ordine**.
- **Form ordine** (nuovo/modifica): header (cliente, punto ritiro, destinatario, veicolo, autista, data/ora trasporto, note) + sezione righe (aggiungi da anagrafica/EER) + pannello idoneità live + salva.
- **Dettaglio ordine** (stile Laboratorio): breadcrumb `Ordini / OL-0001`, titolo + pill stato, riepilogo (tipologie/pezzi/trasporto), pannello NOTE, tabella PRODOTTI/righe, pannello IDONEITÀ, STATO ORDINE (timeline), bottoni avanza/arretra stato + Modifica/Elimina.

## 9. Icone (correzione trasversale #1+#2)

Sostituire le icone emoji introdotte nella sidebar di #1 con un set **inline-SVG monocromo** (line-icon, `stroke="currentColor"`, `stroke-width≈1.6`, 18×18, `fill="none"`), coerente con lo screen "Demo Laboratorio".

- Nuovo `js/icons.js` esporta una mappa `ICONS` di stringhe SVG per: rifiuti, veicoli, personale, clienti, destinatari, azienda, scadenzario, ordini (+ eventuali nuove voci).
- `app.js` (#1) e `ordini-ui.js` (#2) consumano `ICONS` invece delle emoji. La mappa emoji in `app.js` viene rimossa.
- Le icone ereditano il colore della voce nav (incluso lo stato attivo verde), via `currentColor`.

## 10. Criteri di completamento (#2)

- [ ] `idoneita.js` puro con `getWarnings`, coperto da unit test (un test per code, casi critico/attenzione/assenza).
- [ ] store esteso con `ordini` (CRUD) e `settings` (get/save), testato.
- [ ] Lista ordini, form (header + righe da anagrafica/EER), dettaglio stile Laboratorio.
- [ ] Stati + timeline funzionanti; operatore da settings.
- [ ] Pannello idoneità mostra warning live nel form e nel dettaglio; ordine sempre salvabile.
- [ ] Numerazione progressiva `OL-NNNN`.
- [ ] Icone nav sostituite con set SVG minimal condiviso; emoji rimosse.
- [ ] Tutti i test verdi (`node --test`); app apre offline via server statico.
