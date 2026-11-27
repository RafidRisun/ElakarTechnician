// Supply controlled React Query/session snapshots to the course hook without mounting UI.
// Distinguish usable cached content during a temporary refresh failure from authoritative
// withdrawal; this does not verify rendering or live network behavior.
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const course = { id: 'published-course', revision: 'r1', badge: 'fundamental', completed: 0, lessonCount: 1, lessons: [{ id: 'one' }], questions: [] };
let snapshot = { data: course, isPending: false, error: null, refetch: async () => {} };
let invalidated = false;
const load = require('./test-support/load-typescript.cjs')(root, {
  '@tanstack/react-query': { useQuery: () => snapshot, useQueryClient: () => ({ getQueryState: () => ({ isInvalidated: invalidated }) }) },
  'expo-router': { useIsFocused: () => true },
  '@/features/auth/provider-session': { useProviderSession: () => ({ profile: { id: 'one' }, generation: 1, isCurrentSession: () => true }) },
  './learning-api': {},
});
const { ApiError } = load('src/lib/http/api-error.ts');
const { useCourse } = load('src/features/learning/use-course.ts');
assert.equal(useCourse('fundamental').course, course, 'confirmed course remains available during a stale refresh');
invalidated = true;
assert.equal(useCourse('fundamental').progressUnconfirmed, true, 'a recorded grade invalidates the old next step until progress is reloaded');
invalidated = false;
snapshot = { ...snapshot, error: new ApiError('service_unavailable', 503) };
assert.equal(useCourse('fundamental').course, course, 'temporary refresh failure keeps readable course data');
assert.equal(useCourse('fundamental').loading, false, 'background failure never returns a full-page loading state');
assert.equal(useCourse('fundamental').error, 'service_unavailable', 'refresh error stays distinguishable from cached success');
snapshot = { ...snapshot, error: new ApiError('content_not_ready', 404) };
assert.equal(useCourse('fundamental').course, null, 'withdrawn publication cannot leave a usable stale course');
assert.equal(useCourse('fundamental').error, 'content_not_ready');
assert.equal(useCourse('arbitrary').error, 'not_found', 'unknown badge route remains invalid');
console.log('PASS learning cached-content and authoritative unpublication states');
