import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { vi } from 'vitest';
import app from '../src/app.js';
import Session from '../src/models/Session.js';

const signedIn = { cookie: 'session=' + '0'.repeat(64) };

// Pretend that the cookie above belongs to this user.
export function signInAs(user) {
  vi.spyOn(Session, 'findOne').mockReturnValue({ populate: async () => ({ user }) });
}

// Exercise the Express parser, route and error middleware without opening a port.
export function request(method, path, body, headers = signedIn) {
  const req = new IncomingMessage(new Socket());
  req.method = method;
  req.url = path;
  req.headers = { ...headers };
  if (body) {
    const data = Buffer.from(JSON.stringify(body));
    req.headers = { ...headers, 'content-type': 'application/json', 'content-length': String(data.length) };
    req.push(data);
  }
  req.push(null);
  const res = new ServerResponse(req);
  return new Promise((resolve, reject) => {
    res.end = data => {
      const result = { status: res.statusCode, body: data && JSON.parse(data) };
      // Hidden from toEqual, because most tests do not care about the cookie.
      Object.defineProperty(result, 'cookie', { value: res.getHeader('set-cookie') });
      resolve(result);
    };
    app(req, res, reject);
  });
}
