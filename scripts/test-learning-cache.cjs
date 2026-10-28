// Unit contracts for applying authoritative learning writes to the real in-memory QueryClient.
// Synthetic courses/attempts isolate revision and account races without contacting the API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./test-support/load-typescript.cjs')(root);

async function main() {
  assert.ok(fs.existsSync(path.join(root, 'src/features/learning/learning-cache.ts')), 'learning cache transitions must exist');
  const { createQueryClient } = load('src/lib/query/client.ts');
  const { SessionScope, resetSessionQueries } = load('src/lib/query/session-scope.ts');
  const { queryKeys } = load('src/lib/query/keys.ts');
  const { learningKeys, applyLessonCompletion, applyQuizAttempt, refreshChangedCourse, applyBadgePayment } = load('src/features/learning/learning-cache.ts');
  const client = createQueryClient();
  const scope = new SessionScope();
  const original = scope.generation;
  // Every transition carries its initiating owner so a later account/revision cannot be updated
  // by an earlier response. Separate keys below represent another signed-in account.
  const owner = { generation: original, providerId: 'one', isCurrentSession: () => scope.isCurrent(original) };
  const keys = learningKeys(owner);
  const courseKey = keys.course('fundamental');
  const pendingKey = keys.pending;
  const course = { id: 'electrician', revision: 'r1', schemaVersion: 2, badge: 'fundamental', completed: 1, lessonCount: 2, lessons: [{ id: 'one' }, { id: 'two' }], quizzes: [{ id: 'first', lessonIds: ['one'], questions: [] }, { id: 'last', lessonIds: ['two'], questions: [] }], passedQuizIds: [], questions: [] };
  const attempt = { id: 'a1', badge: 'fundamental', score: 0, total: 5, passed: false, paid: false, priceBdt: 99, quizId: 'first', qualifiesBadge: false };
  try {
    client.setQueryData(courseKey, course);
    client.setQueryData(pendingKey, []);
    client.setQueryData(learningKeys({ generation: 7, providerId: 'other' }).course('fundamental'), { ...course, completed: 0 });
    await applyLessonCompletion(client, owner, course, { completed: 2 });
    assert.equal(client.getQueryData(courseKey).completed, 2, 'authoritative lesson response updates matching progress');
    client.setQueryData(courseKey, { ...course, revision: 'r2' });
    await applyLessonCompletion(client, owner, course, { completed: 2 });
    assert.equal(client.getQueryData(courseKey).completed, 1, 'old revision cannot overwrite a refreshed publication');
    for (const passed of [false, true]) {
      client.setQueryData(courseKey, course);
      client.setQueryData(pendingKey, []);
      await applyQuizAttempt(client, owner, { ...attempt, passed });
      assert.equal(client.getQueryData(keys.attempt('a1')).passed, passed, 'confirmed attempt is cached for either grade');
      assert.equal(client.getQueryState(courseKey).isInvalidated, true, 'either grade invalidates authoritative progress');
      assert.equal(client.getQueryState(pendingKey).isInvalidated, true, 'either grade refreshes qualifying award recovery');
    }
    // Cancel an in-flight pre-grade read so its older progress cannot overwrite invalidation.
    let releaseCourse;
    const beforeGrade = client.fetchQuery({ queryKey: courseKey, queryFn: () => new Promise(resolve => { releaseCourse = resolve; }) }).catch(() => undefined);
    await applyQuizAttempt(client, owner, attempt);
    releaseCourse({ ...course, completed: 2 });
    await beforeGrade;
    assert.equal(client.getQueryData(courseKey).completed, 1, 'pre-grade course reads cannot overwrite invalidated progress');
    client.setQueryData(courseKey, course);
    let reads = 0;
    await client.fetchQuery({ queryKey: courseKey, staleTime: Infinity, queryFn: async () => { reads++; return course; } });
    await refreshChangedCourse(client, owner, 'fundamental');
    await client.fetchQuery({ queryKey: courseKey, staleTime: Infinity, queryFn: async () => { reads++; return { ...course, revision: 'r3', completed: 0 }; } });
    assert.equal(reads, 1, 'content change forces a fresh publication read');
    assert.equal(client.getQueryData(courseKey).revision, 'r3');
    assert.equal(client.getQueryState(learningKeys({ generation: 7, providerId: 'other' }).course('fundamental')).isInvalidated, false, 'learning writes do not invalidate another provider');

    // A confirmed payment updates the owned private caches and invalidates public ranking.
    client.setQueryData(keys.attempt('a1'), { ...attempt, passed: true, qualifiesBadge: true });
    client.setQueryData(pendingKey, [{ ...attempt, passed: true, qualifiesBadge: true }]);
    const publicKey = ['public', 'providers', 'Electrician', 1, 2];
    client.setQueryData(publicKey, { items: [] });
    const profile = { id: 'one', badges: ['fundamental'] };
    await applyBadgePayment(client, owner, { ...attempt, passed: true, qualifiesBadge: true }, profile);
    assert.equal(client.getQueryData(keys.attempt('a1')).paid, true, 'confirmed payment updates owned attempt');
    assert.deepEqual(client.getQueryData(pendingKey), [], 'confirmed payment removes the recoverable payment');
    assert.deepEqual(client.getQueryData(queryKeys.providerSession(original)), profile, 'payment profile has one cache owner');
    assert.equal(client.getQueryState(publicKey).isInvalidated, true, 'awarded badge invalidates discovery ranking');

    // Sign out while transitions are pending, then repeat with the old owner after a new login.
    // Neither path may repopulate private data or overwrite the newer session profile.
    const lateTransitions = [
      applyLessonCompletion(client, owner, course, { completed: 2 }),
      applyQuizAttempt(client, owner, attempt),
      applyBadgePayment(client, owner, attempt, profile),
    ];
    scope.advance();
    await resetSessionQueries(client, 'provider');
    await Promise.all(lateTransitions);
    const newProfile = { id: 'two', badges: [] };
    client.setQueryData(queryKeys.providerSession(scope.generation), newProfile);
    await applyLessonCompletion(client, owner, course, { completed: 2 });
    await applyQuizAttempt(client, owner, attempt);
    await refreshChangedCourse(client, owner, 'fundamental');
    await applyBadgePayment(client, owner, attempt, profile);
    assert.equal(client.getQueryData(courseKey), undefined, 'late lesson completion cannot recreate removed course');
    assert.equal(client.getQueryData(keys.attempt('a1')), undefined, 'late quiz/payment cannot recreate private attempt');
    assert.equal(client.getQueryData(queryKeys.providerSession(original)), undefined, 'late payment cannot restore old session');
    assert.deepEqual(client.getQueryData(queryKeys.providerSession(scope.generation)), newProfile);
    console.log('PASS learning progress, grades, publication, payment and late-session cache transitions');
  } finally { client.clear(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
