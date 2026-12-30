# Windows PowerShell 5.1 / PowerShell 7, Inno Setup 7.1.1 x64.
# Az elkészült payload az alkalmazásfájlokat tartalmazza. A kiadási
# fájloknak előzőleg át kell esniük a projekt saját tesztjein.
[CmdletBinding()]
param(
    [string]$Compiler = "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe",
    [switch]$QA,
    [switch]$VerifyOnly
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$scriptFile = Join-Path $root 'KS-Client.iss'
$version = [regex]::Match((Get-Content -LiteralPath $scriptFile -Raw), '(?m)^#define AppVersion "(\d+\.\d+\.\d+)"').Groups[1].Value
if (-not $version) { throw 'Hiányzik az AppVersion.' }
$exe = Join-Path $root "output\KS-Client-$version-Setup.exe"
$options = @('-ni')
if ($QA) { $options += '-dQA'; $exe = Join-Path $root 'qa\KS-Test.exe' }
if (-not $VerifyOnly) {
    if (-not (Test-Path -LiteralPath $Compiler)) { $Compiler = "$env:ProgramFiles\Inno Setup 7\ISCC.exe" }
    if ((& $Compiler --version) -ne '7.1.1') { throw 'Inno Setup 7.1.1 szükséges.' }
    $payload = Join-Path $root 'payload'
    $app = Join-Path $payload 'runtime\Electron\resources\app'
    $repo = Split-Path $root
    foreach ($pair in @(
        @{ Source = "$repo\LICENSE"; Packaged = "$payload\LICENSE" },
        @{ Source = "$repo\LICENSE"; Packaged = "$app\LICENSE" },
        @{ Source = "$repo\electron-app\licensing.json"; Packaged = "$app\licensing.json" },
        @{ Source = "$repo\LICENSE.MIT"; Packaged = "$payload\LICENSE.MIT" },
        @{ Source = "$repo\THIRD_PARTY_NOTICES.md"; Packaged = "$payload\THIRD_PARTY_NOTICES.md" }
    )) {
        if ((Get-FileHash -LiteralPath $pair.Source).Hash -ne (Get-FileHash -LiteralPath $pair.Packaged).Hash) {
            throw "Regenerate the payload with the current license files. Stale file: $($pair.Packaged)"
        }
    }
    $history = Get-Content -LiteralPath "$app\overlay\overlay.js" -Encoding UTF8 -Raw
    $english = Join-Path (Split-Path $root) ("RELEASE_" + $version.Replace('.0.', '').Replace('.', '') + "_EN.md")
    if (-not $history.Contains("const CLIENT_VERSION='$version'") -or
        -not $history.Contains("{v:'$version',stable:true,en:") -or -not (Test-Path -LiteralPath $english)) {
        throw 'Regenerate the payload with patch notes for this version.'
    }
    $files = Get-ChildItem -LiteralPath $payload -Recurse -File
    $sum = ($files | Where-Object Name -ne 'install-size.txt' | Measure-Object Length -Sum).Sum
    if ([int](Get-Content -LiteralPath "$payload\install-size.txt") -lt (32 + [Math]::Ceiling($sum/1MB))) {
        throw 'Elavult install-size.txt. Számold újra a méretet.'
    }
    # Aláírt kiadáshoz a dokumentált SignTool beállítást használd az IDE-ben.
    & $Compiler @options $scriptFile
    if ($LASTEXITCODE -ne 0) { throw "ISCC hiba ($LASTEXITCODE)" }
}
# A PE ellenőrzés és a hash nem helyettesíti a hiteles aláírást.
$stream = [IO.File]::OpenRead($exe)
$reader = [IO.BinaryReader]::new($stream)
try {
    if ($reader.ReadUInt16() -ne 0x5A4D) {throw 'Hibás DOS fejléc'}
    $stream.Position = 60
    $offset = $reader.ReadUInt32()
    $stream.Position = $offset
    if (($reader.ReadUInt32() -ne 0x4550) -or ($reader.ReadUInt16() -ne 0x8664)) {throw 'Nem AMD64 PE'}
    $stream.Position = $offset + 24
    if ($reader.ReadUInt16() -ne 0x20b) { throw 'Nem PE32+' }
    $stream.Position = $offset + 24 + 68
    if ($reader.ReadUInt16() -ne 2) { throw 'Nem Windows GUI alkalmazás' }
    if ($stream.Length -lt 100MB) { throw 'A teljes Electron-csomaghoz túl kicsi' }
} finally { $reader.Dispose() }
$meta = (Get-Item -LiteralPath $exe).VersionInfo
if ($meta.FileVersion.Trim() -notin @($version, "$version.0")) {throw "Eltérő verzió: $($meta.FileVersion)"}
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
$line = "$hash  $([IO.Path]::GetFileName($exe))"
$sha = "$exe.sha256"
if ($VerifyOnly -and (Test-Path -LiteralPath $sha)) {
    if ((Get-Content -LiteralPath $sha -Raw).Trim() -ne $line) {throw 'Eltérő SHA-256!'}
} else {
    Set-Content -LiteralPath $sha -Value $line -Encoding ascii
}
[pscustomobject]@{Version=$meta.FileVersion.Trim(); File=$exe; PE='x64 PE32+ GUI'; SHA256=$hash; Authenticode=(Get-AuthenticodeSignature -LiteralPath $exe).Status} | Format-List
