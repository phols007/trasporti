// Usage: node tools/build-eer.mjs   (reads tools/eer-source.txt if present, else writes the seed)
// Source line format (one per line): "150110*  imballaggi contenenti residui di sostanze pericolose"
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SEED = [
  ['150101', 'imballaggi in carta e cartone'],
  ['150102', 'imballaggi in plastica'],
  ['150103', 'imballaggi in legno'],
  ['150106', 'imballaggi in materiali misti'],
  ['150110*', 'imballaggi contenenti residui di sostanze pericolose o contaminati da tali sostanze'],
  ['160107*', 'filtri dell olio'],
  ['160601*', 'batterie al piombo'],
  ['170405', 'ferro e acciaio'],
  ['170904', 'rifiuti misti dell attivita di costruzione e demolizione'],
  ['200301', 'rifiuti urbani non differenziati'],
  ['200307', 'rifiuti ingombranti'],
  ['130208*', 'altri oli per motori, ingranaggi e lubrificazione'],
];

function parseLine(line) {
  const m = line.trim().match(/^(\d{6})(\*?)\s+(.+)$/);
  if (!m) return null;
  return { codice: m[1], descrizione: m[3].trim(), pericoloso: m[2] === '*' };
}

function fromSeed() {
  return SEED.map(([c, d]) => ({
    codice: c.replace('*', ''),
    descrizione: d,
    pericoloso: c.endsWith('*'),
  }));
}

const out = existsSync('tools/eer-source.txt')
  ? readFileSync('tools/eer-source.txt', 'utf8').split('\n').map(parseLine).filter(Boolean)
  : fromSeed();

writeFileSync('data/eer.json', JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote data/eer.json with ${out.length} entries`);
