// js/presa-ui.js
import { save } from './store.js';
import { applicaPresaInCarico } from './ordini.js';
import { formattaQta, creaQta, scartoQta, formattaScarto } from './quantita.js';
import { qtaField } from './qta-field.js';

const view = () => document.getElementById('view');
const crumb = () => document.getElementById('breadcrumb');
const esc = (s) => String(s ?? '');
const ESITI = ['accettato', 'parziale', 'rifiutato'];

export function openPresa(ordine, tappaIndex, utente, onDone) {
  const tappa = ordine.tappe[tappaIndex];
  crumb().innerHTML = `Presa in carico / <b>${esc(ordine.numero)}</b> · tappa ${tappaIndex + 1}`;
  const ruolo = utente && utente.ruolo === 'autista' ? 'autista' : 'ufficio';
  const nome = (utente && utente.nome) || '';
  const prev = tappa.presaInCarico || {};
  const p = {
    compilataDa: nome, ruoloCompilatore: ruolo,
    dataOraRitiro: prev.dataOraRitiro || new Date().toISOString().slice(0, 16),
    esito: prev.esito || 'accettato', motivoEsito: prev.motivoEsito || '',
    note: prev.note || '',
    righe: (tappa.righe || []).map((r, i) => ({
      codiceEER: r.codiceEER || r.descrizione,
      qta: (prev.righe && prev.righe[i] && prev.righe[i].qta) || creaQta(null, ''),
    })),
    confermata: false, firmaAutista: prev.firmaAutista || nome,
  };

  const v = view(); v.innerHTML = '';
  const form = document.createElement('form');
  const head = document.createElement('div'); head.className = 'section-head'; head.textContent = `Presa in carico — ${esc(ordine.numero)}`;

  const meta = document.createElement('div'); meta.className = 'ord-meta';
  meta.textContent = `Compilata da: ${nome} (${ruolo})`;

  const field = (label, value, type, oninput) => {
    const l = document.createElement('label'); l.innerHTML = `<span>${label}</span>`;
    const i = document.createElement('input'); i.type = type; i.value = value ?? '';
    i.addEventListener('input', () => oninput(i.value)); l.append(i); return l;
  };

  const dt = field('Data/ora ritiro', p.dataOraRitiro, 'datetime-local', (x) => { p.dataOraRitiro = x; });

  const el = document.createElement('label'); el.innerHTML = '<span>Esito</span>';
  const es = document.createElement('select');
  es.innerHTML = ESITI.map((e) => `<option${e === p.esito ? ' selected' : ''}>${e}</option>`).join('');
  el.append(es);
  const motivo = field('Motivo', p.motivoEsito, 'text', (x) => { p.motivoEsito = x; });
  const syncMotivo = () => { motivo.style.display = es.value === 'accettato' ? 'none' : ''; };
  es.addEventListener('change', () => { p.esito = es.value; syncMotivo(); });
  syncMotivo();

  const righeBox = document.createElement('fieldset'); righeBox.innerHTML = '<legend>Quantità effettive</legend>';
  (tappa.righe || []).forEach((r, i) => {
    const etichetta = `${esc(r.codiceEER || r.descrizione)} — ${esc(r.descrizione)} (stimata: ${esc(formattaQta(r.qta))})`;
    const hint = document.createElement('div'); hint.className = 'qta-scarto';
    const aggiornaHint = () => {
      const s = scartoQta(r.qta, p.righe[i].qta);
      hint.textContent = formattaScarto(s);
      hint.classList.toggle('incompatibile', !!(s && s.incompatibile));
    };
    const campo = qtaField(etichetta, p.righe[i].qta, (q) => { p.righe[i].qta = q; aggiornaHint(); });
    campo.append(hint);
    aggiornaHint();
    righeBox.append(campo);
  });

  const note = field('Note ritiro', p.note, 'text', (x) => { p.note = x; });

  const confLabel = document.createElement('label'); confLabel.className = 'ms-opt';
  const conf = document.createElement('input'); conf.type = 'checkbox';
  confLabel.append(conf, document.createTextNode(' Confermo la presa in carico'));
  const firma = field('Firma (nome)', p.firmaAutista || nome, 'text', (x) => { p.firmaAutista = x; });

  const err = document.createElement('div'); err.className = 'form-errors'; err.hidden = true;

  const actions = document.createElement('div'); actions.className = 'form-actions';
  const bozza = document.createElement('button'); bozza.type = 'button'; bozza.className = 'btn'; bozza.textContent = 'Salva bozza';
  const conferma = document.createElement('button'); conferma.type = 'submit'; conferma.className = 'btn btn-primary'; conferma.textContent = 'Conferma presa in carico';
  const annulla = document.createElement('button'); annulla.type = 'button'; annulla.className = 'btn'; annulla.textContent = 'Annulla';
  annulla.onclick = () => onDone();
  actions.append(conferma, bozza, annulla);

  function persist(confermata) {
    const errs = [];
    if (p.esito !== 'accettato' && !p.motivoEsito.trim()) errs.push('Indica il motivo (esito non accettato).');
    if (confermata && !((p.firmaAutista || '').trim())) errs.push('La firma è obbligatoria per confermare.');
    if (confermata && !conf.checked) errs.push('Spunta "Confermo la presa in carico" per confermare.');
    if (errs.length) { err.hidden = false; err.innerHTML = errs.map((e) => `<div>• ${e}</div>`).join(''); return; }
    p.confermata = confermata;
    applicaPresaInCarico(ordine, tappaIndex, p);
    save('ordini', ordine);
    onDone();
  }
  bozza.onclick = () => persist(false);
  form.addEventListener('submit', (ev) => { ev.preventDefault(); persist(true); });

  form.append(meta, dt, el, motivo, righeBox, note, confLabel, firma, err, actions);
  v.append(head, form);
}
