# KS Client 1.1.17

KS Client is an unofficial Windows desktop client for Kirka.io. It is an independent community project and is unaffiliated with the game's developers.

[Download the Windows x64 installer](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.17/KS-Client-1.1.17-Setup.exe) · [Release notes](RELEASE_1117_EN.md) · [Checksums](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.17/SHA256SUMS.txt)

Version 1.1.17 adds higher-resolution skin editing, patterned fills, animated RGB paint, stickers, PNG export and seven new weapon finishes. Creative Studio now brings the Skin Editor, Weapon Studio and Sound Studio together with optional interactive tutorials.

## Source for 1.1.17

[Browse the source snapshot](https://github.com/epicjatekosok/KS-Client/tree/source-v1.1.17) · [Download the source ZIP](https://github.com/epicjatekosok/KS-Client/archive/refs/tags/source-v1.1.17.zip)

Both `v1.1.17` and `source-v1.1.17` include the full source for this release.

- [Desktop app and Workshop](electron-app/) · [Windows launcher and updater](launcher/) · [Inno Setup installer](inno/) · [Tests](tests/)
- The [release manifest](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.17/RELEASE-MANIFEST.json) identifies the source commit and includes file sizes and checksums.
- The Windows release uses [inno/prepare.py](inno/prepare.py) and [inno/Build.ps1](inno/Build.ps1). The build requires the original 1.0.80 Portable ZIP, which provides the Electron runtime. The legacy beta workflow and Go installer are retained for reference.

## Development and licensing

Copyright © 2026 – Remzső Dániel. All Rights Reserved. Reuse of proprietary KS Client code requires prior written permission from Remzső Dániel for material he has the authority to license. The EULA also covers eligible documentation and original artwork. Earlier MIT grants, third-party rights and mandatory legal exceptions continue to apply.

- [Windows installer build notes in Hungarian](inno/README_HU.md)
- [Contribute to KS Client](CONTRIBUTING.md)
- [Report a security vulnerability privately](SECURITY.md)
- [KS Client proprietary license and EULA](LICENSE)
- [Historical MIT permissions](LICENSE.MIT)
- [Third-party licenses and notices](THIRD_PARTY_NOTICES.md)
