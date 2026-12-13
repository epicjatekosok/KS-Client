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
            $baseline='2ae377ef145de99a4523bab8198d73b32e4d91f2'
            $digests=@{
                'preload.cjs'='dbce1501fabc7bac69b037eac25a9550f4460aedb4039a01417f84966afe1250'
                'frame-wait.cjs'='3d1d0f259333f0a4bd0bdc2f02810dda124f5bf5b83cb2e628f8dca2fa5e7d22'
                'frame_pacer.js'='8a6acf664d9708bc9e84def7ae6cb2e09c20548c3b44d33b2ce7b14f8d406903'
                'game_runtime.js'='e9f0129a153e55a203e1e85b26c3fb5bf2dee7f26fd22386138c871eaa1989c5'
                'integration_bootstrap.js'='db236341d6df851ad4b1b97e8b3880ade92b45abf2b34ac5639b231147dabac5'
            }
            foreach ($name in $digests.Keys) {
                $dest=Join-Path "$appFolder/tests" "baseline-$name"
                $file = if ($name -like '*.cjs') { $name } else { "overlay/$name" }
                Invoke-WebRequest "https://raw.githubusercontent.com/epicjatekosok/KS-Client/$baseline/electron-app/$file" -OutFile $dest
                if ((Get-FileHash $dest).Hash -ne $digests[$name]) { throw "Benchmark baseline mismatch: $name" }
            }
        }
    } else {
        '{"name":"ks-resolution-test","version":"1.0.0","main":"render-resolution.cjs"}' | Set-Content "$appFolder/package.json" -Encoding utf8NoBOM
        Copy-Item "$original/game-resolution.cjs","$repo/tests/render-resolution.cjs" $appFolder
    }
    $process=Start-Process "$runtime/KSClientGame.exe" -PassThru
    # The match fixture runs six input rates on both revisions.
    $timeoutMs = if ($Test -eq 'match') { 300000 } else { 90000 }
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
