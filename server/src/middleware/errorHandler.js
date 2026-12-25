import { sharesMessage } from '../models/System.js';

export function notFound(req, res) {
  res.status(404).json({ error: { message: `No route for ${req.method} ${req.path}` } });
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Send a valid JSON object' } });
  }
  if (err.code === 11000 && err.keyPattern?.person) {
    return res.status(409).json({ error: { message: 'This leave is already planned' } });
  }
  if (err.code === 11000 && (!err.keyPattern || err.keyPattern.name)) {
    return res.status(409).json({ error: { message: 'A system with this name already exists' } });
  }
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors);
    // A failed element cast leaves Mongoose validating an empty list.
    const badPerson = errors.some(error => error.name === 'CastError' && error.path.startsWith('people.'));
    const messages = errors.filter(error => !badPerson || error.path !== 'people').map(error => {
      if (error.name !== 'CastError') return error.message;
      if (error.path === 'project') return 'Project must be text';
      if (error.path.startsWith('people')) return 'People must be a list of names';
      if (error.path.startsWith('shares')) return sharesMessage;
      if (error.path === 'guideUrl') return 'Guide URL must be a valid HTTP or HTTPS link';
      return error.path === 'name' ? 'Name must be text' : 'Description must be text';
    });
    const message = [...new Set(messages)].join(', ');
    return res.status(400).json({ error: { message } });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  if (status === 502 && err.code === 'GITHUB_REQUEST_FAILED') {
    return res.status(502).json({ error: { message: 'GitHub did not answer. Please try again.' } });
  }
  const message = status >= 500 ? 'Something went wrong on the server' : err.message;
  res.status(status).json({ error: { message } });
}
