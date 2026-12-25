import assert from 'node:assert/strict';
import test from 'node:test';
import { headline, headlineResult } from '../src/utils/headline.js';

test('uses singular and plural verbs in selection order', () => {
  assert.deepEqual(headline(['Priya'], ['Login', 'Payments']), {
    subject: 'Priya', verb: 'is', text: 'nobody can fix Login or Payments.',
    full: 'If Priya is away tomorrow, nobody can fix Login or Payments.',
  });
  assert.equal(headline(['Arjun', 'Priya'], []).full, 'If Arjun and Priya are away tomorrow, everything is covered.');
});

test('shortens people and systems independently while retaining the full sentence', () => {
  const people = ['Priya', 'Arjun', 'Meera', 'Lee'];
  const systems = ['Email alerts', 'Login', 'Payments'];
  assert.equal(headline(people.slice(0, 3), []).subject, 'Priya, Arjun and Meera');
  assert.deepEqual(headline(people, systems), {
    subject: 'Priya, Arjun and 2 more', verb: 'are', text: 'nobody can fix Email alerts, Login or Payments.',
    full: 'If Priya, Arjun, Meera and Lee are away tomorrow, nobody can fix Email alerts, Login or Payments.',
  });
});

test('keeps the original wording through two systems', () => {
  assert.equal(headlineResult([]).text, 'everything is covered.');
  assert.equal(headlineResult(['Login']).text, 'nobody can fix Login.');
  assert.equal(headlineResult(['Login', 'Payments']).text, 'nobody can fix Login or Payments.');
});

test('shows two names and keeps every name in the accessible version', () => {
  const names = ['Login', 'Payments', 'Search', 'Settings', 'Support', 'Tests'];
  assert.equal(headlineResult(names.slice(0, 4)).text, 'nobody can fix Login, Payments or 2 more.');
  assert.deepEqual(headlineResult(names), {
    text: 'nobody can fix Login, Payments or 4 more.',
    full: 'nobody can fix Login, Payments, Search, Settings, Support or Tests.',
  });
});

test('counts systems instead of naming them when a long list spans projects', () => {
  const names = ['api', 'docs', 'Login', 'Payments'];
  assert.equal(headlineResult(names, 2).text, 'nobody can fix 4 things in 2 projects.');
  assert.equal(headlineResult(names.slice(0, 2), 2).text, 'nobody can fix api or docs.');
});
