param([switch]$DatabaseOnly)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$bundledPython = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
if (Test-Path -LiteralPath $bundledPython) {
    & $bundledPython -X utf8 "$PSScriptRoot/setup-local-db.py"
} else {
    $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
    if (!$pythonCommand) { throw 'Python 3.10+ is needed for local database setup. See README.md for Docker instead.' }
    & $pythonCommand.Source -X utf8 "$PSScriptRoot/setup-local-db.py"
}
if ($LASTEXITCODE -ne 0) { throw 'Database setup failed.' }
if (!$DatabaseOnly) { dotnet run --project backend/ElakarTechnician.Api }
