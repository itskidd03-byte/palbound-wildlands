# Attributions, References and Licenses

PALBOUND: WILDLANDS is an original game. It takes genre inspiration from block-building survival games and creature-collection adventures, but all code, 3D models, textures, icons, sounds, music and SVG illustrations in this repository were created for this project. One exception: the game icon (`public/assets/icons/`) was supplied by the project owner and generated with ChatGPT image generation.

It is not affiliated with, sponsored by or endorsed by Mojang/Microsoft (Minecraft), Pocketpair (Palworld) or any third-party asset publisher listed below.

## Reference packs (visual research only — not bundled)

These links come from the project brief. They were used to study style, scope and feature planning. No files from them are included in this repository.

| Pack | Publisher / page | Suggested use in research | License / status |
| --- | --- | --- | --- |
| EpicVoxel — Low Poly Voxel Summer Nature Pack (Forest, Islands & Caves) | Unity Asset Store: https://assetstore.unity.com/packages/3d/environments/landscapes/epicvoxel-low-poly-voxel-summer-nature-pack-forest-islands-caves-208273 | Main visual target: voxel environment, forests, islands, caves, mobile-friendly style | Paid Unity pack. Subject to the Unity Asset Store EULA. Not bundled. |
| Mint — Fantasy Creatures (low-poly) | https://mint.gg/free-3d-models/collection/fantasy-creatures/low-poly | Creature silhouette and rarity ideas | CC0 listings; verify the license on each model page. Not bundled. |
| Mint — Fantasy Monsters (low-poly) | https://mint.gg/free-3d-models/collection/fantasy-monsters/low-poly | Monster silhouette and boss ideas | CC0 listings; verify per model. Not bundled. |
| Low Poly Cave Pack (Polyworks) | https://assetstore.unity.com/packages/3d/environments/landscapes/low-poly-cave-pack-polyworks-54613 | Cave props, rocks, modular underground sets | Paid Unity pack. Not bundled. |
| Voxel Play 4 — Voxel Engine | https://assetstore.unity.com/packages/tools/game-toolkits/voxel-play-4-391842 | Feature planning: destructible terrain, collapsing structures, water | Unity toolkit. Research only. |
| Facet — Voxel Terrain Editor | https://assetstore.unity.com/packages/tools/terrain/facet-low-poly-terrain-editor-voxel-poly-403534 | Terrain editor and biome planning | Unity toolkit. Research only. |
| Stylized Low Poly Forest and Village Pack | https://assetstore.unity.com/packages/3d/environments/stylized-low-poly-forest-nature-buildings-village-pack-244486 | Village and settlement architecture references | Paid Unity pack. Not bundled. |

Reference images in the original brief (Palworld base guides, Minecraft seed maps, ore guides, etc.) were used as genre context only.

## Software and fonts

| Component | License | Link |
| --- | --- | --- |
| Three.js 0.188.0 | MIT | https://threejs.org/ |
| Vite 7.2.4 | MIT | https://vite.dev/ |
| TypeScript 5.9.3 | Apache-2.0 | https://www.typescriptlang.org/ |
| Bungee (David Jonathan Ross) | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Bungee |
| Nunito (Vernon Adams et al.) | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Nunito |

Fonts are requested from Google Fonts at runtime and fall back to system fonts when offline.

## Game icon (owner-supplied)

| Asset | Source | Use |
| --- | --- | --- |
| `public/assets/icons/icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `favicon-64.png`, `favicon-32.png` | Supplied by the project owner. Created with ChatGPT image generation: https://chatgpt.com/s/m_6b3418a2743081918015b6c7d2ea030e | Favicon, home-screen icon, web app manifest icon, loading screen and menu badge. |

## Original work

- Game design, code and procedural generation: PALBOUND: WILDLANDS project (MIT License).
- Vector illustrations (`public/assets/*.svg`), icons (`src/ui/icons.ts`) and interface art: original work for this project (MIT License). Excludes the owner-supplied game icon listed above.
- All audio is synthesized at runtime in `src/audio.ts`; no samples or recordings are included.

If you import any third-party asset into your own fork, add the asset's license and attribution to this file and confirm the license allows your intended use (including commercial use and mobile distribution).
