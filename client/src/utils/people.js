// People who are the only one to know something come first, because their leave carries the most risk.
export function rankPeople(systems) {
  const people = new Map();
  for (const { people: names } of systems) {
    for (const name of names) {
      const key = name.toLowerCase();
      const person = people.get(key) ?? { name, alone: 0 };
      if (names.length === 1) person.alone++;
      people.set(key, person);
    }
  }
  return [...people.values()].sort((a, b) => b.alone - a.alone);
}

export function matches(name, query) {
  return name.toLowerCase().includes(query.trim().toLowerCase());
}

export function visiblePeople(ranked, away, limit, query = '') {
  if (query.trim()) return ranked.filter(({ name }) => matches(name, query) || away.includes(name));
  return ranked.filter(({ name }, index) => index < limit || away.includes(name));
}
