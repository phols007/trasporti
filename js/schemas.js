export const SCHEMAS = {
  rifiuti: {
    label: 'Rifiuti',
    listColumns: ['codiceEER', 'descrizione', 'pericoloso', 'statoFisico'],
    fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer' },
      { key: 'descrizione', label: 'Descrizione', type: 'text' },
      { key: 'pericoloso', label: 'Pericoloso', type: 'checkbox' },
      { key: 'statoFisico', label: 'Stato fisico', type: 'select',
        options: ['solido', 'fangoso', 'liquido', 'polverulento'] },
      { key: 'hp', label: 'Caratteristiche HP (1-15)', type: 'text' },
      { key: 'schedaAnalisi', label: 'Scheda/analisi (voci a specchio)', type: 'text' },
      { key: 'operazioneRD', label: 'Operazione R/D', type: 'text' },
      { key: 'adr', label: 'ADR', type: 'group', fields: [
        { key: 'un', label: 'UN', type: 'text' },
        { key: 'classe', label: 'Classe', type: 'text' },
        { key: 'gruppoImballaggio', label: 'Gruppo imballaggio', type: 'text' },
        { key: 'esente11336', label: 'Esente 1.1.3.6', type: 'checkbox' },
      ] },
    ],
  },
  veicoli: {
    label: 'Veicoli',
    listColumns: ['targa', 'categoriaAlbo', 'portata'],
    fields: [
      { key: 'targa', label: 'Targa', type: 'text' },
      { key: 'rimorchio', label: 'Targa rimorchio', type: 'text' },
      { key: 'categoriaAlbo', label: 'Categoria Albo', type: 'select',
        options: ['1', '2-bis', '4', '5', '6'] },
      { key: 'tipiRifiutoTrasportabili', label: 'Tipi rifiuto trasportabili', type: 'text' },
      { key: 'geoloc', label: 'Geolocalizzazione', type: 'checkbox' },
      { key: 'dotazioneADR', label: 'Dotazione ADR', type: 'checkbox' },
      { key: 'portata', label: 'Portata', type: 'text' },
      { key: 'volume', label: 'Volume', type: 'text' },
      { key: 'scadenze', label: 'Scadenze', type: 'group', fields: [
        { key: 'revisione', label: 'Revisione', type: 'date' },
        { key: 'assicurazione', label: 'Assicurazione', type: 'date' },
        { key: 'bollo', label: 'Bollo', type: 'date' },
        { key: 'adr', label: 'ADR', type: 'date' },
      ] },
    ],
  },
  personale: {
    label: 'Personale',
    listColumns: ['nominativo', 'ruolo'],
    fields: [
      { key: 'nominativo', label: 'Nominativo', type: 'text' },
      { key: 'ruolo', label: 'Ruolo', type: 'select',
        options: ['autista', 'responsabile tecnico', 'consulente ADR'] },
      { key: 'patentinoADR', label: 'Patentino ADR', type: 'group', fields: [
        { key: 'presente', label: 'Presente', type: 'checkbox' },
        { key: 'scadenza', label: 'Scadenza', type: 'date' },
        { key: 'specializzazioni', label: 'Specializzazioni', type: 'text' },
      ] },
      { key: 'abilitazioneRT', label: 'Abilitazione Resp. Tecnico', type: 'group', fields: [
        { key: 'categorie', label: 'Categorie', type: 'text' },
        { key: 'validita', label: 'Validità', type: 'date' },
      ] },
      { key: 'formazione', label: 'Formazione ricevuta', type: 'text' },
    ],
  },
  clienti: {
    label: 'Clienti',
    listColumns: ['denominazione', 'pivaCf'],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'pivaCf', label: 'P.IVA / C.F.', type: 'text' },
      { key: 'indirizzo', label: 'Indirizzo', type: 'text' },
      { key: 'unitaLocali', label: 'Unità locali', type: 'text' },
      { key: 'contatti', label: 'Contatti', type: 'text' },
    ],
  },
  destinatari: {
    label: 'Destinatari',
    listColumns: ['denominazione', 'piva'],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'piva', label: 'P.IVA', type: 'text' },
      { key: 'indirizzoImpianto', label: 'Indirizzo impianto', type: 'text' },
      { key: 'autorizzazioni', label: 'Autorizzazioni (EER + R/D)', type: 'text' },
    ],
  },
  azienda: {
    label: 'Azienda',
    listColumns: [],
    fields: [
      { key: 'denominazione', label: 'Denominazione', type: 'text' },
      { key: 'piva', label: 'P.IVA', type: 'text' },
      { key: 'albo', label: 'Albo Gestori', type: 'group', fields: [
        { key: 'numero', label: 'Numero', type: 'text' },
        { key: 'categorie', label: 'Categorie', type: 'text' },
        { key: 'classi', label: 'Classi', type: 'text' },
        { key: 'scadenza', label: 'Scadenza', type: 'date' },
        { key: 'garanzia', label: 'Garanzia finanziaria', type: 'text' },
      ] },
      { key: 'rentri', label: 'RENTRI', type: 'group', fields: [
        { key: 'stato', label: 'Stato', type: 'text' },
        { key: 'data', label: 'Data', type: 'date' },
      ] },
      { key: 'consulenteADR', label: 'Consulente ADR (DGSA)', type: 'group', fields: [
        { key: 'nominativo', label: 'Nominativo', type: 'text' },
        { key: 'validita', label: 'Validità', type: 'date' },
      ] },
    ],
  },
};
