// Run the frontend unit contracts sequentially with this Node executable. Each child gets
// fresh module/global state, shares console diagnostics and stops the suite on its first failure.
// These contracts cover application logic; browser/API/device journeys are separate checks.
const { spawnSync } = require("node:child_process");
const tests = [
  "scripts/test-configuration.cjs",
  "scripts/test-query-cache.cjs",
  "scripts/test-query-lifecycle.cjs",
  "scripts/test-session-token.cjs",
  "scripts/test-http-transport.cjs",
  "src/features/auth/phone-verification.test.cjs",
  "scripts/test-learning-api.cjs",
  "src/features/learning/safety-pilot.test.cjs",
  "scripts/test-invoice-native.cjs",
  "scripts/test-learning-cache.cjs",
  "scripts/test-learning-hooks.cjs",
  "scripts/test-module-progress.cjs",
  "src/features/admin/admin-model.test.cjs",
  "src/features/admin/admin-query-state.test.cjs",
  "src/features/admin/admin-api.test.cjs",
];
for (const file of tests) {
  const result = spawnSync(process.execPath, [file], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log("All frontend unit contracts passed");
