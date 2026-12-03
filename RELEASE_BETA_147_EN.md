# KS Client Beta 1.0.47

- The lobby frame target clears as soon as the game route opens. Match HUD updates and pointer movement no longer feed global KS menu discovery. The lobby floor uses fewer painted layers and skips repeat measurements while its geometry stays unchanged.
- Quality presets now control WebGL smoothing independently of game resolution. The default resolution follows the monitor. Native follows Kirka's own WebGL preferences. Medium, High and Ultra request up to 2×, 4× and 8× anisotropy for eligible textures. Reload the game after changing quality to recreate the WebGL context.
- Ultra Low suspends custom Kirka styling, cosmetic hooks, optional HUD overlays, background discovery and settings effects. Switching profiles restores the saved appearance and overlay settings.
- The native ESC overlay, player list, weapon and grenade cards, invitations, map rating and Continue button use the current KS theme.

The public Windows beta includes the Setup EXE and Portable ZIP.
