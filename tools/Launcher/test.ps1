param([switch]$Integration)
$ErrorActionPreference = 'Stop'
$launcherRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$launcherCompiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$launcherTests = Join-Path $launcherRoot '.local\launcher-development'
New-Item -ItemType Directory -Path $launcherTests -Force | Out-Null
$launcherNode = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
if (!(Test-Path -LiteralPath $launcherNode)) { $launcherNode = (Get-Command node -ErrorAction Stop).Source }
$launcherSources = @('LauncherCore.cs','LauncherForm.cs','Launcher.Tests.cs') | ForEach-Object { Join-Path $PSScriptRoot $_ }
$launcherUnitExe = Join-Path $launcherTests 'Launcher.Tests.exe'
& $launcherCompiler /nologo /target:exe "/out:$launcherUnitExe" /reference:System.Web.Extensions.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll $launcherSources
if ($LASTEXITCODE -ne 0) { throw 'Launcher test compilation failed.' }
& $launcherUnitExe $launcherRoot $launcherNode
if ($LASTEXITCODE -ne 0) { throw 'Launcher contract tests failed.' }
if ($Integration) {
    $launcherIntegrationSources = @('LauncherCore.cs','Launcher.Integration.cs') | ForEach-Object { Join-Path $PSScriptRoot $_ }
    $launcherIntegrationExe = Join-Path $launcherTests 'Launcher.Integration.exe'
    & $launcherCompiler /nologo /target:exe "/out:$launcherIntegrationExe" /reference:System.Web.Extensions.dll $launcherIntegrationSources
    if ($LASTEXITCODE -ne 0) { throw 'Launcher integration compilation failed.' }
    & $launcherIntegrationExe $launcherRoot (Join-Path $launcherTests 'integration-result.json')
    if ($LASTEXITCODE -ne 0) { throw 'Launcher integration failed.' }
}
