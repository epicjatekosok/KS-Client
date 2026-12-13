# KS Client Beta 1.0.77

- Matches skip unchanged data texture uploads and pause covered previews while the game captures the mouse.
- Adaptive resolution avoids redundant resizes and tests a further step sooner if 720p helps but remains slow.
- Fixed FPS pacing accounts for time spent reaching Electron. Mouse timing includes the final movement in each sample.

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_177_HU.md)

## Match rendering

The game can submit the same 8×8 floating-point data texture repeatedly. KS compares all 256 components before skipping an upload. Changed data still reaches WebGL. Render targets, alternative writes, context loss and incompatible upload settings invalidate or bypass reuse. The client also reduces background timer work for spatial audio. Unlimited still uses native animation frames without an extra FPS limit.

## Lower frame rates

For software rendering, KS tracks unfinished work from the start on game surfaces of at least 960×540 pixels by area. Smaller surfaces use burst and stall detection. When the oldest of three completion markers is still pending, KS gives the browser time to process input and other events. The wait is bounded. The client releases markers when animation ends, a frame is cancelled or the graphics context changes. This path stays inactive on hardware-accelerated GPUs. It trades some submission throughput for a shorter queue under severe load.

Adaptive resolution waits for sustained load. If a move to 720p is useful but three consecutive samples still show severe load, it can reuse those samples to try 540p. It rolls back to 720p if that step does not help enough. Repeated buffer-ready notifications no longer restart an active calibration. Manual frame limits mark the graphics selection as Custom when they replace a preset.

## Mouse input

Native pointer lock remains automatic from 125 to 4000 Hz. No additional sensitivity, smoothing or generated movement is applied. During fixed-rate recovery, time already spent delivering a request to Electron reduces the remaining wait. The diagnostic distinguishes browser reports from frames with movement. The screen refresh rate and the USB polling rate are separate measurements.

## Verification limits

Three live Windows matches used a physical 1000 Hz mouse. The first two were diagnostic runs. In the last 90-second comparison we alternated the affected rendering paths in one match on a Ryzen 9 7900 and RTX 5070 Ti. The client skipped 20,562 repeated uploads in the updated segments. Scene load differed. The updated segments had almost twice as many data texture requests.

| Uncapped, focused gameplay | Earlier path | Updated path |
|---|---:|---:|
| Average game callbacks per second | 1859.7 | 1825.0 |
| 1% / 0.1% low FPS | 390.9 / 73.1 | 436.6 / 92.7 |
| P95 / P99 frame interval | 0.8 / 1.1 ms | 0.8 / 1.1 ms |
| Longest frame interval | 23.9 ms | 18.1 ms |
| Intervals longer than 12 ms | 57 | 43 |
| Windows P99 time between presents | 5.25 ms | 4.89 ms |
| P95 age of movement at draw time | 0.7 ms | 0.7 ms |

Average FPS fell by 1.9% in this comparison. The slowest short sampling window rose from 1249 to 1347 FPS. Brief pauses around 17 ms still occurred. These observations cannot establish a universal speedup or identify every cause of a slowdown. Game callbacks, Windows presents and physical display updates are different measurements.

Local generated motion tests and separate Windows input tests cover 125, 250, 500, 1000, 2000 and 4000 Hz targets. A physical mouse above 1000 Hz was unavailable. The 4000 Hz local test delivered about 3999 browser samples per second uncapped. This does not imply 4000 distinct images per second or measure total mouse-to-screen latency. CPU-restricted software rendering tests cannot establish performance on a specific integrated GPU or exclude all black flashes.

In a separate warmed-up WebGL scene with two changing data textures and 1000 Hz generated movement, four 12-second runs per version averaged 1733.5 and 1727.3 callbacks/s respectively. P95 frame interval averaged 0.725 ms in both versions. This test showed no clear average FPS gain.

## Software rendering under pressure

In the [paired 720p software rendering test](https://github.com/epicjatekosok/KS-Client/actions/runs/49102621453), Chromium used SwiftShader with two or four logical CPUs. With a synchronous pixel check every 53 frames, two runs per version showed shorter severe stalls at the cost of lower callback throughput and higher P95 intervals.

| CPU allocation | Mean FPS | P95 interval | P99 interval |
|---|---:|---:|---:|
| 2 logical CPUs, 6× script slowdown | 62.5 → 58.1 | 14.6 → 28.2 ms | 525.9 → 58.4 ms |
| 4 logical CPUs, 3× script slowdown | 105.3 → 84.7 | 6.6 → 17.4 ms | 400.2 → 37.3 ms |

With only a final pixel check after warm-up, the earlier code submitted work much faster than the renderer could finish it. Time to complete that last check fell from 12.26 seconds to 49 ms on two CPUs and from 14.29 seconds to 33 ms on four. Even including that wait, submission throughput fell from 126 to 59 and from 159 to 86 frames/s respectively. These are synthetic stress cases. The new path prioritizes recent input and a bounded work queue when the software renderer is overloaded.

## Windows

Use Setup or extract the Portable ZIP into a separate directory. Both use the same Electron runtime and existing license version. No Windows 7 package is included.
