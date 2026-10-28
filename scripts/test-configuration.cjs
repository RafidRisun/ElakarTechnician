// Unit contract for public API-base validation. Synthetic URLs cover proxy paths and reject
// credential/query/fragment-bearing configuration without contacting any network endpoint.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./test-support/load-typescript.cjs')(root);
assert.ok(fs.existsSync(path.join(root, 'src/lib/http/configuration.ts')), 'API configuration validation must exist');
const { validateApiUrl } = load('src/lib/http/configuration.ts');
for (const url of ['http://localhost:5080', 'http://10.0.2.2:5080', 'https://example.com/backend']) assert.doesNotThrow(() => validateApiUrl(url));
for (const url of ['localhost:5080', '/api', 'ftp://example.com', 'https://user:password@example.com', 'https://example.com?token=x', 'https://example.com#api']) assert.throws(() => validateApiUrl(url), /EXPO_PUBLIC_API_URL/);
console.log('PASS API configuration validation and proxy base paths');
