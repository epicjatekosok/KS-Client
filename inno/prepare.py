"""Build the 1.0.80-based Electron payload without either legacy Go installer."""
from pathlib import Path
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from PIL import Image, ImageDraw

here = Path(__file__).resolve().parent
repo = here.parent
version = re.search(r'^#define AppVersion "(\d+\.\d+\.\d+)"', (here/'KS-Client.iss').read_text(encoding="utf-8-sig"), re.M)[1]
base = Path(sys.argv[1]).resolve()
if hashlib.file_digest(base.open('rb'), 'sha256').hexdigest() != 'f471d4c477a250d29f149f6c5703539fe5d719272bad94a79b06d47c94177458':
    raise SystemExit("Expected the original Windows x64 1.0.80 Portable ZIP")
dest = here/'payload'
if dest.exists():
    raise SystemExit("Move the prior payload aside before rebuilding. No files replaced.")
assets = here/'assets'
assets.mkdir(exist_ok=True)
logo = Image.open(repo/'resources/ks-logo.png').convert('RGBA')
shutil.copyfile(repo/'resources/ks-logo.ico',assets/'ks.ico')
for name,w,h in [('panel',492,942), ('small',165,165)]:
    back = Image.new("RGB",(w,h),'#111217')
    draw = ImageDraw.Draw(back)
    if name == 'panel':
        for y in range(h):
            draw.line((0,y,w,y),fill=(14+y*12//h,15+y*12//h,20+y*14//h))
        for i,col in enumerate(['#653911','#ff9300','#ffb914']):
            draw.polygon([(0,h-50-i*35),(w,h-330-i*35),(w,h-305-i*35),(0,h-25-i*35)],fill=col)
    sz = 322 if name == 'panel' else 150
    mark = logo.resize((sz,sz),Image.Resampling.LANCZOS)
    back.paste(mark,((w-sz)//2,150 if name=='panel' else 7),mark)
    back.save(assets/(name+'.png'))

source_version=json.loads((repo/'electron-app/package.json').read_text('utf8'))['version'].encode('ascii')
def stamp(f,overlay=False):
    data = f.read_bytes()
    if source_version not in data:
        raise ValueError(f)
    # Keep historical patch notes intact.
    f.write_bytes(data.replace(source_version,version.encode('ascii'),2 if overlay else -1))

with tempfile.TemporaryDirectory(dir=here) as work:
    tmp = Path(work)
    for folder in ('launcher','ksui','resources'):
        shutil.copytree(repo/folder,tmp/folder,ignore=shutil.ignore_patterns('*.exe','*.syso'))
    (tmp/'tools').mkdir()
    shutil.copyfile(repo/'tools/make_windows_icon_resource.py',tmp/'tools/make_windows_icon_resource.py')
    app = tmp/'app'
    with zipfile.ZipFile(base) as archive:
        for member in archive.namelist():
            if member not in ('Uninstall-KS-Client.exe','KS-Client.exe','runtime/Electron/ks-smoke-pass.json'):
                archive.extract(member,app)
    # Inno Setup and the launcher read the top-level documents. Replace the
    # baseline archive's copies with the current release's legal files.
    for name in ('LICENSE', 'LICENSE.MIT', 'THIRD_PARTY_NOTICES.md'):
        shutil.copyfile(repo/name, app/name)
    rt = app/'runtime/Electron/resources/app'
    # The verified ZIP supplies the runtime and a strict allowlist, not
    # historical JS. Never ship QA scripts or a loose developer profile.
    for target in rt.rglob('*'):
        if target.is_file():
            source=repo/'electron-app'/target.relative_to(rt)
            if source.is_symlink() or not source.is_file():
                raise SystemExit(f'Missing application file: {source}')
            shutil.copyfile(source,target)
    # Keep the original PNG and the legacy WebP for exact URL migration.
    atlas=repo/'electron-app/assets/kirkacolor.png'
    if hashlib.sha256(atlas.read_bytes()).hexdigest() != '139ab0f999884a841170676c3e338d18ead81ab5b8af26b871e96b334f3493a6':
        raise SystemExit('Unexpected No Texture PNG')
    shutil.copyfile(atlas,rt/'assets/kirkacolor.png')
    shutil.copyfile(repo/'electron-app/assets/ks-weapon-logo.png',rt/'assets/ks-weapon-logo.png')
    shutil.copyfile(repo/'electron-app/assets/effect-swatches.json',rt/'assets/effect-swatches.json')
    shutil.copyfile(repo/'electron-app/assets/ks-cues.json',rt/'assets/ks-cues.json')
    for script in ('temporal_aa.js','spatial_aa.js','smaa_1x.js','model_import.js','skin_wrap.js','creative_studio.js'):
        shutil.copyfile(repo/'electron-app/overlay'/script,rt/'overlay'/script)
    history=(rt/'overlay/overlay.js').read_text('utf8').split('const releaseHistory = [',1)[1]
    first=history.strip().splitlines()[0]
    note=repo/('RELEASE_'+version.replace('.0.', '').replace('.', '')+'_EN.md')
    # Ship the current instructions instead of the archived runtime's README.
    attribution = (app/'README_EN.md').read_text('utf-8-sig').splitlines()[2]
    if 'Copyright' not in attribution or 'LICENSE' not in attribution:
        raise SystemExit('Missing README license notice')
    (app/'README_EN.md').write_text(note.read_text('utf8').rstrip()+'\n\n'+attribution+'\n',encoding='utf8')
    entries=[line[2:] for line in note.read_text('utf8').splitlines() if line.startswith('- ')]
    if not first.startswith("{v:'"+version+"',stable:true,en:") or not entries or json.loads(first.split(",stable:true,en:",1)[1].split(',hu:',1)[0])!=entries:
        raise SystemExit('Missing or inconsistent English release notes in Update History')
    if not first.endswith('},') or not json.loads(first.split(',hu:',1)[1][:-2]):
        raise SystemExit('Missing Hungarian release notes in Update History')
    for f in ('main.cjs','package.json','preload.cjs','assets/loading.html','overlay/overlay.js'):
        stamp(rt/f,f.startswith('overlay/'))
    stamp(tmp/'launcher/main_windows.go')
    (tmp/'electron-app').mkdir()
    shutil.copyfile(rt/'licensing.json',tmp/'electron-app/licensing.json')
    shutil.copyfile(rt/'package.json',tmp/'electron-app/package.json')
    subprocess.run([sys.executable,'tools/make_windows_icon_resource.py','launcher'],cwd=tmp,check=True)
    env = dict(os.environ,GOOS='windows',GOARCH='amd64',GOWORK='off')
    for args in (['test','-count=1','.'], ['build','-trimpath','-ldflags','-s -w -H windowsgui','-o',str(app/'KS-Client.exe'),'.']):
        subprocess.run(['go',*args],cwd=tmp/'launcher',env=env,check=True)
    size = sum(f.stat().st_size for f in app.rglob('*') if f.is_file())
    (app/'install-size.txt').write_text(str((size+1048575)//1048576+32), encoding='ascii')
    app.rename(dest)
print(version, sum(f.stat().st_size for f in dest.rglob('*') if f.is_file()), 'bytes')
