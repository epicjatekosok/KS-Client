# KS Client Beta 1.0.76

- Adaptive resolution responds sooner to sustained low FPS. Spatial audio skips repeated updates while stationary.
- Mouse input now reaches capped frames sooner. Diagnostics show how recent the movement is at draw time.
- Setup and Portable ask you to review the KS Client license once per license version. You can reopen it in Settings under Other.

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_176_HU.md)

## Match performance

Choose **Display → Game resolution preset → Adaptive** to let KS Client lower the internal resolution during sustained slowdowns. Three consecutive severe samples can trigger a larger step down. A single slow frame does not trigger a resize. If the smaller buffer brings too little benefit, the client restores the previous size. Another attempt requires at least 30 seconds and a substantial change in load.

When both the target FPS and display refresh rate are missing, Adaptive uses 60 FPS as a reference. Unlimited mode stays uncapped. Native and fixed resolution presets keep their selected sizes.

Spatial audio now shares a timer for listener position and orientation. It skips redundant updates while stationary and discards queued coordinates when you return to your previous position.

## Mouse input and diagnostics

With match input priority enabled, the precision recovery path for caps from 120 to 999 FPS now paces the next frame after the current draw callback. This lets the game use recent movement sooner. Changing the cap or leaving the match invalidates pending waits.

Automatic mode respects the game's explicit input choice. Otherwise it requests unaccelerated movement and falls back to standard movement when unsupported. High polling rates work through the same controls. The polling rate itself is set on the mouse.

In **Diagnostics / Info → Measure mouse look**, turn continuously for five seconds. The results include browser samples, mouse events, frames receiving movement, game callbacks, and the 95th percentile of event delivery time, movement age at draw start and motion intervals.

## Test results and limits

A live match on Windows 11 with a 1000 Hz mouse compared the two pacing methods in short alternating segments. Motion age measures the time from the browser event timestamp to the start of the game callback. Display latency falls outside this measurement.

| FPS cap | Median motion age, previous → new | Windows present interval P99, previous → new |
| --- | ---: | ---: |
| 144 | 6.8 → 0.6 ms | 8.08 → 8.74 ms |
| 180 | 5.6 → 0.6 ms | 7.08 → 7.52 ms |

Motion was fresher at draw time. Rare Windows presentation gaps grew in both capped samples. Scenes and mouse movements varied between segments. A separate local test used generated 4000 Hz motion at 144, 180, 360, 600 FPS and Unlimited. Physical mouse testing covered 1000 Hz.

In 21-second WebGL tests with software rendering, starting at 1080p, average FPS rose from 39.1 to 48.2 under 3× CPU throttling and from 38.6 to 47.0 under 6× throttling. Adaptive reached 540p, which softens the image. These simulated loads estimate behavior under stress. Results on entry-level hardware can vary. Occasional frames longer than 40 ms remained.

## Installation and updates

Use the Windows x64 Setup EXE or extract the Portable ZIP and run `KS-Client.exe`. Existing Beta users can check for updates in Settings. Both packages include the complete English EULA 1.0. Setup asks before installing, including on an upgrade from earlier terms. Portable asks on first launch. Acceptance is stored locally for the Windows user and shared between both editions. Ordinary updates with the same terms reuse that choice.

Open **Settings → Other → About KS Client → Copyright and licenses** to review all three documents offline. License acceptance runs at setup and launch, with no background license service or network check.
