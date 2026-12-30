// ---------------------------------------------------------------------------
// Living-world expansion data: gold economy, traders, bandits, villages,
// resource mines, wild Pal temperaments and dynamic world events.
// ---------------------------------------------------------------------------
import { ITEMS } from './data';
import { econItemBaseValue } from './econ-defs';
import type { Element } from './types';

export type DepositKind = 'coal' | 'copper' | 'iron' | 'silver' | 'gold' | 'crystal' | 'rare';

// ---------------------------------------------------------------------------
// Gold values & traders
// ---------------------------------------------------------------------------
const GOLD_VALUES: Record<string, number> = {
  coal: 5, charcoal: 5, copper_ore: 9, iron_ore: 15, silver_ore: 28, gold_ore: 48, platinum_ore: 76,
  diamond: 135, emerald: 105, ruby: 145, sapphire: 140, amethyst: 52, ancient_crystal: 170,
  legendary_ore: 240, monster_core: 320, pal_essence: 65, elemental_organ: 58, star_shard: 280,
  copper_ingot: 20, iron_ingot: 34, silver_ingot: 62, gold_ingot: 118, platinum_ingot: 185,
  steel_ingot: 82, pal_alloy: 210,
  grass_shard: 24, water_shard: 24, fire_shard: 24, earth_shard: 24, electric_shard: 26,
  ice_shard: 24, dark_shard: 28, flying_shard: 24, neutral_shard: 20,
  obsidian: 12, magma: 8, crystal: 34,
  wood: 2, oak_log: 2, pine_log: 2, birch_log: 3, dark_log: 4, jungle_log: 4, ancient_log: 8,
  planks: 4, fiber: 1, dirt: 1, stone: 2, granite: 3, limestone: 2, slate: 3, marble: 5,
  sand: 1, sandstone: 2, gravel: 1, clay: 2, mud: 1, snow: 1, ice: 2, basalt: 2, ash: 1,
  mossy_stone: 3, stone_bricks: 6, bricks: 6, concrete: 9, metal_block: 26, alloy_block: 95, glass: 14, cactus: 3,
  berries: 3, wheat: 6, cotton: 7, mushroom: 5, healing_herb: 9, medicinal_flower: 12, seeds: 4,
  vegetables: 9, meat: 6, cooked_meat: 17, hide: 8, fur: 10, feather: 5, claw: 12, horn: 15, scale: 17,
  bone: 6, cloth: 9, medicine: 48, bandage: 24, arrows: 1,
  basic_sphere: 26, improved_sphere: 68, advanced_sphere: 155, elite_sphere: 330, legendary_sphere: 680,
  bow: 42, crossbow: 135, wooden_hammer: 20, iron_hammer: 85, starlight_sword: 900,
  stone_hammer: 42, copper_hammer: 78, steel_hammer: 190, crystal_hammer: 560,
  hide_armor: 85, iron_armor: 230, pal_alloy_armor: 540,
  blueprint_smelting: 190, blueprint_alloy: 360, blueprint_spheres: 240, colossus_crown: 1200,
};

/** Base gold value of an item, by rarity, demand and usefulness. */
export function itemValue(id: string): number {
  if (id === 'gold_coin') return 1;
  if (GOLD_VALUES[id] !== undefined) return GOLD_VALUES[id];
  const econ = econItemBaseValue(id);
  if (econ !== undefined) return econ;
  const def = ITEMS[id];
  if (!def) return 0;
  if (id.endsWith('_pickaxe') || id.endsWith('_axe') || id.endsWith('_shovel')) {
    const tier = def.tool?.tier ?? 1; return [14, 26, 48, 90, 165, 320][Math.max(0, Math.min(5, tier - 1))];
  }
  if (id.endsWith('_sword')) {
    const tier = def.tool?.tier ?? 1; return [18, 32, 58, 105, 190, 350][Math.max(0, Math.min(5, tier - 1))];
  }
  return Math.max(1, (def.stack >= 99 ? 3 : 12));
}

export type TraderKind = 'wood' | 'mineral' | 'pal_material' | 'general' | 'advanced' | 'jeweler';
export interface TraderDef {
  kind: TraderKind; title: string; names: string[]; blurb: string;
  /** Fraction of base value the trader pays when buying from the player. */
  buyRate: number;
  /** Price multiplier when the player buys from the trader. */
  sellRate: number;
  gold: number; refresh: number;
  stock: [string, number][];
}
export const TRADER_DEFS: Record<TraderKind, TraderDef> = {
  wood: {
    kind: 'wood', title: 'Wood Trader', blurb: 'Buys lumber, logs, plant goods and wood blocks. Sells timber, planks and seeds.',
    names: ['Lumberjack Orin', 'Sawyer Maude', 'Forester Bram'], buyRate: 0.65, sellRate: 1.5, gold: 220, refresh: 260,
    stock: [['planks', 40], ['oak_log', 32], ['pine_log', 24], ['birch_log', 20], ['dark_log', 12], ['seeds', 12], ['fiber', 40], ['berries', 18], ['wooden_axe', 1], ['wooden_pickaxe', 1], ['wooden_hammer', 1]],
  },
  mineral: {
    kind: 'mineral', title: 'Mineral Trader', blurb: 'Buys stone, coal, ores, ingots and gemstones. Sells building stone, ingots and pickaxes.',
    names: ['Prospector Helga', 'Stonecutter Dain', 'Miner Roska'], buyRate: 0.7, sellRate: 1.55, gold: 420, refresh: 300,
    stock: [['stone', 60], ['stone_bricks', 36], ['bricks', 24], ['coal', 30], ['copper_ingot', 14], ['iron_ingot', 10], ['iron_ore', 16], ['glass', 12], ['metal_block', 8], ['copper_pickaxe', 1], ['iron_pickaxe', 1], ['gold_ingot', 3], ['cobblestone', 24], ['smooth_stone', 20]],
  },
  pal_material: {
    kind: 'pal_material', title: 'Pal Material Trader', blurb: 'Buys horns, claws, hides, scales, feathers and elemental organs. Sells spheres, medicine and hide armor.',
    names: ['Beastwright Yara', 'Tamer Ovis', 'Handler Kestrel'], buyRate: 0.72, sellRate: 1.6, gold: 360, refresh: 300,
    stock: [['basic_sphere', 10], ['improved_sphere', 5], ['bandage', 10], ['medicine', 5], ['arrows', 40], ['cloth', 12], ['hide', 6], ['hide_armor', 1], ['healing_herb', 8]],
  },
  general: {
    kind: 'general', title: 'General Merchant', blurb: 'Buys food, crafted goods and spare materials. Sells food, seeds, tools and useful supplies.',
    names: ['Merchant Pella', 'Trader Tobias', 'Shopkeeper Nia'], buyRate: 0.55, sellRate: 1.45, gold: 300, refresh: 240,
    stock: [['berries', 24], ['cooked_meat', 8], ['vegetables', 10], ['wheat', 12], ['seeds', 10], ['bandage', 8], ['cloth', 10], ['arrows', 30], ['wooden_sword', 1], ['bow', 1], ['stone_pickaxe', 1], ['stone_axe', 1], ['recruit_net', 3]],
  },
  advanced: {
    kind: 'advanced', title: 'Advanced Merchant', blurb: 'Trades rare materials, specialized equipment, valuable spheres and advanced supplies. Pays premium prices.',
    names: ['Broker Vesper', 'Artificer Lyra', 'Master Kael'], buyRate: 0.86, sellRate: 1.75, gold: 900, refresh: 360,
    stock: [['advanced_sphere', 6], ['elite_sphere', 3], ['legendary_sphere', 1], ['steel_ingot', 6], ['pal_alloy', 3], ['gold_ingot', 5], ['ancient_crystal', 5], ['iron_armor', 1], ['crossbow', 1], ['steel_sword', 1], ['crystal_pickaxe', 1], ['diamond', 3], ['platinum_ingot', 3], ['monster_core', 1], ['gold_bar', 6], ['master_net', 2], ['polished_ruby_fine', 3], ['polished_diamond_basic', 3], ['jewel_gold_ring_basic', 2]],
  },
  jeweler: {
    kind: 'jeweler', title: 'Jeweler & Luxury Trader', blurb: 'Buys gemstones, polished gems, jewelry, gold bars and luxury goods at premium prices. Sells fine jewelry and polished gemstones.',
    names: ['Jeweler Odette', 'Goldsmith Corvin', 'Gemcutter Lys'], buyRate: 0.92, sellRate: 1.7, gold: 1400, refresh: 360,
    stock: [['polished_ruby_basic', 4], ['polished_sapphire_basic', 4], ['polished_diamond_basic', 3], ['polished_emerald_basic', 4], ['jewel_gold_ring_basic', 2], ['jewel_ruby_ring_basic', 2], ['jewel_gold_necklace_basic', 1], ['jewel_bracelet_fine', 1], ['jewel_earrings_basic', 2], ['jewel_diamond_ring_fine', 1], ['gold_bar', 5]],
  },
};
export const TRADER_KINDS: TraderKind[] = ['wood', 'mineral', 'pal_material', 'general', 'advanced', 'jeweler'];

export function traderAccepts(kind: TraderKind, id: string): boolean {
  const v = itemValue(id);
  if (v <= 0) return false;
  const def = ITEMS[id];
  if (!def) return false;
  // Every obtainable item can be sold somewhere. Specialization now changes the price
  // (see econTraderFocus in econ-runtime) instead of blocking the sale.
  void kind;
  return true;
}

// ---------------------------------------------------------------------------
// Bandits
// ---------------------------------------------------------------------------
export type BanditType = 'scavenger' | 'raider' | 'heavy' | 'archer' | 'scout' | 'captain' | 'leader' | 'boss';
export interface BanditDef {
  type: BanditType; name: string; hp: number; atk: number; def: number; spd: number;
  archer?: boolean; hostileRange: number; gold: [number, number]; level: number;
  drops: [string, number, number, number][]; // item, min, max, chance
}
export const BANDIT_DEFS: Record<BanditType, BanditDef> = {
  scavenger: { type: 'scavenger', name: 'Bandit Scavenger', hp: 38, atk: 6, def: 1, spd: 2.9, hostileRange: 6, gold: [4, 9], level: 3, drops: [['cloth', 1, 1, 0.4], ['berries', 1, 2, 0.4], ['bone', 1, 1, 0.3]] },
  raider: { type: 'raider', name: 'Bandit Raider', hp: 58, atk: 9, def: 2, spd: 3.1, hostileRange: 13, gold: [9, 16], level: 5, drops: [['iron_ore', 1, 1, 0.35], ['cloth', 1, 2, 0.4], ['arrows', 1, 3, 0.3]] },
  heavy: { type: 'heavy', name: 'Armored Bandit', hp: 110, atk: 13, def: 7, spd: 2.2, hostileRange: 12, gold: [16, 26], level: 9, drops: [['iron_ingot', 1, 1, 0.5], ['metal_block', 1, 1, 0.2]] },
  archer: { type: 'archer', name: 'Bandit Archer', hp: 44, atk: 10, def: 1, spd: 2.8, archer: true, hostileRange: 16, gold: [10, 18], level: 6, drops: [['arrows', 2, 4, 0.7], ['feather', 1, 1, 0.4]] },
  scout: { type: 'scout', name: 'Bandit Scout', hp: 40, atk: 7, def: 0, spd: 4.3, hostileRange: 9, gold: [7, 13], level: 4, drops: [['feather', 1, 1, 0.4], ['bandage', 1, 1, 0.25]] },
  captain: { type: 'captain', name: 'Bandit Captain', hp: 150, atk: 15, def: 6, spd: 2.7, hostileRange: 14, gold: [30, 48], level: 12, drops: [['silver_ingot', 1, 1, 0.5], ['gold_ore', 1, 2, 0.4]] },
  leader: { type: 'leader', name: 'Bandit Leader', hp: 240, atk: 18, def: 9, spd: 2.5, hostileRange: 15, gold: [60, 95], level: 16, drops: [['gold_ingot', 1, 1, 0.6], ['steel_ingot', 1, 1, 0.5]] },
  boss: { type: 'boss', name: 'Bandit Warlord', hp: 420, atk: 24, def: 12, spd: 2.6, hostileRange: 17, gold: [140, 220], level: 22, drops: [['monster_core', 1, 1, 0.7], ['pal_alloy', 1, 1, 0.5], ['gold_ingot', 2, 3, 0.8]] },
};
export const BANDIT_TYPES: BanditType[] = ['scavenger', 'raider', 'heavy', 'archer', 'scout', 'captain', 'leader', 'boss'];

export function villageGuardDef(): { hp: number; atk: number; def: number; spd: number; name: string } {
  return { hp: 92, atk: 11, def: 5, spd: 3.2, name: 'Village Guard' };
}
export function villagerDef(): { hp: number; atk: number; def: number; spd: number; name: string } {
  return { hp: 40, atk: 3, def: 1, spd: 2.3, name: 'Villager' };
}

// ---------------------------------------------------------------------------
// Villages & architecture styles
// ---------------------------------------------------------------------------
export interface VillageStyle {
  key: string; label: string; names: string[]; trader: TraderKind;
  wall: string; frame: string; roof: string; roof2: string; foundation: string; path: string; light: string;
  farms: boolean; walls: boolean; dock: boolean; metal: boolean;
}
const VILLAGE_STYLES: Record<string, VillageStyle> = {
  woodland: {
    key: 'woodland', label: 'Woodland', names: ['Willowmere', 'Mossbell', 'Elderbrook', 'Thornwick'], trader: 'wood',
    wall: 'planks', frame: 'oak_log', roof: 'bricks', roof2: 'dark_log', foundation: 'stone_bricks', path: 'gravel', light: 'lantern',
    farms: true, walls: false, dock: false, metal: false,
  },
  mountain: {
    key: 'mountain', label: 'Mountain', names: ['Stonehelm', 'Cragwatch', 'Highdelve'], trader: 'mineral',
    wall: 'stone_bricks', frame: 'pine_log', roof: 'slate', roof2: 'basalt', foundation: 'stone', path: 'stone_bricks', light: 'lantern',
    farms: false, walls: false, dock: false, metal: false,
  },
  desert: {
    key: 'desert', label: 'Desert Trading Town', names: ['Sunscar Bazaar', 'Dunewatch', 'Amberport'], trader: 'general',
    wall: 'sandstone', frame: 'sandstone', roof: 'bricks', roof2: 'clay', foundation: 'sandstone', path: 'sandstone', light: 'lantern',
    farms: false, walls: true, dock: false, metal: false,
  },
  snow: {
    key: 'snow', label: 'Snow Village', names: ['Frosthearth', 'Snowpine', 'Glacierstead'], trader: 'pal_material',
    wall: 'planks', frame: 'pine_log', roof: 'snow', roof2: 'ice', foundation: 'stone_bricks', path: 'stone_bricks', light: 'lantern',
    farms: false, walls: false, dock: false, metal: false,
  },
  coastal: {
    key: 'coastal', label: 'Coastal Village', names: ['Saltwharf', 'Tidegarden', 'Gullhaven'], trader: 'general',
    wall: 'planks', frame: 'oak_log', roof: 'bricks', roof2: 'metal_block', foundation: 'stone_bricks', path: 'planks', light: 'lantern',
    farms: true, walls: false, dock: true, metal: false,
  },
  frontier: {
    key: 'frontier', label: 'Frontier Settlement', names: ['Fort Meridian', 'Palisade Post', 'Redoubt'], trader: 'pal_material',
    wall: 'stone_bricks', frame: 'dark_log', roof: 'metal_block', roof2: 'slate', foundation: 'stone', path: 'gravel', light: 'lantern',
    farms: true, walls: true, dock: false, metal: false,
  },
  industrial: {
    key: 'industrial', label: 'Industrial Settlement', names: ['Ironworks', 'Gearford', 'Alloy Harbor'], trader: 'advanced',
    wall: 'concrete', frame: 'metal_block', roof: 'metal_block', roof2: 'steel_roof', foundation: 'stone_bricks', path: 'stone_bricks', light: 'lantern',
    farms: false, walls: true, dock: false, metal: true,
  },
};
export const VILLAGE_STYLE_KEYS = Object.keys(VILLAGE_STYLES);
export function villageStyle(key: string | undefined): VillageStyle { return VILLAGE_STYLES[key || 'woodland'] || VILLAGE_STYLES.woodland; }
export function villageStyleForBiome(biomeKey: string, variant: number): VillageStyle {
  switch (biomeKey) {
    case 'desert': return VILLAGE_STYLES.desert;
    case 'snowy': return VILLAGE_STYLES.snow;
    case 'mountain': return variant % 2 === 0 ? VILLAGE_STYLES.mountain : VILLAGE_STYLES.frontier;
    case 'beach': return VILLAGE_STYLES.coastal;
    case 'plains': return variant % 3 === 0 ? VILLAGE_STYLES.frontier : variant % 3 === 1 ? VILLAGE_STYLES.woodland : VILLAGE_STYLES.industrial;
    case 'highlands': return variant % 2 === 0 ? VILLAGE_STYLES.industrial : VILLAGE_STYLES.mountain;
    case 'jungle': return variant % 2 === 0 ? VILLAGE_STYLES.woodland : VILLAGE_STYLES.frontier;
    case 'pine_forest': return VILLAGE_STYLES.snow;
    case 'volcanic': return VILLAGE_STYLES.industrial;
    case 'swamp': return VILLAGE_STYLES.frontier;
    default: return VILLAGE_STYLES.woodland;
  }
}

// ---------------------------------------------------------------------------
// Resource mines & extraction structures
// ---------------------------------------------------------------------------
export interface MineInfo {
  deposit: DepositKind | 'quarry' | 'timber';
  output: string; secondary?: string[]; label: string; cycle: number;
  needsDeposit: boolean; jobs: ('mining' | 'lumbering' | 'handiwork')[];
  c1: string; c2: string;
}
export const MINE_INFO: Record<string, MineInfo> = {
  wood_logging_camp: { deposit: 'timber', output: 'wood', secondary: ['oak_log', 'pine_log'], label: 'Timber', cycle: 6, needsDeposit: false, jobs: ['lumbering', 'handiwork'], c1: '#8a5a32', c2: '#6b9d3f' },
  stone_quarry: { deposit: 'quarry', output: 'stone', secondary: ['gravel', 'limestone'], label: 'Stone', cycle: 7, needsDeposit: false, jobs: ['mining', 'handiwork'], c1: '#8b9199', c2: '#d9b382' },
  coal_mine: { deposit: 'coal', output: 'coal', label: 'Coal', cycle: 8, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#2c2f36', c2: '#ffb347' },
  copper_mine: { deposit: 'copper', output: 'copper_ore', label: 'Copper Ore', cycle: 8, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#8b5a3c', c2: '#ff9a5a' },
  iron_mine: { deposit: 'iron', output: 'iron_ore', label: 'Iron Ore', cycle: 9, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#5f6d7a', c2: '#ffd8ae' },
  silver_mine: { deposit: 'silver', output: 'silver_ore', label: 'Silver Ore', cycle: 10, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#788797', c2: '#f1f6ff' },
  gold_mine: { deposit: 'gold', output: 'gold_ore', label: 'Gold Ore', cycle: 11, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#8a6a2f', c2: '#ffe45c' },
  crystal_mine: { deposit: 'crystal', output: 'ancient_crystal', secondary: ['amethyst', 'earth_shard', 'electric_shard'], label: 'Crystal', cycle: 12, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#6f4dff', c2: '#b9f6ff' },
  rare_mineral_mine: { deposit: 'rare', output: 'diamond', secondary: ['emerald', 'ruby', 'sapphire', 'platinum_ore'], label: 'Rare Minerals', cycle: 14, needsDeposit: true, jobs: ['mining', 'handiwork'], c1: '#35d7e8', c2: '#c8fbff' },
};
export const MINE_TYPES = Object.keys(MINE_INFO);
export const isMineType = (type: string): boolean => !!MINE_INFO[type];
export const MINE_MAX_LEVEL = 5;
export function mineWorkerCap(level: number): number { return 2 + Math.floor(Math.max(1, level) / 2); }
export function mineSpeedMult(level: number): number { return 1 + 0.35 * (Math.max(1, level) - 1); }
export function mineStorageCap(level: number, warehouses: number): number { return 40 + Math.max(1, level) * 30 + warehouses * 40; }
export function mineUpgradeCost(level: number): { item: string; count: number }[] {
  const next = level + 1;
  return [
    { item: 'planks', count: 10 * next },
    { item: 'stone_bricks', count: 6 * next },
    { item: level >= 3 ? 'iron_ingot' : 'copper_ingot', count: 3 * next },
    { item: 'gold_ingot', count: Math.max(0, next - 2) },
  ].filter(c => c.count > 0);
}

// ---------------------------------------------------------------------------
// Wild Pal temperaments
// ---------------------------------------------------------------------------
export type Temperament = 'aggressive' | 'territorial' | 'peaceful';
export const TEMPER_COLORS: Record<Temperament, string> = { aggressive: '#ff6b5c', territorial: '#ffcf4d', peaceful: '#7fe08a' };
export const TEMPER_LABELS: Record<Temperament, string> = { aggressive: 'Aggressive', territorial: 'Territorial', peaceful: 'Peaceful' };
export function palTemperament(sp: { id: string; rarity: number; elements: Element[] }): Temperament {
  const hot: Element[] = ['fire', 'dark', 'electric', 'ice'];
  const calm: Element[] = ['grass', 'water', 'neutral', 'flying'];
  let score = 0;
  for (const c of sp.id) score = (score * 31 + c.charCodeAt(0)) % 997;
  let s = score % 100;
  if (sp.elements.some(e => hot.includes(e))) s += 28;
  if (sp.elements.some(e => calm.includes(e))) s -= 22;
  if (sp.rarity >= 2) s += 14;
  if (sp.rarity >= 3) return 'territorial';
  if (s >= 62) return 'aggressive';
  if (s >= 40) return 'territorial';
  return 'peaceful';
}

// ---------------------------------------------------------------------------
// Dynamic world events
// ---------------------------------------------------------------------------
export type WorldEventKind = 'merchant_caravan' | 'bandit_caravan' | 'village_attack' | 'village_help' | 'mine_raid' | 'pal_migration' | 'storm_rare_pal' | 'zombie_horde' | 'alpha_ore' | 'camp_revenge' | 'cinder_colossus';
export interface EventDef {
  title: string; desc: string; color: string; duration: number; rewardGold: number; rewardXp: number; hostile: boolean;
}
export const EVENT_DEFS: Record<WorldEventKind, EventDef> = {
  merchant_caravan: { title: 'Merchant Caravan', desc: 'A travelling merchant with rare goods and guards has arrived nearby.', color: '#ffd36a', duration: 170, rewardGold: 0, rewardXp: 0, hostile: false },
  bandit_caravan: { title: 'Bandit Caravan', desc: 'Armed bandits are moving loot through the area. Stop them for gold.', color: '#ff7a5c', duration: 180, rewardGold: 70, rewardXp: 45, hostile: true },
  village_attack: { title: 'Village Under Attack', desc: 'Aggressive Pals are attacking the village! Help the guards defend it.', color: '#ff5c7a', duration: 180, rewardGold: 95, rewardXp: 60, hostile: true },
  village_help: { title: 'Village Requests Help', desc: 'Bandits are raiding the village outskirts. Defend the villagers!', color: '#ff9a4d', duration: 180, rewardGold: 85, rewardXp: 55, hostile: true },
  mine_raid: { title: 'Bandits Raiding a Mine', desc: 'Bandits are attacking your resource mine! Defend it.', color: '#ff5c5c', duration: 180, rewardGold: 80, rewardXp: 55, hostile: true },
  pal_migration: { title: 'Wild Pal Migration', desc: 'A herd of peaceful Pals is passing through the region.', color: '#8fe08a', duration: 95, rewardGold: 0, rewardXp: 15, hostile: false },
  storm_rare_pal: { title: 'Rare Pal in the Storm', desc: 'A rare powerful Pal appeared in the strange weather. Track it down!', color: '#9f8cff', duration: 170, rewardGold: 0, rewardXp: 60, hostile: true },
  zombie_horde: { title: 'Zombie Horde Approaching', desc: 'A horde is closing in on a settlement. Defeat it for gold.', color: '#b7d97a', duration: 170, rewardGold: 65, rewardXp: 50, hostile: true },
  alpha_ore: { title: 'Alpha Guards a Rich Deposit', desc: 'An Alpha Pal is defending a rich ore deposit. Defeat or capture it for a reward.', color: '#ffb347', duration: 200, rewardGold: 110, rewardXp: 70, hostile: true },
  camp_revenge: { title: 'Bandits Seek Revenge', desc: 'Survivors from the camps you cleared are marching on your base! Defend the Palbox.', color: '#ff7a5c', duration: 190, rewardGold: 100, rewardXp: 70, hostile: true },
  cinder_colossus: { title: 'The Cinderpeak Colossus', desc: 'A colossal Alpha Pal has awakened in the volcanic wastes. Defeat it to earn the Cinderpeak Crown.', color: '#ff8a3c', duration: 320, rewardGold: 400, rewardXp: 500, hostile: true },
};
export const EVENT_KINDS: WorldEventKind[] = ['merchant_caravan', 'bandit_caravan', 'village_attack', 'village_help', 'mine_raid', 'pal_migration', 'storm_rare_pal', 'zombie_horde', 'alpha_ore', 'camp_revenge', 'cinder_colossus'];
