// AVVERTENZA SICUREZZA: login lato client. Le password sono in chiaro nel
// localStorage e questa autenticazione NON è sicurezza reale: serve solo a
// separare ruoli e viste. Per sicurezza vera serve un backend.

export const ROLES = ['admin', 'ufficio', 'autista'];

export const SEZIONI_RUOLO = {
  admin: ['anagrafiche', 'scadenzario', 'ordini', 'autisti', 'utenti'],
  ufficio: ['anagrafiche', 'scadenzario', 'ordini', 'autisti'],
  autista: ['mieiordini'],
};

export function puoVedere(ruolo, sezione) {
  return (SEZIONI_RUOLO[ruolo] || []).includes(sezione);
}

export function authenticate(utenti, username, password) {
  const u = String(username || '').trim();
  return (utenti || []).find((x) => x.username === u && x.password === password) || null;
}

export function seedAdminIfEmpty(utenti) {
  if (utenti && utenti.length) return utenti;
  return [{ id: 'u-admin', username: 'admin', password: 'admin', ruolo: 'admin', nome: 'Amministratore' }];
}
