// Exercise the shared JSON transport against an owned loopback HTTP server, not the demo API.
// Checks headers, empty responses, typed failures and cancellation using the actual fetch path.
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const load = require('./test-support/load-typescript.cjs')(path.resolve(__dirname, '..'));
const { requestJson } = load('src/lib/http/request.ts');
const { ApiError } = load('src/lib/http/api-error.ts');

async function main() {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/empty') { res.writeHead(204); res.end(); }
    else if (req.url === '/null-error') { res.writeHead(503); res.end('null'); }
    else if (req.url === '/conflict') { res.writeHead(409); res.end(JSON.stringify({ code: 'content_changed' })); }
    else if (req.url === '/slow') { req.on('close', () => res.end()); }
    else { res.end(JSON.stringify({ client: req.headers['x-elakar-client'], method: req.method })); }
  });
  // Let the OS select an unused local port; no fixed development-service port is claimed.
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const options = { credentials: 'omit', headers: { 'X-Elakar-Client': 'native' } };
  try {
    assert.deepEqual(await requestJson(base, { ...options, method: 'POST', body: { value: 1 } }), { client: 'native', method: 'POST' });
    assert.equal(await requestJson(base + '/empty', options), undefined);
    await assert.rejects(requestJson(base + '/conflict', options), error => error instanceof ApiError && error.status === 409 && error.code === 'content_changed');
    await assert.rejects(requestJson(base + '/null-error', options), error => error instanceof ApiError && error.status === 503 && error.code === 'service_unavailable', 'malformed error JSON must retain its HTTP status');
    // The slow fixture intentionally never replies, so abort must remain distinguishable
    // from an API/network error. Finally closes all sockets even if an assertion fails.
    const controller = new AbortController();
    const pending = requestJson(base + '/slow', { ...options, signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, error => error.name === 'AbortError', 'intentional cancellation is not a network error');
    console.log('PASS transport JSON, headers, empty response, error codes/status and cancellation');
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
