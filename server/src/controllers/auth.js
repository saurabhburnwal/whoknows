import { env } from '../config/env.js';
import Session from '../models/Session.js';
import { nameCollation, sameName } from '../models/System.js';
import User, { demoName } from '../models/User.js';
import { currentUser, sessionToken } from '../middleware/auth.js';
import { addFailure, clearFailures, isBlocked } from '../utils/attempts.js';
import { checkPassword, hashPassword, hashToken, newToken } from '../utils/secrets.js';

const sessionLength = 7 * 24 * 60 * 60 * 1000;

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function credentials(body) {
  const { name, password } = body ?? {};
  if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'Name is required');
  if (name.trim().length > 100) throw httpError(400, 'Name can be at most 100 characters');
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
    throw httpError(400, 'Password must have 8 to 200 characters');
  }
  return { name: name.trim(), password };
}

function publicUser(user) {
  return user && { name: user.name, role: user.role };
}

async function startSession(req, res, user) {
  const token = newToken();
  await Session.create({ tokenHash: hashToken(token), user: user._id, expiresAt: new Date(Date.now() + sessionLength) });
  // Page scripts cannot read the cookie, and other sites cannot make the browser send it.
  res.cookie('session', token, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: sessionLength });
  res.status(201).json({ user: publicUser(user) });
}

export async function signUp(req, res) {
  const { name, password } = credentials(req.body);
  if (sameName(name, demoName)) throw httpError(409, 'This name already has an account');
  // The first real account becomes the manager.
  const role = await User.exists({ demo: { $ne: true } }) ? 'member' : 'manager';
  let user;
  try {
    user = await User.create({ name, passwordHash: await hashPassword(password), role });
  } catch (err) {
    if (err.code === 11000) throw httpError(409, 'This name already has an account');
    throw err;
  }
  await startSession(req, res, user);
}

export async function signIn(req, res) {
  const { name, password } = credentials(req.body);
  // Many visitors can share one address, so one person's mistakes must not block the others.
  const attempt = `${req.ip} ${name.toLowerCase()}`;
  if (isBlocked(attempt)) throw httpError(429, 'Too many wrong passwords. Try again in 15 minutes.');
  const user = await User.findOne({ name }).collation(nameCollation);
  // The same message for both cases does not tell a stranger which names exist.
  if (!user?.passwordHash || !await checkPassword(password, user.passwordHash)) {
    addFailure(attempt);
    throw httpError(401, 'Wrong name or password');
  }
  clearFailures(attempt);
  await startSession(req, res, user);
}

export async function signInDemo(req, res) {
  const user = env.demoLogin && await User.findOne({ demo: true });
  if (!user) throw httpError(404, 'The demo account is turned off');
  await startSession(req, res, user);
}

export async function showSession(req, res) {
  res.json({ user: publicUser(await currentUser(req)), demo: env.demoLogin });
}

export async function signOut(req, res) {
  const token = sessionToken(req);
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie('session').status(204).end();
}
