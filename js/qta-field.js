// js/qta-field.js — controllo condiviso per l'inserimento di una quantità
import { UNITA, creaQta, leggiQta } from './quantita.js';

export function qtaField(label, qta, onChange) {
  const q = leggiQta(qta);
  const wrap = document.createElement('label');
  wrap.innerHTML = `<span>${label}</span>`;

  const row = document.createElement('div');
  row.className = 'qta-field';

  const num = document.createElement('input');
  num.type = 'number'; num.step = 'any'; num.min = '0';
  num.placeholder = 'quantità';
  num.value = q.valore === null ? '' : String(q.valore);

  const sel = document.createElement('select');
  sel.innerHTML = '<option value="">unità</option>'
    + UNITA.map((u) => `<option value="${u}"${u === q.unita ? ' selected' : ''}>${u}</option>`).join('');

  const notifica = () => onChange(creaQta(num.value, sel.value));
  num.addEventListener('input', notifica);
  sel.addEventListener('change', notifica);

  row.append(num, sel);
  wrap.append(row);
  return wrap;
}
