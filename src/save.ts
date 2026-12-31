import { DAY_LENGTH, SAVE_KEY, isStorageChestType } from './data';
import type { GameState, Quality } from './types';
import { defaultWorldSettings, normalizeWorldSettings, starterTechIds, TECH_DEFS, techForStructure, techForItem } from './frontier';
import { registerHybridSpecies } from './paldata';
import { normalizePaldex, paldexEmptyState, paldexForSave } from './paldex';

export function createNewState(seed: number, quality: Quality, spawn: { x: number; y: number; z: number }): GameState {
  return {
    version: 1,
    seed,
    worldTime: DAY_LENGTH * (7 / 24),
    player: {
      x: spawn.x, y: spawn.y, z: spawn.z, yaw: 0, camYaw: 0, camPitch: 0.42,
      hp: 100, maxHp: 100, stamina: 100, hunger: 100, thirst: 100, xp: 0, level: 1,
      respawnX: spawn.x, respawnY: spawn.y, respawnZ: spawn.z,
    },
    inv: { basic_sphere: 5, berries: 3 },
    hotbar: [null, null, null, null, null, 'basic_sphere', 'berries', null],
    selectedSlot: 5,
    equipment: { armor: null },
    durability: {},
    settings: { quality, sound: true, sensitivity: 1, deathBag: false, world: defaultWorldSettings('balanced') },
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
      questsDone: 0, ordersDone: 0, dungeonsCleared: 0, siegesSurvived: 0, hybridsBred: 0,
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
    reputation: {},
    quests: [],
    orders: {},
    market: null,
    blueprints: [],
    hiredGuards: {},
    campClearedAt: {},
    campCycles: {},
    villagePlots: {},
    dungeonClears: {},
    codexGoal: false,
    finalBossDefeated: false,
    lastSiegeWeek: 0,
    defenseBest: 0,
    tutorialStep: 0,
    tutorialOff: false,
    seenTips: [],
    companionCmd: 'follow',
    bagTier: 1,
    bagBonus: 0,
    bagOrder: [],
    seenItems: ['basic_sphere', 'berries'],
    newItems: [],
    groundLoot: [],
    hybrids: {},
    tech: starterTechIds(),
    techPoints: 3,
    research: null,
    foodTimers: {},
    humans: [],
    econ: { supply: {}, tradeRoutes: [], tick: 0 },
    paldex: paldexEmptyState(),
  };
}

/** Fills in missing fields so old saves keep all progress and load cleanly. */
export function normalizeState(s: GameState): GameState {
  s.settings = { ...(s.settings || {}), quality: s.settings?.quality ?? 'medium', sound: s.settings?.sound ?? true, sensitivity: s.settings?.sensitivity ?? 1, deathBag: !!s.settings?.deathBag };
  s.raid = { ...(s.raid || {}), lastDay: s.raid?.lastDay ?? 0, active: s.raid?.active ?? false, day: s.raid?.day ?? 0, warned: s.raid?.warned ?? false, endsAt: s.raid?.endsAt ?? 0 };
  s.codex ||= {}; s.pals ||= []; s.bases ||= []; s.structures ||= []; s.placed ||= []; s.explored ||= [];
  s.craftingUnlocks ||= []; s.bossKills ||= []; s.visitedBiomes ||= [];
  // living-world expansion migrations (older saves keep all existing progress)
  s.gold = typeof s.gold === 'number' && Number.isFinite(s.gold) ? s.gold : 0;
  s.traders ||= {}; s.clearedCamps ||= []; s.campStrength ||= {}; s.visitedVillages ||= [];
  const defStats = {
    woodGathered: 0, stoneMined: 0, crafted: 0, captures: 0, hatches: 0, bossesKilled: 0, deepest: 0, blocksPlaced: 0,
    zombiesKilled: 0, raidsSurvived: 0, scannedRuins: 0, trades: 0, goldEarned: 0, banditsKilled: 0, eventsDone: 0,
    minesBuilt: 0, villagesFound: 0, questsDone: 0, ordersDone: 0, dungeonsCleared: 0, siegesSurvived: 0,
  };
  s.stats = { ...defStats, ...(s.stats || {}) };
  // follow-up expansion migrations
  s.reputation ||= {}; s.quests ||= []; s.orders ||= {}; s.market ??= null;
  s.blueprints ||= []; s.hiredGuards ||= {}; s.campClearedAt ||= {}; s.campCycles ||= {}; s.villagePlots ||= {};
  s.dungeonClears ||= {}; s.codexGoal = !!s.codexGoal; s.finalBossDefeated = !!s.finalBossDefeated;
  s.lastSiegeWeek = typeof s.lastSiegeWeek === 'number' ? s.lastSiegeWeek : 0;
  s.defenseBest = typeof s.defenseBest === 'number' ? s.defenseBest : 0;
  s.tutorialStep = typeof s.tutorialStep === 'number' ? s.tutorialStep : 0;
  s.tutorialOff = !!s.tutorialOff;
  s.seenTips = Array.isArray(s.seenTips) ? s.seenTips.filter((x) => typeof x === 'string') : [];
  s.companionCmd = s.companionCmd === 'stay' || s.companionCmd === 'attack' ? s.companionCmd : 'follow';
  // bag and looting expansion migrations: old saves keep every item and stay on the 20-slot tier
  s.bagTier = Number.isFinite(s.bagTier) ? Math.max(1, Math.min(3, Math.floor(s.bagTier as number))) : 1;
  s.bagBonus = Number.isFinite(s.bagBonus) ? Math.max(0, Math.floor(s.bagBonus as number)) : 0;
  s.bagOrder = Array.isArray(s.bagOrder) ? s.bagOrder : [];
  s.groundLoot = Array.isArray(s.groundLoot) ? s.groundLoot : [];
  if (!Array.isArray(s.seenItems)) s.seenItems = Object.keys(s.inv || {});
  s.newItems = Array.isArray(s.newItems) ? s.newItems.filter((id) => !s.seenItems.includes(id)) : [];
  // ---- genetics, mount, technology and world settings expansion ----
  // 1) restore saved hybrid species before any Pal / egg / codex entry is read
  s.hybrids = (s.hybrids && typeof s.hybrids === 'object') ? s.hybrids : {};
  for (const sp of Object.values(s.hybrids)) if (sp && sp.id) registerHybridSpecies(sp);
  // 2) world settings: always keep saved values, fill missing keys with balanced defaults
  const hadWorld = !!(s.settings as { world?: unknown }).world;
  const world = normalizeWorldSettings((s.settings as { world?: unknown }).world);
  if (!hadWorld) { world.preset = 'balanced'; world.values = defaultWorldSettings('balanced').values; }
  s.settings.world = world;
  if (typeof s.settings.sensitivity !== 'number') s.settings.sensitivity = 1;
  // 3) thirst
  if (typeof s.player.thirst !== 'number' || !Number.isFinite(s.player.thirst)) s.player.thirst = 100;
  s.player.thirst = Math.max(0, Math.min(100, s.player.thirst));
  // 4) technology: old saves get starter techs plus techs for everything they already built or own
  const hadTech = Array.isArray(s.tech);
  if (!hadTech) {
    const grant = new Set<string>(starterTechIds());
    for (const st of s.structures || []) { const t = techForStructure(st.type); if (t) grant.add(t); }
    for (const id of Object.keys(s.inv || {})) { const t = techForItem(id); if (t) grant.add(t); }
    for (const id of s.craftingUnlocks || []) { const t = techForItem(id); if (t) grant.add(t); }
    s.tech = [...grant];
    s.techPoints = Math.max(3, (s.player.level || 1) - 1 + Math.floor((s.stats.captures || 0) / 3));
    s.research = null;
  } else {
    s.tech = [...new Set([...starterTechIds(), ...s.tech.filter(t => !!TECH_DEFS[t])])];
    if (typeof s.techPoints !== 'number' || !Number.isFinite(s.techPoints)) s.techPoints = 0;
    s.research = s.research && TECH_DEFS[s.research.techId] && !s.tech.includes(s.research.techId) ? s.research : null;
  }
  s.techPoints = Math.max(0, Math.floor(s.techPoints));
  // 5) food spoilage timers and legacy structure / base fields
  s.foodTimers = (s.foodTimers && typeof s.foodTimers === 'object') ? s.foodTimers : {};
  for (const b of s.bases || []) { b.stockTimers ||= {}; b.eggs ||= []; }
  for (const st of s.structures || []) { if (isStorageChestType(st.type)) st.timers ||= {}; }
  s.stats.hybridsBred = typeof s.stats.hybridsBred === 'number' ? s.stats.hybridsBred : 0;
  // ---- economy, jewelry and human workforce expansion migrations ----
  s.equipment ||= { armor: null };
  if (s.equipment.jewelry === undefined) s.equipment.jewelry = null;
  s.econ ||= { supply: {}, tradeRoutes: [], tick: 0 };
  s.econ.supply = (s.econ.supply && typeof s.econ.supply === 'object') ? s.econ.supply : {};
  s.econ.tradeRoutes = Array.isArray(s.econ.tradeRoutes) ? s.econ.tradeRoutes : [];
  s.econ.tick = typeof s.econ.tick === 'number' ? s.econ.tick : 0;
  if (!Array.isArray(s.humans)) s.humans = [];
  const jobKeys = ['mining', 'logging', 'farming', 'planting', 'watering', 'gathering', 'cooking', 'smelting', 'refining', 'masonry', 'construction', 'crafting', 'metalworking', 'gem_polishing', 'jewelry', 'transporting', 'storage', 'animal_care', 'medical', 'defense', 'merchant'];
  for (const h of s.humans) {
    if (!h || !h.id) continue;
    h.skills ||= {};
    for (const k of jobKeys) h.skills[k] = Math.max(0, Math.min(5, Math.round(Number.isFinite(h.skills[k]) ? h.skills[k] : 1)));
    h.traits ||= []; h.equipment ||= []; h.inventory ||= {}; h.prefs ||= [];
    h.level = Math.max(1, h.level || 1); h.xp ||= 0; h.maxHp = h.maxHp || 60; h.hp = Math.min(h.maxHp, h.hp || h.maxHp);
    h.hunger ??= 80; h.rest ??= 80; h.stamina ??= 100; h.morale ??= 60; h.loyalty ??= 50;
    h.gold = Number.isFinite(h.gold) ? h.gold : 100; h.job ||= 'auto'; h.status ||= 'Waiting'; h.createdAt ||= 0;
  }
  // market stalls and trade structures always have clean stock maps
  for (const st of s.structures || []) {
    if (st.type === 'market_stall' || st.type === 'trade_post') { if (!st.stock || typeof st.stock !== 'object') st.stock = {}; }
    const anySt = st as unknown as { workerId?: string };
    if (anySt.workerId && !s.humans.some(h => h.id === anySt.workerId)) delete anySt.workerId;
  }
  // drop stale market shifts
  if (s.market && s.worldTime >= s.market.until) s.market = null;
  // ---- Paldex encyclopedia migration: keep old codex finds and saved hybrids ----
  normalizePaldex(s);
  return s;
}

export function hasSave(): boolean {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function saveState(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, paldex: paldexForSave(state.paldex) }));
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
    return normalizeState(s);
  } catch {
    return null;
  }
}

/** Shareable world codes: a short seed code, or the whole save as a base64 text code. */
export function encodeSeedCode(seed: number): string { return `PALB-SEED-${seed}`; }
export function decodeSeedCode(text: string): number | null {
  const m = /^PALB-SEED-(\d+)$/i.exec(text.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}
export function encodeSaveCode(state: GameState): string {
  const copy: GameState = { ...state, modifications: state.modifications || [], placed: state.placed || [], paldex: paldexForSave(state.paldex) };
  const bytes = new TextEncoder().encode(JSON.stringify(copy));
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode(...bytes.subarray(i, i + CH));
  return `PALB-SAVE-1:${btoa(bin)}`;
}
export function decodeSaveCode(code: string): GameState | null {
  try {
    const trimmed = code.trim();
    const prefix = 'PALB-SAVE-1:';
    if (!trimmed.startsWith(prefix)) return null;
    const bin = atob(trimmed.slice(prefix.length));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const s = JSON.parse(new TextDecoder().decode(bytes)) as GameState;
    if (!s || typeof s.seed !== 'number' || !s.player || !s.inv) return null;
    return normalizeState(s);
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
