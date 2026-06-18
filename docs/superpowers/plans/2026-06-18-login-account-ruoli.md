# Login + Account + Ruoli (D1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a client-side login with three roles (admin/ufficio/autista) that gates the app, scopes the sidebar per role, lets an admin manage accounts, and switches user from the bottom user card.

**Architecture:** Extends the existing vanilla-JS / localStorage app. A pure `auth.js` (unit-tested) holds authentication + the role→sections map. `store.js` gains a `utenti` key and session helpers. `login-ui.js` renders the login gate; `utenti-ui.js` is the admin account manager. `app.js` gains a session gate at bootstrap, role-filtered nav, an autista "I miei ordini" view, and a switch-user/logout user card.

**Tech Stack:** HTML5, CSS, vanilla ES modules, `localStorage`, Node built-in test runner (`node --test`).

## Global Constraints

- No external runtime dependencies, no bundler. `package.json` already has `{ "type": "module" }`.
- **Security caveat (must appear as a comment at the top of `auth.js`):** login is client-side, passwords are stored in plaintext in localStorage — this is NOT real security, only role/view separation.
- New storage keys: `tr_utenti` (array), `tr_session` (object `{ utenteId }`). `tr_`-prefix convention.
- Roles: `'admin' | 'ufficio' | 'autista'`. Sections per role: admin `[anagrafiche, scadenzario, ordini, autisti, utenti]`, ufficio `[anagrafiche, scadenzario, ordini, autisti]`, autista `[mieiordini]`. (`autisti` section itself ships in D2; in D1 it simply isn't rendered yet.)
- Default admin when no users exist: `{ username:'admin', password:'admin', ruolo:'admin', nome:'Amministratore' }`. Warn on login with default credentials.
- The logged-in user's `nome` becomes the timeline operator (`settings.operatore`), so existing ordini timeline code keeps working unchanged.
- Tests run with `node --test`; app served via `python3 -m http.server` (login needs http).

---

## File Structure

```
js/
├── auth.js       # NEW — pure: authenticate, seedAdminIfEmpty, ROLES, SEZIONI_RUOLO, puoVedere
├── store.js      # MODIFY — KEYS.utenti + KEYS.session + getSession/saveSession/clearSession
├── login-ui.js   # NEW — login overlay, hide/show app chrome
├── utenti-ui.js  # NEW — admin account CRUD
└── app.js        # MODIFY — session gate, role nav, miei-ordini, switch-user card
data/demo.json    # MODIFY — add tr_utenti
style.css         # MODIFY — login overlay, user menu
test/
├── auth.test.js  # NEW
└── store.test.js # MODIFY — utenti + session
```

Run app: `python3 -m http.server 8000` → `http://localhost:8000`. Run tests: `node --test`.

---

## Task 1: auth.js (pure)

**Files:**
- Create: `js/auth.js`
- Test: `test/auth.test.js`

**Interfaces:**
- Produces: `ROLES`, `SEZIONI_RUOLO` (object role→string[]), `puoVedere(ruolo, sezione)→bool`, `authenticate(utenti, username, password)→utente|null` (username trimmed, exact match), `seedAdminIfEmpty(utenti)→utenti` (returns array with default admin if input empty; idempotent otherwise).

- [ ] **Step 1: Write the failing tests**

```js
// test/auth.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, SEZIONI_RUOLO, puoVedere, authenticate, seedAdminIfEmpty } from '../js/auth.js';

const utenti = [
  { id: 'u1', username: 'admin', password: 'admin', ruolo: 'admin', nome: 'Amm' },
  { id: 'u2', username: 'mario', password: 'pw', ruolo: 'autista', nome: 'Mario', autistaId: 'p1' },
];

test('authenticate matches username (trimmed) + password', () => {
  assert.equal(authenticate(utenti, ' mario ', 'pw').id, 'u2');
  assert.equal(authenticate(utenti, 'mario', 'wrong'), null);
  assert.equal(authenticate(utenti, 'nobody', 'x'), null);
});

test('seedAdminIfEmpty creates default admin only when empty', () => {
  const seeded = seedAdminIfEmpty([]);
  assert.equal(seeded.length, 1);
  assert.equal(seeded[0].username, 'admin');
  assert.equal(seeded[0].ruolo, 'admin');
  assert.deepEqual(seedAdminIfEmpty(utenti), utenti);
});

test('puoVedere reflects role sections', () => {
  assert.equal(puoVedere('admin', 'utenti'), true);
  assert.equal(puoVedere('ufficio', 'utenti'), false);
  assert.equal(puoVedere('autista', 'anagrafiche'), false);
  assert.equal(puoVedere('autista', 'mieiordini'), true);
});

test('ROLES has the three roles', () => {
  assert.deepEqual(ROLES, ['admin', 'ufficio', 'autista']);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/auth.test.js`
Expected: FAIL — `Cannot find module '../js/auth.js'`.

- [ ] **Step 3: Write the implementation**

```js
// js/auth.js
// AVVERTENZA SICUREZZA: login lato client. Le password sono in chiaro nel
// localStorage e questa autenticazione NON è sicurezza reale: serve solo a
// separare ruoli e viste. Per sicurezza vera serve un backend.
export const ROLES = ['admin', 'ufficio', 'autista'];

export const SEZIONI_RUOLO = {
  admin: ['anagrafiche', 'scadenzario', 'ordini', 'autisti', 'utenti'],
  ufficio: ['anagrafiche', 'scadenzario', 'ordini', 'autisti'],
  autista: ['mieiordini'],
};

export function puoVedere(ruolo, sezione) {
  return (SEZIONI_RUOLO[ruolo] || []).includes(sezione);
}

export function authenticate(utenti, username, password) {
  const u = String(username || '').trim();
  return (utenti || []).find((x) => x.username === u && x.password === password) || null;
}

export function seedAdminIfEmpty(utenti) {
  if (utenti && utenti.length) return utenti;
  return [{ id: 'u-admin', username: 'admin', password: 'admin', ruolo: 'admin', nome: 'Amministratore' }];
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/auth.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add js/auth.js test/auth.test.js
git commit -m "feat: pure auth module (authenticate, roles, sections)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: store — utenti + session

**Files:**
- Modify: `js/store.js`
- Test: `test/store.test.js`

**Interfaces:**
- Produces: `KEYS.utenti = 'tr_utenti'`, `KEYS.session = 'tr_session'`; `getSession()→object` (`{}` if unset), `saveSession(obj)→obj`, `clearSession()→void`. `utenti` reuses generic `list/getById/save/remove`.

- [ ] **Step 1: Write the failing tests**

```js
// append to test/store.test.js (imports grouped at top)
import { getSession, saveSession, clearSession } from '../js/store.js';

test('utenti uses generic CRUD', () => {
  setBackend(memoryBackend());
  const u = save('utenti', { username: 'a', ruolo: 'admin' });
  assert.equal(list('utenti')[0].username, 'a');
  assert.equal(getById('utenti', u.id).ruolo, 'admin');
});

test('session save/get/clear', () => {
  setBackend(memoryBackend());
  assert.deepEqual(getSession(), {});
  saveSession({ utenteId: 'u1' });
  assert.equal(getSession().utenteId, 'u1');
  clearSession();
  assert.deepEqual(getSession(), {});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/store.test.js`
Expected: FAIL — `getSession is not a function`.

- [ ] **Step 3: Write the implementation**

In `js/store.js`, add to the `KEYS` object:

```js
  utenti: 'tr_utenti',
  session: 'tr_session',
```

Add the session helpers next to `getSettings`/`saveSettings`:

```js
export function getSession() {
  return read(KEYS.session) || {};
}

export function saveSession(obj) {
  write(KEYS.session, obj);
  return obj;
}

export function clearSession() {
  backend.removeItem(KEYS.session);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/store.test.js`
Expected: PASS (existing + 2 new).

- [ ] **Step 5: Commit**

```bash
git add js/store.js test/store.test.js
git commit -m "feat: utenti key and session helpers in store

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Login gate + login-ui + switch-user card

**Files:**
- Create: `js/login-ui.js`
- Modify: `js/app.js` (imports, bootstrap gate, seedUsers, startApp/onLogin/logout, user card)
- Modify: `style.css` (login overlay + user menu)

**Interfaces:**
- Consumes: `authenticate`, `seedAdminIfEmpty` (auth.js); `list`, `getById`, `getSession`, `saveSession`, `clearSession`, `save`, `getSettings`, `saveSettings` (store.js).
- Produces: `login-ui.js` exports `showLogin(onSuccess)` (renders overlay, hides app chrome; on valid login removes overlay, restores chrome, calls `onSuccess(utente)`). `app.js` gates the app behind a session and routes login/logout.

- [ ] **Step 1: Write login-ui.js**

```js
// js/login-ui.js
import { list } from './store.js';
import { authenticate } from './auth.js';

function chrome(display) {
  const s = document.getElementById('sidebar'); const m = document.querySelector('.main');
  if (s) s.style.display = display; if (m) m.style.display = display;
}

export function showLogin(onSuccess) {
  chrome('none');
  document.getElementById('login-overlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'login-overlay'; ov.className = 'login-overlay';
  ov.innerHTML = `<form class="login-box">
    <h1>Trasporto Rifiuti</h1>
    <label><span>Utente</span><input name="u" autocomplete="username" autofocus></label>
    <label><span>Password</span><input name="p" type="password" autocomplete="current-password"></label>
    <div class="login-err" hidden></div>
    <button class="btn btn-primary" type="submit">Accedi</button>
  </form>`;
  document.body.append(ov);
  ov.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const u = ov.querySelector('[name="u"]').value;
    const p = ov.querySelector('[name="p"]').value;
    const utente = authenticate(list('utenti'), u, p);
    if (!utente) {
      const er = ov.querySelector('.login-err'); er.hidden = false; er.textContent = 'Credenziali non valide';
      return;
    }
    ov.remove(); chrome(''); onSuccess(utente);
  });
}
```

- [ ] **Step 2: Add imports + session helpers to app.js**

In `js/app.js`, extend imports:

```js
import * as loginUI from './login-ui.js';
import { seedAdminIfEmpty, SEZIONI_RUOLO, puoVedere } from './auth.js';
```

and ensure the store import includes `getById, getSession, saveSession, clearSession` (add any missing). Add a module-level `let activeUser = null;` near `let current = 'rifiuti';`.

- [ ] **Step 3: Replace bootstrap with a session gate**

Replace the existing `bootstrap` function and its call with:

```js
function seedUsers() {
  if (list('utenti').length === 0) {
    for (const u of seedAdminIfEmpty([])) save('utenti', u);
  }
}

function currentUser() {
  const s = getSession();
  return s.utenteId ? getById('utenti', s.utenteId) : null;
}

function startApp(user) {
  activeUser = user;
  saveSettings({ ...getSettings(), operatore: user.nome });
  setupUserCard();
  const first = (SEZIONI_RUOLO[user.ruolo] || ['anagrafiche'])[0];
  goToSection(first);
  if (user.username === 'admin' && user.password === 'admin') {
    setTimeout(() => alert('Stai usando le credenziali di default (admin/admin). Cambia la password nella sezione Utenti.'), 300);
  }
}

function onLogin(user) { saveSession({ utenteId: user.id }); startApp(user); }

function logout() { clearSession(); activeUser = null; loginUI.showLogin(onLogin); }

async function bootstrap() {
  try { await loadCatalog(); } catch (e) { console.warn('catalogo EER non caricato', e); }
  seedIfEmpty();
  seedUsers();
  const u = currentUser();
  if (!u) { loginUI.showLogin(onLogin); return; }
  startApp(u);
}

bootstrap();
```

- [ ] **Step 4: Add goToSection + setupUserCard (Task 3 keeps nav full; role filter is Task 4)**

Add these helpers. `goToSection` maps a section id to the existing render entry points; in Task 3 it supports the already-built sections (autista's `mieiordini` is added in Task 6, so fall back to ordini list for now):

```js
function goToSection(sez) {
  if (sez === 'scadenzario') return selectScadenzario();
  if (sez === 'ordini') return selectOrdini();
  if (sez === 'utenti') return selectEntity('rifiuti'); // replaced in Task 5
  if (sez === 'mieiordini') return selectOrdini();       // replaced in Task 6
  return selectEntity('rifiuti');
}

function setupUserCard() {
  const card = document.querySelector('.userbar');
  if (!card) return;
  card.innerHTML = `<div class="avatar">${(activeUser.nome || '?')[0].toUpperCase()}</div>`
    + `<div><strong>${activeUser.nome || ''}</strong><small>${activeUser.ruolo}</small></div>`;
  card.style.cursor = 'pointer';
  card.title = 'Cambia utente';
  card.onclick = () => {
    document.getElementById('user-menu')?.remove();
    const menu = document.createElement('div'); menu.id = 'user-menu'; menu.className = 'user-menu';
    const sw = document.createElement('button'); sw.className = 'btn'; sw.textContent = 'Cambia utente'; sw.onclick = logout;
    const out = document.createElement('button'); out.className = 'btn'; out.textContent = 'Esci'; out.onclick = logout;
    menu.append(sw, out);
    card.append(menu);
    const close = (e) => { if (!menu.contains(e.target) && e.target !== card) { menu.remove(); document.removeEventListener('click', close); } };
    setTimeout(() => document.addEventListener('click', close), 0);
  };
}
```

Note: remove the old `bootstrap` body that attached the `prompt('Nome operatore...')` handler to `.userbar` — `setupUserCard` replaces it.

- [ ] **Step 5: Login + user-menu CSS**

Append to `style.css`:

```css
.login-overlay { position: fixed; inset: 0; display: grid; place-items: center; background: var(--panel); z-index: 100; }
.login-box { background: var(--bg); border: 1px solid var(--line); border-radius: var(--radius); padding: 2rem; width: 22rem; max-width: 90vw; box-shadow: 0 8px 32px rgba(0,0,0,0.08); }
.login-box h1 { font-size: 1.2rem; margin: 0 0 1.2rem; }
.login-box label { display: block; margin: 0.6rem 0; }
.login-box label span { display: block; font-size: 0.82rem; color: var(--muted); margin-bottom: 0.2rem; }
.login-box input { width: 100%; padding: 0.5rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; }
.login-box button { width: 100%; margin-top: 1rem; }
.login-err { color: var(--rosso); font-size: 0.9rem; margin-top: 0.4rem; }
.userbar { position: relative; }
.user-menu { position: absolute; bottom: calc(100% + 6px); left: 0; right: 0; display: flex; flex-direction: column; gap: 0.25rem; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 0.35rem; box-shadow: 0 6px 24px rgba(0,0,0,0.1); }
.user-menu .btn { text-align: left; }
```

- [ ] **Step 6: Verify in browser**

Run server, open app. Expected: login overlay (app hidden). Wrong credentials → "Credenziali non valide". Login `admin`/`admin` → app appears, a default-password alert shows, user card bottom reads "Amministratore / admin". Reload → still logged in (session persists). Click the card → menu "Cambia utente" / "Esci" → returns to login. Confirm `node --test` green.

- [ ] **Step 7: Commit**

```bash
git add js/login-ui.js js/app.js style.css
git commit -m "feat: client-side login gate and switch-user card

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: Role-filtered sidebar

**Files:**
- Modify: `js/app.js` (`buildSidebar`)
- Modify: `js/icons.js` (add `utenti`, `mieiordini` icons)

**Interfaces:**
- Consumes: `puoVedere`, `activeUser`, `svg`.
- Produces: `buildSidebar` renders only the groups the active role may see.

- [ ] **Step 1: Add icons**

In `js/icons.js`, add to the `ICONS` object:

```js
  utenti: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  mieiordini: '<path d="M9 4h6v3H9zM7 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1M9 12l2 2 4-4"/>',
```

- [ ] **Step 2: Make buildSidebar role-aware**

Replace `buildSidebar` with:

```js
function buildSidebar() {
  nav.innerHTML = '';
  const can = (s) => activeUser && puoVedere(activeUser.ruolo, s);

  if (can('anagrafiche')) {
    const g = document.createElement('div'); g.className = 'nav-group'; g.textContent = 'Anagrafiche'; nav.append(g);
    for (const e of ENTITIES) nav.append(navItem(SCHEMAS[e].label, svg(ICON_NAME[e]), current === e, () => selectEntity(e)));
  }
  if (can('scadenzario')) {
    const overdue = getScadenze().filter((r) => r.stato !== 'ok').length;
    nav.append(navItem('Scadenzario', svg('scadenzario'), current === 'scadenzario', () => selectScadenzario(), overdue ? { badge: overdue } : {}));
  }
  if (can('ordini')) {
    const og = document.createElement('div'); og.className = 'nav-group'; og.textContent = 'Ordini'; nav.append(og);
    nav.append(navItem('Ordini', svg('ordini'), current === 'ordini', () => selectOrdini()));
    nav.append(navItem('Nuovo ordine', svg('nuovo'), false, () => { current = 'ordini'; buildSidebar(); ordiniUI.showForm(null); }));
  }
  if (can('mieiordini')) {
    const mg = document.createElement('div'); mg.className = 'nav-group'; mg.textContent = 'Autista'; nav.append(mg);
    nav.append(navItem('I miei ordini', svg('mieiordini'), current === 'mieiordini', () => selectMieiOrdini()));
  }
  if (can('utenti')) {
    const ug = document.createElement('div'); ug.className = 'nav-group'; ug.textContent = 'Amministrazione'; nav.append(ug);
    nav.append(navItem('Utenti', svg('utenti'), current === 'utenti', () => selectUtenti()));
  }
}
```

Note: `selectMieiOrdini` is added in Task 6 and `selectUtenti` in Task 5. To keep `buildSidebar` parseable before those tasks, add temporary stubs near the other `select*` functions now and replace them in their tasks:

```js
function selectUtenti() { current = 'utenti'; buildSidebar(); view.innerHTML = '<div class="panel">Utenti — in arrivo</div>'; }
function selectMieiOrdini() { current = 'mieiordini'; buildSidebar(); selectOrdini(); }
```

- [ ] **Step 3: Verify in browser**

Run server. Login `admin`/`admin` → sidebar shows Anagrafiche + Scadenzario + Ordini + Amministrazione(Utenti). (Ufficio/autista accounts are seeded in Task 6 — for now create one via Task 5, or temporarily test by editing `tr_utenti` in DevTools.) Confirm `node --test` green and `node --check js/app.js` clean.

- [ ] **Step 4: Commit**

```bash
git add js/app.js js/icons.js
git commit -m "feat: role-filtered sidebar

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: Utenti management (admin)

**Files:**
- Create: `js/utenti-ui.js`
- Modify: `js/app.js` (`selectUtenti` delegates to utenti-ui)

**Interfaces:**
- Consumes: `list`, `getById`, `save`, `remove` (store.js); `ROLES` (auth.js).
- Produces: `utenti-ui.js` exports `showUtenti()` (list + form). `app.js` `selectUtenti` calls it.

- [ ] **Step 1: Write utenti-ui.js**

```js
// js/utenti-ui.js
import { list, getById, save, remove } from './store.js';
import { ROLES } from './auth.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');

export function showUtenti() {
  crumb().innerHTML = 'Amministrazione / <b>Utenti</b>';
  const utenti = list('utenti');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = 'Utenti';
  const nuovo = document.createElement('button'); nuovo.className = 'btn btn-primary'; nuovo.textContent = '+ Nuovo utente';
  nuovo.onclick = () => showForm(null);
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Nome</th><th>Username</th><th>Ruolo</th><th></th></tr></thead>';
  const tb = document.createElement('tbody');
  for (const u of utenti) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(u.nome)}</td><td>${esc(u.username)}</td><td>${esc(u.ruolo)}</td>`;
    const td = document.createElement('td');
    const mod = document.createElement('button'); mod.className = 'btn'; mod.textContent = 'Modifica'; mod.onclick = () => showForm(u.id);
    const del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Elimina';
    del.onclick = () => {
      const admins = list('utenti').filter((x) => x.ruolo === 'admin');
      if (u.ruolo === 'admin' && admins.length <= 1) { alert('Deve restare almeno un amministratore.'); return; }
      if (confirm('Eliminare utente?')) { remove('utenti', u.id); showUtenti(); }
    };
    td.append(mod, del); tr.append(td); tb.append(tr);
  }
  table.append(tb);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  const v = view(); v.innerHTML = ''; v.append(head, nuovo, panel);
}

function showForm(id) {
  const rec = id ? { ...getById('utenti', id) } : { ruolo: 'ufficio' };
  const autisti = list('personale').filter((p) => p.ruolo === 'autista');
  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');
  const field = (label, value, type, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value)); l.append(i); return l;
  };
  form.append(
    field('Nome', rec.nome, 'text', (x) => { rec.nome = x; }),
    field('Username', rec.username, 'text', (x) => { rec.username = x; }),
    field('Password', rec.password, 'text', (x) => { rec.password = x; }),
  );
  const rl = document.createElement('label'); rl.innerHTML = '<span>Ruolo</span>';
  const rs = document.createElement('select');
  rs.innerHTML = ROLES.map((r) => `<option${r === rec.ruolo ? ' selected' : ''}>${r}</option>`).join('');
  rl.append(rs); form.append(rl);

  const al = document.createElement('label'); al.innerHTML = '<span>Autista collegato</span>';
  const as = document.createElement('select');
  as.innerHTML = '<option value=""></option>' + autisti.map((p) => `<option value="${p.id}"${p.id === rec.autistaId ? ' selected' : ''}>${esc(p.nominativo)}</option>`).join('');
  al.append(as); form.append(al);
  const syncAutistaVisibility = () => { al.style.display = rs.value === 'autista' ? '' : 'none'; };
  rs.addEventListener('change', () => { rec.ruolo = rs.value; syncAutistaVisibility(); });
  as.addEventListener('change', () => { rec.autistaId = as.value; });
  syncAutistaVisibility();

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const salva = document.createElement('button'); salva.type = 'submit'; salva.className = 'btn btn-primary'; salva.textContent = 'Salva';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla'; annulla.onclick = showUtenti;
  actions.append(salva, annulla); form.append(actions);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!rec.username || !rec.password) { alert('Username e password obbligatori.'); return; }
    rec.ruolo = rs.value;
    if (rec.ruolo !== 'autista') delete rec.autistaId;
    if (id) rec.id = id;
    save('utenti', rec); showUtenti();
  });
  v.append(form);
}
```

- [ ] **Step 2: Wire selectUtenti in app.js**

Replace the Task-4 stub `selectUtenti` with:

```js
function selectUtenti() { current = 'utenti'; buildSidebar(); utentiUI.showUtenti(); }
```

and add the import at the top of `app.js`:

```js
import * as utentiUI from './utenti-ui.js';
```

- [ ] **Step 3: Verify in browser**

Run server, login admin. Utenti → list shows the admin. + Nuovo utente → create an `ufficio` account and an `autista` account (the "Autista collegato" select appears only when ruolo=autista; pick a Personale autista). Save → appears in list. Try deleting the only admin → blocked with the alert. Confirm `node --test` + `node --check js/app.js` clean.

- [ ] **Step 4: Commit**

```bash
git add js/utenti-ui.js js/app.js
git commit -m "feat: admin Utenti management (CRUD, last-admin guard)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: Autista "I miei ordini" + demo users

**Files:**
- Modify: `js/app.js` (`selectMieiOrdini`)
- Modify: `js/ordini-ui.js` (filtered list helper)
- Modify: `data/demo.json` (`tr_utenti`)

**Interfaces:**
- Consumes: `activeUser`, `list` (ordini), ordini-ui rendering.
- Produces: `selectMieiOrdini` shows only the active autista's orders. `ordini-ui.js` exports `showList(filterAutistaId)` (optional filter).

- [ ] **Step 1: Add optional autista filter to ordini-ui showList**

In `js/ordini-ui.js`, change `showList` to accept an optional autista id and filter:

```js
export function showList(filterAutistaId) {
  crumb().innerHTML = filterAutistaId ? 'Autista / <b>I miei ordini</b>' : 'Ordini / <b>Elenco</b>';
  const ordini = list('ordini').filter((o) => !filterAutistaId || o.autistaId === filterAutistaId);
  // ... rest of the existing showList body unchanged (build table from `ordini`) ...
```

Keep the rest of the function body exactly as it is (it already iterates `ordini`). Only the first two lines change.

- [ ] **Step 2: Wire selectMieiOrdini in app.js**

Replace the Task-4 stub `selectMieiOrdini` with:

```js
function selectMieiOrdini() { current = 'mieiordini'; buildSidebar(); ordiniUI.showList(activeUser && activeUser.autistaId); }
```

- [ ] **Step 3: Add demo users**

In `data/demo.json`, add a top-level `tr_utenti` array (alongside `tr_settings`, `tr_azienda`, …):

```json
  "tr_utenti": [
    { "id": "u-admin", "username": "admin", "password": "admin", "ruolo": "admin", "nome": "Amministratore" },
    { "id": "u-ufficio", "username": "ufficio", "password": "ufficio", "ruolo": "ufficio", "nome": "Ufficio Operativo" },
    { "id": "u-mario", "username": "mario", "password": "mario", "ruolo": "autista", "nome": "Mario Rossi", "autistaId": "p1" },
    { "id": "u-luca", "username": "luca", "password": "luca", "ruolo": "autista", "nome": "Luca Bianchi", "autistaId": "p2" }
  ],
```

(`p1`/`p2` are the existing Personale autisti.)

- [ ] **Step 4: Verify in browser**

Clear site data (DevTools → Application → Clear storage) and reload so the richer demo (with `tr_utenti`) seeds. Login `mario`/`mario` → sidebar shows only **Autista → I miei ordini**; the list shows only orders with `autistaId === 'p1'` (OL-0001). Login `ufficio`/`ufficio` → no Utenti section. Login `admin` → everything. Confirm `node --test` green, `node -e "require('./data/demo.json')"` ok.

- [ ] **Step 5: Commit**

```bash
git add js/app.js js/ordini-ui.js data/demo.json
git commit -m "feat: autista 'I miei ordini' filtered view and demo users

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §2 storage (utenti, session) → Task 2.
- §3 bootstrap default admin + warning → Task 3 (`seedUsers`, default-credentials alert).
- §4 auth.js pure → Task 1.
- §5 login gate → Task 3.
- §6 role nav → Task 4; autista miei ordini → Task 6.
- §7 Utenti CRUD + last-admin guard → Task 5.
- §8 switch-user/logout card + operatore=user → Task 3.
- §10 demo users → Task 6.

**Placeholder scan:** No TBD/TODO. The Task-4 `selectUtenti`/`selectMieiOrdini` stubs are explicitly replaced in Tasks 5/6 (named, with full replacements). Task 6 Step 1 keeps the existing `showList` body and changes only its first two lines — the unchanged body is the already-reviewed Module #2/#2.1 code, not a placeholder.

**Type consistency:** `authenticate(utenti,username,password)→utente|null`, `seedAdminIfEmpty(utenti)→utenti`, `puoVedere(ruolo,sezione)→bool`, `SEZIONI_RUOLO` consistent (Tasks 1, 3, 4). Session shape `{utenteId}` consistent (Tasks 2, 3). `activeUser` is the logged user object; `.ruolo`, `.nome`, `.autistaId`, `.id` used consistently (Tasks 3,4,6). `showUtenti()` / `showList(filterAutistaId)` signatures match their callers (Tasks 5, 6). User card markup reuses existing `.userbar`/`.avatar` classes.

**Note (security):** reiterated in Global Constraints and as a code comment in `auth.js` (Task 1) — client-side login, plaintext passwords, not real security.
