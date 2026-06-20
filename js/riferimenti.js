function tappeOf(o) {
  if (o.tappe) return o.tappe;
  if (o.cliente || o.righe) return [{ cliente: o.cliente, righe: o.righe }];
  return [];
}

export function contaRiferimenti(entity, id, ordini, utenti = []) {
  const ords = ordini || [];
  const us = utenti || [];
  switch (entity) {
    case 'trattori': return ords.filter((o) => (o.trattoreId || o.veicoloId) === id).length;
    case 'rimorchi': return ords.filter((o) => o.rimorchioId === id).length;
    case 'personale': return ords.filter((o) => o.autistaId === id).length + us.filter((u) => u.autistaId === id).length;
    case 'destinatari': return ords.filter((o) => o.destinatario && o.destinatario.rifId === id).length;
    case 'clienti': return ords.filter((o) => tappeOf(o).some((t) => t && t.cliente && t.cliente.rifId === id)).length;
    case 'rifiuti': return ords.filter((o) => tappeOf(o).some((t) => ((t && t.righe) || []).some((r) => r.rifiutoId === id))).length;
    case 'tipologie': return ords.filter((o) => o.tipologiaId === id).length;
    default: return 0;
  }
}
