// js/app.js
import { SCHEMAS } from './schemas.js';
import { list, getById, save, remove, getAzienda, saveAzienda, exportAll, importAll, getScadenze } from './store.js';
import { loadCatalog, search, findByCodice } from './eer.js';

const ENTITIES = ['rifiuti', 'veicoli', 'personale', 'clienti', 'destinatari', 'azienda'];
const ICONS = { rifiuti: '🗑', veicoli: '🚚', personale: '👤', clienti: '🏢', destinatari: '🏭', azienda: '🏛', scadenzario: '⏰' };
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const breadcrumb = document.getElementById('breadcrumb');
let current = 'rifiuti';

function btn(label, onClick, enabled = true) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  if (enabled) b.addEventListener('click', onClick);
  return b;
}

function navItem(label, icon, active, onClick, opts = {}) {
  const b = document.createElement('button');
  b.className = 'nav-item';
  b.innerHTML = `<span class="ic">${icon}</span><span>${label}</span>`;
  if (active) b.setAttribute('aria-current', 'true');
  if (opts.disabled) b.disabled = true;
  else b.addEventListener('click', onClick);
  if (opts.badge) { const s = document.createElement('span'); s.className = 'badge'; s.textContent = opts.badge; b.append(s); }
  return b;
}

function buildSidebar() {
  nav.innerHTML = '';
  const g = document.createElement('div'); g.className = 'nav-group'; g.textContent = 'Anagrafiche'; nav.append(g);
  for (const e of ENTITIES) nav.append(navItem(SCHEMAS[e].label, ICONS[e], current === e, () => selectEntity(e)));
  const overdue = getScadenze().filter((r) => r.stato !== 'ok').length;
  nav.append(navItem('Scadenzario', ICONS.scadenzario, current === 'scadenzario', () => selectScadenzario(), overdue ? { badge: overdue } : {}));
  for (const grp of ['Ordini', 'FIR', 'Registro']) {
    const gh = document.createElement('div'); gh.className = 'nav-group'; gh.textContent = grp; nav.append(gh);
    nav.append(navItem('Prossimamente', '·', false, null, { disabled: true }));
  }
}

function setBreadcrumb(section) { breadcrumb.innerHTML = `Anagrafiche / <b>${section}</b>`; }

function selectEntity(e) {
  current = e; buildSidebar(); setBreadcrumb(SCHEMAS[e].label);
  e === 'azienda' ? renderAzienda() : renderList(e);
}
function selectScadenzario() { current = 'scadenzario'; buildSidebar(); setBreadcrumb('Scadenzario'); renderScadenzario(); }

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
    td.append(btn('Modifica', () => renderForm(entity, r)), btn('Elimina', () => { if (confirm('Eliminare?')) { remove(entity, r.id); selectEntity(entity); } }));
    tr.append(td); tbody.append(tr);
  }
  table.append(tbody);
  const nuovo = btn('+ Nuovo', () => renderForm(entity, {})); nuovo.className = 'btn btn-primary';
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = schema.label;
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  view.innerHTML = '';
  view.append(head, nuovo, panel);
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
  const save_ = btn('Salva', null); save_.type = 'submit'; save_.className = 'btn btn-primary';
  const actions = document.createElement('div'); actions.className = 'form-actions';
  actions.append(save_, btn('Annulla', () => selectEntity(entity)));
  form.append(actions);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = readForm(schema, form);
    data.id = record.id;
    save(entity, data);
    selectEntity(entity);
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
  } else {
    input = document.createElement('input'); input.type = f.type === 'date' ? 'date' : 'text'; input.value = value ?? '';
  }
  input.name = f.key; input.dataset.type = f.type;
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

async function bootstrap() {
  try { await loadCatalog(); } catch (e) { console.warn('catalogo EER non caricato', e); }
  selectEntity('rifiuti'); // builds sidebar, breadcrumb, and first view
}

bootstrap();
