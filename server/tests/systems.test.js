import mongoose from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request as apiRequest, signInAs } from './request.js';
import System from '../src/models/System.js';

function request(method, path = '', body) {
  return apiRequest(method, '/api/systems' + path, body);
}

const system = { name: 'Payroll', people: [' Sam '] };
const id = '1234567890abcdef12345678';
const guideUrl = 'https://example.org/payroll';

beforeEach(() => signInAs({ name: 'Asha', role: 'manager' }));
afterEach(() => vi.restoreAllMocks());

describe('systems API', () => {
  it('trims names and computes high risk even with a guide, without storing risk', async () => {
    const insert = vi.spyOn(System.collection, 'insertOne').mockResolvedValue({});
    const response = await request('POST', '', { ...system, guideUrl });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ project: 'My team', people: ['Sam'], risk: 'high' });
    expect(insert.mock.calls[0][0]).not.toHaveProperty('risk');
  });

  it('trims project names and allows moving back to My team with a blank project', async () => {
    vi.spyOn(System.collection, 'insertOne').mockResolvedValue({});
    const project = 'a'.repeat(140);
    const created = await request('POST', '', { ...system, project: `  ${project}  ` });
    expect(created.body.project).toBe(project);
    vi.spyOn(System, 'findById').mockResolvedValue(System.hydrate({ _id: id, ...system, project: 'Web' }));
    vi.spyOn(System.collection, 'updateOne').mockResolvedValue({ matchedCount: 1 });
    expect((await request('PATCH', '/' + id, { project: '  ' })).body.project).toBe('My team');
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

  it('keeps commit shares with the right people and drops them when someone is added by hand', async () => {
    const doc = System.hydrate({ _id: id, name: 'src', people: ['Sam', 'Lee', 'Kim'], shares: [60, 30, 10] });
    vi.spyOn(System, 'findById').mockResolvedValue(doc);
    vi.spyOn(System.collection, 'updateOne').mockResolvedValue({ matchedCount: 1 });
    expect((await request('PUT', '/' + id, { guideUrl })).body.shares).toEqual([60, 30, 10]);
    expect((await request('PUT', '/' + id, { people: ['Kim', 'SAM'] })).body.shares).toEqual([10, 60]);
    expect((await request('PATCH', '/' + id, { people: null })).status).toBe(400);
    doc.people = ['Kim', 'Sam'];
    expect((await request('PUT', '/' + id, { people: ['Kim', 'Sam', 'Ana'] })).body).not.toHaveProperty('shares');
  });

  it('leaves out commit shares for a system added by hand', async () => {
    vi.spyOn(System.collection, 'insertOne').mockResolvedValue({});
    expect((await request('POST', '', system)).body).not.toHaveProperty('shares');
    expect((await request('POST', '', { ...system, shares: [100] })).body.shares).toEqual([100]);
  });

  it.each([[[0]], [[101]], [[1.5]], [['90']], [[null]], [[50, 50]], [[]], ['90'], [90], [{}]])('rejects commit shares %j', async shares => {
    const response = await request('POST', '', { ...system, shares });
    expect(response).toEqual({ status: 400, body: { error: { message:
      'Commit shares must be whole numbers from 1 to 100, one for each person' } } });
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
    [{ project: 42 }, 'Project must be text'],
    [{ project: null }, 'Project must be text'],
    [{ project: 'a'.repeat(141) }, 'Project can be at most 140 characters'],
    [{ description: 'a'.repeat(201) }, 'Description can be at most 200 characters'],
    [{ people: null }, 'At least one person must know the system'],
    [{ people: ['Sam', 42] }, 'People must be a list of names'],
    [{ people: ['Sam', ' '] }, 'Names of people cannot be blank'],
    [{ people: [null] }, 'Names of people cannot be blank'],
    [{ people: ['a'.repeat(101)] }, 'Names of people can be at most 100 characters'],
    [{ people: Array.from({ length: 101 }, (_, i) => `Person ${i}`) }, 'A system can have at most 100 people'],
  ])('returns a plain message for %j', async (input, message) => {
    const response = await request('POST', '', { ...system, ...input });
    expect(response).toEqual({ status: 400, body: { error: { message } } });
  });

  it('explains a JSON body of the wrong type without quoting the input', async () => {
    const response = await request('POST', '', 'Payroll');
    expect(response).toEqual({ status: 400, body: { error: { message: 'Send a valid JSON object' } } });
  });

  it('scopes case-insensitive uniqueness to the project', () => {
    expect(System.schema.indexes().filter(([, options]) => options.unique)).toEqual([[
      { project: 1, name: 1 },
      expect.objectContaining({ unique: true, collation: { locale: 'en', strength: 2 } }),
    ]]);
  });

  const conflict = {
    status: 409, body: { error: { message: 'A system with this name already exists' } },
  };

  it('returns the same conflict for creation and renaming', async () => {
    const duplicate = Object.assign(new Error(), { code: 11000, keyPattern: { project: 1, name: 1 } });
    vi.spyOn(System.collection, 'insertOne').mockRejectedValue(duplicate);
    vi.spyOn(System, 'findById').mockResolvedValue(System.hydrate({ _id: id, ...system }));
    vi.spyOn(System.collection, 'updateOne').mockRejectedValue(duplicate);
    expect(await request('POST', '', { ...system, name: 'payments' })).toEqual(conflict);
    expect(await request('PATCH', '/' + id, { name: 'PAYMENTS' })).toEqual(conflict);
    expect(await request('PATCH', '/' + id, { project: 'Web' })).toEqual(conflict);
    const invalid = await request('PUT', '/' + id, { people: [' '] });
    expect(invalid.body.error.message).toBe('Names of people cannot be blank');
  });

  const removeProject = name => apiRequest('DELETE', '/api/projects/' + encodeURIComponent(name));

  it.each(['My team', ' my TEAM ', '  ', 'a'.repeat(141)])('rejects project removal for %j', async name => {
    const remove = vi.spyOn(System.collection, 'deleteMany').mockResolvedValue({});
    expect((await removeProject(name)).status).toBe(400);
    expect(remove).not.toHaveBeenCalled();
  });

  it('decodes the slash in a GitHub project before deletion', async () => {
    const remove = vi.spyOn(System.collection, 'deleteMany').mockResolvedValue({ deletedCount: 1 });
    expect((await apiRequest('DELETE', '/api/projects/facebook%2Freact')).status).toBe(204);
    expect(remove.mock.calls[0][0]).toEqual({ project: 'facebook/react' });
  });

  it('deletes an exact project with case-insensitive collation and reports missing projects', async () => {
    const remove = vi.spyOn(System.collection, 'deleteMany')
      .mockResolvedValueOnce({ deletedCount: 2 }).mockResolvedValueOnce({ deletedCount: 0 });
    expect((await removeProject(' Web.*/API ')).status).toBe(204);
    expect(remove.mock.calls[0][0]).toEqual({ project: 'Web.*/API' });
    expect(remove.mock.calls[0][1].collation).toEqual({ locale: 'en', strength: 2 });
    expect((await removeProject('missing')).status).toBe(404);
  });

  const testUri = process.env.MONGODB_URI_TEST?.trim();
  const skipReason = testUri ? '' : ' (skipped because MONGODB_URI_TEST is not set)';

  it.runIf(testUri)('rejects case variants in MongoDB' + skipReason, async () => {
    const dbName = 'whoknows_test_' + new mongoose.Types.ObjectId();
    await mongoose.connect(testUri, { dbName, serverSelectionTimeoutMS: 5000 });
    try {
      await System.init();
      const payments = await request('POST', '', { ...system, name: 'Payments' });
      expect(payments.body.name).toBe('Payments');
      expect(await request('POST', '', { ...system, name: 'payments' })).toEqual(conflict);
      const other = await request('POST', '', { ...system, name: 'Payments', project: 'Web' });
      expect(other.status).toBe(201);
      expect(await request('POST', '', { ...system, name: 'payments', project: 'WEB' })).toEqual(conflict);
      expect(await request('PATCH', '/' + other.body._id, { project: 'my TEAM' })).toEqual(conflict);
      const login = await request('POST', '', { ...system, name: 'Login' });
      expect(await request('PUT', '/' + login.body._id, { name: 'PAYMENTS' })).toEqual(conflict);
      await request('POST', '', { ...system, project: 'WEB' });
      await request('POST', '', { ...system, project: 'Web tools' });
      expect((await removeProject('web')).status).toBe(204);
      expect((await request('GET')).body.map(s => s.project).sort()).toEqual(['My team', 'My team', 'Web tools']);
    } finally {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 15000);

  it('distinguishes invalid ids, missing systems and successful deletion', async () => {
    vi.spyOn(System, 'findById').mockResolvedValue(null);
    vi.spyOn(System, 'findByIdAndDelete').mockResolvedValueOnce(null).mockResolvedValueOnce(system);
    expect((await request('DELETE', '/bad')).status).toBe(400);
    expect((await request('PUT', '/' + id, system)).status).toBe(404);
    expect((await request('DELETE', '/' + id)).status).toBe(404);
    expect((await request('DELETE', '/' + id)).status).toBe(204);
  });
});
