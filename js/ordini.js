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

export function isADR(ordine) {
  return (ordine.righe || []).some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe)));
}

export function summary(ordine) {
  const righe = ordine.righe || [];
  const colli = righe.reduce((s, r) => s + (Number(r.colli) || 0), 0);
  return { tipologie: righe.length, colli };
}

export function applicaPresaInCarico(ordine, presa, now = new Date()) {
  ordine.presaInCarico = presa;
  if (presa && presa.confermata) {
    const cur = STATI.indexOf(ordine.stato);
    const target = STATI.indexOf('In trasporto');
    if (cur >= 0 && cur < target) {
      ordine.stato = 'In trasporto';
      ordine.timeline = (ordine.timeline || []).concat({
        stato: 'In trasporto',
        ts: now.toISOString(),
        operatore: presa.firmaAutista || presa.compilataDa,
      });
    }
  }
  return ordine;
}
