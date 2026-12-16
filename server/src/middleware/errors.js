import { ZodError } from 'zod';

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Express 5 forwards rejected route promises here.
export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: 'Invalid request',
      details: error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`),
    });
  }
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res
    .status(status)
    .json({ error: status >= 500 ? 'The server could not save this request.' : error.message });
}
