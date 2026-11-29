# KS Client Beta 1.0.32

High fixed FPS targets request native Chromium animation frames continuously near the next deadline. Lower-rate menu and background caps can still sleep between frames. Unlimited removes the KS match callback cap. The active monitor, GPU, driver and Windows presentation mode determine how many frames reach the screen.

The client reuses visible HUD elements during each match-state update and avoids repeatedly looking up keystroke indicators. The Windows verification run measures WebGL scene throughput and samples Chromium compositor buffer swaps separately. The included PresentMon tools can measure native presentation and displayed frames on compatible Windows systems.

Choose **Graphics → Performance → Graphics quality → Adaptive** to try a lower in-match render resolution when the measured game callback rate stays below the target. The client restores the previous resolution if the trial provides insufficient benefit. Leaving the match restores native resolution. Existing fixed quality choices keep their own settings.

**Advanced → Diagnostics → Measure game window** samples the Chromium compositor in your current game window. Reopen Diagnostics to see buffer swaps per second and P95 swap interval. Use the PresentMon capture for Windows displayed FPS. The sampling code runs on demand and keeps only the numeric swap summary.
