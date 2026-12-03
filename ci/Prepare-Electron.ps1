# Prepare the verified x64 Electron runtime on Windows.
[CmdletBinding()]
param([string]$Version = '45.6.1')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = Split-Path -Parent $PSScriptRoot
$dest = Join-Path $repo 'runtime\Electron'
$tempRoot = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath() }
$temp = Join-Path $tempRoot 'ks-electron-download'
New-Item -ItemType Directory -Force -Path $temp | Out-Null
if (Test-Path $dest) { Remove-Item $dest -Force -Recurse }
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$file = "electron-v$Version-win32-x64.zip"
$base = "https://github.com/electron/electron/releases/download/v$Version/"
$zip = Join-Path $temp $file
$checksums = Join-Path $temp 'SHASUMS256.txt'
Write-Host "Downloading pinned official Electron $Version"
Invoke-WebRequest -Uri ($base + 'SHASUMS256.txt') -OutFile $checksums -MaximumRedirection 5
Invoke-WebRequest -Uri ($base + $file) -OutFile $zip -MaximumRedirection 5
$line = Get-Content $checksums | Where-Object { $_.TrimEnd().EndsWith($file) } | Select-Object -First 1
if (-not $line -or $line -notmatch '^\s*([0-9a-fA-F]{64})\s+') { throw 'Official Electron SHA256 entry missing' }
$expected = $Matches[1].ToLowerInvariant()
if ($Version -eq '45.6.1' -and $expected -ne 'e7677a96d51a3c6f4eb6b3d9fc68600f50720e31b9d9ce2f5afab1bbe091348d') {
  throw 'Official Electron checksum differs from the reviewed Windows x64 release'
}
$actual = (Get-FileHash -Algorithm SHA256 $zip).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw "Electron ZIP SHA256 mismatch: $actual" }
Write-Host "Official Electron SHA256 verified: $actual"
Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force
Rename-Item -LiteralPath (Join-Path $dest 'electron.exe') -NewName 'KSClientGame.exe'
& (Join-Path $PSScriptRoot 'Build-DriverLimit.ps1') -OutputDirectory $dest
$app = Join-Path $dest 'resources\app'
New-Item -ItemType Directory -Force -Path $app | Out-Null
Copy-Item (Join-Path $repo 'electron-app\*') $app -Recurse -Force
if ($env:KS_DISCORD_APPLICATION_ID) {
  if ($env:KS_DISCORD_APPLICATION_ID -notmatch '^[1-9][0-9]{16,19}$') { throw 'Invalid public Discord Application ID' }
  @{ applicationId = $env:KS_DISCORD_APPLICATION_ID } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $app 'discord-application.json') -Encoding utf8NoBOM
}
$discordConfig = Get-Content -Raw -LiteralPath (Join-Path $app 'discord-application.json') | ConvertFrom-Json
if ($discordConfig.applicationId) {
  if ($discordConfig.applicationId -notmatch '^[1-9][0-9]{16,19}$') { throw 'Invalid packaged Discord application ID' }
  Write-Host 'Discord: distributor application ID configured.'
} else {
  Write-Host 'Discord: no distributor application ID; local setup is available.'
}
# Never require libEGL.dll: optional in some Electron distributions.
foreach ($relative in @('KSClientGame.exe','LICENSE','LICENSES.chromium.html','resources\app\package.json','resources\app\main.cjs','resources\app\preload.cjs','resources\app\overlay\overlay.js','resources\app\overlay\lobby_theme.css','resources\app\overlay\kirka_menu_scope.js','resources\app\assets\lobby-plaza.webp','resources\app\overlay\lobby_controls.js','resources\app\assets\loading.html','resources\app\assets\ks-logo.png','resources\app\overlay\native_login_gate.js','resources\app\overlay\game_extras.js','resources\app\overlay\workshop.js','resources\app\overlay\webgl_cosmetics.js','resources\app\overlay\game_runtime.js','resources\app\overlay\render_telemetry.js','resources\app\overlay\advanced_integration.js','resources\app\overlay\freeze_guard.js','resources\app\swapper.cjs')) {
  if (-not (Test-Path (Join-Path $dest $relative))) { throw "Electron package is missing $relative" }
}
Write-Host 'Electron runtime and KS Client assets are assembled.'
