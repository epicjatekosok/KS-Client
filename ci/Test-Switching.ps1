# Windows-native switch integration test: launcher -> Electron/CEF -> handshake.
# Game network is intentionally not a dependency of native engine readiness.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$exe=Join-Path $root 'KS-Client.exe'
if(-not (Test-Path $exe -PathType Leaf)){throw "Launcher missing: $exe"}
# Give the launcher a dedicated profile with an existing acceptance.
# This probe tests engine migration and never accepts terms for a real user.
$tempRoot = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path
$localData = Join-Path $tempRoot ('ks-switch-' + [guid]::NewGuid().ToString('N'))
$folder = Join-Path $localData 'KSClient'
$selected = Join-Path $folder 'selected-engine.txt'
$prefs = Join-Path $folder 'browser-settings.json'
$license = Get-Content -Raw -LiteralPath (Join-Path $root 'electron-app/licensing.json') | ConvertFrom-Json
$acceptance = Join-Path $folder 'LicenseAcceptance'
New-Item -ItemType Directory -Path $acceptance | Out-Null
try {
  [IO.File]::WriteAllText((Join-Path $acceptance "$($license.status)-$($license.version)"), "KS Client license $($license.version) ($($license.status))`n")
  # Verify startup flags are requested, not that a GPU renders unlimited FPS.
  '{"gpu":"enabled","angle":"default","devTools":false,"contextMenu":false,"uncapFps":true}' | Set-Content -LiteralPath $prefs -Encoding utf8
  foreach($scenario in @(
    @{from='cef';to=''},
    @{from='cef';to='--engine=cef'})) {
    [IO.File]::WriteAllText($selected,$scenario.from+[Environment]::NewLine)
    $token=([Guid]::NewGuid().ToString('N')).ToLowerInvariant()
    $ok=Join-Path $folder ("engine-switch-"+$token+".ok")
    $fail=Join-Path $folder ("engine-switch-"+$token+".error")
    Write-Host "Testing native window: $($scenario.from) -> $($scenario.to)"
    $info=[Diagnostics.ProcessStartInfo]::new()
    $info.FileName=$exe
    $info.Environment['LOCALAPPDATA']=$localData
    $info.Arguments="$($scenario.to) --ks-switch-probe --ks-switch-token=$token"
    $info.WorkingDirectory=$root
    $info.UseShellExecute=$false
    $info.CreateNoWindow=$true
    $p=[Diagnostics.Process]::Start($info)
    if($null -eq $p){throw "Could not run launcher"}
    try {
      if(-not $p.WaitForExit(80000)){
        try{$p.Kill()}catch{}
        throw "Timed out waiting for $($scenario.to) native engine"
      }
      if($p.ExitCode -ne 0){
        $reason=if(Test-Path $fail){Get-Content -Raw -LiteralPath $fail}else{"no error marker"}
        throw "Native $($scenario.to) launch failed: $reason"
      }
      if(-not (Test-Path $ok -PathType Leaf)){
        throw "Native $($scenario.to) did not confirm startup (.ok missing)"
      }
      $confirmed=(Get-Content -Raw $ok).Trim()
      if($confirmed -ne 'electron'){throw "Wrong engine .ok marker: $confirmed"}
      $chosen=(Get-Content -Raw $selected).Trim()
      if($chosen -ne 'electron'){throw "Engine selection was not committed after startup"}
      Write-Host "PASS: $($scenario.from) -> $($scenario.to) native startup acknowledged"
    }finally{
      Start-Sleep -Milliseconds 650 # The probe exits after observing its confirmation.
      $p.Dispose()
      foreach($ext in @('ready','ok','error')){
        Remove-Item -LiteralPath (Join-Path $folder ("engine-switch-"+$token+"."+$ext)) -Force -ErrorAction SilentlyContinue
      }
    }
  }
  $package=Get-Content -LiteralPath (Join-Path $root 'electron-app/package.json') -Raw | ConvertFrom-Json
  $expectedVersion=([string]$package.version) -replace '-beta$',''
  foreach($source in @("electron-$expectedVersion.log")){
    if(-not (Test-Path (Join-Path $folder $source) -PathType Leaf)){throw "Missing engine log: $source"}
  }
}finally{
  $created = Get-Item -LiteralPath $localData -ErrorAction SilentlyContinue
  if ($created -and $created.Parent.FullName -eq $tempRoot -and $created.Name -match '^ks-switch-[0-9a-f]{32}$' -and !$created.LinkType) {
    Remove-Item -LiteralPath $created.FullName -Recurse -Force -ErrorAction SilentlyContinue
  }
}
