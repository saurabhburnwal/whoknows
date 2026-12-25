const riskOrder = { high: 0, medium: 1, low: 2 };

function priority(card) {
  if (!card.affected) return 2;
  return card.available.length ? 1 : 0;
}

export function impact(systems, selected = []) {
  const absent = new Set(selected.map(name => name.toLowerCase()));
  const people = new Map();
  const uncovered = [];
  const cards = systems.map(system => {
    const available = [];
    let affected = false;
    for (const name of system.people) {
      const key = name.toLowerCase();
      if (!people.has(key)) people.set(key, name);
      if (absent.has(key)) affected = true;
      else available.push(name);
    }
    if (affected && !available.length) uncovered.push(system.name);
    return { system, affected, available };
  });

  return {
    people: [...people.values()],
    away: [...absent].map(key => people.get(key)).filter(Boolean),
    uncovered: uncovered.sort((a, b) => a.localeCompare(b)),
    cards: cards.sort((a, b) => priority(a) - priority(b)
      || riskOrder[a.system.risk] - riskOrder[b.system.risk]),
  };
}
