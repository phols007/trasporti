// js/ordini-ui.js
import { list, getById, save, remove, getAzienda, getSettings } from './store.js';
import { STATI, summary, nextNumero, nextStato, prevStato } from './ordini.js';
import { getWarnings } from './idoneita.js';
import { search } from './eer.js';
import { openPresa } from './presa-ui.js';

let currentUser = null;
export function setCurrentUser(u) { currentUser = u; }

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const statoClass = (s) => 'pill-' + s.replace(/\s+/g, '-');

function anagrafiche() {
  return { azienda: getAzienda(), trattori: list('trattori'), personale: list('personale'), destinatari: list('destinatari') };
}

export function showList(filterAutistaId) {
  crumb().innerHTML = filterAutistaId ? 'Autista / <b>I miei ordini</b>' : 'Ordini / <b>Elenco</b>';
  const ordini = list('ordini').filter((o) => !filterAutistaId || o.autistaId === filterAutistaId);
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = 'Ordini';
  const nuovo = document.createElement('button'); nuovo.className = 'btn btn-primary'; nuovo.textContent = '+ Nuovo ordine';
  nuovo.addEventListener('click', () => showForm(null));
  const autistaMode = !!filterAutistaId;
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Numero</th><th>Cliente</th><th>Data</th><th>Righe</th><th>Stato</th>'
    + (autistaMode ? '<th>Presa in carico</th>' : '') + '</tr></thead>';
  const tb = document.createElement('tbody');
  for (const o of ordini) {
    const tr = document.createElement('tr'); tr.className = 'linkrow';
    const cliente = (o.cliente && o.cliente.denominazione) || '';
    const presaCol = autistaMode
      ? `<td>${o.presaInCarico && o.presaInCarico.confermata ? '<span class="pill pill-ok">✓ confermata</span>' : '—'}</td>`
      : '';
    tr.innerHTML = `<td>${esc(o.numero)}</td><td>${esc(cliente)}</td><td>${esc((o.dataCreazione || '').slice(0, 10))}</td>`
      + `<td>${summary(o).tipologie}</td><td><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span></td>` + presaCol;
    tr.addEventListener('click', () => autistaMode ? openPresa(o, currentUser, () => showList(filterAutistaId)) : showDetail(o.id));
    tb.append(tr);
  }
  table.append(tb);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  const v = view(); v.innerHTML = ''; v.append(head, nuovo, panel);
}

export function showDetail(id) {
  const o = getById('ordini', id);
  if (!o) return showList();
  crumb().innerHTML = `Ordini / <b>${esc(o.numero)}</b>`;
  const s = summary(o);
  const warns = getWarnings(o, anagrafiche());
  const v = view(); v.innerHTML = '';

  const titleRow = document.createElement('div'); titleRow.className = 'title-row';
  titleRow.innerHTML = `<h2># ${esc(o.numero)}</h2><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span>`;
  const meta = document.createElement('div'); meta.className = 'ord-meta';
  meta.textContent = `${esc((o.dataOraTrasporto || '').replace('T', ' '))} · Ritiro: ${esc(o.puntoRitiro)} · Operatore: ${esc((o.timeline?.[o.timeline.length - 1] || {}).operatore)}`;
  const trId = o.trattoreId || o.veicoloId;
  const trat = trId ? getById('trattori', trId) : null;
  const rim = o.rimorchioId ? getById('rimorchi', o.rimorchioId) : null;
  meta.textContent += ` · Trattore: ${esc(trat ? trat.targa : '—')}${rim ? ' + Rimorchio ' + esc(rim.targa) : ''}`;

  const stack = document.createElement('div'); stack.className = 'stack';

  const sum = document.createElement('div'); sum.className = 'panel';
  sum.innerHTML = `<div class="summary">`
    + `<div><div class="k">Cliente</div><div class="v">${esc((o.cliente || {}).denominazione)}</div></div>`
    + `<div><div class="k">Righe / Colli</div><div class="v">${s.tipologie} tipologie · ${s.colli} colli</div></div>`
    + `<div><div class="k">Destinatario</div><div class="v">${esc((o.destinatario || {}).denominazione)}</div></div></div>`;

  const righe = document.createElement('div');
  const rh = document.createElement('div'); rh.className = 'section-head'; rh.textContent = `Righe rifiuto · ${s.tipologie} tipologie`;
  const rp = document.createElement('div'); rp.className = 'panel';
  const rt = document.createElement('table');
  rt.innerHTML = '<thead><tr><th>EER</th><th>Descrizione</th><th>Pericoloso</th><th>Stato fisico</th><th>Qtà</th><th>Colli</th><th>Imballaggio</th></tr></thead>';
  const rtb = document.createElement('tbody');
  for (const r of (o.righe || [])) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td>`
      + `<td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td>`
      + `<td>${esc(r.statoFisico)}</td><td>${esc(r.qtaStimata)}</td><td>${esc(r.colli)}</td><td>${esc(r.imballaggio)}</td>`;
    rtb.append(tr);
  }
  rt.append(rtb); rp.append(rt); righe.append(rh, rp);

  const idoneita = document.createElement('div');
  const ih = document.createElement('div'); ih.className = 'section-head'; ih.textContent = 'Idoneità';
  const ip = document.createElement('div'); ip.className = 'panel';
  if (!warns.length) ip.innerHTML = '<div class="warn"><span class="dot" style="background:var(--accent)"></span><span>Nessun rilievo.</span></div>';
  else {
    for (const w of warns) {
      const row = document.createElement('div'); row.className = 'warn';
      row.innerHTML = `<span class="dot ${w.level}"></span><span>${esc(w.msg)}</span>`;
      ip.append(row);
    }
    const note = document.createElement('div'); note.className = 'ord-meta'; note.style.margin = '0.4rem 0 0';
    note.textContent = "I rilievi non bloccano l'ordine: informano l'operatore.";
    ip.append(note);
  }
  idoneita.append(ih, ip);

  const presa = o.presaInCarico;
  const presaBox = document.createElement('div');
  const ph = document.createElement('div'); ph.className = 'section-head'; ph.textContent = 'Presa in carico';
  const pp = document.createElement('div'); pp.className = 'panel';
  if (!presa) {
    pp.innerHTML = '<div class="ord-meta" style="margin:0">Non ancora compilata.</div>';
  } else {
    const righe = (presa.righe || []).map((r) => `${esc(r.codiceEER)}: ${esc(r.qtaEffettiva) || '—'}`).join(' · ');
    pp.innerHTML = `<div><span class="pill pill-${esc(presa.esito)}">${esc(presa.esito)}</span>`
      + `${presa.motivoEsito ? ' — ' + esc(presa.motivoEsito) : ''}</div>`
      + `<div class="ord-meta" style="margin:0.4rem 0">${esc((presa.dataOraRitiro || '').replace('T', ' '))} · quantità effettive: ${righe}</div>`
      + `${presa.note ? `<div>Note: ${esc(presa.note)}</div>` : ''}`
      + `<div class="ord-meta" style="margin:0.4rem 0 0">Compilata da ${esc(presa.compilataDa)} (${esc(presa.ruoloCompilatore)})${presa.confermata ? ' · confermata' : ' · bozza'}</div>`;
  }
  presaBox.append(ph, pp);

  const statoBox = document.createElement('div');
  const sh = document.createElement('div'); sh.className = 'section-head'; sh.textContent = "Stato dell'ordine";
  const sp = document.createElement('div'); sp.className = 'panel';
  const ul = document.createElement('ul'); ul.className = 'timeline';
  const reached = new Map((o.timeline || []).map((e) => [e.stato, e]));
  for (const st of STATI) {
    const ev = reached.get(st);
    const li = document.createElement('li');
    if (!ev) li.className = 'pending';
    li.innerHTML = `<div class="st">${st}</div><div class="meta">${ev ? esc(ev.ts.replace('T', ' ')) + ' · ' + esc(ev.operatore) : '— in attesa'}</div>`;
    ul.append(li);
  }
  sp.append(ul);

  const actions = document.createElement('div'); actions.className = 'ord-actions';
  const prev = prevStato(o.stato || 'Bozza');
  const next = nextStato(o.stato || 'Bozza');
  if (prev) {
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = `↩ Torna a ${prev}`;
    b.addEventListener('click', () => changeStato(o, prev));
    actions.append(b);
  }
  if (next) {
    const b = document.createElement('button'); b.className = 'btn btn-primary'; b.textContent = `Avanza a ${next} →`;
    b.addEventListener('click', () => changeStato(o, next));
    actions.append(b);
  }
  const edit = document.createElement('button'); edit.className = 'btn'; edit.textContent = 'Modifica';
  edit.addEventListener('click', () => showForm(o.id));
  const del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Elimina';
  del.addEventListener('click', () => { if (confirm('Eliminare ordine?')) { remove('ordini', o.id); showList(); } });
  const presaBtn = document.createElement('button'); presaBtn.className = 'btn'; presaBtn.textContent = 'Presa in carico';
  presaBtn.addEventListener('click', () => openPresa(o, currentUser, () => showDetail(o.id)));
  actions.append(edit, del, presaBtn);
  sp.append(actions);

  statoBox.append(sh, sp);

  stack.append(sum, righe, idoneita, presaBox, statoBox);
  v.append(titleRow, meta, stack);
}

function changeStato(o, stato) {
  const op = getSettings().operatore || '';
  o.stato = stato;
  o.timeline = (o.timeline || []).concat({ stato, ts: new Date().toISOString(), operatore: op });
  save('ordini', o);
  showDetail(o.id);
}

export function showForm(id) {
  const existing = id ? getById('ordini', id) : null;
  const o = existing
    ? JSON.parse(JSON.stringify(existing))
    : { numero: nextNumero(list('ordini')), stato: 'Bozza', cliente: {}, destinatario: {}, righe: [] };
  crumb().innerHTML = `Ordini / <b>${esc(o.numero)}</b>`;

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');

  const field = (label, value, oninput, type = 'text') => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value));
    l.append(i); return l;
  };
  const selectField = (label, value, options, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const s = document.createElement('select');
    s.innerHTML = '<option value=""></option>' + options.map(([val, txt]) => `<option value="${esc(val)}"${val === value ? ' selected' : ''}>${esc(txt)}</option>`).join('');
    s.addEventListener('change', () => oninput(s.value));
    l.append(s); return l;
  };

  const fsHead = document.createElement('fieldset');
  fsHead.innerHTML = '<legend>Ordine</legend>';
  fsHead.append(
    field('Cliente (denominazione)', o.cliente.denominazione, (x) => { o.cliente.denominazione = x; }),
    field('Unità locale', o.cliente.unitaLocale, (x) => { o.cliente.unitaLocale = x; }),
    field('Punto di ritiro', o.puntoRitiro, (x) => { o.puntoRitiro = x; }),
    selectField('Destinatario', o.destinatario.rifId, list('destinatari').map((d) => [d.id, d.denominazione]), (x) => {
      const d = getById('destinatari', x); o.destinatario = { rifId: x, denominazione: d ? d.denominazione : '' };
    }),
    selectField('Trattore', o.trattoreId || o.veicoloId, list('trattori').map((t) => [t.id, t.targa]), (x) => { o.trattoreId = x; renderWarns(); }),
    selectField('Rimorchio (opzionale)', o.rimorchioId, list('rimorchi').map((r) => [r.id, r.targa]), (x) => { o.rimorchioId = x; }),
    selectField('Autista', o.autistaId, list('personale').map((p) => [p.id, p.nominativo]), (x) => { o.autistaId = x; renderWarns(); }),
    field('Data/ora trasporto', o.dataOraTrasporto, (x) => { o.dataOraTrasporto = x; renderWarns(); }, 'datetime-local'),
    field('Note', o.note, (x) => { o.note = x; }),
  );

  // righe
  const fsRighe = document.createElement('fieldset');
  fsRighe.innerHTML = '<legend>Righe rifiuto</legend>';
  const righeBox = document.createElement('div');
  function renderRighe() {
    righeBox.innerHTML = '';
    o.righe.forEach((r, idx) => {
      const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.6rem';
      card.innerHTML = `<strong>${esc(r.codiceEER || '—')}</strong> ${esc(r.descrizione || '')} ${r.pericoloso ? '<span class="pill pill-scaduto">pericoloso</span>' : ''}`;
      const qta = field('Qtà stimata', r.qtaStimata, (x) => { r.qtaStimata = x; });
      const colli = field('Colli', r.colli, (x) => { r.colli = x; });
      const imb = field('Imballaggio', r.imballaggio, (x) => { r.imballaggio = x; });
      const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi riga';
      del.addEventListener('click', () => { o.righe.splice(idx, 1); renderRighe(); renderWarns(); });
      card.append(qta, colli, imb, del);
      righeBox.append(card);
    });
  }
  renderRighe();

  // add from anagrafica
  const addAnag = selectField('Aggiungi da anagrafica Rifiuti', '', list('rifiuti').map((r) => [r.id, `${r.codiceEER} ${r.descrizione || ''}`]), (x) => {
    const r = getById('rifiuti', x); if (!r) return;
    o.righe.push({ source: 'anagrafica', rifiutoId: r.id, codiceEER: r.codiceEER, descrizione: r.descrizione, pericoloso: !!r.pericoloso, statoFisico: r.statoFisico, adr: r.adr || {}, qtaStimata: '', colli: '', imballaggio: '' });
    renderRighe(); renderWarns();
  });

  // add from EER catalogue
  const eerWrap = document.createElement('label'); eerWrap.innerHTML = '<span>Aggiungi da catalogo EER</span>';
  const eerInput = document.createElement('input'); eerInput.type = 'text'; eerInput.autocomplete = 'off';
  const eerRes = document.createElement('div'); eerRes.className = 'eer-results'; eerRes.hidden = true;
  eerInput.addEventListener('input', () => {
    const m = search(eerInput.value); eerRes.innerHTML = ''; eerRes.hidden = m.length === 0;
    for (const e of m) {
      const opt = document.createElement('div'); opt.textContent = `${e.codice} — ${e.descrizione}${e.pericoloso ? ' *' : ''}`;
      opt.addEventListener('click', () => {
        o.righe.push({ source: 'eer', codiceEER: e.codice, descrizione: e.descrizione, pericoloso: !!e.pericoloso, statoFisico: '', adr: {}, qtaStimata: '', colli: '', imballaggio: '' });
        eerInput.value = ''; eerRes.hidden = true; renderRighe(); renderWarns();
      });
      eerRes.append(opt);
    }
  });
  eerWrap.append(eerInput, eerRes);

  fsRighe.append(righeBox, addAnag, eerWrap);

  // live warnings
  const fsWarn = document.createElement('fieldset');
  fsWarn.innerHTML = '<legend>Idoneità</legend>';
  const warnBox = document.createElement('div');
  function renderWarns() {
    const probe = { ...o, dataCreazione: o.dataCreazione || new Date().toISOString() };
    const warns = getWarnings(probe, { azienda: getAzienda(), trattori: list('trattori'), personale: list('personale'), destinatari: list('destinatari') });
    warnBox.innerHTML = '';
    if (!warns.length) { warnBox.innerHTML = '<div class="warn"><span class="dot" style="background:var(--accent)"></span><span>Nessun rilievo.</span></div>'; return; }
    for (const w of warns) { const row = document.createElement('div'); row.className = 'warn'; row.innerHTML = `<span class="dot ${w.level}"></span><span>${esc(w.msg)}</span>`; warnBox.append(row); }
  }
  renderWarns();
  fsWarn.append(warnBox);

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const salva = document.createElement('button'); salva.type = 'submit'; salva.className = 'btn btn-primary'; salva.textContent = 'Salva';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.addEventListener('click', () => existing ? showDetail(existing.id) : showList());
  actions.append(salva, annulla);

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!existing) {
      const op = getSettings().operatore || '';
      o.dataCreazione = new Date().toISOString();
      o.timeline = [{ stato: 'Bozza', ts: o.dataCreazione, operatore: op }];
    }
    const saved = save('ordini', o);
    showDetail(saved.id);
  });

  form.append(fsHead, fsRighe, fsWarn, actions);
  v.append(form);
}
