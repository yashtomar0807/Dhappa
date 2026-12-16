# AegisProctor AI

For the hosted Vercel frontend and free Render backend, see [deployment setup](docs/deployment.md). Hosted demos require a shared access code and use header-authenticated question streaming. The free Render filesystem can reset saved data on restarts or redeploys.

React + Node.js migration of the original AegisProctor/Dhappa project. The candidate's browser performs face, gaze, object, audio, focus, and clipboard checks locally. The admin can send selected or custom questions to a candidate, and view, download, and print saved audit reports. Camera, microphone, and screen streams never leave the candidate's device.

## Run locally

Use Node.js **22.12 or newer**.

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. One command starts React/Vite and the Express API. Vite proxies `/api` to port 3001. No database setup or API keys are required.

To run the built application:

```bash
npm run build
npm start
```

Open **http://127.0.0.1:3001**. Express serves both the built React application and the API. Optional configuration is documented in [.env.example](.env.example); defaults work without a `.env` file. Changing the API port also requires updating [client/vite.config.js](client/vite.config.js).

## Candidate and admin flows

1. As admin, use **Send Questions** to enter the candidate's email and an assessment title. Select bank questions and/or expand **Write a custom question**. Add each custom question before selecting **Send to Candidate**. This delivers inside the app; it does not send an email.
2. Choose **Join as Candidate** with the same email. Assigned questions appear automatically, including assignments sent while the candidate already has the assessment open. An unassigned candidate can use the default bank for practice. JavaScript examples can be tested before monitoring begins.
3. Choose **Begin Assessment**, grant the browser permissions, and choose **Proceed & Calibrate**. Look straight at the camera during calibration. AI models download on the first session.
4. Complete the coding assessment. Local detection records incidents and updates the suspicion score without streaming media or sending periodic telemetry to the server. Code is saved when **Submit Solution** is selected.
5. Choose **End Session**. The browser releases the camera, microphone, and screen capture, then uploads one JSON audit report. Automatic suspension also saves the report. A failed report save displays a **Retry Report Save** action.
6. Choose **Enter Admin Dashboard** to see finished assessment reports. **Refresh Reports** retrieves newly saved reports; **View Audit Report** opens the findings with JSON download and Print/Save options. Active assessments do not appear in this list. Admin access never starts camera, microphone, screen capture, or AI monitoring.

There is no live video transmission, peer connection, media signaling server, or recurring telemetry upload. A candidate-only Server-Sent Events connection carries assignment IDs when an admin sends questions; the browser then fetches that question set. No media, metrics, or incidents are sent through this connection. Report lists contain compact summaries; report details are fetched only when opened.

Camera/microphone/screen access requires a supported browser and a secure context such as `127.0.0.1`, `localhost`, or HTTPS. Browser permission prompts and fullscreen entry remain under the user's control. Screen sharing is checked locally and its termination is monitored; screen contents are neither analyzed nor uploaded.

## Project structure

```text
client/
  src/
    App.jsx                         Role selection and composition
    components/
      CandidateWorkspace.jsx        Candidate assessment and local camera
      AdminReports.jsx              Admin question sending and audit report list
      QuestionAssignmentForm.jsx    Recipient, bank selection, custom authoring
      Assessment.jsx                Questions, language editors, test output
      CameraPanel.jsx               Local preview, overlay, waveform, snapshots
      ReportModal.jsx               Report display, JSON export, printing
      Header.jsx, SessionModals.jsx  Candidate controls and permission/calibration UI
    hooks/
      useProctoring.js               Local monitoring and final report publication
      useNotifications.js           Toast notifications and timer cleanup
      useAssignedQuestions.js       Candidate question retrieval and update notices
    services/
      api.js                        HTTP requests in one place
      preflight.js                  Permission/environment checks
      codeRunner.js                 Worker lifecycle and execution timeout
      evaluateCode.js               JavaScript example-case comparison
      monitoring/                   FaceDetector, ObjectDetector, AudioMonitor
    workers/codeRunner.js           Code execution outside the UI thread
    styles/base.css                 Original design tokens and panel styles
    styles/app.css                  React screens, mobile layout, printing
    utils/                          Formatting, downloads, notification sound
  vite.config.js                    React build and local API proxy
server/
  src/
    index.js                        Startup and optional environment configuration
    app.js                          Express composition and built-client hosting
    routes/sessions.js              Validated session, submission, and report API
    routes/assignments.js           Assignment validation and text-only updates
    services/sessionStore.js        Atomic session and assignment persistence
    middleware/errors.js           Consistent JSON errors
  data/sessions.json                Generated local storage (gitignored)
  test/                             API and persistence tests
shared/
  questions.js                      Problems, starters, and example cases
  proctoring.js                     Default rules, thresholds, scoring policy
tests/                              Browser flows and code/detector tests
legacy/                             Exact pre-migration source for reference
```

## Where to make changes

| Change                                            | File or folder                                 |
| ------------------------------------------------- | ---------------------------------------------- |
| Questions, starters, examples                     | `shared/questions.js`                          |
| Default rules, suspicion weights, verdict wording | `shared/proctoring.js`                         |
| Calibration, local checks, cleanup, report upload | `client/src/hooks/useProctoring.js`            |
| AI models and detection thresholds                | `client/src/services/monitoring/`              |
| Candidate layout                                  | `client/src/components/CandidateWorkspace.jsx` |
| Admin question sending and report list            | `client/src/components/AdminReports.jsx`       |
| Report contents and appearance                    | `client/src/components/ReportModal.jsx`        |
| Styling                                           | `client/src/styles/`                           |
| API validation                                    | `server/src/routes/sessions.js`                |
| Replace JSON storage with a database              | `server/src/services/sessionStore.js`          |

React owns the interface. Detector classes own inference and canvas drawing. `useProctoring` owns the candidate's media streams, timers, local incident history, and final report saving. Only the candidate workspace mounts this hook. AI dependencies load when monitoring starts; they are not initialized for admins. Default monitoring rules are configured in `shared/proctoring.js` rather than through admin controls during an assessment.

## Question assignments

Questions are addressed to a candidate email (case-insensitive). **Send to Candidate** saves a new question set, notifies matching open assessment views, and makes the set available when that candidate joins later. Other candidates keep their own questions. **Refresh Questions** retrieves the latest set if a connection is interrupted. A new assignment replaces the displayed set; editor drafts are retained by question ID/language. Unchanged custom questions keep their IDs when resent from the same admin form.

Custom questions use a title and a plain-text problem statement, with optional constraints and starter code for each editor language. To run JavaScript examples, provide a function name and JSON cases:

```json
[{ "arguments": [2, 3], "expected": 5 }]
```

Each case supplies the positional function arguments and expected JSON result. Custom questions without test cases can still be edited and submitted; the app labels automated tests as unavailable. Prompts are rendered as text so admin-written markup cannot execute in the candidate view.

Submissions identify their assigned question set. The API checks its recipient and question membership; reports preserve question snapshots and assignment IDs alongside submitted code. An earlier assignment remains valid for a submission already in progress when a new set arrives.

## API and persistence

All API payloads are JSON. Creation returns a private `writeToken`; session start, submissions, and final report writes require `Authorization: Bearer <writeToken>`. Read responses omit that token. Assignment management follows the existing local admin/demo trust model. Report input validation accepts structured audit fields and rejects extra fields such as media payloads.

| Method     | Path                               | Purpose                                         |
| ---------- | ---------------------------------- | ----------------------------------------------- |
| GET        | `/api/health`                      | Health check                                    |
| GET / POST | `/api/assignments`                 | List assignment summaries / send a question set |
| GET        | `/api/assignments/current?email=…` | Retrieve a candidate's latest questions         |
| GET        | `/api/assignments/events?email=…`  | Receive assignment-ID notices only              |
| GET        | `/api/questions`                   | Assessment question bank                        |
| GET / POST | `/api/sessions`                    | Inspect/create session records                  |
| GET        | `/api/sessions/:id`                | Inspect a session record                        |
| POST       | `/api/sessions/:id/start`          | Record the start once calibration succeeds      |
| POST       | `/api/sessions/:id/submissions`    | Save an explicit code submission                |
| POST       | `/api/sessions/:id/report`         | Save the completed/suspended audit report       |
| GET        | `/api/reports`                     | List compact summaries of finished assessments  |
| GET        | `/api/sessions/:id/report`         | Retrieve a finished report                      |

The final report contains status, timing, current/peak suspicion, rule configuration, aggregate metrics, and incidents. Media is excluded. Submitted code is stored separately and included in report downloads. Report retries replace the same session's report rather than creating duplicate sessions or incidents.

Storage uses serialized atomic file writes for sessions and assignments. The reader also accepts the earlier session-array format, preserving existing reports. Server restarts mark active sessions `interrupted`. Reloading or abruptly closing a candidate tab does not resume its media session or preserve its unsaved local findings/drafts; end the session and wait for the report-save message before leaving. Closing through the application's **Leave** button ends an active assessment and waits for the save.

## Detection and coding behavior

- The existing face landmarks, gaze calibration, missing/multiple-face checks, phone/book detection, and acoustic analysis remain browser-based.
- High/medium/low incidents add 25/15/5 to suspicion. Suspicion decays while monitoring. A score of 100 or three distinct tab/window departures suspends the assessment. Blur and visibility events are deduplicated.
- Paste/keystroke telemetry, editor context-menu guarding, question/language switching, camera selection, local snapshot downloads, and printable reports remain available.
- JavaScript runs against example cases in a disposable Worker with a two-second timeout. Python, C++, and Java retain editing/submission support; their examples are labeled **not executed**. Add an isolated compiler service to run those languages. Candidate code never executes in the Node server.
- The previous hardcoded biometric match and unsupported encrypted/signed-report claims were removed. Reports describe automated signals that require human review. Window-size developer-tools detection is advisory because sidebars can also trigger it.

## Scope

This is a local development/demo application. The role selector is not authentication; report reads and question assignment are intended for a trusted local environment. Recipient-email matching routes questions but does not prove identity. The API binds to loopback by default. Authenticated roles, access controls, HTTPS, retention policies, and durable database storage are needed before network exposure. Candidate-reported data and browser test results are not tamper-proof grading or security evidence.

Names, emails, question assignments, report data, and submitted source are stored as plaintext JSON in `server/data/`. Raw video, audio, and screen recordings are never sent or saved. AI assets download from the existing MediaPipe/TensorFlow public hosts, and fonts load from Google Fonts; internet access is needed for those assets.

## Checks

```bash
npm run lint
npm run format:check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run check` runs lint, API/unit tests, and a production build. Browser tests use the built app on port 3002 with a separate temporary data file; rebuild after frontend edits. Tests cover local-only candidate tracking, absence of background uploads, report saving/retry, suspension/media cleanup, admin access without media permissions, targeted question delivery, safe custom prompts/tests, draft retention, assignment-linked answers, report exports, editor behavior, and mobile layout. Inference and media are deterministic substitutes in lifecycle tests; actual hardware calibration and model accuracy still require checks on target devices.
