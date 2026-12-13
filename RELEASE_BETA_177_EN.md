# KS Client Beta 1.0.77

- Matches skip unchanged data texture uploads and pause covered previews while the game captures the mouse.
- Adaptive resolution avoids redundant resizes and tests a further step sooner if 720p helps but remains slow.
- Fixed FPS pacing accounts for time spent reaching Electron. Mouse timing includes the final movement in each sample.

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_177_HU.md)

## Match rendering

The game can submit the same 8×8 floating-point data texture repeatedly. KS compares all 256 components before skipping an upload. Changed data still reaches WebGL. Render targets, alternative writes, context loss and incompatible upload settings invalidate or bypass reuse. The client also reduces background timer work for spatial audio. Unlimited still uses native animation frames without an extra FPS limit.

## Lower frame rates

Adaptive resolution waits for sustained load. If a move to 720p is useful but three consecutive samples still show severe load, it can reuse those samples to try 540p. It rolls back to 720p if that step does not help enough. Repeated buffer-ready notifications no longer restart an active calibration. Manual frame limits mark the graphics selection as Custom when they replace a preset.

## Mouse input

Native pointer lock remains automatic from 125 to 4000 Hz. No additional sensitivity, smoothing or generated movement is applied. During fixed-rate recovery, time already spent delivering a request to Electron reduces the remaining wait. The diagnostic distinguishes browser reports from frames with movement. The screen refresh rate and the USB polling rate are separate measurements.

## Verification limits

Two live matches on a high-end Windows PC with a 1000 Hz mouse showed mixed averages. The second comparison recorded fewer slow intervals, but brief stalls between animation callbacks remained. A repeatable improvement in every match has not been demonstrated. Higher input rates use generated motion. Restricted CPU and software rendering tests cannot establish performance on a specific integrated GPU or exclude all black flashes.

## Windows

Use Setup or extract the Portable ZIP into a separate directory. Both use the same Electron runtime and existing license version. No Windows 7 package is included.
