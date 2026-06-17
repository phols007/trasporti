# Codici CER/EER e Classificazione dei Rifiuti

## 1. Classificazione di base
I rifiuti sono classificati (art. 184 D.Lgs. 152/2006):
- **Secondo l'origine:** rifiuti **urbani** e rifiuti **speciali**.
- **Secondo la pericolosità:** rifiuti **pericolosi** e **non pericolosi**.

Il trasporto professionale tramite FIR riguarda tipicamente i **rifiuti speciali** (pericolosi e non).

## 2. Codice CER / EER
- **CER** = Catalogo Europeo dei Rifiuti; oggi più correttamente **EER** = Elenco Europeo dei Rifiuti.
- È un **codice a 6 cifre** che identifica univocamente la tipologia di rifiuto.
- Struttura a coppie di cifre: **classe** (capitolo 01–20) → **sottoclasse** → **categoria specifica**.
  - Es.: `15 01 06` = imballaggi in materiali misti.
- Un **asterisco `*`** dopo il codice indica un **rifiuto pericoloso** (es. `13 02 05*` oli minerali esausti).

### I 20 capitoli dell'elenco (panoramica)
01 Estrazione/trattamento minerali · 02 Agricoltura/alimentare · 03 Legno, carta · 04 Pelli, tessili · 05 Raffinazione petrolio · 06 Chimica inorganica · 07 Chimica organica · 08 Vernici, adesivi · 09 Industria fotografica · 10 Processi termici · 11 Trattamento superfici metalli · 12 Lavorazione metalli/plastica · 13 Oli e combustibili esausti · 14 Solventi organici · 15 Imballaggi, assorbenti, stracci · 16 Rifiuti non specificati altrove · 17 Costruzioni e demolizioni · 18 Sanitari · 19 Impianti di trattamento rifiuti/acque · 20 Rifiuti urbani e assimilati.

## 3. Codici "a specchio" (voci speculari)
Alcune voci esistono in coppia: una **pericolosa** (con `*`) e una **non pericolosa**. La scelta dipende dalla concentrazione di sostanze pericolose. In questi casi è necessaria la **caratterizzazione analitica** del rifiuto per attribuire correttamente il codice.

## 4. Caratteristiche di pericolo HP 1–15
Un rifiuto è **pericoloso** se possiede almeno una delle caratteristiche **HP 1–HP 15** (Allegato I, Parte IV, D.Lgs. 152/2006 e Reg. UE 1357/2014):
- HP1 Esplosivo · HP2 Comburente · HP3 Infiammabile · HP4 Irritante · HP5 Tossicità specifica per organi bersaglio/aspirazione · HP6 Tossicità acuta · HP7 Cancerogeno · HP8 Corrosivo · HP9 Infettivo · HP10 Tossico per la riproduzione · HP11 Mutageno · HP12 Liberazione di gas tossici · HP13 Sensibilizzante · HP14 Ecotossico · HP15 Rifiuti che possono dar luogo a un'altra sostanza pericolosa.

La caratteristica può essere valutata in base alla **concentrazione di sostanze** o tramite **prove** (Reg. CE 440/2008 o metodi internazionalmente riconosciuti).

## 5. Chi classifica e in base a cosa
La corretta attribuzione del codice e delle caratteristiche di pericolo è effettuata dal **produttore**, sulla base delle **Linee guida SNPA – Delibera 18 maggio 2021, n. 105**.

> Per il gestionale: l'anagrafica rifiuto dovrebbe contenere: codice EER, descrizione, flag pericoloso, classi HP, stato fisico, eventuale dato analitico/scheda di caratterizzazione, eventuali dati ADR (vedi file 05).

## 6. Stato fisico (per FIR e registro)
Valori tipici: solido pulverulento, solido non pulverulento, fangoso palabile, liquido, vischioso/sciropposo, gassoso (raro). Il valore va riportato sul FIR.

## 7. Collegamento con ADR
Per i rifiuti pericolosi anche ai fini del trasporto su strada (merce pericolosa), al codice EER si affianca la classificazione **ADR** (numero ONU, classe, gruppo imballaggio). Vedi `05_ADR_trasporto_merci_pericolose.md`.
