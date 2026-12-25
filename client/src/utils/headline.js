const alternatives = new Intl.ListFormat('en-GB', { type: 'disjunction' });
const names = new Intl.ListFormat('en-GB', { type: 'conjunction' });

export function headline(away, uncovered, projects = 1) {
  const verb = away.length > 1 ? 'are' : 'is';
  const subject = away.length > 3
    ? names.format([away[0], away[1], `${away.length - 2} more`])
    : names.format(away);
  const result = headlineResult(uncovered, projects);
  return {
    subject, verb, text: result.text,
    full: `If ${names.format(away)} ${verb} away tomorrow, ${result.full ?? result.text}`,
  };
}

export function headlineResult(uncovered, projects = 1) {
  if (!uncovered.length) return { text: 'everything is covered.' };
  if (projects > 1 && uncovered.length > 3) {
    return { text: `nobody can fix ${uncovered.length} things in ${projects} projects.` };
  }
  const full = `nobody can fix ${alternatives.format(uncovered)}.`;
  if (uncovered.length <= 3) return { text: full };
  const [first, second] = uncovered;
  return { text: `nobody can fix ${first}, ${second} or ${uncovered.length - 2} more.`, full };
}
