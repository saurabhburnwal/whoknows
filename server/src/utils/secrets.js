import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

// The salt makes two people with the same password get different hashes.
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derive(password, salt, 64), Buffer.from(hash, 'hex'));
}

export function newToken() {
  return randomBytes(32).toString('hex');
}

// Only the hash is stored, so a leaked database does not contain usable sessions.
export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
