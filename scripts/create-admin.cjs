// Bootstrap a separate Course Studio administrator through the API's command-line mode.
// Requires the .NET SDK and configured local database; the generated first-login password
// is written to an ignored local file, rather than checked into source control.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');
const api = path.join(root, 'backend', 'ElakarTechnician.Api');
const args = process.argv.slice(2);
let username = 'admin';
let credentials = path.join(root, '.local', 'admin-first-login.txt');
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
  throw new Error('The credentials file must be inside this repository and ignored by Git. Use .local/admin-first-login.txt.');
}
// Refuse overwrite so a repeat invocation cannot silently replace existing credentials.
if (fs.existsSync(credentials)) throw new Error('The credentials file already exists. Choose a new local path; existing admins are never reset.');
const output = path.join(root, '.local', 'course-admin', 'bootstrap-build');
// Build and bootstrap are foreground child commands; propagate either failure to npm.
const run = (command, parameters) => {
  const result = spawnSync(command, parameters, { cwd: api, env: process.env, windowsHide: true, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
};
run('dotnet', ['build', 'ElakarTechnician.Api.csproj', '--nologo', '-o', output]);
run('dotnet', [path.join(output, 'ElakarTechnician.Api.dll'), '--create-admin', username, '--credentials-file', credentials]);
