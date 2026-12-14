# Optional second-opinion scan in the Windows build environment.
# Target the exact artifacts and first-party EXEs without changing the engine's settings.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$report=Join-Path $root 'CI-TEST-RESULT.txt'
$state = try { Get-MpComputerStatus -ErrorAction Stop } catch { $null }
if (-not $state -or -not $state.AntivirusEnabled -or -not $state.AMServiceEnabled) {
    $message='Microsoft Defender Antivirus scan unavailable on this Windows runner.'
    Write-Host $message
    Add-Content -LiteralPath $report -Value $message -Encoding utf8NoBOM
    return
}
$platform=Join-Path $env:ProgramData 'Microsoft/Windows Defender/Platform'
$command=Get-ChildItem -LiteralPath $platform -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'MpCmdRun.exe' } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $command) {
    $command=Join-Path $env:ProgramFiles 'Windows Defender/MpCmdRun.exe'
}
if (-not (Test-Path -LiteralPath $command -PathType Leaf)) {
    throw 'Microsoft Defender is active but its scan command is unavailable.'
}
$package=Get-Content -LiteralPath (Join-Path $root 'electron-app/package.json') -Raw | ConvertFrom-Json
$version=([string]$package.version) -replace '-beta$',''
$builds=@("KS-Client-beta-$version-Setup.exe","KS-Client-beta-$version-Portable.zip",
    'KS-Client.exe','Uninstall-KS-Client.exe','runtime/Electron/KSDriverLimit.exe','runtime/Electron/KSClientGame.exe')
foreach($file in $builds) {
    $target=Join-Path $root $file
    if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw "Scan input missing: $file" }
    # For this custom scan, report detections without quarantining build outputs.
    # Never change real-time protection, exclusions or security policy.
    $target = (Get-Item -LiteralPath $target).FullName
    $output = & $command -Scan -ScanType 3 -File $target -DisableRemediation
    $exitCode = $LASTEXITCODE
    $output | Write-Host
    # MpCmdRun can return exit 0 for skipped files. Require the per-file verdict
    # on the English Windows build runner before reporting a clean scan.
    if ($exitCode -ne 0 -or ($output -join [Environment]::NewLine) -notmatch '(?im)^Scanning .+ found no threats\.\s*$') {
        throw "Microsoft Defender did not confirm a clean scan for $file (exit $exitCode)."
    }
}
$message="Microsoft Defender Antivirus reported no detections for the scanned release artifacts and executables (definitions $($state.AntivirusSignatureVersion)). Bkav and Trapmine were not run."
Write-Host $message
Add-Content -LiteralPath $report -Value $message -Encoding utf8NoBOM
