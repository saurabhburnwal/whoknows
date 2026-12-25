import assert from 'node:assert/strict';
import test from 'node:test';
import { handoverText } from '../src/utils/handover.js';

test('groups the handover list by project and says when a guide is missing', () => {
  assert.equal(handoverText(['Priya', 'Arjun'], [
    { project: 'shop', name: 'api', guideUrl: 'https://example.com/api' },
    { project: 'My team', name: 'Payments' },
  ]), `Handover before leave: Priya and Arjun
Nobody else can fix these yet.

My team
- Payments: no guide yet, please write one

shop
- api: https://example.com/api`);
});
