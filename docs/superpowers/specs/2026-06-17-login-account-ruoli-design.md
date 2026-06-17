# Login + Account + Ruoli (Modulo D1) — Design

> Spec di design. Data: 2026-06-17. Aggiunge autenticazione locale, account utente e viste per ruolo all'app trasporto rifiuti. Prerequisito di D2 (presa in carico).

## 1. Scope e avvertenza sicurezza

Login locale con tre ruoli (admin/ufficio/autista) che filtrano nav e viste. L'app è HTML + localStorage senza server: **le password sono salvate in chiaro nel localStorage e il login è lato client** — NON è sicurezza reale (un utente tecnico può aggirarlo). Serve a **separare ruoli e viste**, non a proteggere dati sensibili. Sicurezza vera richiederebbe un backend (fuori scope/architettura attuale). Questa avvertenza va riportata anche in un commento nel codice di `auth.js`.

Fuori scope: presa in carico (D2), recupero password, cifratura, multi-device sync.

## 2. Storage

| Key | Tipo | Contenuto |
|-----|------|-----------|
| `tr_utenti` | array | account: `{ id, username, password, ruolo, autistaId?, nome }` |
| `tr_session` | oggetto | `{ utenteId }` — sessione corrente (persiste fino al logout) |

- `ruolo ∈ 'admin' | 'ufficio' | 'autista'`.
- `autistaId` valorizzato solo per ruolo `autista`: id di un record `Personale` (ruolo autista) → determina "i miei ordini".
- `tr_utenti` usa il CRUD generico dello store (`list/getById/save/remove` con `KEYS.utenti`).
- Sessione: `getSession()/saveSession(obj)/clearSession()` (in localStorage, come gli altri helper singoli).

## 3. Bootstrap

All'avvio, se `list('utenti')` è vuoto, crea l'admin di default:
`{ username: 'admin', password: 'admin', ruolo: 'admin', nome: 'Amministratore' }`.
Se l'utente loggato ha `username==='admin' && password==='admin'`, mostra un avviso non bloccante "Cambia la password di default".

## 4. Autenticazione (`auth.js`, puro)

- `authenticate(utenti, username, password) → utente | null` (match esatto username+password; case-sensitive su password, username trimmato).
- `seedAdminIfEmpty(utenti) → utenti` (ritorna l'array con l'admin se era vuoto; idempotente).
- `ROLES = ['admin', 'ufficio', 'autista']`.
- `SEZIONI_RUOLO`: mappa ruolo → sezioni visibili, usata per filtrare la nav:
  - admin: `['anagrafiche', 'scadenzario', 'ordini', 'autisti', 'utenti']`
  - ufficio: `['anagrafiche', 'scadenzario', 'ordini', 'autisti']`
  - autista: `['mieiordini']`
- `puoVedere(ruolo, sezione) → boolean`.

`auth.js` è DOM- e storage-agnostico (funzioni pure). Unit-testato.

## 5. Schermata login (gate)

- All'avvio `app.js`: se `getSession()` non risolve a un utente valido in `tr_utenti`, mostra la **schermata di login** al posto dell'app (nasconde sidebar/contenuto).
- Form: username, password, **Accedi**. Su submit: `authenticate(...)`; se null → messaggio "Credenziali non valide"; se ok → `saveSession({ utenteId })` e avvia l'app col ruolo.
- La schermata login usa lo stile esistente (pannello centrato, accento verde).

## 6. Nav e viste per ruolo (`app.js`)

- Dopo il login, `buildSidebar` mostra **solo** le sezioni in `SEZIONI_RUOLO[ruolo]`.
- **Admin**: nav completa + gruppo **Utenti**.
- **Ufficio**: come admin senza Utenti.
- **Autista**: solo **I miei ordini** — lista (read-only in D1) degli ordini con `autistaId === utente.autistaId`. (La compilazione presa in carico arriva con D2.)
- Se un ruolo tenta una sezione non permessa (navigazione diretta), `app.js` la ignora/reindirizza alla prima sezione consentita.

## 7. Sezione Utenti (solo admin) — `utenti-ui.js`

CRUD account:
- Campi: username, password, ruolo (select admin/ufficio/autista), **autista collegato** (select dai `Personale` con ruolo autista; mostrato solo se ruolo=autista), nome.
- Lista: nome · username · ruolo. Nuovo / Modifica / Elimina (con conferma). Non si può eliminare l'ultimo admin (almeno un admin deve restare).

## 8. Card utente: cambio utente / logout

La card utente in basso a sinistra è il **controllo per cambiare utente**:
- Mostra sempre **chi sei**: nome + ruolo dell'utente loggato (e avatar con iniziale).
- **Cliccando la card** si apre un piccolo menu con **"Cambia utente"** ed **"Esci"** (entrambi: `clearSession()` → schermata di login, dove si accede come un altro utente). "Cambia utente" è il nome esplicito perché l'utente capisca che da lì passa a un altro account.
- Sostituisce l'attuale prompt "imposta operatore"; il nome operatore per la timeline diventa il `nome` dell'utente loggato.

Così il cambio utente è sempre a portata: card → Cambia utente → login con un altro account.

## 9. Architettura

```
js/
├── auth.js       # NEW — puro: authenticate, seedAdminIfEmpty, ROLES, SEZIONI_RUOLO, puoVedere
├── store.js      # MODIFY — KEYS.utenti + getSession/saveSession/clearSession
├── login-ui.js   # NEW — schermata login + render gate + logout
├── utenti-ui.js  # NEW — gestione account (admin)
└── app.js        # MODIFY — gate sessione all'avvio; nav per ruolo; sezione Utenti/Miei ordini; logout nella card; operatore timeline = utente loggato
```

## 10. Demo

`data/demo.json`: aggiungere `tr_utenti` con admin + un ufficio + due autisti (collegati a `p1`/`p2`), così il login è provabile. Nessuna sessione preimpostata (si parte dal login). Aggiornare il riferimento operatore dove serve.

## 11. Criteri di completamento

- [ ] `auth.js` puro testato: authenticate (ok/errato), seedAdminIfEmpty (idempotente), puoVedere per i 3 ruoli.
- [ ] store: `utenti` CRUD + session helpers, testati.
- [ ] Bootstrap admin default quando nessun utente; avviso password default.
- [ ] Schermata login gate; sessione persiste fino al logout.
- [ ] Nav filtrata per ruolo; admin vede Utenti, ufficio no, autista solo i suoi ordini.
- [ ] Sezione Utenti (admin): CRUD account, autista collegato, vincolo ultimo admin.
- [ ] Card utente mostra chi sei; click → "Cambia utente"/"Esci" → login. Operatore timeline = nome utente loggato.
- [ ] Demo con utenti; login provabile.
- [ ] `node --test` verde; login/ruoli verificati in browser.
