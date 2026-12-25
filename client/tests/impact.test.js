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
  assert.equal(cards[2].affected, true);
  assert.deepEqual(cards[2].available, ['Arjun']);
  assert.equal(cards[3].affected, false);
  assert.deepEqual(systems, original);
});

test('everyone else can cover for Arjun', () => {
  assert.deepEqual(impact(systems, 'Arjun').uncovered, []);
});

test('orders by coverage then risk and restores stable risk order when cleared', () => {
  const input = [
    { name: 'Other safe', people: ['B', 'C'], risk: 'low' },
    { name: 'Other high', people: ['B'], risk: 'high' },
    { name: 'Covered safe', people: ['A', 'B'], risk: 'low' },
    { name: 'Other medium', people: ['B', 'C'], risk: 'medium' },
    { name: 'Only A', people: ['A'], risk: 'high' },
    { name: 'Covered medium', people: ['A', 'C'], risk: 'medium' },
  ];
  const order = person => impact(input, person).cards.map(card => card.system.name);
  assert.deepEqual(order('A'), [
    'Only A', 'Covered medium', 'Covered safe', 'Other high', 'Other medium', 'Other safe',
  ]);
  assert.deepEqual(order(null), [
    'Other high', 'Only A', 'Other medium', 'Covered medium', 'Other safe', 'Covered safe',
  ]);
});
