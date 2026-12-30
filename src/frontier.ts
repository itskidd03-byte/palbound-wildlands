// ---------------------------------------------------------------------------
// Frontier systems data: per-world survival settings, presets, technology tree,
// mount gear (saddles) and crops.
// ---------------------------------------------------------------------------
import type { Cost, GameState } from './types';
import type { MountKind } from './paldata';
import {
  WOOD_RECIPE_IDS, WOOD_STRUCT_IDS, STONE_RECIPE_IDS, STONE_STRUCT_IDS, METAL_RECIPE_IDS, METAL_STRUCT_IDS,
  GOLD_RECIPE_IDS, GOLD_STRUCT_IDS, GEM_RECIPE_IDS, JEWELRY_RECIPE_IDS, JEWELRY_MASTER_RECIPE_IDS, CAPTURE_RECIPE_IDS,
} from './econ-defs';

// ---------------------------------------------------------------------------
// World settings (0-100 sliders, saved per world)
// ---------------------------------------------------------------------------
export type WorldSettingKey =
  | 'carryWeight' | 'hunger' | 'thirst' | 'stamina' | 'eggHatch' | 'durability' | 'foodSpoilage'
  | 'playerDamage' | 'enemyDamage' | 'wildAggression' | 'banditAggression' | 'zombieSpawn' | 'nightDanger'
  | 'resourceYield' | 'resourceRespawn' | 'palWorkSpeed' | 'palHunger' | 'palStamina' | 'palBreedingSpeed'
  | 'palMutationChance' | 'captureDifficulty' | 'bossDifficulty' | 'xpGain' | 'goldRewards' | 'raidFrequency' | 'palPopulation';

export interface WorldSettingDef {
  key: WorldSettingKey; name: string; group: string; desc: string; low: string; high: string;
}
export const WORLD_SETTING_DEFS: WorldSettingDef[] = [
  { key: 'carryWeight', name: 'Carry Weight', group: 'Survival', low: '0 = unlimited carrying', high: '100 = very low capacity', desc: 'How much weight you can carry. Overweight explorers move slowly and cannot pick up more items.' },
  { key: 'hunger', name: 'Hunger', group: 'Survival', low: '0 = never hungry', high: '100 = very fast hunger', desc: 'How quickly your food bar drains. At zero you never starve and food is optional.' },
  { key: 'thirst', name: 'Thirst', group: 'Survival', low: '0 = never thirsty', high: '100 = very fast thirst', desc: 'How quickly your thirst bar drains. Press E in or beside water to drink. At zero you never need water.' },
  { key: 'stamina', name: 'Stamina', group: 'Survival', low: '0 = unlimited stamina', high: '100 = heavy use, slow recovery', desc: 'Stamina used by sprinting, jumping, dodging and mounts. At zero stamina never drains.' },
  { key: 'eggHatch', name: 'Egg Hatching Time', group: 'Survival', low: '0 = instant hatch', high: '100 = very long incubation', desc: 'Egg incubation duration. At zero eggs hatch instantly in your incubator. Standard is 30 seconds.' },
  { key: 'durability', name: 'Weapon & Tool Durability', group: 'Survival', low: '0 = never breaks', high: '100 = breaks very quickly', desc: 'One slider for ALL weapons and tools: swords, axes, pickaxes, shovels, hammers, bows, crossbows and spears. At zero nothing loses durability.' },
  { key: 'foodSpoilage', name: 'Food Depletion', group: 'Survival', low: '0 = never spoils', high: '100 = spoils very fast', desc: 'How quickly food spoils in your bag, base storage and chests. At zero food stays fresh forever.' },
  { key: 'playerDamage', name: 'Player Damage Taken', group: 'Combat', low: '0 = invulnerable', high: '100 = double damage', desc: 'Scales all damage you take. At zero you cannot be hurt by enemies, hunger, thirst or hazards.' },
  { key: 'enemyDamage', name: 'Enemy Damage', group: 'Combat', low: '0 = harmless enemies', high: '100 = double enemy power', desc: 'Scales damage dealt by zombies, bandits and wild Pals to you, your Pals and your base.' },
  { key: 'wildAggression', name: 'Wild Pal Aggression', group: 'Creatures', low: '0 = never attack', high: '100 = attack from far away', desc: 'How far away wild Pals notice and attack you. At zero wild Pals never become hostile.' },
  { key: 'banditAggression', name: 'Bandit Aggression', group: 'Combat', low: '0 = passive bandits', high: '100 = relentless bandits', desc: 'Detection range, damage and group size of bandits.' },
  { key: 'zombieSpawn', name: 'Zombie Spawn Rate', group: 'Combat', low: '0 = no ambient zombies', high: '100 = double spawn rate', desc: 'How often zombies appear in the world. At zero ambient zombies stop spawning.' },
  { key: 'nightDanger', name: 'Nighttime Danger', group: 'Combat', low: '0 = calm nights', high: '100 = deadly nights', desc: 'Extra strength and speed that undead gain at night.' },
  { key: 'resourceYield', name: 'Resource Gathering Yield', group: 'Resources', low: '0 = no yield', high: '100 = double yield', desc: 'Amount of wood, stone, ore and crops you gather.' },
  { key: 'resourceRespawn', name: 'Resource Respawn Rate', group: 'Resources', low: '0 = never regrows', high: '100 = double speed', desc: 'How fast crops and resources grow back.' },
  { key: 'palWorkSpeed', name: 'Pal Work Speed', group: 'Creatures', low: '0 = Pals stop working', high: '100 = double work speed', desc: 'Speed of every base job your Pals do, including farming and breeding facilities.' },
  { key: 'palHunger', name: 'Pal Hunger', group: 'Creatures', low: '0 = Pals never need food', high: '100 = Pals eat twice as often', desc: 'How quickly base Pals get hungry and eat from the Feed Box.' },
  { key: 'palStamina', name: 'Pal Stamina', group: 'Creatures', low: '0 = unlimited mount stamina', high: '100 = tiring mounts', desc: 'Stamina use while riding, swimming and flying on Pals. At zero mounts never tire.' },
  { key: 'palBreedingSpeed', name: 'Pal Breeding Speed', group: 'Creatures', low: '0 = breeding disabled', high: '100 = double speed', desc: 'How fast assigned Pals produce eggs in breeding facilities.' },
  { key: 'palMutationChance', name: 'Pal Mutation Chance', group: 'Creatures', low: '0 = no mutations', high: '100 = very high mutation chance', desc: 'Chance for offspring to gain rare mutations like giant size, extra wings, crystal growths or legendary traits.' },
  { key: 'captureDifficulty', name: 'Creature Capture Difficulty', group: 'Creatures', low: '0 = very easy capture', high: '100 = very hard capture', desc: 'Scales the capture chance of every Pal Sphere.' },
  { key: 'bossDifficulty', name: 'Boss Difficulty', group: 'Combat', low: '0 = bosses do not spawn', high: '100 = very strong bosses', desc: 'Health and attack of Alpha Pals and undead bosses. At zero bosses are disabled.' },
  { key: 'xpGain', name: 'Experience Gain', group: 'Rewards', low: '0 = no XP', high: '100 = double XP', desc: 'Experience earned from gathering, crafting, catching, hatching and defeating enemies.' },
  { key: 'goldRewards', name: 'Gold Rewards', group: 'Rewards', low: '0 = no gold', high: '100 = double gold', desc: 'Gold earned from trading, quests, bandits and events.' },
  { key: 'raidFrequency', name: 'Base Raid Frequency', group: 'Combat', low: '0 = no raids', high: '100 = nightly raids', desc: 'How often zombie raids attack your base. Standard: every other night. 80+: every night.' },
  { key: 'palPopulation', name: 'Pal Population Density', group: 'Creatures', low: '0 = no wild Pals', high: '100 = dense wild Pals', desc: 'How many wild Pals live around you and how fast they appear.' },
];

export const WORLD_SETTING_BY_KEY: Record<string, WorldSettingDef> = Object.fromEntries(WORLD_SETTING_DEFS.map(d => [d.key, d]));

export type WorldPresetKey = 'hardcore' | 'balanced' | 'relaxed' | 'creative' | 'custom';
export interface WorldPresetDef { key: WorldPresetKey; name: string; desc: string; values: Partial<Record<WorldSettingKey, number>> }
const BALANCED_VALUES: Record<WorldSettingKey, number> = Object.fromEntries(WORLD_SETTING_DEFS.map(d => [d.key, 50])) as Record<WorldSettingKey, number>;

export const WORLD_PRESETS: WorldPresetDef[] = [
  {
    key: 'hardcore', name: 'Hardcore Survival', desc: 'Harsh survival. Low carry weight, fast hunger and thirst, fragile gear and dangerous nights.',
    values: { carryWeight: 78, hunger: 80, thirst: 80, stamina: 76, eggHatch: 72, durability: 82, foodSpoilage: 78, playerDamage: 80, enemyDamage: 78, wildAggression: 78, banditAggression: 82, zombieSpawn: 80, nightDanger: 82, resourceYield: 38, resourceRespawn: 40, palWorkSpeed: 42, palHunger: 78, palStamina: 72, palBreedingSpeed: 36, palMutationChance: 42, captureDifficulty: 78, bossDifficulty: 82, xpGain: 40, goldRewards: 40, raidFrequency: 82, palPopulation: 74 },
  },
  {
    key: 'balanced', name: 'Balanced Survival', desc: 'The standard Wildlands experience. Every slider sits at 50.',
    values: { ...BALANCED_VALUES },
  },
  {
    key: 'relaxed', name: 'Relaxed Survival', desc: 'A gentler world. More carry weight, slower hunger, sturdier gear and calmer nights.',
    values: { carryWeight: 28, hunger: 28, thirst: 28, stamina: 26, eggHatch: 25, durability: 22, foodSpoilage: 18, playerDamage: 28, enemyDamage: 30, wildAggression: 26, banditAggression: 24, zombieSpawn: 22, nightDanger: 22, resourceYield: 72, resourceRespawn: 72, palWorkSpeed: 72, palHunger: 25, palStamina: 24, palBreedingSpeed: 76, palMutationChance: 68, captureDifficulty: 28, bossDifficulty: 30, xpGain: 74, goldRewards: 74, raidFrequency: 22, palPopulation: 42 },
  },
  {
    key: 'creative', name: 'Creative Building', desc: 'Build without pressure: no hunger, thirst, carry limit, spoilage or durability loss; no raids or zombies; instant eggs.',
    values: { carryWeight: 0, hunger: 0, thirst: 0, stamina: 0, eggHatch: 0, durability: 0, foodSpoilage: 0, playerDamage: 15, enemyDamage: 15, wildAggression: 8, banditAggression: 0, zombieSpawn: 0, nightDanger: 0, resourceYield: 100, resourceRespawn: 100, palWorkSpeed: 100, palHunger: 0, palStamina: 0, palBreedingSpeed: 100, palMutationChance: 85, captureDifficulty: 18, bossDifficulty: 20, xpGain: 100, goldRewards: 100, raidFrequency: 0, palPopulation: 55 },
  },
  { key: 'custom', name: 'Custom World', desc: 'Your own slider values. Tweak any setting freely.', values: {} },
];
export const WORLD_PRESET_BY_KEY: Record<string, WorldPresetDef> = Object.fromEntries(WORLD_PRESETS.map(p => [p.key, p]));

export interface WorldSettings { preset: WorldPresetKey; values: Record<WorldSettingKey, number> }

export function presetWorld(key: WorldPresetKey, prev?: WorldSettings | null): WorldSettings {
  if (key === 'custom') return { preset: 'custom', values: { ...(prev?.values || BALANCED_VALUES) } };
  const p = WORLD_PRESET_BY_KEY[key] || WORLD_PRESET_BY_KEY.balanced;
  const values = { ...BALANCED_VALUES };
  for (const d of WORLD_SETTING_DEFS) if (p.values[d.key] !== undefined) values[d.key] = clampS(p.values[d.key] as number);
  return { preset: p.key, values };
}
export function defaultWorldSettings(preset: WorldPresetKey = 'balanced'): WorldSettings { return presetWorld(preset); }
function clampS(v: number): number { return Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 50))); }

export function normalizeWorldSettings(raw: unknown): WorldSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<WorldSettings>;
  const values = { ...BALANCED_VALUES };
  if (r.values && typeof r.values === 'object') {
    for (const d of WORLD_SETTING_DEFS) {
      const v = (r.values as Record<string, number>)[d.key];
      if (typeof v === 'number' && Number.isFinite(v)) values[d.key] = clampS(v);
    }
  }
  let preset: WorldPresetKey = (['hardcore', 'balanced', 'relaxed', 'creative', 'custom'] as WorldPresetKey[]).includes(r.preset as WorldPresetKey) ? (r.preset as WorldPresetKey) : 'balanced';
  if (!r.values) preset = 'balanced';
  return { preset, values };
}

/** Current value (0-100) of a world setting. */
export function wsVal(st: GameState | null | undefined, key: WorldSettingKey): number {
  const v = st?.settings?.world?.values?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? clampS(v) : 50;
}
export function setWsVal(st: GameState, key: WorldSettingKey, value: number): void {
  if (!st.settings.world) st.settings.world = defaultWorldSettings('balanced');
  st.settings.world.values[key] = clampS(value);
  st.settings.world.preset = 'custom';
}

// ---- setting multiplier helpers (50 = standard 1x) -------------------------
export function sCarryCap(st: GameState): number {
  const w = wsVal(st, 'carryWeight');
  if (w <= 0) return Infinity;
  if (w <= 50) return 170 + (50 - w) * 3.4;      // 50 = 170, 1 = 337
  return Math.max(18, 170 - (w - 50) * 2.6);    // 100 = 40
}
export function sHungerMul(st: GameState): number { const w = wsVal(st, 'hunger'); return w <= 0 ? 0 : w / 50; }
export function sThirstMul(st: GameState): number { const w = wsVal(st, 'thirst'); return w <= 0 ? 0 : w / 50; }
export function sStaminaDrain(st: GameState): number { const w = wsVal(st, 'stamina'); return w <= 0 ? 0 : w / 50; }
export function sStaminaRegen(st: GameState): number { const w = wsVal(st, 'stamina'); return w <= 0 ? 3 : Math.max(0.35, 2 - w / 50); }
export function sEggHatchSec(st: GameState): number { const w = wsVal(st, 'eggHatch'); if (w <= 0) return 0; return 30 * Math.pow(w / 50, 2); }
export function sDurabilityMul(st: GameState): number { const w = wsVal(st, 'durability'); return w <= 0 ? 0 : w / 50; }
export function sPerishableLife(st: GameState, baseSec: number): number {
  const w = wsVal(st, 'foodSpoilage');
  if (w <= 0) return Infinity;
  return baseSec * Math.pow(50 / w, 1.4);
}
export function sPlayerDamageMul(st: GameState): number { return wsVal(st, 'playerDamage') / 50; }
export function sEnemyDamageMul(st: GameState): number { return wsVal(st, 'enemyDamage') / 50; }
export function sWildAggroMul(st: GameState): number { return wsVal(st, 'wildAggression') / 50; }
export function sBanditAggroMul(st: GameState): number { return wsVal(st, 'banditAggression') / 50; }
export function sZombieSpawnMul(st: GameState): number { return wsVal(st, 'zombieSpawn') / 50; }
export function sNightDangerMul(st: GameState): number { return 0.5 + wsVal(st, 'nightDanger') / 100; }
export function sYieldMul(st: GameState): number { return wsVal(st, 'resourceYield') / 50; }
export function sRespawnMul(st: GameState): number { return wsVal(st, 'resourceRespawn') / 50; }
export function sPalWorkMul(st: GameState): number { return wsVal(st, 'palWorkSpeed') / 50; }
export function sPalHungerMul(st: GameState): number { const w = wsVal(st, 'palHunger'); return w <= 0 ? 0 : w / 50; }
export function sPalStaminaDrain(st: GameState): number { const w = wsVal(st, 'palStamina'); return w <= 0 ? 0 : w / 50; }
export function sPalStaminaRegen(st: GameState): number { const w = wsVal(st, 'palStamina'); return w <= 0 ? 3 : Math.max(0.35, 2 - w / 50); }
export function sBreedingMul(st: GameState): number { return wsVal(st, 'palBreedingSpeed') / 50; }
export function sMutationMul(st: GameState): number { const w = wsVal(st, 'palMutationChance'); return w <= 50 ? w / 50 : 1 + ((w - 50) / 50) * 4; }
export function sCaptureMul(st: GameState): number { const w = wsVal(st, 'captureDifficulty'); return w <= 50 ? 1 + ((50 - w) / 50) * 0.7 : 1 - ((w - 50) / 50) * 0.65; }
export function sBossMul(st: GameState): number { return 0.5 + wsVal(st, 'bossDifficulty') / 100; }
export function sXpMul(st: GameState): number { return wsVal(st, 'xpGain') / 50; }
export function sGoldMul(st: GameState): number { return wsVal(st, 'goldRewards') / 50; }
export function sRaidMul(st: GameState): number { return wsVal(st, 'raidFrequency') / 50; }
export function sPopMul(st: GameState): number { const w = wsVal(st, 'palPopulation'); return w <= 0 ? 0 : 0.5 + w / 100; }

// ---------------------------------------------------------------------------
// Item weight & perishables
// ---------------------------------------------------------------------------
export function itemWeight(id: string): number {
  if (id === 'gold_coin') return 0;
  if (id.startsWith('jewel_')) return 0.4;
  if (id.startsWith('polished_')) return 0.5;
  if (id === 'gold_bar' || id.startsWith('crushed_')) return 1.8;
  if (id === 'recruit_net' || id === 'master_net') return 1.5;
  if (/(_plate|_beam|_pipe|_component|_flooring|_wall|_roofing|_stairs|_fence|_gate|_door|_platform|_foundation|_decorative|_slab)$/.test(id)) return 1.6;
  if (id.startsWith('saddle_') || id.endsWith('_saddle') || id === 'fast_harness') return 2.5;
  if (['pickaxe', 'axe', 'sword', 'hammer', 'shovel', 'bow', 'crossbow'].some(k => id.endsWith('_' + k)) || id === 'bow' || id === 'crossbow') return 3;
  if (id === 'wooden_hammer' || id === 'iron_hammer' || id === 'crossbow') return 4;
  if (id.endsWith('_armor')) return 7;
  if (id.endsWith('_shard') || id === 'pal_essence') return 0.2;
  if (id === 'monster_core' || id === 'legendary_ore') return 1.5;
  if (['diamond', 'emerald', 'ruby', 'sapphire', 'amethyst', 'ancient_crystal', 'gold_coin'].includes(id)) return 0.5;
  if (id.endsWith('_ingot') || id === 'pal_alloy' || id === 'glass') return 1.5;
  if (id.endsWith('_ore') || id === 'coal' || id === 'charcoal') return 2;
  if (id.endsWith('_log') || id === 'wood' || id === 'planks' || id === 'stone' || id === 'dirt' || id === 'sand' || id === 'gravel' || id === 'clay' || id === 'snow' || id === 'ice' || id === 'obsidian' || id === 'magma') return 2;
  if (id.endsWith('_block') || id === 'concrete' || id === 'stone_bricks' || id === 'bricks') return 2.2;
  if (id.endsWith('_sphere')) return 0.4;
  return 0.3;
}
export function inventoryWeight(inv: Record<string, number>): number {
  let w = 0;
  for (const [id, n] of Object.entries(inv)) if (n > 0) w += itemWeight(id) * n;
  return Math.round(w * 10) / 10;
}

/** Base seconds before spoiling at the standard (50) food depletion setting. */
export const PERISHABLE: Record<string, number> = {
  berries: 900, tomato: 600, lettuce: 420, potato: 1200, vegetables: 700, mushroom: 700,
  meat: 480, cooked_meat: 1200, wheat: 2400, healing_herb: 1800, medicinal_flower: 1800,
};
export function isPerishable(id: string): boolean { return PERISHABLE[id] !== undefined; }
/** Sets/refreshes the spoil timer for a perishable stack in a store. 0 setting freezes spoilage. */
export function markPerishable(st: GameState, store: Record<string, number>, id: string, timers: Record<string, number> | undefined, worldTime: number): void {
  if (!isPerishable(id) || !timers) return;
  if (wsVal(st, 'foodSpoilage') <= 0) { delete timers[id]; return; }
  if ((store[id] || 0) > 0 && timers[id] === undefined) timers[id] = worldTime + sPerishableLife(st, PERISHABLE[id]);
}

// ---------------------------------------------------------------------------
// Crops (wheat is the breeding food; Pals with Planting/Farming/Watering tend them)
// ---------------------------------------------------------------------------
export interface CropDef { key: string; item: string; name: string; count: number; seedBonus?: number; icon: [string, string]; desc: string }
export const FARM_CROPS: CropDef[] = [
  { key: 'wheat', item: 'wheat', name: 'Wheat', count: 5, seedBonus: 2, icon: ['#d9b24b', '#f7e39a'], desc: 'Breeding food. Pals eat it to breed, and it can be cooked.' },
  { key: 'berries', item: 'berries', name: 'Berries', count: 4, seedBonus: 1, icon: ['#d83a55', '#58b44a'], desc: 'Juicy food that restores hunger and a little health.' },
  { key: 'tomato', item: 'tomato', name: 'Tomatoes', count: 4, seedBonus: 1, icon: ['#e0422f', '#ff9a6a'], desc: 'Fresh tomatoes. Eat raw or cook them.' },
  { key: 'lettuce', item: 'lettuce', name: 'Lettuce', count: 4, seedBonus: 1, icon: ['#67c857', '#d4f59a'], desc: 'Crisp lettuce leaves. A light, thirst-quenching snack.' },
  { key: 'potato', item: 'potato', name: 'Potatoes', count: 4, seedBonus: 1, icon: ['#b98a4e', '#f0d29a'], desc: 'Hearty potatoes that fill the belly.' },
  { key: 'healing_herb', item: 'healing_herb', name: 'Healing Herbs', count: 3, seedBonus: 1, icon: ['#43c66d', '#d5ffd8'], desc: 'Medicinal herbs for medicine and bandages.' },
  { key: 'medicinal_flower', item: 'medicinal_flower', name: 'Medicinal Flowers', count: 2, seedBonus: 1, icon: ['#f08bbe', '#fff0a8'], desc: 'Flowers used in Pal medicine.' },
  { key: 'vegetables', item: 'vegetables', name: 'Vegetables', count: 3, seedBonus: 1, icon: ['#ef8a3c', '#8ad35a'], desc: 'Mixed vegetables for cooking.' },
  { key: 'cotton', item: 'cotton', name: 'Cotton', count: 3, seedBonus: 1, icon: ['#f2f3ee', '#c9e7cb'], desc: 'Soft cotton for cloth and saddles.' },
];

// ---------------------------------------------------------------------------
// Mount gear / saddles
// ---------------------------------------------------------------------------
export interface SaddleDef {
  item: string; name: string; kind: MountKind | 'any'; tier: number; speed: number; stamina: number;
  minTier: number; needElements?: number; needHybrid?: boolean; desc: string;
}
export const SADDLES: SaddleDef[] = [
  { item: 'basic_saddle', name: 'Basic Saddle', kind: 'land', tier: 1, speed: 1.0, stamina: 1.0, minTier: 1, desc: 'A simple leather saddle for land mounts.' },
  { item: 'fast_harness', name: 'Fast Riding Harness', kind: 'land', tier: 1, speed: 1.28, stamina: 0.92, minTier: 1, desc: 'A light racing harness. Land mounts run 28% faster.' },
  { item: 'reinforced_saddle', name: 'Reinforced Saddle', kind: 'land', tier: 2, speed: 1.08, stamina: 1.18, minTier: 2, desc: 'A sturdy saddle for stronger land mounts. Better speed and stamina.' },
  { item: 'heavy_saddle', name: 'Heavy Saddle', kind: 'land', tier: 3, speed: 0.98, stamina: 1.35, minTier: 3, desc: 'Armoured combat saddle for the strongest land mounts.' },
  { item: 'water_saddle', name: 'Water Saddle', kind: 'water', tier: 1, speed: 1.1, stamina: 1.1, minTier: 1, desc: 'A floating harness so water Pals can carry you across rivers, lakes and oceans.' },
  { item: 'flying_saddle', name: 'Flying Saddle', kind: 'flying', tier: 1, speed: 1.1, stamina: 1.05, minTier: 1, desc: 'A sky saddle. Flying Pals can take off, climb, sprint and land while you ride.' },
  { item: 'elemental_saddle', name: 'Advanced Elemental Saddle', kind: 'any', tier: 4, speed: 1.22, stamina: 1.25, minTier: 1, needElements: 2, desc: 'Fits any mount with two or more elements. Fast and efficient.' },
  { item: 'hybrid_saddle', name: 'Hybrid Mount Equipment', kind: 'any', tier: 5, speed: 1.35, stamina: 1.45, minTier: 1, needHybrid: true, desc: 'Special equipment for bred hybrids. Best speed and stamina.' },
];
export const SADDLE_BY_ITEM: Record<string, SaddleDef> = Object.fromEntries(SADDLES.map(s => [s.item, s]));
export const SADDLE_BY_NAME: Record<string, SaddleDef> = Object.fromEntries(SADDLES.map(s => [s.name, s]));
export function saddleForItem(item: string): SaddleDef | undefined { return SADDLE_BY_ITEM[item] || SADDLE_BY_NAME[item]; }
export function saddleFits(sp: { mounts: MountKind[]; mountTier: number; elements: unknown[]; hybrid?: boolean }, sd: SaddleDef, kind?: MountKind): boolean {
  const mk = kind || (sd.kind === 'any' ? undefined : sd.kind);
  if (sd.kind !== 'any' && mk && sd.kind !== mk) return false; // land saddles cannot ride flying or water mounts
  if (mk) { if (!sp.mounts.includes(mk)) return false; }
  else if (!sp.mounts.length) return false;
  if ((sp.mountTier || 1) < sd.minTier) return false;
  if (sd.needElements && sp.elements.length < sd.needElements) return false;
  if (sd.needHybrid && !sp.hybrid) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Technology tree
// ---------------------------------------------------------------------------
export type TechCategory = 'survival' | 'pal' | 'gear' | 'breeding' | 'production' | 'combat' | 'economy';
export const TECH_CATEGORIES: { key: TechCategory; name: string; desc: string; color: string }[] = [
  { key: 'survival', name: 'Survival', desc: 'Tools, shelter, cooking and smelting.', color: '#ffb86b' },
  { key: 'pal', name: 'Pal Management', desc: 'Palbox, care, automation and storage.', color: '#67d9ff' },
  { key: 'gear', name: 'Pal Gear', desc: 'Pal equipment bench, saddles and riding gear.', color: '#ffd36a' },
  { key: 'breeding', name: 'Breeding', desc: 'Breeding facilities, incubation, genetics and mutations.', color: '#ff8ac4' },
  { key: 'production', name: 'Base Production', desc: 'Logging, quarries, mines, industry and logistics.', color: '#8fe08b' },
  { key: 'combat', name: 'Combat', desc: 'Weapons, armor, elemental gear and defenses.', color: '#ff7a6a' },
  { key: 'economy', name: 'Economy & Industry', desc: 'Wood, stone and metal processing, gold, gems, jewelry, recruitment and trade.', color: '#ffd24a' },
];
export interface TechDef {
  id: string; name: string; category: TechCategory; tier: number; cost: number; research: number;
  requires: string[]; materials: Cost[]; desc: string;
  unlocks: { structures?: string[]; recipes?: string[]; flags?: string[] };
  starter?: boolean;
}
const T = (id: string, name: string, category: TechCategory, tier: number, cost: number, research: number, requires: string[], materials: Cost[], desc: string, unlocks: TechDef['unlocks'], starter = false): TechDef =>
  ({ id, name, category, tier, cost, research, requires, materials, desc, unlocks, starter });

export const TECH_LIST: TechDef[] = [
  // ---- SURVIVAL ----
  T('basic_tools', 'Basic Tools & Shelter', 'survival', 1, 0, 0, [], [], 'Starter knowledge: workbench, campfire, bed, storage chest, wooden tools and weapons, cloth and basic spheres.',
    { structures: ['workbench', 'campfire', 'bed', 'storage_chest'], recipes: ['planks', 'basic_sphere', 'bandage', 'wooden_pickaxe', 'wooden_axe', 'wooden_shovel', 'wooden_sword', 'cloth', 'bandage_wb'] }, true),
  T('stone_crafting', 'Stone Crafting', 'survival', 1, 1, 5, ['basic_tools'], [], 'Stone cutter, stone tools and weapons, cut stone bricks, clay bricks, marble and concrete.',
    { structures: ['stone_cutter'], recipes: ['stone_pickaxe', 'stone_axe', 'stone_shovel', 'stone_sword', 'stone_hammer', 'stone_bricks', 'bricks', 'marble_polish', 'concrete'] }),
  T('cooking', 'Campfire Cooking', 'survival', 1, 1, 5, ['basic_tools'], [{ item: 'stone', count: 4 }, { item: 'fiber', count: 4 }], 'Cooking station, preservation cooler and cooked meals.',
    { structures: ['cooking_station', 'cooler'], recipes: ['cook_meat', 'cook_berries', 'cook_veg'] }),
  T('metalworking', 'Metalworking', 'survival', 2, 2, 9, ['stone_crafting'], [{ item: 'stone', count: 12 }, { item: 'copper_ingot', count: 2 }, { item: 'planks', count: 6 }], 'Furnace, anvil, chemistry and medicine stations. Smelt copper, iron, silver, gold and platinum; forge copper and iron gear.',
    { structures: ['furnace', 'anvil', 'chemistry_station', 'medicine_station'], recipes: ['charcoal', 'copper_ingot', 'iron_ingot', 'silver_ingot', 'gold_ingot', 'platinum_ingot', 'glass', 'metal_block', 'copper_pickaxe', 'copper_axe', 'copper_shovel', 'copper_hammer', 'copper_sword', 'iron_pickaxe', 'iron_axe', 'iron_shovel', 'iron_sword', 'crossbow', 'medicine', 'bandage_med', 'refine_fire', 'refine_water', 'refine_electric', 'refine_earth'] }),
  T('advanced_smelting', 'Advanced Furnaces', 'survival', 3, 3, 14, ['metalworking'], [{ item: 'iron_ingot', count: 6 }, { item: 'copper_ingot', count: 4 }, { item: 'stone', count: 10 }], 'Advanced smelter for steel, Pal Alloy and alloy blocks.',
    { structures: ['smelter'], recipes: ['steel_ingot', 'pal_alloy', 'alloy_block'] }),
  T('torch_lighting', 'Shelter Lighting', 'survival', 1, 1, 4, ['basic_tools'], [{ item: 'fiber', count: 3 }], 'Standing torches to light your shelter and dark caves.',
    { structures: ['torch'] }),

  // ---- PAL MANAGEMENT ----
  T('pal_management', 'Pal Management', 'pal', 1, 0, 0, [], [], 'Starter knowledge: Palbox, Pal beds and Feed Box. Catch and deploy Pals.',
    { structures: ['palbox', 'bed', 'feed_box'] }, true),
  T('agriculture', 'Crop Farming', 'pal', 1, 0, 0, [], [], 'Starter knowledge: Farm Plots and seed crafting. Grow wheat for breeding and other crops. Pals with Planting, Farming or Watering tend plots.',
    { structures: ['farm_plot'], recipes: ['seeds_from_berries', 'seeds_from_wheat'] }, true),
  T('pal_care', 'Pal Care', 'pal', 1, 1, 6, ['pal_management'], [{ item: 'fiber', count: 4 }, { item: 'healing_herb', count: 2 }], 'Pal Healing Station and Training Dummy to keep your workers healthy and strong.',
    { structures: ['healing_station', 'training_station'] }),
  T('pal_automation', 'Pal Work Automation', 'pal', 2, 2, 9, ['pal_management'], [{ item: 'planks', count: 8 }, { item: 'stone', count: 6 }], 'Logging station, mining station, sawmill and Pal generator for automatic production.',
    { structures: ['logging_station', 'mining_station', 'sawmill', 'generator'], recipes: ['saw_planks'] }),
  T('pal_storage', 'Advanced Pal Storage', 'pal', 3, 2, 12, ['pal_automation'], [{ item: 'planks', count: 12 }, { item: 'iron_ingot', count: 3 }], 'Warehouse: more base storage and a production bonus.',
    { structures: ['warehouse'] }),

  // ---- PAL GEAR ----
  T('pal_gear_bench', 'Pal Equipment Bench', 'gear', 1, 2, 8, ['pal_management', 'metalworking'], [{ item: 'copper_ingot', count: 3 }, { item: 'pal_essence', count: 1 }, { item: 'planks', count: 6 }], 'Pal Gear Workbench: Improved and Advanced Pal Spheres and Pal Alloy Armor.',
    { structures: ['pal_gear'], recipes: ['improved_sphere', 'advanced_sphere', 'pal_alloy_armor'] }),
  T('basic_saddles', 'Basic Saddles', 'gear', 1, 2, 5, ['pal_management'], [{ item: 'hide', count: 2 }, { item: 'fiber', count: 4 }, { item: 'cloth', count: 1 }], 'Basic Saddle and Fast Riding Harness. Ride compatible land Pals with F.',
    { recipes: ['saddle_basic', 'saddle_fast'] }),
  T('riding_harness', 'Riding Harnesses', 'gear', 2, 2, 10, ['basic_saddles'], [{ item: 'iron_ingot', count: 3 }, { item: 'cloth', count: 2 }], 'Reinforced Saddle and Heavy Saddle for stronger land mounts.',
    { recipes: ['saddle_reinforced', 'saddle_heavy'] }),
  T('water_saddles', 'Water Saddles', 'gear', 2, 2, 10, ['basic_saddles'], [{ item: 'scale', count: 3 }, { item: 'cloth', count: 2 }, { item: 'water_shard', count: 2 }], 'Water Saddle: swim across rivers, lakes and oceans on water Pals.',
    { recipes: ['saddle_water'] }),
  T('flying_saddles', 'Flying Saddles', 'gear', 3, 3, 14, ['riding_harness'], [{ item: 'feather', count: 5 }, { item: 'flying_shard', count: 2 }], 'Flying Saddle: take off, fly, sprint and land on flying Pals.',
    { recipes: ['saddle_flying'] }),
  T('elemental_gear', 'Elemental Pal Equipment', 'gear', 4, 4, 18, ['pal_gear_bench', 'flying_saddles'], [{ item: 'pal_alloy', count: 2 }, { item: 'elemental_organ', count: 1 }], 'Advanced Elemental Saddle for dual-element mounts.',
    { recipes: ['saddle_elemental'], flags: ['elemental_gear'] }),

  // ---- BREEDING ----
  T('breeding_pen', 'Breeding Pen', 'breeding', 1, 2, 8, ['agriculture'], [{ item: 'planks', count: 8 }, { item: 'fiber', count: 6 }, { item: 'wheat', count: 2 }], 'Build a Basic Breeding Pen (plus the classic Breeding Facility and Incubator). Assign two Pals, feed them wheat and collect eggs.',
    { structures: ['breeding_pen', 'breeding_facility', 'incubator'] }),
  T('egg_incubation', 'Egg Incubation Facility', 'breeding', 2, 2, 10, ['breeding_pen'], [{ item: 'glass', count: 4 }, { item: 'iron_ingot', count: 2 }, { item: 'cloth', count: 2 }], 'Egg Incubation Facility: faster, larger incubation and automatic hatching at instant-hatch settings.',
    { structures: ['incubation_facility'] }),
  T('breeding_farm', 'Advanced Breeding Farm', 'breeding', 2, 3, 12, ['egg_incubation'], [{ item: 'planks', count: 14 }, { item: 'iron_ingot', count: 3 }, { item: 'wheat', count: 4 }], 'Advanced Breeding Farm: faster breeding cycles and a stronger hybrid quality bonus.',
    { structures: ['breeding_farm'] }),
  T('hybrid_genetics', 'Hybrid Genetics Laboratory', 'breeding', 3, 3, 16, ['breeding_farm'], [{ item: 'glass', count: 6 }, { item: 'ancient_crystal', count: 2 }, { item: 'pal_essence', count: 2 }], 'Genetics Laboratory: faster hybrid breeding and higher mutation chance.',
    { structures: ['genetics_lab'] }),
  T('mutation_research', 'Genetic Mutation Chamber', 'breeding', 4, 4, 20, ['hybrid_genetics'], [{ item: 'amethyst', count: 4 }, { item: 'pal_alloy', count: 1 }, { item: 'elemental_organ', count: 1 }], 'Mutation Chamber: fastest common breeding with the best mutation bonus.',
    { structures: ['mutation_chamber'] }),
  T('elite_hybrid_breeding', 'Elite Hybrid Breeding Center', 'breeding', 5, 5, 26, ['mutation_research'], [{ item: 'pal_alloy', count: 3 }, { item: 'monster_core', count: 1 }, { item: 'ancient_crystal', count: 4 }], 'Elite Breeding Center for generation 3+ hybrids with the highest mutation chance, and the Hybrid Mount Equipment recipe.',
    { structures: ['elite_breeding_center'], recipes: ['saddle_hybrid'] }),

  // ---- BASE PRODUCTION ----
  T('logging_camp', 'Logging Camp', 'production', 1, 1, 6, ['basic_tools'], [{ item: 'planks', count: 4 }, { item: 'stone', count: 4 }], 'Wood Logging Camp for timber production inside your base.',
    { structures: ['wood_logging_camp'] }),
  T('stone_quarry', 'Stone Quarry', 'production', 1, 1, 6, ['stone_crafting'], [{ item: 'stone', count: 8 }, { item: 'planks', count: 4 }], 'Stone Quarry for surface stone, gravel and limestone.',
    { structures: ['stone_quarry'] }),
  T('ore_mines', 'Ore Mines', 'production', 2, 2, 10, ['stone_crafting'], [{ item: 'stone', count: 12 }, { item: 'planks', count: 8 }], 'Coal, Copper and Iron mines that sit within 7 blocks of a matching deposit.',
    { structures: ['coal_mine', 'copper_mine', 'iron_mine'] }),
  T('deep_mining', 'Deep Mining', 'production', 3, 3, 16, ['ore_mines'], [{ item: 'iron_ingot', count: 6 }, { item: 'steel_ingot', count: 2 }], 'Silver, Gold, Crystal and Rare Mineral mines.',
    { structures: ['silver_mine', 'gold_mine', 'crystal_mine', 'rare_mineral_mine'] }),
  T('industrial_workshop', 'Industrial Workshop', 'production', 4, 3, 18, ['advanced_smelting'], [{ item: 'iron_ingot', count: 8 }, { item: 'steel_ingot', count: 2 }, { item: 'pal_essence', count: 2 }], 'Industrial Assembler and elite and legendary sphere and crystal gear recipes.',
    { structures: ['assembler'], recipes: ['elite_sphere', 'legendary_sphere', 'crystal_pickaxe', 'crystal_axe', 'crystal_shovel', 'crystal_hammer', 'crystal_sword', 'starlight_sword'] }),
  T('resource_transport', 'Resource Transportation', 'production', 3, 2, 12, ['ore_mines'], [{ item: 'planks', count: 8 }, { item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 2 }], 'Haul Cart Tracks that speed up nearby mines and expand their storage.',
    { structures: ['haul_track'] }),
  T('automated_storage', 'Automated Storage', 'production', 3, 2, 12, ['pal_automation', 'logging_camp'], [{ item: 'planks', count: 12 }, { item: 'stone', count: 10 }, { item: 'iron_ingot', count: 2 }], 'Warehouse storage with automatic hauling bonuses.',
    { structures: ['warehouse'], flags: ['auto_storage'] }),
  T('expedition_engineering', 'Expedition Engineering', 'production', 4, 3, 16, ['industrial_workshop'], [{ item: 'stone_bricks', count: 12 }, { item: 'ancient_crystal', count: 4 }, { item: 'gold_ingot', count: 3 }], 'Expedition Portal to start dungeon runs from your base.',
    { structures: ['expedition_portal'] }),

  // ---- COMBAT ----
  T('weapon_smithing', 'Weapon Crafting Bench', 'combat', 1, 1, 6, ['basic_tools'], [{ item: 'planks', count: 4 }, { item: 'fiber', count: 4 }], 'Hunting bow, arrows and hammers.',
    { recipes: ['wooden_hammer', 'bow', 'arrows'] }),
  T('armor_crafting', 'Armor Crafting', 'combat', 2, 2, 10, ['metalworking'], [{ item: 'hide', count: 3 }, { item: 'cloth', count: 2 }], 'Hide Armor and Iron Armor recipes.',
    { recipes: ['hide_armor', 'iron_armor'] }),
  T('advanced_weapon_upgrades', 'Advanced Weapon Upgrades', 'combat', 3, 3, 14, ['weapon_smithing', 'metalworking'], [{ item: 'steel_ingot', count: 2 }, { item: 'iron_ingot', count: 4 }], 'Steel pickaxe, axe, shovel, hammer and sword, Iron Hammer and bulk steel recipes.',
    { recipes: ['iron_hammer', 'steel_pickaxe', 'steel_axe', 'steel_shovel', 'steel_hammer', 'steel_sword', 'steel_ingot_bulk', 'charcoal_bulk'] }),
  T('elemental_weapons', 'Elemental Weapons', 'combat', 4, 3, 16, ['pal_gear_bench', 'advanced_smelting'], [{ item: 'elemental_organ', count: 1 }, { item: 'ancient_crystal', count: 2 }], 'Refine dark, ice and flying shards for elemental equipment.',
    { recipes: ['refine_dark', 'refine_ice', 'refine_flying'], flags: ['elemental_weapons'] }),
  T('pal_combat_training', 'Pal Combat Training', 'combat', 2, 2, 10, ['pal_care'], [{ item: 'hide', count: 2 }, { item: 'fiber', count: 4 }, { item: 'stone', count: 4 }], 'All your Pals deal +12% damage and gain training XP faster.',
    { flags: ['pal_combat_training'] }),
  T('advanced_defenses', 'Advanced Defensive Structures', 'combat', 2, 2, 10, ['stone_crafting'], [{ item: 'stone', count: 10 }, { item: 'iron_ingot', count: 2 }], 'Pal Defense Turret, Spike Trap and Watchtower.',
    { structures: ['turret', 'spike_trap', 'watchtower'] }),

  // ---- ECONOMY & INDUSTRY ----
  T('woodworking', 'Wood Workshop', 'economy', 1, 1, 6, ['basic_tools'], [{ item: 'anywood', count: 6 }, { item: 'fiber', count: 4 }], 'Wood Workshop and every wood recipe: planks, beams, poles, flooring, walls, roofing, stairs, fences, gates, doors, furniture, chests, platforms, foundations and blocks for all six wood types. Also unlocks wood building pieces and the Woodland Cottage Kit.',
    { structures: ['wood_workshop', 'prefab_cottage', ...WOOD_STRUCT_IDS], recipes: [...WOOD_RECIPE_IDS] }),
  T('masonry', 'Masonry & Concrete', 'economy', 1, 2, 8, ['stone_crafting'], [{ item: 'stone', count: 10 }, { item: 'clay', count: 4 }], 'Masonry Station and Concrete Mixer. Process stone into cobblestone, smooth stone, bricks, concrete, marble and slate, then craft slabs, stairs, walls, pillars, flooring, foundations, fences and decorative masonry.',
    { structures: ['masonry_station', 'concrete_mixer', ...STONE_STRUCT_IDS], recipes: [...STONE_RECIPE_IDS] }),
  T('metallurgy', 'Ore Crusher & Foundry', 'economy', 2, 2, 10, ['metalworking'], [{ item: 'iron_ingot', count: 6 }, { item: 'stone_bricks', count: 8 }], 'Ore Crusher, Foundry and Metalworking Bench. Crush ore, smelt richer ingot batches, and manufacture every metal into plates, beams, pipes, blocks, floors, walls, fences, doors, roofing, furniture, containers and components. Also unlocks the Stone Watchtower Kit.',
    { structures: ['ore_crusher', 'foundry', 'metalworking_bench', 'prefab_tower', ...METAL_STRUCT_IDS], recipes: [...METAL_RECIPE_IDS] }),
  T('minting', 'Minting & Goldworking', 'economy', 2, 2, 9, ['metallurgy'], [{ item: 'gold_ingot', count: 1 }, { item: 'stone_bricks', count: 6 }, { item: 'iron_ingot', count: 4 }], 'Minting Bench, Golden Monument and goldworking recipes: mint gold ingots and bars into gold coins, cast gold bars at the Foundry, and craft solid gold blocks, floors, walls, pillars, doors, furniture and luxury building pieces.',
    { structures: ['mint', 'luxury_monument', ...GOLD_STRUCT_IDS], recipes: [...GOLD_RECIPE_IDS] }),
  T('gemcraft', 'Gemstone Polishing', 'economy', 2, 2, 11, ['metalworking'], [{ item: 'iron_ingot', count: 4 }, { item: 'copper_ingot', count: 4 }, { item: 'glass', count: 2 }], 'Gemstone Polishing Bench. Cut rough rubies, sapphires, diamonds and emeralds into polished gemstones, then refine them into Basic, Fine, Rare, Mastercrafted and Legendary grades worth far more gold.',
    { structures: ['gem_polisher'], recipes: [...GEM_RECIPE_IDS] }),
  T('jewelry', 'Jewelry Crafting', 'economy', 3, 3, 15, ['gemcraft', 'minting'], [{ item: 'gold_ingot', count: 2 }, { item: 'iron_ingot', count: 4 }, { item: 'glass', count: 2 }], 'Jewelry Crafting Bench and Basic and Fine jewelry: gold rings, gemstone rings, necklaces, bracelets, earrings, crowns and luxury sets.',
    { structures: ['jewelry_bench'], recipes: JEWELRY_RECIPE_IDS.filter(id => !JEWELRY_MASTER_RECIPE_IDS.includes(id)) }),
  T('master_jewelry', 'Mastercrafted Jewelry', 'economy', 4, 4, 22, ['jewelry'], [{ item: 'gold_ingot', count: 6 }, { item: 'ruby', count: 2 }, { item: 'pal_alloy', count: 1 }], 'Rare, Mastercrafted and Legendary jewelry recipes. Combine higher-grade polished gemstones with precious metals for the most valuable luxury goods in the Wildlands.',
    { recipes: [...JEWELRY_MASTER_RECIPE_IDS] }),
  T('human_resources', 'Human Recruitment', 'economy', 1, 2, 9, ['pal_management'], [{ item: 'cloth', count: 4 }, { item: 'fiber', count: 8 }, { item: 'iron_ingot', count: 2 }], 'Recruitment Station, Recruit Net and Master Recruit Net. Capture human NPCs and bring them to your base as persistent workers with their own skills, jobs, needs and equipment.',
    { structures: ['recruitment_station'], recipes: [...CAPTURE_RECIPE_IDS] }),
  T('commerce', 'Base Marketplace & Trade Routes', 'economy', 2, 2, 10, ['human_resources', 'basic_tools'], [{ item: 'planks', count: 10 }, { item: 'stone_bricks', count: 6 }, { item: 'gold_ingot', count: 1 }], 'Market Stall and Trade Route Post. Stock goods, assign human merchants to sell them for gold, and open trade routes to discovered towns for higher prices and village reputation.',
    { structures: ['market_stall', 'trade_post'] }),
];

export const TECH_DEFS: Record<string, TechDef> = Object.fromEntries(TECH_LIST.map(t => [t.id, t]));
const STRUCTURE_TECH: Record<string, string> = {};
const RECIPE_TECH: Record<string, string> = {};
for (const t of TECH_LIST) {
  for (const s of t.unlocks.structures || []) if (!STRUCTURE_TECH[s]) STRUCTURE_TECH[s] = t.id;
  for (const r of t.unlocks.recipes || []) if (!RECIPE_TECH[r]) RECIPE_TECH[r] = t.id;
}
export function techForStructure(type: string): string | undefined { return STRUCTURE_TECH[type]; }
export function techForRecipe(recipeId: string): string | undefined { return RECIPE_TECH[recipeId]; }
export const RECIPE_TECH_IDS: string[] = Object.keys(RECIPE_TECH);
const ITEM_RECIPE_ALIAS: Record<string, string> = {
  basic_saddle: 'saddle_basic', fast_harness: 'saddle_fast', reinforced_saddle: 'saddle_reinforced', heavy_saddle: 'saddle_heavy',
  water_saddle: 'saddle_water', flying_saddle: 'saddle_flying', elemental_saddle: 'saddle_elemental', hybrid_saddle: 'saddle_hybrid',
  cloth: 'cloth', bandage: 'bandage', improved_sphere: 'improved_sphere', advanced_sphere: 'advanced_sphere', pal_alloy_armor: 'pal_alloy_armor',
};
/** Tech that gates an item (used to keep old saves working after migration). */
export function techForItem(itemId: string): string | undefined {
  return RECIPE_TECH[ITEM_RECIPE_ALIAS[itemId] || itemId] || RECIPE_TECH[itemId + '_' + ''] || undefined;
}
export function starterTechIds(): string[] { return TECH_LIST.filter(t => t.starter).map(t => t.id); }
export function techUnlocked(st: GameState | null | undefined, id: string): boolean {
  if (!st) return false;
  if (st.tech?.includes(id)) return true;
  return !!TECH_DEFS[id]?.starter;
}
/** Tech that must be researched before this structure can be placed, or null when available. */
export function structureTechLock(st: GameState | null | undefined, type: string): TechDef | null {
  if (!st) return null;
  const tid = STRUCTURE_TECH[type];
  if (!tid || techUnlocked(st, tid)) return null;
  return TECH_DEFS[tid] || null;
}
export function recipeTechLock(st: GameState | null | undefined, recipeId: string): TechDef | null {
  if (!st) return null;
  const tid = RECIPE_TECH[recipeId];
  if (!tid || techUnlocked(st, tid)) return null;
  return TECH_DEFS[tid] || null;
}
/** Rewards retroactive tech unlocks for old saves that already own structures / crafted items. */
export function retroactiveTechs(st: GameState): string[] {
  const out: string[] = [];
  const add = (tid: string | undefined) => { if (tid && TECH_DEFS[tid] && !out.includes(tid)) out.push(tid); };
  for (const s of st.structures || []) add(techForStructure(s.type));
  const owned = new Set<string>([...(st.placed || [])]);
  for (const s of st.structures || []) if (s.type === 'loot_cache') continue;
  void owned;
  return out;
}

// Breeding facilities
export interface BreedFacilityDef { type: string; name: string; tier: number; seconds: number; mutationBonus: number; desc: string }
export const BREED_FACILITIES: Record<string, BreedFacilityDef> = {
  breeding_facility: { type: 'breeding_facility', name: 'Breeding Facility', tier: 1, seconds: 45, mutationBonus: 0, desc: 'Classic breeding facility. Needs wheat and an incubator.' },
  breeding_pen: { type: 'breeding_pen', name: 'Basic Breeding Pen', tier: 1, seconds: 45, mutationBonus: 0, desc: 'A fenced pen for two Pals. Produces a hybrid egg.' },
  breeding_farm: { type: 'breeding_farm', name: 'Advanced Breeding Farm', tier: 2, seconds: 30, mutationBonus: 0.02, desc: 'Faster cycles with better food troughs.' },
  genetics_lab: { type: 'genetics_lab', name: 'Hybrid Genetics Laboratory', tier: 3, seconds: 22, mutationBonus: 0.04, desc: 'Spliced breeding with a higher mutation chance.' },
  mutation_chamber: { type: 'mutation_chamber', name: 'Genetic Mutation Chamber', tier: 4, seconds: 16, mutationBonus: 0.07, desc: 'Radiant chamber that speeds up breeding and mutations.' },
  elite_breeding_center: { type: 'elite_breeding_center', name: 'Elite Breeding Center', tier: 5, seconds: 11, mutationBonus: 0.1, desc: 'Elite facility. Best speed, bonus and hybrid quality for gen 3+.' },
};
export const BREED_FACILITY_TYPES = Object.keys(BREED_FACILITIES);
export const INCUBATOR_TYPES = ['incubator', 'incubation_facility'];
export const MAX_EGGS_PER_BASE = 12;
export const BREED_FOOD_ITEM = 'wheat';
export const BREED_FOOD_COST = 2;
