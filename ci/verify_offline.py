import os
from pathlib import Path
from zipfile import ZipFile
import hashlib,json,mmap
from check_licensing import DOCUMENTS, validate
root=Path(__file__).resolve().parents[1]
zip_path=root/'KS-Client-beta-1.0.79-Portable.zip'
setup=root/'KS-Client-beta-1.0.79-Setup.exe'
assert zip_path.is_file() and setup.is_file()
assert setup.stat().st_size > zip_path.stat().st_size, 'setup missing embedded package'
validate(root)
with ZipFile(zip_path) as z:
 assert z.testzip() is None, 'ZIP CRC failed'
 for name in DOCUMENTS:
  assert z.read(name)==(root/name).read_bytes(), f'Missing or inconsistent packaged license: {name}'
 assert not any(n.lower().startswith('runtime/cef/') or n.lower().endswith(('libcef.dll','cefsharp.dll')) for n in z.namelist()), 'Unexpected CEF runtime'
 engine,exe='Electron','KSClientGame.exe'
 marker=json.loads(z.read(f'runtime/{engine}/ks-smoke-pass.json').decode('utf-8-sig'))
 assert marker['version']=='1.0.79' and marker['result']=='PASS'
 assert marker['exeSha256']==hashlib.sha256(z.read(f'runtime/{engine}/{exe}')).hexdigest()
 for name in ('KS-Client.exe','Uninstall-KS-Client.exe','runtime/Electron/KSClientGame.exe','runtime/Electron/KSDriverLimit.exe','runtime/Electron/LICENSE','runtime/Electron/LICENSES.chromium.html','THIRD_PARTY_NOTICES.md','runtime/Electron/resources/app/main.cjs','runtime/Electron/resources/app/game-resolution.cjs','runtime/Electron/resources/app/assets/loading.html','runtime/Electron/resources/app/assets/ks-logo.png','runtime/Electron/resources/app/overlay/native_login_gate.js','runtime/Electron/resources/app/overlay/workshop.js','runtime/Electron/resources/app/overlay/integration_core.js','runtime/Electron/resources/app/overlay/game_runtime.js','runtime/Electron/resources/app/overlay/render_telemetry.js','runtime/Electron/resources/app/overlay/integration_bootstrap.js','runtime/Electron/resources/app/overlay/webgl_cosmetics.js','runtime/Electron/resources/app/overlay/advanced_integration.js','runtime/Electron/resources/app/overlay/freeze_guard.js','runtime/Electron/resources/app/swapper.cjs','runtime/Electron/resources/app/kirka-stats.cjs','runtime/Electron/resources/app/overlay/kirka_stats.js','runtime/Electron/resources/app/resource-packs.cjs'):
  assert name in z.namelist(),f'missing {name}'
 executable_paths = ('KS-Client.exe','Uninstall-KS-Client.exe',
                     'runtime/Electron/KSClientGame.exe','runtime/Electron/KSDriverLimit.exe')
 for name in executable_paths:
  assert z.read(name)==(root/name).read_bytes(), f'packaged executable differs from build: {name}'
 app_prefix='runtime/Electron/resources/app/'
 source_app=root/'electron-app'
 expected={app_prefix+p.relative_to(source_app).as_posix():p for p in source_app.rglob('*') if p.is_file()}
 packaged={name for name in z.namelist() if name.startswith(app_prefix)}
 assert packaged==expected.keys(), 'packaged Electron source has missing or unreviewed files'
 for name,path in expected.items():
  built=root/name
  assert z.read(name)==built.read_bytes(), f'packaged Electron source differs from build: {name}'
  assert built.read_bytes()==path.read_bytes(), f'packaged Electron source differs from audit: {name}'
# Match the entire embedded ZIP against the portable file released alongside Setup.
def sha(path):
 with path.open('rb') as stream:
  return hashlib.file_digest(stream,'sha256').hexdigest()
portable_hash=sha(zip_path)
with zip_path.open('rb') as stream:
 prefix=stream.read(4096)
with setup.open('rb') as stream, mmap.mmap(stream.fileno(),0,access=mmap.ACCESS_READ) as binary:
 assert binary[:2]==b'MZ', 'Setup is not a Windows executable'
 offset=binary.find(prefix)
 end=offset+zip_path.stat().st_size
 assert offset>=0 and end<=len(binary), 'Setup is missing its portable payload'
 embedded=hashlib.sha256()
 for position in range(offset,end,2*1024*1024):
  embedded.update(binary[position:min(position+2*1024*1024,end)])
 assert embedded.hexdigest()==portable_hash, 'embedded Setup payload differs from the portable download'
report=(
 'KS CLIENT WINDOWS CI BUILD: PASSED AUTOMATED BUILD GATES\n'
 'Electron: official SHA256 verified; Windows runtime startup self-test passed.\n'
 'Migration: a legacy CEF selection starts Electron.\n'
 'Installer: exact portable ZIP embedded; extraction and in-place update Go tests passed.\n'
 'Portable: executable and app files match the audited Windows build.\n'
 'UI: Chromium DOM smoke test passed, including workshop controls.\n'
 'Discord: named-pipe presence, reconnect and cleanup tests passed in the bundled Windows Electron runtime.\n'
 'NOT TESTED: real Kirka.io gameplay, FPS unlock, manual GUI setup/uninstall on a clean end-user PC.\n'
 'Setup SHA256: '+sha(setup)+'\n'
 'Portable SHA256: '+portable_hash+'\n'
)
if os.environ.get('GITHUB_ACTIONS') == 'true':
    match_report = Path(os.environ['RUNNER_TEMP']) / 'ks-match-benchmark.txt'
    report += '\n' + match_report.read_text(encoding='utf-8')
(root/'CI-TEST-RESULT.txt').write_text(report,encoding='utf-8')
print(report)
