// Simulate native SecureStore timing with an intentionally delayed read. Tokens below are
// fixture strings, never real credentials; the contract protects a newer login from old work.
const assert = require('node:assert/strict');
const path = require('node:path');
let resolveRead;
const load = require('./test-support/load-typescript.cjs')(path.resolve(__dirname, '..'), {
  'react-native': { Platform: { OS: 'ios' } },
  'expo-secure-store': {
    getItemAsync: () => new Promise(resolve => { resolveRead = resolve; }),
    setItemAsync: async () => {}, deleteItemAsync: async () => {},
  },
});
async function main() {
  const session = load('src/lib/http/session-token.ts');
  const pending = session.loadToken();
  await session.saveToken('new-fixture-session');
  resolveRead('old-fixture-session');
  await pending;
  assert.equal(session.currentToken(), 'new-fixture-session', 'an older SecureStore read cannot replace a newly signed-in session');
  let expired = 0;
  const remove = session.onSessionExpired(() => expired++);
  // Only the matching token generation may emit expiry; an old unauthorized reply is ignored.
  session.expireSession(session.tokenVersion() - 1);
  assert.equal(expired, 0, 'late unauthorized responses cannot expire a newer session');
  session.expireSession(session.tokenVersion());
  assert.equal(expired, 1);
  remove();
  console.log('PASS native token restoration and old-session expiry isolation');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
