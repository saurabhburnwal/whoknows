export function impact(systems, selected) {
  const people = new Map();
  const uncovered = [];
  const cards = systems.map(system => {
    const available = [];
    let affected = false;
    for (const name of system.people) {
      const key = name.toLowerCase();
      if (!people.has(key)) people.set(key, name);
      if (key === selected?.toLowerCase()) affected = true;
      else available.push(name);
    }
    if (affected && !available.length) uncovered.push(system.name);
    return { system, affected, available };
  });

  return {
    people: [...people.values()],
    person: people.get(selected?.toLowerCase()),
    uncovered: uncovered.sort((a, b) => a.localeCompare(b)),
    cards,
  };
}
