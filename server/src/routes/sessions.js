import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { QUESTIONS } from '../../../shared/questions.js';
import { integrityRating } from '../../../shared/proctoring.js';
import { httpError } from '../middleware/errors.js';
import { publicSession } from '../services/sessionStore.js';

const candidateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
});
const ruleSchema = z
  .object({
    gaze: z.boolean(),
    objects: z.boolean(),
    audio: z.boolean(),
    focus: z.boolean(),
    gazeThreshold: z.number().min(15).max(60),
  })
  .strict();
const metricsSchema = z
  .object({
    gaze: z.number().finite().min(0).max(100),
    gazeStatus: z.enum(['secure', 'warning', 'critical']),
    gazeX: z.number().finite(),
    gazeY: z.number().finite(),
    objects: z.string().max(200),
    objectStatus: z.enum(['secure', 'warning', 'critical']),
    audio: z.number().min(0).max(100),
    facePresent: z.boolean(),
    multipleFaces: z.boolean(),
    fps: z.number().min(0),
    focused: z.boolean(),
    pastes: z.number().int().nonnegative(),
    keystrokes: z.number().int().nonnegative(),
    tabSwitches: z.number().int().nonnegative(),
  })
  .strict();
const incidentSchema = z
  .object({
    id: z.string().uuid(),
    time: z.string().datetime(),
    title: z.string().min(1).max(120),
    description: z.string().max(1000),
    severity: z.enum(['low', 'medium', 'high']),
  })
  .strict();
const reportSchema = z
  .object({
    status: z.enum(['suspended', 'completed']),
    peakSuspicion: z.number().min(0).max(100),
    rules: ruleSchema,
    suspicion: z.number().min(0).max(100),
    elapsedSeconds: z.number().int().nonnegative(),
    startedAt: z.string().datetime().nullable(),
    metrics: metricsSchema,
    incidents: z.array(incidentSchema).max(3000),
  })
  .strict();
const submissionSchema = z
  .object({
    questionId: z.string(),
    language: z.enum(['javascript', 'python', 'cpp', 'java']),
    code: z.string().trim().min(1).max(100000),
    assignmentId: z.string().uuid().optional(),
  })
  .strict();

export function sessionRoutes(store) {
  const router = Router();
  router.get('/', (_req, res) => res.json(store.list()));
  router.post('/', async (req, res) => {
    const session = await store.create(candidateSchema.parse(req.body));
    res.status(201).json(session);
  });
  router.use('/:id', (req, _res, next) => {
    req.session = store.get(req.params.id);
    if (!req.session) throw httpError(404, 'Session not found');
    next();
  });
  const requireOwner = (req, _res, next) => {
    if (req.headers.authorization !== `Bearer ${req.session.writeToken}`)
      throw httpError(403, 'Session write token required');
    next();
  };
  router.get('/:id', (req, res) => res.json(publicSession(req.session)));
  router.post('/:id/start', requireOwner, async (req, res) => {
    const { startedAt } = z.object({ startedAt: z.string().datetime() }).strict().parse(req.body);
    if (!['idle', 'monitoring'].includes(req.session.status))
      throw httpError(409, 'Create a new assessment to start again');
    Object.assign(req.session, { status: 'monitoring', startedAt });
    res.json(await store.save(req.session));
  });
  router.post('/:id/report', requireOwner, async (req, res) => {
    const report = reportSchema.parse(req.body);
    if (report.suspicion >= 100 || report.metrics.tabSwitches >= 3) report.status = 'suspended';
    // Only structured audit data is accepted. Media never enters this endpoint.
    const incidents = [...new Map(report.incidents.map((item) => [item.id, item])).values()];
    store.recordAssignment(req.session, store.assignmentFor(req.session.candidate.email));
    Object.assign(req.session, report, {
      incidents,
      peakSuspicion: Math.max(report.peakSuspicion, report.suspicion),
      reportPublishedAt: new Date().toISOString(),
    });
    res.json(await store.save(req.session));
  });
  router.post('/:id/submissions', requireOwner, async (req, res) => {
    if (req.session.status !== 'monitoring')
      throw httpError(409, 'Start an active assessment before submitting');
    const data = submissionSchema.parse(req.body);
    const assignment = data.assignmentId
      ? store.assignments.get(data.assignmentId)
      : store.assignmentFor(req.session.candidate.email);
    if (data.assignmentId && !assignment) throw httpError(400, 'Question assignment not found');
    if (
      assignment &&
      assignment.recipientEmail !== req.session.candidate.email.trim().toLowerCase()
    )
      throw httpError(403, 'These questions are assigned to another candidate');
    const available = assignment?.questions || req.session.questions || QUESTIONS;
    const question = available.find((question) => question.id === data.questionId);
    if (!question) throw httpError(400, 'This question is not assigned to this candidate');
    store.recordAssignment(req.session, assignment);
    // Source is stored as text. Never execute candidate code in the API process.
    const submission = {
      ...data,
      questionTitle: question.title,
      id: randomUUID(),
      submittedAt: new Date().toISOString(),
    };
    req.session.submissions.push(submission);
    await store.save(req.session);
    res.status(201).json(submission);
  });
  router.get('/:id/report', (req, res) => {
    if (!['completed', 'suspended'].includes(req.session.status))
      throw httpError(409, 'The audit report is available after the assessment ends');
    res.json({
      ...publicSession(req.session),
      integrity: integrityRating(req.session.suspicion),
      generatedAt: new Date().toISOString(),
    });
  });
  return router;
}
