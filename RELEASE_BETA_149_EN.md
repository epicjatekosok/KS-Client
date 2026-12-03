# KS Client Beta 1.0.49

- Setup creates Windows shortcuts and registers the installation through Windows APIs. The uninstaller removes its Installed Apps registration through the registry API.
- The updater runs the installed launcher as a separate process, uses independent download staging files and verifies the cached installer again after the game closes. Update downloads record their public GitHub origin in Windows.
- The release checks verify that Setup embeds the exact public portable ZIP. The release manifest also lists SHA-256 digests for the executables inside that ZIP.
- Reports received for Beta 1.0.48 listed Bkav Pro `W32.Malware.6A7B03B` on Portable and Bkav Pro `W32.Malware.4111AA10` and Trapmine `Malicious.high.ml.score` on Setup. The public 1.0.48 downloads matched their published hashes and the bundled Electron runtime matched the official upstream distribution. Consult the current release's signing report for publisher-signature status. The release checks do not establish a verdict from Bkav or Trapmine.

[How to request a vendor review through VirusTotal](https://docs.virustotal.com/docs/false-positive)

The Windows beta includes the Setup EXE and Portable ZIP.
