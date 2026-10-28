// Inject native lifecycle subscriptions to test focus/connectivity mapping and disposal.
// No device events or network probes are generated; callback wiring is the tested boundary.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./test-support/load-typescript.cjs')(root);
assert.ok(fs.existsSync(path.join(root, 'src/lib/query/native-lifecycle.ts')), 'native query lifecycle integration must exist');
const { connectNativeQueryLifecycle } = load('src/lib/query/native-lifecycle.ts');
let appState, network, removed = 0;
const focus = [], online = [];
const dispose = connectNativeQueryLifecycle({
  subscribeAppState: listener => { appState = listener; return () => removed++; },
  subscribeNetwork: listener => { network = listener; return () => removed++; },
  setFocused: state => focus.push(state), setOnline: state => online.push(state),
});
appState('active'); appState('background');
network({ isConnected: null }); network({ isConnected: true }); network({ isConnected: false });
assert.deepEqual(focus, [true, false]);
assert.deepEqual(online, [true, false], 'unknown connectivity cannot disable a reachable LAN API');
// Unmount cleanup must remove both subscriptions and restore Query's default focus policy.
dispose();
assert.equal(removed, 2, 'both native subscriptions are removed on unmount');
assert.deepEqual(focus, [true, false, undefined], 'cleanup restores the default focus policy');
console.log('PASS native focus/connectivity and subscription cleanup');
