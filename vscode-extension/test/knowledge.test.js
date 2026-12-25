'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { knowledge } = require('../knowledge');

for (const [counts, total, expected] of [
  [[16, 9, 5, 4], 100, [16, 9, 5]],
  [[28, 6, 2], 36, [28, 6]],
  [[68, 4], 100, [68]],
]) {
  test(`applies both thresholds to ${counts} commits out of ${total}`, () => {
    const authors = counts.flatMap((count, i) => Array(count).fill('Person ' + i));
    while (authors.length < total) authors.push('Other ' + authors.length);
    assert.deepEqual(knowledge(authors), expected.map((count, i) =>
      ({ name: 'Person ' + i, count, share: Math.round(count * 100 / total) })));
  });
}

test('ignores bots and blanks before applying the threshold, preserving the newest spelling', () => {
  const authors = [' Priya ', 'PRIYA', ...Array(7).fill('priya'), 'Arjun',
    'Dependabot', 'renovate[bot]', 'build-BOT', 'ci_bot', 'Bot', 'release bot', ' '];
  assert.deepEqual(knowledge(authors), [
    { name: 'Priya', count: 9, share: 90 },
    { name: 'Arjun', count: 1, share: 10 },
  ]);
});

test('uses everyone who shares the top count when nobody reaches 10%', () => {
  const authors = Array.from({ length: 20 }, (_, i) => 'Person ' + i);
  assert.deepEqual(knowledge([...authors, 'Person 8']), [{ name: 'Person 8', count: 2, share: 10 }]);
  assert.equal(knowledge(authors).length, 20);
  const many = Array.from({ length: 300 }, (_, i) => 'Person ' + i);
  assert.ok(knowledge(many).every(({ share }) => share === 1), 'a share is never shown as 0%');
});

test('returns nobody for empty or automated history', () => {
  assert.deepEqual(knowledge([]), []);
  assert.deepEqual(knowledge(['CI[bot]', 'dependabot']), []);
});

// The server's import tests use the same file, so the two copies of the rule cannot drift apart.
for (const { why, commits, knows, shares } of require('./knowledge-cases.json')) {
  test('shared rule: ' + why, () => {
    const authors = Object.entries(commits).flatMap(([name, count]) => Array(count).fill(name));
    assert.deepEqual(knowledge(authors).map(({ name }) => name), knows);
    assert.deepEqual(knowledge(authors).map(({ share }) => share), shares);
  });
}
