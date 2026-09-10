const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const executable = process.env.ELAKAR_PYTHON || (fs.existsSync(bundled) ? bundled : 'python');
const result = spawnSync(executable, ['-X', 'utf8', ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) console.error('Python 3.10+ is required. Install it or set ELAKAR_PYTHON to its executable.');
process.exit(result.status ?? 1);
