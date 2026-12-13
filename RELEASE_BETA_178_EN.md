# KS Client Beta 1.0.78 – Match timing and menu responsiveness

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_178_HU.md)

- The FPS limiter leaves the game thread free to process input and network events between frames. Menu previews can no longer pause a shared match callback.
- Reduced idle CPU use in the lobby and menus. KS settings reclaim focus over game dialogs and can be closed from the search field.

## Match timing

After a late frame, the previous limiter could repeatedly wait for the next draw through synchronous IPC. Drawing could continue while WebSocket events stalled. A worker now handles deadlines asynchronously. The scheduler discards late replies for cancelled requests and retains Chromium's animation timestamps.

With Chromium unlocked and a match limit set, input now requests compositor work only when needed. A late native draw above 60 FPS can request two compositor updates. This replaces the continuous invisible animation used by an earlier test build. Unlimited mode has no new FPS cap.

The same input handling now applies to software WebGL. In a Windows WARP test with generated mouse movement, an earlier 1.0.78 candidate dropped to about 55 FPS at 180, 280 and 360 FPS targets. The corrected build reached all three targets in that scene. Actual throughput still depends on the CPU and scene complexity.

Health and stamina bars show the current fill immediately on that capped path. Short notification and damage effects update alongside scheduled game paints. This reduces extra work between frames without changing input, movement or how the server processes a hit.

A separate regression test reproduced a case in which a covered menu preview stopped a callback shared with the game in 1.0.77. Preview throttling now stays out of the match while the game holds pointer lock.

## Lobby and settings

The client no longer forces every compositor stage to run across the entire window. The lobby, Kirka menus and KS settings can idle between frames. Kirka Stats now respects the settings limit too.

The lobby limit applies during startup and navigation. Store cards avoid repeated blur and shadow passes, and off-screen YouTube previews in Kirka TV wait until they approach the viewport. The active player is left alone.

KS settings take focus above an existing game dialog and release a late mouse capture. Opening settings closes Kirka Stats. The settings shortcut works in the search field, and closing settings clears transient lists even if restoring a preview fails.

## Verification and limits

In the idle lobby test, the renderer and GPU processes averaged 0.30% CPU, matching 1.0.77. Some menus still produced brief spikes when loading. In a separate local stress test at 280, 360 and 400 FPS, CPU use was 0.29–0.42 percentage points higher than in 1.0.77, while frame times and local message delivery improved at the 99th percentile.

In a 75-second Windows match, the client averaged 2.5% CPU at the 60 FPS target, 5.6% at 360 and 13.5% without a cap. The measured game callback rates were 59.9, 351.9 and 1,634.7 per second. Short spikes still occurred. After that match, the custom KS elimination symbol was also moved onto the frame schedule. The last change was checked in a separate Electron test with the real symbol animation.

Before the menu revision, separate Windows matches targeting 280 FPS showed average game callbacks changing from 278.8 to 279.6 per second. The longest gap between JavaScript message events on the busiest WebSocket fell from 1,572 to 108.1 ms. The 1% low rose from 131.1 to 180.5 FPS. In that 90-second test the player reported movement comparable to unmodified Kirka and normal hit feedback.

Two 37–39 ms stalls remained in a profiled unlimited match. Most samples during these stalls were in WebGL texture uploads. Peak FPS can still vary. Network payloads, player movement, hitboxes and game rules are unchanged. Individual server hit acknowledgements were unavailable for independent verification.
