import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { SessionStore } from './services/sessionStore.js';

// Load optional configuration inside the process. Node 22 watch mode attempts
// to watch a missing --env-file-if-exists path and can exit before startup.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const defaultData = fileURLToPath(new URL('../data/sessions.json', import.meta.url));
const store = new SessionStore(resolve(process.env.DATA_FILE || defaultData));
await store.init();
if (process.env.NODE_ENV === 'production' && !process.env.APP_ACCESS_CODE)
  throw new Error('APP_ACCESS_CODE must be configured for a hosted deployment.');
const app = createApp(store, {
  accessCode: process.env.APP_ACCESS_CODE || '',
  allowedOrigins: (process.env.CLIENT_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
const server = createServer(app);
const host = process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || 3001);
server.listen(port, host, () => console.log(`AegisProctor API: http://${host}:${port}`));
const shutdown = async () => {
  await store.pending;
  server.close();
  server.closeAllConnections();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
