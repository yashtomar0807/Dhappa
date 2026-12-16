import { Router } from 'express';
import { z } from 'zod';
import { QUESTIONS } from '../../../shared/questions.js';

export const recipientEmail = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());
const languageStarters = z
  .object({
    javascript: z.string().max(100000).optional(),
    python: z.string().max(100000).optional(),
    cpp: z.string().max(100000).optional(),
    java: z.string().max(100000).optional(),
  })
  .strict();
const customQuestion = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(20000),
    constraints: z.string().max(5000).default(''),
    starters: languageStarters.default({}),
    functionName: z
      .string()
      .regex(/^[$A-Z_a-z][$\w]*$/)
      .optional(),
    cases: z
      .array(
        z
          .object({ arguments: z.array(z.unknown()).max(20), expected: z.unknown() })
          .strict()
          .refine((value) => Object.hasOwn(value, 'expected'), 'Each case needs an expected value'),
      )
      .max(20)
      .default([]),
  })
  .strict()
  .refine(
    (question) => !question.cases.length || question.functionName,
    'Provide a function name to run test cases',
  );
const assignmentSchema = z
  .object({
    recipientEmail,
    title: z.string().trim().min(1).max(200),
    bankQuestionIds: z
      .array(z.enum(QUESTIONS.map((question) => question.id)))
      .max(20)
      .default([]),
    customQuestions: z.array(customQuestion).max(20).default([]),
  })
  .strict()
  .refine(
    (data) => data.bankQuestionIds.length + data.customQuestions.length > 0,
    'Select or write at least one question',
  );

export function assignmentRoutes(store) {
  const router = Router();
  router.get('/', (_req, res) => res.json(store.listAssignments()));
  router.post('/', async (req, res) => {
    const assignment = await store.assignQuestions(assignmentSchema.parse(req.body));
    res.status(201).json(assignment);
  });
  router.get('/current', (req, res) => {
    const email = recipientEmail.parse(req.query.email);
    const assignment = store.assignmentFor(email);
    res.json({ assignment, questions: assignment?.questions || QUESTIONS });
  });
  // Only assignment IDs are pushed. No media, metrics, or incident data travels here.
  router.get('/events', (req, res) => {
    const email = recipientEmail.parse(req.query.email);
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    const send = (assignment) => {
      if (!res.destroyed && (!assignment || assignment.recipientEmail === email))
        res.write(`event: questions\ndata: ${JSON.stringify({ id: assignment?.id || null })}\n\n`);
    };
    store.on('assignment', send);
    send(store.assignmentFor(email));
    const heartbeat = setInterval(() => {
      if (!res.destroyed) res.write(': keep-alive\n\n');
    }, 20000);
    res.on('close', () => {
      clearInterval(heartbeat);
      store.off('assignment', send);
    });
  });
  return router;
}
