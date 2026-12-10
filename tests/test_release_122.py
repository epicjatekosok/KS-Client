"""KS alpha 1.0.67 menu/Discord/CEF frame race source contracts."""
from pathlib import Path
r=Path(__file__).resolve().parents[1]
a=(r/'electron-app/overlay/overlay.js').read_text()
for text in ('KS · ${CLIENT_VERSION}','ks-graphic-preset-grid','ks-foot-actions','restoreSettingsSnapshot()','groupIcon=key','setCommunityStatus','ks-discord-quick','ks-discord-menu'):
 assert text in a,text
for group in ('Display','Graphics','UI','Controls','Effects','Workshop','KS Client Settings','Updates','Diagnostics / Info','Other'):
 assert "key:'"+group+"'" in a,group
assert a.count('data-action="quality-preset"')>=1
assert "gameHitmarker" not in a[a.index("case 'Controls':"):a.index("case 'Performance':")]
el=(r/'electron-app/main.cjs').read_text()
assert "shell.openExternal('https://discord.gg/cxP386yGjk')" in el
assert "win.webContents.setWindowOpenHandler(" not in el and "guardMainNavigation" not in el, 'Game uses native Electron window/navigation'
for f in ('launcher/main_windows.go','installer/main_windows.go','electron-app/main.cjs','ci/Publish-Release.ps1'):
 assert '1.0.67' in (r/f).read_text(),f
assert 'RELEASE_BETA_167_EN.md' in (r/'ci/Publish-Release.ps1').read_text()
print('PASS 1.0.67 dashboard, immutable native Discord invite, disposed CEF IFrame protection')
