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
            $baseline='f0ad30d6edbee7bca66836da5c470f42e74876b7'
            $digests=@{
                'frame_pacer.js'='520aab4db759e238ef1597ee1ce5e587ebe524b776d74aa55dcec96e9d997b5e'
                'game_runtime.js'='46d8a60a4a52cc70a8a2c929f030f9986edb8db85016570379e1e15dd823dd86'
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
    if(-not $process.WaitForExit(90000)){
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
