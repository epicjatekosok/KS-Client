# Beta 1.0.53 effects development

The development branch starts at the published Beta 1.0.52 tag. This document describes the draft build.

| Effect | Integration | Verification |
| --- | --- | --- |
| Kill animation | The existing local kill counter triggers the selected animation. The preview and the in-match symbol share the size, color and duration controls. | The Chromium regression distinguishes a local kill increment from a death increment. |
| Hitmarker | The client styles Kirka’s visible SVG hitmarker when the native setting is on and hit prediction is off. Game mode restores the original. If the custom image cannot decode, the native SVG stays visible. | A confirmed hit in a private bot match created the native marker with a 28 px custom heart. |
| Damage indicator | The client styles the native damage SVG path. The game controls its rotation, activation and removal. Screen Edge positions the symbol along the same visible bearing. | A private match rendered the selected green arrow on a native group rotated by approximately 92 degrees. Screen Edge placement and reset have separate Chromium coverage. |
| Damage numbers | The client paints the digits that Kirka requests while building its 2D atlas. Size, typeface, weight, color, gradient, outline, shadow, glow and opacity apply during atlas creation. Reload the match after editing. The game supplies the damage value, position and display duration. Optional Fade Out and Pulse shape only the native sprite's opacity curve. The Windows and Chromium regressions check that a 50% source-opacity sprite renders at 25% in Fade Out with its color preserved. | Two private matches displayed magenta Orbitron digits on confirmed hits. Screenshots exposed touching digits at large sizes. A third private match showed the game-provided value 26 at size 185, with 23 screen pixels between the magenta glyphs after the fix. The Chromium regression checks the gap and painted pixels for the six bundled families and two bitmap styles at both weights. |
| Bullet and trail | The game supplies a shared tracer mesh. The client styles its leading segment and wake independently. Width and length controls stay within the visual bounds of that mesh. The game controls its world path. | Private matches after the near-camera adjustment tested each edit independently. Native tracer draws changed pixels toward cyan with only the head customized, and toward green with only the trail customized. The original game settings could disable those draws entirely. |
| Bullet holes | Kirka renders impacts as a pool of twenty instanced quads using a shared basic material. The custom drawing is restricted to that draw, black diffuse color and native 0.7 opacity. Pattern, outline and glow are confined to the original decal. | A private match displayed magenta impact marks. Turning off native Holes removed the impact draw while the custom preference remained active. A WebGL regression checks the following draw, a different instance count and a different base color. |

## Compatibility and saving

The native switches are read-only to KS Client. The panel distinguishes an explicit Off from an unknown value. For the shared bullet material and the digit atlas it also reports whether the selected resource was created or a reload is pending. Color changes while already in Game mode do not require a reload. Switching a loaded custom resource back to Game still requires reloading.

The previous settings panel restored its opening snapshot when closed with X or Escape. Edits to effect options now persist on those two paths. Explicit Cancel restores the opening values. Restore defaults for an individual effect works independently of the other sections.

The numeric glyphs are available offline. The six bundled families have license notices in `electron-app/assets/damage-digits-licenses.md`. The client draws Pixel and Arcade from local bitmaps. Arial, Impact, Consolas and the legacy Georgia option use the installed system fonts.

## Performance coverage

In the roughly 60 Hz headless Chromium HUD fixture, both the 1.0.52 cross and the new heart had a 99th-percentile callback interval of about 16.8 ms. The fixture generates visible markers and indicators. It does not measure uncapped gameplay, a physical display or the performance of a particular player's GPU.
