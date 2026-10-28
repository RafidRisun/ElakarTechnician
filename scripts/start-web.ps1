# Start Expo's web development server from the repository, using installed npm dependencies.
# This foreground command needs a supported Node runtime and keeps port 8081 occupied.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$bundledNode = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
# Use the bundled Node when present, otherwise rely on the caller's PATH.
if (Test-Path -LiteralPath $bundledNode) {
    & $bundledNode 'node_modules/expo/bin/cli' start --web --port 8081
} else {
    node 'node_modules/expo/bin/cli' start --web --port 8081
}
