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
