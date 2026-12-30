## KS Client Beta 1.0.83

- One Windows x64 installer handles both new installs and beta updates. Desktop shortcuts and taskbar pinning are separate choices. Windows asks you to confirm the pin.
- Bullet, Bullet Trail and Bullet Holes now work with Kirka’s new material pipeline. The projectile head keeps its own color and opacity as the trail fades.
- Texture filtering now covers blended mipmaps used by Kirka 0.44.6. Choose Game default, 2×, 4× or 8× independently of edge smoothing. Reload Kirka after changing the setting.
- Lobby themes now cover private trades, clan lists, auctions, news, terms, quests, chest odds, the live feed and native settings.
- Trade inventory and offer cards have Kirka Stats shortcuts. Market filters and confirmation dialogs take priority over card shortcuts.
- Opening large menus takes less styling work. Scrolling past Kirka Stats buttons no longer rescans the whole item list.
- The newest patch notes open first in KS Settings under Updates → Update History.

### Installation and update history

Use the single beta Setup EXE for both installation and updates. You can select either shortcut or both. Where direct pinning is unavailable, the installer offers to show the launcher in File Explorer for manual pinning. Silent setup leaves the taskbar alone. The in-app history also adds the missing 1.0.82 entry.

### Performance checks

Four short live sessions on one Windows 11 PC with an RTX 5070 Ti compared the original effects with Fire, Fire Trail and Burn. We sampled about 38 seconds of active play per run. These figures measure game frame callbacks. They do not measure physical display refresh.

| Mode | Average FPS | 1% low | P99 interval | Longest interval |
| --- | ---: | ---: | ---: | ---: |
| Chromium at 144 Hz, original | 143.9 | 125.1 | 7.2 ms | 20.7 ms |
| Chromium at 144 Hz, custom | 144.0 | 131.7 | 7.2 ms | 15.8 ms |
| Unlimited, original | 2199.4 | 474.5 | 0.9 ms | 18.1 ms |
| Unlimited, custom | 2122.9 | 491.0 | 1.0 ms | 18.2 ms |

The unlimited custom run averaged 3.5% fewer callbacks. It included 12.6 seconds with the fire button held, compared with 7.4 seconds in the original run. During those intervals, pauses longer than 16.7 ms occurred about 1.03 and 1.08 times per second respectively. Similar pauses occurred between shots in both runs. The scenes differed, so the cause of the average FPS difference and the recurring pauses remains unresolved.

In a separate offline test, median time to create and lay out a synthetic 1,800-card market fell from 44.2 to 29.6 ms. A 280-control settings fixture fell from 21.1 to 15.2 ms. Live menu changes can still produce short load spikes.

### Verification

The Windows 11 test installer passed a per-user clean install, an upgrade from 1.0.82, file integrity checks and removal. WebGL tests checked the projectile and trail colors, impact material isolation and texture filter levels. Trade buttons and confirmation dialogs were tested with offline fixtures. Live private trades, a completed Windows pin request and Windows 10 were not verified in this round.
