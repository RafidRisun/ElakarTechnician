// Bridge Expo CLI's local QR encoder to the Windows launcher as a JSON module matrix.
// Installed Expo dependencies are required; encoding does not transmit the LAN address.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const [url, output] = process.argv.slice(2);
if (!/^exp:\/\/(?:\d{1,3}\.){3}\d{1,3}:8081$/.test(url ?? '') || !output) {
  throw new Error('Expected an Expo Go LAN address and an output file.');
}
const root = path.resolve(__dirname, '../..');
// Resolve through Expo's dependency tree so the encoder matches the installed CLI version.
const fromExpo = createRequire(path.join(root, 'node_modules/expo/bin/cli'));
const fromCli = createRequire(fromExpo.resolve('@expo/cli'));
// Use the same local encoder as the installed Expo CLI; no QR web service.
const modules = fromCli('toqr').toQR(url);
fs.writeFileSync(output, JSON.stringify({ url, size: Math.sqrt(modules.byteLength), modules: Array.from(modules) }));
