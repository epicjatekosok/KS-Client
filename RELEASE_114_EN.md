## KS Client 1.1.4

- Reduced recurring frame stalls at the 1,000 FPS limit during active play with hardware acceleration and Chromium unlocked.
- The new timing adjustment stops when you leave the match, switch away or open Settings. Lower FPS limits and Unlimited keep their previous scheduling.
- Weapon Studio skips inventory checks while rendering weapons with automatic size and position settings.
- Animated textures take a shorter path through the renderer. Reusing a weapon texture still clears its previous size adjustment.
- Tests covered player colors, VITA skins at 50% size and weapon tinting. We could not reproduce the reported 500 ms ping spikes. Network behavior is unchanged.
