# KS Client Beta 1.0.49

- Setup creates Windows shortcuts and registers the installation through Windows APIs. The uninstaller removes its Installed Apps registration through the registry API.
- Setup confines payload writes and rollback to the installation directory. The uninstaller similarly confines program-file cleanup. The updater verifies SHA-256 while holding the cached Setup EXE open against replacement until Windows starts it, and preserves the download's Windows Internet-zone metadata.
- Windows binaries use Go 1.27.4 and Electron 45.6.1 (Chromium 156.0.8078.129). The workflow pins GitHub Actions revisions, the official Electron ZIP checksum, and Python wheel hashes.
- The release checks verify that Setup embeds the exact public portable ZIP. The release manifest also lists SHA-256 digests for the executables inside that ZIP.

## Antivirus reports

| Reported file | Engine and detection | Status |
| --- | --- | --- |
| Portable ZIP | Bkav Pro · `W32.Malware.6A7B03B` | Vendor verdict unverified |
| Setup EXE | Bkav Pro · `W32.Malware.4111AA10` | Vendor verdict unverified |
| Setup EXE | Trapmine · `Malicious.high.ml.score` | Vendor verdict unverified |

These detection names came from user reports without the VirusTotal result URLs or sample hashes. For comparison, the preceding public 1.0.48 release lists Portable SHA-256 `de4e3a65e739a8b06ec2538fab8a3f49a9b7bb411ba084d9a241b736cf8ef1a1` and Setup SHA-256 `4f3297aefced90a8438aedb1d801b49c8aab4ecebfa324f6abc5dc6f3e7c47dc`. Those digests identify the public 1.0.48 downloads.

Use the 1.0.49 release's `SHA256SUMS.txt` for current download hashes, `CI-TEST-RESULT.txt` for the Defender result, and `SIGNING-STATUS.txt` for Authenticode status. Confirmation of a false positive requires evidence for the exact file and scanner in question.

[1.0.48 release](https://github.com/epicjatekosok/KS-Client-Updates/releases/tag/v1.0.48-beta) · [VirusTotal vendor review](https://docs.virustotal.com/docs/false-positive)

The Windows beta includes the Setup EXE and Portable ZIP.
