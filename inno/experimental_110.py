"""One-off native packages for KS Client 1.1.0, on disposable CI runners only."""
from pathlib import Path
import hashlib
import json
import os
import platform
import plistlib
import shutil
import subprocess
import sys
import zipfile

pins = {
    'linux-x64': 'c0970f342bf3d1483195437015f1bb0d319478f6c3d210d538ed21e4222f6a3c',
    'linux-arm64': '1943c907c218ad10579a0cab7b2a0e19c4ad3c3c0206f571de58b1cdba536213',
    'darwin-arm64': 'dc75a922132e76691ab5fbbbd35c57faf0f584752ceb047cdb1cd207b3711eec',
    'darwin-x64': '038b5d278513e9044f99d6848cb6fbe1fdf86665fc6ac620e4f08e8956130352',
}

def digest(file):
    h = hashlib.sha256()
    with file.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def run(*args, timeout=360):
    subprocess.run([str(x) for x in args], check=True, timeout=timeout)


def smoke(root, *command):
    log = root / 'KSClient/electron-1.1.0.log'
    assert not log.exists()
    try:
        run(*command, '--ks-self-test', timeout=60)
    finally:
        if log.exists():
            print(log.read_text()[-1600:])
    assert 'Packaged desktop smoke PASS ' in log.read_text()
    assert f'["1.1.0","{system}",false,"KS Client 1.1.0"] {arch}' in log.read_text()


if os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('RUNNER_ENVIRONMENT') != 'github-hosted':
    sys.exit('Requires a fresh hosted runner')
target = sys.argv[1]
system, arch = target.split('-')
assert sys.platform == system and platform.machine() in {'x64': ('x86_64',), 'arm64': ('aarch64', 'arm64')}[arch]
assert target in pins
with zipfile.ZipFile('runtime.zip') as z:
    assert all(f.startswith('app/') and '..' not in f.split('/') for f in z.namelist())
    z.extractall()
assert json.loads(Path('app/package.json').read_text())['version'] == '1.1.0'
dist = Path('dist')
out = Path('out')
out.mkdir()
run('curl', '-fsSL', '--retry', '3', '-o', 'electron.zip',
    f'https://github.com/electron/electron/releases/download/v45.6.1/electron-v45.6.1-{target}.zip')
assert digest(Path('electron.zip')) == pins[target]
icon = Path('app/assets/ks-logo.png')
name = 'KS-Client-1.1.0-Experimental-'
if system == 'linux':
    package = out / (name + f'Linux-{arch}.deb')
    root = Path('root')
    app = root / 'opt/ks-client'
    app.mkdir(parents=True)
    run('unzip', '-q', 'electron.zip', '-d', app)
    (app / 'electron').rename(app / 'ks-client')
    (app / 'resources/default_app.asar').unlink(missing_ok=True)
    shutil.copytree('app', app / 'resources/app')
    (app / 'chrome-sandbox').chmod(0o4755)
    for folder in ('DEBIAN', 'usr/bin', 'usr/share/applications', 'usr/share/pixmaps'):
        (root / folder).mkdir(parents=True)
    (root / 'usr/bin/ks-client').symlink_to('/opt/ks-client/ks-client')
    shutil.copyfile(icon, root / 'usr/share/pixmaps/ks-client.png')
    (root / 'usr/share/applications/ks-client.desktop').write_text("""[Desktop Entry]
Type=Application
Name=KS Client
Comment=Unofficial Kirka.io client (Experimental)
Exec=/opt/ks-client/ks-client
Icon=ks-client
Terminal=false
Categories=Game;ActionGame;
""")
    size = sum(f.stat().st_size for f in app.rglob('*') if f.is_file()) // 1024
    (root / 'DEBIAN/control').write_text(f"""Package: ks-client
Version: 1.1.0
Architecture: {'amd64' if arch == 'x64' else 'arm64'}
Section: games
Priority: optional
Installed-Size: {size}
Maintainer: KS Client <epicjatekosok@users.noreply.github.com>
Homepage: https://github.com/epicjatekosok/KS-Client-Updates
Depends: libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, libgbm1, libasound2 | libasound2t64, libatk-bridge2.0-0 | libatk-bridge2.0-0t64, libdrm2, libxkbcommon0, libc6 (>= 2.35), libx11-xcb1, libxcb1, libxcomposite1, libxrandr2, libxdamage1, libxfixes3, libxext6, libx11-6, libnspr4, libdbus-1-3, libatspi2.0-0 | libatspi2.0-0t64, libcups2 | libcups2t64, xdg-utils
Description: KS Client for Kirka.io (experimental Linux build)
 Unofficial Electron desktop client. Manual installation only.
""")
    run('dpkg-deb', '--root-owner-group', '-Zxz', '-z5', '--build', root, package)
    run('sudo', 'apt-get', '-qq', 'update')
    run('sudo', 'apt-get', '-qq', 'install', '-y', 'xvfb', 'xauth', 'desktop-file-utils', './' + str(package))
    run('desktop-file-validate', '/usr/share/applications/ks-client.desktop')
    run('dpkg-query', '-W', 'ks-client')
    assert Path('/usr/bin/ks-client').resolve() == Path('/opt/ks-client/ks-client')
    smoke(Path.home() / '.config', 'xvfb-run', '-a', '/usr/bin/ks-client')
    run('sudo', 'dpkg', '--remove', 'ks-client')
    assert not Path('/opt/ks-client/ks-client').exists() and not Path('/usr/bin/ks-client').is_symlink()
else:
    package = out / (name + 'macOS-' + ('Apple-Silicon' if arch == 'arm64' else 'Intel') + '.dmg')
    run('ditto', '-x', '-k', 'electron.zip', dist)
    vol = Path('volume')
    vol.mkdir()
    bundle = vol / 'KS Client.app'
    (dist / 'Electron.app').rename(bundle)
    res = bundle / 'Contents/Resources'
    (res / 'default_app.asar').unlink(missing_ok=True)
    shutil.copytree('app', res / 'app')
    for notice in ('LICENSE', 'LICENSES.chromium.html'):
        if (dist / notice).exists():
            shutil.copyfile(dist / notice, res / notice)
    icons = Path('KS.iconset')
    icons.mkdir()
    for px in (16, 32, 128, 256, 512):
        for factor, suffix in ((1, ''), (2, '@2x')):
            run('sips', '-z', px * factor, px * factor, icon, '--out', icons / f'icon_{px}x{px}{suffix}.png')
    run('iconutil', '-c', 'icns', icons, '-o', res / 'KS.icns')
    plist = bundle / 'Contents/Info.plist'
    info = plistlib.loads(plist.read_bytes())
    info.update(CFBundleName='KS Client', CFBundleDisplayName='KS Client',
                CFBundleIdentifier='io.github.epicjatekosok.ksclient',
                CFBundleShortVersionString='1.1.0', CFBundleVersion='1.1.0', CFBundleIconFile='KS.icns')
    info.pop('CFBundleIconName', None)
    plist.write_bytes(plistlib.dumps(info))
    for helper in bundle.glob('Contents/Frameworks/*Helper*.app/Contents/Info.plist'):
        data = plistlib.loads(helper.read_bytes())
        data['CFBundleIdentifier'] = data['CFBundleIdentifier'].replace('com.github.Electron', info['CFBundleIdentifier'])
        helper.write_bytes(plistlib.dumps(data))
    run('codesign', '--force', '--deep', '--sign', '-', '--timestamp=none', bundle)
    run('codesign', '--verify', '--deep', '--strict', bundle)
    (vol / 'Applications').symlink_to('/Applications')
    run('hdiutil', 'create', '-volname', 'KS Client 1.1.0', '-srcfolder', vol, '-format', 'UDZO', package)
    run('hdiutil', 'verify', package)
    mount = Path('mount').resolve()
    mount.mkdir()
    run('hdiutil', 'attach', '-nobrowse', '-readonly', '-mountpoint', mount, package)
    installed = Path('/Applications/KS Client.app')
    assert not installed.exists()
    try:
        run('ditto', mount / bundle.name, installed)
    finally:
        run('hdiutil', 'detach', mount)
    run('codesign', '--verify', '--deep', '--strict', installed)
    smoke(Path.home() / 'Library/Application Support', installed / 'Contents/MacOS' / info['CFBundleExecutable'])
print('NATIVE PASS', digest(package), package.name)
