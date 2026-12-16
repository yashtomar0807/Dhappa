import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionStore } from '../src/services/sessionStore.js';
import { createApp } from '../src/app.js';
import { DEFAULT_RULES, INITIAL_METRICS } from '../../shared/proctoring.js';

let server, base, store, folder;
before(async () => {
  folder = await mkdtemp(join(tmpdir(), 'aegis-api-'));
  store = new SessionStore(join(folder, 'sessions.json'));
  await store.init();
  server = createApp(store).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await new Promise((resolve) => server?.close(resolve));
  await store?.pending;
  if (folder) await rm(folder, { recursive: true, force: true });
});
async function request(path, { body, token, method = 'GET' } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}
const create = async () =>
  (
    await request('/sessions', {
      method: 'POST',
      body: { name: 'Test Candidate', email: 'test@example.com' },
    })
  ).data;
const reportData = (status = 'completed') => ({
  status,
  suspicion: 0,
  peakSuspicion: 0,
  elapsedSeconds: 3,
  startedAt: new Date().toISOString(),
  metrics: { ...INITIAL_METRICS },
  rules: { ...DEFAULT_RULES },
  incidents: [],
});
const start = (session) =>
  request(`/sessions/${session.id}/start`, {
    method: 'POST',
    token: session.writeToken,
    body: { startedAt: new Date().toISOString() },
  });
const publish = (session, body) =>
  request(`/sessions/${session.id}/report`, { method: 'POST', token: session.writeToken, body });

test('question API retains all questions, languages, and tests', async () => {
  const { status, data } = await request('/questions');
  assert.equal(status, 200);
  assert.equal(data.length, 3);
  for (const question of data) {
    assert.equal(Object.keys(question.starters).length, 4);
    assert.equal(question.tests.length, 3);
  }
});
test('validates candidate details and protects report writes with owner tokens', async () => {
  assert.equal(
    (await request('/sessions', { method: 'POST', body: { name: '', email: 'bad' } })).status,
    400,
  );
  const session = await create();
  assert.ok(session.writeToken);
  assert.equal((await request(`/sessions/${session.id}`)).data.writeToken, undefined);
  assert.ok((await request('/sessions')).data.every((item) => !item.writeToken));
  assert.equal(
    (await request(`/sessions/${session.id}/report`, { method: 'POST', body: reportData() }))
      .status,
    403,
  );
});
test('stores code and one finalized report, deduplicating repeated incidents', async () => {
  const session = await create();
  await start(session);
  const submitted = await request(`/sessions/${session.id}/submissions`, {
    method: 'POST',
    token: session.writeToken,
    body: {
      questionId: 'reverse-string',
      language: 'javascript',
      code: 'function reverseString(s) { return s; }',
    },
  });
  assert.equal(submitted.status, 201);
  const incident = {
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    title: 'Test incident',
    description: 'Observed locally',
    severity: 'high',
  };
  const data = {
    ...reportData(),
    suspicion: 25,
    peakSuspicion: 25,
    incidents: [incident, incident],
  };
  assert.equal((await publish(session, data)).status, 200);
  const report = (await request(`/sessions/${session.id}/report`)).data;
  assert.equal(report.incidents.length, 1);
  assert.equal(report.submissions.length, 1);
  assert.equal(report.integrity.score, 75);
  assert.equal(report.peakSuspicion, 25);
  assert.ok(report.reportPublishedAt);
  assert.equal(report.writeToken, undefined);
});
test('admin report list excludes active sessions and returns compact summaries', async () => {
  const session = await create();
  await start(session);
  assert.equal((await request(`/sessions/${session.id}/report`)).status, 409);
  assert.ok(!(await request('/reports')).data.some((item) => item.id === session.id));
  await publish(session, reportData());
  const summary = (await request('/reports')).data.find((item) => item.id === session.id);
  assert.equal(summary.incidentCount, 0);
  assert.equal(summary.candidate.name, session.candidate.name);
  assert.equal(summary.metrics, undefined);
  assert.equal(summary.submissions, undefined);
  assert.equal(summary.writeToken, undefined);
});
test('suspends reports with three departures and prevents further submissions or restarts', async () => {
  const session = await create();
  await start(session);
  const data = reportData();
  data.metrics.tabSwitches = 3;
  assert.equal((await publish(session, data)).data.status, 'suspended');
  assert.equal((await start(session)).status, 409);
  assert.equal(
    (
      await request(`/sessions/${session.id}/submissions`, {
        method: 'POST',
        token: session.writeToken,
        body: { questionId: 'two-sum', language: 'python', code: 'x = 1' },
      })
    ).status,
    409,
  );
});
test('rejects media, active report snapshots, invalid metrics, and removed streaming endpoints', async () => {
  const session = await create();
  for (const data of [
    { ...reportData(), video: 'data:video/webm;base64,AA' },
    { ...reportData(), status: 'monitoring' },
    { ...reportData(), metrics: { ...INITIAL_METRICS, audio: 200 } },
  ]) {
    assert.equal((await publish(session, data)).status, 400);
  }
  assert.equal(
    (
      await request(`/sessions/${session.id}/telemetry`, {
        method: 'PATCH',
        token: session.writeToken,
        body: {},
      })
    ).status,
    404,
  );
  assert.equal(
    (await request(`/sessions/${session.id}/rules`, { method: 'PATCH', body: { gaze: false } }))
      .status,
    404,
  );
  assert.equal((await request('/sessions/nonexistent')).status, 404);
});
test('persists concurrent writes and marks active sessions interrupted after restart', async () => {
  const sessions = await Promise.all(Array.from({ length: 6 }, () => create()));
  await start(sessions[0]);
  await publish(sessions[1], reportData());
  const reloaded = new SessionStore(store.file);
  await reloaded.init();
  for (const session of sessions) assert.ok(reloaded.get(session.id));
  assert.equal(reloaded.get(sessions[0].id).status, 'interrupted');
  assert.ok(reloaded.listReports().some((item) => item.id === sessions[1].id));
});

test('admin assigns selected and custom questions to the matching candidate email', async () => {
  const response = await request('/assignments', {
    method: 'POST',
    body: {
      recipientEmail: '  Assigned@Example.com ',
      title: 'Custom interview',
      bankQuestionIds: ['two-sum', 'two-sum'],
      customQuestions: [
        {
          title: 'Add numbers',
          description: 'Return the sum of two numbers.',
          functionName: 'add',
          cases: [{ arguments: [2, 3], expected: 5 }],
        },
      ],
    },
  });
  assert.equal(response.status, 201);
  assert.equal(response.data.recipientEmail, 'assigned@example.com');
  assert.equal(response.data.questions.length, 2);
  const custom = response.data.questions[1];
  assert.equal(custom.contentFormat, 'text');
  assert.equal(custom.tests[0].expected, '5');
  assert.deepEqual(custom.arguments[0], [2, 3]);
  const mine = await request('/assignments/current?email=ASSIGNED%40example.com');
  assert.equal(mine.data.assignment.id, response.data.id);
  assert.equal(mine.data.questions[0].id, 'two-sum');
  const other = await request('/assignments/current?email=unassigned%40example.com');
  assert.equal(other.data.assignment, null);
  assert.equal(other.data.questions.length, 3);
  const reloaded = new SessionStore(store.file);
  await reloaded.init();
  assert.equal(reloaded.assignmentFor('assigned@example.com').id, response.data.id);
});

test('submissions are validated against candidate assignments and recorded in reports', async () => {
  const assignment = (
    await request('/assignments', {
      method: 'POST',
      body: {
        recipientEmail: 'answers@example.com',
        title: 'One question',
        bankQuestionIds: ['valid-anagram'],
      },
    })
  ).data;
  const session = (
    await request('/sessions', {
      method: 'POST',
      body: { name: 'Assigned Candidate', email: 'answers@example.com' },
    })
  ).data;
  await start(session);
  const submit = (body) =>
    request(`/sessions/${session.id}/submissions`, {
      method: 'POST',
      token: session.writeToken,
      body,
    });
  assert.equal(
    (await submit({ questionId: 'two-sum', language: 'javascript', code: 'test' })).status,
    400,
  );
  assert.equal(
    (
      await submit({
        assignmentId: assignment.id,
        questionId: 'valid-anagram',
        language: 'javascript',
        code: 'function isAnagram() {}',
      })
    ).status,
    201,
  );
  const other = await create();
  await start(other);
  assert.equal(
    (
      await request(`/sessions/${other.id}/submissions`, {
        method: 'POST',
        token: other.writeToken,
        body: {
          assignmentId: assignment.id,
          questionId: 'valid-anagram',
          language: 'javascript',
          code: 'test',
        },
      })
    ).status,
    403,
  );
  await publish(session, reportData());
  const report = (await request(`/sessions/${session.id}/report`)).data;
  assert.deepEqual(report.assignmentIds, [assignment.id]);
  assert.equal(report.questions[0].id, 'valid-anagram');
  assert.equal(report.submissions[0].assignmentId, assignment.id);
});

test('question update events notify only the intended candidate and clean up on disconnect', async () => {
  const controller = new AbortController();
  const before = store.listenerCount('assignment');
  const response = await fetch(`${base}/assignments/events?email=events%40example.com`, {
    signal: controller.signal,
  });
  assert.match(response.headers.get('content-type'), /text\/event-stream/);
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  try {
    assert.match(decoder.decode((await reader.read()).value), /"id":null/);
    const pending = reader.read();
    await request('/assignments', {
      method: 'POST',
      body: {
        recipientEmail: 'different@example.com',
        title: 'Other recipient',
        bankQuestionIds: ['two-sum'],
      },
    });
    const mine = await request('/assignments', {
      method: 'POST',
      body: {
        recipientEmail: 'events@example.com',
        title: 'Delivered',
        bankQuestionIds: ['reverse-string'],
      },
    });
    const event = decoder.decode((await pending).value);
    assert.match(event, new RegExp(mine.data.id));
    assert.ok(!event.includes('metrics') && !event.includes('video'));
  } finally {
    await reader.cancel();
    controller.abort();
  }
  for (let i = 0; i < 20 && store.listenerCount('assignment') !== before; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(store.listenerCount('assignment'), before);
});

test('rejects empty or invalid assignments and preserves the previous session-array format', async () => {
  for (const body of [
    { recipientEmail: 'bad', title: 'test', bankQuestionIds: ['two-sum'] },
    { recipientEmail: 'valid@example.com', title: 'test' },
    { recipientEmail: 'valid@example.com', title: 'test', bankQuestionIds: ['missing'] },
    {
      recipientEmail: 'valid@example.com',
      title: 'test',
      customQuestions: [
        { title: 'Test', description: 'Test', cases: [{ arguments: [1], expected: 2 }] },
      ],
    },
  ])
    assert.equal((await request('/assignments', { method: 'POST', body })).status, 400);
  const legacyFile = join(folder, 'legacy-sessions.json');
  const session = await create();
  await publish(session, reportData());
  await writeFile(legacyFile, JSON.stringify([store.get(session.id)]));
  const reloaded = new SessionStore(legacyFile);
  await reloaded.init();
  assert.equal(reloaded.listReports()[0].id, session.id);
  assert.equal(reloaded.listAssignments().length, 0);
});
