# KS Client 1.1.14

KS Client is an unofficial Windows desktop client for Kirka.io. It is an independent community project and is unaffiliated with the game's developers.

[Download the Windows x64 installer](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.14/KS-Client-1.1.14-Setup.exe) · [Release notes](RELEASE_1114_EN.md) · [Checksums](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.14/SHA256SUMS.txt)

This release adds live 3D weapon previews, painting directly on models, a library for static and animated skins, saved colors, and custom menu, hit and kill sounds. It also improves lobby rendering, FSR 1 and Smart Auto Optimize.

## Source for 1.1.14

[Browse the source snapshot](https://github.com/epicjatekosok/KS-Client/tree/source-v1.1.14) · [Download the source ZIP](https://github.com/epicjatekosok/KS-Client/archive/refs/tags/source-v1.1.14.zip)

Use `source-v1.1.14` for the release source. The earlier `v1.1.14` tag contains the release documentation. Its automatic GitHub archives contain that documentation only.

- [Desktop app and Workshop](electron-app/) · [Windows launcher and updater](launcher/) · [Inno Setup installer](inno/) · [Tests](tests/)
- The source snapshot has the same Git tree as build commit `5f32ca79b4adb871341e5d164118ff9433f1ed7f` in the [release manifest](https://github.com/epicjatekosok/KS-Client/releases/download/v1.1.14/RELEASE-MANIFEST.json). It omits local development history.
- The Windows release uses [inno/prepare.py](inno/prepare.py) and [inno/Build.ps1](inno/Build.ps1). The build requires the original 1.0.80 Portable ZIP, which provides the Electron runtime. The legacy beta workflow and Go installer are retained for reference.

## Development and licensing

Copyright © 2026 – Remzső Dániel. All Rights Reserved. Reuse of proprietary KS Client code requires prior written permission from Remzső Dániel for material he has the authority to license. The EULA also covers eligible documentation and original artwork. Earlier MIT grants, third-party rights and mandatory legal exceptions continue to apply.

- [Windows installer build notes in Hungarian](inno/README_HU.md)
- [Contribute to KS Client](CONTRIBUTING.md)
- [Report a security vulnerability privately](SECURITY.md)
- [KS Client proprietary license and EULA](LICENSE)
- [Historical MIT permissions](LICENSE.MIT)
- [Third-party licenses and notices](THIRD_PARTY_NOTICES.md)
