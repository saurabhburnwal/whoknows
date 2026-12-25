import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import System from '../src/models/System.js';

// Run Express, including its JSON parser and error handler, without a listening port.
function request(method, path = '', body) {
  const req = new IncomingMessage(new Socket());
  req.method = method;
  req.url = '/api/systems' + path;
  if (body) {
    const data = Buffer.from(JSON.stringify(body));
    req.headers = { 'content-type': 'application/json', 'content-length': String(data.length) };
    req.push(data);
  }
  req.push(null);
  const res = new ServerResponse(req);
  return new Promise((resolve, reject) => {
    res.end = data => resolve({ status: res.statusCode, body: data && JSON.parse(data) });
    app(req, res, reject);
  });
}

const system = { name: 'Payroll', people: [' Sam '] };
const id = '1234567890abcdef12345678';
const guideUrl = 'https://example.org/payroll';

afterEach(() => vi.restoreAllMocks());

describe('systems API', () => {
  it('trims names and computes high risk even with a guide, without storing risk', async () => {
    const insert = vi.spyOn(System.collection, 'insertOne').mockResolvedValue({});
    const response = await request('POST', '', { ...system, guideUrl });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ people: ['Sam'], risk: 'high' });
    expect(insert.mock.calls[0][0]).not.toHaveProperty('risk');
  });

  it('returns risk on list and recomputes it when a guide is added or removed', async () => {
    const doc = System.hydrate({ _id: id, name: 'Payroll', people: ['Sam', 'Lee'] });
    vi.spyOn(System, 'find').mockResolvedValue([doc]);
    vi.spyOn(System, 'findById').mockResolvedValue(doc);
    vi.spyOn(System.collection, 'updateOne').mockResolvedValue({ matchedCount: 1 });
    expect((await request('GET')).body[0].risk).toBe('medium');
    expect((await request('PUT', '/' + id, { guideUrl })).body.risk).toBe('low');
    expect((await request('PATCH', '/' + id, { guideUrl: '' })).body.risk).toBe('medium');
    expect((await request('PATCH', '/' + id, { people: [] })).status).toBe(400);
  });

  it.each([
    { name: ' ' }, { name: 'a'.repeat(61) }, { description: 'a'.repeat(201) },
    { people: [] }, { people: [' '] }, { people: ['Sam', ' SAM '] },
    { people: 'Sam' }, { people: [1] }, { guideUrl: 'ftp://example.org' },
    { guideUrl: 'https://' }, { guideUrl: 'bad url' }, { risk: 'low' },
  ])('rejects invalid input %j', async input => {
    const response = await request('POST', '', { ...system, ...input });
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBeTruthy();
  });

  it.each([
    [{ name: undefined }, 'Name is required'],
    [{ name: '  ' }, 'Name is required'],
    [{ name: 'a'.repeat(61) }, 'Name can be at most 60 characters'],
    [{ description: 'a'.repeat(201) }, 'Description can be at most 200 characters'],
    [{ people: null }, 'At least one person must know the system'],
    [{ people: ['Sam', ' '] }, 'Names of people cannot be blank'],
    [{ people: [null] }, 'Names of people cannot be blank'],
  ])('returns a plain message for %j', async (input, message) => {
    const response = await request('POST', '', { ...system, ...input });
    expect(response).toEqual({ status: 400, body: { error: { message } } });
  });

  it('uses a case-insensitive unique index on system names', () => {
    expect(System.schema.indexes()).toContainEqual([
      { name: 1 },
      expect.objectContaining({ unique: true, collation: { locale: 'en', strength: 2 } }),
    ]);
  });

  const conflict = {
    status: 409, body: { error: { message: 'A system with this name already exists' } },
  };

  it('returns the same conflict for creation and renaming', async () => {
    const duplicate = Object.assign(new Error(), { code: 11000, keyPattern: { name: 1 } });
    vi.spyOn(System.collection, 'insertOne').mockRejectedValue(duplicate);
    vi.spyOn(System, 'findById').mockResolvedValue(System.hydrate({ _id: id, ...system }));
    vi.spyOn(System.collection, 'updateOne').mockRejectedValue(duplicate);
    expect(await request('POST', '', { ...system, name: 'payments' })).toEqual(conflict);
    expect(await request('PATCH', '/' + id, { name: 'PAYMENTS' })).toEqual(conflict);
    const invalid = await request('PUT', '/' + id, { people: [' '] });
    expect(invalid.body.error.message).toBe('Names of people cannot be blank');
  });

  it.runIf(process.env.TEST_MONGODB_URI)('rejects case variants in MongoDB', async () => {
    const dbName = 'whoknows_test_' + new mongoose.Types.ObjectId();
    await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName });
    try {
      await System.init();
      const payments = await request('POST', '', { ...system, name: 'Payments' });
      expect(payments.body.name).toBe('Payments');
      expect(await request('POST', '', { ...system, name: 'payments' })).toEqual(conflict);
      const login = await request('POST', '', { ...system, name: 'Login' });
      expect(await request('PUT', '/' + login.body._id, { name: 'PAYMENTS' })).toEqual(conflict);
    } finally {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('distinguishes invalid ids, missing systems and successful deletion', async () => {
    vi.spyOn(System, 'findById').mockResolvedValue(null);
    vi.spyOn(System, 'findByIdAndDelete').mockResolvedValueOnce(null).mockResolvedValueOnce(system);
    expect((await request('DELETE', '/bad')).status).toBe(400);
    expect((await request('PUT', '/' + id, system)).status).toBe(404);
    expect((await request('DELETE', '/' + id)).status).toBe(404);
    expect((await request('DELETE', '/' + id)).status).toBe(204);
  });
});
