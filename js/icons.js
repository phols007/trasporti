// js/icons.js
export const ICONS = {
  rifiuti: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  veicoli: '<path d="M3 13h11V6H3zM14 9h4l3 3v1h-7z"/><circle cx="7" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/>',
  trattori: '<path d="M3 13h9V7H3zM12 10h4l3 3v1h-7z"/><circle cx="6.5" cy="17" r="1.6"/><circle cx="16.5" cy="17" r="1.6"/>',
  rimorchi: '<path d="M2 14h14V8H2zM16 14h6M18 14v3M9 17a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"/>',
  personale: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  clienti: '<path d="M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 11h3a1 1 0 0 1 1 1v9M8 8h2M8 12h2M8 16h2"/>',
  destinatari: '<path d="M3 21V9l6-3v3l6-3v3l6-3v15M7 21v-4h3v4M14 13h2M14 17h2"/>',
  azienda: '<path d="M4 21h16M5 21V10l7-5 7 5v11M9 21v-6h6v6"/>',
  scadenzario: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M12 13l3 2M9 3h6"/>',
  ordini: '<path d="M9 4h6v3H9zM7 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1M9 12h6M9 16h6"/>',
  nuovo: '<path d="M12 5v14M5 12h14"/>',
  utenti: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  mieiordini: '<path d="M9 4h6v3H9zM7 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1M9 12l2 2 4-4"/>',
  anagrafiche: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  amministrazione: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.2a1.7 1.7 0 0 0-2.9-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.1-2.9H3a2 2 0 0 1 0-4h.2a1.7 1.7 0 0 0 1.1-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.2a1.7 1.7 0 0 0 2.9 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z"/>',
  tipologie: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
};

export function svg(name, size = 18) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" `
    + `stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">`
    + `${ICONS[name] || ''}</svg>`;
}
