export const SCHEMAS = {
  rifiuti: {
    label: 'Rifiuti',
    listColumns: ['codiceEER', 'descrizione', 'pericoloso', 'statoFisico'],
    fields: [
      { key: 'codiceEER', label: 'Codice EER', type: 'eer', required: true },
      { key: 'descrizione', label: 'Descrizione', type: 'text', required: true },
      { key: 'pericoloso', label: 'Pericoloso', type: 'checkbox', readonly: true },
      { key: 'statoFisico', label: 'Stato fisico', type: 'select',
        options: ['solido', 'fangoso palabile', 'liquido', 'polverulento', 'vischioso', 'gassoso'] },
      { key: 'hp', label: 'Caratteristiche HP', type: 'multiselect', options: [
        'HP1 - Esplosivo', 'HP2 - Comburente', 'HP3 - Infiammabile', 'HP4 - Irritante',
        'HP5 - Tossicità specifica per organi bersaglio', 'HP6 - Tossicità acuta', 'HP7 - Cancerogeno',
        'HP8 - Corrosivo', 'HP9 - Infettivo', 'HP10 - Tossico per la riproduzione', 'HP11 - Mutageno',
        'HP12 - Liberazione di gas a tossicità acuta', 'HP13 - Sensibilizzante', 'HP14 - Ecotossico',
        'HP15 - Capace di produrre un\'altra sostanza pericolosa' ] },
      { key: 'schedaAnalisi', label: 'Scheda/analisi (voci a specchio)', type: 'text' },
      { key: 'operazioneRD', label: 'Operazione R/D', type: 'select', options: [
        'R1 - Utilizzo come combustibile', 'R2 - Rigenerazione solventi', 'R3 - Riciclo sostanze organiche',
        'R4 - Riciclo metalli e composti', 'R5 - Riciclo altre sostanze inorganiche', 'R6 - Rigenerazione acidi o basi',
        'R7 - Recupero prodotti disinquinanti', 'R8 - Recupero catalizzatori', 'R9 - Rigenerazione oli',
        'R10 - Spandimento sul suolo', 'R11 - Utilizzo rifiuti da R1-R10', 'R12 - Scambio per operazioni R1-R11',
        'R13 - Messa in riserva', 'D1 - Deposito sul o nel suolo', 'D2 - Trattamento in ambiente terrestre',
        'D3 - Iniezione in profondità', 'D4 - Lagunaggio', 'D5 - Messa in discarica',
        'D6 - Scarico in corpi idrici', 'D7 - Scarico in mare', 'D8 - Trattamento biologico',
        'D9 - Trattamento fisico-chimico', 'D10 - Incenerimento a terra', 'D11 - Incenerimento in mare',
        'D12 - Deposito permanente', 'D13 - Raggruppamento preliminare', 'D14 - Ricondizionamento preliminare',
        'D15 - Deposito preliminare' ] },
      { key: 'caratterizzazione', label: 'Caratterizzazione', type: 'group', fields: [
        { key: 'provenienza', label: 'Provenienza / processo', type: 'text' },
        { key: 'unitaMisura', label: 'Unità di misura', type: 'select', options: ['kg', 't', 'l', 'mc', 'n. colli'] },
        { key: 'dataAnalisi', label: 'Data analisi', type: 'date' },
        { key: 'nRapporto', label: 'N. rapporto di prova', type: 'text' },
        { key: 'aSpecchio', label: 'Voce a specchio', type: 'checkbox' },
      ] },
      { key: 'adr', label: 'ADR', type: 'group', fields: [
        { key: 'un', label: 'Numero UN', type: 'text' },
        { key: 'classe', label: 'Classe', type: 'select', options: [
          '1 - Materie esplosive', '2 - Gas', '3 - Liquidi infiammabili', '4.1 - Solidi infiammabili',
          '4.2 - Materie soggette ad accensione spontanea', '4.3 - Materie che a contatto con acqua emettono gas infiammabili',
          '5.1 - Materie comburenti', '5.2 - Perossidi organici', '6.1 - Materie tossiche', '6.2 - Materie infettanti',
          '7 - Materie radioattive', '8 - Materie corrosive', '9 - Materie e oggetti pericolosi diversi' ] },
        { key: 'gruppoImballaggio', label: 'Gruppo imballaggio', type: 'select', options: [
          'I - Pericolo elevato', 'II - Pericolo medio', 'III - Pericolo basso' ] },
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
