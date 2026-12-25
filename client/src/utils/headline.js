const alternatives = new Intl.ListFormat('en-GB', { type: 'disjunction' });

export function headlineResult(uncovered) {
  if (!uncovered.length) return { text: 'everything is covered.' };
  const full = `nobody can fix ${alternatives.format(uncovered)}.`;
  if (uncovered.length <= 2) return { text: full };
  const [first, second] = uncovered;
  return { text: `nobody can fix ${first}, ${second} or ${uncovered.length - 2} more.`, full };
}
