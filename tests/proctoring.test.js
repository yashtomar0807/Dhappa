import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS } from '../shared/questions.js';
import { evaluateCode } from '../client/src/services/evaluateCode.js';
import { integrityRating, ruleForIncident } from '../shared/proctoring.js';
import { ObjectDetector } from '../client/src/services/monitoring/objectDetector.js';

test('all original JavaScript starters actually pass their example cases', async () => {
  for (const question of QUESTIONS) {
    const results = await evaluateCode({ code: question.starters.javascript, question });
    assert.equal(results.filter((result) => result.passed).length, 3, question.title);
  }
});
test('wrong solutions fail instead of always reporting success', async () => {
  const results = await evaluateCode({
    code: 'function reverseString(s) { return s; }',
    question: QUESTIONS[0],
  });
  assert.equal(results.filter((result) => result.passed).length, 1);
  await assert.rejects(
    () => evaluateCode({ code: 'invalid syntax!', question: QUESTIONS[0] }),
    SyntaxError,
  );
  await assert.rejects(
    () => evaluateCode({ code: 'const x = 1', question: QUESTIONS[0] }),
    /Define a function/,
  );
});
test('rules cover real detector and simulated incident labels', () => {
  for (const title of [
    'Forbidden Object Detected',
    'Reference Material Detected',
    'Forbidden Phone Detected',
  ])
    assert.equal(ruleForIncident(title), 'objects');
  assert.equal(ruleForIncident('Acoustic Noise Spike'), 'audio');
  assert.equal(ruleForIncident('Window Tab Switch'), 'focus');
  assert.equal(ruleForIncident('Gaze Deviation Detected'), 'gaze');
  assert.equal(ruleForIncident('Multiple Faces Detected'), null);
  assert.equal(integrityRating(100).score, 0);
  assert.equal(integrityRating(30).level, 'warning');
});
test('object detection preserves confidence filtering and forbidden-object alerts', () => {
  const detector = new ObjectDetector(),
    incidents = [];
  detector.processPredictions(
    [
      { class: 'cell phone', score: 0.9 },
      { class: 'book', score: 0.8 },
      { class: 'person', score: 0.7 },
      { class: 'person', score: 0.2 },
      { class: 'laptop', score: 0.9 },
    ],
    (...args) => incidents.push(args),
  );
  assert.equal(detector.state.personCount, 1);
  assert.equal(detector.state.forbiddenObjects.length, 2);
  assert.deepEqual(
    incidents.map((item) => item[2]),
    ['high', 'medium'],
  );
});
