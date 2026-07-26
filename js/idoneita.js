function days(dateStr, today) {
  if (!dateStr) return null;
  const d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86400000);
}

function controllaMezzo(mezzo, tipo, refTrasp, add) {
  if (!mezzo || !mezzo.scadenze) return;
  const prefisso = tipo === 'rimorchio' ? 'rimorchio' : 'veicolo';
  const soggetto = tipo === 'rimorchio' ? 'del rimorchio' : 'del trattore';
  const targa = mezzo.targa ? ` ${mezzo.targa}` : '';
  const documenti = tipo === 'rimorchio'
    ? [['revisione', 'Revisione'], ['assicurazione', 'Assicurazione']]
    : [['revisione', 'Revisione'], ['assicurazione', 'Assicurazione'], ['adr', 'ADR']];

  for (const [chiave, etichetta] of documenti) {
    const g = days(mezzo.scadenze[chiave], refTrasp);
    if (g === null) continue;
    if (g < 0) add('critico', `${prefisso}_scadenza`, `${etichetta} ${soggetto}${targa} scaduta alla data del trasporto.`);
    else if (g <= 30) add('attenzione', `${prefisso}_scadenza_vicina`, `${etichetta} ${soggetto}${targa} in scadenza (${g} giorni).`);
  }

  const gb = days(mezzo.scadenze.bollo, refTrasp);
  if (gb === null) return;
  if (gb < 0) add('attenzione', `${prefisso}_bollo`, `Bollo ${soggetto}${targa} scaduto alla data del trasporto.`);
  else if (gb <= 30) add('attenzione', `${prefisso}_bollo`, `Bollo ${soggetto}${targa} in scadenza (${gb} giorni).`);
}

export function getWarnings(ordine, anagrafiche, today = new Date()) {
  const { azienda = {}, trattori = [], rimorchi = [], personale = [], destinatari = [] } = anagrafiche || {};
  const W = [];
  const add = (level, code, msg) => W.push({ level, code, msg });

  const tappe = ordine.tappe || (ordine.righe ? [{ righe: ordine.righe }] : []);
  const righe = tappe.flatMap((t) => t.righe || []);
  const hasPericoloso = righe.some((r) => r.pericoloso);
  const adr = righe.some((r) => r.pericoloso || (r.adr && (r.adr.un || r.adr.classe)));
  const refCreaz = new Date((ordine.dataCreazione || '').slice(0, 10) + 'T00:00:00');
  const refTrasp = ordine.dataOraTrasporto ? new Date(String(ordine.dataOraTrasporto).slice(0, 10) + 'T00:00:00') : today;
  const creazRef = ordine.dataCreazione ? refCreaz : today;

  const veicolo = trattori.find((t) => t.id === (ordine.trattoreId || ordine.veicoloId));
  const rimorchio = rimorchi.find((r) => r.id === ordine.rimorchioId);
  const autista = personale.find((p) => p.id === ordine.autistaId);
  const dest = destinatari.find((d) => d.id === (ordine.destinatario && ordine.destinatario.rifId));

  // Albo
  if (azienda.albo && azienda.albo.scadenza) {
    const g = days(azienda.albo.scadenza, creazRef);
    if (g < 0) add('critico', 'albo_scaduto', "Iscrizione Albo scaduta alla data dell'ordine.");
    else if (g <= 30) add('attenzione', 'albo_in_scadenza', `Iscrizione Albo in scadenza (${g} giorni).`);
  }
  // RENTRI
  if (azienda.rentri && azienda.rentri.stato && azienda.rentri.stato.toLowerCase() !== 'attivo') {
    add('attenzione', 'rentri_inattivo', 'Iscrizione RENTRI non attiva.');
  }
  // Veicolo categoria
  if (veicolo && hasPericoloso && veicolo.categoriaAlbo !== '5') {
    add('critico', 'veicolo_categoria', 'Rifiuti pericolosi ma veicolo non in categoria Albo 5.');
  }
  // Scadenze mezzi (trattore + rimorchio)
  controllaMezzo(veicolo, 'trattore', refTrasp, add);
  controllaMezzo(rimorchio, 'rimorchio', refTrasp, add);
  // Autista ADR
  if (adr && autista) {
    const lic = autista.patentinoADR;
    const g = lic ? days(lic.scadenza, refTrasp) : null;
    const valido = lic && lic.presente && (g === null || g >= 0);
    if (!valido) add('critico', 'autista_adr', "Trasporto ADR ma patentino ADR dell'autista mancante o scaduto.");
  }
  // Geoloc cat 5 (obbligo dal 30/06/2026)
  if (veicolo && veicolo.categoriaAlbo === '5' && !veicolo.geoloc) {
    const g = days('2026-06-30', refTrasp);
    if (g !== null && g <= 0) add('attenzione', 'geoloc_cat5', 'Veicolo cat. 5 senza geolocalizzazione (obbligo dal 30/06/2026).');
  }
  // Destinatario autorizzato all'EER: confronto esatto sui codici a 6 cifre
  if (dest && dest.autorizzazioni) {
    const codiciAutorizzati = new Set(String(dest.autorizzazioni).match(/\b\d{6}\b/g) || []);
    for (const r of righe) {
      if (r.codiceEER && !codiciAutorizzati.has(String(r.codiceEER))) {
        add('attenzione', 'destinatario_eer', `Destinatario non autorizzato al codice EER ${r.codiceEER}.`);
        break;
      }
    }
  }
  // Consulente ADR
  if (hasPericoloso && !(azienda.consulenteADR && azienda.consulenteADR.nominativo)) {
    add('attenzione', 'consulente_adr', 'Rifiuti pericolosi ma nessun consulente ADR (DGSA) registrato.');
  }
  // Responsabile tecnico: requisito aziendale, valutato alla data dell'ordine
  const rtAbilitato = personale.some((p) => p.ruolo === 'responsabile tecnico'
    && p.abilitazioneRT && p.abilitazioneRT.validita
    && days(p.abilitazioneRT.validita, creazRef) >= 0);
  if (!rtAbilitato) add('attenzione', 'rt_mancante', 'Nessun responsabile tecnico con abilitazione valida.');
  return W;
}
