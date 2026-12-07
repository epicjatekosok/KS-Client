#!/usr/bin/env python3
"""Generate transparent, reproducible filenames and SHA256 checksums.
This is integrity provenance, not an antivirus scan or publisher signature.
"""
import datetime
import hashlib
import json
import os
from pathlib import Path
from zipfile import ZipFile

root=Path(__file__).resolve().parents[1]
files=[
    "KS-Client-beta-1.0.64-Portable.zip",
    "KS-Client-beta-1.0.64-Setup.exe",
    "KS-Client-beta-1.0.64-Win7-x64-Setup.exe",
    "KS-Client-beta-1.0.64-Source.zip",
    "KS-Client-beta-1.0.64-Source.sha256.txt",
    "CI-TEST-RESULT.txt",
    "SIGNING-STATUS.txt",
]
records=[]
for name in files:
    target=root/name
    if not target.is_file() or target.stat().st_size<1:
        raise SystemExit(f"Release artifact missing or empty: {name}")
    digest=hashlib.sha256()
    with target.open("rb") as stream:
        for block in iter(lambda:stream.read(2*1024*1024),b""):
            digest.update(block)
    records.append({"name":name,"bytes":target.stat().st_size,"sha256":digest.hexdigest()})
components=[]
with ZipFile(root/files[0]) as package:
    for name in ('KS-Client.exe','Uninstall-KS-Client.exe',
                 'runtime/Electron/KSClientGame.exe','runtime/Electron/KSDriverLimit.exe'):
        with package.open(name) as stream:
            digest=hashlib.file_digest(stream,'sha256').hexdigest()
        components.append({"path":name,"bytes":package.getinfo(name).file_size,"sha256":digest})
manifest={
    "product":"KS Client","version":"1.0.64","release":"beta",
    "source_repo":"epicjatekosok/KS-Client",
    "source_commit":os.getenv("GITHUB_SHA","unknown"),
    "github_run":os.getenv("GITHUB_RUN_ID","local"),
    "generated_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "signing_audit":"SIGNING-STATUS.txt",
    "warning":"SHA256 checks confirm integrity, not absence of malware or Chrome/SmartScreen trust.",
    "files":records,
    "portable_executables":components,
}
(root/"RELEASE-MANIFEST.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
(root/"SHA256SUMS.txt").write_text("".join(f"{r['sha256']}  {r['name']}\n" for r in records),encoding="utf8")
print("KS release SHA256 generated for "+", ".join(f["name"] for f in records))
