# KS Client Beta 1.0.67

- The desktop stamina and health bars retain their game values, colours and transition durations. A full transition now takes 36 evenly spaced width steps for stamina or 18 for health. This bounds layout work on an uncapped renderer.
- Custom hitmarkers stop the hidden game marker's animation while the replacement is visible. Screen Edge damage indicators now share one viewport measurement per update during camera turns.
- Automatic installer downloads pause in matches with either input-priority setting. With input priority enabled, an automatic release lookup already in progress is cancelled on match entry and retried after returning to the lobby. Manual update actions stay available.
