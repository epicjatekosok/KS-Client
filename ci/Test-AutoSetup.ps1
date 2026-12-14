[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = ((Get-Content -LiteralPath (Join-Path $root 'electron-app/package.json') -Raw | ConvertFrom-Json).version) -replace '-beta$',''
$setup = Join-Path $root "KS-Client-beta-$version-Setup.exe"
$work = Join-Path $env:RUNNER_TEMP ("ks-auto-setup-" + [guid]::NewGuid().ToString('N'))
$folder = Join-Path $work 'Portable KS Client'
$localData = Join-Path $work 'LocalAppData'
$runtime = Join-Path $folder 'runtime/Electron'
$oldLocalAppData = $env:LOCALAPPDATA
$installer = $null
$previousClient = $null
New-Item -ItemType Directory -Path $runtime,$localData -Force | Out-Null
try {
    $launcher = Join-Path $folder 'KS-Client.exe'
    $game = Join-Path $runtime 'KSClientGame.exe'
    Copy-Item (Join-Path $root 'KS-Client.exe') $launcher
    Copy-Item (Join-Path $root 'KS-Client.exe') $game
    $kept = Join-Path $folder 'existing-settings-sentinel.txt'
    Set-Content -LiteralPath $kept -Value 'preserve this'
    $previousHash = (Get-FileHash -LiteralPath $launcher).Hash
    $env:LOCALAPPDATA = $localData
    # This fixture represents a user who has accepted these terms already.
    $license = Get-Content -Raw -LiteralPath (Join-Path $root 'electron-app/licensing.json') | ConvertFrom-Json
    $acceptance = Join-Path $localData 'KSClient/LicenseAcceptance'
    New-Item -ItemType Directory -Path $acceptance | Out-Null
    [IO.File]::WriteAllText((Join-Path $acceptance "$($license.status)-$($license.version)"), "KS Client license $($license.version) ($($license.status))`n")
    $previousClient = Start-Process -FilePath (Join-Path $PSHOME 'pwsh.exe') -ArgumentList '-NoProfile -Command Start-Sleep 120' -WindowStyle Hidden -PassThru
    $installer = Start-Process -FilePath $setup -ArgumentList @("--ks-update-target=`"$folder`"", '--ks-auto-update', "--ks-update-wait-pid=$($previousClient.Id)") -PassThru
    $setupLog = Join-Path $localData "KSClient/setup-$version.log"
    $waiting = $false
    for ($i=0; $i -lt 180; $i++) {
        if ((Test-Path $setupLog) -and (Select-String -LiteralPath $setupLog -SimpleMatch 'Waiting for the previous client process before replacement' -Quiet)) {
            $waiting = $true
            break
        }
        Start-Sleep -Milliseconds 250
    }
    if (-not $waiting -or $previousClient.HasExited) { throw 'Setup did not wait for the previous client' }
    $installer.Refresh()
    if (-not $installer.CloseMainWindow()) { throw 'Could not test closing the busy Setup window' }
    if ($installer.WaitForExit(600)) { throw 'Setup accepted a close request during its transaction' }
    if ((Get-FileHash -LiteralPath $launcher).Hash -ne $previousHash -or (Test-Path (Join-Path $runtime 'resources/app/package.json'))) {
        throw 'Setup replaced files before the previous client exited'
    }
    $previousClient.Kill()
    if (-not $previousClient.WaitForExit(5000)) { throw 'Previous client fixture failed to exit' }
    if (-not $installer.WaitForExit(150000)) { throw 'Automatic setup did not finish without input' }
    $installed = Get-Content -LiteralPath (Join-Path $runtime 'resources/app/package.json') -Raw | ConvertFrom-Json
    if ($installed.version -ne "$version-beta") { throw 'Automatic setup installed the wrong version' }
    if ((Get-Content -LiteralPath $kept -Raw).Trim() -ne 'preserve this') { throw 'Automatic setup lost existing local data' }
    if (Test-Path -LiteralPath (Join-Path $folder '.ks-installed')) { throw 'Automatic setup registered a portable install' }
    $log = Join-Path $localData "KSClient/launcher-$version.log"
    $launched = $false
    for ($i=0; $i -lt 100; $i++) {
        if ((Test-Path $log) -and (Select-String -LiteralPath $log -SimpleMatch "Starting electron executable $game" -Quiet)) {
            $launched = $true
            break
        }
        Start-Sleep -Milliseconds 200
    }
    if (-not $launched) { throw 'Automatic setup did not relaunch the client' }
    Write-Host 'PASS: automatic portable setup waited for the previous process, installed without a prompt, preserved data and relaunched the client'
} finally {
    $env:LOCALAPPDATA = $oldLocalAppData
    if ($installer -and -not $installer.HasExited) { Stop-Process -Id $installer.Id -Force -ErrorAction SilentlyContinue }
    if ($previousClient -and -not $previousClient.HasExited) { Stop-Process -Id $previousClient.Id -Force -ErrorAction SilentlyContinue }
    Get-Process -Name 'KSClientGame','KS-Client' -ErrorAction SilentlyContinue | Where-Object {
        $_.Path -and $_.Path.StartsWith($folder + '\', [StringComparison]::OrdinalIgnoreCase)
    } | Stop-Process -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}
