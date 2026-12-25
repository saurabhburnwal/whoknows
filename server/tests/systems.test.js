import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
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

  it('maps a unique index conflict to 409', async () => {
    vi.spyOn(System.collection, 'insertOne').mockRejectedValue(Object.assign(new Error(), { code: 11000 }));
    expect((await request('POST', '', system)).status).toBe(409);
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
