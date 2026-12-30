# PALBOUND: WILDLANDS — Asset Library Manifest

All assets listed here are original works created for PALBOUND: WILDLANDS and are released under the MIT License (see `LICENSE`). No third-party game models, textures, sounds or icons are included in the build. One exception: the game icon in `public/assets/icons/` was supplied by the project owner and generated with ChatGPT image generation. It is not procedural art; see `ATTRIBUTIONS.md`.

## Game icon (owner-supplied)

| File | Size | Use | Description |
| --- | --- | --- | --- |
| `icons/icon-512.png` | 512 × 512 | App icon, loading screen | Rounded-square key art: PALBOUND WILDLANDS wordmark, voxel explorer, Pals, village, floating islands and red moon. Generated with ChatGPT image generation and supplied by the project owner. |
| `icons/icon-192.png` | 192 × 192 | Web app manifest, menu badge | Same art, small size. |
| `icons/apple-touch-icon.png` | 180 × 180 | Home-screen icon (iOS) | Same art. |
| `icons/favicon-64.png`, `icons/favicon-32.png` | 64 × 64, 32 × 32 | Browser tab icon | Same art. |

## Downloadable vector art (`public/assets/`)

| File | Size | Use | Description |
| --- | --- | --- | --- |
| `hero.svg` | 1600 × 900 | Menu / key art | Sunrise voxel Wildlands with floating islands, Palbox crystal tower, waterfall, mountains, fox-like and bird-like Pals on the foreground cliff. |
| `palbound-logo.svg` | 640 × 200 | Logo / asset library | Crystal-paw emblem with the PALBOUND WILDLANDS wordmark. |
| `card-pals.svg` | 800 × 500 | Asset library | Fox, round bird and rock golem archetypes with a Pal Sphere. |
| `card-blocks.svg` | 800 × 500 | Asset library | Isometric preview set of 16 representative voxel block types. |
| `card-base.svg` | 800 × 500 | Asset library | Palbox territory with farm plot, furnace, turret, watchtower, walls, spike traps and a working Pal. |
| `card-biomes.svg` | 800 × 500 | Asset library | Floating biome slices: desert cactus island, tundra, forest, ocean, volcanic Cinderpeak. |
| `card-combat.svg` | 800 × 500 | Asset library | Night raid scene with zombies, a Pal companion, the player and a turret. |
| `library.html` | page | Asset library site | Gallery, downloads, runtime asset table, reference packs and licenses (`/library.html` when deployed). |

## Procedurally generated in-engine assets

| Family | Source | Count / details |
| --- | --- | --- |
| Pals | `src/models.ts`, `src/paldata.ts` | 180 species = 12 body archetypes × 15 element pairs. 9 elements. Shared rigs with idle, walk, work and attack animation, hover/flap/wing movement, palette recolouring, glow eyes and Alpha scaling. |
| Undead | `src/models.ts` | 10 types: standard, fast, armored, poison, explosive, giant, cave ghoul, skeleton, spider, boss. |
| Humanoids | `src/models.ts` | Third-person explorer with held-tool attachment, plus `buildHumanModel` variants for villagers, guards, five trader kinds and eight bandit types (hats, hoods, armor sets, weapons, capes, boss bulk). |
| Tools / items | `src/models.ts` | Pickaxes, axes, shovels, swords, hammers, bows, crossbows, spheres and arrows as first-person/held/world meshes. |
| Structures | `src/structures.ts` | 38 structure models with animation handles (spin, float, flames, lid, crops, rotor, glow), including 9 resource mine builds (logging camp, quarry, ore shafts, cart, rails, lantern, crystal/rare spires). |
| Blocks & terrain | `src/data.ts`, `src/textures.ts`, `src/world.ts` | 56 block types; 64-tile procedurally painted texture atlas; opaque, emissive and water materials; animated water shader; 12 biomes on a 512×512 map; trees, cacti, berry bushes, flowers, ores, surface ore boulders, caves, lava, 10 living villages in 7 architectural styles, 2 abandoned villages, 13 ruins, 8 bandit camps, 4 groves, 4 dungeons and 6 mineshafts. |
| UI icons | `src/ui/icons.ts` | Inline SVG icon set (`icon(shape, c1, c2)`) and creature badge generator (`palIcon`). |
| Audio | `src/audio.ts` | ~35 synthesized effects and an adaptive chord-based day/night soundtrack using WebAudio. Zero audio files. |
| Interface | `src/style.css`, `src/ui/` | HUD, minimap, hotbar, touch joystick and action cluster, glass panels, transitions. |

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Deep ink | `#07131f` | Background |
| Panel ink | `#0a1a28` | Glass HUD and panels |
| Cyan | `#5fe3ff` | Primary accent, Palbox magic, water |
| Teal | `#1fbfc9` | Buttons, gradients |
| Gold | `#ffcf5c` | Objectives, rarity, rewards, warnings |
| Green | `#69e08f` | Food, Pal morale, success |
| Red | `#ff6b7a` | Damage, raids, errors |

## Fonts

- **Bungee** — display headings (logo, panel titles, loading text). SIL Open Font License 1.1.
- **Nunito** — body, HUD and buttons (weights 500–900). SIL Open Font License 1.1.
- Loaded from Google Fonts with system fallbacks (`Arial Black`, `Trebuchet MS`, `Segoe UI`). Fonts are not bundled as files.

## Reuse

You may reuse and adapt these assets under the MIT License. Attribution example:

> Original PALBOUND: WILDLANDS assets by the palbound-wildlands project (MIT License).

The game icon (`public/assets/icons/`) was supplied by the project owner and generated with ChatGPT image generation. It is not original procedural art.

Third-party reference packs listed in `ATTRIBUTIONS.md` are **not** part of this asset library and are not covered by its license. Check their own licenses before importing anything from them.
