// ---------------------------------------------------------------------------
// Follow-up gameplay expansion data: seasons, village reputation, quests,
// trader orders & market shifts, Pal egg moves/Alpha skills, blueprints,
// dungeons, tutorial and late-game utility helpers.
// ---------------------------------------------------------------------------
import { DAY_LENGTH, ITEMS, itemName, countLogs } from './data';
import { itemValue, traderAccepts, type TraderKind } from './social';
import { hashString } from './core/rng';
import type { Element, GameState, PalInstance, QuestState, TraderOrder } from './types';

// ---- Seasons -----------------------------------------------------------------
export interface SeasonDef {
  key: 'spring' | 'summer' | 'autumn' | 'winter';
  name: string; color: string; desc: string;
  crop: number; ore: number; element: Element;
}
export const SEASON_DAYS = 3;
export const SEASONS: SeasonDef[] = [
  { key: 'spring', name: 'Spring', color: '#69e08f', crop: 1.2, ore: 1.1, element: 'grass', desc: 'Crops grow +20%. Spring rain waters farms, and depleted mines slowly refill.' },
  { key: 'summer', name: 'Summer', color: '#ffb347', crop: 1.05, ore: 1.0, element: 'fire', desc: 'Long warm days. Fire and Electric Pals are common.' },
  { key: 'autumn', name: 'Autumn', color: '#e0a34d', crop: 1.15, ore: 1.05, element: 'earth', desc: 'Harvest season: crops +15%, and Earth Pals are common.' },
  { key: 'winter', name: 'Winter', color: '#9fe0ff', crop: 0.65, ore: 0.95, element: 'ice', desc: 'Cold slows crops. Ice Pals are common and ore output drops slightly.' },
];
export function seasonIndexOf(worldTime: number): number {
  return Math.floor(Math.floor(worldTime / DAY_LENGTH) / SEASON_DAYS) % SEASONS.length;
}
export function seasonOf(worldTime: number): SeasonDef { return SEASONS[seasonIndexOf(worldTime)]; }
export function seasonDayOf(worldTime: number): number {
  return (Math.floor(worldTime / DAY_LENGTH) % SEASON_DAYS) + 1;
}

// ---- Village reputation --------------------------------------------------------
export interface RepTier { min: number; name: string; color: string }
export const REP_TIERS: RepTier[] = [
  { min: 0, name: 'Stranger', color: '#9fb4c4' },
  { min: 20, name: 'Known', color: '#69e08f' },
  { min: 50, name: 'Trusted', color: '#5fe3ff' },
  { min: 90, name: 'Hero', color: '#ffcf5c' },
];
export const REP_MAX = 120;
export const GUARD_HIRE_COST = 150;
export const GUARD_HIRE_DAYS = 3;
export const VILLAGE_PLOT_COST = 800;
export const REP_GUARD_MIN = 1;
export const REP_SLEEP_MIN = 2;
export const REP_PLOT_MIN = 2;
export function repTier(rep: number): number {
  let t = 0;
  for (let i = 0; i < REP_TIERS.length; i++) if (rep >= REP_TIERS[i].min) t = i;
  return t;
}
export function repInfo(rep: number): { tier: number; name: string; color: string; next: number | null; pct: number } {
  const tier = repTier(rep);
  const cur = REP_TIERS[tier];
  const nextT = REP_TIERS[tier + 1];
  const next = nextT ? nextT.min : null;
  const pct = next === null ? 100 : Math.max(0, Math.min(100, ((rep - cur.min) / Math.max(1, next - cur.min)) * 100));
  return { tier, name: cur.name, color: cur.color, next, pct };
}
export function repBuyMul(tier: number): number { return [1, 1, 0.95, 0.88][Math.max(0, Math.min(3, tier))]; }
export function repSellMul(tier: number): number { return [1, 1.05, 1.1, 1.15][Math.max(0, Math.min(3, tier))]; }
/** Extra stock a village trader carries once the village trusts you. */
export const REP_BONUS_STOCK: Record<TraderKind, [string, number][]> = {
  wood: [['improved_sphere', 1], ['planks', 12]],
  mineral: [['iron_ingot', 4], ['silver_ore', 4]],
  pal_material: [['advanced_sphere', 1], ['medicine', 3]],
  general: [['improved_sphere', 1], ['cooked_meat', 4]],
  advanced: [['elite_sphere', 1], ['pal_alloy', 1]],
  jeweler: [['master_net', 1], ['jewel_gold_ring_basic', 1], ['polished_diamond_fine', 1]],
};

// ---- Village quests --------------------------------------------------------------
export const QUEST_GIVERS = ['Village Elder', 'Head Farmer', 'Village Scrivener', 'Keeper of the Hearth'];
export const GATHER_QUESTS: { item: string; count: [number, number]; title: string; desc: string }[] = [
  { item: 'anywood', count: [12, 20], title: 'Timber for Repairs', desc: 'The village roof needs fresh logs.' },
  { item: 'stone', count: [14, 24], title: 'Mending the Walls', desc: 'Bring stone to patch the village wall.' },
  { item: 'planks', count: [10, 16], title: 'Planks for the Market Stall', desc: 'The market stall needs new planks.' },
  { item: 'berries', count: [10, 18], title: 'Fill the Village Baskets', desc: 'The villagers are hungry for berries.' },
  { item: 'copper_ore', count: [8, 14], title: 'Copper for the Smith', desc: 'Bring copper ore so the smith can make tools.' },
  { item: 'coal', count: [10, 16], title: 'Keep the Forge Burning', desc: 'Bring coal for the village forge.' },
  { item: 'cooked_meat', count: [4, 8], title: 'A Warm Meal', desc: 'Cook meat for the village feast.' },
  { item: 'cloth', count: [4, 8], title: 'Winter Cloth', desc: 'Bring cloth for new clothes.' },
  { item: 'iron_ore', count: [6, 10], title: 'Iron for the Guard', desc: 'Bring iron ore to the village guard.' },
];
export function questGiverName(poiId: string, salt: number): string {
  return QUEST_GIVERS[Math.floor(hashString(poiId + ':giver:' + salt, 13) * QUEST_GIVERS.length) % QUEST_GIVERS.length];
}
export function newGatherQuest(poiId: string, salt: number): QuestState {
  const h = hashString(poiId + ':gq:' + salt, 23);
  const t = GATHER_QUESTS[Math.floor(h * GATHER_QUESTS.length) % GATHER_QUESTS.length];
  const hs = hashString(poiId + ':gc:' + salt, 7);
  const count = t.count[0] + Math.floor(hs * (t.count[1] - t.count[0] + 1));
  const val = t.item === 'anywood' ? 2 : Math.max(1, itemValue(t.item));
    const gold = Math.max(25, Math.round((30 + count * val * 1.3) / 5) * 5);
    const what = t.item === 'anywood' ? `${count} logs of any kind (oak, pine, birch, jungle, dark or ancient)` : `${count} × ${itemName(t.item)}`;
  return {
    id: 'q_' + Math.floor(Math.random() * 1e9).toString(36), poiId, kind: 'gather', title: t.title,
    desc: `${t.desc} Bring ${what}.`, giver: questGiverName(poiId, salt),
    item: t.item, count, progress: 0, rewardGold: gold, rewardXp: 40, rewardRep: 8, acceptedAt: 0, status: 'offered',
  };
}
export function newCampQuest(poiId: string, salt: number, campPoiId: string, campName: string, dayNumber: number): QuestState {
  return {
    id: 'q_' + Math.floor(Math.random() * 1e9).toString(36), poiId, kind: 'clear_camp', title: 'Clear the Road',
    desc: `Clear the bandit camp "${campName}" so traders can travel safely again.`, giver: questGiverName(poiId, salt),
    progress: 0, targetPoi: campPoiId, rewardGold: 85 + dayNumber * 4, rewardXp: 80, rewardRep: 16, acceptedAt: 0, status: 'offered',
  };
}
export function newLostPalQuest(poiId: string, salt: number, speciesId: string, speciesName: string): QuestState {
  return {
    id: 'q_' + Math.floor(Math.random() * 1e9).toString(36), poiId, kind: 'lost_pal', title: 'Bring Home the Lost Pal',
    desc: `The village's ${speciesName} ran off. Find it near the village and capture it with a Pal Sphere.`, giver: questGiverName(poiId, salt),
    progress: 0, targetSpecies: speciesId, rewardGold: 60, rewardXp: 55, rewardRep: 12, rewardItem: { item: 'improved_sphere', count: 2 }, acceptedAt: 0, status: 'offered',
  };
}
export function questProgress(q: QuestState, state: GameState): number {
  if (q.kind === 'gather') {
    const have = q.item === 'anywood' ? countLogs(state.inv) : (state.inv[q.item || ''] || 0);
    return Math.min(q.count || 0, have);
  }
  if (q.kind === 'clear_camp') return q.targetPoi && state.clearedCamps.includes(q.targetPoi) ? 1 : 0;
  return Math.min(1, q.progress || 0);
}
export function questComplete(q: QuestState, state: GameState): boolean {
  if (q.kind === 'gather') return questProgress(q, state) >= (q.count || 0);
  return questProgress(q, state) >= 1;
}
/** Orders that ask for oak_log accept any log (oak, pine, birch, jungle, dark or ancient). */
export function orderIsAnyLog(o: TraderOrder | null | undefined): boolean { return !!o && o.item === 'oak_log'; }
export function orderItemLabel(item: string): string { return item === 'oak_log' ? 'Any Log' : itemName(item); }

// ---- Pal egg moves, Alpha skills & work skill ---------------------------------------
export interface EggMoveDef { name: string; desc: string; atk?: number; hp?: number; def?: number; spd?: number; mine?: number; gold?: number }
export const EGG_MOVES: Record<string, EggMoveDef> = {
  flame_burst: { name: 'Flame Burst', desc: '+25% attack damage', atk: 1.25 },
  stone_skin: { name: 'Stone Skin', desc: '+20% defense', def: 1.2 },
  wind_step: { name: 'Wind Step', desc: '+15% move speed', spd: 1.15 },
  verdant_aura: { name: 'Verdant Aura', desc: '+18% max health', hp: 1.18 },
  prospector: { name: 'Prospector', desc: '+20% resource mine output', mine: 1.2 },
  golden_paw: { name: 'Golden Paw', desc: '+15% gold from bandits and events', gold: 1.15 },
};
export const EGG_MOVE_IDS = Object.keys(EGG_MOVES);
export const ALPHA_MOVE_BY_ELEMENT: Record<Element, string> = {
  grass: 'verdant_aura', water: 'verdant_aura', fire: 'flame_burst', earth: 'stone_skin', electric: 'flame_burst',
  ice: 'stone_skin', dark: 'golden_paw', flying: 'wind_step', neutral: 'prospector',
};
export const ALPHA_STAT_MULT = 1.12;
export function eggMoveName(id: string | undefined): string { return id && EGG_MOVES[id] ? EGG_MOVES[id].name : ''; }
export function palWorkMax(pal: PalInstance): number { return pal.palace ? 10 : 5; }
export function palWorkLv(pal: PalInstance): number { return Math.max(1, Math.min(palWorkMax(pal), Math.floor(pal.workLv || 1))); }
export function palWorkMult(pal: PalInstance): number { return 1 + 0.12 * (palWorkLv(pal) - 1); }
export function workXpNeed(level: number): number { return 40 + (Math.max(1, level) - 1) * 35; }
export function applyPalStatMods(pal: { alpha?: boolean; eggMove?: string }, st: { hp: number; atk: number; def: number; spd: number; work: number }): { hp: number; atk: number; def: number; spd: number; work: number } {
  let { hp, atk, def, spd, work } = st;
  if (pal.alpha) { hp *= ALPHA_STAT_MULT; atk *= ALPHA_STAT_MULT; def *= ALPHA_STAT_MULT; }
  const mv = pal.eggMove ? EGG_MOVES[pal.eggMove] : undefined;
  if (mv) { hp *= mv.hp || 1; atk *= mv.atk || 1; def *= mv.def || 1; spd *= mv.spd || 1; }
  return { hp: Math.round(hp), atk: Math.round(atk * 10) / 10, def: Math.round(def * 10) / 10, spd: Math.round(spd * 100) / 100, work: Math.round(work * 100) / 100 };
}

// ---- Blueprints (rare recipes sold by traveling merchants) ---------------------------
export interface BlueprintDef { id: string; name: string; desc: string }
export const BLUEPRINTS: Record<string, BlueprintDef> = {
  blueprint_smelting: { id: 'blueprint_smelting', name: 'Blueprint: Efficient Smelting', desc: 'Bulk recipes: 4 Steel Ingots from 6 Iron + 4 Coal, and 4 Charcoal from 1 Wood.', recipeIds: ['steel_ingot_bulk', 'charcoal_bulk'] },
  blueprint_alloy: { id: 'blueprint_alloy', name: 'Blueprint: Alloy Workshop', desc: 'Alloy recipe that uses Amethyst instead of Ancient Crystal.', recipeIds: ['pal_alloy_bulk'] },
  blueprint_spheres: { id: 'blueprint_spheres', name: 'Blueprint: Sphere Workshop', desc: 'Bulk recipes for 2 Improved Spheres and 2 Advanced Spheres.', recipeIds: ['improved_sphere_bulk', 'advanced_sphere_bulk'] },
} as unknown as Record<string, BlueprintDef & { recipeIds: string[] }>;
export const BLUEPRINT_IDS = Object.keys(BLUEPRINTS);
export function blueprintRecipeIds(id: string): string[] { return (BLUEPRINTS[id] as unknown as { recipeIds?: string[] })?.recipeIds || []; }

// ---- Trader special orders ----------------------------------------------------------
export const ORDER_ITEMS: Record<TraderKind, string[]> = {
  wood: ['oak_log', 'planks', 'pine_log', 'fiber', 'berries', 'seeds', 'wheat'],
  mineral: ['stone', 'coal', 'copper_ore', 'iron_ore', 'iron_ingot', 'copper_ingot', 'silver_ore', 'stone_bricks'],
  pal_material: ['hide', 'fur', 'feather', 'claw', 'horn', 'scale', 'bone', 'elemental_organ', 'pal_essence'],
  general: ['berries', 'cooked_meat', 'vegetables', 'cloth', 'bandage', 'wheat'],
  advanced: ['steel_ingot', 'gold_ingot', 'pal_alloy', 'ancient_crystal', 'diamond', 'silver_ingot', 'monster_core'],
  jeweler: ['jewel_gold_ring_basic', 'jewel_gold_necklace_basic', 'jewel_diamond_ring_fine', 'polished_ruby_rare', 'gold_bar', 'master_net'],
};
export function makeOrder(traderId: string, kind: TraderKind, cycle: number): TraderOrder | null {
  const pool = (ORDER_ITEMS[kind] || ORDER_ITEMS.general).filter(id => !!ITEMS[id] && (traderAccepts(kind, id) || kind === 'general'));
  if (!pool.length) return null;
  const h = hashString(traderId + ':order:' + cycle, 31);
  const item = pool[Math.floor(h * pool.length) % pool.length];
  const val = Math.max(1, itemValue(item));
  const count = Math.max(2, Math.min(40, Math.round((140 + h * 120) / val)));
  const gold = Math.max(30, Math.round((val * count * 1.75 + 30) / 5) * 5);
  return { item, count, gold, xp: 30, rep: 6, cycle, done: false };
}

// ---- Event market shifts --------------------------------------------------------------
export const MARKET_DURATION = 900;
export function marketShiftFor(kind: string): { sellMul: number; buyMul: number; label: string } | null {
  switch (kind) {
    // buyMul scales what the player pays; sellMul scales what the player receives
    case 'merchant_caravan': return { buyMul: 0.9, sellMul: 1.0, label: 'Merchant fair: buy prices −10%' };
    case 'bandit_caravan': return { buyMul: 1.0, sellMul: 1.1, label: 'Bandit loot glut: sell prices +10%' };
    case 'village_attack': return { buyMul: 1.0, sellMul: 1.12, label: 'Village rebuilding: sell prices +12%' };
    case 'village_help': return { buyMul: 0.95, sellMul: 1.08, label: 'Village gratitude: buy −5%, sell +8%' };
    case 'zombie_horde': return { buyMul: 1.0, sellMul: 1.1, label: 'After the horde: sell prices +10%' };
    case 'alpha_ore': return { buyMul: 1.0, sellMul: 1.12, label: 'Rare ore rush: sell prices +12%' };
    case 'cinder_colossus': return { buyMul: 0.88, sellMul: 1.1, label: 'Colossus victory: buy −12%, sell +10%' };
    default: return null;
  }
}
export function marketOf(state: GameState): { until: number; sellMul: number; buyMul: number; label: string } | null {
  const m = state.market;
  if (!m) return null;
  if (state.worldTime >= m.until) return null;
  return m;
}

// ---- Bandit camps, dungeons, sieges ---------------------------------------------------
export const CAMP_RESPAWN = DAY_LENGTH * 2;
export const DUNGEON_WAVES = 3;
export function dungeonReward(clears: number): { gold: number; xp: number } {
  return { gold: 140 + clears * 35, xp: 110 + clears * 25 };
}
export const SIEGE_FIRST_DAY = 7;
export function siegeCount(week: number, clearedCamps: number): number {
  return Math.min(46, 12 + week * 4 + Math.min(8, clearedCamps * 2));
}

export const CODEX_GOAL_GOLD = 500;

// ---- Tutorial / onboarding -------------------------------------------------------------
export const TUTORIAL_STEPS: { title: string; hint: string }[] = [
  { title: 'Move around', hint: 'Use W A S D or the touch joystick to walk a few steps.' },
  { title: 'Gather wood', hint: 'Aim at a tree or the ground and hold MINE / left click to collect 6 wood.' },
  { title: 'Craft planks', hint: 'Open PACK (I) → Crafting and craft planks from wood.' },
  { title: 'Build a Workbench', hint: 'Open BUILD (B), choose Production → Workbench and place it.' },
  { title: 'Found your base', hint: 'Open BUILD → Pal and place a Palbox on open ground.' },
  { title: 'Catch a Pal', hint: 'Craft a Basic Pal Sphere, weaken a wild Pal, then throw the sphere (C).' },
  { title: 'Deploy a worker', hint: 'Open PALS (P) and press Work at your base on a captured Pal.' },
  { title: 'Get your first Pal product', hint: 'Build a station or mine inside the territory. Wait for a Pal to finish one work cycle.' },
  { title: 'Survive the night', hint: 'Stay safe until the morning of Day 2. Keep food ready and avoid the dark.' },
];
export function tutorialDone(i: number, s: GameState, moved: boolean, structures: { type: string }[]): boolean {
  switch (i) {
    case 0: return moved;
    case 1: return s.stats.woodGathered >= 6;
    case 2: return s.stats.crafted >= 1;
    case 3: return structures.some(x => x.type === 'workbench');
    case 4: return s.bases.length > 0;
    case 5: return s.stats.captures >= 1;
    case 6: return s.craftingUnlocks.includes('deployed_worker') || s.pals.some(p => p.location === 'base');
    case 7: return s.craftingUnlocks.includes('pal_worked');
    case 8: return s.worldTime / DAY_LENGTH >= 1;
    default: return true;
  }
}
