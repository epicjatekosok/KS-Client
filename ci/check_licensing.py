"""Validate canonical KS terms before packaging or publishing."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = ("LICENSE", "LICENSE.MIT", "THIRD_PARTY_NOTICES.md")


def validate(root=ROOT, publishing=False):
    for name in DOCUMENTS:
        if not (root / name).read_text(encoding="utf-8-sig").strip():
            raise ValueError(f"Empty licensing document: {name}")
    license_text = (root / "LICENSE").read_text(encoding="utf-8-sig")
    app = root / "electron-app"
    if (app / "LICENSE").read_text(encoding="utf-8-sig") != license_text:
        raise ValueError("The package's LICENSE differs from the canonical LICENSE")
    meta = json.loads((app / "licensing.json").read_text(encoding="utf-8"))
    version = meta.get("version", "")
    if not isinstance(version, str) or not re.fullmatch(r"[0-9]{1,6}(\.[0-9]{1,6}){1,2}", version):
        raise ValueError("Invalid license version")
    if f"**License Version: {version}**" not in license_text:
        raise ValueError("License version differs from metadata")
    if re.findall(r"^## (\d+)\. ", license_text, re.M) != [str(i) for i in range(1, 14)]:
        raise ValueError("Missing or reordered license sections")
    holders = meta.get("rightsHolders", [])
    if not isinstance(holders, list) or not holders or any(not isinstance(n, str) or not n.strip() for n in holders):
        raise ValueError("Missing rights-holder information")
    if f"**Copyright © 2026 – {', '.join(holders)}. All Rights Reserved.**" not in license_text:
        raise ValueError("Copyright statement differs from metadata")
    if meta.get("status") not in {"draft", "approved"}:
        raise ValueError("Invalid license status")
    if not (root / "LICENSE.MIT").read_text(encoding="utf-8").startswith("MIT License"):
        raise ValueError("Historical MIT notice missing")
    if json.loads((app / "package.json").read_text(encoding="utf-8")).get("license") != "SEE LICENSE IN LICENSE":
        raise ValueError("Application license declaration differs from the packaged license")
    for item in app.rglob("*"):
        if item.is_file() and (item.suffix.lower() in {".map", ".pdb", ".dmp"} or item.name == ".env"):
            raise ValueError(f"Development artifact in application payload: {item}")
    if publishing and meta["status"] != "approved":
        raise ValueError("Publication requires a rights-holder-approved license and distribution scope")
    return {"version": version, "status": meta["status"],
            "sha256": hashlib.sha256((root / "LICENSE").read_bytes()).hexdigest()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true")
    options = parser.parse_args()
    print(json.dumps(validate(publishing=options.publish)))
