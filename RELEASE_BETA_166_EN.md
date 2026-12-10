# KS Client Beta 1.0.66

- During pointer-locked play, KS reuses its HUD bindings between discovery passes. Score and kill-feed observers continue to handle changes. Unlocking the pointer or switching routes still refreshes the HUD immediately.
- The regional HTTP button now measures on click. An idle lobby no longer makes periodic room-list requests for this indicator. In-match server latency depends on the network route and server.
- Native settings visibility changes reuse the existing panel observers. Opening the native menu pauses public Stats shortcut discovery. Selecting the current KS settings tab again keeps the existing controls.
- Capped rendering requests the next native repaint as soon as the game queues it. A dedicated timing thread handles fractional deadlines when the Windows compositor repeatedly grants frames late during mouse movement. Settings now includes a 600 FPS preset alongside custom targets.
- While the pointer is locked, score fields are rediscovered individually. Entering a match cancels pending public Stats transfers, including regional room lists and inventory reads. Public Stats resumes on return to the lobby. Periodic analytics saves use idle time during a match.
- Switching a fixed rendering resolution back to Native now asks the game to rebuild its canvas at the restored window size.
- The Kirka FPS overlay reuses its HUD element. Custom match effects reuse the shader source already supplied by the game and check the linked result once. The capture analyzer accepts PresentMon 2.x legacy interval headings.
