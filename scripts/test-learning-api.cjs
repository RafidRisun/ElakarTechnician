// Unit-test learning request construction with an injected API recorder. No HTTP calls,
// account writes or curriculum answer keys are needed to verify routes and revision guards.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

async function main() {
  assert.ok(fs.existsSync(path.join(root, 'src/features/learning/learning-api.ts')), 'named learning API must exist');
  const calls = [];
  const response = { completed: 1 };
  const load = require('./test-support/load-typescript.cjs')(root, { '@/lib/api': { api: async (url, options) => { calls.push({ url, options }); return response; } } });
  const { getCourse, completeLesson, submitQuizGroup, getAttempt, getPendingBadges, payDemo } = load('src/features/learning/learning-api.ts');
  const { ApiError } = load('src/lib/http/api-error.ts');
  const course = { schemaVersion: 2, revision: 'new/revision', badge: 'fundamental', completed: 1, lessonCount: 2, lessons: [{ id: 'one' }, { id: 'two' }], quizzes: [{ id: 'server group', lessonIds: ['one'], questions: [] }, { id: 'last', lessonIds: ['two'], questions: [] }], passedQuizIds: [], questions: [] };
  const signal = new AbortController().signal;
  assert.equal(await getCourse('fundamental', signal), response);
  assert.deepEqual(calls.pop(), { url: '/courses/fundamental', options: { signal } });
  await completeLesson(course, 0, signal);
  assert.deepEqual(calls.pop(), { url: '/courses/fundamental/lessons/0?revision=new%2Frevision', options: { method: 'POST', signal } });
  await submitQuizGroup(course, [1, 2], signal);
  assert.deepEqual(calls.pop(), { url: '/courses/fundamental/quizzes/server%20group', options: { method: 'POST', signal, body: { answers: [1, 2], revision: 'new/revision' } } });
  await assert.rejects(submitQuizGroup({ ...course, completed: 0 }, [1], signal), error => error instanceof ApiError && error.code === 'review_lessons', 'URL cannot skip the authoritative review boundary');
  assert.equal(calls.length, 0);
  // Legacy courses retain their original whole-course endpoints without schema-2 revisions.
  const legacy = { ...course, schemaVersion: 1, quizzes: undefined, completed: 2 };
  await completeLesson(legacy, 1, signal);
  assert.equal(calls.pop().url, '/courses/fundamental/lessons/1', 'legacy review endpoint omits schema2 revision');
  await submitQuizGroup(legacy, [0], signal);
  assert.deepEqual(calls.pop(), { url: '/courses/fundamental/quiz', options: { method: 'POST', signal, body: { answers: [0] } } });
  await getAttempt('attempt/id', signal);
  assert.equal(calls.pop().url, '/attempts/attempt%2Fid');
  await getPendingBadges(signal);
  assert.equal(calls.pop().url, '/me/pending-badges');
  await payDemo('attempt/id', signal);
  assert.deepEqual(calls.pop(), { url: '/attempts/attempt%2Fid/pay-demo', options: { method: 'POST', body: { confirmSimulation: true }, signal } });
  console.log('PASS learning revision, ordered quiz, legacy compatibility, cancellation and payment requests');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
