export function notFound(req, res) {
  res.status(404).json({ error: { message: `No route for ${req.method} ${req.path}` } });
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err.code === 11000 && (!err.keyPattern || err.keyPattern.name)) {
    return res.status(409).json({ error: { message: 'A system with this name already exists' } });
  }
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(error => {
      if (error.name !== 'CastError') return error.message;
      if (error.path.startsWith('people')) return 'people must be a list of names';
      return `${error.path} must be a string`;
    }).join(', ');
    return res.status(400).json({ error: { message } });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const message = status >= 500 ? 'Something went wrong on the server' : err.message;
  res.status(status).json({ error: { message } });
}
