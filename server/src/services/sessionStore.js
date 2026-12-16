import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DEFAULT_RULES, INITIAL_METRICS } from '../../../shared/proctoring.js';
import { QUESTIONS } from '../../../shared/questions.js';

// A deliberately small repository. Replace this class to switch to a database.
// Writes are serialized and atomically renamed so requests cannot corrupt the file.
export class SessionStore extends EventEmitter {
  constructor(file) {
    super();
    // Assignment listeners are scoped to connected candidates and removed on disconnect.
    this.setMaxListeners(0);
    this.file = file;
    this.sessions = new Map();
    this.assignments = new Map();
    this.pending = Promise.resolve();
  }

  async init() {
    try {
      const data = JSON.parse(await readFile(this.file, 'utf8'));
      // Keep existing reports from the original session-array storage format.
      const sessions = Array.isArray(data) ? data : data.sessions;
      for (const assignment of data.assignments || [])
        this.assignments.set(assignment.id, assignment);
      for (const session of sessions) {
        // A server restart cannot restore a browser's live media session.
        if (['monitoring', 'calibrating'].includes(session.status)) session.status = 'interrupted';
        this.sessions.set(session.id, session);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }

  list() {
    return [...this.sessions.values()].reverse().map(publicSession);
  }
  listReports() {
    return [...this.sessions.values()]
      .reverse()
      .filter((session) => ['completed', 'suspended'].includes(session.status))
      .map((session) => ({
        id: session.id,
        candidate: session.candidate,
        status: session.status,
        elapsedSeconds: session.elapsedSeconds,
        incidentCount: session.incidents.length,
        reportPublishedAt: session.reportPublishedAt || session.updatedAt || session.createdAt,
      }));
  }
  get(id) {
    return this.sessions.get(id);
  }
  assignmentFor(email) {
    return (
      [...this.assignments.values()].findLast(
        (item) => item.recipientEmail === email.trim().toLowerCase(),
      ) || null
    );
  }
  listAssignments() {
    return [...this.assignments.values()]
      .reverse()
      .map(({ id, recipientEmail, title, questions, createdAt }) => ({
        id,
        recipientEmail,
        title,
        questionCount: questions.length,
        createdAt,
      }));
  }
  async assignQuestions({ recipientEmail, title, bankQuestionIds, customQuestions }) {
    const bank = [...new Set(bankQuestionIds)].map((id) =>
      structuredClone(QUESTIONS.find((question) => question.id === id)),
    );
    const custom = customQuestions.map((question) => ({
      id: `custom-${question.id || randomUUID()}`,
      title: question.title,
      description: question.description,
      constraints: question.constraints,
      contentFormat: 'text',
      functionName: question.functionName || null,
      starters: {
        javascript: question.functionName
          ? `function ${question.functionName}(...args) {\n  // Write your solution here\n}`
          : '// Write your solution here',
        python: '# Write your solution here',
        cpp: '// Write your solution here',
        java: '// Write your solution here',
        ...question.starters,
      },
      arguments: question.cases.map((test) => test.arguments),
      tests: question.cases.map((test) => ({
        input: JSON.stringify(test.arguments),
        expected: JSON.stringify(test.expected),
      })),
    }));
    const assignment = {
      id: randomUUID(),
      recipientEmail,
      title,
      questions: [...bank, ...custom],
      createdAt: new Date().toISOString(),
    };
    this.assignments.set(assignment.id, assignment);
    try {
      await this.persist();
    } catch (error) {
      this.assignments.delete(assignment.id);
      throw error;
    }
    this.emit('assignment', assignment);
    return assignment;
  }
  recordAssignment(session, assignment) {
    if (!assignment) return;
    session.assignmentIds = [...new Set([...(session.assignmentIds || []), assignment.id])];
    session.questions = [
      ...new Map(
        [...(session.questions || []), ...assignment.questions].map((question) => [
          question.id,
          question,
        ]),
      ).values(),
    ];
  }

  async create(candidate) {
    const assignment = this.assignmentFor(candidate.email);
    const session = {
      id: randomUUID(),
      writeToken: randomUUID(),
      candidate,
      createdAt: new Date().toISOString(),
      startedAt: null,
      status: 'idle',
      suspicion: 0,
      peakSuspicion: 0,
      elapsedSeconds: 0,
      metrics: { ...INITIAL_METRICS },
      rules: { ...DEFAULT_RULES },
      incidents: [],
      submissions: [],
      reportPublishedAt: null,
      assignmentIds: assignment ? [assignment.id] : [],
      questions: structuredClone(assignment?.questions || QUESTIONS),
    };
    this.sessions.set(session.id, session);
    await this.persist();
    return session;
  }

  async save(session) {
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return publicSession(session);
  }

  persist() {
    const snapshot = JSON.stringify(
      { sessions: [...this.sessions.values()], assignments: [...this.assignments.values()] },
      null,
      2,
    );
    const write = async () => {
      await mkdir(dirname(this.file), { recursive: true });
      await writeFile(`${this.file}.tmp`, snapshot, { mode: 0o600 });
      await rename(`${this.file}.tmp`, this.file);
    };
    const next = this.pending.then(write);
    this.pending = next.catch(() => {});
    return next;
  }
}

export function publicSession(session) {
  const { writeToken: _secret, ...data } = session;
  return structuredClone(data);
}
