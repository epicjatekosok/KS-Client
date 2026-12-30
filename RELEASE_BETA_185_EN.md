## KS Client Beta 1.0.85

- Windows Setup selects the desktop shortcut by default on new installations and upgrades, even if you skipped it last time. You can still uncheck it.
- At startup, KS Client clears cached installers for installed or older releases. It keeps newer downloads and leaves your Downloads folder, settings and sign-in data alone.
- Obsolete updater helpers and interrupted downloads become eligible for cleanup after 48 hours.
- Open your own profile or another player’s profile in Kirka to see a Kirka Stats button with the active player ID. The button hides when a confirmation covers the profile.
- KS Settings highlights changes that need a restart below the affected controls, including anti-aliasing, texture filtering, graphics hardware and startup effects. Choose Restart now or Save for later. Restarting leaves the current match.
- No Texture now uses the original lossless map texture. Removing the old edge sampling correction fixes the offset lines on walls and floors. Existing KS textures migrate automatically without replacing custom map URLs.

The uninstaller also rechecks transient file locks for up to two seconds while Electron finishes closing.

After a successful in-place upgrade, Setup removes known leftover Electron 45.3.2 executables and backup libraries from the old installer only when both the name and SHA-256 match.
