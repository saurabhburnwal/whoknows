import assert from 'node:assert/strict';
import test from 'node:test';
import { rankPeople, visiblePeople } from '../src/utils/people.js';

const systems = [
  { people: ['Arjun', 'Priya'] },
  { people: ['priya'] },
  { people: ['Meera'] },
  { people: ['PRIYA'] },
];

test('puts people who alone know the most systems first, ignoring case', () => {
  assert.deepEqual(rankPeople(systems), [
    { name: 'Priya', alone: 2 }, { name: 'Meera', alone: 1 }, { name: 'Arjun', alone: 0 },
  ]);
});

test('limits a long list but always shows people who are picked as away', () => {
  const names = visiblePeople(rankPeople(systems), ['Arjun'], 1).map(({ name }) => name);
  assert.deepEqual(names, ['Priya', 'Arjun']);
});

test('searches everyone, ignoring case and spaces, and keeps picked people visible', () => {
  const find = query => visiblePeople(rankPeople(systems), ['Arjun'], 1, query).map(({ name }) => name);
  assert.deepEqual(find(' EE '), ['Meera', 'Arjun']);
  assert.deepEqual(find('r'), ['Priya', 'Meera', 'Arjun']);
  assert.deepEqual(find('zoe'), ['Arjun']);
  assert.deepEqual(find('  '), ['Priya', 'Arjun']);
});
