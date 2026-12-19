// Only package public exports, published binaries and reviewed source files.
// Never copy the working checkout or local configuration into an archive.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const release = path.join(root, '.local', 'release-' + Date.now());
const run = (cmd, args, extra = {}) => {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...extra } });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};
fs.mkdirSync(release, { recursive: true });
run('dotnet', ['publish', 'backend/ElakarTechnician.Api', '-c', 'Release', '-o', path.join(release, 'api')]);
run(process.execPath, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--max-workers', '2',
  '--output-dir', path.join(release, 'web')], { EXPO_PUBLIC_SAME_ORIGIN: '1', EXPO_PUBLIC_API_URL: '', CI: '1' });
run(process.execPath, ['scripts/run-python.cjs', 'scripts/package-release.py', release]);
