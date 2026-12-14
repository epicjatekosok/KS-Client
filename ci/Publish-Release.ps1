# Publish Windows downloads, licensing documents and checksums after all build gates pass.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
if($env:GITHUB_REF -ne 'refs/heads/main'){
    Write-Host 'Skipping release: not on the verified main branch'
    return
}
if(-not $env:GH_TOKEN){throw 'GITHUB_TOKEN is required to publish verified binaries'}
# The Windows build has already run inside the verified Source ZIP's files.
# Validate the exact archive and rebuild inputs again before release credentials
# are used. A different checkout, archive, checksum or input fails closed.
$tag='v1.0.80-beta'
& python ci/source_snapshot.py verify --repository $env:GITHUB_WORKSPACE --commit $env:GITHUB_SHA --version '1.0.80' --output . --rebuild-directory .
if($LASTEXITCODE -ne 0){throw 'Source provenance verification failed'}
& python ci/check_licensing.py --publish
if($LASTEXITCODE -ne 0){throw 'Publication stopped by license validation'}
$publicPaths=@(
  'KS-Client-beta-1.0.80-Portable.zip',
  'KS-Client-beta-1.0.80-Setup.exe',
  'LICENSE','LICENSE.MIT','THIRD_PARTY_NOTICES.md',
  'SHA256SUMS.txt','RELEASE-MANIFEST.json',
  'CI-TEST-RESULT.txt','SIGNING-STATUS.txt'
)
foreach($path in $publicPaths){if(-not (Test-Path $path -PathType Leaf)){throw "Cannot publish missing file $path"}}
$publicNotes = Join-Path $env:RUNNER_TEMP 'ks-public-notes.md'
Copy-Item 'RELEASE_BETA_180_EN.md' $publicNotes
Add-Content -LiteralPath $publicNotes -Encoding utf8 -Value @'

## Licensing

This release includes the [KS Client proprietary license](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/LICENSE), historical MIT permissions and third-party notices. The setup and portable packages contain the same documents.
'@

if(-not $env:KS_PUBLIC_RELEASE_TOKEN){
    throw 'Beta releases require KS_PUBLIC_RELEASE_TOKEN and the public KS-Client-Updates repo; refusing to report an auto-update-ready build without them.'
}
$privateToken=$env:GH_TOKEN
$publicRepo='epicjatekosok/KS-Client-Updates'
try{
    $env:GH_TOKEN=$env:KS_PUBLIC_RELEASE_TOKEN
    $state=(& gh api "repos/$publicRepo" --jq '.private' 2>$null)
    if($LASTEXITCODE -ne 0){throw "Public update repository does not exist or publishing token lacks permission: $publicRepo"}
    if(($state | Out-String).Trim() -ne 'false'){throw "Refusing to publish updates in a non-public repository"}
    $publishedLicense = & gh api "repos/$publicRepo/contents/LICENSE?ref=main" | ConvertFrom-Json
    if($LASTEXITCODE -ne 0 -or -not $publishedLicense.content){throw 'Add the approved LICENSE to the distribution repository before releasing'}
    $remoteBytes = [Convert]::FromBase64String($publishedLicense.content)
    $localBytes = [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath 'LICENSE').Path)
    if([Convert]::ToBase64String($remoteBytes) -ne [Convert]::ToBase64String($localBytes)){
        throw 'Public license differs from the approved release LICENSE'
    }
    # Stage and verify the assets before switching the public updater feed.
    # A failed final PATCH can leave a complete draft behind.
    $lookup = '.[] | select(.tag_name=="{0}") | .id' -f $tag
    $releaseId = & gh api "repos/$publicRepo/releases?per_page=100" --paginate --jq $lookup
    if($LASTEXITCODE -ne 0){throw "Could not look up the public release"}
    if(-not $releaseId){
        & gh release create $tag @publicPaths --repo $publicRepo --target main --title 'KS Client Beta 1.0.80 (Windows binaries)' --prerelease --draft --notes-file $publicNotes
        if($LASTEXITCODE -ne 0){throw "Could not upload the public release draft"}
        $releaseId = & gh api "repos/$publicRepo/releases?per_page=100" --paginate --jq $lookup
    }
    if("$releaseId" -notmatch '^\d+$'){throw "Expected exactly one public release ID"}
    $endpoint = "repos/$publicRepo/releases/$releaseId"
    $release = (& gh api $endpoint | ConvertFrom-Json)
    if($release.tag_name -ne $tag -or -not $release.prerelease -or $release.assets.Count -ne $publicPaths.Count){throw "Unexpected staged release"}
    foreach($required in $publicPaths){
        $asset=@($release.assets | Where-Object { $_.name -eq $required -and $_.state -eq 'uploaded' })
        if($asset.Count -ne 1 -or $asset[0].digest -ne ('sha256:'+(Get-FileHash $required).Hash.ToLowerInvariant()) -or $asset[0].size -ne (Get-Item $required).Length){
            throw "Staged public file differs from verified build: $required"
        }
    }
    for($attempt=1; $attempt -le 5 -and $release.draft; $attempt++){
        & gh api $endpoint --method PATCH -F draft=false --silent
        if($LASTEXITCODE -ne 0){Start-Sleep -Seconds (3*$attempt)}
        $release = (& gh api $endpoint | ConvertFrom-Json)
        if($LASTEXITCODE -ne 0 -or $null -eq $release){throw "Could not confirm public release state"}
    }
    if($release.draft){throw "Verified public release is still a draft"}
    $anonHeaders=@{'User-Agent'='KS-Client-Public-Feed-Verification';'Accept'='application/vnd.github+json'}
    $anonymous=Invoke-RestMethod -Uri "https://api.github.com/repos/$publicRepo/releases/tags/${tag}?run=$env:GITHUB_RUN_ID" -Method Get -Headers $anonHeaders -TimeoutSec 20
    if($anonymous.tag_name -ne $tag -or $anonymous.draft){throw "Public GitHub API returned a different or draft release"}
    foreach($required in $publicPaths){
        $assets=@($anonymous.assets | Where-Object { $_.name -eq $required -and $_.state -eq 'uploaded' })
        if($assets.Count -ne 1){throw "Public release missing uploaded asset: $required"}
        $sha=(Get-FileHash -Algorithm SHA256 -LiteralPath $required).Hash.ToLowerInvariant()
        if($assets[0].digest -ne ('sha256:'+$sha) -or $assets[0].size -ne (Get-Item -LiteralPath $required).Length){
            throw "Published asset differs from the verified CI build: $required"
        }
        if($required -match '(Setup\.exe|-Portable\.zip)$'){
            $headers=Invoke-WebRequest -Method Head -Uri $assets[0].browser_download_url -TimeoutSec 60
            if($headers.StatusCode -ne 200){throw "Anonymous download check failed: $required"}
        }
        Write-Host "PASS: public $required verified. SHA256: $sha"
    }

    # Recreate the missing Alpha bridge from the historical public Beta 1.0.0
    # installer only. Pin its release digest and never replace existing assets.
    $bridgeTag='v1.1.24-alpha'
    $bridgeSetup='KS-Client-alpha-1.1.24-Setup.exe'
    $mainHash='1c1494d5e4777a0d1f696e15e76151b35f5342a73a491fbae7c126cc27132043'
    & gh release view $bridgeTag --repo $publicRepo *> $null
    if($LASTEXITCODE -ne 0){
        & gh release download v1.0.0-beta --repo $publicRepo --pattern 'KS-Client-beta-1.0.0-Setup.exe' --output $bridgeSetup
        if($LASTEXITCODE -ne 0 -or (Get-FileHash $bridgeSetup).Hash.ToLowerInvariant() -ne $mainHash){throw 'Historical setup verification failed'}
        & gh release create $bridgeTag $bridgeSetup --repo $publicRepo --target main --title 'Alpha update bridge: installs KS Client Beta 1.0.0' --prerelease --notes-file 'ALPHA_TO_BETA_BRIDGE_HU.md'
        if($LASTEXITCODE -ne 0){throw 'Alpha bridge publication failed'}
    }
    $bridgeAnon=Invoke-RestMethod -Uri "https://api.github.com/repos/$publicRepo/releases/tags/$bridgeTag" -Method Get -Headers $anonHeaders -TimeoutSec 20
    $bridgeAssets=@($bridgeAnon.assets | Where-Object { $_.name -eq $bridgeSetup -and $_.state -eq 'uploaded' })
    if($bridgeAssets.Count -ne 1 -or $bridgeAssets[0].digest -ne ('sha256:'+$mainHash)){
        throw 'Legacy Alpha client bridge asset missing or differs from verified Beta Setup'
    }
    Write-Host 'PASS: Alpha 1.1.23 can discover and securely install Beta 1.0.0 via v1.1.24-alpha compatibility bridge'

} finally {
    $env:GH_TOKEN=$privateToken
}
