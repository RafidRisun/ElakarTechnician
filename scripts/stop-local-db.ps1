# Explicitly stop only the project-local PostgreSQL cluster created by setup-local-db.py.
# Fast shutdown disconnects its clients and waits; other Windows database services are untouched.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pgControl = Join-Path $projectRoot '.local/pgsql/bin/pg_ctl.exe'
$dataPath = Join-Path $projectRoot '.local/pgdata'
if (Test-Path -LiteralPath $pgControl) { & $pgControl -D $dataPath -m fast -w stop }
