// Let npm invoke the Python helpers consistently on Windows: explicit override first,
// then the bundled runtime when present, otherwise Python from PATH. Arguments pass through.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const executable = process.env.ELAKAR_PYTHON || (fs.existsSync(bundled) ? bundled : 'python');
// UTF-8 mode preserves Bengali fixture/content output; inherit streams for diagnostics.
const deps = path.resolve(__dirname, '../.local/ai-learning-dependencies');
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
if (fs.existsSync(deps) && !env.ELAKAR_PYTHON) {
  env.PYTHONPATH = [deps, env.PYTHONPATH].filter(Boolean).join(path.delimiter);
}
const result = spawnSync(executable, ['-X', 'utf8', ...process.argv.slice(2)], { stdio: 'inherit', env });
if (result.error) console.error('Python 3.10+ is required. Install it or set ELAKAR_PYTHON to its executable.');
process.exit(result.status ?? 1);
