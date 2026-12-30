# KS Client Beta 1.0.81 – Installer reliability

[Magyar változáslista](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_181_HU.md)

- Setup keeps file replacement and rollback safe from window closure and simultaneous installs.

Setup now stays open through file replacement and cleanup. It allows one installer at a time to work in each destination folder. If restoring the previous files fails, Setup reports the error and withholds the option to launch the partially updated client.

## Installer verification

The offline Setup EXE embeds the exact Portable ZIP plus its own native Windows installation code. Release checks cover that byte-for-byte match, fresh extraction, in-place updates and Microsoft Defender scanning when available. The release includes the binary checksums and Authenticode status.

Trapmine previously reported a machine-learning detection for older Setup EXEs. The older reports were sent to the vendor for review. These installer reliability fixes address verified installation behavior. The vendor verdict is pending.
