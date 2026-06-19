// js/consegna-ui.js
import { save } from './store.js';
import { applicaConsegna, normalizzaOrdine } from './ordini.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const ESITI = ['accettata', 'parziale', 'respinta'];

export function openConsegna(ordine, utente, onDone) {
  normalizzaOrdine(ordine);
  crumb().innerHTML = `Consegna / <b>${esc(ordine.numero)}</b>`;
  const ruolo = utente && utente.ruolo === 'autista' ? 'autista' : 'ufficio';
  const nome = (utente && utente.nome) || '';
  const righeFlat = ordine.tappe.flatMap((t) => t.righe || []);
  const prev = ordine.consegna || {};
  const c = {
    compilataDa: nome, ruoloCompilatore: ruolo,
    dataOraConsegna: prev.dataOraConsegna || new Date().toISOString().slice(0, 16),
    esito: prev.esito || 'accettata', motivoEsito: prev.motivoEsito || '',
    note: prev.note || '',
    righe: righeFlat.map((r, i) => ({ rif: r.codiceEER || r.descrizione, qtaAccettata: (prev.righe && prev.righe[i] && prev.righe[i].qtaAccettata) || '' })),
    confermata: false, firmaDestinatario: prev.firmaDestinatario || '',
  };

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Consegna a destino — ${esc(ordine.numero)}`;
  const meta = document.createElement('div'); meta.className = 'ord-meta'; meta.textContent = `Compilata da: ${nome} (${ruolo})`;

  const field = (label, value, type, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value)); l.append(i); return l;
  };

  const dt = field('Data/ora consegna', c.dataOraConsegna, 'datetime-local', (x) => { c.dataOraConsegna = x; });

  const el = document.createElement('label'); el.innerHTML = '<span>Esito</span>';
  const es = document.createElement('select');
  es.innerHTML = ESITI.map((e) => `<option${e === c.esito ? ' selected' : ''}>${e}</option>`).join('');
  el.append(es);
  const motivo = field('Motivo', c.motivoEsito, 'text', (x) => { c.motivoEsito = x; });
  const syncMotivo = () => { motivo.style.display = es.value === 'accettata' ? 'none' : ''; };
  es.addEventListener('change', () => { c.esito = es.value; syncMotivo(); });
  syncMotivo();

  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità accettate a destino</legend>';
  righeFlat.forEach((r, i) => {
    const row = document.createElement('label');
    row.innerHTML = `<span>${esc(r.codiceEER || r.descrizione)} (ritirata: ${esc(r.qtaStimata || r.peso || '')})</span>`;
    const inp = document.createElement('input'); inp.type = 'text'; inp.value = c.righe[i].qtaAccettata; inp.placeholder = 'qtà accettata';
    inp.addEventListener('input', () => { c.righe[i].qtaAccettata = inp.value; });
    row.append(inp); righeBox.append(row);
  });

  const note = field('Note consegna', c.note, 'text', (x) => { c.note = x; });

  const confLabel = document.createElement('label'); confLabel.className = 'ms-opt';
  const conf = document.createElement('input'); conf.type = 'checkbox';
  confLabel.append(conf, document.createTextNode(' Confermo la consegna'));
  const firma = field('Firma destinatario', c.firmaDestinatario, 'text', (x) => { c.firmaDestinatario = x; });

  const err = document.createElement('div'); err.className = 'form-errors'; err.hidden = true;
  const actions = document.createElement('div'); actions.className = 'form-actions';
  const bozza = document.createElement('button'); bozza.type = 'button'; bozza.className = 'btn'; bozza.textContent = 'Salva bozza';
  const conferma = document.createElement('button'); conferma.type = 'submit'; conferma.className = 'btn btn-primary'; conferma.textContent = 'Conferma consegna';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.onclick = () => onDone();
  actions.append(conferma, bozza, annulla);

  function persist(confermata) {
    const errs = [];
    if (c.esito !== 'accettata' && !c.motivoEsito.trim()) errs.push('Indica il motivo (esito non accettata).');
    if (confermata && !conf.checked) errs.push('Spunta "Confermo la consegna" per confermare.');
    if (confermata && !((c.firmaDestinatario || '').trim())) errs.push('La firma del destinatario è obbligatoria per confermare.');
    if (errs.length) { err.hidden = false; err.innerHTML = errs.map((e) => `<div>• ${e}</div>`).join(''); return; }
    c.confermata = confermata;
    applicaConsegna(ordine, c);
    save('ordini', ordine);
    onDone();
  }
  bozza.onclick = () => persist(false);
  form.addEventListener('submit', (ev) => { ev.preventDefault(); persist(true); });

  form.append(meta, dt, el, motivo, righeBox, note, confLabel, firma, err, actions);
  v.append(head, form);
}
