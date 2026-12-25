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
  return ranked.filter(({ count }, index) => index === 0 || count * 10 >= total || count >= 5);
}

module.exports = { knowledge };
