# PALBOUND: WILDLANDS

An original, playable 3D voxel survival sandbox for Android browsers and desktop. Explore a 512 × 512 × 256 block open world with living villages, traders and a gold economy, automated resource mines worked by Pals, roaming bandit factions and camps, dynamic world events, 3,600 elemental base Pal species with wild routines, recursive hybrid breeding and mutations, land / water / flying Pal mounts, a Palbox base, crafting and night survival. A Palworld-style technology tree, 26 per-world survival sliders with presets, wheat and crop farming, village quests and reputation, four seasons, Pal work roles, trader orders and blueprints, dungeon runs, a weekly siege, a final boss and share codes are part of the game too.

- **Play (GitHub Pages):** https://itskidd03-byte.github.io/palbound-wildlands/
- **Asset library (live):** https://itskidd03-byte.github.io/palbound-wildlands/library.html
- **Source:** https://github.com/itskidd03-byte/palbound-wildlands

> PALBOUND: WILDLANDS is a genre-inspired original game. It is not affiliated with Minecraft/Mojang, Palworld/Pocketpair, or any listed asset pack.

## What is in the game

**World**
- 512 × 512 footprint with 256 height levels; sea level 200, unbreakable bedrock at depth 200.
- 12 biomes: ocean, beach, plains, forest, pine highlands, jungle, desert, swamp, tundra, mountains, volcanic Cinderpeak and highlands.
- Trees, cacti, berry bushes, flowers, ore veins (coal, copper, iron, silver, gold, platinum, amethyst, ruby, sapphire, emerald, diamond, obsidian, ancient crystal, legendary ore), caves, worm tunnels, underground lakes, deep lava, villages, ruins, enemy camps, Pal groves, dungeons and abandoned mineshafts.
- 10 living villages + 2 abandoned settlements, 13 ruins, 8 bandit camps, 4 Pal groves, 4 dungeons and 6 abandoned mineshafts are generated across the map.
- All ore is underground only: no resource blocks or boulders spawn on the grass or on the surface. Dig down or find a cave to mine ore. A HUD readout shows the deposit under your feet (kind, richness and blocks down) — build a matching mine within 7 blocks of that spot inside your Palbox territory. Aiming at ore blocks shows their deposit clue. Deposits are tied to real underground ore veins and have finite remaining capacity.

**Living world expansion**
- **Villages & NPCs:** seven architectural styles (woodland timber, mountain, desert sandstone, snow, coastal with pier, walled frontier fort, industrial metal town) with 3D houses, market stall, storage shed, farm plot, palisade, lamp posts and plaza crystal. Each village spawns 2 guards, 4 residents with jobs and schedules (farm, work, errands, guard patrol, sleep at night), an elder and 1–2 specialist traders. Villagers flee threats and guards fight raiders.
- **Traders & gold:** Wood, Mineral, Pal Material, General and Advanced merchants; each has own shop stock, gold balance and refresh timer. Buy and sell through the Trade panel (Sell 1 / Sell all). Base item values scale by rarity; gold coins are a persisted inventory currency shown in the HUD gold line and the Pack panel. Gold comes from trading, bandit loot, camp leaders, dynamic events and dungeons.
- **Resource mines:** nine placeable extraction structures (Wood Logging Camp, Stone Quarry, Coal, Copper, Iron, Silver, Gold, Crystal and Rare Mineral Mine) in the new Mining build category. Ore mines must stand inside Palbox territory within 7 blocks of a matching deposit; the Quarry and Logging Camp work on any flat ground. The mine interface (interact with E) shows resource type, deposit richness, remaining capacity, extraction speed, assigned Pals, worker slots, production per minute, storage, upgrade level (1–5) and delivery status, with assign/unassign and upgrade buttons. Output is delivered to the base storage; upgrades raise speed (+35% per level), worker cap and storage (+30).
- **Mine tracks, haulers and seasons:** a Haul Cart Track (Mining build category, inside Palbox territory and within 7 blocks of a mine, max 2 per base) adds +50 mine storage and +25% mine speed each. Assign a Pal to a Warehouse as a hauler (up to 2 per Warehouse, max 4 in total) for +50 mine storage and +8% mine speed each. The mine panel shows tracks, haulers, season and speed. Winter lowers ore output by 5%; depleted mines slowly refill in spring. When a base holds 2 steel ingots and 1 wood after a Smelter cycle, the smelter forges a Steel Axe.
- **Pals at mines:** assigned Pals walk to the mine and animate while working. Earth (+50%), Electric (+25%), powered Generator (+20%), Fire (smelts ore into ingots while mining), Water, Dark (extra secondary finds), and Handiwork / Mining / Lumbering / Transporting aptitudes speed up extraction, delivery and upgrades; higher levels and morale raise yield.
- **Bandits:** scavengers, raiders, heavy armored bandits, archers, scouts, captains, leaders and boss warlords. Camps contain palisades, tents, a fire pit, watchtower, stockpile and loot cache with a leader. Bandits patrol, guard camps, fight Pals, zombies and village guards, raid villages, mines and the player. Defeating a camp leader clears the camp for a gold reward; camps grow stronger over days. A cleared camp can return as a Camp Revenge event about 2 days later. Some groups spawn neutral and turn hostile when provoked.
- **Wild Pals:** three temperaments (peaceful, territorial, aggressive). Peaceful Pals wander, forage, drink, rest, move in groups, flee from the player and defend themselves when cornered. Territorial and aggressive Pals guard their homes, chase the player, hunt nearby wildlife, fight bandits and zombies, and deal more damage at night. Alpha, elite and legendary species exist; species rarity varies by biome, time of day and weather. Pairs reproduce naturally.
- **Dynamic events:** merchant caravans, bandit caravans, village attacks by aggressive Pals, village requests for help against bandits, bandit raids on mines, Pal migrations, rare storm Pals, zombie hordes, and Alpha Pals guarding rich deposits. Each event shows a HUD banner and timer; hostiles are tagged, and defeating them (or capturing the Alpha) pays gold, XP and event progress. Events clean up when resolved or expired.
- **Distant simulation:** traders restock and refill gold, bandit camps strengthen over days, and cleared camps stay cleared while you are far away. Distant NPCs despawn beyond streaming range and repopulate with schedules intact when you return.
- Chunked terrain with streaming, dirty-chunk remeshing, LOD-style view distance by quality setting, animated water, weather (rain, snow, ash), clouds, dynamic day/night cycle, stars, fog, shadows and a pool of torch/station lights.
- Every terrain block can be mined or placed. Blocks have hardness, tool tier, drops and noise. Overhangs must be supported (6-block support rule) or they collapse.

**Player**
- Third-person explorer with third-person camera collision, sprint, jump, dodge roll, hunger, stamina, HP, XP levels, respawn point and fall/lava/hunger damage.
- Tools and weapons from hand to wood, stone, copper, iron, steel and crystal: pickaxe, axe, shovel, sword, hammer, bow and crossbow, with durability and mining tiers.
- Armor tiers (hide, copper, iron, steel, Pal Alloy) reduce damage.
- Full inventory, 8-slot hotbar with auto-assignment, equipment slot, hotbar wheel/keys, item stacks and crafting queue.
- **Inventory bag (20 → 30 → 40 slots):** press **BAG** on the HUD. The starting Trail Bag holds 20 slots; upgrade it in the bag panel to a Woven Satchel (30 slots: 6 cloth, 2 hide, 8 fiber) and then an Expedition Pack (40 slots: 10 cloth, 2 steel ingots, 1 Pal Alloy). Upgrades only add slots and never delete items. Search items, filter by All / Gear / Food / Blocks / Materials / Other, sort by Type, Name, Value or Custom, and use page arrows for large bags.
- **Loot bags, loot window and caches:** if a pickup (block drop, mob drop, quest or dungeon reward, chest contents) does not fit, the rest drops into a ground loot bag at the spot. Walk over it to auto-collect what fits, or press E / use the loot window to take items one by one or Take all that fits; leftovers stay. Ruin and camp caches open a real loot window (Take / Take all that fits) with rarity labels and how many you carry. A full bag never destroys loot.
- **Storage Chest:** a new Storage Chest structure (build category Storage; 6 wood + 4 planks) opens a chest panel with Take, Take all, Store stack and Store all materials. The bag detail has "Store stack in chest" when a chest is within 6.5 blocks. Breaking a chest drops its contents as a loot bag.
- **Bag actions, drag and drop:** split a stack by amount, drop items as a loot bag (it stays until you walk away, then can be picked up again), or trash items with a confirm step. On desktop, drag a bag slot to a hotbar slot, to another bag slot (switches to Custom sort), or to the trash drop zone.
- **Smarter item details:** each item shows its rarity (Common to Legendary), a stat compare with the same-kind tool on your hotbar, "Used in" recipes (with a button to open the recipe), and tools show a Repair button when an Anvil or Workbench is within 6.5 blocks. Repair costs the tool's main material and restores full durability.
- **Loot feedback and NEW markers:** pickups appear in a rarity-coloured feed and in a "Recent loot" log (last 24 items, with Clear) inside the bag panel. New, unseen item kinds get a NEW badge in the bag and on the PACK button; the badge clears when you click the item, equip it or use it.
- **Combat shortcuts:** when the last food or Pal Sphere in a hotbar slot is used, the best spare food (hunger + heal) or lowest-tier spare sphere in the bag moves into that slot. When a hotbar tool breaks, the best spare tool of the same kind in the bag moves into its slot.
- **Death bag (optional hard mode):** turn on "Death bag (hard mode)" in Settings. On death, half of each stack (rounded up) drops in a pink death bag at the death spot, with a minimap marker; collect it within about 10.5 minutes of world time or it expires. This setting is off by default.

**Crafting**
- 12 stations: hand, Workbench, Stone Cutter, Furnace, Advanced Smelter, Anvil, Sawmill, Cooking Station, Chemistry Station, Medicine Station, Pal Gear Workbench and Industrial Assembler.
- 70 recipes across tools, weapons, armor, spheres, blocks, food, medicine, refined ingots and elemental shards, plus 5 bulk recipes unlocked by blueprints.
- Recipes need the matching station placed nearby; craft timers show live progress.
- **Logs are interchangeable as wood:** Oak, Pine, Birch, Jungle, Darkwood and Ancient logs all count as wood. Any recipe or building cost that asks for wood (shown as "Any Log"), village timber quests (bring logs of any kind) and trader special orders for logs accept any of them, including jungle logs. Each log keeps its own item name, placeable block and sell value.

**Building**
- 56 voxel block types and 47 structures (Palbox, 12 crafting stations, 9 resource mines, Pal Bed, Feed Box, Farm Plot, Mining Station, Logging Station, Generator, Cooler, Warehouse, Healing Station, Breeding Facility, Basic Breeding Pen, Advanced Breeding Farm, Hybrid Genetics Laboratory, Mutation Chamber, Elite Breeding Center, Incubator, Egg Incubation Facility, Training Dummy, Turret, Spike Trap, Watchtower, Standing Torch, Campfire, Haul Cart Track, Expedition Portal, Storage Chest, plus loot caches). Structure placement and recipes are gated by the technology tree.
- Free placement of blocks and structures with a ghost preview, rotation, ground and clearance checks, support rules and cost payment.
- BUILD menu categories: All, Wood, Stone, Earth, Brick, Metal, Advanced, Glass, Decoration, Production, Pal, Farming, Automation, Defense, Mining, Storage.

**Pals (3,600 base species + recursive hybrids)**
- 180 original Pal species are each expanded into 19 procedural variants (3,600 base species in total) with unique IDs, names, numbers, palettes, body builds, base stats, work abilities, rarity, capture rate, habitat, descriptions, drops and mount types. Each has one or two of 9 elements: Grass, Water, Fire, Earth, Electric, Ice, Dark, Flying, Neutral. Wild spawning keeps the original 180 common (variant weight 0.4). Species are assembled procedurally from 12 body archetypes plus modular parts (ears, horns, crowns, wings, fins, armor, crystals, glow markings, tails) rather than hand-sculpted models.
- Craftable Pal Spheres in 5 tiers (Basic, Improved, Advanced, Elite, Legendary). Capture chance scales with sphere tier, missing HP, level difference, rarity and boss status. Weakened Pals flee, then resist harder.
- 12 base jobs: Kindling, Watering, Planting, Generating, Handiwork, Lumbering, Mining, Medicine, Cooling, Transporting, Farming and Guard duty.
- Wild Pals roam in habitat-appropriate biomes, can be Alphas (boss bars; +12% HP, attack and defense, the Guardian trait and one element egg move), flee at low HP and drop elemental shards, meat, hide, fur, feathers, claws, horns, scales, bones, organs, Pal Essence and Legendary Ore. Legendary species are flagged in the Codex.
- Captured Pals go to the Palbox. Deploy one as a companion (follows and fights with the player) or assign any number to a base within worker slots.
- **Pal roles and commands:** every Pal card has quick role buttons — Mine, Guard, Farm, Haul and Auto — that set the matching base job. Guard Pals patrol the whole base, deal +25% damage with the Sentry trait and skip work jobs. Working Pals earn Work XP and rise to Work Lv 5; each level gives +12% work output. Your companion can be ordered to Follow, Stay, Attack or Return to the Palbox.
- Base Pals physically walk to assigned stations, play work animations, produce into base storage, eat berries from base stock, gain morale from beds, heal at a Healing Station and level up at a Training Dummy. They automatically switch to combat and fire element orbs when zombies enter the base.
- **Hybrid breeding and recursive genetics:** open Pals → Breeding, pick two Palbox-stored Pals and assign them to a breeding facility with 2 Wheat in base storage or your bag. After the facility cycle an egg is laid in the base incubator and hatches when warm (Egg Hatching Time setting). Every egg creates a genuinely new hybrid species with its own persistent ID, saved with the world: it inherits body parts, colours, one to three elements, work abilities, mount types, combat stats, traits, egg moves and potential from both parents. Hybrids can breed with any other Pal, including other hybrids, to make Generation 2, 3, 4 and beyond. Mutations (giant, miniature, extra wings, multiple tails, elemental armor, crystal growths, glowing markings, rare colours, enhanced work aptitude, combat trait, mount ability, legendary hybrid) depend on the Pal Mutation Chance slider, facility tier and generation. Discovered hybrids are catalogued in the Breeding tab and Codex; Pal cards show generation, mutations, potential and mount tier. Six old egg moves still pass down.
- Pal Codex: 3,600 base entries plus discovered hybrids, shown 60 per page with filters, seen/caught flags and a detail view (habitat, elements, jobs, stats, capture rate, saddle compatibility, mutations, flavour text). A codex goal strip tracks the 9 elements you have seen or caught; finish it to claim 500 gold and a Monster Core.
- **Pal mounts and saddles:** set a Pal as Companion, keep a compatible saddle in your pack and press F (RIDE on touch). Land mounts run, sprint with Shift, jump with Space and step up one-block ledges; water mounts swim on rivers, lakes and oceans; flying mounts take off with Space, climb with Space, descend and land with Q, and sprint-fly with Shift. Mounts really move you through the 3D world, consume Pal stamina (Pal Stamina slider) and place the rider on the Pal. Eight craftable saddles at the Pal Gear Workbench: Basic Saddle, Fast Riding Harness, Reinforced Saddle, Heavy Saddle, Water Saddle, Flying Saddle, Advanced Elemental Saddle (dual-element mounts) and Hybrid Mount Equipment (bred hybrids); each is unlocked by a technology. Compatible Pals include bred hybrids that inherit or gain mount types.
- **Technology tree (T):** 37 technologies in 6 categories (Survival, Pal Management, Pal Gear, Breeding, Base Production, Combat), from starter knowledge to Elite Hybrid Breeding. Each has prerequisites, a technology point cost, research materials, a timed research step and real unlocks (structures, recipes or effects such as +12% Pal damage and faster training). Earn points by levelling up (+2), catching a new species (+1), catching/hatching a hybrid (+2) and defeating bosses (+2). Locked structures and recipes show which technology unlocks them; old saves receive tech for what they already own.

**Palbox base system**
- Placing a Palbox founds a base with a visible circular territory ring (shown while managing the Base tab or previewing a Palbox).
- 8 Palbox levels: Starter Camp (radius 14 m, 5 workers) up to Mythic Citadel (radius 52 m, 60 workers). Each upgrade costs materials and raises radius, worker slots and capability.
- Up to 4 bases. Each has its own stock, eggs, structures, workers and defense rating.
- Base management tab: level, radius, worker slots, defense rating, average morale, food supply, upgrade requirements, live structure status and progress bars, worker list with states, storage grid with Take buttons, and egg hatching.
- Automation: Logging Station (logs), Mining Station (stone + chance of coal/copper/iron/silver), Farm Plot (wheat, berries, tomatoes, lettuce, potatoes, healing herbs, medicinal flowers, vegetables, cotton), Sawmill, Stone Cutter, Furnace (ores to ingots, charcoal), Smelter (steel, Pal Alloy), Cooking Station, Medicine Station, Cooler (ice shards), Generator (+20% production while powered) and Warehouse (+9% each, up to 2).
- **Farm plots (press E):** Farm Plots must sit on dirt or grass (or next to it) and need water within 4 blocks, rain, or a Watering Pal. The Farm panel lets you choose one of 9 crops, plant with Crop Seeds (craft seeds from berries or wheat), watch soil/water/season/rain growth factors, and harvest. Wheat is the breeding food. Pals with Planting, Farming or Watering tend plots — planting, watering and auto-harvesting into base storage. Base ticks no longer treat hunger as a hidden switch: Pal Hunger, Pal Work Speed, Pal Breeding Speed, Resource Yield and Resource Respawn sliders all feed into production, and Pals eat wheat or berries from the Feed Box stock.
- **World Settings (title screen presets + pause menu):** choose Hardcore Survival, Balanced Survival, Relaxed Survival, Creative Building or Custom World when creating a world and fine-tune 26 sliders (0–100) before starting or later from Pause → World Settings. Sliders: Carry Weight, Hunger, Thirst, Stamina, Egg Hatching Time, Weapon & Tool Durability (one shared slider for every weapon and tool), Food Depletion, Player Damage Taken, Enemy Damage, Wild Pal Aggression, Bandit Aggression, Zombie Spawn Rate, Nighttime Danger, Resource Gathering Yield, Resource Respawn Rate, Pal Work Speed, Pal Hunger, Pal Stamina, Pal Breeding Speed, Pal Mutation Chance, Creature Capture Difficulty, Boss Difficulty, Experience Gain, Gold Rewards, Base Raid Frequency and Pal Population Density. 0 disables most mechanics (unlimited carry, no hunger/thirst/spoilage/durability loss, instant eggs, no zombies/raids/bosses, no wild Pals). Settings are saved per world, survive reloads, and travel in save codes. Press E in or beside water to drink (+40 Thirst); the HUD shows WATER and pack weight.

**Village life, deep systems and endgame**
- **Village quests:** talk to a villager to open the Village panel. Each village shows its trade goods and offers one quest at a time: gather a listed item, clear a named bandit camp, or bring back the village's lost Pal (it spawns near the village; capture it with a Pal Sphere). Accept a quest, finish it, then Turn In for gold, XP, items and reputation. A new offer appears after each turn-in.
- **Reputation:** each village has its own rank: Stranger (0), Known (20), Trusted (50) and Hero (90). Quests, special orders, trading and helping villages raise it. Known unlocks guard hire and extra trader stock; Trusted adds shop buys at −5% and sales at +10%, and unlocks inn rest and village land plots; Hero gives −12% buy and +15% sell.
- **Village services:** hire a village guard for 150 gold (serves 3 days, then the contract ends; the guard patrols and fights at your base), rest at the inn (sleep safely to 06:00 with full HP and no night raid), or buy a land plot for 800 gold to found a new Palbox base beside the village.
- **Trader special orders and market shifts:** every trader posts one special order per restock cycle. Deliver the listed items for bonus gold, XP and reputation. Some events cause a market shift for 15 minutes, such as merchant fair (buy −10%), bandit loot glut (sell +10%) or Colossus victory (buy −12%, sell +10%). The trade panel shows the active shift and its timer.
- **Blueprints:** traveling merchants sell three blueprints: Efficient Smelting (4 Steel Ingots from 6 Iron + 4 Coal, and 4 Charcoal from 1 Wood), Alloy Workshop (Pal Alloy from amethyst) and Sphere Workshop (2 Improved Spheres or 2 Advanced Spheres per craft). Buy a blueprint once and its recipes appear in the crafting list at the right station; unowned blueprint recipes stay hidden.
- **Seasons and weather:** the year runs Spring, Summer, Autumn and Winter, 3 days each; the HUD shows the season and its day. Spring: crops +20%, rain waters farms and depleted mines slowly refill. Summer: Fire and Electric Pals are common. Autumn: crops +15%, Earth Pals are common. Winter: crops −35%, ore −5%, Ice Pals are common. Rain gives +25% farming output and −15% fire use in mines.
- **Dungeon runs:** build an Expedition Portal inside a base (Advanced build category) or find a dungeon on the map, then interact. A 3-wave run starts with a 5½-minute timer: each wave has 3 + 2 × wave enemies, plus one more for every 5 days played, and the next wave starts when the current one is cleared. Moving far from the portal cancels the run. Clearing all 3 waves pays 140 + 35 × (earlier clears) gold, 110 + 25 × (earlier clears) XP, gems and loot, and leaves a rare Pal egg in a free Incubator at your base. Map dungeon spots can be run again right away.
- **Weekly siege:** bandits and undead attack one of your bases at 20:00 every 7th night, starting on day 7. Attackers = 12 + 4 × week + 2 × cleared camps, capped at 46, led by a bandit captain and an undead boss. The HUD banner shows how many attackers are left. Surviving gives gold, a Monster Core and a new best defense record.
- **Final boss:** the Cinder Colossus (level 40) is a late-game world event. Defeat it for the Colossus Crown, 400 gold and the Colossus victory market shift. The pause menu tracks whether the final boss is defeated.
- **Share codes:** pause menu → Share World. The seed code (`PALB-SEED-<number>`) gives the same map for a new world and works in the world seed box on the title screen. The save code (`PALB-SAVE-1:...`) packs the whole save (gold, Pals, bases, quests, reputation, blueprints and more) into text; paste one into the box and press Import to load that save.
- **Tutorial:** new worlds show a 9-step tutorial card on the HUD: move, gather wood, craft planks, build a Workbench, place a Palbox, catch a Pal, deploy a worker, get a Pal product and survive the first night. Skip hides the card for that world.
- **Pause stats:** the pause menu lists gold, trades, quests completed, special orders, dungeons cleared, sieges survived, bandits defeated, villages found, final boss, season and the Share World box.

**Zombies, raids and defense**
- 10 undead types: standard, runner, armored, blight/poison, explosive, giant, cave ghoul, skeleton, cave spider and boss, with animated walking, attacking, hurt flashes, death particles and loot.
- Undead spawn after 19:00 on the surface and any time in dark caves. Surface undead burn in daylight. Mining and combat noise pulls nearby zombies.
- Zombies see, hear and chase the player, smash blocks in their way (so walls can be breached), attack and destroy structures, and poison zombies sap hunger. Explosive zombies detonate for area damage to the player, Pals, structures and weak terrain.
- Base raids every even day from day 2: warning at 19:15, attack at 20:00. Raiders scale by day and base level with giants, armored, explosive, skeletons, spiders and raid bosses. Survive to earn Pal Essence (and a Monster Core from larger waves).
- Defense tools: walls, Spike Traps (damage zombies standing on them), Pal Defense Turrets (auto-fire at zombies within 22 m; faster while a Pal powers a Generator), Watchtowers, torches, campfires and combat Pals.

**Progression, saving and interface**
- 18-stage objective chain on the HUD, from gathering 6 wood to Palbox level 5 plus surviving a raid.
- Autosave every 25 seconds and on page hide; manual save from the pause menu. Saves seed, player, inventory, hotbar, equipment, durability, terrain modifications, placed blocks, structures, bases, captured Pals, levels, jobs, stock, eggs, Codex, raid progression, exploration, settings and unlocks in `localStorage` under `palbound_wildlands_save_v1`. Saves also hold reputation, quests, special orders, market shifts, blueprints, hired guards, camp cycles, village plots, dungeon clears, the codex goal, the final boss flag, siege week, best defense, tutorial state, companion command, bag tier and order, seen and new item markers, ground loot bags, the death bag setting, chest contents and the recent loot log. The genetics expansion adds per-world settings (all 26 slider values and preset), the full technology list, technology points and current research, discovered hybrid species with their genotypes, egg generation / mutations / facility, thirst, food spoil timers, stock timers and Pal mutation lists. Older saves load with balanced defaults and get retroactive technology for structures, items and unlocks they already have; no items or Pals are lost.
- Mobile touch controls: floating left joystick, right-side swipe look, and buttons for MINE (hold), HIT, JUMP, DOWN, RIDE, DODGE, USE, E, PLACE, BALL, RUN. While flying on a mount, JUMP toggles climb and DOWN toggles descent.
- Desktop controls: WASD, mouse look (pointer lock with drag fallback), LMB mine/attack/place, RMB use/interact/place, Space jump (take off / climb while flying), Shift sprint (sprint flight in the air), Q dodge / descend while flying, E interact / drink water, C sphere, R rotate/eat, B build, I/Tab pack, P Pals, M base tab, T technology, F ride/dismount, 1–8/wheel hotbar, Esc pause.
- Quality presets (Low for phones, Medium, High), synthesized audio toggle, look sensitivity and invert-Y, plus the per-world survival sliders in World Settings.

## Project layout

```
index.html                 app shell
src/main.ts                boot
src/game.ts                game loop, player, combat, Pals, base tick, zombies, raids, objectives, UI bridge
src/world.ts               voxel world generation, chunk meshing/streaming, raycasting, map canvas
src/data.ts                blocks, items, recipes, structures, biomes, Palbox levels, objectives
src/paldata.ts              3,600 base species, hybrid registry, mount types and stat/trait/drop helpers
src/genetics.ts            recursive hybrid breeding, mutations, hybrid genotype construction and naming
src/frontier.ts            world settings + presets + multiplier helpers, crops, saddles, technology tree, breeding facility defs
src/models.ts              low-poly Pal, zombie, player, humanoid NPC and tool builders, modular part assembly + creature animation (walk, work, attack, fly, swim)
src/structures.ts          structure builders and animation handles (including mine structures)
src/social.ts              expansion data: item values, traders, bandits, village styles, mine info, temperaments, events
src/expansions.ts          follow-up data and helpers: seasons, reputation, quests, egg moves, blueprints, orders, dungeons, siege, tutorial
src/expansions-runtime.ts  follow-up runtime: quests, orders, roles, mine tracks, dungeon runs, siege, share codes, panel actions
src/expansions.css         styles for quest, reputation, tutorial and role UI
src/textures.ts            procedural 64-tile texture atlas and materials
src/audio.ts               WebAudio synthesized effects and adaptive soundtrack
src/save.ts                save/load/new game state, old-save normalization, seed and save share codes
src/ui/ui.ts               HUD, panels, menu, loading, touch controls, minimap
src/ui/panels.ts           inventory/crafting, build, Pals/Palbox/Base/Breeding (facilities, wheat, hybrid database)/Codex (paged), Farm Plot, Technology tree, World Settings, trade, mine, village, pause/share, help, settings
src/ui/icons.ts            inline SVG icon set
public/assets/*.svg        original hero, logo and showcase art
public/library.html        live original asset library and reference list
ASSETS.md                  asset manifest and licensing
ATTRIBUTIONS.md            references, licenses and credits
.github/workflows/pages.yml  GitHub Pages build and deploy workflow
```

## Run locally

```bash
npm ci
npm run dev       # http://localhost:3002
npm run build     # typecheck then production build into dist/
npm run preview   # serve dist/ on port 3002
```

Requires Node 20+ and a WebGL2 browser. The game is designed for Android Chrome first and desktop second.

## Deploy on GitHub Pages

The workflow in `.github/workflows/pages.yml` runs `npm ci && npm run build` and publishes `dist/` with `actions/deploy-pages`. In the repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. The Vite `base` is `./`, so the build works from a project subpath such as `https://<user>.github.io/palbound-wildlands/`.

## Asset sources and licenses

- All 3D geometry, procedural textures, in-game icons, sound effects, music and SVG art are original and released under the MIT License with this repository. See [ASSETS.md](ASSETS.md).
- Game icon (favicon, home-screen icon, loading screen and menu badge): `public/assets/icons/`, supplied by the project owner and generated with ChatGPT image generation. See [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
- Visual research references (not bundled): see [ATTRIBUTIONS.md](ATTRIBUTIONS.md) and the live asset library page.
- Runtime libraries: Three.js (MIT), Vite (MIT), TypeScript (Apache-2.0). Fonts: Bungee and Nunito via Google Fonts (SIL OFL 1.1), with system fallbacks.

## Known limits

- The world is 512 × 512 × 256 blocks (not endlessly expanding); it streams chunks around the player.
- Pals are assembled procedurally from 12 body archetypes, modular parts, inherited second-archetype features and mutations across 3,600 base species and unlimited hybrids; they are not hand-sculpted meshes. All game art, icons and sound are original procedural work except the owner-supplied app icon.
- Water is not simulated as flowing fluids; oceans, lakes and rivers are static water blocks with an animated surface shader.
- Touch controls and performance are tuned by heuristics for phones; actual frame rate depends on the device and quality preset.
