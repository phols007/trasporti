# Design

Sistema visivo del gestionale Trasporto Rifiuti. Documenta il sistema **obiettivo**, definito a partire da due schermate di riferimento fornite dal cliente e dai principi in `PRODUCT.md`.

## Visual Theme

Strumento tecnico in luce diurna. La scena che decide il tema: un impiegato inserisce venti ordini di fila su un monitor grande in un ufficio con le finestre, e lo stesso applicativo lo apre l'autista in cabina col sole che batte sul telefono. Il tema è quindi **chiaro**, senza alternativa scura: un'interfaccia scura sarebbe illeggibile in cabina e fuori contesto in ufficio di giorno.

Due densità coesistono per scelta. La cornice (titoli di pagina, pannelli di sezione, spaziature) è ariosa e dà gerarchia; le tabelle di dati restano compatte, perché chi fa data-entry vuole vedere venti righe insieme.

## Color

**Strategia: restrained.** Neutri tinti verso l'hue del marchio, un solo accento usato sotto il 10% della superficie. La scelta segue la densità informativa: in una tabella di scadenze il colore deve significare qualcosa (scaduto, in scadenza, in regola), quindi non può essere anche decorazione.

Tutti i colori in OKLCH. Nessun `#000` e nessun `#fff`: i neutri sono tinti verso l'hue 152 con croma 0.002 a 0.012, quanto basta perché la scala appartenga al marchio senza virare al verde.

| Token | Valore | Reso | Uso |
|-------|--------|------|-----|
| `--bg` | `oklch(0.995 0.002 152)` | `#fcfefd` | Fondo pagina, righe inset |
| `--surface-nav` | `oklch(0.985 0.003 152)` | `#f7faf8` | Fondo della sidebar, secondo livello neutro |
| `--panel` | `oklch(0.972 0.005 152)` | `#f3f7f4` | Fondo dei pannelli di sezione |
| `--hover` | `oklch(0.955 0.007 152)` | `#edf1ee` | Stato hover, chip icona |
| `--line` | `oklch(0.925 0.005 152)` | `#e4e7e4` | Bordi e separatori |
| `--line-soft` | `oklch(0.955 0.004 152)` | `#eef1ef` | Separatori interni alle liste |
| `--ink` | `oklch(0.30 0.010 152)` | `#2a2f2b` | Testo primario, 13.5:1 |
| `--ink-soft` | `oklch(0.43 0.012 152)` | `#4b524d` | Valori nelle righe dati, 7.9:1 |
| `--muted` | `oklch(0.548 0.011 152)` | `#6c736e` | Etichette, descrizioni, 4.5:1 |
| `--accent` | `oklch(0.552 0.130 152)` | `#23874a` | Azione primaria, stato attivo |
| `--accent-ink` | `oklch(0.470 0.120 152)` | `#0a6d37` | Testo su fondo accento chiaro |
| `--accent-bg` | `oklch(0.945 0.040 152)` | `#daf5e0` | Pill in regola, voce nav attiva |
| `--rosso` | `oklch(0.544 0.170 27)` | `#bf3a34` | Scaduto, errore |
| `--rosso-bg` | `oklch(0.940 0.028 27)` | `#fee5e1` | Fondo delle pill di errore |
| `--giallo` | `oklch(0.540 0.100 80)` | `#8d671d` | In scadenza, attenzione |
| `--giallo-bg` | `oklch(0.955 0.045 90)` | `#fcf0cf` | Fondo delle pill di attenzione |

Ogni coppia testo/fondo verifica WCAG AA (4.5:1) per il testo normale. I valori sono stati risolti numericamente, non stimati: `--muted` è stato scurito da `oklch(0.637 …)` perché al valore precedente dava 3.45:1 e non passava, e `--accent` è stato scurito perché il bianco sopra dava 4.02:1.

Nessuna informazione è veicolata dal solo colore: ogni pill porta anche il testo dello stato.

## Typography

`system-ui` come unica famiglia. Nessun font remoto: il vincolo tecnico è zero dipendenze esterne, e per un applicativo di data-entry il font di sistema è anche la scelta più leggibile alle dimensioni piccole.

Scala fissa in rem, non fluida: gli utenti guardano a DPI costante e un titolo che si ridimensiona non serve a un applicativo. I passi restano contenuti fra 1.125 e 1.2, come vuole un'interfaccia di prodotto: qui gli elementi tipografici sono molti e un contrasto esagerato produce rumore invece di gerarchia.

| Ruolo | Dimensione | Peso | Note |
|-------|------------|------|------|
| Titolo di pagina | 1.5rem (24px) | 700 | Uno per schermata, sostituisce il breadcrumb come ancora |
| Titolo di sezione | 1.125rem (18px) | 650 | Dentro il pannello, dopo l'eyebrow |
| Corpo | 0.9375rem (15px) | 400 | Base del documento |
| Piccolo | 0.8125rem (13px) | 400 | Descrizioni, annotazioni, celle di tabella |
| Eyebrow | 0.6875rem (11px) | 600 | Maiuscolo, `letter-spacing: 0.08em`, colore muted |

Rapporti: 15 a 18 vale 1.20, 18 a 24 vale 1.33. Le misure sotto il corpo (13px, 11px) sono livelli di annotazione, non passi di gerarchia.

Lunghezza di riga limitata a 68ch sui testi descrittivi.

## Components

**Titolo di pagina** (`.page-title`). Un h1 per schermata, in alto nel contenuto. Sostituisce il breadcrumb minuscolo come punto di orientamento; il percorso resta nella topbar in secondo piano.

**Sezione** (`.section`). Pannello dal raggio ampio su fondo `--panel`, padding generoso. Contiene in ordine: eyebrow, titolo di sezione, descrizione di una riga, contenuto. Non tutte le sezioni hanno tutti gli elementi: l'eyebrow e la descrizione compaiono solo se dicono qualcosa che il titolo non dice già.

**Righe dati** (`.rows` con `.row`). Lista di righe su fondo `--bg` dentro un pannello, ognuna con chip icona opzionale, etichetta eyebrow e valore. È il pattern per i dati in sola lettura (anagrafica azienda, riepiloghi). Non sono schede annidate: sono una lista inset con separatori, e non vanno mai nidificate a loro volta.

**Chip icona** (`.row-icon`). Quadrato dagli angoli arrotondati su fondo `--hover`, icona in tratto da 1.6px. Serve a dare un'ancora visiva alla riga, non a decorare: si usa solo quando l'icona identifica il tipo di dato.

**Pill di stato** (`.pill` con varianti). Testo breve su fondo tinto. Varianti per stato documento (`ok`, `in_scadenza`, `scaduto`) e stato ordine (`Bozza`, `Confermato`, `In-trasporto`, `Concluso`).

**Banner** (`.banner` con varianti `ok`, `warn`, `err`). Avviso a piena larghezza con fondo tinto e testo dello stesso hue. Serve per messaggi che riguardano l'intera schermata; per i rilievi puntuali si usa `.warn` con il pallino.

**Pulsanti**. `.btn` neutro con bordo, `.btn-primary` pieno in accento con testo bianco, `.btn-add` quadrato per l'azione di aggiunta in testa alla lista, `.segmented` per la scelta singola fra poche opzioni. Lo stato disabilitato è sempre visibile e accompagnato dal motivo (`.action-motivo`), mai un comando che scompare.

**Tabella**. Compatta per scelta: intestazioni in eyebrow, celle a 13px, separatore sottile. Su schermo piccolo scorre in orizzontale dentro il pannello invece di rompere il layout.

**Sidebar**. Cartelle richiudibili (`.nav-folder`) con chevron, voci figlie rientrate. Su schermo piccolo diventa un pannello a scomparsa richiamato da un pulsante nella topbar.

## Layout

Guscio a due colonne: sidebar da 260px e area principale. Il contenuto sta in una colonna con `max-width: 72rem` per non stirare le tabelle su monitor larghi.

Ritmo di spaziatura variabile, non uniforme: 1.75rem dentro i pannelli, 1.25rem fra i pannelli, 0.35rem fra eyebrow e titolo, 1.25rem fra descrizione e contenuto. Il raggio cresce con l'elemento: 10px sui controlli, 14px sulle righe inset, 18px sui pannelli.

**Soglia mobile a 860px.** Sotto: sidebar a scomparsa, contenuto a piena larghezza, aree toccabili di almeno 44px, tabelle a scorrimento orizzontale, riepiloghi a una colonna.

## Motion

Sobria e breve. Transizioni da 160ms a 220ms con `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out-quint). Si animano solo `transform` e `opacity`, mai proprietà di layout. Il pannello a scomparsa entra in `translateX`. Nessun rimbalzo, nessun elastico. `prefers-reduced-motion` azzera le durate.
