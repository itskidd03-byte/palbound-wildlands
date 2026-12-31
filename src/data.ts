import type { Cost, Element, IconShape, Job, ToolKind, Quality } from './types';
import { ECON_ITEMS, ECON_RECIPES, ECON_STRUCTURES } from './econ-defs';

// ---------------------------------------------------------------------------
// Blocks, textures, items, recipes, structures and biomes
// ---------------------------------------------------------------------------
export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, GRANITE: 4, LIMESTONE: 5, SLATE: 6, MARBLE: 7,
  SAND: 8, SANDSTONE: 9, GRAVEL: 10, CLAY: 11, MUD: 12, SNOW: 13, ICE: 14, WATER: 15,
  LAVA: 16, MAGMA: 17, OBSIDIAN: 18, BEDROCK: 19, OAK_LOG: 20, OAK_LEAVES: 21, PINE_LOG: 22,
  PINE_LEAVES: 23, BIRCH_LOG: 24, BIRCH_LEAVES: 25, DARK_LOG: 26, DARK_LEAVES: 27,
  JUNGLE_LOG: 28, JUNGLE_LEAVES: 29, ANCIENT_LOG: 30, ANCIENT_LEAVES: 31, COAL_ORE: 32,
  COPPER_ORE: 33, IRON_ORE: 34, SILVER_ORE: 35, GOLD_ORE: 36, PLATINUM_ORE: 37,
  DIAMOND_ORE: 38, EMERALD_ORE: 39, RUBY_ORE: 40, SAPPHIRE_ORE: 41, AMETHYST_ORE: 42,
  CRYSTAL: 43, PLANKS: 44, STONE_BRICKS: 45, BRICKS: 46, CONCRETE: 47, METAL_BLOCK: 48,
  ALLOY_BLOCK: 49, GLASS: 50, CACTUS: 51, BASALT: 52, MOSSY_STONE: 53, ASH: 54, BERRY_BUSH: 55,
  STAR_ORE: 56,
} as const;

export type BlockId = number;
export type ToolType = 'hand' | 'pickaxe' | 'axe' | 'shovel' | 'none';

export interface BlockDef {
  id: number;
  name: string;
  tiles: [number, number, number]; // top, side, bottom atlas tiles
  hardness: number;
  tool: ToolType;
  tier: number;
  drop?: { item: string; min: number; max: number; chance?: number };
  placeItem?: string;
  liquid?: boolean;
  emissive?: boolean;
  xp?: number;
  noise?: number;
}

// Atlas tile indexes (64 tiles, 8 x 8).
export const T = {
  GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, GRANITE: 4, LIMESTONE: 5, SLATE: 6, MARBLE: 7,
  SAND: 8, SANDSTONE_TOP: 9, SANDSTONE_SIDE: 10, GRAVEL: 11, CLAY: 12, MUD: 13, SNOW: 14, ICE: 15,
  WATER: 16, LAVA: 17, MAGMA: 18, OBSIDIAN: 19, BEDROCK: 20, OAK_SIDE: 21, OAK_TOP: 22, OAK_LEAVES: 23,
  PINE_SIDE: 24, PINE_TOP: 25, PINE_LEAVES: 26, BIRCH_SIDE: 27, BIRCH_TOP: 28, BIRCH_LEAVES: 29,
  DARK_SIDE: 30, DARK_TOP: 31, DARK_LEAVES: 32, JUNGLE_SIDE: 33, JUNGLE_TOP: 34, JUNGLE_LEAVES: 35,
  ANCIENT_SIDE: 36, ANCIENT_TOP: 37, ANCIENT_LEAVES: 38, COAL_ORE: 39, COPPER_ORE: 40, IRON_ORE: 41,
  SILVER_ORE: 42, GOLD_ORE: 43, PLATINUM_ORE: 44, DIAMOND_ORE: 45, EMERALD_ORE: 46, RUBY_ORE: 47,
  SAPPHIRE_ORE: 48, AMETHYST_ORE: 49, CRYSTAL: 50, PLANKS: 51, STONE_BRICKS: 52, BRICKS: 53,
  CONCRETE: 54, METAL_BLOCK: 55, ALLOY_BLOCK: 56, GLASS: 57, CACTUS: 58, BASALT_SIDE: 59,
  BASALT_TOP: 60, MOSSY_STONE: 61, ASH: 62, BERRY_BUSH: 63,
} as const;

const tileOre = (ore: number): [number, number, number] => [ore, ore, ore];
const tileLog = (side: number, top: number): [number, number, number] => [top, side, top];
const tileAll = (t: number): [number, number, number] => [t, t, t];

export const BLOCKS: BlockDef[] = [
  { id: 0, name: 'Air', tiles: tileAll(0), hardness: 0, tool: 'none', tier: 0, liquid: false },
  { id: 1, name: 'Grass Block', tiles: [T.GRASS_TOP, T.GRASS_SIDE, T.DIRT], hardness: 0.55, tool: 'shovel', tier: 0, drop: { item: 'dirt', min: 1, max: 1 }, noise: 0.5 },
  { id: 2, name: 'Dirt', tiles: tileAll(T.DIRT), hardness: 0.5, tool: 'shovel', tier: 0, drop: { item: 'dirt', min: 1, max: 1 }, placeItem: 'dirt', noise: 0.5 },
  { id: 3, name: 'Stone', tiles: tileAll(T.STONE), hardness: 2.4, tool: 'pickaxe', tier: 0, drop: { item: 'stone', min: 1, max: 1 }, placeItem: 'stone', noise: 0.9 },
  { id: 4, name: 'Granite', tiles: tileAll(T.GRANITE), hardness: 3.0, tool: 'pickaxe', tier: 1, drop: { item: 'granite', min: 1, max: 1 }, placeItem: 'granite', noise: 0.9 },
  { id: 5, name: 'Limestone', tiles: tileAll(T.LIMESTONE), hardness: 2.2, tool: 'pickaxe', tier: 0, drop: { item: 'limestone', min: 1, max: 1 }, placeItem: 'limestone', noise: 0.9 },
  { id: 6, name: 'Slate', tiles: tileAll(T.SLATE), hardness: 3.0, tool: 'pickaxe', tier: 1, drop: { item: 'slate', min: 1, max: 1 }, placeItem: 'slate', noise: 0.9 },
  { id: 7, name: 'Marble', tiles: tileAll(T.MARBLE), hardness: 2.8, tool: 'pickaxe', tier: 1, drop: { item: 'marble', min: 1, max: 1 }, placeItem: 'marble', noise: 0.9 },
  { id: 8, name: 'Sand', tiles: tileAll(T.SAND), hardness: 0.45, tool: 'shovel', tier: 0, drop: { item: 'sand', min: 1, max: 1 }, placeItem: 'sand', noise: 0.4 },
  { id: 9, name: 'Sandstone', tiles: [T.SANDSTONE_TOP, T.SANDSTONE_SIDE, T.SANDSTONE_TOP], hardness: 1.8, tool: 'pickaxe', tier: 0, drop: { item: 'sandstone', min: 1, max: 1 }, placeItem: 'sandstone', noise: 0.8 },
  { id: 10, name: 'Gravel', tiles: tileAll(T.GRAVEL), hardness: 0.6, tool: 'shovel', tier: 0, drop: { item: 'gravel', min: 1, max: 1 }, placeItem: 'gravel', noise: 0.7 },
  { id: 11, name: 'Clay', tiles: tileAll(T.CLAY), hardness: 0.65, tool: 'shovel', tier: 0, drop: { item: 'clay', min: 1, max: 2 }, placeItem: 'clay', noise: 0.5 },
  { id: 12, name: 'Mud', tiles: tileAll(T.MUD), hardness: 0.5, tool: 'shovel', tier: 0, drop: { item: 'mud', min: 1, max: 1 }, placeItem: 'mud', noise: 0.4 },
  { id: 13, name: 'Snow Block', tiles: tileAll(T.SNOW), hardness: 0.3, tool: 'shovel', tier: 0, drop: { item: 'snow', min: 1, max: 1 }, placeItem: 'snow', noise: 0.3 },
  { id: 14, name: 'Ice', tiles: tileAll(T.ICE), hardness: 1.2, tool: 'pickaxe', tier: 0, drop: { item: 'ice', min: 1, max: 1 }, placeItem: 'ice', noise: 0.6 },
  { id: 15, name: 'Water', tiles: tileAll(T.WATER), hardness: 0, tool: 'none', tier: 0, liquid: true },
  { id: 16, name: 'Lava', tiles: tileAll(T.LAVA), hardness: 0, tool: 'none', tier: 0, liquid: true, emissive: true },
  { id: 17, name: 'Magma', tiles: tileAll(T.MAGMA), hardness: 2.8, tool: 'pickaxe', tier: 1, drop: { item: 'magma', min: 1, max: 1 }, emissive: true, noise: 0.8 },
  { id: 18, name: 'Obsidian', tiles: tileAll(T.OBSIDIAN), hardness: 8, tool: 'pickaxe', tier: 3, drop: { item: 'obsidian', min: 1, max: 1 }, placeItem: 'obsidian', noise: 1.0 },
  { id: 19, name: 'Bedrock', tiles: tileAll(T.BEDROCK), hardness: Infinity, tool: 'none', tier: 99 },
  { id: 20, name: 'Oak Log', tiles: tileLog(T.OAK_SIDE, T.OAK_TOP), hardness: 1.2, tool: 'axe', tier: 0, drop: { item: 'oak_log', min: 1, max: 1 }, placeItem: 'oak_log' },
  { id: 21, name: 'Oak Leaves', tiles: tileAll(T.OAK_LEAVES), hardness: 0.25, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 1, chance: 0.35 } },
  { id: 22, name: 'Pine Log', tiles: tileLog(T.PINE_SIDE, T.PINE_TOP), hardness: 1.2, tool: 'axe', tier: 0, drop: { item: 'pine_log', min: 1, max: 1 }, placeItem: 'pine_log' },
  { id: 23, name: 'Pine Leaves', tiles: tileAll(T.PINE_LEAVES), hardness: 0.25, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 1, chance: 0.3 } },
  { id: 24, name: 'Birch Log', tiles: tileLog(T.BIRCH_SIDE, T.BIRCH_TOP), hardness: 1.1, tool: 'axe', tier: 0, drop: { item: 'birch_log', min: 1, max: 1 }, placeItem: 'birch_log' },
  { id: 25, name: 'Birch Leaves', tiles: tileAll(T.BIRCH_LEAVES), hardness: 0.25, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 1, chance: 0.3 } },
  { id: 26, name: 'Darkwood Log', tiles: tileLog(T.DARK_SIDE, T.DARK_TOP), hardness: 1.5, tool: 'axe', tier: 0, drop: { item: 'dark_log', min: 1, max: 1 }, placeItem: 'dark_log' },
  { id: 27, name: 'Darkwood Leaves', tiles: tileAll(T.DARK_LEAVES), hardness: 0.25, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 1, chance: 0.4 } },
  { id: 28, name: 'Jungle Log', tiles: tileLog(T.JUNGLE_SIDE, T.JUNGLE_TOP), hardness: 1.4, tool: 'axe', tier: 0, drop: { item: 'jungle_log', min: 1, max: 1 }, placeItem: 'jungle_log' },
  { id: 29, name: 'Jungle Leaves', tiles: tileAll(T.JUNGLE_LEAVES), hardness: 0.25, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 1, chance: 0.35 } },
  { id: 30, name: 'Ancient Log', tiles: tileLog(T.ANCIENT_SIDE, T.ANCIENT_TOP), hardness: 2.0, tool: 'axe', tier: 1, drop: { item: 'ancient_log', min: 1, max: 1 }, placeItem: 'ancient_log' },
  { id: 31, name: 'Ancient Leaves', tiles: tileAll(T.ANCIENT_LEAVES), hardness: 0.3, tool: 'hand', tier: 0, drop: { item: 'fiber', min: 1, max: 2, chance: 0.45 } },
  { id: 32, name: 'Coal Ore', tiles: tileOre(T.COAL_ORE), hardness: 2.8, tool: 'pickaxe', tier: 1, drop: { item: 'coal', min: 1, max: 2 }, xp: 3, noise: 1.1 },
  { id: 33, name: 'Copper Ore', tiles: tileOre(T.COPPER_ORE), hardness: 3.0, tool: 'pickaxe', tier: 1, drop: { item: 'copper_ore', min: 1, max: 2 }, xp: 4, noise: 1.1 },
  { id: 34, name: 'Iron Ore', tiles: tileOre(T.IRON_ORE), hardness: 3.4, tool: 'pickaxe', tier: 2, drop: { item: 'iron_ore', min: 1, max: 2 }, xp: 5, noise: 1.2 },
  { id: 35, name: 'Silver Ore', tiles: tileOre(T.SILVER_ORE), hardness: 3.8, tool: 'pickaxe', tier: 2, drop: { item: 'silver_ore', min: 1, max: 2 }, xp: 6, noise: 1.2 },
  { id: 36, name: 'Gold Ore', tiles: tileOre(T.GOLD_ORE), hardness: 4.0, tool: 'pickaxe', tier: 3, drop: { item: 'gold_ore', min: 1, max: 2 }, xp: 8, noise: 1.3 },
  { id: 37, name: 'Platinum Ore', tiles: tileOre(T.PLATINUM_ORE), hardness: 5.0, tool: 'pickaxe', tier: 4, drop: { item: 'platinum_ore', min: 1, max: 1 }, xp: 12, noise: 1.4 },
  { id: 38, name: 'Diamond Ore', tiles: tileOre(T.DIAMOND_ORE), hardness: 5.0, tool: 'pickaxe', tier: 3, drop: { item: 'diamond', min: 1, max: 1 }, xp: 15, noise: 1.4 },
  { id: 39, name: 'Emerald Ore', tiles: tileOre(T.EMERALD_ORE), hardness: 4.5, tool: 'pickaxe', tier: 3, drop: { item: 'emerald', min: 1, max: 1 }, xp: 12, noise: 1.3 },
  { id: 40, name: 'Ruby Ore', tiles: tileOre(T.RUBY_ORE), hardness: 5.5, tool: 'pickaxe', tier: 4, drop: { item: 'ruby', min: 1, max: 1 }, xp: 18, noise: 1.4 },
  { id: 41, name: 'Sapphire Ore', tiles: tileOre(T.SAPPHIRE_ORE), hardness: 5.5, tool: 'pickaxe', tier: 4, drop: { item: 'sapphire', min: 1, max: 1 }, xp: 18, noise: 1.4 },
  { id: 42, name: 'Amethyst Ore', tiles: tileOre(T.AMETHYST_ORE), hardness: 3.8, tool: 'pickaxe', tier: 2, drop: { item: 'amethyst', min: 1, max: 1 }, xp: 8, noise: 1.2 },
  { id: 43, name: 'Ancient Crystal', tiles: tileAll(T.CRYSTAL), hardness: 3.2, tool: 'pickaxe', tier: 5, drop: { item: 'ancient_crystal', min: 1, max: 2 }, emissive: true, xp: 10, noise: 1.0 },
  { id: 44, name: 'Planks', tiles: [T.PLANKS, T.PLANKS, T.PLANKS], hardness: 1.1, tool: 'axe', tier: 0, drop: { item: 'planks', min: 1, max: 1 }, placeItem: 'planks', noise: 0.8 },
  { id: 45, name: 'Stone Bricks', tiles: tileAll(T.STONE_BRICKS), hardness: 2.8, tool: 'pickaxe', tier: 0, drop: { item: 'stone_bricks', min: 1, max: 1 }, placeItem: 'stone_bricks', noise: 1.0 },
  { id: 46, name: 'Bricks', tiles: tileAll(T.BRICKS), hardness: 2.8, tool: 'pickaxe', tier: 0, drop: { item: 'bricks', min: 1, max: 1 }, placeItem: 'bricks', noise: 1.0 },
  { id: 47, name: 'Concrete', tiles: tileAll(T.CONCRETE), hardness: 3.2, tool: 'pickaxe', tier: 1, drop: { item: 'concrete', min: 1, max: 1 }, placeItem: 'concrete', noise: 1.1 },
  { id: 48, name: 'Metal Block', tiles: tileAll(T.METAL_BLOCK), hardness: 4.0, tool: 'pickaxe', tier: 2, drop: { item: 'metal_block', min: 1, max: 1 }, placeItem: 'metal_block', noise: 1.3 },
  { id: 49, name: 'Pal Alloy Block', tiles: tileAll(T.ALLOY_BLOCK), hardness: 5.5, tool: 'pickaxe', tier: 3, drop: { item: 'alloy_block', min: 1, max: 1 }, placeItem: 'alloy_block', noise: 1.4 },
  { id: 50, name: 'Reinforced Glass', tiles: tileAll(T.GLASS), hardness: 0.8, tool: 'pickaxe', tier: 0, drop: { item: 'glass', min: 1, max: 1 }, placeItem: 'glass', noise: 0.7 },
  { id: 51, name: 'Cactus', tiles: tileAll(T.CACTUS), hardness: 0.6, tool: 'axe', tier: 0, drop: { item: 'cactus', min: 1, max: 1 }, placeItem: 'cactus' },
  { id: 52, name: 'Basalt', tiles: [T.BASALT_TOP, T.BASALT_SIDE, T.BASALT_TOP], hardness: 2.5, tool: 'pickaxe', tier: 0, drop: { item: 'basalt', min: 1, max: 1 }, placeItem: 'basalt', noise: 0.9 },
  { id: 53, name: 'Mossy Stone', tiles: tileAll(T.MOSSY_STONE), hardness: 2.4, tool: 'pickaxe', tier: 0, drop: { item: 'mossy_stone', min: 1, max: 1 }, placeItem: 'mossy_stone', noise: 0.9 },
  { id: 54, name: 'Volcanic Ash', tiles: tileAll(T.ASH), hardness: 0.4, tool: 'shovel', tier: 0, drop: { item: 'ash', min: 1, max: 1 }, placeItem: 'ash', noise: 0.4 },
  { id: 55, name: 'Berry Bush', tiles: tileAll(T.BERRY_BUSH), hardness: 0.4, tool: 'hand', tier: 0, drop: { item: 'berries', min: 2, max: 3 }, placeItem: 'berry_bush' },
  { id: 56, name: 'Starfall Ore', tiles: tileAll(T.ICE), hardness: 11, tool: 'pickaxe', tier: 6, drop: { item: 'star_shard', min: 1, max: 2 }, emissive: true, xp: 35, noise: 1.5 },
];

export const isOpaqueBlock = (id: number): boolean => {
  if (id === B.AIR || id === B.WATER || id === B.LAVA) return false;
  return true;
};
export const isSolidBlock = (id: number): boolean => id !== B.AIR && id !== B.WATER && id !== B.LAVA;
export const isLiquidBlock = (id: number): boolean => id === B.WATER || id === B.LAVA;

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------
export interface ToolDef { kind: ToolKind; tier: number; speed: number; damage: number; durability: number; range?: number }
export interface ItemDef {
  id: string;
  name: string;
  desc?: string;
  shape: IconShape;
  c1: string;
  c2: string;
  stack: number;
  category: 'resource' | 'block' | 'tool' | 'weapon' | 'food' | 'sphere' | 'armor' | 'misc';
  placeBlock?: number;
  tool?: ToolDef;
  food?: { hunger: number; heal: number; thirst?: number };
  armor?: number;
  sphere?: { tier: number; mult: number };
  arrow?: number;
  wood?: boolean;
  saddle?: string;
}

const ITEMS_LIST: ItemDef[] = [];
function item(id: string, name: string, shape: IconShape, c1: string, c2: string, stack: number, category: ItemDef['category'], extra: Partial<ItemDef> = {}): void {
  ITEMS_LIST.push({ id, name, shape, c1, c2, stack, category, ...extra });
}

// Resources ------------------------------------------------------------------
item('coal', 'Coal', 'rock', '#2c2f36', '#ffb347', 99, 'resource');
item('charcoal', 'Charcoal', 'rock', '#24201e', '#ff9d3c', 99, 'resource');
for (const [id, name, c1, c2] of [
  ['copper_ore', 'Copper Ore', '#8b5a3c', '#ff9a5a'], ['iron_ore', 'Iron Ore', '#5f6d7a', '#ffd8ae'],
  ['silver_ore', 'Silver Ore', '#788797', '#f1f6ff'], ['gold_ore', 'Gold Ore', '#8a6a2f', '#ffe45c'],
  ['platinum_ore', 'Platinum Ore', '#66798c', '#d7f4ff'],
] as [string, string, string, string][]) item(id, name, 'rock', c1, c2, 99, 'resource');
for (const [id, name, c1, c2] of [
  ['diamond', 'Raw Diamond', '#35d7e8', '#c8fbff'], ['emerald', 'Raw Emerald', '#22b46b', '#9bffd0'],
  ['ruby', 'Raw Ruby', '#d73552', '#ff9aac'], ['sapphire', 'Raw Sapphire', '#365ee0', '#a8c2ff'],
  ['amethyst', 'Amethyst', '#8e55d9', '#e1b8ff'], ['ancient_crystal', 'Ancient Crystal', '#6f4dff', '#b9f6ff'],
] as [string, string, string, string][]) item(id, name, 'gem', c1, c2, 99, 'resource', { desc: 'A rare mineral prized by crafters and Pals.' });
item('obsidian', 'Obsidian', 'cube', '#241c38', '#6a48b8', 99, 'block', { placeBlock: B.OBSIDIAN });
item('pal_essence', 'Pal Essence', 'shard', '#b58cff', '#63f2ff', 99, 'resource', { desc: 'Glowing essence left behind by powerful Pals.' });
// Power components: made at an Anvil, used for Battery Banks and Pal Chargers.
item('copper_wire', 'Copper Wire', 'fiber', '#d9793e', '#ffd0a0', 99, 'resource', { desc: 'Thin copper wire for power parts. Craft at an Anvil from 1 Copper Ingot (makes 4).' });
item('electric_motor', 'Electric Motor', 'gear', '#9aa8b6', '#ffe05a', 99, 'resource', { desc: 'A small motor for power structures. Craft at an Anvil from Copper Wire and Iron Ingots.' });
item('battery', 'Battery', 'core', '#f0c63f', '#67d9ff', 99, 'resource', { desc: 'Stores power for a Battery Bank or a Pal Charger. Craft at an Anvil from Copper Wire, an Iron Ingot and an Electric Shard.' });
item('monster_core', 'Monster Core', 'core', '#7a3ad6', '#ff6a6a', 99, 'resource', { desc: 'The pulsing core of a boss. Used in endgame upgrades.' });
item('legendary_ore', 'Legendary Ore', 'gem', '#ffcf4d', '#ff5b9a', 99, 'resource', { desc: 'A deep-world metal that hums with Pal energy.' });
for (const [id, name, c1, c2] of [
  ['grass_shard', 'Grass Shard', '#4ed16a', '#c6ff87'], ['water_shard', 'Water Shard', '#2b9cff', '#9ae7ff'],
  ['fire_shard', 'Fire Shard', '#ff5a36', '#ffd166'], ['earth_shard', 'Earth Shard', '#c8934f', '#ffe0a3'],
  ['electric_shard', 'Electric Shard', '#ffd23c', '#fff6ad'], ['ice_shard', 'Ice Shard', '#7adcf5', '#e4fbff'],
  ['dark_shard', 'Dark Shard', '#8c58e8', '#debcff'], ['flying_shard', 'Flying Shard', '#a8d4ff', '#ffffff'],
  ['neutral_shard', 'Neutral Shard', '#d8c6a4', '#fff4dc'],
] as [string, string, string, string][]) item(id, name, 'shard', c1, c2, 99, 'resource');
for (const [id, name, c1, c2] of [
  ['copper_ingot', 'Copper Ingot', '#d9793e', '#ffd0a0'], ['iron_ingot', 'Iron Ingot', '#9aa8b6', '#edf4fb'],
  ['silver_ingot', 'Silver Ingot', '#c7d6e6', '#ffffff'], ['gold_ingot', 'Gold Ingot', '#f4bb35', '#fff2a8'],
  ['platinum_ingot', 'Platinum Ingot', '#b6e2f2', '#ffffff'], ['steel_ingot', 'Steel Ingot', '#596b7c', '#c9d8e6'],
  ['pal_alloy', 'Pal Alloy', '#67d8e8', '#d3abff'],
] as [string, string, string, string][]) item(id, name, 'ingot', c1, c2, 99, 'resource');
item('magma', 'Magma Block', 'cube', '#4a1f1a', '#ff7a2e', 99, 'block', { placeBlock: B.MAGMA });
// Plants & food ---------------------------------------------------------------
item('fiber', 'Plant Fiber', 'fiber', '#77bd4a', '#d8ef8e', 99, 'resource');
item('berries', 'Wild Berries', 'berry', '#d83a55', '#58b44a', 99, 'food', { food: { hunger: 12, heal: 4, thirst: 5 }, desc: 'Eat raw. Restores a little hunger, thirst and health.' });
item('wheat', 'Wheat', 'seed', '#d9b24b', '#f7e39a', 99, 'resource');
item('cotton', 'Cotton', 'fiber', '#f2f3ee', '#c9e7cb', 99, 'resource');
item('mushroom', 'Glowcap Mushroom', 'herb', '#9b65d6', '#ffe2b8', 99, 'food', { food: { hunger: 8, heal: 3 } });
item('healing_herb', 'Healing Herb', 'herb', '#43c66d', '#d5ffd8', 99, 'resource');
item('medicinal_flower', 'Medicinal Flower', 'herb', '#f08bbe', '#fff0a8', 99, 'resource');
item('seeds', 'Crop Seeds', 'seed', '#b2c95a', '#fff0b3', 99, 'resource');
item('vegetables', 'Wild Vegetables', 'food', '#ef8a3c', '#8ad35a', 99, 'food', { food: { hunger: 20, heal: 6, thirst: 6 } });
// Farm crops (grown in Farm Plots from Crop Seeds; wheat is the breeding food)
item('tomato', 'Tomato', 'berry', '#e0422f', '#ff9a6a', 99, 'food', { food: { hunger: 14, heal: 4, thirst: 10 }, desc: 'A juicy farm tomato. Restores hunger and a little thirst.' });
item('lettuce', 'Lettuce', 'herb', '#67c857', '#d4f59a', 99, 'food', { food: { hunger: 10, heal: 3, thirst: 12 }, desc: 'Crisp lettuce leaves. Light and thirst-quenching.' });
item('potato', 'Potato', 'food', '#b98a4e', '#f0d29a', 99, 'food', { food: { hunger: 18, heal: 2 }, desc: 'A hearty farm potato. Fills the belly.' });
item('meat', 'Raw Meat', 'meat', '#d36b68', '#ffd7c9', 99, 'food', { food: { hunger: 8, heal: 0 }, desc: 'Cook it at a cooking station for a much better meal.' });
item('cooked_meat', 'Cooked Meat', 'meat', '#b66a3c', '#ffd08a', 99, 'food', { food: { hunger: 36, heal: 12, thirst: 4 } });
// Mount gear (saddles, harnesses and hybrid equipment) --------------------------
for (const [id, name, c1, c2, desc] of [
  ['basic_saddle', 'Basic Saddle', '#a9754a', '#e3bb8a', 'A simple leather saddle. Equip it in your bag to ride compatible land mounts with F.'],
  ['fast_harness', 'Fast Riding Harness', '#d9b24b', '#fff0a2', 'A light racing harness. Land mounts run faster while you ride them.'],
  ['reinforced_saddle', 'Reinforced Saddle', '#8f9ba8', '#dbe5ee', 'A reinforced saddle for stronger land mounts. More speed and stamina.'],
  ['heavy_saddle', 'Heavy Saddle', '#5d6975', '#a8b6c4', 'An armoured combat saddle for the strongest land mounts.'],
  ['water_saddle', 'Water Saddle', '#3a8fce', '#8fe0ff', 'A floating water saddle. Water Pals can carry you across rivers, lakes and oceans.'],
  ['flying_saddle', 'Flying Saddle', '#8fb5d6', '#e8f7ff', 'A flying saddle. Flying Pals can take off, climb, sprint and land while you ride.'],
  ['elemental_saddle', 'Advanced Elemental Saddle', '#b58cff', '#63f2ff', 'Fits any mount with two or more elements. Fast and stamina-efficient.'],
  ['hybrid_saddle', 'Hybrid Mount Equipment', '#ff8ac4', '#ffe27a', 'Special mount equipment for bred hybrids. The best speed and stamina.'],
] as [string, string, string, string, string][]) item(id, name, 'hide', c1, c2, 1, 'misc', { saddle: id, desc });
// Creature materials ----------------------------------------------------------
for (const [id, name, shape, c1, c2] of [
  ['hide', 'Hide', 'hide', '#a9754a', '#e3bb8a'], ['fur', 'Soft Fur', 'fiber', '#e6d7bf', '#fff7e8'],
  ['feather', 'Feather', 'fiber', '#a5d8ff', '#ffffff'], ['claw', 'Claw', 'bone', '#e8dcc2', '#a29178'],
  ['horn', 'Horn', 'bone', '#d9c291', '#8d6e4e'], ['scale', 'Scale', 'hide', '#4bb7a8', '#b8f5e7'],
  ['bone', 'Bone', 'bone', '#e8e2d2', '#a7a08c'], ['elemental_organ', 'Elemental Organ', 'core', '#58d5ff', '#ff94d6'],
] as [string, string, IconShape, string, string][]) item(id, name, shape, c1, c2, 99, 'resource');
// Misc crafted goods -----------------------------------------------------------
item('cloth', 'Cloth', 'cloth', '#e9e2d1', '#b8a88e', 99, 'resource');
item('medicine', 'Medicine', 'potion', '#42c976', '#ff7a7a', 99, 'resource', { desc: 'Heals a Pal to full health from the Palbox.' });
item('bandage', 'Bandage', 'potion', '#f2e7d5', '#e55f6a', 20, 'food', { food: { hunger: 0, heal: 30 }, desc: 'Use to restore 30 health.' });
item('arrows', 'Arrows', 'arrow', '#d9c08a', '#bfe6ff', 999, 'misc');
item('gold_coin', 'Gold Coin', 'core', '#ffd23c', '#fff3a8', 9999, 'misc', { desc: 'Currency of the Wildlands. Mint gold ingots or gold bars into coins at the Minting Bench; minted coins go straight into your gold purse. Earn gold by trading, quests, events, dungeons and defeating bandits.' });
// Pal spheres -------------------------------------------------------------------
for (const [id, name, c1, c2, mult, tier] of [
  ['basic_sphere', 'Basic Pal Sphere', '#4aa8ff', '#d8f1ff', 1.0, 1],
  ['improved_sphere', 'Improved Pal Sphere', '#47d68c', '#d8ffe9', 1.6, 2],
  ['advanced_sphere', 'Advanced Pal Sphere', '#ffb23e', '#fff0c2', 2.4, 3],
  ['elite_sphere', 'Elite Pal Sphere', '#b65cff', '#f0d5ff', 3.4, 4],
  ['legendary_sphere', 'Legendary Pal Sphere', '#ff5d8f', '#ffe08a', 5.0, 5],
] as [string, string, string, string, number, number][]) item(id, name, 'sphere', c1, c2, 99, 'sphere', { sphere: { tier, mult }, desc: `Capture multiplier x${mult}. Weaken a Pal first for the best chance.` });

// Blocks -------------------------------------------------------------------------
const blockItems: [string, string, number, IconShape, string, string][] = [
  ['dirt', 'Dirt', B.DIRT, 'cube', '#8b5e3c', '#a9794f'], ['stone', 'Stone', B.STONE, 'cube', '#8b9199', '#aeb5bc'],
  ['granite', 'Granite', B.GRANITE, 'cube', '#9a6c66', '#c39186'], ['limestone', 'Limestone', B.LIMESTONE, 'cube', '#d6cfae', '#f0ead0'],
  ['slate', 'Slate', B.SLATE, 'cube', '#4e5968', '#6d7a8a'], ['marble', 'Marble', B.MARBLE, 'cube', '#e4e2dc', '#ffffff'],
  ['sand', 'Sand', B.SAND, 'cube', '#dfc57e', '#f4e0a3'], ['sandstone', 'Sandstone', B.SANDSTONE, 'cube', '#d4a85a', '#f0cd86'],
  ['gravel', 'Gravel', B.GRAVEL, 'cube', '#85817d', '#b4b0aa'], ['clay', 'Clay', B.CLAY, 'cube', '#9a9593', '#c0b5ae'],
  ['mud', 'Mud', B.MUD, 'cube', '#4d3b2b', '#6b543d'], ['snow', 'Snow Block', B.SNOW, 'cube', '#e8f4f8', '#ffffff'],
  ['ice', 'Ice', B.ICE, 'cube', '#9ad9ee', '#d9f7ff'], ['basalt', 'Basalt', B.BASALT, 'cube', '#3d3f48', '#626571'],
  ['mossy_stone', 'Mossy Stone', B.MOSSY_STONE, 'cube', '#62735a', '#8ca57f'], ['ash', 'Volcanic Ash', B.ASH, 'cube', '#5a5553', '#807976'],
  ['oak_log', 'Oak Log', B.OAK_LOG, 'log', '#8a5a32', '#6b9d3f'], ['pine_log', 'Pine Log', B.PINE_LOG, 'log', '#6e4a32', '#2f6b44'],
  ['birch_log', 'Birch Log', B.BIRCH_LOG, 'log', '#ddd7c5', '#86b84b'], ['dark_log', 'Darkwood Log', B.DARK_LOG, 'log', '#4a3443', '#5d436d'],
  ['jungle_log', 'Jungle Log', B.JUNGLE_LOG, 'log', '#6d5a34', '#2a9a47'], ['ancient_log', 'Ancient Log', B.ANCIENT_LOG, 'log', '#5b5060', '#a680e0'],
  ['planks', 'Wood Planks', B.PLANKS, 'cube', '#b9884f', '#d9aa6a'], ['stone_bricks', 'Stone Bricks', B.STONE_BRICKS, 'cube', '#7e858d', '#a7aeb5'],
  ['bricks', 'Bricks', B.BRICKS, 'cube', '#a94d39', '#d1765a'], ['concrete', 'Concrete', B.CONCRETE, 'cube', '#a8aaa6', '#c6c8c3'],
  ['metal_block', 'Metal Block', B.METAL_BLOCK, 'cube', '#6f7e8c', '#b8c7d4'], ['alloy_block', 'Pal Alloy Block', B.ALLOY_BLOCK, 'cube', '#4cb7cb', '#d0a8ff'],
  ['glass', 'Reinforced Glass', B.GLASS, 'cube', '#9ad9ee', '#e2f8ff'], ['cactus', 'Cactus', B.CACTUS, 'herb', '#3f9c58', '#8fe08b'],
  ['berry_bush', 'Berry Bush', B.BERRY_BUSH, 'berry', '#3d8e45', '#d83a55'],
];
for (const [id, name, block, shape, c1, c2] of blockItems) item(id, name, shape, c1, c2, 99, 'block', { placeBlock: block, wood: id.endsWith('_log') });

// Tools, weapons, armor -----------------------------------------------------------
// Every tool tier opens new blocks: 1 wood, 2 stone, 3 copper, 4 iron, 5 steel, 6 crystal.
export const TOOL_TIER_NAMES = ['', 'Wooden', 'Stone', 'Copper', 'Iron', 'Steel', 'Crystal'];
export const TOOL_TIER_IDS = ['wooden', 'stone', 'copper', 'iron', 'steel', 'crystal'];
const tiers: [string, string, number, number, number, string][] = [
  ['wooden', 'Wooden', 1, 2.2, 2, '#b58a55'], ['stone', 'Stone', 2, 3.0, 3, '#9aa2a9'],
  ['copper', 'Copper', 3, 4.0, 4, '#d98048'], ['iron', 'Iron', 4, 5.2, 5, '#c2ceda'],
  ['steel', 'Steel', 5, 7.0, 7, '#7f96ac'], ['crystal', 'Crystal', 6, 9.0, 10, '#a77bff'],
];
for (const [tid, tname, tier, speed, dmg, color] of tiers) {
  const dur = [90, 150, 240, 360, 520, 800][tier - 1];
  item(`${tid}_pickaxe`, `${tname} Pickaxe`, 'pickaxe', color, '#d9b382', 1, 'tool', { tool: { kind: 'pickaxe', tier, speed, damage: dmg, durability: dur }, desc: `Mining tier ${tier}. Mining power ${speed.toFixed(1)}. Required mining tier ${tier}.` });
  item(`${tid}_axe`, `${tname} Axe`, 'axe', color, '#d9b382', 1, 'tool', { tool: { kind: 'axe', tier, speed: speed * 1.15, damage: dmg + 1, durability: dur }, desc: `Mining tier ${tier}. Chops logs and wooden blocks quickly. Also works as a weapon.` });
  item(`${tid}_shovel`, `${tname} Shovel`, 'shovel', color, '#d9b382', 1, 'tool', { tool: { kind: 'shovel', tier, speed: speed * 1.25, damage: Math.max(1, dmg - 1), durability: dur }, desc: `Mining tier ${tier}. Digs dirt, sand, gravel and snow quickly.` });
  item(`${tid}_sword`, `${tname} Sword`, 'sword', color, '#e8f1ff', 1, 'weapon', { tool: { kind: 'sword', tier, speed: 1, damage: dmg + 5, durability: dur + 20 }, desc: `Mining tier ${tier}. Melee damage ${dmg + 5}.` });
  item(`${tid}_hammer`, `${tname} Hammer`, 'hammer', color, '#6f7e8c', 1, 'tool', { tool: { kind: 'hammer', tier, speed: 2.0, damage: dmg + 2, durability: dur + 10 }, desc: `Mining tier ${tier}. A heavy building hammer. Strong against armoured foes.` });
}
item('star_shard', 'Star Shard', 'crystal', '#bff4ff', '#ffffff', 99, 'resource', { desc: 'A glowing shard from Starfall Ore, found only deep underground. Needs a Crystal Pickaxe. Used to forge the Starlight Blade.' });
item('starlight_sword', 'Starlight Blade', 'sword', '#c9f7ff', '#ffd86a', 1, 'weapon', { tool: { kind: 'sword', tier: 6, speed: 1, damage: 21, durability: 950 }, desc: 'The finest blade in the Wildlands. Melee damage 21. Forged from Star Shards.' });
item('bow', 'Hunting Bow', 'bow', '#a9794b', '#e8e0cf', 1, 'weapon', { tool: { kind: 'bow', tier: 1, speed: 1, damage: 14, durability: 220, range: 26 }, desc: 'Fires arrows at the nearest target in your aim.' });
item('crossbow', 'Iron Crossbow', 'crossbow', '#6f7e8c', '#b9884f', 1, 'weapon', { tool: { kind: 'crossbow', tier: 3, speed: 1, damage: 24, durability: 420, range: 30 }, desc: 'A slow, hard-hitting ranged weapon.' });

const armors: [string, string, number, number, string, string][] = [
  ['hide_armor', 'Hide Armor', 2, 80, '#a9754a', '#e3bb8a'], ['iron_armor', 'Iron Armor', 5, 180, '#9aa8b6', '#e5edf5'],
  ['pal_alloy_armor', 'Pal Alloy Armor', 9, 360, '#58c5d8', '#d0a8ff'],
];
for (const [id, name, armor, dur, c1, c2] of armors) item(id, name, 'armor', c1, c2, 1, 'armor', { armor, desc: `Reduces incoming damage by ${armor}. Equip from your pack.` });

// Follow-up expansion items: rare blueprints and the final boss trophy
item('blueprint_smelting', 'Blueprint: Efficient Smelting', 'core', '#6fa8ff', '#ffe6a8', 1, 'misc', { desc: 'Sold by traveling merchants. Buy it to learn bulk Steel Ingot and Charcoal recipes.' });
item('blueprint_alloy', 'Blueprint: Alloy Workshop', 'core', '#b98cff', '#ffe6a8', 1, 'misc', { desc: 'Sold by traveling merchants. Buy it to learn an Amethyst Pal Alloy recipe.' });
item('blueprint_spheres', 'Blueprint: Sphere Workshop', 'core', '#5bd6ff', '#ffe6a8', 1, 'misc', { desc: 'Sold by traveling merchants. Buy it to learn bulk Improved and Advanced Sphere recipes.' });
item('colossus_crown', 'Cinderpeak Crown', 'star', '#ffcf5c', '#ff8a3c', 1, 'misc', { desc: 'Trophy from the Cinderpeak Colossus. Proof that you mastered the Wildlands.' });

// Economy expansion items: processed wood / stone / metal pieces, building parts,
// polished gemstones, jewelry, gold bars, crushed ore and recruitment gear.
for (const seed of ECON_ITEMS) {
  item(seed.id, seed.name, seed.shape as IconShape, seed.c1, seed.c2, seed.stack, seed.category as ItemDef['category'], {
    desc: seed.desc, wood: seed.wood,
  });
}

export const ITEMS: Record<string, ItemDef> = {};
for (const it of ITEMS_LIST) ITEMS[it.id] = it;
export const ITEM_IDS = Object.keys(ITEMS);

/** Next tool tier of the same kind in the six-step ladder, or null. */
export function nextToolId(id: string): string | null {
  const def = ITEMS[id];
  if (!def?.tool) return null;
  const kind = def.tool.kind;
  if (!['pickaxe', 'axe', 'shovel', 'sword', 'hammer'].includes(kind)) return null;
  const idx = TOOL_TIER_IDS.indexOf(id.split('_')[0]);
  if (idx < 0 || idx >= TOOL_TIER_IDS.length - 1) return null;
  const next = `${TOOL_TIER_IDS[idx + 1]}_${kind}`;
  return ITEMS[next]?.tool ? next : null;
}
/** Previous tool tier of the same kind, or null. */
export function prevToolId(id: string): string | null {
  const def = ITEMS[id];
  if (!def?.tool) return null;
  const kind = def.tool.kind;
  if (!['pickaxe', 'axe', 'shovel', 'sword', 'hammer'].includes(kind)) return null;
  const idx = TOOL_TIER_IDS.indexOf(id.split('_')[0]);
  if (idx <= 0) return null;
  const prev = `${TOOL_TIER_IDS[idx - 1]}_${kind}`;
  return ITEMS[prev]?.tool ? prev : null;
}
const toolRecipe = (itemId: string): Recipe | undefined => RECIPES.find(r => r.out.item === itemId);
/** Upgrade a tool in place: the next tier recipe cost, minus one wood handle and one head material that you reuse. */
export function toolUpgradeCost(id: string): Cost[] | null {
  const next = nextToolId(id);
  if (!next) return null;
  const r = toolRecipe(next);
  if (!r) return null;
  let discountedHead = false;
  const out: Cost[] = [];
  for (const c of r.cost) {
    let n = c.count;
    if (c.item === 'anywood') n = Math.max(0, n - 1);
    else if (!discountedHead) { n = Math.max(0, n - 1); discountedHead = true; }
    if (n > 0) out.push({ item: c.item, count: n });
  }
  return out;
}
/** Materials returned when a tool is salvaged: half of its recipe cost, rounded down. */
export function toolSalvageItems(id: string): Cost[] {
  const r = toolRecipe(id);
  if (!r) return [];
  const out: Cost[] = [];
  for (const c of r.cost) {
    const n = Math.floor(c.count / 2);
    if (n <= 0) continue;
    const item = c.item === 'anywood' ? 'oak_log' : c.item;
    const prev = out.find(x => x.item === item);
    if (prev) prev.count += n; else out.push({ item, count: n });
  }
  return out;
}

export function itemName(id: string): string {
  if (id === 'anywood' || id === 'wood') return 'Any Wood';
  return ITEMS[id]?.name || id;
}
export function itemColor(id: string): string { return ITEMS[id]?.c1 || '#9aa5b1'; }
export function itemShape(id: string): IconShape { return ITEMS[id]?.shape || 'cube'; }

// ---------------------------------------------------------------------------
// Crafting recipes
// ---------------------------------------------------------------------------
export type StationType = 'hand' | 'workbench' | 'stone_cutter' | 'furnace' | 'smelter' | 'anvil' | 'sawmill' | 'cooking_station' | 'chemistry_station' | 'medicine_station' | 'pal_gear' | 'assembler'
  | 'wood_workshop' | 'masonry_station' | 'concrete_mixer' | 'ore_crusher' | 'foundry' | 'metalworking_bench' | 'mint' | 'gem_polisher' | 'jewelry_bench' | 'capture_station';
export interface Recipe { id: string; out: { item: string; count: number }; cost: Cost[]; station: StationType; cat: string; xp: number; time: number; blueprint?: string }
const RECIPES_LIST: Recipe[] = [];
function recipe(id: string, out: string, count: number, cost: Cost[], station: StationType, cat: string, xp = 5, time = 0.7, blueprint?: string): void {
  RECIPES_LIST.push({ id, out: { item: out, count }, cost, station, cat, xp, time, blueprint });
}
const W = (n: number): Cost => ({ item: 'anywood', count: n });

// Hand
recipe('planks', 'planks', 4, [W(1)], 'hand', 'Basics', 2, 0.4);
recipe('craft_planks2', 'planks', 6, [W(1)], 'sawmill', 'Basics', 2, 0.5);
recipe('basic_sphere', 'basic_sphere', 1, [{ item: 'stone', count: 2 }, { item: 'fiber', count: 3 }], 'hand', 'Pal Spheres', 4, 0.8);
recipe('bandage', 'bandage', 1, [{ item: 'fiber', count: 2 }, { item: 'berries', count: 1 }], 'hand', 'Survival', 3, 0.5);
// Tool tiers: wooden tools need only wood. Every higher tier needs its head material plus wood.
recipe('wooden_pickaxe', 'wooden_pickaxe', 1, [W(3)], 'hand', 'Tools', 4, 0.7);
recipe('wooden_axe', 'wooden_axe', 1, [W(3)], 'hand', 'Tools', 4, 0.7);
recipe('wooden_shovel', 'wooden_shovel', 1, [W(2)], 'hand', 'Tools', 4, 0.7);
recipe('wooden_sword', 'wooden_sword', 1, [W(2)], 'hand', 'Weapons', 4, 0.7);
// Workbench
recipe('stone_pickaxe', 'stone_pickaxe', 1, [W(2), { item: 'stone', count: 5 }], 'workbench', 'Tools', 6, 0.8);
recipe('stone_axe', 'stone_axe', 1, [W(2), { item: 'stone', count: 4 }], 'workbench', 'Tools', 6, 0.8);
recipe('stone_shovel', 'stone_shovel', 1, [W(2), { item: 'stone', count: 3 }], 'workbench', 'Tools', 6, 0.8);
recipe('stone_sword', 'stone_sword', 1, [W(2), { item: 'stone', count: 4 }], 'workbench', 'Weapons', 6, 0.8);
recipe('stone_hammer', 'stone_hammer', 1, [W(2), { item: 'stone', count: 5 }], 'workbench', 'Tools', 6, 0.8);
recipe('wooden_hammer', 'wooden_hammer', 1, [W(4)], 'workbench', 'Tools', 6, 0.8);
recipe('bow', 'bow', 1, [W(4), { item: 'fiber', count: 6 }], 'workbench', 'Weapons', 8, 1.0);
recipe('arrows', 'arrows', 8, [W(1), { item: 'stone', count: 2 }, { item: 'feather', count: 1 }], 'workbench', 'Weapons', 4, 0.6);
recipe('cloth', 'cloth', 1, [{ item: 'cotton', count: 3 }], 'workbench', 'Survival', 5, 0.6);
recipe('bandage_wb', 'bandage', 2, [W(1), { item: 'healing_herb', count: 2 }], 'workbench', 'Survival', 5, 0.6);
// Stone cutter
recipe('stone_bricks', 'stone_bricks', 2, [{ item: 'stone', count: 4 }], 'stone_cutter', 'Blocks', 4, 0.7);
recipe('bricks', 'bricks', 2, [{ item: 'clay', count: 4 }, { item: 'sand', count: 1 }], 'stone_cutter', 'Blocks', 6, 0.8);
recipe('marble_polish', 'marble', 2, [{ item: 'marble', count: 2 }, { item: 'sand', count: 1 }], 'stone_cutter', 'Blocks', 5, 0.7);
recipe('concrete', 'concrete', 3, [{ item: 'gravel', count: 3 }, { item: 'sand', count: 2 }, { item: 'clay', count: 1 }], 'stone_cutter', 'Blocks', 7, 0.9);
// Furnace
recipe('charcoal', 'charcoal', 2, [W(1)], 'furnace', 'Smelting', 4, 0.7);
recipe('copper_ingot', 'copper_ingot', 1, [{ item: 'copper_ore', count: 1 }, { item: 'coal', count: 1 }], 'furnace', 'Smelting', 6, 0.9);
recipe('iron_ingot', 'iron_ingot', 1, [{ item: 'iron_ore', count: 1 }, { item: 'coal', count: 1 }], 'furnace', 'Smelting', 8, 1.0);
recipe('silver_ingot', 'silver_ingot', 1, [{ item: 'silver_ore', count: 1 }, { item: 'coal', count: 1 }], 'furnace', 'Smelting', 10, 1.0);
recipe('gold_ingot', 'gold_ingot', 1, [{ item: 'gold_ore', count: 1 }, { item: 'coal', count: 1 }], 'furnace', 'Smelting', 12, 1.1);
recipe('platinum_ingot', 'platinum_ingot', 1, [{ item: 'platinum_ore', count: 1 }, { item: 'coal', count: 2 }], 'furnace', 'Smelting', 16, 1.2);
recipe('glass', 'glass', 2, [{ item: 'sand', count: 3 }, { item: 'coal', count: 1 }], 'furnace', 'Blocks', 5, 0.8);
recipe('metal_block', 'metal_block', 1, [{ item: 'iron_ingot', count: 4 }], 'furnace', 'Blocks', 10, 1.1);
// Smelter
// Electricity components (Anvil)
recipe('copper_wire', 'copper_wire', 4, [{ item: 'copper_ingot', count: 1 }], 'anvil', 'Power', 5, 0.6);
recipe('electric_motor', 'electric_motor', 1, [{ item: 'copper_wire', count: 4 }, { item: 'iron_ingot', count: 2 }], 'anvil', 'Power', 8, 0.9);
recipe('battery', 'battery', 1, [{ item: 'copper_wire', count: 3 }, { item: 'iron_ingot', count: 1 }, { item: 'electric_shard', count: 1 }], 'anvil', 'Power', 9, 0.9);
recipe('steel_ingot', 'steel_ingot', 1, [{ item: 'iron_ingot', count: 2 }, { item: 'coal', count: 2 }], 'smelter', 'Smelting', 14, 1.3);
recipe('pal_alloy', 'pal_alloy', 1, [{ item: 'steel_ingot', count: 1 }, { item: 'pal_essence', count: 1 }, { item: 'ancient_crystal', count: 1 }], 'smelter', 'Smelting', 20, 1.5);
recipe('alloy_block', 'alloy_block', 1, [{ item: 'pal_alloy', count: 3 }], 'smelter', 'Blocks', 15, 1.2);
// Anvil
recipe('copper_pickaxe', 'copper_pickaxe', 1, [W(2), { item: 'copper_ingot', count: 4 }], 'anvil', 'Tools', 10, 1.0);
recipe('copper_axe', 'copper_axe', 1, [W(2), { item: 'copper_ingot', count: 3 }], 'anvil', 'Tools', 10, 1.0);
recipe('copper_shovel', 'copper_shovel', 1, [W(2), { item: 'copper_ingot', count: 2 }], 'anvil', 'Tools', 10, 1.0);
recipe('copper_hammer', 'copper_hammer', 1, [W(2), { item: 'copper_ingot', count: 4 }], 'anvil', 'Tools', 10, 1.0);
recipe('copper_sword', 'copper_sword', 1, [W(2), { item: 'copper_ingot', count: 4 }], 'anvil', 'Weapons', 10, 1.0);
recipe('iron_pickaxe', 'iron_pickaxe', 1, [W(2), { item: 'iron_ingot', count: 4 }], 'anvil', 'Tools', 14, 1.1);
recipe('iron_axe', 'iron_axe', 1, [W(2), { item: 'iron_ingot', count: 3 }], 'anvil', 'Tools', 14, 1.1);
recipe('iron_shovel', 'iron_shovel', 1, [W(2), { item: 'iron_ingot', count: 2 }], 'anvil', 'Tools', 12, 1.0);
recipe('iron_sword', 'iron_sword', 1, [W(2), { item: 'iron_ingot', count: 4 }], 'anvil', 'Weapons', 14, 1.1);
recipe('iron_hammer', 'iron_hammer', 1, [W(2), { item: 'iron_ingot', count: 5 }], 'anvil', 'Tools', 14, 1.1);
recipe('crossbow', 'crossbow', 1, [W(3), { item: 'iron_ingot', count: 3 }, { item: 'fiber', count: 4 }], 'anvil', 'Weapons', 16, 1.2);
recipe('steel_pickaxe', 'steel_pickaxe', 1, [W(2), { item: 'steel_ingot', count: 4 }], 'anvil', 'Tools', 22, 1.3);
recipe('steel_axe', 'steel_axe', 1, [W(2), { item: 'steel_ingot', count: 4 }], 'anvil', 'Tools', 22, 1.3);
recipe('steel_shovel', 'steel_shovel', 1, [W(2), { item: 'steel_ingot', count: 2 }], 'anvil', 'Tools', 20, 1.2);
recipe('steel_hammer', 'steel_hammer', 1, [W(2), { item: 'steel_ingot', count: 5 }], 'anvil', 'Tools', 22, 1.3);
recipe('steel_sword', 'steel_sword', 1, [W(2), { item: 'steel_ingot', count: 5 }], 'anvil', 'Weapons', 22, 1.3);
recipe('hide_armor', 'hide_armor', 1, [{ item: 'hide', count: 4 }, { item: 'cloth', count: 2 }, { item: 'fiber', count: 3 }], 'anvil', 'Armor', 12, 1.2);
recipe('iron_armor', 'iron_armor', 1, [{ item: 'iron_ingot', count: 6 }, { item: 'hide', count: 2 }, { item: 'cloth', count: 2 }], 'anvil', 'Armor', 20, 1.4);
// Sawmill
recipe('saw_planks', 'planks', 8, [W(2)], 'sawmill', 'Basics', 3, 0.6);
// Wood Workshop: every log type makes standard Wood Planks, not only the coloured planks.
recipe('workshop_planks', 'planks', 4, [W(1)], 'wood_workshop', 'Basics', 2, 0.4);
// Cooking station
recipe('cook_meat', 'cooked_meat', 1, [{ item: 'meat', count: 1 }, { item: 'charcoal', count: 1 }], 'cooking_station', 'Food', 6, 0.9);
recipe('cook_berries', 'berries', 3, [{ item: 'berries', count: 3 }, { item: 'wheat', count: 1 }], 'cooking_station', 'Food', 3, 0.7);
recipe('cook_veg', 'vegetables', 2, [{ item: 'vegetables', count: 1 }, { item: 'mushroom', count: 1 }], 'cooking_station', 'Food', 5, 0.8);
// Chemistry station
recipe('refine_fire', 'fire_shard', 2, [{ item: 'coal', count: 2 }, { item: 'fire_shard', count: 1 }], 'chemistry_station', 'Elements', 6, 0.8);
recipe('refine_water', 'water_shard', 2, [{ item: 'ice', count: 2 }, { item: 'water_shard', count: 1 }], 'chemistry_station', 'Elements', 6, 0.8);
recipe('refine_electric', 'electric_shard', 2, [{ item: 'copper_ingot', count: 1 }, { item: 'electric_shard', count: 1 }], 'chemistry_station', 'Elements', 6, 0.8);
recipe('refine_earth', 'earth_shard', 2, [{ item: 'stone', count: 4 }, { item: 'earth_shard', count: 1 }], 'chemistry_station', 'Elements', 6, 0.8);
// Medicine station
recipe('medicine', 'medicine', 1, [{ item: 'healing_herb', count: 2 }, { item: 'medicinal_flower', count: 1 }, { item: 'berries', count: 1 }], 'medicine_station', 'Medicine', 10, 1.0);
recipe('bandage_med', 'bandage', 3, [{ item: 'fiber', count: 3 }, { item: 'healing_herb', count: 1 }], 'medicine_station', 'Medicine', 6, 0.6);
// Pal equipment workbench
recipe('improved_sphere', 'improved_sphere', 1, [{ item: 'stone', count: 4 }, { item: 'pal_essence', count: 1 }, { item: 'grass_shard', count: 2 }], 'pal_gear', 'Pal Spheres', 12, 1.0);
recipe('advanced_sphere', 'advanced_sphere', 1, [{ item: 'iron_ingot', count: 2 }, { item: 'pal_essence', count: 2 }, { item: 'fire_shard', count: 2 }, { item: 'water_shard', count: 2 }], 'pal_gear', 'Pal Spheres', 20, 1.2);
recipe('pal_alloy_armor', 'pal_alloy_armor', 1, [{ item: 'pal_alloy', count: 4 }, { item: 'hide', count: 3 }, { item: 'cloth', count: 3 }], 'pal_gear', 'Armor', 25, 1.4);
// Assembler
recipe('elite_sphere', 'elite_sphere', 1, [{ item: 'pal_alloy', count: 1 }, { item: 'pal_essence', count: 3 }, { item: 'electric_shard', count: 3 }, { item: 'dark_shard', count: 2 }], 'assembler', 'Pal Spheres', 30, 1.4);
recipe('legendary_sphere', 'legendary_sphere', 1, [{ item: 'monster_core', count: 1 }, { item: 'legendary_ore', count: 1 }, { item: 'pal_essence', count: 4 }, { item: 'ancient_crystal', count: 2 }], 'assembler', 'Pal Spheres', 50, 1.6);
recipe('crystal_pickaxe', 'crystal_pickaxe', 1, [{ item: 'ancient_crystal', count: 4 }, W(2)], 'assembler', 'Tools', 35, 1.5);
recipe('crystal_axe', 'crystal_axe', 1, [{ item: 'ancient_crystal', count: 4 }, W(2)], 'assembler', 'Tools', 35, 1.5);
recipe('crystal_shovel', 'crystal_shovel', 1, [{ item: 'ancient_crystal', count: 3 }, W(2)], 'assembler', 'Tools', 32, 1.4);
recipe('crystal_hammer', 'crystal_hammer', 1, [{ item: 'ancient_crystal', count: 5 }, W(2)], 'assembler', 'Tools', 35, 1.5);
recipe('crystal_sword', 'crystal_sword', 1, [{ item: 'ancient_crystal', count: 5 }, W(2)], 'assembler', 'Weapons', 35, 1.5);
recipe('starlight_sword', 'starlight_sword', 1, [{ item: 'star_shard', count: 4 }, { item: 'ancient_crystal', count: 4 }, W(2)], 'assembler', 'Weapons', 60, 1.8);
recipe('refine_dark', 'dark_shard', 2, [{ item: 'amethyst', count: 2 }, { item: 'dark_shard', count: 1 }], 'assembler', 'Elements', 10, 0.9);
recipe('refine_ice', 'ice_shard', 2, [{ item: 'snow', count: 4 }, { item: 'ice_shard', count: 1 }], 'assembler', 'Elements', 8, 0.8);
recipe('refine_flying', 'flying_shard', 2, [{ item: 'feather', count: 2 }, { item: 'flying_shard', count: 1 }], 'assembler', 'Elements', 6, 0.8);
// Blueprint recipes: unlocked by buying rare blueprints from traveling merchant caravans
recipe('steel_ingot_bulk', 'steel_ingot', 4, [{ item: 'iron_ingot', count: 6 }, { item: 'coal', count: 4 }], 'smelter', 'Smelting', 26, 1.4, 'blueprint_smelting');
recipe('charcoal_bulk', 'charcoal', 4, [W(1)], 'furnace', 'Smelting', 6, 0.9, 'blueprint_smelting');
recipe('pal_alloy_bulk', 'pal_alloy', 1, [{ item: 'steel_ingot', count: 2 }, { item: 'pal_essence', count: 1 }, { item: 'amethyst', count: 2 }], 'assembler', 'Smelting', 24, 1.5, 'blueprint_alloy');
recipe('improved_sphere_bulk', 'improved_sphere', 2, [{ item: 'stone', count: 6 }, { item: 'pal_essence', count: 1 }, { item: 'grass_shard', count: 2 }], 'pal_gear', 'Pal Spheres', 18, 1.1, 'blueprint_spheres');
recipe('advanced_sphere_bulk', 'advanced_sphere', 2, [{ item: 'iron_ingot', count: 3 }, { item: 'pal_essence', count: 2 }, { item: 'fire_shard', count: 2 }, { item: 'water_shard', count: 2 }], 'pal_gear', 'Pal Spheres', 30, 1.3, 'blueprint_spheres');
// Farming: crop seeds from berries and wheat (wheat feeds breeding)
recipe('seeds_from_berries', 'seeds', 2, [{ item: 'berries', count: 2 }], 'hand', 'Farming', 2, 0.4);
recipe('seeds_from_wheat', 'seeds', 3, [{ item: 'wheat', count: 2 }], 'hand', 'Farming', 2, 0.4);
// Mount gear crafting recipes (Pal Gear Workbench)
recipe('saddle_basic', 'basic_saddle', 1, [{ item: 'hide', count: 3 }, { item: 'cloth', count: 2 }, W(3), { item: 'fiber', count: 4 }], 'pal_gear', 'Mount Gear', 18, 1.2);
recipe('saddle_fast', 'fast_harness', 1, [{ item: 'cloth', count: 3 }, { item: 'feather', count: 4 }, { item: 'hide', count: 2 }, { item: 'fiber', count: 6 }], 'pal_gear', 'Mount Gear', 18, 1.2);
recipe('saddle_reinforced', 'reinforced_saddle', 1, [{ item: 'hide', count: 5 }, { item: 'iron_ingot', count: 3 }, { item: 'cloth', count: 3 }], 'pal_gear', 'Mount Gear', 26, 1.4);
recipe('saddle_heavy', 'heavy_saddle', 1, [{ item: 'iron_ingot', count: 6 }, { item: 'steel_ingot', count: 2 }, { item: 'hide', count: 5 }, { item: 'pal_alloy', count: 1 }], 'pal_gear', 'Mount Gear', 40, 1.6);
recipe('saddle_water', 'water_saddle', 1, [{ item: 'hide', count: 3 }, { item: 'cloth', count: 2 }, { item: 'scale', count: 4 }, { item: 'water_shard', count: 2 }], 'pal_gear', 'Mount Gear', 28, 1.4);
recipe('saddle_flying', 'flying_saddle', 1, [{ item: 'feather', count: 6 }, { item: 'flying_shard', count: 3 }, { item: 'cloth', count: 3 }, { item: 'hide', count: 2 }], 'pal_gear', 'Mount Gear', 40, 1.6);
recipe('saddle_elemental', 'elemental_saddle', 1, [{ item: 'pal_alloy', count: 2 }, { item: 'elemental_organ', count: 2 }, { item: 'fire_shard', count: 2 }, { item: 'water_shard', count: 2 }], 'pal_gear', 'Mount Gear', 55, 1.8);
recipe('saddle_hybrid', 'hybrid_saddle', 1, [{ item: 'pal_alloy', count: 3 }, { item: 'monster_core', count: 1 }, { item: 'pal_essence', count: 4 }, { item: 'legendary_ore', count: 1 }], 'pal_gear', 'Mount Gear', 70, 2.0);
// Economy expansion recipes: wood, stone, metal, gold, gems, jewelry and recruitment.
for (const r of ECON_RECIPES) {
  RECIPES_LIST.push({ id: r.id, out: { item: r.out, count: r.count }, cost: r.cost, station: r.station as StationType, cat: r.cat, xp: r.xp, time: r.time });
}
export const RECIPES: Recipe[] = RECIPES_LIST;
export const RECIPE_MAP: Record<string, Recipe> = Object.fromEntries(RECIPES.map(r => [r.id, r]));

// ---------------------------------------------------------------------------
// Structures & build menu
// ---------------------------------------------------------------------------
export interface BuildEntry { kind: 'block' | 'structure'; id: string; name: string; desc: string; cost: Cost[]; cat: string; shape: IconShape; c1: string; c2: string }
export interface StructureDef {
  type: string; name: string; desc: string; cat: BuildCategory; cost: Cost[];
  shape: IconShape; c1: string; c2: string;
  work?: Job[]; radius?: number; height?: number; station?: StationType; cycle?: number; inputs?: Cost[]; outputs?: { item: string; count: number }[];
}
export type BuildCategory = string;

const sdef = (type: string, name: string, cat: BuildCategory, cost: Cost[], shape: IconShape, c1: string, c2: string, desc: string, extra: Partial<StructureDef> = {}): StructureDef => ({ type, name, cat, cost, shape, c1, c2, desc, ...extra });

export const STRUCTURE_LIST: StructureDef[] = [
  sdef('palbox', 'Palbox', 'Pal', [W(6), { item: 'stone', count: 4 }, { item: 'fiber', count: 4 }], 'crystal', '#5bd6ff', '#c9a8ff', 'Founds a base territory. Deploy Pals to work, defend and automate. Upgrade the Palbox to expand.', { radius: 14, height: 3.2 }),
  sdef('workbench', 'Workbench', 'Production', [W(8), { item: 'stone', count: 4 }], 'table', '#b9884f', '#9aa8b6', 'Unlocks basic tools, weapons and refined goods nearby.', { station: 'workbench' }),
  sdef('stone_cutter', 'Stone Cutter', 'Production', [{ item: 'stone', count: 10 }, W(4), { item: 'copper_ingot', count: 1 }], 'gear', '#9aa8b6', '#d9b382', 'Cuts stone, bricks, marble and concrete.', { station: 'stone_cutter' }),
  sdef('furnace', 'Furnace', 'Production', [{ item: 'stone', count: 12 }, W(4)], 'furnace', '#8b9199', '#ff8a3c', 'Smelts copper, iron, silver, gold and platinum ore. Also makes glass and charcoal.', { station: 'furnace', work: ['kindling'] }),
  sdef('smelter', 'Advanced Smelter', 'Production', [{ item: 'stone', count: 16 }, { item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 4 }], 'furnace', '#62707e', '#65d9ff', 'Produces steel, Pal Alloy and alloy blocks.', { station: 'smelter', work: ['kindling'] }),
  sdef('anvil', 'Anvil', 'Production', [{ item: 'iron_ingot', count: 8 }, { item: 'stone', count: 6 }], 'hammer', '#6c7884', '#b6c3cf', 'Forges copper, iron and steel tools and armor.', { station: 'anvil' }),
  sdef('sawmill', 'Sawmill', 'Production', [W(10), { item: 'iron_ingot', count: 2 }], 'gear', '#b9884f', '#d7e3ee', 'Turns logs into planks at a better rate.', { station: 'sawmill', work: ['lumbering', 'handiwork'] }),
  sdef('cooking_station', 'Cooking Station', 'Production', [W(6), { item: 'stone', count: 6 }, { item: 'coal', count: 2 }], 'flame', '#a35a3a', '#ffb347', 'Cooks meat and hearty meals.', { station: 'cooking_station', work: ['kindling'] }),
  sdef('chemistry_station', 'Chemistry Station', 'Production', [{ item: 'iron_ingot', count: 4 }, { item: 'glass', count: 3 }, W(4)], 'potion', '#5c7f8c', '#7ff5ff', 'Refines elemental shards.', { station: 'chemistry_station' }),
  sdef('medicine_station', 'Medicine Station', 'Production', [W(6), { item: 'healing_herb', count: 3 }, { item: 'cloth', count: 2 }], 'potion', '#5ab87c', '#ff8a8a', 'Crafts medicine and bandages.', { station: 'medicine_station', work: ['medicine'] }),
  sdef('pal_gear', 'Pal Gear Workbench', 'Production', [W(6), { item: 'copper_ingot', count: 3 }, { item: 'pal_essence', count: 1 }], 'sphere', '#4aa8ff', '#d9c2ff', 'Builds Improved and Advanced Pal Spheres and Pal Alloy Armor.', { station: 'pal_gear' }),
  sdef('assembler', 'Industrial Assembler', 'Production', [{ item: 'iron_ingot', count: 8 }, { item: 'stone_bricks', count: 6 }, { item: 'copper_ingot', count: 6 }, { item: 'pal_essence', count: 2 }], 'machine', '#586b7c', '#67e0ff', 'Produces Elite and Legendary spheres and crystal gear.', { station: 'assembler', work: ['handiwork', 'generating'] }),
  sdef('bed', 'Pal Bed', 'Pal', [W(4), { item: 'fiber', count: 3 }], 'bed', '#b9884f', '#e7a8a1', 'A cozy bed. Enough beds raise worker morale.', {}),
  sdef('feed_box', 'Feed Box', 'Pal', [W(4), { item: 'planks', count: 4 }], 'chest', '#b9884f', '#e4c36f', 'Feeds base Pals from stored berries. Full Pals work harder.', {}),
  sdef('farm_plot', 'Farm Plot', 'Farming', [W(2), { item: 'dirt', count: 6 }], 'farm', '#6e4c2f', '#79c94e', 'A 3x3 plot. Pals with Planting, Farming or Watering grow crops. Interact to change crop.', { work: ['planting', 'farming', 'watering'], cycle: 9 }),
  sdef('mining_station', 'Mining Station', 'Automation', [W(6), { item: 'stone', count: 10 }, { item: 'iron_ingot', count: 2 }], 'pickaxe', '#8b9199', '#d9b382', 'Earth Pals mine stone and ore into base storage.', { work: ['mining'], cycle: 8 }),
  sdef('logging_station', 'Logging Station', 'Automation', [W(8), { item: 'stone', count: 4 }], 'log', '#8a5a32', '#6b9d3f', 'Pals with Lumbering chop logs into base storage.', { work: ['lumbering'], cycle: 7 }),
  sdef('generator', 'Pal Generator', 'Automation', [{ item: 'copper_ingot', count: 6 }, { item: 'iron_ingot', count: 2 }, W(4)], 'bolt', '#f0c63f', '#67d9ff', 'Electric Pals generate power, boosting nearby production.', { work: ['generating'], cycle: 8 }),
  sdef('battery_bank', 'Battery Bank', 'Power', [{ item: 'copper_wire', count: 8 }, { item: 'battery', count: 2 }, { item: 'iron_ingot', count: 4 }, { item: 'stone_bricks', count: 4 }], 'machine', '#f0c63f', '#67d9ff', 'Place inside Palbox territory. Stores batteries and powers the whole base (+20% production, faster turrets) without a working Electric Pal. Comes with 2 loaded batteries (600 s of power). Press E with a Battery in your pack to add 300 s more.', {}),
  sdef('pal_charger', 'Pal Charger', 'Power', [{ item: 'copper_wire', count: 8 }, { item: 'electric_motor', count: 1 }, { item: 'battery', count: 1 }, { item: 'iron_ingot', count: 6 }, { item: 'planks', count: 4 }], 'bolt', '#f0c63f', '#ffe05a', 'Press E to turn one of your Pals into an Electric Pal. Uses 1 Battery and 2 Electric Shards from your pack. Electric Pals can work at Pal Generators, power the base and boost mines.', {}),
  sdef('cooler', 'Preservation Cooler', 'Automation', [{ item: 'iron_ingot', count: 3 }, { item: 'ice_shard', count: 2 }, W(4)], 'drop', '#79d9f2', '#e4fbff', 'Ice Pals keep food fresh and gather ice shards.', { work: ['cooling'], cycle: 12 }),
  sdef('storage_chest', 'Storage Chest', 'Storage', [W(6), { item: 'planks', count: 4 }], 'chest', '#b9884f', '#f0c66a', 'A personal chest for your pack. Build it anywhere and press E to open it. Store stacks, deposit all materials, or take everything back out.', {}),
  sdef('warehouse', 'Warehouse', 'Automation', [W(10), { item: 'planks', count: 8 }, { item: 'stone', count: 6 }], 'chest', '#b9884f', '#dfb16b', 'Increases base storage and lets Handiwork Pals boost efficiency. Adds +40 storage to every mine in the base.', { work: ['handiwork', 'transporting'] }),
  sdef('wood_logging_camp', 'Wood Logging Camp', 'Mining', [W(12), { item: 'stone', count: 6 }, { item: 'planks', count: 4 }], 'log', '#8a5a32', '#6b9d3f', 'Surface logging camp. Pals harvest timber and deliver wood to base storage. Build inside Palbox territory, preferably near trees. Earth and Handiwork Pals speed it up.', { work: ['lumbering', 'handiwork'], cycle: 6 }),
  sdef('stone_quarry', 'Stone Quarry', 'Mining', [W(10), { item: 'stone', count: 14 }, { item: 'copper_ingot', count: 2 }], 'rock', '#8b9199', '#d9b382', 'Surface quarry. Pals extract stone, gravel and limestone without a deposit. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 7 }),
  sdef('coal_mine', 'Coal Mine', 'Mining', [W(10), { item: 'stone', count: 12 }, { item: 'planks', count: 8 }], 'rock', '#2c2f36', '#ffb347', 'Mine shaft that needs a coal deposit within 7 blocks. Earth Pals extract coal for furnaces and smelting. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 8 }),
  sdef('copper_mine', 'Copper Mine', 'Mining', [W(10), { item: 'stone', count: 12 }, { item: 'planks', count: 8 }, { item: 'copper_ingot', count: 2 }], 'pickaxe', '#8b5a3c', '#ff9a5a', 'Mine shaft that needs a copper deposit within 7 blocks. Produces copper ore. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 8 }),
  sdef('iron_mine', 'Iron Mine', 'Mining', [W(8), { item: 'stone_bricks', count: 12 }, { item: 'planks', count: 10 }, { item: 'copper_ingot', count: 4 }], 'pickaxe', '#5f6d7a', '#ffd8ae', 'Reinforced mine shaft that needs an iron deposit within 7 blocks. Produces iron ore. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 9 }),
  sdef('silver_mine', 'Silver Mine', 'Mining', [W(8), { item: 'stone_bricks', count: 16 }, { item: 'iron_ingot', count: 4 }, { item: 'planks', count: 10 }], 'pickaxe', '#788797', '#f1f6ff', 'Deep mine shaft that needs a silver deposit within 7 blocks. Produces silver ore. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 10 }),
  sdef('gold_mine', 'Gold Mine', 'Mining', [W(8), { item: 'stone_bricks', count: 18 }, { item: 'iron_ingot', count: 6 }, { item: 'silver_ingot', count: 2 }], 'pickaxe', '#8a6a2f', '#ffe45c', 'Gold mine that needs a gold deposit within 7 blocks. Produces gold ore for coins and advanced crafting. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 11 }),
  sdef('crystal_mine', 'Crystal Mine', 'Mining', [W(8), { item: 'stone_bricks', count: 16 }, { item: 'iron_ingot', count: 6 }, { item: 'amethyst', count: 2 }], 'crystal', '#6f4dff', '#b9f6ff', 'Crystal mine that needs a crystal deposit within 7 blocks. Produces ancient crystals and elemental shards. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 12 }),
  sdef('rare_mineral_mine', 'Rare Mineral Mine', 'Mining', [W(10), { item: 'steel_ingot', count: 6 }, { item: 'gold_ingot', count: 3 }, { item: 'stone_bricks', count: 20 }, { item: 'pal_essence', count: 1 }], 'gem', '#35d7e8', '#c8fbff', 'Late-game mine that needs a rare mineral deposit within 7 blocks. Produces diamonds, emeralds, rubies, sapphires and platinum ore. Build inside Palbox territory.', { work: ['mining', 'handiwork'], cycle: 14 }),
  sdef('healing_station', 'Pal Healing Station', 'Pal', [{ item: 'stone', count: 6 }, { item: 'healing_herb', count: 4 }, { item: 'pal_essence', count: 1 }], 'potion', '#7ff0c3', '#e7fff5', 'Slowly heals deployed base Pals when they rest nearby.', {}),
  sdef('breeding_facility', 'Breeding Facility', 'Pal', [W(8), { item: 'planks', count: 8 }, { item: 'fiber', count: 6 }, { item: 'cloth', count: 4 }], 'egg', '#e7c59a', '#f5a4c4', 'Pair two stored Pals to produce an egg.', {}),
  sdef('incubator', 'Incubator', 'Pal', [{ item: 'glass', count: 4 }, { item: 'iron_ingot', count: 2 }, { item: 'planks', count: 4 }], 'incubator', '#8adcf0', '#fff0b3', 'Hatches eggs into new Pals with inherited traits.', {}),
  // Breeding facilities (unlocked through the technology tree)
  sdef('breeding_pen', 'Basic Breeding Pen', 'Breeding', [W(8), { item: 'planks', count: 8 }, { item: 'fiber', count: 6 }, { item: 'cloth', count: 3 }], 'egg', '#e7c59a', '#f5a4c4', 'Pair two stored Pals and feed them 2 Wheat. After a breeding cycle they lay a physical egg that inherits both parents and makes a new hybrid species. Needs an incubator nearby in the base.', {}),
  sdef('breeding_farm', 'Advanced Breeding Farm', 'Breeding', [W(12), { item: 'planks', count: 14 }, { item: 'iron_ingot', count: 3 }, { item: 'cloth', count: 6 }, { item: 'wheat', count: 4 }], 'farm', '#d9b24b', '#ffb0d0', 'Faster breeding farm with better food troughs. Shorter cycles and a small mutation chance bonus.', {}),
  sdef('genetics_lab', 'Hybrid Genetics Laboratory', 'Breeding', [{ item: 'glass', count: 8 }, { item: 'iron_ingot', count: 6 }, { item: 'ancient_crystal', count: 2 }, { item: 'pal_essence', count: 2 }], 'crystal', '#8fe0ff', '#ff9ad6', 'Spliced breeding lab. Faster hybrid breeding and a higher mutation chance for unusual traits.', {}),
  sdef('incubation_facility', 'Egg Incubation Facility', 'Breeding', [{ item: 'glass', count: 6 }, { item: 'iron_ingot', count: 4 }, { item: 'planks', count: 6 }, { item: 'cloth', count: 2 }], 'incubator', '#8adcf0', '#ffd0f0', 'Large egg incubation facility. Stores more eggs and hatches them automatically when the world Egg Hatching Time slider is instant.', {}),
  sdef('mutation_chamber', 'Genetic Mutation Chamber', 'Breeding', [{ item: 'glass', count: 6 }, { item: 'amethyst', count: 4 }, { item: 'pal_alloy', count: 2 }, { item: 'elemental_organ', count: 1 }], 'bolt', '#b58cff', '#63f2ff', 'Radiant mutation chamber. Very fast breeding cycles and the best common mutation chance.', {}),
  sdef('elite_breeding_center', 'Elite Breeding Center', 'Breeding', [{ item: 'pal_alloy', count: 4 }, { item: 'stone_bricks', count: 12 }, { item: 'monster_core', count: 1 }, { item: 'ancient_crystal', count: 4 }], 'star', '#ffcf6a', '#ff8ad0', 'Elite breeding center. Fastest cycles, highest mutation chance and better hybrid quality for generation 3+ hybrids.', {}),
  sdef('training_station', 'Training Dummy', 'Pal', [W(6), { item: 'stone', count: 6 }, { item: 'cloth', count: 2 }], 'tower', '#b9884f', '#d9a683', 'Trains base Pals, improving their attack and defense.', {}),
  sdef('turret', 'Pal Defense Turret', 'Defense', [{ item: 'iron_ingot', count: 8 }, { item: 'planks', count: 4 }, { item: 'copper_ingot', count: 4 }], 'bolt', '#6c7a86', '#67e0ff', 'Automatically fires at hostile zombies. Powered Pals make it fire faster.', {}),
  sdef('spike_trap', 'Spike Trap', 'Defense', [W(4), { item: 'iron_ingot', count: 2 }], 'trap', '#8b9199', '#e8e0d2', 'Hurts zombies that walk over it.', {}),
  sdef('watchtower', 'Watchtower', 'Defense', [W(12), { item: 'planks', count: 8 }, { item: 'stone', count: 6 }], 'tower', '#a9794b', '#ffd36a', 'Raises base defense rating and lights the night.', {}),
  sdef('torch', 'Standing Torch', 'Decoration', [W(1), { item: 'fiber', count: 1 }], 'flame', '#8a5a32', '#ffb347', 'Lights dark caves and nights. Place freely outside bases.', {}),
  sdef('campfire', 'Campfire', 'Decoration', [W(3), { item: 'stone', count: 3 }], 'flame', '#8a5a32', '#ff7a3a', 'A warm light and a landmark for your camp.', {}),
  sdef('haul_track', 'Haul Cart Track', 'Mining', [{ item: 'planks', count: 8 }, { item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 2 }], 'machine', '#8b9199', '#ffd36a', 'Place within 7 blocks of a resource mine inside your base. The cart carries ore away: each linked track adds +50 mine storage and +25% mine speed (up to 2 tracks per mine).', {}),
  sdef('expedition_portal', 'Expedition Portal', 'Advanced', [{ item: 'stone_bricks', count: 12 }, { item: 'ancient_crystal', count: 4 }, { item: 'gold_ingot', count: 3 }, { item: 'iron_ingot', count: 6 }], 'crystal', '#9f8cff', '#5fe3ff', 'A rift portal inside your base. Interact to start a 3-room dungeon run from home: clear 3 waves for gold, gems and a rare Pal egg.', {}),
];
// Economy expansion structures: processing stations, economy buildings, prefabs and every building piece.
for (const s of ECON_STRUCTURES) {
  STRUCTURE_LIST.push(sdef(s.type, s.name, s.cat as BuildCategory, s.cost, s.shape as IconShape, s.c1, s.c2, s.desc, {
    station: s.station as StationType | undefined, work: s.work as Job[] | undefined,
  }));
}
export const GOLDEN_CHEST_TYPE = 'golden_chest';
/** True for every storage chest, including Golden Chests and economy chest pieces. */
export function isStorageChestType(type: string): boolean {
  return type === 'storage_chest' || type === GOLDEN_CHEST_TYPE || /^piece_.*_(chest|container)$/.test(type);
}
export const STRUCTURE_DEFS: Record<string, StructureDef> = {
  ...Object.fromEntries(STRUCTURE_LIST.map(s => [s.type, s])),
  golden_chest: sdef(GOLDEN_CHEST_TYPE, 'Golden Chest', 'Storage', [W(6), { item: 'planks', count: 4 }], 'chest', '#c9982e', '#ffe680', 'A gleaming golden chest. Holds three full stacks of a resource placed by the Palace gift.', {}),
};

export const BUILD_CATEGORIES: string[] = ['All', 'Wood', 'Oak', 'Pine', 'Birch', 'Jungle', 'Darkwood', 'Ancient', 'Stone', 'Cobblestone', 'Smooth Stone', 'Stone Bricks', 'Concrete', 'Marble', 'Slate', 'Metal', 'Copper', 'Iron', 'Silver', 'Gold', 'Steel', 'Platinum', 'Pal Alloy', 'Advanced', 'Luxury', 'Glass', 'Brick', 'Earth', 'Buildings', 'Decoration', 'Production', 'Economy', 'Crew', 'Pal', 'Farming', 'Breeding', 'Automation', 'Power', 'Mining', 'Defense', 'Storage'];
const blockBuild: [string, BlockId, BuildCategory, string, IconShape, string, string, Cost[]?][] = [
  ['planks', B.PLANKS, 'Wood', 'Simple wooden planks for shelters and floors.', 'cube', '#b9884f', '#d9aa6a'],
  ['oak_log', B.OAK_LOG, 'Wood', 'A sturdy oak log block.', 'log', '#8a5a32', '#6b9d3f'], ['pine_log', B.PINE_LOG, 'Wood', 'A pine log block.', 'log', '#6e4a32', '#2f6b44'],
  ['dark_log', B.DARK_LOG, 'Wood', 'A darkwood log block.', 'log', '#4a3443', '#5d436d'],
  ['stone', B.STONE, 'Stone', 'Reliable grey building stone.', 'cube', '#8b9199', '#aeb5bc'], ['stone_bricks', B.STONE_BRICKS, 'Stone', 'Cut stone bricks for strong walls and towers.', 'cube', '#7e858d', '#a7aeb5'],
  ['mossy_stone', B.MOSSY_STONE, 'Stone', 'Old, moss-covered stone.', 'cube', '#62735a', '#8ca57f'], ['basalt', B.BASALT, 'Stone', 'Dark volcanic stone.', 'cube', '#3d3f48', '#626571'],
  ['obsidian', B.OBSIDIAN, 'Stone', 'Blast-proof volcanic glass. Needs an iron pickaxe.', 'cube', '#241c38', '#6a48b8'], ['granite', B.GRANITE, 'Stone', 'A hard pink-grey stone.', 'cube', '#9a6c66', '#c39186'],
  ['limestone', B.LIMESTONE, 'Stone', 'Soft pale stone for bright builds.', 'cube', '#d6cfae', '#f0ead0'], ['slate', B.SLATE, 'Stone', 'Dark layered stone.', 'cube', '#4e5968', '#6d7a8a'], ['marble', B.MARBLE, 'Stone', 'Elegant white marble.', 'cube', '#e4e2dc', '#ffffff'],
  ['dirt', B.DIRT, 'Earth', 'Plain earth.', 'cube', '#8b5e3c', '#a9794f'], ['sand', B.SAND, 'Earth', 'Soft sand.', 'cube', '#dfc57e', '#f4e0a3'], ['sandstone', B.SANDSTONE, 'Earth', 'Sun-baked sandstone.', 'cube', '#d4a85a', '#f0cd86'],
  ['gravel', B.GRAVEL, 'Earth', 'Loose stones.', 'cube', '#85817d', '#b4b0aa'], ['clay', B.CLAY, 'Earth', 'Smooth clay.', 'cube', '#9a9593', '#c0b5ae'], ['mud', B.MUD, 'Earth', 'Wet swamp mud.', 'cube', '#4d3b2b', '#6b543d'], ['snow', B.SNOW, 'Earth', 'Packed snow.', 'cube', '#e8f4f8', '#ffffff'], ['ice', B.ICE, 'Earth', 'Frozen ice.', 'cube', '#9ad9ee', '#d9f7ff'], ['ash', B.ASH, 'Earth', 'Volcanic ash.', 'cube', '#5a5553', '#807976'],
  ['bricks', B.BRICKS, 'Brick', 'Decorative red bricks.', 'cube', '#a94d39', '#d1765a'],
  ['metal_block', B.METAL_BLOCK, 'Metal', 'Armoured metal plating for gates and vaults.', 'cube', '#6f7e8c', '#b8c7d4'],
  ['alloy_block', B.ALLOY_BLOCK, 'Advanced', 'Extremely strong Pal Alloy block.', 'cube', '#4cb7cb', '#d0a8ff'],
  ['concrete', B.CONCRETE, 'Advanced', 'Tough poured concrete.', 'cube', '#a8aaa6', '#c6c8c3'],
  ['glass', B.GLASS, 'Glass', 'Reinforced glass for windows.', 'cube', '#9ad9ee', '#e2f8ff'],
];
export const BUILD_ENTRIES: BuildEntry[] = [
  ...blockBuild.map(([item, block, cat, desc, shape, c1, c2, cost]) => ({ kind: 'block' as const, id: String(block), name: ITEMS[item]?.name || item, desc, cost: cost || [{ item, count: 1 }], cat, shape, c1, c2 })),
  ...STRUCTURE_LIST.map(s => ({ kind: 'structure' as const, id: s.type, name: s.name, desc: s.desc, cost: s.cost, cat: s.cat, shape: s.shape, c1: s.c1, c2: s.c2 })),
];

// Palbox progression -----------------------------------------------------------
export interface BaseLevelDef { level: number; title: string; radius: number; slots: number; cost?: Cost[] }
export const BASE_LEVELS: BaseLevelDef[] = [
  { level: 1, title: 'Starter Camp', radius: 14, slots: 5 },
  { level: 2, title: 'Expanded Outpost', radius: 18, slots: 10, cost: [{ item: 'stone', count: 20 }, { item: 'planks', count: 16 }, { item: 'copper_ingot', count: 4 }, { item: 'pal_essence', count: 1 }] },
  { level: 3, title: 'Growing Settlement', radius: 22, slots: 15, cost: [{ item: 'iron_ingot', count: 10 }, { item: 'planks', count: 24 }, { item: 'pal_essence', count: 2 }] },
  { level: 4, title: 'Fortified Base', radius: 27, slots: 20, cost: [{ item: 'iron_ingot', count: 16 }, { item: 'stone_bricks', count: 16 }, { item: 'silver_ingot', count: 6 }, { item: 'pal_essence', count: 3 }] },
  { level: 5, title: 'Thriving Town', radius: 32, slots: 30, cost: [{ item: 'steel_ingot', count: 8 }, { item: 'gold_ingot', count: 4 }, { item: 'pal_essence', count: 4 }] },
  { level: 6, title: 'Industrial Complex', radius: 38, slots: 40, cost: [{ item: 'pal_alloy', count: 6 }, { item: 'steel_ingot', count: 12 }, { item: 'monster_core', count: 1 }, { item: 'pal_essence', count: 5 }] },
  { level: 7, title: 'Fortress City', radius: 45, slots: 50, cost: [{ item: 'pal_alloy', count: 12 }, { item: 'platinum_ingot', count: 6 }, { item: 'legendary_ore', count: 2 }, { item: 'monster_core', count: 2 }] },
  { level: 8, title: 'Mythic Citadel', radius: 52, slots: 60, cost: [{ item: 'pal_alloy', count: 16 }, { item: 'ancient_crystal', count: 8 }, { item: 'monster_core', count: 3 }, { item: 'legendary_ore', count: 4 }] },
];
export const baseLevelDef = (level: number): BaseLevelDef => BASE_LEVELS[Math.max(0, Math.min(BASE_LEVELS.length - 1, level - 1))];

/** Every log item counts as generic wood ("anywood"): oak, pine, birch, jungle, darkwood and ancient logs are interchangeable. */
export const LOG_ITEMS = ['oak_log', 'pine_log', 'birch_log', 'jungle_log', 'dark_log', 'ancient_log'] as const;
export function isLogItem(id: string): boolean { return id.endsWith('_log') || id === 'wood'; }
export function countLogs(source: Record<string, number>): number {
  let n = 0;
  for (const k of Object.keys(source)) if (isLogItem(k)) n += source[k] || 0;
  return n;
}
/** Spend up to `count` logs of any kind from a pack or stock map. Returns how many were spent. */
export function consumeLogs(source: Record<string, number>, count: number): number {
  let left = count;
  for (const k of [...LOG_ITEMS, 'wood']) {
    while (left > 0 && (source[k] || 0) > 0) { const take = Math.min(left, source[k]); source[k] -= take; left -= take; if (source[k] <= 0) delete source[k]; }
  }
  return count - left;
}
export function parseCost(cost: Cost[], source: Record<string, number>): { ok: boolean; missing: Cost[] } {
  const missing: Cost[] = [];
  for (const c of cost) {
    const have = c.item === 'anywood' ? countLogs(source) : (source[c.item] || 0);
    if (have < c.count) missing.push({ item: c.item, count: c.count - have });
  }
  return { ok: missing.length === 0, missing };
}
export function payFromMap(cost: Cost[], source: Record<string, number>): boolean {
  if (!parseCost(cost, source).ok) return false;
  for (const c of cost) {
    if (c.item === 'anywood') consumeLogs(source, c.count);
    else {
      source[c.item] = (source[c.item] || 0) - c.count;
      if (source[c.item] <= 0) delete source[c.item];
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Bag, rarity and repair helpers (bag and looting expansion)
// ---------------------------------------------------------------------------
export interface BagTierDef { tier: number; name: string; slots: number; cost: Cost[] }
export const BAG_TIERS: BagTierDef[] = [
  { tier: 1, name: 'Trail Bag', slots: 20, cost: [] },
  { tier: 2, name: 'Woven Satchel', slots: 30, cost: [{ item: 'cloth', count: 6 }, { item: 'hide', count: 2 }, { item: 'fiber', count: 8 }] },
  { tier: 3, name: 'Expedition Pack', slots: 40, cost: [{ item: 'cloth', count: 10 }, { item: 'steel_ingot', count: 2 }, { item: 'pal_alloy', count: 1 }] },
];
export function bagTierDef(tier: number): BagTierDef { return BAG_TIERS[Math.max(0, Math.min(BAG_TIERS.length - 1, (tier || 1) - 1))]; }
export function bagSlotsFor(tier: number): number { return bagTierDef(tier).slots; }
export function bagSlotsTotal(st: { bagTier?: number; bagBonus?: number }): number {
  return bagSlotsFor(st.bagTier || 1) + Math.max(0, Math.floor(st.bagBonus || 0));
}

export const RARITY_COLORS = ['#cfe0ec', '#8be8a8', '#73c4ff', '#ffbf5c', '#ff7ad9'];
export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const RARITY_SETS: Set<string>[] = [
  new Set<string>(),
  new Set(['silver_ore', 'silver_ingot', 'iron_ingot', 'iron_ore', 'improved_sphere', 'iron_pickaxe', 'iron_axe', 'iron_shovel', 'iron_sword', 'iron_hammer', 'iron_armor', 'hide_armor', 'bow', 'bandage', 'healing_herb', 'cooked_meat', 'blueprint_smelting']),
  new Set(['ancient_crystal', 'pal_essence', 'diamond', 'emerald', 'ruby', 'sapphire', 'amethyst', 'platinum_ore', 'platinum_ingot', 'gold_ingot', 'steel_ingot', 'gold_ore', 'advanced_sphere', 'blueprint_alloy', 'blueprint_spheres', 'steel_pickaxe', 'steel_axe', 'steel_sword', 'crossbow']),
  new Set(['pal_alloy', 'pal_alloy_armor', 'elite_sphere', 'crystal_pickaxe', 'crystal_axe', 'crystal_shovel', 'crystal_hammer', 'crystal_sword']),
  new Set(['legendary_ore', 'monster_core', 'colossus_crown', 'legendary_sphere', 'star_shard', 'starlight_sword']),
];
/** 0 common, 1 uncommon, 2 rare, 3 epic, 4 legendary. */
export function itemRarity(id: string): number {
  for (let r = 4; r >= 1; r--) if (RARITY_SETS[r].has(id)) return r;
  return 0;
}

/** Materials to repair a damaged tool in the bag. Armor has no durability. */
export function repairCostFor(id: string): Cost[] | null {
  const def = ITEMS[id];
  if (!def?.tool) return null;
  const p = id.split('_')[0];
  if (p === 'wooden') return [{ item: 'anywood', count: 1 }];
  if (p === 'stone') return [{ item: 'stone', count: 1 }];
  if (p === 'copper') return [{ item: 'copper_ingot', count: 1 }];
  if (p === 'iron') return [{ item: 'iron_ingot', count: 1 }];
  if (p === 'steel') return [{ item: 'steel_ingot', count: 1 }];
  if (p === 'crystal') return [{ item: 'ancient_crystal', count: 1 }];
  if (p === 'starlight') return [{ item: 'star_shard', count: 1 }];
  if (p === 'crossbow') return [{ item: 'iron_ingot', count: 1 }];
  if (id === 'bow') return [{ item: 'fiber', count: 2 }];
  if (id === 'wooden_hammer') return [{ item: 'anywood', count: 1 }];
  if (id === 'iron_hammer') return [{ item: 'iron_ingot', count: 1 }];
  return [{ item: 'stone', count: 1 }];
}

// ---------------------------------------------------------------------------
// Biomes
// ---------------------------------------------------------------------------
export type TreeKind = 'oak' | 'pine' | 'birch' | 'dark' | 'jungle' | 'ancient' | 'cactus' | null;
export type WeatherKind = 'clear' | 'rain' | 'snow' | 'ash';
export interface BiomeDef {
  id: number; key: string; name: string; color: string; surface: number; sub: number; weather: WeatherKind;
  trees: TreeKind; treeChance: number; elements: Element[]; desc: string;
}
export const BIOMES: BiomeDef[] = [
  { id: 0, key: 'ocean', name: 'Azure Ocean', color: '#2a79a8', surface: B.SAND, sub: B.SAND, weather: 'clear', trees: null, treeChance: 0, elements: ['water', 'ice'], desc: 'Deep blue water. Water Pals gather along the coast.' },
  { id: 1, key: 'beach', name: 'Golden Shore', color: '#e3cf8e', surface: B.SAND, sub: B.SAND, weather: 'clear', trees: null, treeChance: 0, elements: ['water', 'flying', 'neutral'], desc: 'Warm sand between land and sea.' },
  { id: 2, key: 'plains', name: 'Meadow Plains', color: '#7bc65a', surface: B.GRASS, sub: B.DIRT, weather: 'clear', trees: 'oak', treeChance: 0.007, elements: ['grass', 'neutral', 'electric'], desc: 'Open grassland, perfect for a first base.' },
  { id: 3, key: 'forest', name: 'Verdant Forest', color: '#3f8f45', surface: B.GRASS, sub: B.DIRT, weather: 'rain', trees: 'oak', treeChance: 0.06, elements: ['grass', 'neutral', 'dark'], desc: 'Dense oak woods with wild berries and Pals.' },
  { id: 4, key: 'pine_forest', name: 'Pine Highlands', color: '#3d7350', surface: B.GRASS, sub: B.DIRT, weather: 'rain', trees: 'pine', treeChance: 0.055, elements: ['grass', 'ice', 'flying'], desc: 'Cool evergreen forest full of tall pines.' },
  { id: 5, key: 'jungle', name: 'Emerald Jungle', color: '#1f8f4a', surface: B.GRASS, sub: B.DIRT, weather: 'rain', trees: 'jungle', treeChance: 0.065, elements: ['grass', 'water', 'electric'], desc: 'Giant trees and exotic Pals hide in the humid canopy.' },
  { id: 6, key: 'desert', name: 'Sunscar Desert', color: '#e6c06a', surface: B.SAND, sub: B.SANDSTONE, weather: 'clear', trees: 'cactus', treeChance: 0.008, elements: ['fire', 'earth', 'electric'], desc: 'Hot dunes, cacti and buried ruins.' },
  { id: 7, key: 'swamp', name: 'Mirefen Swamp', color: '#5d7c4a', surface: B.MUD, sub: B.MUD, weather: 'rain', trees: 'dark', treeChance: 0.03, elements: ['dark', 'water', 'earth'], desc: 'Murky water, glowing mushrooms and tricky creatures.' },
  { id: 8, key: 'snowy', name: 'Frostveil Tundra', color: '#d9edf2', surface: B.SNOW, sub: B.DIRT, weather: 'snow', trees: 'pine', treeChance: 0.02, elements: ['ice', 'water', 'flying'], desc: 'Frozen plains and snowstorms. Bring warm gear.' },
  { id: 9, key: 'mountain', name: 'Skybreak Mountains', color: '#9da7b0', surface: B.STONE, sub: B.STONE, weather: 'snow', trees: 'pine', treeChance: 0.01, elements: ['flying', 'earth', 'ice'], desc: 'High cliffs hiding rare ores and cave mouths.' },
  { id: 10, key: 'volcanic', name: 'Cinderpeak', color: '#5a3b36', surface: B.BASALT, sub: B.BASALT, weather: 'ash', trees: null, treeChance: 0, elements: ['fire', 'earth', 'dark'], desc: 'Smoking basalt wastes ruled by Fire Pals.' },
  { id: 11, key: 'highlands', name: 'Windswept Highlands', color: '#91a86b', surface: B.GRASS, sub: B.STONE, weather: 'clear', trees: 'birch', treeChance: 0.02, elements: ['flying', 'electric', 'earth'], desc: 'Rolling windy hills dotted with birch trees.' },
];
export const BIOME_BY_KEY: Record<string, BiomeDef> = Object.fromEntries(BIOMES.map(b => [b.key, b]));

export const ELEMENT_COLORS: Record<Element, string> = {
  grass: '#57c84d', water: '#3aa7ff', fire: '#ff6b35', earth: '#c99a4e', electric: '#ffd93d',
  ice: '#8be9fd', dark: '#9a6cff', flying: '#bfe3ff', neutral: '#d9c7a3',
};
export const ELEMENT_NAMES: Record<Element, string> = {
  grass: 'Grass', water: 'Water', fire: 'Fire', earth: 'Earth', electric: 'Electric',
  ice: 'Ice', dark: 'Dark', flying: 'Flying', neutral: 'Neutral',
};
export const JOB_NAMES: Record<string, string> = {
  auto: 'Auto Assign', kindling: 'Kindling', watering: 'Watering', planting: 'Planting', generating: 'Generating',
  handiwork: 'Handiwork', lumbering: 'Lumbering', mining: 'Mining', medicine: 'Medicine', cooling: 'Cooling',
  transporting: 'Transporting', farming: 'Farming', guard: 'Guard',
};

export const DAY_LENGTH = 420; // real seconds per in-game day
export const WORLD_SIZE = 512;
export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 256;
export const SEA_LEVEL = 200;
export const BEDROCK_Y = 1;
export const SAVE_KEY = 'palbound_wildlands_save_v1';
export const QUALITY_SETTINGS: Record<Quality, { radius: number; pixelRatio: number; shadows: boolean; shadowSize: number; wildPals: number; mobs: number; grass: number }> = {
  low: { radius: 4, pixelRatio: 1, shadows: false, shadowSize: 512, wildPals: 9, mobs: 10, grass: 450 },
  medium: { radius: 5, pixelRatio: 1.35, shadows: true, shadowSize: 1024, wildPals: 13, mobs: 16, grass: 800 },
  high: { radius: 6, pixelRatio: 2, shadows: true, shadowSize: 2048, wildPals: 18, mobs: 24, grass: 1300 },
};

export interface ObjectiveGo { label: string; action: 'craft' | 'build' | 'pals' | 'paldex' | 'tip' | 'help'; arg?: string }
export interface ObjectiveDef { title: string; hint: string; go?: ObjectiveGo }
export const OBJECTIVES: ObjectiveDef[] = [
  { title: 'Stranded in the Wildlands', hint: 'Aim at a tree or the ground and hold MINE / left click to gather 6 wood.', go: { label: 'Quick Start', action: 'help' } },
  { title: 'Shape Your First Tools', hint: 'Open PACK → Crafting. Craft planks, a Wooden Pickaxe and a Wooden Axe, then place a Workbench from BUILD.', go: { label: 'Open Crafting', action: 'craft', arg: 'wooden_pickaxe' } },
  { title: 'A Roof Against the Night', hint: 'Gather stone with your pickaxe and place 8 building blocks from the BUILD menu.', go: { label: 'Open Build', action: 'build', arg: 'Stone' } },
  { title: 'Stone and Steel', hint: 'Craft at least one stone tool at a Workbench or in your pack.', go: { label: 'Open Crafting', action: 'craft', arg: 'stone_pickaxe' } },
  { title: 'First Companion', hint: 'Craft a Basic Pal Sphere, weaken a wild Pal, then throw a sphere to capture it.', go: { label: 'Open Crafting', action: 'craft', arg: 'basic_sphere' } },
  { title: 'Seeds of Tomorrow', hint: 'Build a Farm Plot (requires a Palbox) and harvest berries or crops.', go: { label: 'Open Build', action: 'build', arg: 'Farming' } },
  { title: 'A Place to Call Home', hint: 'Place a Palbox from BUILD to found your first base.', go: { label: 'Open Build', action: 'build', arg: 'Pal' } },
  { title: 'Working Together', hint: 'Deploy a captured Pal to your base and let it work at a station.', go: { label: 'Open Pals', action: 'pals', arg: 'box' } },
  { title: 'Metal and Magic', hint: 'Build a Furnace and smelt your first metal ingot.', go: { label: 'Open Build', action: 'build', arg: 'Production' } },
  { title: 'Advanced Workshop', hint: 'Build an Anvil or Smelter and craft an iron item.', go: { label: 'Open Crafting', action: 'craft', arg: 'iron_pickaxe' } },
  { title: 'Into the Deep', hint: 'Explore or dig underground and reach depth 30.', go: { label: 'How to Dig', action: 'tip', arg: 'Dig down with stairs or find a cave entrance. Place torches and carry food. Reach depth 30.' } },
  { title: 'Next Generation', hint: 'Build a Breeding Facility and Incubator, then hatch an egg.', go: { label: 'Open Build', action: 'build', arg: 'Breeding' } },
  { title: 'Hold the Line', hint: 'Build a Turret, Spike Trap or Watchtower inside your base.', go: { label: 'Open Build', action: 'build', arg: 'Defense' } },
  { title: 'Deep Delver', hint: 'Reach depth 90 below the surface.', go: { label: 'How to Dig Deeper', action: 'tip', arg: 'Keep digging. Better pickaxes open harder rock. Iron, steel and crystal tools work well below depth 90. Bring food and torches.' } },
  { title: 'Elemental Power', hint: 'Obtain an elemental shard, Pal Essence or Ancient Crystal.', go: { label: 'Where to Find Crystals', action: 'tip', arg: 'Ancient Crystal glows cyan deep underground and needs a Steel Pickaxe. Crystal Mines also produce it. Starfall Ore needs a Crystal Pickaxe.' } },
  { title: 'Legendary Collector', hint: 'Capture an Epic or Legendary Pal, or defeat a boss.', go: { label: 'Open Paldex', action: 'paldex' } },
  { title: 'Industrial Age', hint: 'Build an Industrial Assembler or Smelter.', go: { label: 'Open Build', action: 'build', arg: 'Production' } },
  { title: 'Wildlands Master', hint: 'Upgrade a base to level 5 and survive a night raid. The wildlands are yours.', go: { label: 'Open Pals', action: 'pals', arg: 'base' } },
];
