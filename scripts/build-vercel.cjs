// Build a same-origin static site. No VPS address or credentials belong in Expo.
const { spawnSync } = require("node:child_process");
const { copyFileSync } = require("node:fs");

const env = { ...process.env, EXPO_NO_DOTENV: "1", EXPO_PUBLIC_SAME_ORIGIN: "1" };
for (const name of ["EXPO_PUBLIC_API_URL", "ELAKAR_API_ORIGIN", "ELAKAR_EDGE_TOKEN"]) {
  delete env[name];
}
const result = spawnSync(process.execPath, [
  require.resolve("expo/bin/cli"), "export", "--platform", "web", "--max-workers", "2",
], { env, stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

// Keep the actual ID in the browser URL. Vercel serves the matching Expo
// shell on direct navigation and refresh without putting brackets in a route.
for (const name of ["course", "provider"]) {
  copyFileSync(`dist/admin/${name}s/[id].html`, `dist/studio-${name}.html`);
}
