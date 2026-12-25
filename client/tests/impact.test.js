import assert from 'node:assert/strict';
import test from 'node:test';
import { impact } from '../src/utils/impact.js';

const systems = [
  { name: 'Payments', people: ['Priya'] },
  { name: 'Login', people: ['Priya'] },
  { name: 'Search', people: ['Arjun', 'Meera'] },
  { name: 'Email alerts', people: ['priya', 'Arjun'] },
];

test('lists each person once and starts with all cards unaffected', () => {
  const result = impact(systems, null);
  assert.deepEqual(result.people, ['Priya', 'Arjun', 'Meera']);
  assert.deepEqual(result.uncovered, []);
  assert.ok(result.cards.every(card => !card.affected));
});

test('distinguishes uncovered, unrelated and covered systems without changing input', () => {
  const original = structuredClone(systems);
  const { cards, uncovered } = impact(systems, 'Priya');
  assert.deepEqual(uncovered, ['Login', 'Payments']);
  assert.deepEqual(cards[0].available, []);
  assert.equal(cards[2].affected, false);
  assert.equal(cards[3].affected, true);
  assert.deepEqual(cards[3].available, ['Arjun']);
  assert.deepEqual(systems, original);
});

test('everyone else can cover for Arjun', () => {
  assert.deepEqual(impact(systems, 'Arjun').uncovered, []);
});
