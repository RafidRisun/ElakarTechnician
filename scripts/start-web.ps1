$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$bundledNode = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
if (Test-Path -LiteralPath $bundledNode) {
    & $bundledNode 'node_modules/expo/bin/cli' start --web --port 8081
} else {
    node 'node_modules/expo/bin/cli' start --web --port 8081
}
