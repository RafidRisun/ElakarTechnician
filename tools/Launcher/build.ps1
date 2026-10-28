# Compile the Windows Forms launcher with Windows' .NET Framework compiler, without npm
# or a separate launcher SDK project. The resulting executable belongs beside package.json.
$ErrorActionPreference = 'Stop'
$launcherRoot = Split-Path -Parent $PSScriptRoot
$launcherRoot = Split-Path -Parent $launcherRoot
$launcherCompiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $launcherCompiler)) { throw 'Windows .NET Framework compiler is missing.' }
$launcherBuild = Join-Path $launcherRoot '.local\launcher-build'
New-Item -ItemType Directory -Path $launcherBuild -Force | Out-Null
# Production sources exclude the contract/integration entry points compiled by test.ps1.
$launcherSources = @('LauncherCore.cs','LauncherForm.cs','Program.cs') | ForEach-Object { Join-Path $PSScriptRoot $_ }
$launcherOutput = Join-Path $launcherRoot 'Start Elakar Technician.exe'
& $launcherCompiler /nologo /target:winexe /platform:anycpu "/out:$launcherOutput" /reference:System.Web.Extensions.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll $launcherSources
if ($LASTEXITCODE -ne 0) { throw 'Launcher build failed. Close the launcher before rebuilding.' }
Write-Output "Built $launcherOutput"
