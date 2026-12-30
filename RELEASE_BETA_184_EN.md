## KS Client Beta 1.0.84

- Restored public room counts, maps, room IDs and regional response times after Kirka 0.44.6 changed its room list. All six regions returned readable lists during testing.
- Fixed player profiles opened from leaderboard and clan links. Inventory lookup now also works when the first request uses a long player ID.
- Kirka Stats distinguishes published KDR from the ratio of total kills to deaths. Ranked tables prefer an explicit rating when the data source supplies one.
- Opening Ranked directly now respects the lobby FPS setting. Entering a match still uses the selected game limit.
- Kirka TV starts the main player first and loads visible previews in sequence to reduce CPU spikes when opening the tab and scrolling.
- Uncapped match tests found occasional 17–18 ms gaps with both original and custom shot effects. These gaps remain under investigation.

### What the performance tests showed

On a Windows 11 PC with an RTX 5070 Ti, a live match alternated four-second blocks of original rendering and Fire, Fire Trail and Burn. The frame limit and GPU VSync were off. After warm-up, each mode had 16 seconds of data. Rates count game frame callbacks. Physical monitor refresh was not measured.

| Metric | Original | Custom |
| --- | ---: | ---: |
| Mean callbacks/s | 1,976.8 | 1,960.1 |
| 1% low / 0.1% low | 443.4 / 96.1 | 462.6 / 108.2 |
| P95 / P99 / P99.9 interval (ms) | 0.8 / 1.1 / 2.0 | 0.8 / 1.1 / 2.1 |
| Intervals over 16.67 ms | 17 | 13 |
| Longest interval (ms) | 17.8 | 18.0 |
| Client CPU / whole GPU | 15.29% / 38.79% | 15.22% / 34.93% |

During held fire alone, the means were 2,032 and 1,895 callbacks/s. Firing time and scenes differed. The custom materials added a small cost in a separate WebGL test. The live samples cannot attribute the entire difference to those materials. Both modes also showed gaps when the fire button was up. In a separate minute-long comparison, the two modes averaged 2,047 and 2,043 projectile draws/s and about 80 W of GPU power each.

On Kirka TV, peak sampled client CPU fell from 7.99% to 5.72% across opening and scrolling. The average rose from 1.34% to 1.56% as loading spread out. The main player remained available immediately. Native Settings averaged 0.50% client CPU in the focused menu test. Results vary by hardware, scene and content.

### Updating

Use the single x64 installer for both a fresh installation and an upgrade. Existing desktop and taskbar choices remain available. No game rules, hit detection or network messages were changed. The in-app update history includes this release in English and Hungarian.
