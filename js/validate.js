export function validate(schema, record) {
  const errors = [];
  for (const f of schema.fields) {
    if (f.type === 'group') continue;
    const v = record[f.key];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (f.required && empty) errors.push({ key: f.key, msg: `${f.label} obbligatorio` });
    if (f.type === 'eer' && v && !/^\d{6}$/.test(String(v))) {
      errors.push({ key: f.key, msg: `${f.label} deve essere di 6 cifre` });
    }
  }
  return errors;
}
