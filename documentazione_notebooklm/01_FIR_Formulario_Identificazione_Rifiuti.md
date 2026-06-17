# FIR – Formulario di Identificazione del Rifiuto

## 1. Che cos'è
Il **FIR (Formulario di Identificazione del Rifiuto)** è il documento che deve **accompagnare in ogni momento il trasporto dei rifiuti**. Viene emesso per ciascuna movimentazione e per **ciascuna tipologia di rifiuto** (individuata dallo specifico codice CER/EER e dalla relativa descrizione).

Riferimento normativo principale: **art. 193 del D.Lgs. 152/2006** (e art. 230 c. 5 per casi particolari). Modello vigente: **Allegato II del D.M./DD MASE n. 59/2023**; istruzioni di compilazione: **DD MASE n. 251/2023**.

## 2. Quando è obbligatorio
Il FIR accompagna ogni trasporto di **rifiuti speciali**, sia **pericolosi** che **non pericolosi**.

**Esoneri principali (verificare sempre il caso concreto):**
- Trasporto di **rifiuti urbani** effettuato dal gestore del servizio pubblico.
- Trasporti di propri rifiuti **non pericolosi** entro determinati limiti (es. ≤ 30 kg/30 litri al giorno) da parte del produttore iniziale.
- Movimentazioni che non costituiscono "trasporto" ai sensi di legge.

> Per il gestionale: prevedere un flag "FIR richiesto sì/no" derivato automaticamente dalla tipologia di rifiuto e dal soggetto trasportatore.

## 3. Soggetti coinvolti e responsabilità
Ogni operatore è responsabile delle informazioni inserite e **sottoscritte nella parte di propria competenza**:
- **Produttore / Detentore del rifiuto:** emette il FIR e compila i dati del rifiuto, origine, quantità, codice CER, classi di pericolo.
- **Trasportatore:** sottoscrive per presa in carico; deve essere iscritto all'Albo Nazionale Gestori Ambientali nella categoria pertinente.
- **Destinatario (impianto di destino):** verifica e sottoscrive l'accettazione, indicando esito (accettazione totale/parziale/respingimento) e quantità verificata.

## 4. Struttura del modello e campi da compilare
Il modello unico è **bidirezionale**: può essere stampato e vidimato (cartaceo) oppure gestito interamente come file informatico (**xFIR** in ambito RENTRI).

### Dati anagrafici
- **Produttore/Detentore:** denominazione, indirizzo, codice fiscale/P.IVA, unità locale di produzione.
- **Trasportatore:** denominazione, indirizzo, numero di iscrizione all'Albo Gestori Ambientali e categoria.
- **Destinatario:** denominazione, indirizzo, impianto di destino, autorizzazione.
- **Eventuale intermediario** senza detenzione.

### Dati del rifiuto
- **Codice CER/EER** (6 cifre; asterisco `*` se pericoloso).
- **Descrizione** del rifiuto.
- **Stato fisico** (solido pulverulento, solido non pulverulento, fangoso palabile, liquido, ecc.).
- **Caratteristiche di pericolo HP** (HP 1–15) per i rifiuti pericolosi.
- **Eventuale classe/numero ONU e dati ADR** se merce pericolosa.
- **Quantità:** peso/volume; indicazione se "peso da verificarsi a destino".
- **N. colli / tipo imballaggio.**

### Dati del trasporto
- **Operazione di destinazione** (codici R = recupero / D = smaltimento).
- **Conducente/autista** e **targa del veicolo** (e dell'eventuale rimorchio).
- **Data e ora di inizio trasporto.**
- **Percorso** (se non quello più breve).
- **Annotazioni.**

### Dati di consegna (a destino)
- Data/ora arrivo, **quantità accettata**, esito, firma del destinatario.

## 5. Gestione delle copie e firma
Il FIR è prodotto in più esemplari sottoscritti dai soggetti. Una copia resta al produttore; le altre seguono il trasporto e tornano al produttore controfirmate dal destinatario a chiusura del ciclo (la **quarta copia / copia di ritorno** attesta l'avvenuto conferimento). Nel formato digitale (xFIR) la chiusura avviene tramite il sistema RENTRI.

## 6. Conservazione
Le copie del FIR devono essere **conservate per 3 anni**.

## 7. Sanzioni
- Trasporto **senza formulario** o con formulario **incompleto/inesatto**: sanzione amministrativa pecuniaria **da € 1.600 a € 10.000**.
- Per i **rifiuti pericolosi** e per le indicazioni false si applicano sanzioni più gravi (anche penali per i casi previsti dall'art. 258 e seguenti del D.Lgs. 152/2006).

## 8. Transizione cartaceo → digitale (sintesi)
- Dal **13 febbraio 2025**: nuovo modello FIR (Allegato II DM 59/2023) obbligatorio.
- Fino al **15 settembre 2026**: il FIR può ancora essere emesso in **cartaceo**, in alternativa al digitale.
- Dal **16 settembre 2026**: FIR **esclusivamente in formato digitale** (xFIR) per i soggetti obbligati.
- Sanzioni per mancata/incompleta trasmissione dati al RENTRI: in vigore **dal 15 settembre 2026**.

(Dettagli completi nel file `02_RENTRI_tracciabilita_digitale.md`.)
