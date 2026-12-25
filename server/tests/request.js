import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import app from '../src/app.js';

// Exercise the Express parser, route and error middleware without opening a port.
export function request(method, path, body) {
  const req = new IncomingMessage(new Socket());
  req.method = method;
  req.url = path;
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
