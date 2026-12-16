import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QUESTIONS } from '../../shared/questions.js';
import { sessionRoutes } from './routes/sessions.js';
import { assignmentRoutes } from './routes/assignments.js';
import { errorHandler } from './middleware/errors.js';
import { hostingMiddleware } from './middleware/hosting.js';

export function createApp(store, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', hostingMiddleware(options));
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/questions', (_req, res) => res.json(QUESTIONS));
  app.get('/api/reports', (_req, res) => res.json(store.listReports()));
  app.use('/api/assignments', assignmentRoutes(store));
  app.use('/api/sessions', sessionRoutes(store));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
  const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*path}', (_req, res) => res.sendFile(`${clientDist}/index.html`));
  }
  app.use(errorHandler);
  return app;
}
