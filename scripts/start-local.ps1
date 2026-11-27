param([switch]$DatabaseOnly)
# Prepare the persistent Windows demo database before optionally running the .NET API.
# DatabaseOnly is the launcher's bootstrap path; it leaves PostgreSQL available for reuse.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$bundledPython = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
# Prefer the bundled UTF-8-capable Python, with installed Python as the manual setup fallback.
if (Test-Path -LiteralPath $bundledPython) {
    & $bundledPython -X utf8 "$PSScriptRoot/setup-local-db.py"
} else {
    $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
    if (!$pythonCommand) { throw 'Python 3.10+ is needed for local database setup. See README.md for Docker instead.' }
    & $pythonCommand.Source -X utf8 "$PSScriptRoot/setup-local-db.py"
}
if ($LASTEXITCODE -ne 0) { throw 'Database setup failed.' }
# The ordinary invocation keeps dotnet attached to this terminal for its server lifetime.
if (!$DatabaseOnly) {
    $env:Database__MigrateOnStartup = 'true'
    dotnet run --project backend/ElakarTechnician.Api
}
