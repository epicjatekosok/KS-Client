## KS Client Beta 1.0.87

- Quick Settings opens above Display. Set startup fullscreen, menu and game resolutions, Smooth edges, texture filtering, Custom visuals and No Texture in one place.
- Choose an FPS limit or enable the experimental Chromium unlock. Adjust rendering in Settings, menu protection with Unlimited active, lobby and background limiting, and all three menu and background FPS targets.
- Jump to the full Custom Crosshair editor, including live preview and saved presets, or pick a built-in color palette. The original pages are still available. Stars identify the shared controls and groups.
- The Kirka Stats button next to a player ID uses the KS accent on your own and other players’ profiles. It follows theme changes and stays separate from the ID copy button.
- During matches, KS skips repeated WebGL texture unpack settings when the same values already apply. Changes still reach WebGL, and the cache resets after context loss. The FPS limit, resolution, simulation and hit registration are unchanged.
- Unlimited FPS can still drop below 1,600 in busy scenes. The slowest frames improved in the two tests below, but the average rate was similar.

### Unlimited FPS measurements

Two 90-second live matches ran at 2560×1440 on an RTX 5070 Ti. After a two-second warm-up, each second alternated the previous and optimized WebGL path in four 250 ms blocks (A, B, B, A). This gives each path about 44 seconds in the same match.

| Smooth edges / filtering | Average FPS | 1% low | 0.1% low | P99 interval | Longest interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Off / default | 1708.5 → 1715.3 | 610 → 674 | 290 → 376 | 1.2 → 1.1 ms | 7.1 → 8.6 ms |
| On / 8× | 1617.1 → 1614.0 | 601 → 642 | 279 → 354 | 1.2 → 1.2 ms | 7.3 → 6.5 ms |

These are Chromium animation callback intervals. The lows use the mean of the slowest 1% and 0.1% of intervals. Displayed frames can differ. The scenes varied between matches, so the two rows do not isolate the cost of anti-aliasing or filtering. The longest interval increased in one test. No consistent average FPS gain was measured.
