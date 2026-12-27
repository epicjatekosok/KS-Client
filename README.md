# KS Client 1.1.9

## KS Client 1.1.9

### Changes since 1.1.8

- The new Ultra High preset combines up to 200% supersampling, 16× texture filtering, Smooth edges and TAA with 35% sharpening. Existing presets remain available.
- Game resolution and supersampling now have separate controls. Choose 100% to keep the base resolution or 125%, 150%, 175% or 200% for additional detail. At 200%, a 1080p game renders at 4K. The internal image is capped at about 16.8 megapixels.
- Texture filtering now reaches 16× on supported graphics cards. It improves detail on angled map surfaces, player models, hands and weapons.
- Mipmap LOD Bias lets you reduce shimmer on distant terrain, including when supersampling is active. Higher values give distant textures a softer appearance.
- Fixed missing terrain, steps, foliage and grates after restarting or switching texture filtering back to Game default.
- Smooth edges now offers 2×, 4× and 8× MSAA where supported. The recommended 4× setting balances edge quality and GPU load.
- SMAA smooths jagged edges in the current frame, including on hands and weapons. It uses less GPU time at high supersampling levels.
- Temporal anti-aliasing (TAA) reduces shimmer during movement. Improved stability during fast turns and strafing, with less ghosting on moving objects. The first-person model stays outside the temporal filter.
- Adjust TAA sharpening for the map and players, or choose contrast-adaptive sharpening (CAS) for the full scene, including your weapon. CAS replaces TAA sharpening and skips processing at 0% strength.
- Improved TAA performance and reduced camera stutter when high frame rates overload the GPU queue, including at native resolution.
- Fixed scaling of KS kill animations, crosshairs, FPS counters and the match HUD when game resolution differs from window size or supersampling is enabled. Custom kill icons now keep their selected size even at 100% supersampling.
- Quick Settings and Display group resolution, textures, anti-aliasing and sharpening together. Each graphics option includes a short explanation and an estimated GPU load.
- Discord Rich Presence now includes Discord and Download buttons.
- Updated the KS Client license and EULA to version 1.1 and revised the third-party notices.

[License and EULA](https://github.com/epicjatekosok/KS-Client-Updates/releases/download/v1.1.9/LICENSE) · [Third-party notices](https://github.com/epicjatekosok/KS-Client-Updates/releases/download/v1.1.9/THIRD_PARTY_NOTICES.md)

The tag archive contains release documentation. Download the installer from Assets. [Primary release](https://github.com/epicjatekosok/KS-Client-Updates/releases/tag/v1.1.9)
