import type { WorldSettings } from './frontier';
import type { PalSpecies } from './paldata';
export type Element = 'grass' | 'water' | 'fire' | 'earth' | 'electric' | 'ice' | 'dark' | 'flying' | 'neutral';
export type Job = 'kindling' | 'watering' | 'planting' | 'generating' | 'handiwork' | 'lumbering' | 'mining' | 'medicine' | 'cooling' | 'transporting' | 'farming'
  | 'merchant' | 'masonry' | 'crafting' | 'metalworking' | 'gem_polishing' | 'jewelry' | 'smelting' | 'refining' | 'construction' | 'storage' | 'animal_care' | 'defense' | 'gathering' | 'logging' | 'cooking';
export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword' | 'hammer' | 'bow' | 'crossbow';
export type Quality = 'low' | 'medium' | 'high';
export type IconShape =
  | 'cube' | 'log' | 'rock' | 'gem' | 'ingot' | 'shard' | 'sphere' | 'pickaxe' | 'axe' | 'shovel'
  | 'sword' | 'hammer' | 'bow' | 'crossbow' | 'armor' | 'food' | 'berry' | 'meat' | 'hide' | 'fiber'
  | 'herb' | 'seed' | 'potion' | 'arrow' | 'core' | 'crystal' | 'cloth' | 'egg' | 'bone'
  | 'furnace' | 'table' | 'chest' | 'bed' | 'farm' | 'gear' | 'flame' | 'tower' | 'trap' | 'incubator' | 'bolt' | 'drop' | 'star' | 'machine'
  | 'ring' | 'necklace' | 'bracelet' | 'earring' | 'crown';

export interface Cost { item: string; count: number }
export interface Settings { quality: Quality; sound: boolean; sensitivity: number; invertY?: boolean; deathBag?: boolean; world?: WorldSettings }
export interface GroundLoot { id: string; x: number; y: number; z: number; items: Record<string, number>; expireAt?: number; death?: boolean }
export interface PalInstance {
  uid: string;
  speciesId: string;
  name: string;
  nickname?: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  traits: string[];
  elements: Element[];
  gender: 'M' | 'F';
  morale: number;
  hunger: number;
  location: 'box' | 'base' | 'companion';
  baseId?: string;
  job: string;
  // follow-up expansion: work skill, egg moves and Alpha status
  workLv?: number;
  workXp?: number;
  /** Palace cheat Pal: level 255, 100000x stats and max work suitability. */
  palace?: boolean;
  eggMove?: string;
  alpha?: boolean;
  // genetics expansion: mutations carried by hatched/captured hybrids
  mutations?: string[];
}
export interface EggData {
  id: string;
  speciesId: string;
  elements: Element[];
  traits: string[];
  level: number;
  readyAt: number;
  parentNames: string[];
  eggMove?: string;
  // genetics expansion
  generation?: number;
  mutations?: string[];
  facility?: string;
  hybrid?: boolean;
}
export interface BaseData {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  level: number;
  stock: Record<string, number>;
  eggs: EggData[];
  lastTick: number;
  protectedUntil?: number;
  stockTimers?: Record<string, number>;
}
export interface StructureData {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  baseId?: string;
  opened?: boolean;
  tier?: number;
  progress?: number;
  crop?: number;
  poiId?: string;
  status?: string;
  // resource mines
  deposit?: string;
  richness?: number;
  remaining?: number;
  capacity?: number;
  // cache loot and personal storage chest contents
  loot?: Record<string, number>;
  stock?: Record<string, number>;
  // farming & breeding expansion
  timers?: Record<string, number>;
  planted?: boolean;
  cropKey?: string;
  breedA?: string;
  breedB?: string;
  breedStart?: number;
  breedEnd?: number;
  breedTier?: number;
  // power: Battery Bank charge (seconds left) and spare batteries
  charge?: number;
  batteries?: number;
  // economy expansion: market stall stock and trade route data
  route?: string;
  earned?: number;
  sold?: number;
  workerId?: string;
}
export interface PlayerState {
  x: number; y: number; z: number;
  yaw: number; camYaw: number; camPitch: number;
  hp: number; maxHp: number; stamina: number; hunger: number; thirst: number;
  xp: number; level: number;
  respawnX: number; respawnY: number; respawnZ: number;
}
export interface Stats {
  woodGathered: number;
  stoneMined: number;
  crafted: number;
  captures: number;
  hatches: number;
  bossesKilled: number;
  deepest: number;
  blocksPlaced: number;
  zombiesKilled: number;
  raidsSurvived: number;
  scannedRuins: number;
  trades: number;
  goldEarned: number;
  banditsKilled: number;
  eventsDone: number;
  minesBuilt: number;
  villagesFound: number;
  questsDone: number;
  ordersDone: number;
  dungeonsCleared: number;
  siegesSurvived: number;
  hybridsBred: number;
}
export interface TraderState {
  kind: string;
  gold: number;
  stock: Record<string, number>;
  refreshAt: number;
}
export interface RaidState { lastDay: number; active: boolean; day: number; warned: boolean; endsAt: number }
export interface QuestState {
  id: string; poiId: string; kind: 'gather' | 'clear_camp' | 'lost_pal'; title: string; desc: string; giver: string;
  item?: string; count?: number; progress: number; targetPoi?: string; targetUid?: string; targetSpecies?: string;
  rewardGold: number; rewardXp: number; rewardRep: number; rewardItem?: { item: string; count: number }; rewardEgg?: string;
  acceptedAt: number; status: 'offered' | 'active';
}
export interface TraderOrder { item: string; count: number; gold: number; xp: number; rep: number; cycle: number; done: boolean }
export interface MarketShift { until: number; sellMul: number; buyMul: number; label: string }
export interface HiredGuard { name: string; untilDay: number }
export interface GameState {
  version: number;
  seed: number;
  worldTime: number;
  player: PlayerState;
  inv: Record<string, number>;
  hotbar: (string | null)[];
  selectedSlot: number;
  equipment: { armor: string | null; jewelry?: string | null };
  durability: Record<string, number>;
  settings: Settings;
  craftingUnlocks: string[];
  modifications: [number, number, number, number][];
  placed: string[];
  structures: StructureData[];
  bases: BaseData[];
  pals: PalInstance[];
  codex: Record<string, { seen: boolean; caught: number }>;
  bossKills: string[];
  objectiveStage: number;
  stats: Stats;
  visitedBiomes: string[];
  raid: RaidState;
  explored: string[];
  sessionTime: number;
  // living-world expansion
  gold: number;
  traders: Record<string, TraderState>;
  clearedCamps: string[];
  campStrength: Record<string, number>;
  visitedVillages: string[];
  // follow-up expansion
  reputation: Record<string, number>;
  quests: QuestState[];
  orders: Record<string, TraderOrder>;
  market: MarketShift | null;
  blueprints: string[];
  hiredGuards: Record<string, HiredGuard>;
  campClearedAt: Record<string, number>;
  campCycles: Record<string, number>;
  villagePlots: Record<string, string>;
  dungeonClears: Record<string, number>;
  codexGoal: boolean;
  finalBossDefeated: boolean;
  lastSiegeWeek: number;
  defenseBest: number;
  tutorialStep: number;
  tutorialOff: boolean;
  seenTips: string[];
  companionCmd: 'follow' | 'stay' | 'attack';
  // bag and looting expansion
  bagTier: number;
  /** Extra bag slots on top of the bag tier (Palace cheat gives 90). */
  bagBonus?: number;
  bagOrder: string[];
  seenItems: string[];
  newItems: string[];
  groundLoot: GroundLoot[];
  // genetics, mounts, technology and world settings expansion
  hybrids: Record<string, PalSpecies>;
  tech: string[];
  techPoints: number;
  research: { techId: string; endsAt: number } | null;
  foodTimers: Record<string, number>;
  // universal resource processing, economy, jewelry and human workforce expansion
  humans: HumanWorker[];
  econ: EconState;
  // Paldex encyclopedia and collection system
  paldex: PaldexState;
}

export interface PaldexEntry {
  speciesId: string;
  num: number;
  name: string;
  desc: string;
  portrait?: string;
  portraitRev?: string;
  eggMove?: string;
  elements: Element[];
  rarity: number;
  habitat: string[];
  works: Job[];
  mounts: string[];
  combatRole?: string;
  combatAbility?: string;
  traits?: string[];
  mutations?: string[];
  hybrid: boolean;
  generation?: number;
  parents?: string[];
  discovered: boolean;
  seen: boolean;
  caught: number;
  bred: number;
  discoveredAt?: number;
  caughtAt?: number;
  bredAt?: number;
  research: number;
  lastUpdated?: number;
}

export interface PaldexState {
  entries: Record<string, PaldexEntry>;
  version: number;
}

export interface HumanWorker {
  id: string; name: string; look: string; baseId?: string; level: number; xp: number;
  hp: number; maxHp: number; stamina: number; hunger: number; rest: number; morale: number; loyalty: number;
  skills: Record<string, number>; traits: string[]; job: string; equipment: string[];
  inventory: Record<string, number>; gold: number; prefs: string[]; personality: string;
  status?: string; workT?: number; targetStation?: string; resting?: boolean; thinkT?: number;
  createdAt: number;
}
export interface TradeRoute { baseId: string; poiId: string; enabled: boolean; sold: number; gold: number }
export interface EconState {
  supply: Record<string, number>;
  tradeRoutes: TradeRoute[];
  tick: number;
}
