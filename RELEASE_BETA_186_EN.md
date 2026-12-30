## KS Client Beta 1.0.86

- Reduced periodic stalls during unlocked, hardware-accelerated matches. The fix is active only while the game has focus and pointer lock. It stops in the lobby and when an FPS limit takes effect.
- First launch now starts with language selection and four graphics presets. Balanced shows the correct native-resolution description in each supported language.
- Review Custom visuals, No Texture, the FPS limiter and the experimental Unlimited FPS unlock before applying the preset. No Texture waits for Apply so the page stays open during setup.
- Choose whether to reduce rendering in Settings, protect menus with Unlimited active, limit lobby rendering and limit unfocused rendering. Set separate FPS limits for the lobby, Settings and the background.
- Apply saves your choices together. If a change requires a restart, you can restart KS Client immediately or later. Upgrading keeps existing settings.
- Open Kirka Stats directly beside the player ID on your profile or another player’s profile. The bottom-right shortcut remains available and the original copy button still works.

### Match measurements

Two 40-second matches on a GeForce RTX 5070 Ti alternated the previous and revised scheduling in the same match. Each mode contributed roughly 19 seconds per match after warm-up. With smoothing off and default filtering, intervals of at least 16 ms fell from 13 to 0. With smoothing on and 8× filtering they fell from 10 to 0. The worst intervals fell from 17.6 to 6.1 ms and from 17.9 to 7.0 ms respectively.

Average frame callback rates were slightly lower, from 1822 to 1781 and from 1836 to 1815 per second. These short runs measured Chromium callback timing. Monitor output and results on other PCs can differ.
