// Bootstrap a separate Course Studio administrator through the API's command-line mode.
// Only the running Docker API receives the bootstrap command. Its temporary
// credentials are copied into an ignored local file without logging the password.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
let username = 'admin';
let credentials = path.join(root, '.local', 'docker-admin-first-login.json');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--username' && args[i + 1]) username = args[++i];
  else if (args[i] === '--credentials-file' && args[i + 1]) credentials = path.resolve(args[++i]);
  else if (!args[i].startsWith('-') && i === 0) username = args[i];
  else throw new Error('Usage: node scripts/create-admin.cjs [username] [--credentials-file ignored-local-path]');
}
// Both containment and Git-ignore checks apply even when a custom output path is supplied.
const relative = path.relative(root, credentials);
if (relative.startsWith('..') || path.isAbsolute(relative)
  || spawnSync('git', ['check-ignore', '--no-index', '--', relative], { cwd: root, windowsHide: true, stdio: 'ignore' }).status !== 0) {
  throw new Error('The credentials file must be inside this repository and ignored by Git. Use .local/docker-admin-first-login.json.');
}
// Refuse overwrite so a repeat invocation cannot silently replace existing credentials.
if (fs.existsSync(credentials)) throw new Error('The credentials file already exists. Choose a new local path; existing admins are never reset.');
fs.mkdirSync(path.dirname(credentials), { recursive: true });
const output = '/data/admin/' + require('node:crypto').randomUUID() + '.json';
const compose = (...parameters) => {
  const result = spawnSync('docker', ['compose', ...parameters], { cwd: root, windowsHide: true, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
};
compose('exec', '-T', 'api', 'dotnet', 'ElakarTechnician.Api.dll', '--create-admin', username, '--credentials-file', output);
compose('cp', 'api:' + output, relative);
compose('exec', '-T', 'api', 'rm', '--', output);
console.log('Initial credentials saved to ' + relative);
