let catalog = [];

export function setCatalog(arr) { catalog = arr; }

export async function loadCatalog(url = 'data/eer.json') {
  const res = await fetch(url);
  setCatalog(await res.json());
  return catalog;
}

export function search(query, limit = 20) {
  const q = query.replace(/\s/g, '').toLowerCase();
  if (!q) return [];
  return catalog
    .filter((e) => e.codice.includes(q) || e.descrizione.toLowerCase().includes(q))
    .slice(0, limit);
}

export function findByCodice(codice) {
  const key = codice.replace('*', '');
  return catalog.find((e) => e.codice.replace('*', '') === key) || null;
}
