# KS Client Beta 1.0.79 – Graphics cards, first launch and bug reports

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_179_HU.md)

- Choose a GPU by name in Graphics → Browser Settings.
- Pick a graphics preset on first launch.
- Bug report opens KS Discord.

## Graphics card

Open **Settings → Graphics → Browser Settings → Graphics card**. Automatic keeps the existing GPU choice and power preference. To switch, select the integrated or dedicated card by name, apply the change and restart KS Client. This setting applies only to the client. It leaves Windows and other applications unchanged.

The client checks the selected device again at startup. If it is unavailable, the client falls back to automatic selection. Hardware acceleration is required. The driver and rendering backend can affect which card is available. You can check the active renderer in Diagnostics / Info.

## First launch

The first lobby after sign-in offers four presets. Performance favors FPS at 720p. Balanced uses native resolution with moderate filtering. High adds detailed effects and stronger filtering. Custom keeps manual control. Each choice includes a description and a recommendation. You can skip the prompt or change the profile later in Graphics → Performance.

Existing players keep their saved settings. Switching presets does not change the selected graphics card.

## Bug reports

In the settings sidebar, **Bug report** sits between the language selector and Reset all settings. It opens the same Discord invitation as the lobby button. You choose what to share. The button sends no logs or report automatically.
