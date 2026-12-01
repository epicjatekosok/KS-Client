# KS Client Beta 1.0.34

Select 1000 or 2000 FPS in Graphics → Performance. Custom limits up to 2000 are also supported. Restart if the client prompts you after enabling above-refresh rendering.

At these targets the unlocked pacer uses native animation frames without millisecond timers or synchronous frame waits. During pointer lock, if skipping an early frame stalls Chromium, the pacer can hold an early native grant for up to one frame interval (at most 1 ms). The high-rate test exercises a visible WebGL scene at 1000, 2000 and unlimited FPS with pointer-locked Windows relative input. It measures the input actually sent, browser mouse event rate, changing camera views, game frame rate and Chromium buffer swaps independently. Windows-generated input exercises the software path; physical mouse USB polling and monitor scanout require a hardware test.
