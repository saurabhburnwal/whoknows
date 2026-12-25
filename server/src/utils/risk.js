export function calculateRisk({ people, guideUrl }) {
  if (people.length === 1) return 'high';
  return guideUrl ? 'low' : 'medium';
}
