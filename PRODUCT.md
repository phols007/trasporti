# Product

## Register

product

## Users

Due utenti con contesti opposti, serviti dalla stessa applicazione.

**L'ufficio operativo** (ruoli `admin` e `ufficio`) sta davanti a un monitor grande, in un ufficio con luce naturale, e inserisce dati per ore: anagrafiche, ordini di lavoro, scadenze dei mezzi. Vuole vedere molte righe insieme, muoversi con pochi clic e non perdere il filo fra venti ordini simili. Il suo lavoro è ripetitivo e ha bisogno di velocità, non di accompagnamento.

**L'autista** (ruolo `autista`) apre l'applicazione in cabina, sul telefono, spesso con il sole che batte sullo schermo e a volte con i guanti. Compila una cosa sola: la presa in carico della merce, e più tardi la consegna a destino. La usa poche volte al giorno, quindi non ricorda dove sono i comandi. Ha bisogno di poche cose per schermata, bersagli grandi e nessuna ambiguità su cosa fare adesso.

Il compito da svolgere, per entrambi: portare a termine un trasporto di rifiuti lasciando dietro una traccia documentale che regga a un controllo.

## Product Purpose

Gestionale per un'impresa di trasporto rifiuti conto terzi. Governa il ciclo completo: anagrafiche (azienda, rifiuti con codici EER, trattori, rimorchi, personale, clienti, destinatari), ordini di lavoro multitappa, presa in carico sul campo, consegna a destino, scadenzario dei documenti, controlli automatici di idoneità.

Esiste perché il trasporto rifiuti è governato da adempimenti stretti (D.Lgs. 152/2006, RENTRI, ADR, Albo Gestori Ambientali) dove un formulario incompleto vale una sanzione da 1.600 a 10.000 euro, e dal 16 settembre 2026 il formulario diventa obbligatoriamente digitale. Il successo si misura così: l'operatore non deve ricordare a memoria una scadenza o un requisito, perché l'applicazione lo segnala prima che diventi un problema.

Stato attuale: demo cliente, dati su `localStorage`, nessun backend.

## Brand Personality

Strumento tecnico e preciso. Efficiente, denso di informazione utile, nessun fronzolo. Pensato per chi lo usa ogni giorno e vuole arrivare in fondo a un'operazione senza attriti.

Il tono dei testi è diretto e usa i termini esatti del settore, senza addolcirli: si scrive "presa in carico", "codice EER", "idoneità", perché sono le parole che l'operatore usa già e che compaiono sui documenti. Niente linguaggio rassicurante generico, niente esclamazioni. Quando qualcosa non si può fare, si dice perché.

## Anti-references

**Il gestionale italiano anni 2000.** Niente grigio ferro, bordi in rilievo o incassati, righe alternate nelle tabelle, icone colorate in stile Windows XP, barre degli strumenti affollate. È il riferimento negativo più importante perché è ciò che i concorrenti di questo prodotto somigliano ancora oggi.

**Il portale della pubblica amministrazione.** Niente blu istituzionale, aria da modulistica ministeriale, tipografia stretta e compressa, avvisi legali che soffocano il contenuto.

Da evitare anche il riflesso ovvio del settore: rifiuti e ambiente non significano automaticamente verde con foglioline, illustrazioni di riciclo, immagini di camion. Il verde in questo prodotto è un colore di stato e di accento ereditato dal marchio, non un tema ecologico.

## Design Principles

**Due densità per due compiti.** La cornice (titoli, pannelli, spaziature) è ariosa e dà respiro; le tabelle restano compatte e scansionabili. Chi inserisce dati vuole vedere venti righe, non cinque.

**Lo stato prima di tutto.** In ogni schermata deve leggersi a colpo d'occhio dove sta una pratica e se è conforme. Bozza o Confermato, scaduto o in regola: prima dei dettagli.

**Spiega il vincolo dove nasce.** Se un comando non è disponibile resta visibile e disabilitato, con il motivo accanto. Nessun comando che scompare, nessun avviso generico lontano dalla causa.

**Il campo comanda le priorità sul telefono.** Sul piccolo schermo si progetta per l'autista, non per una versione ridotta della vista d'ufficio: la sua attività è una sola e deve essere raggiungibile subito.

**Niente allarmi inventati.** Si segnala solo ciò che ha un fondamento normativo o è un errore di dato. Una differenza di peso fra partenza e arrivo è fisiologica e va mostrata senza colorarla di rosso.

## Accessibility & Inclusion

Contrasto del testo conforme a WCAG AA. Aree toccabili di almeno 44px sul telefono, perché l'autista può avere i guanti. Stato di focus sempre visibile per la navigazione da tastiera, che in ufficio è il modo più rapido di compilare un modulo. Nessuna informazione veicolata dal solo colore: le pill di stato portano anche il testo.

Nessuna certificazione formale richiesta: è una demo, ma queste sono condizioni di usabilità reale, non adempimenti.
