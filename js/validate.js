function controllaCampo(f, valore, prefissoKey, prefissoLabel, errors) {
  const key = prefissoKey ? `${prefissoKey}.${f.key}` : f.key;
  const label = prefissoLabel ? `${prefissoLabel} → ${f.label}` : f.label;
  const empty = valore === undefined || valore === null || valore === ''
    || (Array.isArray(valore) && valore.length === 0);
  if (f.required && empty) errors.push({ key, msg: `${label} obbligatorio` });
  if (f.type === 'eer' && valore && !/^\d{6}$/.test(String(valore))) {
    errors.push({ key, msg: `${label} deve essere di 6 cifre` });
  }
}

export function validate(schema, record) {
  const errors = [];
  for (const f of schema.fields) {
    if (f.type === 'group') {
      const gruppo = record[f.key] || {};
      for (const sub of f.fields || []) controllaCampo(sub, gruppo[sub.key], f.key, f.label, errors);
      continue;
    }
    controllaCampo(f, record[f.key], '', '', errors);
  }
  return errors;
}
