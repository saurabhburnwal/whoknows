'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { knowledge } = require('../knowledge');

test('includes exactly 10% and excludes smaller shares', () => {
  const authors = [...Array(9).fill('Meera'), ...Array(10).fill('Arjun'), ...Array(81).fill('Priya')];
  assert.deepEqual(knowledge(authors), [
    { name: 'Priya', count: 81 },
    { name: 'Arjun', count: 10 },
  ]);
});

test('ignores bots and blanks before applying the threshold, preserving the newest spelling', () => {
  const authors = [' Priya ', 'PRIYA', ...Array(7).fill('priya'), 'Arjun',
    'Dependabot', 'renovate[bot]', 'build-BOT', 'ci_bot', 'Bot', 'release bot', ' '];
  assert.deepEqual(knowledge(authors), [
    { name: 'Priya', count: 9 },
    { name: 'Arjun', count: 1 },
  ]);
});

test('uses the top author when everyone has less than 10%', () => {
  const authors = Array.from({ length: 20 }, (_, i) => 'Person ' + i);
  assert.deepEqual(knowledge([...authors, 'Person 8']), [{ name: 'Person 8', count: 2 }]);
  assert.deepEqual(knowledge(authors), [{ name: 'Person 0', count: 1 }]);
});

test('returns nobody for empty or automated history', () => {
  assert.deepEqual(knowledge([]), []);
  assert.deepEqual(knowledge(['CI[bot]', 'dependabot']), []);
});
