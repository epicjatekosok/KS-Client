# KS Client Beta 1.0.63

- **No Texture** uses the exact supplied WebP. Kirka now samples the interior of its map tiles for color near the edges, reducing colored seams while retaining the original transparency.
- **Graphics → Performance → Graphics quality** offers four profiles with a description of their settings. **Performance** minimizes overhead, **Balanced** keeps a themed interface and simpler effects, **High** enables the custom visuals at native resolution, and **Custom** restores manual choices.
- Settings, update messages and version history have expanded translations across the 15 supported client languages.
- **Windows 7 SP1 x64 legacy edition** has a separate offline Setup EXE and browser profile. It uses Electron 22.3.27, whose Chromium no longer receives security fixes. The installer and engine were smoke-tested on a Windows Server runner. Actual Windows 7 hardware and live Kirka gameplay on that operating system remain unverified. Install any future legacy updates manually from GitHub Releases. The regular installer and auto-updater continue to use modern Electron.
