export const STATI = ['Bozza', 'Confermato', 'In trasporto', 'Concluso'];

export function nextNumero(ordini) {
  const nums = (ordini || [])
    .map((o) => parseInt(String(o.numero || '').replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return 'OL-' + String(max + 1).padStart(4, '0');
}

export function nextStato(stato) {
  const i = STATI.indexOf(stato);
  return i >= 0 && i < STATI.length - 1 ? STATI[i + 1] : null;
}

export function prevStato(stato) {
  const i = STATI.indexOf(stato);
  return i > 0 ? STATI[i - 1] : null;
}

export function normalizzaOrdine(ordine) {
  if (!ordine.tappe) {
    ordine.tappe = ordine.righe
      ? [{ cliente: ordine.cliente || {}, punto: ordine.puntoRitiro || '', note: '', righe: ordine.righe, presaInCarico: ordine.presaInCarico }]
      : [];
  }
  ordine.categoria = ordine.categoria || 'rifiuti';
  return ordine;
}

export function summary(ordine) {
  normalizzaOrdine(ordine);
  const righe = ordine.tappe.flatMap((t) => t.righe || []);
  const colli = righe.reduce((s, r) => s + (Number(r.colli) || 0), 0);
  return { tappe: ordine.tappe.length, tipologie: righe.length, colli };
}

export function qtaRitirateFlat(ordine) {
  normalizzaOrdine(ordine);
  return ordine.tappe.flatMap((t) => {
    const righe = t.righe || [];
    const prese = (t.presaInCarico && t.presaInCarico.righe) || [];
    return righe.map((_, i) => (prese[i] && prese[i].qta) || null);
  });
}

export function isADR(ordine) {
  normalizzaOrdine(ordine);
  return ordine.tappe.some((t) => (t.righe || []).some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe))));
}

export function puoPrendereInCarico(ordine) {
  normalizzaOrdine(ordine);
  if (STATI.indexOf(ordine.stato) < STATI.indexOf('Confermato')) {
    return { ok: false, motivo: "Ordine in Bozza: va prima confermato dall'ufficio" };
  }
  return { ok: true, motivo: '' };
}

export function puoConsegnare(ordine) {
  normalizzaOrdine(ordine);
  if (STATI.indexOf(ordine.stato) < STATI.indexOf('In trasporto')) {
    return { ok: false, motivo: 'Trasporto non ancora iniziato' };
  }
  const conRitiro = ordine.tappe.some((t) => t && t.presaInCarico && t.presaInCarico.confermata);
  if (!conRitiro) {
    return { ok: false, motivo: 'Nessuna merce ritirata: manca la presa in carico' };
  }
  return { ok: true, motivo: '' };
}

export function applicaPresaInCarico(ordine, tappaIndex, presa, now = new Date()) {
  normalizzaOrdine(ordine);
  if (!puoPrendereInCarico(ordine).ok) return ordine;
  if (ordine.tappe[tappaIndex]) ordine.tappe[tappaIndex].presaInCarico = presa;
  if (presa && presa.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('In trasporto');
    if (cur >= 0 && cur < target) {
      ordine.stato = 'In trasporto';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'In trasporto', ts: now.toISOString(), operatore: presa.firmaAutista || presa.compilataDa,
      });
    }
  }
  return ordine;
}

export function applicaConsegna(ordine, consegna, now = new Date()) {
  normalizzaOrdine(ordine);
  if (!puoConsegnare(ordine).ok) return ordine;
  ordine.consegna = consegna;
  if (consegna && consegna.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('Concluso');
    if (cur >= 0 && cur < target) {
      ordine.stato = 'Concluso';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'Concluso', ts: now.toISOString(), operatore: consegna.firmaDestinatario || consegna.compilataDa,
      });
    }
  }
  return ordine;
}
