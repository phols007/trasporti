// js/ordini-ui.js
import { list, getById, save, remove, getAzienda, getSettings } from './store.js';
import { STATI, summary, nextNumero, nextStato, prevStato, normalizzaOrdine, puoPrendereInCarico, puoConsegnare } from './ordini.js';
import { getWarnings } from './idoneita.js';
import { search } from './eer.js';
import { openPresa } from './presa-ui.js';
import { openConsegna } from './consegna-ui.js';
import { creaQta, formattaQta, scartoQta, formattaScarto } from './quantita.js';
import { qtaField } from './qta-field.js';

let currentUser = null;
export function setCurrentUser(u) { currentUser = u; }

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const statoClass = (s) => 'pill-' + s.replace(/\s+/g, '-');

function anagrafiche() {
  return {
    azienda: getAzienda(),
    trattori: list('trattori'),
    rimorchi: list('rimorchi'),
    personale: list('personale'),
    destinatari: list('destinatari'),
  };
}

export function showList(filterAutistaId, categoria) {
  const ordini = list('ordini').map((o) => normalizzaOrdine(o))
    .filter((o) => (!filterAutistaId || o.autistaId === filterAutistaId) && (!categoria || o.categoria === categoria));
  const autistaMode = !!filterAutistaId;
  const titolo = autistaMode ? 'I miei ordini' : 'Ordini di lavoro';
  crumb().innerHTML = `<b>${titolo}</b>`;
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = titolo;
  const nuovoWrap = document.createElement('div'); nuovoWrap.className = 'form-actions';
  const nuovoRif = document.createElement('button'); nuovoRif.className = 'btn btn-primary'; nuovoRif.textContent = '+ Nuovo rifiuti';
  nuovoRif.addEventListener('click', () => showForm('rifiuti', null));
  const nuovoTra = document.createElement('button'); nuovoTra.className = 'btn'; nuovoTra.textContent = '+ Nuovo trasporto';
  nuovoTra.addEventListener('click', () => showForm('trasporto', null));
  nuovoWrap.append(nuovoRif, nuovoTra);
  const table = document.createElement('table');
  table.className = 'ord-table';
  table.innerHTML = '<thead><tr><th>Numero</th><th>Categoria</th><th>Cliente</th><th>Data</th><th>Righe</th><th>Stato</th>'
    + (autistaMode ? '<th>Prese</th>' : '') + '</tr></thead>';
  const tb = document.createElement('tbody');
  for (const o of ordini) {
    const tr = document.createElement('tr'); tr.className = 'linkrow';
    const t0 = (o.tappe && o.tappe[0]) || {};
    const cliente = ((t0.cliente && t0.cliente.denominazione) || '') + (o.tappe && o.tappe.length > 1 ? ` (+${o.tappe.length - 1})` : '');
    const prese = o.tappe.filter((t) => t.presaInCarico && t.presaInCarico.confermata).length;
    const preseCol = autistaMode ? `<td>prese ${prese}/${o.tappe.length}</td>` : '';
    tr.innerHTML = `<td>${esc(o.numero)}</td><td><span class="pill">${esc(o.categoria)}</span></td><td>${esc(cliente)}</td><td>${esc((o.dataCreazione || '').slice(0, 10))}</td>`
      + `<td>${summary(o).tipologie}</td><td><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span></td>` + preseCol;
    tr.addEventListener('click', () => showDetail(o.id));
    tb.append(tr);
  }
  table.append(tb);
  const panel = document.createElement('div'); panel.className = 'panel'; panel.append(table);
  const v = view(); v.innerHTML = ''; autistaMode ? v.append(head, panel) : v.append(head, nuovoWrap, panel);
}

export function showDetail(id) {
  const o = getById('ordini', id);
  if (!o) return showList();
  normalizzaOrdine(o);
  crumb().innerHTML = `Ordini / <b>${esc(o.numero)}</b>`;
  const s = summary(o);
  const prese = o.tappe.filter((t) => t.presaInCarico && t.presaInCarico.confermata).length;
  const warns = getWarnings(o, anagrafiche());
  const v = view(); v.innerHTML = '';

  const titleRow = document.createElement('div'); titleRow.className = 'title-row';
  titleRow.innerHTML = `<h2># ${esc(o.numero)}</h2><span class="pill ${statoClass(o.stato || 'Bozza')}">${esc(o.stato || 'Bozza')}</span> <span class="pill">${esc(o.categoria)}</span>`;
  const meta = document.createElement('div'); meta.className = 'ord-meta';
  const t0 = (o.tappe && o.tappe[0]) || {};
  meta.textContent = `${esc((o.dataOraTrasporto || '').replace('T', ' '))} · Operatore: ${esc((o.timeline?.[o.timeline.length - 1] || {}).operatore)}`;
  const trId = o.trattoreId || o.veicoloId;
  const trat = trId ? getById('trattori', trId) : null;
  const rim = o.rimorchioId ? getById('rimorchi', o.rimorchioId) : null;
  meta.textContent += ` · Trattore: ${esc(trat ? trat.targa : '—')}${rim ? ' + Rimorchio ' + esc(rim.targa) : ''}`;
  const tip = o.tipologiaId ? getById('tipologie', o.tipologiaId) : null;
  if (tip) meta.textContent += ` · Tipologia: ${esc(tip.nome)}`;

  const stack = document.createElement('div'); stack.className = 'stack';

  const sum = document.createElement('div'); sum.className = 'panel';
  const t0cliente = (t0.cliente && t0.cliente.denominazione) || '';
  const clienteLabel = t0cliente + (o.tappe.length > 1 ? ` (+${o.tappe.length - 1})` : '');
  sum.innerHTML = `<div class="summary">`
    + `<div><div class="k">Cliente</div><div class="v">${esc(clienteLabel)}</div></div>`
    + `<div><div class="k">Tappe / Righe / Colli</div><div class="v">${s.tappe} tappe · ${s.tipologie} tipologie · ${s.colli} colli · prese ${prese}/${s.tappe}</div></div>`
    + `<div><div class="k">Destinatario</div><div class="v">${esc((o.destinatario || {}).denominazione)}</div></div></div>`;

  const tappeWrap = document.createElement('div');
  o.tappe.forEach((tappa, ti) => {
    const box = document.createElement('div');
    const h = document.createElement('div'); h.className = 'section-head';
    h.textContent = `Tappa ${ti + 1} — ${(tappa.cliente && tappa.cliente.denominazione) || ''}${tappa.punto ? ' · ' + tappa.punto : ''}`;
    const panel = document.createElement('div'); panel.className = 'panel';
    const tbl = document.createElement('table');
    const tb = document.createElement('tbody');
    if (o.categoria === 'trasporto') {
      tbl.innerHTML = '<thead><tr><th>Descrizione</th><th>Colli</th><th>Peso</th><th>Volume</th></tr></thead>';
      for (const r of (tappa.righe || [])) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${esc(r.descrizione)}</td><td>${esc(r.colli)}</td><td>${esc(r.peso)}</td><td>${esc(r.volume)}</td>`;
        tb.append(tr);
      }
    } else {
      tbl.innerHTML = '<thead><tr><th>EER</th><th>Descrizione</th><th>Pericoloso</th><th>Qtà</th><th>Ritirata</th><th>Colli</th></tr></thead>';
      const preseRighe = (tappa.presaInCarico && tappa.presaInCarico.righe) || [];
      for (const [ri, r] of (tappa.righe || []).entries()) {
        const tr = document.createElement('tr');
        const ritirata = (preseRighe[ri] && preseRighe[ri].qta) || null;
        const s = scartoQta(r.qta, ritirata);
        const testoScarto = formattaScarto(s);
        const classeScarto = s && s.incompatibile ? ' incompatibile' : '';
        const cellaRitirata = ritirata
          ? `${esc(formattaQta(ritirata))}${testoScarto ? `<div class="qta-scarto${classeScarto}">${esc(testoScarto)}</div>` : ''}`
          : '—';
        tr.innerHTML = `<td>${esc(r.codiceEER)}</td><td>${esc(r.descrizione)}</td><td>${r.pericoloso ? '<span class="pill pill-scaduto">sì</span>' : ''}</td><td>${esc(formattaQta(r.qta))}</td><td>${cellaRitirata}</td><td>${esc(r.colli)}</td>`;
        tb.append(tr);
      }
    }
    tbl.append(tb); panel.append(tbl);
    const presa = tappa.presaInCarico;
    const pr = document.createElement('div'); pr.className = 'ord-meta'; pr.style.margin = '0.5rem 0';
    pr.innerHTML = presa
      ? `Presa: <span class="pill pill-${esc(presa.esito)}">${esc(presa.esito)}</span>${presa.confermata ? ' · confermata' : ' · bozza'} (${esc(presa.compilataDa)})`
      : 'Presa: non compilata';
    const pbtn = document.createElement('button'); pbtn.className = 'btn'; pbtn.textContent = 'Presa in carico';
    const esitoPresa = puoPrendereInCarico(o);
    pbtn.disabled = !esitoPresa.ok;
    pbtn.onclick = () => openPresa(o, ti, currentUser, () => showDetail(o.id));
    panel.append(pr, pbtn);
    if (!esitoPresa.ok) {
      const motivo = document.createElement('span');
      motivo.className = 'action-motivo';
      motivo.textContent = esitoPresa.motivo;
      panel.append(motivo);
    }
    box.append(h, panel); tappeWrap.append(box);
  });

  const idoneita = document.createElement('div');
  if (o.categoria !== 'trasporto') {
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
  }

  const consegna = o.consegna;
  const consegnaBox = document.createElement('div');
  const ch = document.createElement('div'); ch.className = 'section-head'; ch.textContent = 'Consegna a destino';
  const cp = document.createElement('div'); cp.className = 'panel';
  if (!consegna) {
    cp.innerHTML = '<div class="ord-meta" style="margin:0">Non ancora consegnato.</div>';
  } else {
    const righe = (consegna.righe || []).map((r) => `${esc(r.rif)}: ${esc(formattaQta(r.qta))}`).join(' · ');
    cp.innerHTML = `<div><span class="pill pill-${esc(consegna.esito)}">${esc(consegna.esito)}</span>${consegna.motivoEsito ? ' — ' + esc(consegna.motivoEsito) : ''}</div>`
      + `<div class="ord-meta" style="margin:0.4rem 0">${esc((consegna.dataOraConsegna || '').replace('T', ' '))} · accettate: ${righe}</div>`
      + `${consegna.note ? `<div>Note: ${esc(consegna.note)}</div>` : ''}`
      + `<div class="ord-meta" style="margin:0.4rem 0 0">Ricevuta da ${esc(consegna.firmaDestinatario)} · ${esc(consegna.compilataDa)} (${esc(consegna.ruoloCompilatore)})${consegna.confermata ? ' · confermata' : ' · bozza'}</div>`;
  }
  consegnaBox.append(ch, cp);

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
  edit.addEventListener('click', () => showForm(o.categoria, o.id));
  const del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Elimina';
  del.addEventListener('click', () => { if (confirm('Eliminare ordine?')) { remove('ordini', o.id); showList(null); } });
  actions.append(edit, del);
  const esitoConsegna = puoConsegnare(o);
  const cbtn = document.createElement('button'); cbtn.className = 'btn'; cbtn.textContent = 'Consegna a destino';
  cbtn.disabled = !esitoConsegna.ok;
  cbtn.addEventListener('click', () => openConsegna(o, currentUser, () => showDetail(o.id)));
  actions.append(cbtn);
  if (!esitoConsegna.ok) {
    const motivo = document.createElement('span');
    motivo.className = 'action-motivo';
    motivo.textContent = esitoConsegna.motivo;
    actions.append(motivo);
  }
  sp.append(actions);

  statoBox.append(sh, sp);

  let trasportoBox = null;
  if (o.categoria === 'trasporto') {
    const v = o.vettore || {}; const t = o.tariffa || {};
    const vettoreTxt = (v.nominativo || v.piva || v.targa)
      ? [v.nominativo, v.piva, v.targa].filter(Boolean).map(esc).join(' · ')
      : 'mezzo proprio';
    const tariffaTxt = [t.imponibile ? '€ ' + esc(t.imponibile) : '', t.iva ? 'IVA ' + esc(t.iva) : '', t.modalita ? esc(t.modalita) : '']
      .filter(Boolean).join(' · ') || '—';
    trasportoBox = document.createElement('div');
    const th = document.createElement('div'); th.className = 'section-head'; th.textContent = 'Dettaglio trasporto';
    const tp = document.createElement('div'); tp.className = 'panel';
    tp.innerHTML = `<div>Vettore: ${vettoreTxt}</div>`
      + `<div>Tariffa: ${tariffaTxt}</div>`
      + `<div>Riferimento: ${esc(o.riferimentoCliente) || '—'}</div>`
      + `<div>Tipo servizio: ${esc(o.tipoServizio) || '—'}</div>`
      + `<div>Consegna prevista: ${esc((o.consegnaPrevista || '').replace('T', ' ')) || '—'}</div>`;
    trasportoBox.append(th, tp);
  }

  stack.append(sum, tappeWrap, ...(trasportoBox ? [trasportoBox] : []), idoneita, consegnaBox, statoBox);
  v.append(titleRow, meta, stack);
}

function changeStato(o, stato) {
  const op = (currentUser && (currentUser.nome || currentUser.username)) || getSettings().operatore || '';
  o.stato = stato;
  o.timeline = (o.timeline || []).concat({ stato, ts: new Date().toISOString(), operatore: op });
  save('ordini', o);
  showDetail(o.id);
}

export function showForm(categoria, id) {
  const existing = id ? getById('ordini', id) : null;
  if (existing) normalizzaOrdine(existing);
  const cat = existing ? existing.categoria : (categoria || 'rifiuti');
  const o = existing
    ? JSON.parse(JSON.stringify(existing))
    : { numero: nextNumero(list('ordini')), categoria: cat, stato: 'Bozza', destinatario: {}, tappe: [] };
  o.categoria = cat;
  if (!o.tappe) normalizzaOrdine(o);
  if (!o.tappe.length) o.tappe = [emptyTappa()];
  crumb().innerHTML = `Trasporti / <b>${esc(o.numero)}</b>`;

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

  // live warnings — declared before use in fsHead fields
  const fsWarn = document.createElement('fieldset');
  fsWarn.innerHTML = '<legend>Idoneità</legend>';
  const warnBox = document.createElement('div');
  function renderWarns() {
    if (o.categoria === 'trasporto') { warnBox.innerHTML = ''; return; }
    const probe = { ...o, dataCreazione: o.dataCreazione || new Date().toISOString() };
    const warns = getWarnings(probe, anagrafiche());
    warnBox.innerHTML = '';
    if (!warns.length) { warnBox.innerHTML = '<div class="warn"><span class="dot" style="background:var(--accent)"></span><span>Nessun rilievo.</span></div>'; return; }
    for (const w of warns) { const row = document.createElement('div'); row.className = 'warn'; row.innerHTML = `<span class="dot ${w.level}"></span><span>${esc(w.msg)}</span>`; warnBox.append(row); }
  }

  const fsHead = document.createElement('fieldset');
  fsHead.innerHTML = '<legend>Ordine</legend>';
  fsHead.append(
    selectField('Destinatario', o.destinatario.rifId, list('destinatari').map((d) => [d.id, d.denominazione]), (x) => {
      const d = getById('destinatari', x); o.destinatario = { rifId: x, denominazione: d ? d.denominazione : '' };
    }),
    selectField('Trattore', o.trattoreId || o.veicoloId, list('trattori').map((t) => [t.id, t.targa]), (x) => { o.trattoreId = x; renderWarns(); }),
    selectField('Rimorchio (opzionale)', o.rimorchioId, list('rimorchi').map((r) => [r.id, r.targa]), (x) => { o.rimorchioId = x; }),
    selectField('Autista', o.autistaId, list('personale').map((p) => [p.id, p.nominativo]), (x) => { o.autistaId = x; renderWarns(); }),
    selectField('Tipologia (trasporti)', o.tipologiaId, list('tipologie').filter((tp) => tp.attivo).map((tp) => [tp.id, `${tp.nome} (${tp.categoria})`]), (x) => { o.tipologiaId = x; }),
    field('Data/ora trasporto', o.dataOraTrasporto, (x) => { o.dataOraTrasporto = x; renderWarns(); }, 'datetime-local'),
    field('Note', o.note, (x) => { o.note = x; }),
  );

  // tappe
  const tappeBox = document.createElement('div');
  function renderTappe() {
    tappeBox.innerHTML = '';
    o.tappe.forEach((tappa, ti) => {
      const fs = document.createElement('fieldset');
      fs.innerHTML = `<legend>Tappa ${ti + 1}</legend>`;
      fs.append(
        selectField('Cliente / produttore', tappa.cliente.rifId, list('clienti').map((c) => [c.id, c.denominazione]), (x) => {
          const c = getById('clienti', x); tappa.cliente = { rifId: x, denominazione: c ? c.denominazione : '' };
        }),
        field('Punto di ritiro', tappa.punto, (x) => { tappa.punto = x; }),
        field('Note tappa', tappa.note, (x) => { tappa.note = x; }),
      );
      const righeList = document.createElement('div');
      const renderRighe = () => {
        righeList.innerHTML = '';
        tappa.righe.forEach((r, ri) => {
          const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.5rem';
          card.innerHTML = `<strong>${esc(r.codiceEER || '—')}</strong> ${esc(r.descrizione || '')} ${r.pericoloso ? '<span class="pill pill-scaduto">pericoloso</span>' : ''}`;
          card.append(
            qtaField('Quantità', r.qta, (q) => { r.qta = q; }),
            field('Colli', r.colli, (x) => { r.colli = x === '' ? null : Number(x); }, 'number'),
            field('Imballaggio', r.imballaggio, (x) => { r.imballaggio = x; }),
          );
          const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi riga';
          del.onclick = () => { tappa.righe.splice(ri, 1); renderRighe(); renderWarns(); };
          card.append(del); righeList.append(card);
        });
      };
      renderRighe();
      const addAnag = selectField('Aggiungi da anagrafica Rifiuti', '', list('rifiuti').map((r) => [r.id, `${r.codiceEER} ${r.descrizione || ''}`]), (x) => {
        const r = getById('rifiuti', x); if (!r) return;
        tappa.righe.push({ source: 'anagrafica', rifiutoId: r.id, codiceEER: r.codiceEER, descrizione: r.descrizione, pericoloso: !!r.pericoloso, statoFisico: r.statoFisico, adr: r.adr || {}, qta: creaQta(null, ''), colli: null, imballaggio: '' });
        renderRighe(); renderWarns();
      });
      const eerWrap = document.createElement('label'); eerWrap.innerHTML = '<span>Aggiungi da catalogo EER</span>';
      const eerInput = document.createElement('input'); eerInput.type = 'text'; eerInput.autocomplete = 'off';
      const eerRes = document.createElement('div'); eerRes.className = 'eer-results'; eerRes.hidden = true;
      eerInput.addEventListener('input', () => {
        const m = search(eerInput.value); eerRes.innerHTML = ''; eerRes.hidden = m.length === 0;
        for (const e of m) {
          const opt = document.createElement('div'); opt.textContent = `${e.codice} — ${e.descrizione}${e.pericoloso ? ' *' : ''}`;
          opt.onclick = () => { tappa.righe.push({ source: 'eer', codiceEER: e.codice, descrizione: e.descrizione, pericoloso: !!e.pericoloso, statoFisico: '', adr: {}, qta: creaQta(null, ''), colli: null, imballaggio: '' }); eerInput.value = ''; eerRes.hidden = true; renderRighe(); renderWarns(); };
          eerRes.append(opt);
        }
      });
      eerWrap.append(eerInput, eerRes);
      const delTappa = document.createElement('button'); delTappa.type = 'button'; delTappa.className = 'btn'; delTappa.textContent = 'Rimuovi tappa';
      delTappa.onclick = () => { o.tappe.splice(ti, 1); if (!o.tappe.length) o.tappe.push(emptyTappa()); renderTappe(); renderWarns(); };
      if (cat === 'trasporto') {
        const merciList = document.createElement('div');
        const renderMerci = () => {
          merciList.innerHTML = '';
          tappa.righe.forEach((r, ri) => {
            const card = document.createElement('div'); card.className = 'panel'; card.style.marginBottom = '0.5rem';
            card.append(
              field('Descrizione merce', r.descrizione, (x) => { r.descrizione = x; }),
              field('Colli', r.colli, (x) => { r.colli = x; }),
              field('Peso', r.peso, (x) => { r.peso = x; }),
              field('Volume', r.volume, (x) => { r.volume = x; }),
              field('Note', r.note, (x) => { r.note = x; }),
            );
            const del = document.createElement('button'); del.type = 'button'; del.className = 'btn'; del.textContent = 'Rimuovi merce';
            del.onclick = () => { tappa.righe.splice(ri, 1); renderMerci(); };
            card.append(del); merciList.append(card);
          });
        };
        renderMerci();
        const addMerce = document.createElement('button'); addMerce.type = 'button'; addMerce.className = 'btn'; addMerce.textContent = '+ Aggiungi merce';
        addMerce.onclick = () => { tappa.righe.push({ descrizione: '', colli: '', peso: '', volume: '', note: '' }); renderMerci(); };
        fs.append(merciList, addMerce, delTappa);
      } else {
        fs.append(righeList, addAnag, eerWrap, delTappa);
      }
      tappeBox.append(fs);
    });
  }
  renderTappe();
  const addTappa = document.createElement('button'); addTappa.type = 'button'; addTappa.className = 'btn'; addTappa.textContent = '+ Aggiungi tappa';
  addTappa.onclick = () => { o.tappe.push(emptyTappa()); renderTappe(); renderWarns(); };

  renderWarns();
  fsWarn.append(warnBox);

  let fsTrasporto = null;
  if (cat === 'trasporto') {
    o.vettore = o.vettore || {}; o.tariffa = o.tariffa || {};
    fsTrasporto = document.createElement('fieldset');
    fsTrasporto.innerHTML = '<legend>Dettagli trasporto</legend>';

    const vfs = document.createElement('fieldset'); vfs.innerHTML = '<legend>Vettore (vuoto = mezzo proprio)</legend>';
    vfs.append(
      field('Nominativo', o.vettore.nominativo, (x) => { o.vettore.nominativo = x; }),
      field('P.IVA', o.vettore.piva, (x) => { o.vettore.piva = x; }),
      field('Targa esterna', o.vettore.targa, (x) => { o.vettore.targa = x; }),
    );

    const tfs = document.createElement('fieldset'); tfs.innerHTML = '<legend>Tariffa</legend>';
    tfs.append(
      field('Imponibile', o.tariffa.imponibile, (x) => { o.tariffa.imponibile = x; }),
      field('IVA', o.tariffa.iva, (x) => { o.tariffa.iva = x; }),
      selectField('Modalità', o.tariffa.modalita, [['a viaggio', 'a viaggio'], ['a peso', 'a peso'], ['a km', 'a km']], (x) => { o.tariffa.modalita = x; }),
    );

    // consegna prevista — datetime-local built manually
    const cl = document.createElement('label'); cl.innerHTML = '<span>Consegna prevista</span>';
    const ci = document.createElement('input'); ci.type = 'datetime-local'; ci.value = o.consegnaPrevista || '';
    ci.addEventListener('input', () => { o.consegnaPrevista = ci.value; });
    cl.append(ci);

    fsTrasporto.append(
      vfs, tfs,
      field('Riferimento cliente / commessa', o.riferimentoCliente, (x) => { o.riferimentoCliente = x; }),
      selectField('Tipo servizio', o.tipoServizio, [['completo', 'completo'], ['groupage', 'groupage'], ['espresso', 'espresso'], ['dedicato', 'dedicato']], (x) => { o.tipoServizio = x; }),
      cl,
    );
  }

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const salva = document.createElement('button'); salva.type = 'submit'; salva.className = 'btn btn-primary'; salva.textContent = 'Salva';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.addEventListener('click', () => existing ? showDetail(existing.id) : showList(null));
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

  const parts = [fsHead, tappeBox, addTappa];
  if (cat !== 'trasporto') parts.push(fsWarn);
  if (fsTrasporto) parts.push(fsTrasporto);
  parts.push(actions);
  form.append(...parts);
  v.append(form);
}

function emptyTappa() { return { cliente: {}, punto: '', note: '', righe: [] }; }
