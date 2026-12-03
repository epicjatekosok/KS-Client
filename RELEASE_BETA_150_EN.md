# KS Client Beta 1.0.50

- Discord Rich Presence starts automatically through the local Discord desktop app. The activity sends only the KS Client name, official logo and the start time of the client session.
- Presence reconnects after Discord opens or restarts. The timer keeps the original session start across reconnects and page changes. Closing the client or switching activity off clears the presence. A second KS Client window does not publish a second presence.
- Settings → Advanced → General has one Discord Rich Presence switch. It is on by default and retains an explicit saved choice to turn it off. Discord controls the visibility of the activity.
- Setup and Portable include the same Discord application configuration and IPC implementation. The release checks exercise the bundled Electron runtime against a Windows named-pipe test peer. The test peer verifies the activity payload and lifecycle. The live Discord profile card and privacy visibility require a signed-in Discord desktop session.
