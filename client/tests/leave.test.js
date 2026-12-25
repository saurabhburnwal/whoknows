import assert from 'node:assert/strict';
import test from 'node:test';
import { alertKeys, findGaps, formatDates, gapText, localDay, upcomingLeaves } from '../src/utils/leave.js';

const today = '2026-12-28';
const systems = [
  { name: 'Payments', project: 'Shop', people: ['Priya'] },
  { name: 'Login', project: 'Shop', people: ['Priya'] },
  { name: 'Email alerts', project: 'Shop', people: ['Priya', 'Arjun'] },
];
const priya = { person: 'Priya', from: today, to: '2026-12-30' };
const arjun = { person: 'Arjun', from: '2026-12-30', to: '2026-12-31' };

test('groups systems with the same gap and keeps the one-day overlap separate', () => {
  const gaps = findGaps(systems, [arjun, priya], today);
  assert.deepEqual(gaps.map(({ project, names, from, to, uncovered }) =>
    ({ project, names, from, to, uncovered })), [
    { project: 'Shop', names: ['Priya'], from: today, to: '2026-12-30', uncovered: ['Login', 'Payments'] },
    { project: 'Shop', names: ['Priya', 'Arjun'], from: '2026-12-30', to: '2026-12-30', uncovered: ['Email alerts'] },
  ]);
});

test('no gap when someone else can cover', () => {
  assert.deepEqual(findGaps(systems, [arjun], today), []);
});

test('ignores unaffected systems without people and sorts tied starts by end date', () => {
  const short = { ...arjun, from: today, to: today };
  const gaps = findGaps([...systems, { name: 'Archive', people: [] }], [priya, short], today);
  assert.deepEqual(gaps.map(gap => gap.uncovered), [['Email alerts'], ['Login', 'Payments']]);
  assert.deepEqual(gaps.map(gap => gap.to), [today, priya.to]);
});

test('ignores past leave, includes the last day and sorts upcoming leave by start then end', () => {
  const past = { person: 'Priya', from: '2026-12-22', to: '2026-12-26' };
  const short = { ...priya, to: today };
  const leaves = [arjun, past, priya, short];
  assert.deepEqual(upcomingLeaves(leaves, today), [short, priya, arjun]);
  assert.deepEqual(leaves, [arjun, past, priya, short]);
  const gaps = findGaps(systems, [short, past], today);
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].from, today);
  assert.equal(gaps[0].to, today);
});

test('matches case-insensitively and groups the same people in either order', () => {
  const other = { name: 'Search', project: 'SHOP', people: ['ARJUN', 'priya'] };
  const leaves = [{ ...priya, person: 'PRIYA' }, { ...arjun, person: 'arjun' }];
  const gaps = findGaps([systems[2], other], leaves, today);
  assert.equal(gaps.length, 1);
  assert.deepEqual(gaps[0].uncovered, ['Email alerts', 'Search']);
  assert.equal(gaps[0].key, gaps[0].key.toLowerCase());
  assert.equal(gaps[0].key, findGaps([other], leaves, today)[0].key);
});

test('unrelated people neither split a gap nor appear in it', () => {
  const meera = { person: 'Meera', from: '2026-12-29', to: '2026-12-29' };
  const gaps = findGaps(systems, [priya, meera], today);
  assert.deepEqual(gaps, findGaps(systems, [priya], today));
  assert.deepEqual(gaps[0].names, ['Priya']);
});

test('joins back-to-back leave and keeps dates and key as today moves on', () => {
  const next = { person: 'Priya', from: '2026-12-31', to: '2027-01-02' };
  const gaps = findGaps(systems, [next, priya], today);
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].from, today);
  assert.equal(gaps[0].to, next.to);
  assert.deepEqual(findGaps(systems, [priya, next], '2027-01-01'), gaps);
  assert.deepEqual(findGaps(systems, [priya, next], '2027-01-03'), []);
});

test('one day of cover separates two gaps', () => {
  const next = { person: 'Priya', from: '2027-01-01', to: '2027-01-02' };
  const gaps = findGaps(systems, [next, priya], today);
  assert.deepEqual(gaps.map(gap => gap.from), [today, next.from]);
  assert.notEqual(gaps[0].key, gaps[1].key);
});

test('the same system name in different projects stays separate', () => {
  const other = { ...systems[0], project: 'Accounts' };
  const gaps = findGaps([systems[0], other], [priya], today);
  assert.deepEqual(gaps.map(gap => gap.project), ['Shop', 'Accounts']);
  assert.notEqual(gaps[0].key, gaps[1].key);
});

test('a gap alerts again when another system loses cover, but not when one gets cover', () => {
  const [before] = findGaps(systems.slice(0, 1), [priya], today);
  const [after] = findGaps(systems, [priya], today);
  assert.equal(before.key, after.key);
  const isNew = (gap, known) => alertKeys(gap).some(key => !alertKeys(known).includes(key));
  assert.equal(isNew(after, before), true);
  assert.equal(isNew(before, after), false);
});

test('formats a single date, a range, a year boundary and gap headlines', () => {
  assert.equal(formatDates(priya.to, priya.to), '30 Dec');
  assert.equal(formatDates(today, priya.to), '28–30 Dec');
  assert.equal(formatDates(priya.to, '2027-01-02'), '30 Dec – 2 Jan');
  assert.equal(formatDates(priya.to, '2027-12-31').replace(/\s/g, ' '), '30 Dec 2026 – 31 Dec 2027');
  const gaps = findGaps(systems, [priya, arjun], today);
  assert.equal(gapText(gaps[0]), 'Priya, 28–30 Dec: nobody can fix Login or Payments.');
  assert.equal(gapText(gaps[1]), 'Priya and Arjun, 30 Dec: nobody can fix Email alerts.');
});

test('uses local calendar dates on either side of midnight', () => {
  assert.equal(localDay(new Date(2026, 0, 1, 23, 59)), '2026-01-01');
  assert.equal(localDay(new Date(2026, 0, 2, 0, 1)), '2026-01-02');
});
