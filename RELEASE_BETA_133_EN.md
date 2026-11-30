# KS Client Beta 1.0.33

At a fixed target matching the monitor refresh rate, the synchronized client now forwards every native Chromium repaint. This avoids an additional skipped frame when an early repaint follows a late one. Above the monitor rate, a pointer-locked match at fixed targets from 120 to 1000 FPS keeps the next Chromium repaint pending. When a frame arrives early, a bounded Windows-client wait reduces the time that continuous mouse input can delay rendering.

The client no longer counts mouse motion in ordinary gameplay. Under **Gameplay → Game Integration → Mouse look input** you can use the game's choice, request unaccelerated raw movement, or request standard Windows movement. The change takes effect when you next capture the pointer in a match. The default preserves Kirka's input behavior.

**Advanced → Diagnostics → Measure mouse look** records five seconds of pointer-locked motion. Click back into the game, turn continuously, then reopen Diagnostics. Compare the rate of game callbacks with the number of callback intervals receiving mouse movement and the P95 gap between those updates. This records neither cursor coordinates nor the mouse's physical polling rate.

With **Smooth edges and textures** enabled, eligible game textures use trilinear mip transitions and up to 8× anisotropic filtering where supported. Pixel-art textures using nearest-neighbour sampling retain their filter. Reload the game to recreate existing WebGL resources.

The Windows release check compares keyboard-driven and mouse-driven movement in a local visible scene. It uses Windows relative test input when available and reports the input path alongside each result. Results from a physical mouse in a Kirka match depend on the game, machine and display.
