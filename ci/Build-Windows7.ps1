# Build a separate legacy edition without mixing payloads or browser profiles.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
python (Join-Path $root 'ci/check_licensing.py')
if ($LASTEXITCODE -ne 0) { throw 'License validation failed' }
$package = Get-Content -Raw (Join-Path $root 'electron-app/package.json') | ConvertFrom-Json
$version = ([string]$package.version) -replace '-beta$', ''
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version' }
$setup = Join-Path $root "KS-Client-beta-$version-Win7-x64-Setup.exe"
$work = Join-Path $env:RUNNER_TEMP 'ks-win7-edition'
$payload = Join-Path $work 'payload'
$electron = '22.3.27'
$electronHash = 'ad723ed7dad32f9459f7a9de1fd6d718cf713c4809c2431503bea62ce8f786e6'

function Expand-VerifiedZip($url, $sha, $destination) {
    $zip = Join-Path $work ('download-' + [guid]::NewGuid().ToString('N') + '.zip')
    for ($attempt=1; $attempt -le 3; $attempt++) {
        try {
            Invoke-WebRequest -Uri $url -OutFile $zip -TimeoutSec 120
            if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $sha) { throw "Checksum mismatch: $url" }
            Expand-Archive -LiteralPath $zip -DestinationPath $destination
            return
        } catch { if ($attempt -eq 3) { throw }; Start-Sleep -Seconds (2*$attempt) }
        finally { Remove-Item -LiteralPath $zip -ErrorAction SilentlyContinue }
    }
}
New-Item -ItemType Directory -Force $work | Out-Null
Expand-VerifiedZip "https://github.com/electron/electron/releases/download/v$electron/electron-v$electron-win32-x64.zip" $electronHash $payload
Rename-Item (Join-Path $payload 'electron.exe') 'KSClientGame.exe'
$app = Join-Path $payload 'resources/app'
Copy-Item (Join-Path $root 'electron-app') $app -Recurse
New-Item -ItemType File -Path (Join-Path $app 'windows7-legacy') | Out-Null
Rename-Item -LiteralPath (Join-Path $payload 'LICENSE') 'LICENSE.Electron'
foreach ($notice in 'LICENSE','LICENSE.MIT','THIRD_PARTY_NOTICES.md') {
    Copy-Item -LiteralPath (Join-Path $root $notice) -Destination $payload
}

$manifest = Join-Path $work 'uninstall.nsh'
$lines = foreach ($file in Get-ChildItem -LiteralPath $payload -Recurse -File) {
    $relative = [IO.Path]::GetRelativePath($payload, $file.FullName)
    if ($relative -notmatch '^[a-zA-Z0-9._ \\-]+$') { throw "Unexpected payload path: $relative" }
    '  Delete "$INSTDIR\' + $relative + '"'
}
$lines += foreach ($dir in (Get-ChildItem -LiteralPath $payload -Recurse -Directory | Sort-Object {$_.FullName.Length} -Descending)) {
    '  RMDir "$INSTDIR\' + [IO.Path]::GetRelativePath($payload, $dir.FullName) + '"'
}
Set-Content -LiteralPath $manifest -Value $lines -Encoding ascii
# The Windows Server 2022 runner includes NSIS. Use its standard install
# path to avoid depending on a SourceForge mirror during release builds.
$maker = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'NSIS/makensis.exe'
if (!(Test-Path -LiteralPath $maker -PathType Leaf)) {
    $maker = (Get-Command makensis.exe -ErrorAction Stop).Source
}
$nsisVersion = (& $maker /VERSION | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $nsisVersion -notmatch '^v?3\.\d+') { throw "Unexpected NSIS compiler version: $nsisVersion" }
Write-Host "Building the compatibility installer with runner NSIS $nsisVersion"
$icon = Get-ChildItem (Join-Path $root 'resources') -Recurse -Filter '*.ico' | Select-Object -First 1
if (!$icon) { throw 'KS Client icon missing' }
& $maker '/V2' "/DRELEASE_VERSION=$version" "/DSETUP_FILE=$setup" "/DPAYLOAD_DIRECTORY=$payload" "/DICON_FILE=$($icon.FullName)" "/DUNINSTALL_MANIFEST=$manifest" (Join-Path $PSScriptRoot 'Win7-Setup.nsi')
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $setup)) { throw 'Win7 x64 setup build failed' }

# Install and launch the actual compatibility download. The hosted runner is
# Windows Server, so this explicitly tests package integrity, not Windows 7.
$installed = Join-Path $env:LOCALAPPDATA 'Programs/KS Client Windows 7'
$test = Start-Process -FilePath $setup -ArgumentList '/S' -Wait -PassThru
if ($test.ExitCode -ne 0) { throw "Legacy setup test failed: $($test.ExitCode)" }
$link = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'KS Client Windows 7.lnk'
if (!(Test-Path -LiteralPath $link -PathType Leaf)) { throw 'Legacy setup did not create its desktop shortcut' }
$exe = Join-Path $installed 'KSClientGame.exe'
if (!(Test-Path $exe) -or (Get-FileHash $exe).Hash -ne (Get-FileHash (Join-Path $payload 'KSClientGame.exe')).Hash) { throw 'Legacy setup did not extract the intended Electron binary' }
foreach ($file in Get-ChildItem -LiteralPath $app -Recurse -File) {
    $relative = [IO.Path]::GetRelativePath($app, $file.FullName)
    $actual = Join-Path $installed ('resources/app/' + $relative)
    if (!(Test-Path $actual) -or (Get-FileHash $actual).Hash -ne (Get-FileHash $file.FullName).Hash) { throw "Legacy setup app changed: $relative" }
}
$env:LOCALAPPDATA = $work
try {
    $test = Start-Process -FilePath $exe -WorkingDirectory $installed -ArgumentList '--ks-self-test' -PassThru
    if (!$test.WaitForExit(60000)) { $test.Kill(); throw 'Legacy Electron smoke test timed out' }
    if ($test.ExitCode -ne 0) { throw "Legacy Electron startup test failed: $($test.ExitCode)" }
} finally { $env:LOCALAPPDATA = Split-Path -Parent (Split-Path -Parent $installed) }
$uninstaller = Join-Path $installed 'Uninstall-KS-Client-Win7.exe'
$test = Start-Process -FilePath $uninstaller -ArgumentList @('/S',"_?=$installed") -Wait -PassThru
if ($test.ExitCode -ne 0 -or (Test-Path $exe) -or (Test-Path $link)) { throw 'Legacy uninstall test failed' }
Write-Host 'PASS: separate x64 legacy installer extraction, Electron 22 startup and uninstall on Windows Server.'
