// Exercise the app's real in-memory QueryClient with local values/promises, not HTTP fixtures.
// Verify discovery reuse, bounded read retries and private-cache isolation across accounts.
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./test-support/load-typescript.cjs')(root);

async function main() {
  assert.equal(require('node:fs').existsSync(path.join(root, 'src/lib/query/client.ts')), true, 'application query/cache policy must exist');
  const { createQueryClient, retryRead } = load('src/lib/query/client.ts');
  const { SessionScope, resetSessionQueries } = load('src/lib/query/session-scope.ts');
  const { queryKeys } = load('src/lib/query/keys.ts');
  const { ApiError } = load('src/lib/http/api-error.ts');
  const client = createQueryClient();
  try {
    let calls = 0;
    const options = { queryKey: queryKeys.providers('Electrician', { latitude: 23.81, longitude: 90.41 }), staleTime: 30000, queryFn: async () => ++calls };
    assert.equal(await client.fetchQuery(options), 1);
    assert.equal(await client.fetchQuery(options), 1, 'fresh discovery data is reused');
    await client.invalidateQueries({ queryKey: ['public', 'providers'] });
    assert.equal(await client.fetchQuery(options), 2, 'a confirmed change invalidates cached discovery');
    const differentPin = { ...options, queryKey: queryKeys.providers('Electrician', { latitude: 23.810001, longitude: 90.41 }) };
    assert.equal(await client.fetchQuery(differentPin), 3, 'even a small selected-location change has its own search');

    // Invalid/auth/conflict reads must not retry; writes must never queue or replay implicitly.
    for (const status of [400, 401, 403, 404, 409, 429]) assert.equal(retryRead(0, new ApiError('error', status)), false);
    assert.equal(retryRead(0, new ApiError('network_error')), true);
    assert.equal(retryRead(1, new ApiError('network_error')), false, 'read retries are bounded');
    assert.equal(retryRead(0, new ApiError('service_unavailable', 503)), true);
    assert.equal(client.getDefaultOptions().mutations.retry, false, 'writes cannot replay after failure');
    assert.equal(client.getDefaultOptions().mutations.networkMode, 'always', 'writes fail immediately instead of queueing offline');

    // Hold an old private read across a generation change to prove its late result cannot
    // restore removed data, while separate admin/public caches remain usable.
    const scope = new SessionScope();
    const original = scope.generation;
    const oldKey = queryKeys.providerSession(original);
    client.setQueryData(queryKeys.adminSession(0), { id: 'admin' });
    let resolveOld;
    const oldRead = client.fetchQuery({ queryKey: oldKey, queryFn: () => new Promise(resolve => { resolveOld = resolve; }) }).catch(() => undefined);
    scope.advance();
    await resetSessionQueries(client, 'provider');
    client.setQueryData(queryKeys.providerSession(scope.generation), { id: 'new-provider' });
    resolveOld({ id: 'old-provider' });
    await oldRead;
    assert.equal(scope.isCurrent(original), false, 'late actions from an old account are rejected');
    assert.equal(client.getQueryData(oldKey), undefined, 'cancelled old reads cannot repopulate removed private data');
    assert.deepEqual(client.getQueryData(queryKeys.providerSession(scope.generation)), { id: 'new-provider' });
    assert.deepEqual(client.getQueryData(queryKeys.adminSession(0)), { id: 'admin' }, 'provider expiry leaves admin session intact');
    assert.equal(client.getQueryData(options.queryKey), 2, 'public data survives account transitions');
    console.log('PASS query cache reuse, invalidation, exact locations, retry policy and account isolation');
  } finally { client.clear(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
