const originals = new Set(['payments', 'login', 'search', 'email alerts', 'deployments', 'backups']);
const groups = [
  ['book', /^(docs?|guides?)$/],
  ['flask', /^tests?$/],
  ['code', /^(src|libs?|apps?|packages?)$/],
  ['puzzle', /^(examples?|fixtures?)$/],
  ['window', /^(frontend|client|ui)$/],
  ['server', /^(backend|server|api)$/],
  ['terminal', /^(scripts?|tools?)$/],
  ['database', /^(data|databases?|datasets?)$/],
];

export function systemIcon(name) {
  const key = name.trim().toLowerCase();
  if (originals.has(key)) return key;
  const words = key.split(/[^\p{L}\p{N}]+/u);
  return groups.find(([, pattern]) => words.some(word => pattern.test(word)))?.[0] ?? 'folder';
}
