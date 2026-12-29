import { DAY_LENGTH, SAVE_KEY } from './data';
import type { GameState, Quality } from './types';

export function createNewState(seed: number, quality: Quality, spawn: { x: number; y: number; z: number }): GameState {
  return {
    version: 1,
    seed,
    worldTime: DAY_LENGTH * (7 / 24),
    player: {
      x: spawn.x, y: spawn.y, z: spawn.z, yaw: 0, camYaw: 0, camPitch: 0.42,
      hp: 100, maxHp: 100, stamina: 100, hunger: 100, xp: 0, level: 1,
      respawnX: spawn.x, respawnY: spawn.y, respawnZ: spawn.z,
    },
    inv: { basic_sphere: 5, berries: 3 },
    hotbar: [null, null, null, null, null, 'basic_sphere', 'berries', null],
    selectedSlot: 5,
    equipment: { armor: null },
    durability: {},
    settings: { quality, sound: true, sensitivity: 1 },
    craftingUnlocks: [],
    modifications: [],
    placed: [],
    structures: [],
    bases: [],
    pals: [],
    codex: {},
    bossKills: [],
    objectiveStage: 0,
    stats: {
      woodGathered: 0, stoneMined: 0, crafted: 0, captures: 0, hatches: 0, bossesKilled: 0,
      deepest: 0, blocksPlaced: 0, zombiesKilled: 0, raidsSurvived: 0, scannedRuins: 0,
      trades: 0, goldEarned: 0, banditsKilled: 0, eventsDone: 0, minesBuilt: 0, villagesFound: 0,
    },
    visitedBiomes: [],
    raid: { lastDay: 0, active: false, day: 0, warned: false, endsAt: 0 },
    explored: [],
    sessionTime: 0,
    gold: 0,
    traders: {},
    clearedCamps: [],
    campStrength: {},
    visitedVillages: [],
  };
}

export function hasSave(): boolean {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function saveState(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (!s || typeof s.seed !== 'number' || !s.player || !s.inv) return null;
    s.settings = { ...(s.settings || {}), quality: s.settings?.quality ?? 'medium', sound: s.settings?.sound ?? true, sensitivity: s.settings?.sensitivity ?? 1 };
    s.raid = { ...(s.raid || {}), lastDay: s.raid?.lastDay ?? 0, active: s.raid?.active ?? false, day: s.raid?.day ?? 0, warned: s.raid?.warned ?? false, endsAt: s.raid?.endsAt ?? 0 };
    s.codex ||= {}; s.pals ||= []; s.bases ||= []; s.structures ||= []; s.placed ||= []; s.explored ||= [];
    s.craftingUnlocks ||= []; s.bossKills ||= []; s.visitedBiomes ||= [];
    // living-world expansion migrations (older saves keep all existing progress)
    s.gold = typeof s.gold === 'number' && Number.isFinite(s.gold) ? s.gold : 0;
    s.traders ||= {}; s.clearedCamps ||= []; s.campStrength ||= {}; s.visitedVillages ||= [];
    const defStats = { woodGathered: 0, stoneMined: 0, crafted: 0, captures: 0, hatches: 0, bossesKilled: 0, deepest: 0, blocksPlaced: 0, zombiesKilled: 0, raidsSurvived: 0, scannedRuins: 0, trades: 0, goldEarned: 0, banditsKilled: 0, eventsDone: 0, minesBuilt: 0, villagesFound: 0 };
    s.stats = { ...defStats, ...(s.stats || {}) };
    return s;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
