import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { SessionStore } from '../src/services/sessionStore.js';

test('hosted API requires its access code and permits only configured frontend origins', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'dhappa-hosting-'));
  const store = new SessionStore(join(folder, 'sessions.json'));
  await store.init();
  const app = createApp(store, {
    accessCode: 'test-deployment-code',
    allowedOrigins: ['https://dhappa.example'],
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  try {
    assert.equal((await fetch(`${base}/health`)).status, 200);
    assert.deepEqual(await (await fetch(`${base}/access`)).json(), { required: true });
    assert.equal((await fetch(`${base}/reports`)).status, 401);
    assert.equal(
      (await fetch(`${base}/reports`, { headers: { 'X-Access-Code': 'wrong' } })).status,
      401,
    );
    const headers = { Origin: 'https://dhappa.example', 'X-Access-Code': 'test-deployment-code' };
    const valid = await fetch(`${base}/reports`, { headers });
    assert.equal(valid.status, 200);
    assert.equal(valid.headers.get('access-control-allow-origin'), headers.Origin);
    assert.equal(
      (await fetch(`${base}/reports`, { headers: { ...headers, Origin: 'https://other.example' } }))
        .status,
      403,
    );
    const preflight = await fetch(`${base}/reports`, {
      method: 'OPTIONS',
      headers: {
        Origin: headers.Origin,
        'Access-Control-Request-Headers': 'Content-Type,X-Access-Code',
        'Access-Control-Request-Method': 'GET',
      },
    });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get('access-control-allow-headers'), /X-Access-Code/);
    assert.equal((await fetch(`${base}/access/verify`, { headers })).status, 200);
    // The same header secures long-lived question delivery; no credential goes in its URL.
    assert.equal((await fetch(`${base}/assignments/events?email=test%40example.com`)).status, 401);
    const response = await fetch(`${base}/assignments/events?email=test%40example.com`, {
      headers,
    });
    const reader = response.body.getReader();
    assert.match(new TextDecoder().decode((await reader.read()).value), /event: questions/);
    await reader.cancel();
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  }
});
