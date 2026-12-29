export type Element = 'grass' | 'water' | 'fire' | 'earth' | 'electric' | 'ice' | 'dark' | 'flying' | 'neutral';
export type Job = 'kindling' | 'watering' | 'planting' | 'generating' | 'handiwork' | 'lumbering' | 'mining' | 'medicine' | 'cooling' | 'transporting' | 'farming';
export type ToolKind = 'pickaxe' | 'axe' | 'shovel' | 'sword' | 'hammer' | 'bow' | 'crossbow';
export type Quality = 'low' | 'medium' | 'high';
export type IconShape =
  | 'cube' | 'log' | 'rock' | 'gem' | 'ingot' | 'shard' | 'sphere' | 'pickaxe' | 'axe' | 'shovel'
  | 'sword' | 'hammer' | 'bow' | 'crossbow' | 'armor' | 'food' | 'berry' | 'meat' | 'hide' | 'fiber'
  | 'herb' | 'seed' | 'potion' | 'arrow' | 'core' | 'crystal' | 'cloth' | 'egg' | 'bone'
  | 'furnace' | 'table' | 'chest' | 'bed' | 'farm' | 'gear' | 'flame' | 'tower' | 'trap' | 'incubator' | 'bolt' | 'drop' | 'star' | 'machine';

export interface Cost { item: string; count: number }
export interface Settings { quality: Quality; sound: boolean; sensitivity: number; invertY?: boolean }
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
}
export interface EggData {
  id: string;
  speciesId: string;
  elements: Element[];
  traits: string[];
  level: number;
  readyAt: number;
  parentNames: string[];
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
}
export interface PlayerState {
  x: number; y: number; z: number;
  yaw: number; camYaw: number; camPitch: number;
  hp: number; maxHp: number; stamina: number; hunger: number;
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
}
export interface TraderState {
  kind: string;
  gold: number;
  stock: Record<string, number>;
  refreshAt: number;
}
export interface RaidState { lastDay: number; active: boolean; day: number; warned: boolean; endsAt: number }
export interface GameState {
  version: number;
  seed: number;
  worldTime: number;
  player: PlayerState;
  inv: Record<string, number>;
  hotbar: (string | null)[];
  selectedSlot: number;
  equipment: { armor: string | null };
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
}
