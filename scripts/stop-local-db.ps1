$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pgControl = Join-Path $projectRoot '.local/pgsql/bin/pg_ctl.exe'
$dataPath = Join-Path $projectRoot '.local/pgdata'
if (Test-Path -LiteralPath $pgControl) { & $pgControl -D $dataPath -m fast -w stop }
