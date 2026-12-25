import Session from '../models/Session.js';
import { hashToken } from '../utils/secrets.js';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function sessionToken(req) {
  return /(?:^|;\s*)session=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
}

export async function currentUser(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).populate('user');
  return session?.user ?? null;
}

export async function requireUser(req, res, next) {
  req.user = await currentUser(req);
  if (!req.user) throw httpError(401, 'Please sign in first, at the top of the page');
  next();
}

// Use after requireUser.
export function requireManager(req, res, next) {
  if (req.user.role !== 'manager') throw httpError(403, 'Only a manager can delete this');
  next();
}
