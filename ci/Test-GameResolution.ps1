param([ValidateSet('resolution','gallery','stats','discord','match','fullscreen')][string]$Test = 'resolution')
$ErrorActionPreference='Stop'
$repo=Split-Path -Parent $PSScriptRoot
$runtime=Join-Path $repo 'runtime/Electron'
$appFolder=Join-Path $runtime 'resources/app'
$tempRoot = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath() }
$original=Join-Path $tempRoot 'ks-original-app'
$env:KS_RESOLUTION_RESULT=Join-Path $tempRoot "ks-test-$Test-$([guid]::NewGuid()).txt"
Move-Item $appFolder $original
try {
    New-Item -ItemType Directory $appFolder | Out-Null
    if ($Test -ne 'resolution') {
        $entry = switch ($Test) {
            'match' { 'match-performance.cjs' }
            'fullscreen' { 'startup-fullscreen-client.cjs' }
            'stats' { 'kirka-stats-client.cjs' }
            'discord' { 'discord-presence-client.cjs' }
            default { 'gallery-windows.cjs' }
        }
        @{name="ks-$Test-test";version='1.0.0';main="tests/$entry"} | ConvertTo-Json -Compress | Set-Content "$appFolder/package.json" -Encoding utf8NoBOM
        New-Item -ItemType Directory "$appFolder/tests" | Out-Null
        Copy-Item "$repo/tests/$entry" "$appFolder/tests"
        Copy-Item $original "$appFolder/electron-app" -Recurse
        if ($Test -eq 'fullscreen') {
            Copy-Item "$repo/tests/check-fullscreen-taskbar.ps1" "$appFolder/tests"
        }
        if ($Test -eq 'match') {
            Copy-Item "$repo/tests/motion-input-windows.py" "$appFolder/tests"
            $baseline='fca2a94018ede5504e0783aafff14939850ff2c7'
            $digests=@{
                'frame_pacer.js'='aad2c7b32240062a6128753912e550467fc3f11d06cb097edf7403ec44bcb91e'
                'game_runtime.js'='29c76e233c46f8ed1866fec7f410eca45089c842c105707cc17b2ab318f3846b'
            }
            foreach ($name in $digests.Keys) {
                $dest=Join-Path "$appFolder/tests" "baseline-$name"
                Invoke-WebRequest "https://raw.githubusercontent.com/epicjatekosok/KS-Client/$baseline/electron-app/overlay/$name" -OutFile $dest
                if ((Get-FileHash $dest).Hash -ne $digests[$name]) { throw "Benchmark baseline mismatch: $name" }
            }
        }
    } else {
        '{"name":"ks-resolution-test","version":"1.0.0","main":"render-resolution.cjs"}' | Set-Content "$appFolder/package.json" -Encoding utf8NoBOM
        Copy-Item "$original/game-resolution.cjs","$repo/tests/render-resolution.cjs" $appFolder
    }
    $process=Start-Process "$runtime/KSClientGame.exe" -PassThru
    # The match fixture runs twelve input samples, including four at 4000 Hz.
    $timeoutMs = if ($Test -eq 'match') { 135000 } else { 90000 }
    if(-not $process.WaitForExit($timeoutMs)){
        $process.Kill()
        if (Test-Path $env:KS_RESOLUTION_RESULT) { Get-Content $env:KS_RESOLUTION_RESULT }
        throw "Windows Electron $Test test timed out"
    }
    Get-Content $env:KS_RESOLUTION_RESULT
    if($Test -eq 'match' -and $process.ExitCode -eq 0) {
        Copy-Item $env:KS_RESOLUTION_RESULT (Join-Path $tempRoot 'ks-match-benchmark.txt') -Force
    }
    if($Test -eq 'match' -and $env:GITHUB_STEP_SUMMARY) {
        Get-Content $env:KS_RESOLUTION_RESULT | Add-Content $env:GITHUB_STEP_SUMMARY
    }
    if($process.ExitCode -ne 0){throw "Windows Electron $Test test failed"}
} finally {
    Remove-Item $appFolder -Recurse -Force
    Move-Item $original $appFolder
}
