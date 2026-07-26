// js/ui.js — primitive DOM condivise fra le viste

// intestazione di pagina: titolo grande piu' eventuali azioni a destra
export function pageHead(titolo, ...azioni) {
  const head = document.createElement('div'); head.className = 'page-head';
  const h1 = document.createElement('h1'); h1.className = 'page-title'; h1.textContent = titolo;
  head.append(h1);
  const utili = azioni.filter(Boolean);
  if (utili.length) {
    const wrap = document.createElement('div'); wrap.className = 'page-actions';
    wrap.append(...utili);
    head.append(wrap);
  }
  return head;
}

// riga dati in sola lettura: etichetta piccola sopra, valore sotto
export function dataRow(label, valore) {
  const row = document.createElement('div'); row.className = 'row';
  const body = document.createElement('div'); body.className = 'row-body';
  const l = document.createElement('span'); l.className = 'row-label'; l.textContent = label;
  const v = document.createElement('span'); v.className = 'row-value'; v.innerHTML = valore ?? '';
  body.append(l, v); row.append(body);
  return row;
}

// sezione: pannello con eyebrow opzionale, titolo opzionale, descrizione opzionale
export function section({ eyebrow, titolo, descrizione } = {}) {
  const sez = document.createElement('div'); sez.className = 'section';
  if (eyebrow) { const e = document.createElement('span'); e.className = 'eyebrow'; e.textContent = eyebrow; sez.append(e); }
  if (titolo) { const t = document.createElement('h2'); t.className = 'section-title'; t.textContent = titolo; sez.append(t); }
  if (descrizione) { const d = document.createElement('p'); d.className = 'section-desc'; d.textContent = descrizione; sez.append(d); }
  return sez;
}
