$ErrorActionPreference='Stop'
$repo=Split-Path -Parent $PSScriptRoot
python (Join-Path $repo 'ci/check_licensing.py')
if ($LASTEXITCODE -ne 0) { throw 'License validation failed' }
Push-Location (Join-Path $repo 'installer')
try {
  go build -trimpath -ldflags '-s -w -H windowsgui' -o '../KS-Client-beta-1.0.78-Setup.exe' .
  if ($LASTEXITCODE -ne 0) { throw 'Offline setup build failed' }
} finally { Pop-Location }
if (-not (Test-Path (Join-Path $repo 'KS-Client-beta-1.0.78-Setup.exe'))) { throw 'Setup EXE missing' }
