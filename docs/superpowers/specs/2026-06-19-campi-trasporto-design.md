# Campi Extra Ordine Trasporto (Modulo F.1) — Design

> Spec di design. Data: 2026-06-19. Aggiunge campi gestionali agli ordini di categoria `trasporto` (vettore, tariffa, riferimento, tipo servizio, consegna). Estende il Modulo F.

## 1. Scope

Solo gli ordini con `categoria === 'trasporto'` acquisiscono nuovi campi a livello ordine. Gli ordini `rifiuti` sono invariati. Cambiamento puro di dati + UI; nessuna logica/idoneità/numerazione toccata.

Fuori scope: fatturazione, listini, generazione DDT, calcoli automatici tariffa.

## 2. Campi (su `ordine`, solo trasporto)

```js
vettore: { nominativo, piva, targa },      // vuoto = mezzo proprio
tariffa: { imponibile, iva, modalita },    // modalita ∈ 'a viaggio' | 'a peso' | 'a km'
riferimentoCliente,                        // stringa (n. ordine cliente / commessa)
tipoServizio,                              // ∈ 'completo' | 'groupage' | 'espresso' | 'dedicato'
consegnaPrevista                           // ISO datetime (data/ora consegna prevista)
```

Tutti opzionali. Assenti sugli ordini rifiuti.

## 3. UI

### Form (`ordini-ui.js` `showForm`, solo `cat === 'trasporto'`)
Fieldset **"Dettagli trasporto"** dopo le tappe, con:
- **Vettore** (gruppo): nominativo (text), P.IVA (text), targa esterna (text).
- **Tariffa** (gruppo): imponibile (text), IVA (text), modalità (select: a viaggio / a peso / a km).
- **Riferimento cliente** (text).
- **Tipo servizio** (select: completo / groupage / espresso / dedicato).
- **Consegna prevista** (datetime-local).

I valori si salvano su `o.vettore`, `o.tariffa`, `o.riferimentoCliente`, `o.tipoServizio`, `o.consegnaPrevista`. Per `cat === 'rifiuti'` il fieldset non è reso.

### Dettaglio (`showDetail`, solo `categoria === 'trasporto'`)
Pannello **"Dettaglio trasporto"** con: Vettore (nominativo · P.IVA · targa, oppure "mezzo proprio" se vuoto), Tariffa (imponibile + IVA + modalità), Riferimento cliente, Tipo servizio, Consegna prevista. Valori vuoti → "—".

## 4. Demo

`data/demo.json`: all'ordine `o5` (trasporto) aggiungere valori d'esempio (vettore mezzo proprio vuoto, tariffa imponibile + modalità "a viaggio", riferimento "ORD-2026-114", tipoServizio "dedicato", consegnaPrevista).

## 5. Architettura

Solo `js/ordini-ui.js` (form: fieldset trasporto; detail: pannello trasporto) e `data/demo.json`. Nessun nuovo modulo, nessuna logica pura, nessun test nuovo (dati puri). `node --check` + suite esistente verde.

## 6. Criteri di completamento

- [ ] Form trasporto mostra il fieldset "Dettagli trasporto" (vettore/tariffa/riferimento/tipo servizio/consegna); rifiuti no.
- [ ] I campi si salvano sull'ordine e si ricaricano in modifica.
- [ ] Dettaglio trasporto mostra il pannello "Dettaglio trasporto"; rifiuti no.
- [ ] Demo o5 con valori d'esempio.
- [ ] `node --test` verde; verifica in browser (form + dettaglio trasporto).
