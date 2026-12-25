import mongoose from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request as apiRequest, signInAs } from './request.js';
import Leave from '../src/models/Leave.js';

function request(method, path = '', body) {
  return apiRequest(method, '/api/leaves' + path, body);
}

const leave = { person: 'Priya', from: '2026-05-03', to: '2026-05-05' };
const id = '1234567890abcdef12345678';

beforeEach(() => signInAs({ name: 'Asha', role: 'manager' }));
afterEach(() => vi.restoreAllMocks());

describe('leaves API', () => {
  it('trims fields, ignores extra properties and returns 201', async () => {
    const insert = vi.spyOn(Leave.collection, 'insertOne').mockResolvedValue({});
    const person = 'a'.repeat(60);
    const response = await request('POST', '', {
      person: `  ${person}  `, from: ' 2026-05-03 ', to: ' 2026-05-05 ', extra: 'ignored',
    });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ person, from: '2026-05-03', to: '2026-05-05' });
    expect(response.body).not.toHaveProperty('extra');
    expect(insert.mock.calls[0][0]).not.toHaveProperty('extra');
  });

  it('allows a one-day leave', async () => {
    vi.spyOn(Leave.collection, 'insertOne').mockResolvedValue({});
    const response = await request('POST', '', { person: 'Priya', from: '2026-05-03', to: '2026-05-03' });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ person: 'Priya', from: '2026-05-03', to: '2026-05-03' });
  });

  it('lists leaves sorted by from then to', async () => {
    const doc = Leave.hydrate({ _id: id, ...leave });
    const sort = vi.fn().mockResolvedValue([doc]);
    vi.spyOn(Leave, 'find').mockReturnValue({ sort });
    const response = await request('GET');
    expect(response.status).toBe(200);
    expect(sort).toHaveBeenCalledWith({ from: 1, to: 1 });
    expect(response.body).toEqual([expect.objectContaining({ _id: id, ...leave })]);
  });

  it.each([
    [{ person: undefined }, 'Person is required'],
    [{ person: '  ' }, 'Person is required'],
    [{ person: 42 }, 'Person is required'],
    [{ person: null }, 'Person is required'],
    [{ person: ['Priya'] }, 'Person is required'],
    [{ person: 'a'.repeat(101) }, 'Person can be at most 100 characters'],
    [{ from: undefined }, 'Choose a real date'],
    [{ from: '  ' }, 'Choose a real date'],
    [{ from: 20260503 }, 'Choose a real date'],
    [{ from: null }, 'Choose a real date'],
    [{ from: '2026-02-30' }, 'Choose a real date'],
    [{ from: '2026-13-01' }, 'Choose a real date'],
    [{ from: '2026-5-3' }, 'Choose a real date'],
    [{ to: undefined }, 'Choose a real date'],
    [{ to: 20260505 }, 'Choose a real date'],
    [{ to: '2026-02-30' }, 'Choose a real date'],
    [{ from: '2026-02-30', to: '2026-02-01' }, 'Choose a real date'],
    [{ from: '2026-05-05', to: '2026-02-30' }, 'Choose a real date'],
    [{ from: '2026-05-05', to: '2026-05-04' }, 'The last day cannot be before the first day'],
  ])('returns a plain message for %j', async (input, message) => {
    const response = await request('POST', '', { ...leave, ...input });
    expect(response).toEqual({ status: 400, body: { error: { message } } });
  });

  it('rejects a missing body or an array body with 400', async () => {
    const missing = await request('POST', '');
    expect(missing).toEqual({ status: 400, body: { error: { message: 'Person is required, Choose a real date' } } });
    const array = await request('POST', '', []);
    expect(array).toEqual({ status: 400, body: { error: { message: 'Person is required, Choose a real date' } } });
  });

  it('distinguishes invalid ids, missing leaves and successful deletion', async () => {
    vi.spyOn(Leave, 'findById').mockResolvedValueOnce(null)
      .mockResolvedValueOnce(Leave.hydrate({ _id: id, ...leave }));
    vi.spyOn(Leave.collection, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
    expect(await request('DELETE', '/bad')).toEqual({
      status: 400, body: { error: { message: 'Invalid leave id' } },
    });
    expect(await request('DELETE', '/' + id)).toEqual({
      status: 404, body: { error: { message: 'Leave not found' } },
    });
    expect((await request('DELETE', '/' + id)).status).toBe(204);
  });

  const testUri = process.env.MONGODB_URI_TEST?.trim();
  const skipReason = testUri ? '' : ' (skipped because MONGODB_URI_TEST is not set)';

  it.runIf(testUri)('sorts leaves, preserves date strings and deletes in MongoDB' + skipReason, async () => {
    const dbName = 'whoknows_test_' + new mongoose.Types.ObjectId();
    await mongoose.connect(testUri, { dbName, serverSelectionTimeoutMS: 5000 });
    try {
      const arjun = await request('POST', '', { person: 'Arjun', from: '2026-06-10', to: '2026-06-12' });
      const priya = await request('POST', '', { person: 'Priya', from: '2026-06-02', to: '2026-06-05' });
      const meera = await request('POST', '', { person: 'Meera', from: '2026-06-02', to: '2026-06-03' });
      expect([arjun.status, priya.status, meera.status]).toEqual([201, 201, 201]);

      await Leave.createIndexes();
      const again = await request('POST', '', { person: 'PRIYA', from: '2026-06-02', to: '2026-06-05' });
      expect(again.status).toBe(409);
      expect(again.body.error.message).toBe('This leave is already planned');

      const listed = await request('GET');
      expect(listed.status).toBe(200);
      expect(listed.body.map(({ person, from, to }) => ({ person, from, to }))).toEqual([
        { person: 'Meera', from: '2026-06-02', to: '2026-06-03' },
        { person: 'Priya', from: '2026-06-02', to: '2026-06-05' },
        { person: 'Arjun', from: '2026-06-10', to: '2026-06-12' },
      ]);

      expect((await request('DELETE', '/' + priya.body._id)).status).toBe(204);
      expect((await request('DELETE', '/' + priya.body._id)).status).toBe(404);
      expect((await request('GET')).body.map(item => item.person)).toEqual(['Meera', 'Arjun']);
    } finally {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 15000);
});
