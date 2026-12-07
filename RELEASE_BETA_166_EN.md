# KS Client Beta 1.0.66

- During pointer-locked play, KS reuses its HUD bindings between discovery passes. Score and kill-feed observers continue to handle changes. Unlocking the pointer or switching routes still refreshes the HUD immediately.
- The regional HTTP button now measures on click. An idle lobby no longer makes periodic room-list requests for this indicator. In-match server latency depends on the network route and server.
- Native settings visibility changes reuse the existing panel observers. Opening the native menu pauses public Stats shortcut discovery. Selecting the current KS settings tab again keeps the existing controls.
