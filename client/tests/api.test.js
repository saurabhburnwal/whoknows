import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../src/api/client.js';

test('rejects unreadable successful responses before updating the UI', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('<html>Offline</html>'));
  await assert.rejects(api('/import/preview', { method: 'POST' }), /response/i);
  await assert.rejects(api('/systems/1', { method: 'DELETE' }), /response/i);
  fetch.mock.mockImplementation(async () => new Response(null, { status: 204 }));
  await assert.rejects(api('/systems', { method: 'POST' }), /response/i);
  assert.equal(await api('/systems/1', { method: 'DELETE' }), null);
});

test('keeps API errors and status codes even when the body is unreadable', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: 'Name in use' } }, { status: 409 }));
  await assert.rejects(api('/systems'), { status: 409, message: 'Name in use' });
  fetch.mock.mockImplementation(async () => new Response('Unavailable', { status: 503 }));
  await assert.rejects(api('/systems'), { status: 503, message: 'Request failed (503)' });
});
