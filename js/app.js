// js/app.js
import { SCHEMAS } from './schemas.js';
import { list, getById, save, remove, getAzienda, saveAzienda, exportAll, importAll, getScadenze, getSettings, saveSettings, getSession, saveSession, clearSession, migraVeicoli } from './store.js';
import { loadCatalog, search } from './eer.js';
import { svg } from './icons.js';
import * as ordiniUI from './ordini-ui.js';
import { validate } from './validate.js';
import * as loginUI from './login-ui.js';
import { seedAdminIfEmpty, SEZIONI_RUOLO, puoVedere } from './auth.js';
import * as utentiUI from './utenti-ui.js';
import { contaRiferimenti } from './riferimenti.js';

const ENTITIES = ['rifiuti', 'trattori', 'rimorchi', 'personale', 'clienti', 'destinatari', 'azienda'];
const VEICOLI_ENTITIES = ['trattori', 'rimorchi'];
const ANAGRAFICHE_ENTITIES = ['azienda', ...ENTITIES.filter((e) => !VEICOLI_ENTITIES.includes(e) && e !== 'azienda')];
const ICON_NAME = { rifiuti: 'rifiuti', trattori: 'trattori', rimorchi: 'rimorchi', personale: 'personale', clienti: 'clienti', destinatari: 'destinatari', azienda: 'azienda', scadenzario: 'scadenzario' };
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const breadcrumb = document.getElementById('breadcrumb');
let current = 'rifiuti';
let activeUser = null;
const collapsedGroups = new Set();

function btn(label, onClick, enabled = true) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  if (enabled) b.addEventListener('click', onClick);
  return b;
}

function confermaElimina(entity, id) {
  const n = contaRiferimenti(entity, id, list('ordini'), list('utenti'));
  return confirm(n > 0 ? `Usato in ${n} elementi (ordini/account). Eliminare comunque?` : 'Eliminare?');
}

function navItem(label, icon, active, onClick, opts = {}) {
  const b = document.createElement('button');
  b.className = 'nav-item';
  b.innerHTML = `<span class="ic-wrap">${icon}</span><span>${label}</span>`;
  if (active) b.setAttribute('aria-current', 'true');
  if (opts.disabled) b.disabled = true;
  else b.addEventListener('click', onClick);
  if (opts.badge) { const s = document.createElement('span'); s.className = 'badge'; s.textContent = opts.badge; b.append(s); }
  return b;
}

function appendFolder(title, icon, itemEls) {
  const collapsed = collapsedGroups.has(title);
  const header = document.createElement('button');
  header.className = 'nav-item nav-folder';
  header.setAttribute('aria-expanded', String(!collapsed));
  header.innerHTML = `<span class="ic-wrap">${icon}</span><span class="folder-label">${title}</span><span class="chev"></span>`;
  const kids = document.createElement('div');
  kids.className = 'nav-children';
  for (const el of itemEls) kids.append(el);
  kids.hidden = collapsed;
  header.addEventListener('click', () => {
    const now = !collapsedGroups.has(title);
    if (now) collapsedGroups.add(title); else collapsedGroups.delete(title);
    kids.hidden = now;
    header.setAttribute('aria-expanded', String(!now));
  });
  nav.append(header, kids);
}

function buildSidebar() {
  nav.innerHTML = '';
  const can = (s) => activeUser && puoVedere(activeUser.ruolo, s);

  if (can('anagrafiche')) {
    appendFolder('Anagrafiche', svg('anagrafiche'), ANAGRAFICHE_ENTITIES.map((e) => navItem(SCHEMAS[e].label, '', current === e, () => selectEntity(e))));
    appendFolder('Veicoli', svg('veicoli'), VEICOLI_ENTITIES.map((e) => navItem(SCHEMAS[e].label, '', current === e, () => selectEntity(e))));
    appendFolder('Trasporti', svg('tipologie'), [
      navItem('Rifiuti', '', current === 'tip_rifiuti', () => renderTipologie('rifiuti')),
      navItem('Trasporti', '', current === 'tip_trasporto', () => renderTipologie('trasporto')),
    ]);
  }
  if (can('scadenzario')) {
    const overdue = getScadenze().filter((r) => r.stato !== 'ok').length;
    nav.append(navItem('Scadenzario', svg('scadenzario'), current === 'scadenzario', () => selectScadenzario(), overdue ? { badge: overdue } : {}));
  }
  if (can('ordini')) {
    nav.append(navItem('Ordini di lavoro', svg('ordini'), current === 'ordini', () => selectOrdini()));
  }
  if (can('mieiordini')) {
    appendFolder('Autista', svg('mieiordini'), [navItem('I miei ordini', '', current === 'mieiordini', () => selectMieiOrdini())]);
  }
  if (can('utenti')) {
    appendFolder('Amministrazione', svg('amministrazione'), [navItem('Utenti', '', current === 'utenti', () => selectUtenti())]);
  }
}

function setBreadcrumb(section) { breadcrumb.innerHTML = `Anagrafiche / <b>${section}</b>`; }

function selectEntity(e) {
  current = e; buildSidebar(); setBreadcrumb(SCHEMAS[e].label);
  e === 'azienda' ? renderAzienda() : renderList(e);
}
function selectScadenzario() { current = 'scadenzario'; buildSidebar(); setBreadcrumb('Scadenzario'); renderScadenzario(); }
function selectOrdini() { current = 'ordini'; buildSidebar(); ordiniUI.showList(null); }
function selectUtenti() { current = 'utenti'; buildSidebar(); utentiUI.showUtenti(); }
function selectMieiOrdini() { current = 'mieiordini'; buildSidebar(); ordiniUI.showList(activeUser && activeUser.autistaId); }

function renderList(entity) {
  const schema = SCHEMAS[entity];
  const rows = list(entity);
  const table = document.createElement('table');
  table.innerHTML = `<thead><tr>${schema.listColumns.map((c) => `<th>${labelOf(schema, c)}</th>`).join('')}<th></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = schema.listColumns.map((c) => `<td>${fmt(r[c])}</td>`).join('');
    const td = document.createElement('td');
    td.append(btn('Modifica', () => renderForm(entity, r)), btn('Elimina', () => { if (confermaElimina(entity, r.id)) { remove(entity, r.id); selectEntity(entity); } }));
    tr.append(td);
    if (entity === 'clienti') {
      tr.classList.add('linkrow');
      tr.addEventListener('click', (ev) => { if (ev.target.tagName !== 'BUTTON') renderDetail('clienti', r); });
    }
    tbody.append(tr);
  }
  table.append(tbody);
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = schema.label;
  const nuovo = btn('+', () => renderForm(entity, {})); nuovo.className = 'btn btn-primary btn-add';
  nuovo.title = `Nuovo ${schema.label}`; nuovo.setAttribute('aria-label', `Nuovo ${schema.label}`);
  head.append(nuovo);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, panel);
}

function renderTipologie(categoria) {
  current = 'tip_' + categoria; buildSidebar();
  const label = categoria === 'rifiuti' ? 'Rifiuti' : 'Trasporti';
  breadcrumb.innerHTML = `Trasporti / <b>${label}</b>`;
  const schema = SCHEMAS.tipologie;
  const rows = list('tipologie').filter((t) => t.categoria === categoria);
  const table = document.createElement('table');
  table.innerHTML = `<thead><tr>${schema.listColumns.map((c) => `<th>${labelOf(schema, c)}</th>`).join('')}<th></th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = schema.listColumns.map((c) => `<td>${fmt(r[c])}</td>`).join('');
    const td = document.createElement('td');
    td.append(
      btn('Modifica', () => renderForm('tipologie', r)),
      btn('Elimina', () => { if (confermaElimina('tipologie', r.id)) { remove('tipologie', r.id); renderTipologie(categoria); } }),
    );
    tr.append(td); tbody.append(tr);
  }
  table.append(tbody);
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Trasporti — ${label}`;
  const nuovo = btn('+', () => renderForm('tipologie', { categoria })); nuovo.className = 'btn btn-primary btn-add';
  nuovo.title = 'Nuova tipologia'; head.append(nuovo);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, panel);
}

function labelOf(schema, key) {
  const f = schema.fields.find((x) => x.key === key);
  return f ? f.label : key;
}
function fmt(v) { return v === true ? 'Sì' : v === false ? '' : (v ?? ''); }

function renderForm(entity, record) {
  const schema = SCHEMAS[entity];
  const form = document.createElement('form');
  for (const f of schema.fields) form.append(fieldNode(f, record[f.key], entity));
  const save_ = btn('Salva', null, false); save_.type = 'submit'; save_.className = 'btn btn-primary';
  const actions = document.createElement('div'); actions.className = 'form-actions';
  actions.append(save_, btn('Annulla', () => { if (entity === 'tipologie') renderTipologie(record.categoria || 'rifiuti'); else selectEntity(entity); }));
  form.append(actions);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm(schema, form);
    data.id = record.id;
    const errors = validate(schema, data);
    const old = form.querySelector('.form-errors');
    if (old) old.remove();
    if (errors.length) {
      const box = document.createElement('div'); box.className = 'form-errors';
      box.innerHTML = errors.map((e) => `<div>• ${e.msg}</div>`).join('');
      form.prepend(box);
      box.scrollIntoView({ block: 'nearest' });
      return;
    }
    save(entity, data);
    if (entity === 'tipologie') renderTipologie(data.categoria || 'rifiuti');
    else selectEntity(entity);
  });
  view.innerHTML = '';
  view.append(form);
}

function fieldNode(f, value, entity) {
  if (f.type === 'group') {
    const fs = document.createElement('fieldset');
    fs.dataset.group = f.key;
    fs.innerHTML = `<legend>${f.label}</legend>`;
    for (const sub of f.fields) fs.append(fieldNode(sub, (value || {})[sub.key], entity));
    return fs;
  }
  const label = document.createElement('label');
  label.innerHTML = `<span>${f.label}</span>`;
  let input;
  if (f.type === 'select') {
    input = document.createElement('select');
    input.innerHTML = `<option value=""></option>` + f.options.map((o) => `<option${o === value ? ' selected' : ''}>${o}</option>`).join('');
  } else if (f.type === 'checkbox') {
    input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!value;
  } else if (f.type === 'eer') {
    return eerField(f, value, label);
  } else if (f.type === 'multiselect') {
    const arr = Array.isArray(value) ? value : (value ? [value] : []);
    const box = document.createElement('div');
    box.className = 'multiselect'; box.dataset.name = f.key;
    for (const o of f.options) {
      const opt = document.createElement('label'); opt.className = 'ms-opt';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = o; cb.checked = arr.includes(o);
      opt.append(cb, document.createTextNode(' ' + o));
      box.append(opt);
    }
    label.append(box);
    return label;
  } else {
    input = document.createElement('input'); input.type = f.type === 'date' ? 'date' : 'text'; input.value = value ?? '';
  }
  input.name = f.key; input.dataset.type = f.type;
  if (f.readonly) input.disabled = true;
  label.append(input);
  return label;
}

function readForm(schema, root) {
  const data = {};
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const fs = root.querySelector(`fieldset[data-group="${f.key}"]`);
      data[f.key] = {};
      for (const sub of f.fields) data[f.key][sub.key] = readControl(fs, sub);
    } else {
      data[f.key] = readControl(root, f);
    }
  }
  return data;
}

function readControl(scope, f) {
  if (f.type === 'multiselect') {
    const box = scope.querySelector(`[data-name="${f.key}"]`);
    return box ? [...box.querySelectorAll('input:checked')].map((c) => c.value) : [];
  }
  const el = scope.querySelector(`[name="${f.key}"]`);
  if (!el) return undefined;
  if (f.type === 'checkbox') return el.checked;
  return el.value || '';
}

function renderAzienda() {
  const schema = SCHEMAS.azienda;
  const record = getAzienda();
  renderForm('azienda', record);
  // override submit to use saveAzienda (single object)
  const form = view.querySelector('form');
  const clone = form.cloneNode(true);
  form.replaceWith(clone);
  clone.addEventListener('submit', (ev) => { ev.preventDefault(); saveAzienda(readForm(schema, clone)); selectEntity('azienda'); });
  clone.querySelectorAll('button').forEach((b) => { if (b.textContent === 'Annulla') b.addEventListener('click', () => selectEntity('azienda')); });
}

// append to js/app.js
function eerField(f, value, label) {
  const input = document.createElement('input');
  input.type = 'text'; input.name = f.key; input.dataset.type = 'eer'; input.value = value ?? '';
  input.autocomplete = 'off';
  const results = document.createElement('div'); results.className = 'eer-results'; results.hidden = true;
  input.addEventListener('input', () => {
    const matches = search(input.value);
    results.innerHTML = '';
    results.hidden = matches.length === 0;
    for (const m of matches) {
      const opt = document.createElement('div');
      opt.textContent = `${m.codice} — ${m.descrizione}${m.pericoloso ? ' *' : ''}`;
      opt.addEventListener('click', () => { applyEer(input, m); results.hidden = true; });
      results.append(opt);
    }
  });
  label.append(input, results);
  return label;
}

function applyEer(input, m) {
  input.value = m.codice;
  const form = input.closest('form');
  const desc = form.querySelector('[name="descrizione"]');
  const peric = form.querySelector('[name="pericoloso"]');
  if (desc) desc.value = m.descrizione;
  if (peric) peric.checked = m.pericoloso;
}

function displayValue(f, value) {
  if (f.type === 'checkbox') return value ? 'Sì' : 'No';
  if (f.type === 'multiselect') return Array.isArray(value) ? value.join(', ') : (value || '—');
  return (value ?? '') === '' ? '—' : value;
}

function renderDetail(entity, record) {
  const schema = SCHEMAS[entity];
  breadcrumb.innerHTML = `Anagrafiche / ${schema.label} / <b>${record.denominazione || ''}</b>`;
  const titleRow = document.createElement('div'); titleRow.className = 'title-row';
  titleRow.innerHTML = `<h2>${record.denominazione || schema.label}</h2>`;
  const panel = document.createElement('div'); panel.className = 'panel';
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const fs = document.createElement('div');
      fs.innerHTML = `<div class="section-head">${f.label}</div>`;
      for (const sub of f.fields) {
        const row = document.createElement('div');
        row.innerHTML = `<span style="color:var(--muted)">${sub.label}:</span> ${displayValue(sub, (record[f.key] || {})[sub.key])}`;
        fs.append(row);
      }
      panel.append(fs);
    } else {
      const row = document.createElement('div'); row.style.margin = '0.3rem 0';
      row.innerHTML = `<span style="color:var(--muted)">${f.label}:</span> ${displayValue(f, record[f.key])}`;
      panel.append(row);
    }
  }
  const actions = document.createElement('div'); actions.className = 'form-actions';
  const edit = btn('Modifica', () => renderForm(entity, record)); edit.className = 'btn btn-primary';
  const del = btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, record.id); selectEntity(entity); } });
  actions.append(edit, del);
  view.innerHTML = '';
  view.append(titleRow, panel, actions);
}


async function seedIfEmpty() {
  const vuoto = ['ordini', 'rifiuti', 'trattori', 'rimorchi', 'personale', 'clienti', 'destinatari'].every((e) => list(e).length === 0)
    && !getAzienda().denominazione;
  if (!vuoto) return;
  try {
    const res = await fetch('data/demo.json');
    if (res.ok) importAll(await res.json());
  } catch (e) { console.warn('dati demo non caricati', e); }
}

function seedUsers() {
  if (list('utenti').length === 0) {
    for (const u of seedAdminIfEmpty([])) save('utenti', u);
  }
}

function currentUser() {
  const s = getSession();
  return s.utenteId ? getById('utenti', s.utenteId) : null;
}

function goToSection(sez) {
  if (sez === 'scadenzario') return selectScadenzario();
  if (sez === 'ordini') return selectOrdini();
  if (sez === 'utenti') return selectUtenti();
  if (sez === 'mieiordini') return selectMieiOrdini();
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

function startApp(user) {
  activeUser = user;
  ordiniUI.setCurrentUser(user);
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
  await seedIfEmpty();
  migraVeicoli();
  seedUsers();
  const u = currentUser();
  if (!u) { loginUI.showLogin(onLogin); return; }
  startApp(u);
}

bootstrap();

// append to js/app.js
let scadFilter = 'tutti';

function renderScadenzario() {
  const all = getScadenze();
  const rows = all.filter((r) =>
    scadFilter === 'tutti' ? true :
    scadFilter === 'scaduti' ? r.stato === 'scaduto' :
    r.stato === 'in_scadenza');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = 'Scadenzario';
  const bar = document.createElement('div'); bar.className = 'segmented'; bar.setAttribute('role', 'tablist');
  for (const [key, txt] of [['tutti', 'Tutti'], ['scaduti', 'Scaduti'], ['in_scadenza', 'In scadenza']]) {
    const b = btn(txt, () => { scadFilter = key; renderScadenzario(); });
    b.className = 'seg-btn' + (scadFilter === key ? ' is-active' : '');
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(scadFilter === key));
    bar.append(b);
  }
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Tipo</th><th>Entità</th><th>Documento</th><th>Scadenza</th><th>Giorni</th><th>Stato</th></tr></thead>';
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    const label = r.stato === 'in_scadenza' ? 'in scadenza' : r.stato;
    tr.innerHTML = `<td>${r.tipo}</td><td>${r.entita || ''}</td><td>${r.documento}</td><td>${r.scadenza}</td><td>${r.giorni}</td><td><span class="pill pill-${r.stato}">${label}</span></td>`;
    tbody.append(tr);
  }
  table.append(tbody);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, bar, panel);
}

// sidebar a scomparsa sotto la soglia mobile
const navToggle = document.getElementById('nav-toggle');
const navScrim = document.getElementById('nav-scrim');

function apriNav(aperta) {
  document.body.classList.toggle('nav-aperta', aperta);
  navToggle.setAttribute('aria-expanded', String(aperta));
  navToggle.setAttribute('aria-label', aperta ? 'Chiudi il menu' : 'Apri il menu');
}

navToggle.addEventListener('click', () => apriNav(!document.body.classList.contains('nav-aperta')));
navScrim.addEventListener('click', () => apriNav(false));
// il nav viene ricostruito a ogni navigazione: delego sul contenitore
nav.addEventListener('click', (ev) => { if (ev.target.closest('.nav-item:not(.nav-folder)')) apriNav(false); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') apriNav(false); });

// append to js/app.js
document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(exportAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById('file-import').addEventListener('change', (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  if (!confirm('Importare sovrascrive i dati attuali. Continuare?')) { ev.target.value = ''; return; }
  const reader = new FileReader();
  reader.onload = () => {
    try { importAll(JSON.parse(reader.result)); selectEntity('rifiuti'); }
    catch { alert('File non valido'); }
  };
  reader.readAsText(file);
  ev.target.value = '';
});
