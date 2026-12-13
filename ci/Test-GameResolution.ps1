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
            $baseline='75f5ba3103158d24b5535a0c16407780ca37fcbb'
            $digests=@{
                'preload.cjs'='8bec6891f766e0888029292af8114c04474cdeadb20b21e51b8870de2fdcd945'
                'frame_pacer.js'='f8cc7467f16798525c64e72d490efd4652e9ddc97ee6927ccdbfe52758afef51'
                'game_runtime.js'='e9f0129a153e55a203e1e85b26c3fb5bf2dee7f26fd22386138c871eaa1989c5'
                'integration_bootstrap.js'='2478b08de4df94a92da7fc0c29c2213adf161d943fcc9f9ffa690770593b8a53'
            }
            foreach ($name in $digests.Keys) {
                $dest=Join-Path "$appFolder/tests" "baseline-$name"
                $file = if ($name -eq 'preload.cjs') { $name } else { "overlay/$name" }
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
