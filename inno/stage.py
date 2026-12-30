"""Create the release assets offline. No upload or source archive."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import subprocess
import sys

here = Path(__file__).resolve().parent
repo = here.parent
payload = here / 'payload'
app = payload / 'runtime/Electron/resources/app'
project = 'epicjatekosok/KS-Client-Updates'


def run(*args):
    return subprocess.check_output(args, cwd=repo, encoding='utf-8').strip()


def sha(file):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def read(file):
    return file.read_text('utf-8-sig')


def write(file, text):
    file.write_text(text.rstrip() + '\n', encoding='utf-8', newline='\n')


if run('git', 'status', '--porcelain'):
    sys.exit('Commit and review the source before staging.')
version = re.search(r'^#define AppVersion "(\d+\.\d+\.\d+)"', read(here / 'KS-Client.iss'), re.M)[1]
series = version.replace('.0.', '').replace('.', '')
tag = f'v{version}'
exe = here / 'output' / f'KS-Client-{version}-Setup.exe'
base = f'https://github.com/{project}/releases/download/{tag}'
manifest_license = json.loads(run(sys.executable, '-X', 'utf8', 'ci/check_licensing.py', '--publish'))
if any(sha(folder / 'LICENSE') != manifest_license['sha256'] for folder in (payload, app)):
    sys.exit('The license in the package differs from the approved copy.')
if json.loads(read(app / 'licensing.json')) != json.loads(read(repo / 'electron-app/licensing.json')):
    sys.exit('Packaged license metadata differs from the approved metadata.')
if read(Path(str(exe) + '.sha256')).strip() != sha(exe) + '  ' + exe.name:
    sys.exit('Executable digest mismatch.')
status = run(shutil.which('pwsh.exe') or 'powershell.exe', '-NoProfile', '-NonInteractive', '-Command',
             "(Get-AuthenticodeSignature -LiteralPath 'inno\\output\\" + exe.name + "').Status.ToString()")
if status not in ('NotSigned', 'Valid'):
    sys.exit('Unexpected Authenticode status: ' + status)
if json.loads(read(app / 'package.json'))['version'] != version:
    sys.exit('Payload version mismatch.')
notes = read(repo / f'RELEASE_{series}_EN.md').strip()
history = read(app / 'overlay/overlay.js').split('const releaseHistory = [', 1)[1].strip().splitlines()[0]
if not history.startswith("{v:'" + version + "',stable:true,en:") or not notes.startswith('## KS Client ' + version + '\n'):
    sys.exit('Patch notes missing for the release.')
if json.loads(history.split(",stable:true,en:", 1)[1].split(',hu:', 1)[0]) != [
        line[2:] for line in notes.splitlines() if line.startswith('- ')]:
    sys.exit('English notes differ from Update History.')
extras = []
platform_notes = ''
audit = [f'{exe.name}\nWindows Authenticode: {status}\nSHA-256: {sha(exe)}']
native_jobs = {}
if version == '1.1.12':
    tested = [
        ('linux-x64', 'Linux-x64.deb', '7e8cf0e2317b97d6f0bf856b599264870e66452ad096e86baa3ff22564041b50', 161401757380),
        ('linux-arm64', 'Linux-arm64.deb', 'a984d8a330e6d45cd22f0209e0e3c02e88ad152a35b78c7cf1ec8122bd118695', 161401757147),
        ('darwin-arm64', 'macOS-Apple-Silicon.dmg', '5c2656ccfedf03971142adf8a1fc14b9efb87b2810ff5ae3d3db3d52d0a12f5f', 161400706784),
        ('darwin-x64', 'macOS-Intel.dmg', 'cb1a5a48b93421fb86bdb6d2b684ec1ee3756e3b27cb0ccbe0b3508116f85f1a', 161403225130),
    ]
    native_jobs = {target: job for target, _, _, job in tested}
    builds = [(target, suffix, expected) for target, suffix, expected, _ in tested]
elif version == '1.1.0':
    # Pin only the four files that passed the matching hosted installation tests.
    builds = [
        ('linux-x64', 'Linux-x64.deb', 'bf2e8fbfbb8f3abe412591a4408f5a65e5fe6a662c18c7ef38e05ba1d6da9eaa'),
        ('linux-arm64', 'Linux-arm64.deb', '134fb2cd65e6eb13c8b3e1b06139a24120d9a11f019045d4fb670395b2bed836'),
        ('darwin-arm64', 'macOS-Apple-Silicon.dmg', '8185c111e051a0073b549bece4f187d4c6e2d4990fe2e5550c89e817655e354f'),
        ('darwin-x64', 'macOS-Intel.dmg', 'c9c30271cf45264a7f03339a9850960d584cd2d0c9e0a01aef2e5fe5368b7749'),
    ]
if version in ('1.1.0', '1.1.12'):
    for target, suffix, expected in builds:
        file = here / 'qa' / series / 'final-packages' / ('ks-' + target) / (f'KS-Client-{version}-Experimental-' + suffix)
        if not file.is_file() or file.is_symlink() or file.stat().st_size < 85_000_000 or sha(file) != expected:
            sys.exit('Untested or missing native installer: ' + file.name)
        extras.append(file)
        signing = ('Ad hoc app signature, no Developer ID or notarization. DMG unsigned.'
                   if suffix.endswith('.dmg') else 'Unsigned Debian package.')
        audit.append(f'{file.name}\n{signing}\nSHA-256: {expected}')
if version == '1.1.0':
    platform_notes = f'''### Experimental downloads for 1.1.0 only

**Linux** · [x64]({base}/{extras[0].name}) · [ARM64]({base}/{extras[1].name})

Use the .deb matching your CPU. From the download directory, run `sudo apt install ./KS-Client-1.1.0-Experimental-Linux-x64.deb`, replacing `x64` with `arm64` on ARM. Launch KS Client from the application menu. The packages are unsigned.

**macOS** · [Apple silicon]({base}/{extras[2].name}) · [Intel]({base}/{extras[3].name})

Open the DMG and drag KS Client to Applications. The app has an ad hoc signature and has not been notarized by Apple. Gatekeeper may block it. Keep your system protections enabled.

All four experimental builds use manual installation. [Native checks](https://github.com/{project}/actions/runs/50661917760) covered installation, offline startup, Settings, version history and license files on Ubuntu 24.04 and macOS 15. Online matches, physical GPUs and first launch after a browser download were not tested.

'''

folder = here / 'qa' / ('public-' + series)
folder.mkdir(exist_ok=False)
assets = folder / 'assets'
assets.mkdir()
for file in [exe, *extras, payload / 'LICENSE', payload / 'LICENSE.MIT', payload / 'THIRD_PARTY_NOTICES.md']:
    shutil.copyfile(file, assets / file.name)
write(assets / 'SIGNING-STATUS.txt', '\n\n'.join(audit))
manifest = {
    'product': 'KS Client', 'version': version, 'release': 'stable',
    'source_commit': run('git', 'rev-parse', 'HEAD'), 'source_baseline': '1.0.80',
    'build': 'Local Windows x64 build with Inno Setup 7.1.1',
    **({'experimental': [f.name for f in extras]} if extras else {}),
    **({'native_test_run': 50661917760} if version == '1.1.0' else {}),
    **({'native_test_jobs': native_jobs} if version == '1.1.12' else {}),
    'signing_audit': 'SIGNING-STATUS.txt', 'license': manifest_license,
    'files': [{'name': f.name, 'bytes': f.stat().st_size, 'sha256': sha(f)}
              for f in sorted(assets.iterdir())]
}
write(assets / 'RELEASE-MANIFEST.json', json.dumps(manifest, indent=2))
write(assets / 'SHA256SUMS.txt', '\n'.join(sha(f) + '  ' + f.name for f in sorted(assets.iterdir())))
license_links = (
    f'[License and EULA]({base}/LICENSE) · '
    f'[Third-party notices]({base}/THIRD_PARTY_NOTICES.md)'
)
if tuple(map(int, version.split('.'))) >= (1, 1, 11):
    # Share the exact Update History entries. Licenses remain separate release assets.
    public_notes = '\n'.join(line for line in notes.splitlines() if line.startswith('- '))
    if not public_notes:
        sys.exit('No changes listed for this release.')
    if version != '1.1.11':
        public_notes = '## KS Client ' + version + '\n\n' + public_notes
else:
    public_notes = platform_notes + notes + '\n\n' + license_links
write(folder / 'notes.md', public_notes)
print(tag, exe.name, sha(exe), status, sep='\n')
