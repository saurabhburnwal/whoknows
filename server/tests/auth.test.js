import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { request, signInAs } from './request.js';
import Leave from '../src/models/Leave.js';
import Session from '../src/models/Session.js';
import System from '../src/models/System.js';
import User, { addDemoUser } from '../src/models/User.js';
import { clearFailures } from '../src/utils/attempts.js';

const id = '1234567890abcdef12345678';
const password = 'correct horse';
const signUp = name => request('POST', '/api/auth/users', { name, password });
const signIn = (name, secret = password) => request('POST', '/api/auth/session', { name, password: secret });
const cookieOf = response => String(response.cookie).split(';')[0];
const failed = (status, message) => ({ status, body: { error: { message } } });

afterEach(() => vi.restoreAllMocks());

describe('login', () => {
  it.each([
    ['PUT', '/api/systems/' + id], ['PATCH', '/api/systems/' + id], ['DELETE', '/api/systems/' + id],
    ['DELETE', '/api/projects/Web'], ['POST', '/api/leaves'], ['DELETE', '/api/leaves/' + id],
  ])('refuses %s %s without a login', async (method, path) => {
    const find = vi.spyOn(Session, 'findOne');
    const message = 'Please sign in first, at the top of the page';
    expect(await request(method, path, { name: 'x' }, {})).toEqual(failed(401, message));
    expect(await request(method, path, { name: 'x' }, { cookie: 'session=made-up' })).toEqual(failed(401, message));
    expect(find).not.toHaveBeenCalled();
  });

  it('lets a member change only their own leave and delete no systems or projects', async () => {
    signInAs({ name: 'priya', role: 'member' });
    vi.spyOn(Leave.collection, 'insertOne').mockResolvedValue({});
    vi.spyOn(Leave.collection, 'deleteOne').mockResolvedValue({ deletedCount: 1 });
    const dates = { from: '2026-05-03', to: '2026-05-05' };
    vi.spyOn(Leave, 'findById').mockResolvedValueOnce(Leave.hydrate({ _id: id, person: 'PRIYA', ...dates }))
      .mockResolvedValueOnce(Leave.hydrate({ _id: id, person: 'Arjun', ...dates }));
    const own = failed(403, 'You can change only your own leave');
    expect((await request('POST', '/api/leaves', { person: 'Priya', ...dates })).status).toBe(201);
    expect(await request('POST', '/api/leaves', { person: 'Arjun', ...dates })).toEqual(own);
    expect((await request('DELETE', '/api/leaves/' + id)).status).toBe(204);
    expect(await request('DELETE', '/api/leaves/' + id)).toEqual(own);
    const manager = failed(403, 'Only a manager can delete this');
    expect(await request('DELETE', '/api/systems/' + id)).toEqual(manager);
    expect(await request('DELETE', '/api/projects/Web')).toEqual(manager);
  });

  it.each([
    [undefined, 'Name is required'], [{ name: ' ', password }, 'Name is required'],
    [{ name: { $ne: null }, password }, 'Name is required'],
    [{ name: 'a'.repeat(101), password }, 'Name can be at most 100 characters'],
    [{ name: 'Priya', password: 'short' }, 'Password must have 8 to 200 characters'],
    [{ name: 'Priya', password: { $ne: null } }, 'Password must have 8 to 200 characters'],
  ])('returns a plain message for %j', async (body, message) => {
    expect(await request('POST', '/api/auth/users', body)).toEqual(failed(400, message));
    expect(await request('POST', '/api/auth/session', body)).toEqual(failed(400, message));
  });

  const testUri = process.env.MONGODB_URI_TEST?.trim();
  it.runIf(testUri)('signs up, signs in and out, and limits wrong passwords in MongoDB', async () => {
    const dbName = 'whoknows_test_' + new mongoose.Types.ObjectId();
    await mongoose.connect(testUri, { dbName, serverSelectionTimeoutMS: 5000 });
    try {
      await Promise.all([User.init(), Session.init(), System.init()]);
      await addDemoUser();
      await addDemoUser();
      expect(await User.countDocuments()).toBe(1);

      // The demo account does not count as the first one.
      expect((await signUp(' Priya ')).body).toEqual({ user: { name: 'Priya', role: 'manager' } });
      expect((await signUp('Arjun')).body.user.role).toBe('member');
      expect(await signUp('PRIYA')).toEqual(failed(409, 'This name already has an account'));

      expect((await signUp('demo MANAGER')).status).toBe(409);

      const wrong = failed(401, 'Wrong name or password');
      expect(await signIn('Priya', 'wrong password')).toEqual(wrong);
      expect(await signIn('Nobody')).toEqual(wrong);
      expect(await signIn('Demo manager')).toEqual(wrong);

      const response = await signIn('priya');
      expect(response.status).toBe(201);
      expect(String(response.cookie)).toMatch(/HttpOnly/);
      expect(String(response.cookie)).toMatch(/SameSite=Strict/);
      const cookie = cookieOf(response);
      const stored = JSON.stringify([await User.find().lean(), await Session.find().lean()]);
      expect(stored).not.toContain(password);
      expect(stored).not.toContain(cookie.replace('session=', ''));

      const me = () => request('GET', '/api/auth/session', undefined, { cookie });
      expect((await me()).body.user).toEqual({ name: 'Priya', role: 'manager' });
      const system = await System.create({ name: 'Login', people: ['Priya'] });
      expect((await request('DELETE', '/api/auth/session', undefined, { cookie })).status).toBe(204);
      expect((await me()).body.user).toBeNull();
      expect((await request('DELETE', '/api/systems/' + system._id, undefined, { cookie })).status).toBe(401);

      const demo = cookieOf(await request('POST', '/api/auth/demo'));
      expect((await request('DELETE', '/api/systems/' + system._id, undefined, { cookie: demo })).status).toBe(204);
      await Session.updateMany({}, { expiresAt: new Date(0) });
      expect((await request('DELETE', '/api/systems/' + id, undefined, { cookie: demo })).status).toBe(401);

      for (let i = 0; i < 10; i++) expect(await signIn('Priya', 'wrong password')).toEqual(wrong);
      expect(await signIn('Priya')).toEqual(failed(429, 'Too many wrong passwords. Try again in 15 minutes.'));
      expect((await signIn('Arjun')).status).toBe(201);
    } finally {
      clearFailures('undefined priya');
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 15000);
});
