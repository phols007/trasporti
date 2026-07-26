#!/usr/bin/env python3
"""Genera il PDF guida: RENTRI - procedure, endpoint API reali e indirizzi.
Dati estratti dall'ambiente DEMO ufficiale (demoapi.rentri.gov.it/docs), giugno 2026."""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, ListFlowable, ListItem
)

OUT = "documentazione_notebooklm/RENTRI_Integrazione_Procedure_e_Indirizzi.pdf"

ACCENT = colors.HexColor("#1f9d57")
INK = colors.HexColor("#2b2b33")
MUTED = colors.HexColor("#6b6b75")
LINE = colors.HexColor("#dcdce2")
PANEL = colors.HexColor("#f4f6f5")
WARNBG = colors.HexColor("#fbf0d4")
CODEBG = colors.HexColor("#f2f3f5")

styles = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=styles["Title"], textColor=ACCENT, fontSize=21, spaceAfter=4, alignment=TA_LEFT)
SUB = ParagraphStyle("SUB", parent=styles["Normal"], textColor=MUTED, fontSize=10, spaceAfter=12)
H2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=INK, fontSize=13, spaceBefore=13, spaceAfter=6)
BODY = ParagraphStyle("BODY", parent=styles["Normal"], textColor=INK, fontSize=10, leading=14.5, spaceAfter=5)
SMALL = ParagraphStyle("SMALL", parent=styles["Normal"], textColor=MUTED, fontSize=8.4, leading=11.5)
CELL = ParagraphStyle("CELL", parent=styles["Normal"], textColor=INK, fontSize=8.7, leading=11.5)
CODE = ParagraphStyle("CODE", parent=styles["Code"], textColor=INK, fontSize=8.4, leading=11)
CELLH = ParagraphStyle("CELLH", parent=CELL, textColor=colors.white, fontName="Helvetica-Bold")
MONO = ParagraphStyle("MONO", parent=CELL, fontName="Courier", fontSize=8.2, leading=10.5)
WARN = ParagraphStyle("WARN", parent=BODY, fontSize=9.3, leading=13.5)

story = []
def h2(t): story.append(Paragraph(t, H2))
def p(t): story.append(Paragraph(t, BODY))
def sp(h=6): story.append(Spacer(1, h))
def rule(): story.append(HRFlowable(width="100%", thickness=0.6, color=LINE, spaceBefore=3, spaceAfter=7))

def bullets(items):
    story.append(ListFlowable([ListItem(Paragraph(i, BODY), leftIndent=6, value="•") for i in items],
                 bulletType="bullet", bulletColor=ACCENT, leftIndent=10, bulletFontSize=8))
    sp(3)

def steps(items):
    story.append(ListFlowable([ListItem(Paragraph(i, BODY), leftIndent=4) for i in items],
                 bulletType="1", leftIndent=14))
    sp(3)

def table(rows, widths, mono_col=None):
    data = []
    for r, row in enumerate(rows):
        cells = []
        for c, val in enumerate(row):
            if r == 0: st = CELLH
            elif mono_col is not None and c == mono_col: st = MONO
            else: st = CELL
            cells.append(Paragraph(val, st))
        data.append(cells)
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PANEL]),
        ("GRID", (0, 0), (-1, -1), 0.5, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t); sp(7)

def codebox(lines):
    data = [[Paragraph(ln, CODE)] for ln in lines]
    t = Table(data, colWidths=[16.4 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CODEBG),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
    ]))
    story.append(t); sp(7)

def warnbox(t):
    box = Table([[Paragraph(t, WARN)]], colWidths=[16.4 * cm])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), WARNBG),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e3c977")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(box); sp(7)

# ---------- Titolo ----------
story.append(Paragraph("RENTRI — Integrazione del gestionale", H1))
story.append(Paragraph("Procedure operative, autenticazione ed <b>endpoint API reali</b> per FIR digitale (xFIR) e registro "
                       "carico/scarico via interoperabilità. Endpoint estratti dall'OpenAPI ufficiale dell'ambiente DEMO "
                       "(demoapi.rentri.gov.it) — versione giugno 2026.", SUB))
rule()

# ---------- 1 ----------
h2("1. In sintesi")
p("Il RENTRI <b>non si usa via email</b>. Un gestionale si integra tramite i <b>servizi di interoperabilità REST</b> "
  "esposti via OpenAPI 3, oppure si opera a mano dal portale web. Mappatura CRUD: <b>POST</b>=crea, <b>GET</b>=leggi, "
  "<b>PUT</b>=aggiorna/cambia stato, <b>DELETE</b>=elimina.")

# ---------- 2 ----------
h2("2. Indirizzi ufficiali (URL)")
table([
    ["Risorsa", "Indirizzo"],
    ["Portale RENTRI (produzione)", "https://www.rentri.gov.it/"],
    ["Ambiente DEMO (portale)", "https://demo.rentri.gov.it/"],
    ["Base API — PRODUZIONE", "https://api.rentri.gov.it/"],
    ["Base API — DEMO", "https://demoapi.rentri.gov.it/"],
    ["Catalogo OpenAPI/Swagger — PROD", "https://api.rentri.gov.it/docs"],
    ["Catalogo OpenAPI/Swagger — DEMO", "https://demoapi.rentri.gov.it/docs"],
    ["Supporto / FAQ", "https://supporto.rentri.gov.it/"],
], [6.0 * cm, 10.4 * cm], mono_col=1)
p("Pattern del path: <font face='Courier'>https://&lt;host&gt;/&lt;api&gt;/v&lt;major&gt;.&lt;minor&gt;/&lt;risorsa&gt;</font> "
  "— es. <font face='Courier'>https://demoapi.rentri.gov.it/anagrafiche/v1.0/operatore</font>.")

# ---------- 3 ----------
h2("3. Catalogo API (servizi di interoperabilità)")
table([
    ["API", "Ver.", "A cosa serve", "Base path (DEMO)"],
    ["formulari", "v1.0", "FIR digitale (xFIR): ciclo completo", "/formulari/v1.0"],
    ["vidimazione-formulari", "v1.0", "Blocchi FIR vidimati, copia cartacea, verifica", "/vidimazione-formulari/v1.0"],
    ["dati-registri", "v1.0", "Movimenti del registro cronologico C/S", "/dati-registri/v1.0"],
    ["anagrafiche", "v1.0", "Operatori, siti, registri, deleghe; controlli iscrizione/albo", "/anagrafiche/v1.0"],
    ["codifiche", "v1.0", "Tabelle di lookup (EER, ADR, comuni, unità misura...)", "/codifiche/v1.0"],
    ["ca-rentri", "v1.0", "Firma remota: credenziali e firma hash (app mobile)", "/ca-rentri/v1.0"],
], [3.6 * cm, 1.0 * cm, 6.6 * cm, 5.2 * cm], mono_col=3)
p("In <b>produzione</b> stesso path con host <font face='Courier'>api.rentri.gov.it</font>. Catalogo completo e schemi "
  "dati navigabili su <font face='Courier'>/docs</font> (Stoplight + Swagger).")

# ---------- 4 ----------
h2("4. Accreditamento e certificati (prerequisiti)")
steps([
    "<b>Iscrizione</b> dell'azienda al RENTRI (trasportatori professionali = Fase 1).",
    "<b>Accesso area riservata</b> con SPID/CNS/CIE da parte del «rappresentante» (poteri verificati su Registro Imprese).",
    "<b>Accreditamento operatori</b> dall'area riservata; il rappresentante può nominare «incaricati».",
    "<b>Certificato per la firma del JWT</b>, due opzioni: (a) certificato qualificato AgID/eIDAS intestato a rappresentante/incaricato/sigillo dell'operatore; oppure (b) <b>Certificato di dominio RENTRI</b> (sigillo) emesso dal sistema via operazione «Interoperabilità» — scaricato come file <font face='Courier'>.p12</font> (PKCS#12, chiave privata + X.509) con password generata alla prima emissione.",
])
warnbox("<b>DEMO e PRODUZIONE sono ambienti separati.</b> Certificati e dati creati in demo <b>non sono trasferibili</b> "
        "in produzione: vanno ri-emessi/reinseriti. Il certificato di dominio RENTRI vale <b>solo</b> dentro il RENTRI, "
        "non come firma esterna.")

# ---------- 5 ----------
h2("5. Autenticazione delle chiamate (JWT — pattern AgID ID_AUTH_REST_02)")
p("Ogni request porta un token <b>JWT firmato (JWS)</b> nell'header <font face='Courier'>Authorization: Bearer ...</font>. "
  "Firma col certificato riconosciuto in RENTRI.")
p("<b>Header JWT:</b> <font face='Courier'>alg</font> (es. RS256/ES256), <font face='Courier'>typ</font>=JWT, "
  "<font face='Courier'>x5c</font> = catena certificato X.509 in Base64.")
p("<b>Payload (claims):</b> <font face='Courier'>iat</font>, <font face='Courier'>nbf</font>, <font face='Courier'>exp</font> "
  "(epoch); <font face='Courier'>iss</font> = identificativo del certificato; <font face='Courier'>jti</font> = id univoco; "
  "<font face='Courier'>aud</font> = <b>rentrigov.demo.api</b> (demo) / <b>rentrigov.api</b> (produzione).")
codebox([
    "Authorization: Bearer eyJhbGciOiJSUzI1NiIs...",
    "header  { \"alg\":\"RS256\", \"typ\":\"JWT\", \"x5c\":[\"MIIH9j...\"] }",
    "payload { \"jti\":\"44ad6ba0-...\", \"aud\":\"rentrigov.demo.api\",",
    "          \"iss\":\"04527551008\", \"iat\":..., \"nbf\":..., \"exp\":... }",
])
p("<b>Integrità (POST/PUT con body JSON):</b> aggiungere header <font face='Courier'>Agid-JWT-Signature</font> "
  "(pattern AgID <b>INTEGRITY_REST_01</b>) per garantire l'integrità del payload.")

# ---------- 6 ----------
h2("6. Endpoint principali — FIR digitale  (API formulari, base /formulari/v1.0)")
table([
    ["Metodo", "Path", "Azione"],
    ["POST", "/", "Crea un nuovo FIR (bozza)"],
    ["PUT", "/{numero_fir}", "Aggiorna dati FIR"],
    ["POST", "/{numero_fir}/trasporto", "Inserisce dati trasporto (autista, veicolo, data/ora)"],
    ["POST", "/{numero_fir}/quantita", "Imposta quantità/colli"],
    ["POST", "/{numero_fir}/hash", "Calcola hash del documento da firmare"],
    ["POST", "/{numero_fir}/acquisizione-firma", "Acquisisce la firma sul FIR"],
    ["GET / POST", "/{numero_fir}/xfir", "Scarica / carica il file xFIR"],
    ["POST", "/xfir/valida", "Valida formalmente un xFIR"],
    ["GET", "/{numero_fir}/stato", "Stato corrente del FIR"],
    ["GET", "/{numero_fir}/azioni", "Azioni ammesse sul FIR"],
    ["GET", "/{numero_fir}/pdf", "PDF del formulario"],
    ["POST", "/{numero_fir}/accettazione", "Accettazione a destino (totale/parziale)"],
    ["POST", "/{numero_fir}/respingi", "Respingimento a destino"],
    ["POST", "/{numero_fir}/annulla-fir", "Annullamento del FIR"],
], [2.2 * cm, 6.6 * cm, 7.6 * cm], mono_col=1)
p("<b>Pattern asincrono:</b> molte operazioni restituiscono un <font face='Courier'>transazione_id</font>; lo stato/esito "
  "si recupera con <font face='Courier'>GET /{transazione_id}/status</font> e <font face='Courier'>GET /{transazione_id}/result</font>. "
  "Trasmissioni in <font face='Courier'>/trasmissioni/...</font> (operatore / soggetto-delegato).")

# ---------- 7 ----------
h2("7. Endpoint — Registro C/S, Vidimazione, Codifiche, Anagrafiche, Firma remota")
table([
    ["API / scopo", "Endpoint chiave"],
    ["dati-registri — movimenti",
     "POST /operatore/{id_registro}/movimenti · POST /operatore/{id_registro}/valida · "
     "GET /operatore/{id_registro}/movimenti · GET /{transazione_id}/status|result"],
    ["vidimazione-formulari — blocchi",
     "GET / (blocchi) · POST /{codice_blocco} · GET /{codice_blocco}/{progressivo}/pdf · GET /verifica/{numero_fir}"],
    ["anagrafiche — registri/controlli",
     "POST /registri · GET /operatore/{num_iscr}/siti · "
     "GET /operatore/{id}/controllo-iscrizione · /controllo-autorizzazione-albo"],
    ["codifiche — lookup",
     "GET /lookup/codici-eer · /caratteristiche-pericolo · /adr-classi · /unita-misura · "
     "/stati-fisici · /comuni · /causali-operazione"],
    ["ca-rentri — firma remota",
     "POST /signatures/sign-hash · POST /credentials · GET /credentials/{id}/status · "
     "POST /credentials/authorize"],
], [4.2 * cm, 12.2 * cm], mono_col=1)
p("Tutti gli endpoint espongono anche <font face='Courier'>GET /status</font> (health check del servizio).")

# ---------- 8 ----------
h2("8. Procedura di integrazione passo-passo")
steps([
    "Iscrivi e accredita l'azienda; emetti il <b>certificato di dominio RENTRI (.p12)</b> dall'area riservata.",
    "Lavora prima in <b>DEMO</b>: studia l'OpenAPI su demoapi.rentri.gov.it/docs, scarica gli schemi XSD (xFIR, movimenti).",
    "Implementa nel gestionale: generazione+firma del <b>JWT</b> (header x5c, claims, aud) e header <font face='Courier'>Agid-JWT-Signature</font> sui POST/PUT.",
    "Carica le <b>codifiche</b> (codici EER, unità misura, ADR, comuni) da <font face='Courier'>/codifiche/v1.0/lookup/...</font>.",
    "Ciclo FIR: <font face='Courier'>POST /</font> → trasporto/quantità → <font face='Courier'>hash</font> → <font face='Courier'>acquisizione-firma</font> → <font face='Courier'>xfir</font> → trasmissione; segui <font face='Courier'>transazione_id</font> con status/result.",
    "Registro C/S: <font face='Courier'>POST /dati-registri/v1.0/operatore/{id}/valida</font> poi <font face='Courier'>.../movimenti</font>.",
    "Collauda il ciclo completo in DEMO, poi passa a <b>PRODUZIONE</b>: host <font face='Courier'>api.rentri.gov.it</font>, <font face='Courier'>aud=rentrigov.api</font>, ri-emetti i certificati.",
    "Rispetta scadenze di trasmissione e attiva la conservazione sostitutiva (CAD).",
])

# ---------- 9 ----------
h2("9. Scadenze e obblighi")
table([
    ["Data", "Adempimento"],
    ["13 feb 2025", "Nuovo modello FIR obbligatorio (cartaceo o digitale)."],
    ["fino al 15 set 2026", "FIR ancora ammesso in cartaceo."],
    ["16 set 2026", "FIR esclusivamente digitale (xFIR) per i soggetti obbligati."],
    ["dal 15 set 2026", "Sanzioni per mancata/incompleta trasmissione dati al RENTRI."],
    ["Trasmissione diretta", "Entro fine mese successivo alla registrazione."],
    ["Tramite delegato", "Entro fine secondo mese successivo."],
    ["Conservazione", "FIR e registri digitali per 3 anni (conservazione sostitutiva CAD)."],
], [3.5 * cm, 12.9 * cm])

# ---------- Fonti ----------
h2("Fonti")
story.append(Paragraph(
    "• Documentazione interoperabilità RENTRI — demoapi.rentri.gov.it/docs (menu.json, /docs/&lt;api&gt;/v1.0 OpenAPI), api.rentri.gov.it/docs<br/>"
    "• Pagine tecniche: «Autenticazione e integrità» (pattern AgID ID_AUTH_REST_02 / INTEGRITY_REST_01), «Accreditamento e certificati», «Indicazioni preliminari»<br/>"
    "• Linee guida interoperabilità tecnica PA — agid.gov.it<br/>"
    "• Portale RENTRI — rentri.gov.it · Supporto — supporto.rentri.gov.it<br/>"
    "• Documentazione interna progetto: 01_FIR, 02_RENTRI (cartella documentazione_notebooklm)",
    SMALL))
sp(6)
story.append(Paragraph(
    "Endpoint estratti dalle specifiche OpenAPI v1.0 dell'ambiente DEMO (giugno 2026). I path possono variare per "
    "versione: verificare sempre /docs prima dell'implementazione. Elenco endpoint non esaustivo (selezione operativa).",
    SMALL))

doc = SimpleDocTemplate(OUT, pagesize=A4,
                        leftMargin=2.3 * cm, rightMargin=2.3 * cm, topMargin=2 * cm, bottomMargin=1.8 * cm,
                        title="RENTRI - Integrazione: procedure, endpoint e indirizzi",
                        author="Gestionale Trasporto Rifiuti")
doc.build(story)
print("OK ->", OUT)
