'use strict';

// Match the GitHub importer's human-only threshold. Input is newest first.
function knowledge(authors) {
  const people = new Map();
  let total = 0;
  for (const author of authors) {
    const name = author.trim();
    if (!name || /(\[bot\]|[-_ ]bot|^bot|^dependabot)$/i.test(name)) continue;

    const key = name.toLowerCase();
    const person = people.get(key) || { name, count: 0 };
    person.count++;
    people.set(key, person);
    total++;
  }

  const ranked = [...people.values()].sort((a, b) => b.count - a.count);
  // If nobody reaches the limit, keep everyone who shares the top count. Picking one would be a guess.
  return ranked.filter(({ count }) => count === ranked[0].count || count * 10 >= total || count >= 5)
    .map(person => ({ ...person, share: Math.max(1, Math.round(person.count * 100 / total)) }));
}

module.exports = { knowledge };
