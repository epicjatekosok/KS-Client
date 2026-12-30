"""Self-contained release gating test; no native Windows binaries are needed."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import json, subprocess, sys

original=Path(__file__).resolve().parents[1]/'ci'/'package_offline.py'
repo=original.parents[1]
assert 'Test-FrameOutput.ps1' not in (repo/'.github/workflows/windows-build.yml').read_text(encoding='utf-8')
assert 'Windows CI measurements' not in (repo/'ci/Publish-Release.ps1').read_text(encoding='utf-8')
def add(path,content=b'test'):
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_bytes(content)
def mark(folder,engine,filename):
 blob=(folder/filename).read_bytes()
 value={'version':'1.0.80','engine':engine,'exeName':filename,
        'exeSha256':sha256(blob).hexdigest(),'runner':'windows','result':'PASS'}
 add(folder/'ks-smoke-pass.json',json.dumps(value).encode('utf8'))
with TemporaryDirectory() as temp:
 root=Path(temp)
 add(root/'ci/package_offline.py',original.read_bytes())
 for rel in ('KS-Client.exe','Uninstall-KS-Client.exe','README_EN.md','LICENSE','THIRD_PARTY_NOTICES.md','runtime/Electron/LICENSE','runtime/Electron/LICENSES.chromium.html','WORKSHOP_125.md','tools/Measure-KSClient.ps1','tools/analyze_presentmon.py','runtime/Electron/resources/app/kirka-stats.cjs','runtime/Electron/resources/app/assets/market-origins.json','runtime/Electron/resources/app/stats-locales.json','runtime/Electron/resources/app/overlay/kirka_stats.js','runtime/Electron/resources/app/resource-packs.cjs',
             'runtime/Electron/KSClientGame.exe','runtime/Electron/KSDriverLimit.exe','runtime/Electron/resources/app/main.cjs','runtime/Electron/resources/app/graphics-host.cjs','PERFORMANCE_131_HU.md',
             'runtime/Electron/resources/app/preload.cjs','runtime/Electron/resources/app/game-resolution.cjs',
             'runtime/Electron/resources/app/assets/loading.html',
             'runtime/Electron/resources/app/assets/ks-logo.png',
             'runtime/Electron/resources/app/overlay/lobby_controls.js',
             'runtime/Electron/resources/app/overlay/lobby_theme.css',
             'runtime/Electron/resources/app/overlay/kirka_menu_scope.js',
             'runtime/Electron/resources/app/assets/lobby-plaza.webp','runtime/Electron/resources/app/assets/ks-lobby-logo.webp','runtime/Electron/resources/app/assets/no-texture.webp','runtime/Electron/resources/app/assets/kirkacolor.png','runtime/Electron/resources/app/overlay/no_texture.js','runtime/Electron/resources/app/overlay/lobby_brand.css',
             'runtime/Electron/resources/app/overlay/native_login_gate.js',
             'runtime/Electron/resources/app/overlay/workshop.js',
             'runtime/Electron/resources/app/overlay/damage_art.js',
             'runtime/Electron/resources/app/overlay/temporal_aa.js',
             'runtime/Electron/resources/app/overlay/spatial_aa.js',
             'runtime/Electron/resources/app/overlay/smaa_1x.js',
             'runtime/Electron/resources/app/assets/damage-digits.json',
             'runtime/Electron/resources/app/assets/damage-digits-licenses.md',
             'runtime/Electron/resources/app/effects-locales.json',
             'runtime/Electron/resources/app/overlay/integration_core.js',
             'runtime/Electron/resources/app/overlay/game_runtime.js',
             'runtime/Electron/resources/app/overlay/render_telemetry.js',
             'runtime/Electron/resources/app/overlay/integration_bootstrap.js',
             'runtime/Electron/resources/app/overlay/webgl_cosmetics.js',
             'runtime/Electron/resources/app/overlay/advanced_integration.js',
             'runtime/Electron/resources/app/overlay/freeze_guard.js',
             'runtime/Electron/resources/app/swapper.cjs', 'runtime/Electron/resources/app/overlay/game_extras.js',
             'runtime/Electron/resources/app/overlay/frame_pacer.js','runtime/Electron/resources/app/overlay/overlay.js',
             'runtime/Electron/resources/app/assets/effect-swatches.json'):
  add(root/rel)
 (root/'installer').mkdir()
 for name in ('ci/check_licensing.py','LICENSE','LICENSE.MIT','electron-app/LICENSE','electron-app/licensing.json','electron-app/package.json'):
  add(root/name,(repo/name).read_bytes())
 for name in ('LICENSE','licensing.json'):
  add(root/'runtime/Electron/resources/app'/name,(repo/'electron-app'/name).read_bytes())
 def run():
  return subprocess.run([sys.executable,str(root/'ci/package_offline.py')],
                        capture_output=True,text=True)
 assert run().returncode!=0,'missing markers must block packaging'
 mark(root/'runtime/Electron','Electron','KSClientGame.exe')
 with (root/'runtime/Electron/KSClientGame.exe').open('ab') as f:f.write(b'changed')
 assert run().returncode!=0,'modified EXE must invalidate marker'
 mark(root/'runtime/Electron','Electron','KSClientGame.exe')
 ok=run()
 assert ok.returncode==0,(ok.stdout,ok.stderr)
 assert (root/'KS-Client-beta-1.0.80-Portable.zip').is_file()
 (root/'LICENSE.MIT').unlink()
 assert run().returncode!=0,'missing historical MIT notice must block packaging'
 print('PASS: release requires a matching Electron Windows smoke marker')
