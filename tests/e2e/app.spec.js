import { expect, test } from '@playwright/test';

async function candidate(
  page,
  { email = 'ada@example.com', question = '1. Reverse a String' } = {},
) {
  await page.goto('/');
  await page.getByLabel('Full name').fill('Ada Candidate');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Join Assessment' }).click();
  await expect(page.getByRole('heading', { name: question, exact: true })).toBeVisible();
}

// Deterministic device and inference substitutes cover the resource lifecycle.
// Actual MediaPipe/TensorFlow model accuracy still requires a physical-device check.
async function fakeMonitoring(page) {
  await page.addInitScript(() => {
    const tracks = [];
    window.__testTracks = tracks;
    const makeStream = (screen) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext('2d');
      context.fillStyle = '#253451';
      context.fillRect(0, 0, 640, 480);
      const timer = setInterval(() => {
        context.fillStyle = '#253451';
        context.fillRect(0, 0, 640, 480);
      }, 80);
      const stream = canvas.captureStream(12);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track);
        track.stop = () => {
          clearInterval(timer);
          stop();
        };
        if (screen) track.getSettings = () => ({ displaySurface: 'monitor' });
        tracks.push(track);
      }
      return stream;
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async (constraints) =>
          constraints.video ? makeStream(false) : new MediaStream(),
        getDisplayMedia: async () => makeStream(true),
        enumerateDevices: async () => [],
        addEventListener() {},
        removeEventListener() {},
      },
    });
    let fullscreen = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreen,
    });
    Element.prototype.requestFullscreen = async function () {
      fullscreen = this;
      document.dispatchEvent(new Event('fullscreenchange'));
    };
    document.exitFullscreen = async () => {
      fullscreen = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    };
  });
  await page.route(/\/assets\/faceDetector-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    export class FaceDetector {
      thresholds = {}; state = { gazeDevScore: 0, gazeStatus: 'secure', gazeX: 0, gazeY: 0, facePresent: true, multipleFaces: false, fps: 12 };
      async init() { this.faceLandmarker = {}; }
      startCalibration() { this.isCalibrated = false; }
      stopCalibration() { this.isCalibrated = true; }
      processFrame() {} dispose() {}
    }`,
    }),
  );
  await page.route(/\/assets\/objectDetector-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    export class ObjectDetector {
      state = { forbiddenObjects: [], personCount: 1 }; async init() { this.model = {}; }
      start() {} stop() {} dispose() {}
    }`,
    }),
  );
  await page.route(/\/assets\/audioMonitor-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    export class AudioMonitor { state = { currentVolume: 0 }; async init() {} start() {} stop() {} }`,
    }),
  );
}

test('candidate editor runs actual tests and preserves drafts across views', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await candidate(page);
  await page.getByRole('button', { name: 'Run Test Cases' }).click();
  await expect(page.getByText('3 / 3 Passed', { exact: true })).toBeVisible();
  await page.getByLabel('JavaScript solution').fill('function reverseString(s) { return s; }');
  await page.getByRole('button', { name: 'Run Test Cases' }).click();
  await expect(page.getByText('1 / 3 Passed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Python', exact: true }).click();
  await page.getByRole('button', { name: 'View Example Cases' }).click();
  await expect(page.getByText('Example cases — code has not been executed')).toBeVisible();
  await page.getByRole('button', { name: 'JavaScript', exact: true }).click();
  await expect(page.getByLabel('JavaScript solution')).toHaveValue(
    'function reverseString(s) { return s; }',
  );
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('heading', { name: '2. Two Sum' })).toBeVisible();
  await page.getByRole('button', { name: 'Previous question' }).click();
  await expect(page.getByLabel('JavaScript solution')).toHaveValue(
    'function reverseString(s) { return s; }',
  );
  await expect(page.getByRole('button', { name: 'Submit Solution' })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('infinite-loop code times out without blocking the interface', async ({ page }) => {
  await candidate(page);
  await page
    .getByLabel('JavaScript solution')
    .fill('function reverseString(s) { while (true) {} }');
  await page.getByRole('button', { name: 'Run Test Cases' }).click();
  await expect(page.getByRole('alert')).toContainText('Time limit exceeded', { timeout: 6000 });
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('heading', { name: '2. Two Sum' })).toBeVisible();
});

test('permission failures can be cancelled without leaving active streams', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          throw new DOMException('Denied by test', 'NotAllowedError');
        },
        getDisplayMedia: async () => {
          throw new DOMException('Denied by test', 'NotAllowedError');
        },
        enumerateDevices: async () => [],
        addEventListener() {},
        removeEventListener() {},
      },
    });
  });
  await candidate(page);
  await page.getByRole('button', { name: 'Begin Assessment' }).click();
  const dialog = page.getByRole('dialog', { name: 'Pre-session environment check' });
  await expect(dialog.getByText('Resolve the failed checks and retry.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Proceed & Calibrate' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test('candidate tracking stays local, submits a report on suspension, and releases devices', async ({
  page,
  request,
}) => {
  const writes = [],
    sockets = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/') && req.method() !== 'GET')
      writes.push({ url: req.url(), data: req.postDataJSON() });
  });
  page.on('websocket', (socket) => sockets.push(socket.url()));
  await fakeMonitoring(page);
  await candidate(page);
  await page.getByRole('button', { name: 'Begin Assessment' }).click();
  await page.getByRole('button', { name: 'Proceed & Calibrate' }).click();
  await expect(page.locator('.status-label')).toHaveText('Monitoring', { timeout: 15000 });
  await page.getByRole('button', { name: 'Submit Solution' }).click();
  await expect(page.getByText('Solution saved successfully.')).toBeVisible();
  // One local incident must not generate requests, including on the former telemetry timer.
  await page.getByLabel('JavaScript solution').evaluate((element) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'x'.repeat(70));
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  });
  const before = writes.length;
  await page.waitForTimeout(2200);
  expect(writes).toHaveLength(before);
  expect(writes.filter((item) => /\/report$/.test(item.url))).toHaveLength(0);
  expect(sockets).toHaveLength(0);
  expect(writes.some((item) => /telemetry|incidents|signal|publish/.test(item.url))).toBe(false);
  await page.getByLabel('JavaScript solution').evaluate((element) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'x'.repeat(70));
    for (let n = 0; n < 7; n++)
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  });
  await expect(page.locator('.status-label')).toHaveText('Suspended');
  await expect(page.getByText('Your audit report has been saved for the admin.')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => window.__testTracks.every((track) => track.readyState === 'ended')),
    )
    .toBe(true);
  await expect(page.getByRole('button', { name: 'Submit Solution' })).toBeDisabled();
  const reports = writes.filter((item) => /\/report$/.test(item.url));
  expect(reports).toHaveLength(1);
  expect(reports[0].data.incidents.length).toBeGreaterThan(0);
  expect(Object.keys(reports[0].data).sort()).toEqual([
    'elapsedSeconds',
    'incidents',
    'metrics',
    'peakSuspicion',
    'rules',
    'startedAt',
    'status',
    'suspicion',
  ]);
  const id = reports[0].url.split('/').at(-2);
  const saved = await (await request.get(`/api/sessions/${id}/report`)).json();
  expect(saved.submissions[0].questionId).toBe('reverse-string');
  expect(saved.status).toBe('suspended');
});

test('admin handles questions and saved reports without accessing media or streaming', async ({
  page,
  request,
}) => {
  const created = await (
    await request.post('/api/sessions', {
      data: { name: 'Report Candidate', email: 'report@example.com' },
    })
  ).json();
  await page.addInitScript(() => {
    window.__mediaCalls = 0;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => {
          window.__mediaCalls++;
          throw new Error('Admin must not access media');
        },
        getDisplayMedia: () => {
          window.__mediaCalls++;
          throw new Error('Admin must not access media');
        },
        enumerateDevices: () => {
          window.__mediaCalls++;
          return Promise.resolve([]);
        },
      },
    });
    window.RTCPeerConnection = class {
      constructor() {
        throw new Error('Admin must not start a peer connection');
      }
    };
  });
  const sockets = [],
    requests = [];
  page.on('websocket', (socket) => sockets.push(socket.url()));
  page.on('request', (req) => {
    if (req.url().includes('/api/')) requests.push(req);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Candidate Audit Reports' })).toBeVisible();
  await expect(page.locator('video, canvas, #code-editor, .sim-btn')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Begin Assessment|Start Local Session|Toggle fullscreen/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'View audit report for Report Candidate' }),
  ).toHaveCount(0);
  const incident = {
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    title: 'Phone in frame',
    description: 'A mobile phone was detected locally.',
    severity: 'high',
  };
  await request.post(`/api/sessions/${created.id}/report`, {
    headers: { Authorization: `Bearer ${created.writeToken}` },
    data: {
      status: 'completed',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 12,
      suspicion: 25,
      peakSuspicion: 25,
      metrics: created.metrics,
      rules: created.rules,
      incidents: [incident],
    },
  });
  await page.getByRole('button', { name: 'Refresh Reports' }).click();
  await page
    .getByRole('button', { name: 'View audit report for Report Candidate' })
    .first()
    .click();
  const report = page.getByRole('dialog', { name: 'Session audit report' });
  await expect(report.getByText('report@example.com')).toBeVisible();
  await expect(report.getByText('Phone in frame', { exact: true })).toBeVisible();
  await expect(report.getByText('75%', { exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await report.getByRole('button', { name: 'Download JSON' }).click();
  expect((await download).suggestedFilename()).toContain(created.id);
  expect(await page.evaluate(() => window.__mediaCalls)).toBe(0);
  expect(sockets).toHaveLength(0);
  expect(requests.every((req) => req.method() === 'GET')).toBe(true);
  await page.emulateMedia({ media: 'print' });
  await expect(report).toBeVisible();
  await expect(page.locator('header.app-header')).toBeHidden();
});

test('ending an assessment retries a failed report save without restarting the camera', async ({
  page,
}) => {
  await fakeMonitoring(page);
  let attempts = 0;
  await page.route(/\/api\/sessions\/[^/]+\/report$/, async (route) => {
    if (route.request().method() === 'POST' && ++attempts === 1)
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Temporary save failure' }),
      });
    else await route.continue();
  });
  await candidate(page);
  await page.getByRole('button', { name: 'Begin Assessment' }).click();
  await page.getByRole('button', { name: 'Proceed & Calibrate' }).click();
  await expect(page.locator('.status-label')).toHaveText('Monitoring', { timeout: 15000 });
  await page.getByRole('button', { name: 'End Session' }).click();
  await expect(page.getByRole('button', { name: 'Retry Report Save' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => window.__testTracks.every((track) => track.readyState === 'ended')),
    )
    .toBe(true);
  await page.getByRole('button', { name: 'Retry Report Save' }).click();
  await expect(page.getByText('Your audit report has been saved for the admin.')).toBeVisible();
  expect(attempts).toBe(2);
});

test('role selection and candidate layout fit a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await candidate(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/candidate-mobile.png', fullPage: true });
});

test('admin sends selected and custom questions to an open candidate without losing drafts', async ({
  page,
  context,
}) => {
  await candidate(page, { email: 'delivery@example.com' });
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel('JavaScript solution').fill('// Saved two-sum draft');
  const admin = await context.newPage();
  await admin.goto('/');
  await admin.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  await admin.getByLabel('Candidate email').fill('delivery@example.com');
  await admin.getByLabel('Assessment title').fill('Personal Interview');
  await admin.getByRole('checkbox', { name: '2. Two Sum' }).check();
  await admin.getByText('Write a custom question', { exact: true }).click();
  await admin.getByLabel('Question title', { exact: true }).fill('Add Numbers');
  const prompt = '<img src=x onerror="window.__injected=true"> Return the sum of a and b.';
  await admin.getByLabel('Problem statement', { exact: true }).fill(prompt);
  await admin.getByLabel('JavaScript function name (optional)', { exact: true }).fill('add');
  await admin
    .getByLabel('Starter code (optional)', { exact: true })
    .fill('function add(a, b) { return a + b; }');
  await admin.getByLabel('JavaScript test cases (optional JSON)', { exact: true }).fill(
    JSON.stringify([
      { arguments: [2, 3], expected: 5 },
      { arguments: [-1, 1], expected: 0 },
    ]),
  );
  await admin.getByRole('button', { name: 'Add Custom Question' }).click();
  await admin.getByRole('button', { name: 'Send to Candidate' }).click();
  await expect(
    admin.getByText('Sent 2 question(s) to delivery@example.com.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Personal Interview', { exact: true })).toBeVisible();
  await expect(page.getByLabel('JavaScript solution')).toHaveValue('// Saved two-sum draft');
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByRole('heading', { name: 'Add Numbers', exact: true })).toBeVisible();
  await expect(page.locator('.plain-question')).toHaveText(prompt);
  await expect(page.locator('.plain-question img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__injected)).toBeUndefined();
  await page.getByRole('button', { name: 'Run Test Cases' }).click();
  await expect(page.getByText('2 / 2 Passed', { exact: true })).toBeVisible();
  await page
    .getByLabel('JavaScript solution')
    .fill('function add(a, b) { return a + b; } // My draft');
  await admin.getByRole('checkbox', { name: '1. Reverse a String' }).check();
  await admin.getByLabel('Assessment title').fill('Updated Interview');
  await admin.getByRole('button', { name: 'Send to Candidate' }).click();
  await expect(page.getByText('Updated Interview', { exact: true })).toBeVisible();
  await expect(page.getByLabel('JavaScript solution')).toHaveValue(
    'function add(a, b) { return a + b; } // My draft',
  );
  await expect(page.getByText('Question 3 of 3', { exact: true })).toBeVisible();
  const other = await context.newPage();
  await candidate(other, { email: 'other-delivery@example.com' });
  await expect(other.getByText('Practice Question Bank', { exact: true })).toBeVisible();
  await expect(other.getByText('Updated Interview', { exact: true })).toHaveCount(0);
  await admin.screenshot({ path: 'test-results/admin-questions.png', fullPage: true });
  await other.close();
  await admin.close();
});

test('questions can be sent during monitoring and custom answers appear in the audit report', async ({
  page,
  request,
}) => {
  await fakeMonitoring(page);
  await candidate(page, { email: 'during-assessment@example.com' });
  await page.getByRole('button', { name: 'Begin Assessment' }).click();
  await page.getByRole('button', { name: 'Proceed & Calibrate' }).click();
  await expect(page.locator('.status-label')).toHaveText('Monitoring', { timeout: 15000 });
  const assignmentResponse = await request.post('/api/assignments', {
    data: {
      recipientEmail: 'during-assessment@example.com',
      title: 'Live Interview Questions',
      customQuestions: [
        {
          title: 'Explain Complexity',
          description: 'Describe the complexity of your chosen solution.',
        },
      ],
    },
  });
  expect(assignmentResponse.status()).toBe(201);
  const assignment = await assignmentResponse.json();
  await expect(
    page.getByRole('heading', { name: 'Explain Complexity', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'No Automated Tests' })).toBeDisabled();
  await page
    .getByLabel('JavaScript solution')
    .fill('// The solution takes O(N) time and O(1) auxiliary space.');
  await page.getByRole('button', { name: 'Submit Solution' }).click();
  await expect(page.getByText('Solution saved successfully.')).toBeVisible();
  await page.getByRole('button', { name: 'End Session' }).click();
  await expect(page.getByText('Your audit report has been saved for the admin.')).toBeVisible();
  const reports = await (await request.get('/api/reports')).json();
  const summary = reports.find(
    (report) => report.candidate.email === 'during-assessment@example.com',
  );
  const report = await (await request.get(`/api/sessions/${summary.id}/report`)).json();
  expect(report.assignmentIds).toContain(assignment.id);
  expect(report.submissions[0].assignmentId).toBe(assignment.id);
  expect(report.submissions[0].questionId).toBe(assignment.questions[0].id);
  expect(report.questions.some((question) => question.title === 'Explain Complexity')).toBe(true);
});
