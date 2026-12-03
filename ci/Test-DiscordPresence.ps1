$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $root 'runtime/Electron'
$test = Join-Path $root 'tests/test_discord_activity_130.cjs'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('ks-discord-test-' + [guid]::NewGuid())
New-Item -ItemType Directory $temp | Out-Null
$out = Join-Path $temp 'stdout.txt'
$err = Join-Path $temp 'stderr.txt'
$oldRunAsNode = $env:ELECTRON_RUN_AS_NODE
$oldAppPath = $env:KS_DISCORD_TEST_APP_PATH
try {
    $env:ELECTRON_RUN_AS_NODE = '1'
    $env:KS_DISCORD_TEST_APP_PATH = Join-Path $runtime 'resources/app'
    $process = Start-Process (Join-Path $runtime 'KSClientGame.exe') -ArgumentList ('"' + $test + '"') -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
    if (-not $process.WaitForExit(60000)) {
        $process.Kill()
        Get-Content $out, $err
        throw 'Discord named-pipe test timed out'
    }
    Get-Content $out, $err
    if ($process.ExitCode -ne 0) { throw 'Discord named-pipe test failed' }
} finally {
    $env:ELECTRON_RUN_AS_NODE = $oldRunAsNode
    $env:KS_DISCORD_TEST_APP_PATH = $oldAppPath
    Remove-Item -LiteralPath $temp -Recurse -Force
}
