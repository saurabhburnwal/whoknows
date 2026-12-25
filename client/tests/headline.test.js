import assert from 'node:assert/strict';
import test from 'node:test';
import { headlineResult } from '../src/utils/headline.js';

test('keeps the original wording through two systems', () => {
  assert.equal(headlineResult([]).text, 'everything is covered.');
  assert.equal(headlineResult(['Login']).text, 'nobody can fix Login.');
  assert.equal(headlineResult(['Login', 'Payments']).text, 'nobody can fix Login or Payments.');
});

test('shows two names and keeps every name in the accessible version', () => {
  const names = ['Login', 'Payments', 'Search', 'Settings', 'Support', 'Tests'];
  assert.equal(headlineResult(names.slice(0, 3)).text, 'nobody can fix Login, Payments or 1 more.');
  assert.deepEqual(headlineResult(names), {
    text: 'nobody can fix Login, Payments or 4 more.',
    full: 'nobody can fix Login, Payments, Search, Settings, Support or Tests.',
  });
});
