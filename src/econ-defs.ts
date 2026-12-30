// ---------------------------------------------------------------------------
// Resource economy data: wood, stone and metal processing, building pieces,
// gold, gemstones, jewelry, workstations, human jobs and trade goods.
// This module has no imports so data.ts, social.ts, frontier.ts and the runtime
// can all share one source of truth.
// ---------------------------------------------------------------------------

export interface EconItemSeed {
  id: string; name: string; shape: string; c1: string; c2: string; stack: number; category: string;
  desc?: string; wood?: boolean; rarity?: number;
}
export interface EconRecipeSeed {
  id: string; out: string; count: number; cost: { item: string; count: number }[];
  station: string; cat: string; xp: number; time: number;
}
export interface EconStructureSeed {
  type: string; name: string; cat: string; cost: { item: string; count: number }[];
  shape: string; c1: string; c2: string; desc: string; station?: string; work?: string[];
}

// ---------------------------------------------------------------------------
// Materials and forms
// ---------------------------------------------------------------------------
export interface WoodMat { key: string; name: string; raw: string; rawValue: number; c1: string; c2: string; c3: string }
export const WOOD_MATS: WoodMat[] = [
  { key: 'oak', name: 'Oak', raw: 'oak_log', rawValue: 2, c1: '#c99762', c2: '#e3b47f', c3: '#8a5a32' },
  { key: 'pine', name: 'Pine', raw: 'pine_log', rawValue: 2, c1: '#c48a5a', c2: '#e0ad7a', c3: '#6e4a32' },
  { key: 'birch', name: 'Birch', raw: 'birch_log', rawValue: 3, c1: '#e2cf9f', c2: '#f5e6bd', c3: '#b8a070' },
  { key: 'jungle', name: 'Jungle', raw: 'jungle_log', rawValue: 4, c1: '#b98a4e', c2: '#d6a96b', c3: '#6d5a34' },
  { key: 'dark', name: 'Darkwood', raw: 'dark_log', rawValue: 4, c1: '#6e4d5e', c2: '#93708a', c3: '#3c2a36' },
  { key: 'ancient', name: 'Ancient', raw: 'ancient_log', rawValue: 8, c1: '#7c6a8f', c2: '#a691bd', c3: '#4d3f61' },
];
export interface WoodForm { form: string; label: string; out: number; logs: number; mult: number; icon: string }
export const WOOD_FORMS: WoodForm[] = [
  { form: 'planks', label: 'Planks', out: 2, logs: 1, mult: 2.0, icon: 'cube' },
  { form: 'beam', label: 'Beam', out: 1, logs: 1, mult: 2.2, icon: 'log' },
  { form: 'pole', label: 'Pole', out: 2, logs: 1, mult: 1.6, icon: 'log' },
  { form: 'flooring', label: 'Flooring', out: 2, logs: 1, mult: 2.2, icon: 'cube' },
  { form: 'wall', label: 'Wall Panel', out: 2, logs: 1, mult: 2.2, icon: 'cube' },
  { form: 'window', label: 'Window', out: 2, logs: 1, mult: 2.5, icon: 'cube' },
  { form: 'roofing', label: 'Roofing', out: 2, logs: 1, mult: 2.2, icon: 'cube' },
  { form: 'stairs', label: 'Stairs', out: 1, logs: 1, mult: 2.0, icon: 'cube' },
  { form: 'fence', label: 'Fence', out: 2, logs: 1, mult: 1.8, icon: 'cube' },
  { form: 'gate', label: 'Gate', out: 1, logs: 2, mult: 3.2, icon: 'cube' },
  { form: 'door', label: 'Door', out: 1, logs: 2, mult: 2.8, icon: 'cube' },
  { form: 'furniture', label: 'Furniture', out: 1, logs: 3, mult: 5.0, icon: 'table' },
  { form: 'chest', label: 'Storage Chest', out: 1, logs: 3, mult: 4.5, icon: 'chest' },
  { form: 'platform', label: 'Platform', out: 2, logs: 1, mult: 2.0, icon: 'cube' },
  { form: 'foundation', label: 'Foundation', out: 1, logs: 2, mult: 2.8, icon: 'cube' },
  { form: 'block', label: 'Building Block', out: 2, logs: 2, mult: 2.6, icon: 'cube' },
];

export interface StoneMat { key: string; name: string; base: string; isNew: boolean; raw?: string; rawCount?: number; baseOut?: number; baseValue: number; c1: string; c2: string; c3: string; station?: string }
export const STONE_MATS: StoneMat[] = [
  { key: 'cobblestone', name: 'Cobblestone', base: 'cobblestone', isNew: true, raw: 'stone', rawCount: 2, baseOut: 2, baseValue: 4, c1: '#8a8a82', c2: '#b3b2a8', c3: '#63635d' },
  { key: 'smooth_stone', name: 'Smooth Stone', base: 'smooth_stone', isNew: true, raw: 'stone', rawCount: 2, baseOut: 2, baseValue: 5, c1: '#a6aaa9', c2: '#cfd3d2', c3: '#7b807f' },
  { key: 'stone_bricks', name: 'Stone Bricks', base: 'stone_bricks', isNew: false, raw: 'stone', rawCount: 3, baseOut: 2, baseValue: 6, c1: '#7e858d', c2: '#a7aeb5', c3: '#5b6168', station: 'masonry_station' },
  { key: 'concrete', name: 'Concrete', base: 'concrete', isNew: false, raw: 'stone', rawCount: 3, baseOut: 2, baseValue: 9, c1: '#a8aaa6', c2: '#c6c8c3', c3: '#7f817d', station: 'concrete_mixer' },
  { key: 'marble', name: 'Marble', base: 'marble', isNew: false, raw: 'stone', rawCount: 3, baseOut: 1, baseValue: 7, c1: '#e4e2dc', c2: '#ffffff', c3: '#b8b6af', station: 'masonry_station' },
  { key: 'slate', name: 'Slate', base: 'slate', isNew: false, raw: 'stone', rawCount: 2, baseOut: 2, baseValue: 4, c1: '#4e5968', c2: '#6d7a8a', c3: '#343c47', station: 'masonry_station' },
];
export interface StoneForm { form: string; label: string; out: number; need: number; mult: number; icon: string }
export const STONE_FORMS: StoneForm[] = [
  { form: 'block', label: 'Block', out: 1, need: 1, mult: 1.0, icon: 'cube' },
  { form: 'slab', label: 'Slab', out: 2, need: 1, mult: 0.7, icon: 'cube' },
  { form: 'stair', label: 'Stairs', out: 1, need: 1, mult: 1.1, icon: 'cube' },
  { form: 'wall', label: 'Wall', out: 2, need: 1, mult: 1.1, icon: 'cube' },
  { form: 'window', label: 'Window', out: 2, need: 1, mult: 1.25, icon: 'cube' },
  { form: 'pillar', label: 'Pillar', out: 1, need: 2, mult: 1.4, icon: 'cube' },
  { form: 'floor', label: 'Flooring', out: 2, need: 1, mult: 0.9, icon: 'cube' },
  { form: 'foundation', label: 'Foundation', out: 1, need: 2, mult: 1.3, icon: 'cube' },
  { form: 'fence', label: 'Fence', out: 2, need: 1, mult: 0.9, icon: 'cube' },
  { form: 'decorative', label: 'Decorative Masonry', out: 1, need: 2, mult: 1.8, icon: 'cube' },
];

export interface MetalMat { key: string; name: string; base: string; value: number; c1: string; c2: string; c3: string; ore?: string; luxury?: boolean }
export const METAL_MATS: MetalMat[] = [
  { key: 'copper', name: 'Copper', base: 'copper_ingot', value: 20, c1: '#d9793e', c2: '#ffd0a0', c3: '#9c4f24', ore: 'copper_ore' },
  { key: 'iron', name: 'Iron', base: 'iron_ingot', value: 34, c1: '#9aa8b6', c2: '#edf4fb', c3: '#66727e', ore: 'iron_ore' },
  { key: 'silver', name: 'Silver', base: 'silver_ingot', value: 62, c1: '#c7d6e6', c2: '#ffffff', c3: '#8a9aab', ore: 'silver_ore' },
  { key: 'gold', name: 'Gold', base: 'gold_ingot', value: 118, c1: '#f4bb35', c2: '#fff2a8', c3: '#b07d14', ore: 'gold_ore', luxury: true },
  { key: 'steel', name: 'Steel', base: 'steel_ingot', value: 82, c1: '#596b7c', c2: '#c9d8e6', c3: '#36434f' },
  { key: 'platinum', name: 'Platinum', base: 'platinum_ingot', value: 185, c1: '#b6e2f2', c2: '#ffffff', c3: '#7ba8ba', ore: 'platinum_ore' },
  { key: 'pal_alloy', name: 'Pal Alloy', base: 'pal_alloy', value: 210, c1: '#67d8e8', c2: '#d3abff', c3: '#3a8898' },
];
export interface MetalForm { form: string; label: string; out: number; need: number; mult: number; icon: string }
export const METAL_FORMS: MetalForm[] = [
  { form: 'plate', label: 'Plate', out: 2, need: 1, mult: 1.1, icon: 'ingot' },
  { form: 'beam', label: 'Beam', out: 1, need: 2, mult: 1.3, icon: 'log' },
  { form: 'pipe', label: 'Pipe', out: 2, need: 1, mult: 1.3, icon: 'gear' },
  { form: 'block', label: 'Block', out: 1, need: 3, mult: 2.4, icon: 'cube' },
  { form: 'floor', label: 'Flooring', out: 2, need: 1, mult: 1.2, icon: 'cube' },
  { form: 'wall', label: 'Wall', out: 2, need: 1, mult: 1.3, icon: 'cube' },
  { form: 'window', label: 'Window', out: 2, need: 1, mult: 1.45, icon: 'cube' },
  { form: 'fence', label: 'Fence', out: 2, need: 1, mult: 1.1, icon: 'cube' },
  { form: 'door', label: 'Door', out: 1, need: 2, mult: 1.6, icon: 'cube' },
  { form: 'roof', label: 'Roofing', out: 2, need: 1, mult: 1.3, icon: 'cube' },
  { form: 'furniture', label: 'Furniture', out: 1, need: 3, mult: 2.6, icon: 'table' },
  { form: 'container', label: 'Storage Container', out: 1, need: 3, mult: 2.6, icon: 'chest' },
  { form: 'component', label: 'Crafting Component', out: 2, need: 2, mult: 1.5, icon: 'gear' },
];

export const CRUSH_MATS = ['copper', 'iron', 'silver', 'gold', 'platinum'] as const;

// ---------------------------------------------------------------------------
// Gemstones and jewelry
// ---------------------------------------------------------------------------
export interface GemDef { key: string; name: string; raw: string; rawValue: number; c1: string; c2: string }
export const GEMS: GemDef[] = [
  { key: 'ruby', name: 'Ruby', raw: 'ruby', rawValue: 145, c1: '#d73552', c2: '#ff9aac' },
  { key: 'sapphire', name: 'Sapphire', raw: 'sapphire', rawValue: 140, c1: '#365ee0', c2: '#a8c2ff' },
  { key: 'diamond', name: 'Diamond', raw: 'diamond', rawValue: 135, c1: '#35d7e8', c2: '#c8fbff' },
  { key: 'emerald', name: 'Emerald', raw: 'emerald', rawValue: 105, c1: '#22b46b', c2: '#9bffd0' },
];
export interface GemQuality { key: string; label: string; mul: number }
export const GEM_QUALITIES: GemQuality[] = [
  { key: 'basic', label: 'Basic', mul: 1.6 },
  { key: 'fine', label: 'Fine', mul: 2.8 },
  { key: 'rare', label: 'Rare', mul: 5.2 },
  { key: 'mastercrafted', label: 'Mastercrafted', mul: 9.8 },
  { key: 'legendary', label: 'Legendary', mul: 19.0 },
];
export const JEWELRY_QUALITIES = GEM_QUALITIES;
export interface JewelryDef { id: string; name: string; shape: string; base: number; gold: number; silver: number; gems: string[]; c1: string; c2: string; desc: string }
export const JEWELRY_TYPES: JewelryDef[] = [
  { id: 'gold_ring', name: 'Gold Ring', shape: 'ring', base: 340, gold: 2, silver: 0, gems: [], c1: '#ffd24a', c2: '#fff4b0', desc: 'A polished gold band. A classic luxury good.' },
  { id: 'diamond_ring', name: 'Diamond Ring', shape: 'ring', base: 820, gold: 2, silver: 0, gems: ['diamond'], c1: '#ffd24a', c2: '#9ff4ff', desc: 'A gold ring set with a brilliant polished diamond.' },
  { id: 'ruby_ring', name: 'Ruby Ring', shape: 'ring', base: 780, gold: 2, silver: 0, gems: ['ruby'], c1: '#ffd24a', c2: '#ff6a86', desc: 'A gold ring set with a polished ruby.' },
  { id: 'sapphire_ring', name: 'Sapphire Ring', shape: 'ring', base: 760, gold: 2, silver: 0, gems: ['sapphire'], c1: '#ffd24a', c2: '#7fa2ff', desc: 'A gold ring set with a polished sapphire.' },
  { id: 'emerald_ring', name: 'Emerald Ring', shape: 'ring', base: 740, gold: 2, silver: 0, gems: ['emerald'], c1: '#ffd24a', c2: '#69f0ae', desc: 'A gold ring set with a polished emerald.' },
  { id: 'gold_necklace', name: 'Gold Necklace', shape: 'necklace', base: 460, gold: 3, silver: 0, gems: [], c1: '#ffd24a', c2: '#fff4b0', desc: 'A linked gold necklace.' },
  { id: 'diamond_necklace', name: 'Diamond Necklace', shape: 'necklace', base: 1100, gold: 3, silver: 0, gems: ['diamond'], c1: '#ffd24a', c2: '#9ff4ff', desc: 'A gold necklace with a flawless diamond centerpiece.' },
  { id: 'gemstone_necklace', name: 'Gemstone Necklace', shape: 'necklace', base: 1050, gold: 3, silver: 0, gems: ['ruby', 'sapphire'], c1: '#ffd24a', c2: '#ff8fb5', desc: 'A twin-gem necklace with ruby and sapphire stones.' },
  { id: 'bracelet', name: 'Bracelet', shape: 'bracelet', base: 520, gold: 1, silver: 2, gems: ['ruby'], c1: '#d7e2ee', c2: '#ff6a86', desc: 'A silver and gold bracelet with a polished ruby.' },
  { id: 'earrings', name: 'Earrings', shape: 'earring', base: 560, gold: 0, silver: 3, gems: ['emerald'], c1: '#d7e2ee', c2: '#69f0ae', desc: 'A pair of silver earrings with polished emeralds.' },
  { id: 'gemstone_crown', name: 'Gemstone Crown', shape: 'crown', base: 2400, gold: 5, silver: 0, gems: ['diamond', 'ruby', 'sapphire', 'emerald'], c1: '#ffd24a', c2: '#fff4b0', desc: 'A royal crown set with all four gemstones.' },
  { id: 'luxury_set', name: 'Luxury Jewelry Set', shape: 'crown', base: 4200, gold: 6, silver: 4, gems: ['diamond', 'ruby', 'sapphire', 'emerald'], c1: '#ffe27a', c2: '#ffffff', desc: 'A complete matched set of crown, necklace, rings, bracelet and earrings.' },
];

export const REG_BACK_KEYS = ['basic', 'fine', 'rare', 'mastercrafted', 'legendary'] as const;

// ---------------------------------------------------------------------------
// Workstations, economy buildings and work suitability jobs
// ---------------------------------------------------------------------------
export const ECON_STATIONS: (EconStructureSeed & { station?: string; work?: string[]; tech: string })[] = [
  { type: 'wood_workshop', name: 'Wood Workshop', cat: 'Production', station: 'wood_workshop', work: ['lumbering', 'crafting'], tech: 'woodworking', cost: [{ item: 'planks', count: 8 }, { item: 'oak_log', count: 4 }, { item: 'stone', count: 4 }], shape: 'log', c1: '#b9884f', c2: '#e3b47f', desc: 'Processes every wood type into planks, beams, poles, flooring, walls, roofing, stairs, fences, gates, doors, furniture, chests, platforms, foundations and building blocks. Each wood keeps its own colour and texture.' },
  { type: 'masonry_station', name: 'Masonry Station', cat: 'Production', station: 'masonry_station', work: ['masonry'], tech: 'masonry', cost: [{ item: 'stone', count: 12 }, { item: 'planks', count: 4 }], shape: 'gear', c1: '#9aa8b6', c2: '#d9b382', desc: 'Cuts cobblestone, smooth stone, bricks, slabs, stairs, walls, pillars, flooring, foundations, fences and decorative masonry.' },
  { type: 'concrete_mixer', name: 'Concrete Mixer', cat: 'Production', station: 'concrete_mixer', work: ['masonry', 'refining'], tech: 'masonry', cost: [{ item: 'stone', count: 10 }, { item: 'planks', count: 6 }, { item: 'copper_ingot', count: 2 }], shape: 'machine', c1: '#a8aaa6', c2: '#d9b382', desc: 'Mixes stone, sand and binding clay into concrete and casts concrete blocks, floors, walls, pillars and more.' },
  { type: 'ore_crusher', name: 'Ore Crusher', cat: 'Production', station: 'ore_crusher', work: ['refining', 'mining'], tech: 'metallurgy', cost: [{ item: 'stone_bricks', count: 8 }, { item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 4 }], shape: 'hammer', c1: '#6c7884', c2: '#ffb36b', desc: 'Crushes 2 raw metal ore into 3 crushed ore for the foundry.' },
  { type: 'foundry', name: 'Foundry', cat: 'Production', station: 'foundry', work: ['smelting', 'metalworking'], tech: 'metallurgy', cost: [{ item: 'stone_bricks', count: 10 }, { item: 'iron_ingot', count: 8 }, { item: 'copper_ingot', count: 6 }], shape: 'furnace', c1: '#5d6975', c2: '#ff9a4d', desc: 'Smelts crushed ore into 2 ingots per batch and casts gold bars from gold ingots.' },
  { type: 'metalworking_bench', name: 'Metalworking Bench', cat: 'Production', station: 'metalworking_bench', work: ['metalworking'], tech: 'metallurgy', cost: [{ item: 'iron_ingot', count: 6 }, { item: 'planks', count: 6 }, { item: 'copper_ingot', count: 4 }], shape: 'hammer', c1: '#6c7884', c2: '#c9d8e6', desc: 'Turns every metal into plates, beams, pipes, blocks, flooring, walls, fences, doors, roofing, furniture, storage containers and crafting components.' },
  { type: 'mint', name: 'Minting Bench', cat: 'Economy', station: 'mint', work: ['crafting'], tech: 'minting', cost: [{ item: 'stone_bricks', count: 8 }, { item: 'copper_ingot', count: 4 }, { item: 'iron_ingot', count: 2 }], shape: 'core', c1: '#ffd23c', c2: '#fff3a8', desc: 'Mints gold ingots into gold coins and stamps gold bars into coins. Also fashions solid gold into luxury building pieces.' },
  { type: 'gem_polisher', name: 'Gemstone Polishing Bench', cat: 'Production', station: 'gem_polisher', work: ['gem_polishing'], tech: 'gemcraft', cost: [{ item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 4 }, { item: 'planks', count: 6 }, { item: 'glass', count: 2 }], shape: 'gem', c1: '#8fe0ff', c2: '#ff9ad6', desc: 'Polishes rough rubies, sapphires, diamonds and emeralds into five gemstone quality grades worth far more gold.' },
  { type: 'jewelry_bench', name: 'Jewelry Crafting Bench', cat: 'Production', station: 'jewelry_bench', work: ['jewelry'], tech: 'jewelry', cost: [{ item: 'planks', count: 8 }, { item: 'iron_ingot', count: 4 }, { item: 'gold_ingot', count: 2 }, { item: 'glass', count: 2 }], shape: 'star', c1: '#ffd24a', c2: '#fff4b0', desc: 'Creates rings, necklaces, bracelets, earrings, crowns and luxury sets in Basic, Fine, Rare, Mastercrafted and Legendary quality.' },
  { type: 'recruitment_station', name: 'Recruitment Station', cat: 'Crew', station: 'capture_station', work: [], tech: 'human_resources', cost: [{ item: 'planks', count: 8 }, { item: 'cloth', count: 4 }, { item: 'iron_ingot', count: 2 }, { item: 'fiber', count: 6 }], shape: 'trap', c1: '#e4c36f', c2: '#d9a683', desc: 'Builds Recruit Nets and Master Recruit Nets to capture willing human NPCs and bring them into your workforce.' },
  { type: 'market_stall', name: 'Market Stall', cat: 'Economy', work: ['merchant'], tech: 'commerce', cost: [{ item: 'planks', count: 10 }, { item: 'cloth', count: 4 }, { item: 'stone', count: 4 }], shape: 'chest', c1: '#b9884f', c2: '#ffd36a', desc: 'Stock finished goods here and assign a human merchant. The merchant sells to local customers and generates gold. Build a Trade Post in the same base to open a trade route to a discovered town for higher prices and reputation.' },
  { type: 'trade_post', name: 'Trade Route Post', cat: 'Economy', work: ['merchant', 'transporting'], tech: 'commerce', cost: [{ item: 'planks', count: 12 }, { item: 'stone_bricks', count: 8 }, { item: 'cloth', count: 6 }], shape: 'tower', c1: '#b9884f', c2: '#67d9ff', desc: 'Connects your base to a nearby discovered town. Sets up a production and trade route that boosts stall sales by 20% and earns village reputation.' },
  { type: 'luxury_monument', name: 'Golden Monument', cat: 'Luxury', tech: 'minting', cost: [{ item: 'gold_block', count: 2 }, { item: 'marble', count: 4 }, { item: 'gold_ingot', count: 4 }], shape: 'tower', c1: '#ffd24a', c2: '#fff4b0', desc: 'A gleaming monument of solid gold and marble to display your wealth.' },
];
export const ECON_PREFAB: EconStructureSeed[] = [
  { type: 'prefab_cottage', name: 'Woodland Cottage Kit', cat: 'Buildings', cost: [{ item: 'oak_flooring', count: 2 }, { item: 'oak_wall', count: 4 }, { item: 'oak_roofing', count: 4 }, { item: 'oak_door', count: 1 }], shape: 'bed', c1: '#c99762', c2: '#b56a45', desc: 'A complete small house with floor, walls, roof and a door. Build it in one placement, then upgrade or dismantle it for a refund.' },
  { type: 'prefab_tower', name: 'Stone Watchtower Kit', cat: 'Buildings', cost: [{ item: 'stone_bricks_wall', count: 6 }, { item: 'stone_bricks_foundation', count: 2 }, { item: 'stone_bricks_stair', count: 1 }, { item: 'iron_door', count: 1 }], shape: 'tower', c1: '#8b9199', c2: '#d9b382', desc: 'A complete stone tower with battlements and an iron door. A sturdy landmark or defensive tower.' },
];

// ---------------------------------------------------------------------------
// Human workforce definitions
// ---------------------------------------------------------------------------
export interface HumanJobDef { key: string; name: string; short: string; desc: string; icon: string }
export const HUMAN_JOBS: HumanJobDef[] = [
  { key: 'auto', name: 'Auto Assign', short: 'AUTO', desc: 'The worker picks the best available station and job for their skills.', icon: 'gear' },
  { key: 'mining', name: 'Mining', short: 'MINE', desc: 'Works mines, quarries and mining stations to extract stone, coal, ores and gems.', icon: 'pickaxe' },
  { key: 'logging', name: 'Logging', short: 'LOGS', desc: 'Chops logs at logging stations and logging camps.', icon: 'axe' },
  { key: 'farming', name: 'Farming', short: 'FARM', desc: 'Tends farm plots, plants crops, waters them and harvests produce into base storage.', icon: 'farm' },
  { key: 'planting', name: 'Planting', short: 'PLANT', desc: 'Plants seeds and harvests ripe crops on farm plots.', icon: 'seed' },
  { key: 'watering', name: 'Watering', short: 'WATER', desc: 'Waters farm plots so crops grow even without rain or nearby water.', icon: 'drop' },
  { key: 'gathering', name: 'Gathering', short: 'GATHER', desc: 'Forages fiber, berries, herbs and mushrooms around the base.', icon: 'fiber' },
  { key: 'cooking', name: 'Cooking', short: 'COOK', desc: 'Cooks meals at the Cooking Station.', icon: 'flame' },
  { key: 'smelting', name: 'Smelting', short: 'SMELT', desc: 'Runs Furnaces, Smelters and Foundries to make ingots, bars and steel.', icon: 'furnace' },
  { key: 'refining', name: 'Refining', short: 'REFINE', desc: 'Crushes ore, mixes chemicals and refines materials at the Ore Crusher, Concrete Mixer and Chemistry Station.', icon: 'potion' },
  { key: 'masonry', name: 'Masonry', short: 'MASON', desc: 'Cuts stone at the Masonry Station, Stone Cutter and Concrete Mixer.', icon: 'hammer' },
  { key: 'construction', name: 'Construction', short: 'BUILD', desc: 'Assembles building parts and tools at the Workbench, Wood Workshop and Masonry Station.', icon: 'hammer' },
  { key: 'crafting', name: 'Crafting', short: 'CRAFT', desc: 'Crafts goods at the Workbench, Sawmill, Assembler, Pal Gear Workbench and Mint.', icon: 'gear' },
  { key: 'metalworking', name: 'Metalworking', short: 'METAL', desc: 'Forges plates, pipes, beams and components at the Metalworking Bench, Foundry and Anvil.', icon: 'ingot' },
  { key: 'gem_polishing', name: 'Gemstone Polishing', short: 'GEMS', desc: 'Polishes rough gemstones into high-quality polished gems at the Gemstone Polishing Bench.', icon: 'gem' },
  { key: 'jewelry', name: 'Jewelry Manufacturing', short: 'JEWEL', desc: 'Crafts fine jewelry at the Jewelry Crafting Bench.', icon: 'star' },
  { key: 'transporting', name: 'Transporting', short: 'HAUL', desc: 'Hauls supplies and finished goods into base storage at the Warehouse.', icon: 'chest' },
  { key: 'storage', name: 'Storage Management', short: 'STORE', desc: 'Sorts stock and turns fiber and cotton into cloth at the Warehouse.', icon: 'chest' },
  { key: 'animal_care', name: 'Animal Care', short: 'CARE', desc: 'Brushes Pals at the Feed Box and Cooler, producing fur and improving Pal morale.', icon: 'hide' },
  { key: 'medical', name: 'Medical Treatment', short: 'MEDIC', desc: 'Makes medicine and bandages at the Medicine Station and heals workers at the Healing Station.', icon: 'potion' },
  { key: 'defense', name: 'Base Defense', short: 'GUARD', desc: 'Patrols the base and fights zombies and bandits with their equipped weapon.', icon: 'sword' },
  { key: 'merchant', name: 'Base Merchant', short: 'TRADE', desc: 'Runs a Market Stall: sells stocked goods to customers for gold and trades directly with you.', icon: 'core' },
];
export const HUMAN_JOB_KEYS = HUMAN_JOBS.map(j => j.key);
export const HUMAN_SKILL_KEYS = HUMAN_JOB_KEYS.filter(k => k !== 'auto');
export interface HumanTraitDef { key: string; name: string; desc: string; work?: number; trade?: number; morale?: number; hp?: number; combat?: number }
export const HUMAN_TRAITS: HumanTraitDef[] = [
  { key: 'hardworker', name: 'Hard Worker', desc: '+20% work speed.', work: 1.2 },
  { key: 'cheerful', name: 'Cheerful', desc: 'Morale stays higher and recovers faster.', morale: 1.25 },
  { key: 'tough', name: 'Tough', desc: '+25% health and +15% defense damage.', hp: 1.25, combat: 1.15 },
  { key: 'trader', name: 'Silver Tongue', desc: 'Pays 15% more when buying your goods.', trade: 1.15 },
  { key: 'artisan', name: 'Artisan', desc: '+15% work speed at crafting, gem and jewelry benches.', work: 1.15 },
  { key: 'gourmet', name: 'Gourmet', desc: 'Gains more morale from good meals.', morale: 1.15 },
  { key: 'nightowl', name: 'Night Owl', desc: 'Works through the night without resting.', work: 1.05 },
  { key: 'loyal', name: 'Loyal', desc: 'Loyalty grows faster and never drops below 40.', morale: 1.1 },
];
export const HUMAN_NAMES = ['Aria', 'Bram', 'Celia', 'Dorian', 'Elin', 'Fenn', 'Greta', 'Hale', 'Ivy', 'Jori', 'Kira', 'Lorne', 'Mabel', 'Niko', 'Orla', 'Perrin', 'Quin', 'Rhea', 'Silas', 'Tessa', 'Ulric', 'Vera', 'Wynn', 'Yara', 'Zane', 'Ansel', 'Bryn', 'Cora', 'Dax', 'Esme'];
export const HUMAN_LOOKS = ['villager_a', 'villager_b', 'villager_c', 'guard_v', 'trader_v', 'worker_v'];
export const HUMAN_PREFS = ['gems', 'jewelry', 'food', 'materials', 'tools', 'books'];

/** Jobs that a human can do at a given workstation, and the stations each job prefers. */
export const JOB_STATIONS: Record<string, string[]> = {
  mining: ['mining_station', 'stone_quarry', 'coal_mine', 'copper_mine', 'iron_mine', 'silver_mine', 'gold_mine', 'crystal_mine', 'rare_mineral_mine', 'ore_crusher'],
  logging: ['logging_station', 'wood_logging_camp'],
  farming: ['farm_plot'], planting: ['farm_plot'], watering: ['farm_plot'],
  gathering: ['wood_logging_camp', 'farm_plot'],
  cooking: ['cooking_station'],
  smelting: ['foundry', 'smelter', 'furnace'],
  refining: ['ore_crusher', 'concrete_mixer', 'chemistry_station', 'smelter'],
  masonry: ['masonry_station', 'stone_cutter', 'concrete_mixer'],
  construction: ['workbench', 'wood_workshop', 'masonry_station'],
  crafting: ['assembler', 'pal_gear', 'workbench', 'sawmill', 'mint', 'wood_workshop'],
  metalworking: ['metalworking_bench', 'foundry', 'anvil'],
  gem_polishing: ['gem_polisher'],
  jewelry: ['jewelry_bench'],
  transporting: ['warehouse'],
  storage: ['warehouse'],
  animal_care: ['feed_box', 'cooler'],
  medical: ['medicine_station', 'healing_station'],
  defense: [],
  merchant: ['market_stall'],
};

/** Stations whose worker cycle is handled directly by a job rule (not by a crafting recipe). */
export const SPECIAL_STATIONS = new Set([
  'farm_plot', 'mining_station', 'stone_quarry', 'coal_mine', 'copper_mine', 'iron_mine', 'silver_mine', 'gold_mine',
  'crystal_mine', 'rare_mineral_mine', 'logging_station', 'wood_logging_camp', 'warehouse', 'feed_box', 'cooler',
  'healing_station', 'market_stall',
]);

// ---------------------------------------------------------------------------
// Helpers used by economy displays and runtime
// ---------------------------------------------------------------------------
export function roundCost(count: number, inCount: number): number {
  return Math.max(1, Math.round(count * inCount));
}
export function jewelryCost(t: JewelryDef, q: number): { item: string; count: number }[] {
  const out: { item: string; count: number }[] = [];
  const g = t.gold + q * 2;
  const s = t.silver > 0 ? t.silver + q : 0;
  if (g > 0) out.push({ item: 'gold_ingot', count: g });
  if (s > 0) out.push({ item: 'silver_ingot', count: s });
  const qk = JEWELRY_QUALITIES[q].key;
  for (const gem of t.gems) out.push({ item: `polished_${gem}_${qk}`, count: 1 });
  return out;
}

// ---------------------------------------------------------------------------
// Build the generated items, recipes and structures
// ---------------------------------------------------------------------------
export const ECON_ITEMS: EconItemSeed[] = [];
export const ECON_RECIPES: EconRecipeSeed[] = [];
export const ECON_STRUCTURES: EconStructureSeed[] = [];

export const WOOD_RECIPE_IDS: string[] = [];
export const WOOD_STRUCT_IDS: string[] = [];
export const STONE_RECIPE_IDS: string[] = [];
export const STONE_STRUCT_IDS: string[] = [];
export const METAL_RECIPE_IDS: string[] = [];
export const METAL_STRUCT_IDS: string[] = [];
export const GOLD_RECIPE_IDS: string[] = [];
export const GOLD_STRUCT_IDS: string[] = [];
export const GEM_RECIPE_IDS: string[] = [];
export const JEWELRY_RECIPE_IDS: string[] = [];
export const JEWELRY_MASTER_RECIPE_IDS: string[] = [];
export const CAPTURE_RECIPE_IDS: string[] = [];
export const STRUCTURE_COSTS: Record<string, { item: string; count: number }[]> = {};
export const PIECE_INFO: Record<string, { mat: string; form: string; family: 'wood' | 'stone' | 'metal'; c1: string; c2: string; c3: string; name: string }> = {};

// Raw gem display names are updated in data.ts; polished gem and jewelry item values are derived here.
const itemValues = new Map<string, number>();
const jewelMul = [1, 2.2, 4.6, 9.5, 19];

export function econItemBaseValue(id: string): number | undefined {
  return itemValues.get(id);
}

function addItem(seed: EconItemSeed, value: number): void {
  ECON_ITEMS.push(seed);
  itemValues.set(seed.id, value);
}

// ---- Base processed stone items that do not exist yet ----
for (const m of STONE_MATS) {
  if (!m.isNew) continue;
  addItem({ id: m.base, name: m.name, shape: 'cube', c1: m.c1, c2: m.c2, stack: 99, category: 'resource', desc: `Processed stone building material. Used for ${m.name.toLowerCase()} building pieces and sold to merchants.` }, m.baseValue);
}

// ---- Wood items, recipes and building pieces ----
for (const w of WOOD_MATS) {
  for (const f of WOOD_FORMS) {
    const id = `${w.key}_${f.form}`;
    addItem({ id, name: `${w.name} ${f.label}`, shape: f.icon, c1: w.c1, c2: w.c2, stack: 99, category: 'resource', wood: false, desc: `${w.name} ${f.label.toLowerCase()} made at the Wood Workshop. Keeps the ${w.name.toLowerCase()} colour and grain. Place it as a building piece or sell it for gold.` }, Math.max(1, Math.round(w.rawValue * f.mult)));
    const rid = `e_wood_${w.key}_${f.form}`;
    ECON_RECIPES.push({ id: rid, out: id, count: f.out, cost: [{ item: w.raw, count: f.logs }], station: 'wood_workshop', cat: 'Wood Processing', xp: 3, time: 0.55 });
    WOOD_RECIPE_IDS.push(rid);
    const ptype = `piece_${w.key}_${f.form}`;
    const pcost = [{ item: id, count: 1 }];
    ECON_STRUCTURES.push({ type: ptype, name: `${w.name} ${f.label}`, cat: w.name, cost: pcost, shape: 'cube', c1: w.c1, c2: w.c2, desc: `Placeable ${w.name.toLowerCase()} ${f.label.toLowerCase()}. Snaps to the block grid, rotates with R, upgrades to stronger materials and can be dismantled for a material refund.${f.form === 'chest' ? ' Opens as a personal storage chest.' : ''}` });
    STRUCTURE_COSTS[ptype] = pcost; WOOD_STRUCT_IDS.push(ptype);
    PIECE_INFO[ptype] = { mat: w.key, form: f.form, family: 'wood', c1: w.c1, c2: w.c2, c3: w.c3, name: `${w.name} ${f.label}` };
  }
}

// ---- Stone items, recipes and building pieces ----
for (const m of STONE_MATS) {
  const mStation = m.station || 'masonry_station';
  // base material recipe
  if (m.isNew) {
    const rid = `e_stone_${m.key}_base`;
    ECON_RECIPES.push({ id: rid, out: m.base, count: m.baseOut || 2, cost: [{ item: m.raw || 'stone', count: m.rawCount || 2 }], station: mStation, cat: 'Stone Processing', xp: 3, time: 0.6 });
    STONE_RECIPE_IDS.push(rid);
  } else if (m.key === 'stone_bricks') {
    const rid = 'e_stone_bricks_masonry';
    ECON_RECIPES.push({ id: rid, out: 'stone_bricks', count: 2, cost: [{ item: 'stone', count: 3 }], station: 'masonry_station', cat: 'Stone Processing', xp: 4, time: 0.7 });
    STONE_RECIPE_IDS.push(rid);
  } else if (m.key === 'concrete') {
    const rid = 'e_concrete_mix';
    ECON_RECIPES.push({ id: rid, out: 'concrete', count: 2, cost: [{ item: 'stone', count: 3 }, { item: 'sand', count: 2 }, { item: 'clay', count: 1 }], station: 'concrete_mixer', cat: 'Stone Processing', xp: 6, time: 0.9 });
    STONE_RECIPE_IDS.push(rid);
  } else if (m.key === 'marble') {
    const rid = 'e_marble_block';
    ECON_RECIPES.push({ id: rid, out: 'marble', count: 1, cost: [{ item: 'marble', count: 1 }, { item: 'sand', count: 1 }], station: 'masonry_station', cat: 'Stone Processing', xp: 3, time: 0.6 });
    STONE_RECIPE_IDS.push(rid);
  } else if (m.key === 'slate') {
    const rid = 'e_slate_block';
    ECON_RECIPES.push({ id: rid, out: 'slate', count: 2, cost: [{ item: 'stone', count: 2 }, { item: 'coal', count: 1 }], station: 'masonry_station', cat: 'Stone Processing', xp: 4, time: 0.7 });
    STONE_RECIPE_IDS.push(rid);
  }
  for (const f of STONE_FORMS) {
    const isBlock = f.form === 'block';
    const id = isBlock ? m.base : `${m.key}_${f.form}`;
    if (!isBlock) {
      addItem({ id, name: `${m.name} ${f.label}`, shape: f.icon, c1: m.c1, c2: m.c2, stack: 99, category: 'resource', desc: `${m.name} ${f.label.toLowerCase()} cut at the ${mStation === 'concrete_mixer' ? 'Concrete Mixer' : 'Masonry Station'}. Place it as a building piece or sell it.` }, Math.max(1, Math.round(m.baseValue * f.mult)));
      const rid = `e_stone_${m.key}_${f.form}`;
      ECON_RECIPES.push({ id: rid, out: id, count: f.out, cost: [{ item: m.base, count: f.need }], station: mStation, cat: 'Stone Processing', xp: 4, time: 0.65 });
      STONE_RECIPE_IDS.push(rid);
    }
    const ptype = `piece_${m.key}_${f.form}`;
    const pcost = [{ item: id, count: 1 }];
    ECON_STRUCTURES.push({ type: ptype, name: `${m.name} ${f.label}`, cat: m.name, cost: pcost, shape: 'cube', c1: m.c1, c2: m.c2, desc: `Placeable ${m.name.toLowerCase()} ${f.label.toLowerCase()}. Snaps to the grid, upgrades to concrete, metal or advanced materials, and can be dismantled for a refund.` });
    STRUCTURE_COSTS[ptype] = pcost; STONE_STRUCT_IDS.push(ptype);
    PIECE_INFO[ptype] = { mat: m.key, form: f.form, family: 'stone', c1: m.c1, c2: m.c2, c3: m.c3, name: `${m.name} ${f.label}` };
  }
}

// ---- Crushed ore, foundry ingots, gold bar, minting recipes ----
for (const k of CRUSH_MATS) {
  const metal = METAL_MATS.find(m => m.key === k)!;
  const ore = metal.ore!;
  const cid = `crushed_${k}`;
  addItem({ id: cid, name: `Crushed ${metal.name} Ore`, shape: 'rock', c1: metal.c3, c2: metal.c2, stack: 99, category: 'resource', desc: `Crushed ${metal.name.toLowerCase()} ore. Smelt it in a Foundry for 2 ingots per batch.` }, Math.round(metal.value * 0.62));
  const crid = `e_crush_${k}`;
  ECON_RECIPES.push({ id: crid, out: cid, count: 3, cost: [{ item: ore, count: 2 }], station: 'ore_crusher', cat: 'Ore Processing', xp: 5, time: 0.8 });
  METAL_RECIPE_IDS.push(crid);
  const frid = `e_foundry_${k}`;
  ECON_RECIPES.push({ id: frid, out: `${k}_ingot`, count: 2, cost: [{ item: cid, count: 3 }, { item: 'coal', count: 1 }], station: 'foundry', cat: 'Ore Processing', xp: 9, time: 1.0 });
  METAL_RECIPE_IDS.push(frid);
}
addItem({ id: 'gold_bar', name: 'Gold Bar', shape: 'ingot', c1: '#ffd23c', c2: '#fff6c4', stack: 99, category: 'resource', rarity: 3, desc: 'A pure stamped gold bar. Worth far more than the same gold in coin form. Sell it to merchants or mint it into coins.' }, 300);
ECON_RECIPES.push({ id: 'e_gold_bar', out: 'gold_bar', count: 1, cost: [{ item: 'gold_ingot', count: 2 }], station: 'foundry', cat: 'Gold Processing', xp: 12, time: 1.1 });
GOLD_RECIPE_IDS.push('e_gold_bar');
ECON_RECIPES.push({ id: 'e_mint_ingot', out: 'gold_coin', count: 100, cost: [{ item: 'gold_ingot', count: 1 }], station: 'mint', cat: 'Gold Processing', xp: 6, time: 0.8 });
GOLD_RECIPE_IDS.push('e_mint_ingot');
ECON_RECIPES.push({ id: 'e_mint_bar', out: 'gold_coin', count: 280, cost: [{ item: 'gold_bar', count: 1 }], station: 'mint', cat: 'Gold Processing', xp: 8, time: 0.9 });
GOLD_RECIPE_IDS.push('e_mint_bar');

// ---- Metal items, recipes and building pieces ----
for (const m of METAL_MATS) {
  for (const f of METAL_FORMS) {
    const id = `${m.key}_${f.form}`;
    const isGoldBlock = m.key === 'gold' && f.form === 'block';
    addItem({ id, name: `${m.name} ${f.label}`, shape: f.icon, c1: m.c1, c2: m.c2, stack: 99, category: 'resource', rarity: m.key === 'gold' || m.key === 'pal_alloy' ? 3 : m.key === 'steel' || m.key === 'platinum' ? 2 : 0, desc: `${m.name} ${f.label.toLowerCase()} made at the Metalworking Bench. Place it as a building piece or sell it.` }, isGoldBlock ? 900 : Math.max(1, Math.round(m.value * f.mult)));
    const rid = `e_metal_${m.key}_${f.form}`;
    const cost = isGoldBlock ? [{ item: 'gold_bar', count: 2 }] : [{ item: m.base, count: f.need }];
    ECON_RECIPES.push({ id: rid, out: id, count: f.out, cost, station: 'metalworking_bench', cat: 'Metal Processing', xp: m.key === 'gold' ? 9 : 5, time: 0.75 });
    (m.luxury ? GOLD_RECIPE_IDS : METAL_RECIPE_IDS).push(rid);
    const ptype = `piece_${m.key}_${f.form}`;
    const pcost = [{ item: id, count: 1 }];
    const cat = m.name;
    ECON_STRUCTURES.push({ type: ptype, name: `${m.name} ${f.label}`, cat, cost: pcost, shape: 'cube', c1: m.c1, c2: m.c2, desc: `Placeable ${m.name.toLowerCase()} ${f.label.toLowerCase()}.${m.luxury ? ' A gleaming luxury building piece made of solid gold.' : ''} Snaps to the grid, can be upgraded and dismantled for a refund.${f.form === 'container' ? ' Opens as a storage container.' : ''}` });
    STRUCTURE_COSTS[ptype] = pcost; (m.luxury ? GOLD_STRUCT_IDS : METAL_STRUCT_IDS).push(ptype);
    PIECE_INFO[ptype] = { mat: m.key, form: f.form, family: 'metal', c1: m.c1, c2: m.c2, c3: m.c3, name: `${m.name} ${f.label}` };
  }
}

// ---- Gemstones: polished grades ----
for (const gem of GEMS) {
  for (let q = 0; q < GEM_QUALITIES.length; q++) {
    const gq = GEM_QUALITIES[q];
    const id = `polished_${gem.key}_${gq.key}`;
    const value = Math.round(gem.rawValue * gq.mul);
    addItem({ id, name: `${gq.label} Polished ${gem.name}`, shape: 'gem', c1: gem.c1, c2: gem.c2, stack: 99, category: 'resource', rarity: Math.min(4, q), desc: `A ${gq.label.toLowerCase()} polished ${gem.name.toLowerCase()}. Sells for ${value} gold before market bonuses. Cut and polished at the Gemstone Polishing Bench.` }, value);
    const rid = `e_polish_${gem.key}_${gq.key}`;
    const cost = q === 0 ? [{ item: gem.raw, count: 1 }] : [{ item: `polished_${gem.key}_${GEM_QUALITIES[q - 1].key}`, count: 1 }, { item: gem.raw, count: 1 }];
    ECON_RECIPES.push({ id: rid, out: id, count: 1, cost, station: 'gem_polisher', cat: 'Gem Polishing', xp: 12 + q * 6, time: 1.0 + q * 0.35 });
    GEM_RECIPE_IDS.push(rid);
  }
}

// ---- Jewelry: 12 types x 5 qualities ----
for (const jt of JEWELRY_TYPES) {
  for (let q = 0; q < JEWELRY_QUALITIES.length; q++) {
    const qd = JEWELRY_QUALITIES[q];
    const id = `jewel_${jt.id}_${qd.key}`;
    const value = Math.round(jt.base * jewelMul[q]);
    addItem({ id, name: `${qd.label} ${jt.name}`, shape: jt.shape, c1: jt.c1, c2: jt.c2, stack: 20, category: 'misc', rarity: Math.min(4, q), desc: `${jt.desc} ${qd.label} quality. Sells for about ${value} gold before market and charisma bonuses.` }, value);
    const rid = `e_jewel_${jt.id}_${qd.key}`;
    ECON_RECIPES.push({ id: rid, out: id, count: 1, cost: jewelryCost(jt, q), station: 'jewelry_bench', cat: 'Jewelry', xp: 14 + q * 10, time: 1.2 + q * 0.45 });
    JEWELRY_RECIPE_IDS.push(rid);
    if (q >= 2) JEWELRY_MASTER_RECIPE_IDS.push(rid);
  }
}

// ---- Capture gear ----
addItem({ id: 'recruit_net', name: 'Recruit Net', shape: 'trap', c1: '#e4c36f', c2: '#d9a683', stack: 20, category: 'misc', desc: 'A padded capture net for humans. Select it and press USE (or C) near a village NPC to try to recruit them. Weaken the target first for a much higher chance. Recruited humans join your base workforce.' }, 28);
addItem({ id: 'master_net', name: 'Master Recruit Net', shape: 'trap', c1: '#ffd24a', c2: '#67e9ff', stack: 10, category: 'misc', rarity: 2, desc: 'A reinforced recruitment net with a much higher capture chance. Works on guards and traders too.' }, 140);
ECON_RECIPES.push({ id: 'e_recruit_net', out: 'recruit_net', count: 1, cost: [{ item: 'fiber', count: 6 }, { item: 'cloth', count: 2 }, { item: 'iron_ingot', count: 1 }], station: 'capture_station', cat: 'Recruitment', xp: 8, time: 0.9 });
ECON_RECIPES.push({ id: 'e_master_net', out: 'master_net', count: 1, cost: [{ item: 'fiber', count: 8 }, { item: 'cloth', count: 4 }, { item: 'steel_ingot', count: 2 }, { item: 'gold_ingot', count: 1 }], station: 'capture_station', cat: 'Recruitment', xp: 18, time: 1.3 });
CAPTURE_RECIPE_IDS.push('e_recruit_net', 'e_master_net');

// ---- Economy buildings and prefabs ----
for (const s of ECON_STATIONS) {
  ECON_STRUCTURES.push({ type: s.type, name: s.name, cat: s.cat, cost: s.cost, shape: s.shape, c1: s.c1, c2: s.c2, desc: s.desc, station: s.station, work: s.work });
  STRUCTURE_COSTS[s.type] = s.cost;
}
for (const s of ECON_PREFAB) {
  ECON_STRUCTURES.push(s);
  STRUCTURE_COSTS[s.type] = s.cost;
}
