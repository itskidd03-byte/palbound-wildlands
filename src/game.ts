import * as THREE from 'three';
import {
  B, BLOCKS, ITEMS, ITEM_IDS, RECIPES, RECIPE_MAP, BUILD_ENTRIES, STRUCTURE_DEFS, STRUCTURE_LIST, BIOMES, BIOME_BY_KEY,
  ELEMENT_COLORS, ELEMENT_NAMES, JOB_NAMES, BASE_LEVELS, baseLevelDef, parseCost, payFromMap, consumeLogs, itemName, isSolidBlock,
  DAY_LENGTH, SEA_LEVEL, WORLD_SIZE, WORLD_HEIGHT, SAVE_KEY, QUALITY_SETTINGS, OBJECTIVES, TOOL_TIER_NAMES,
  BAG_TIERS, bagTierDef, bagSlotsTotal, repairCostFor, itemRarity, nextToolId, toolUpgradeCost, toolSalvageItems,
  GOLDEN_CHEST_TYPE, isStorageChestType,
  type BuildEntry, type Recipe, type ToolDef, type StructureDef, type BlockDef,
} from './data';
import {
  PAL_SPECIES, PAL_BY_ID, PAL_TRAITS, TRAIT_BY_ID, pickWildSpecies, palStats, palDrops, PAL_RARITY, registerHybridSpecies, palWorks,
  WORLD_PAL_MAX_LEVEL, PALACE_PAL_LEVEL, PALACE_WORK_MAX,
  type PalSpecies, type MountKind,
} from './paldata';
import { breedOffspring, MUTATION_BY_ID } from './genetics';
import {
  FARM_CROPS, SADDLES, SADDLE_BY_ITEM, saddleFits, BREED_FACILITIES, INCUBATOR_TYPES, MAX_EGGS_PER_BASE,
  BREED_FOOD_ITEM, BREED_FOOD_COST, TECH_DEFS, TECH_LIST, techUnlocked, structureTechLock, recipeTechLock, starterTechIds,
  WORLD_PRESET_BY_KEY, defaultWorldSettings, setWsVal, wsVal, normalizeWorldSettings, presetWorld,
  sCarryCap, inventoryWeight, itemWeight, isPerishable, PERISHABLE, markPerishable, sPerishableLife,
  sHungerMul, sThirstMul, sStaminaDrain, sStaminaRegen, sEggHatchSec, sDurabilityMul, sPlayerDamageMul, sEnemyDamageMul,
  sWildAggroMul, sBanditAggroMul, sZombieSpawnMul, sNightDangerMul, sYieldMul, sRespawnMul, sPalWorkMul, sPalHungerMul,
  sPalStaminaDrain, sPalStaminaRegen, sBreedingMul, sMutationMul, sCaptureMul, sBossMul, sXpMul, sGoldMul, sRaidMul, sPopMul,
  type WorldPresetKey, type WorldSettingKey, type SaddleDef,
} from './frontier';
import { World, type VoxelHit, type POI } from './world';
import {
  buildPlayerModel, buildPalModel, buildZombieModel, buildHumanModel, buildToolMesh, animateCreature, makeGhost, G,
  type CreatureModel, type ZombieType,
} from './models';
import {
  TRADER_DEFS, TRADER_KINDS, traderAccepts, itemValue, BANDIT_DEFS, villageGuardDef, villagerDef, villageStyle,
  MINE_INFO, isMineType, MINE_MAX_LEVEL, mineWorkerCap, mineSpeedMult, mineStorageCap, mineUpgradeCost,
  palTemperament, TEMPER_LABELS, EVENT_DEFS, EVENT_KINDS, type TraderKind, type BanditType, type Temperament, type WorldEventKind, type DepositKind,
} from './social';
import { buildStructureModel, type StructureAnim } from './structures';
import { createVoxelMaterials, type VoxelMaterials } from './textures';
import { AudioFX } from './audio';
import { UI } from './ui/ui';
import { createNewState, loadState, saveState, hasSave, decodeSeedCode } from './save';
import * as EX from './expansions';
import * as EXR from './expansions-runtime';
import * as ECON from './econ-runtime';
import * as PALDEX from './paldex';
import { clamp, smoothstep, hash2, hashString, RNG, dist2d } from './core/rng';
import type { GameState, PalInstance, StructureData, Cost, Quality, Element, Job, BaseData, EggData, TraderState, GroundLoot, HumanWorker } from './types';

const CS = 16;
const CAM_DIST = 5.5;
const CAM_ANCHOR_Y = 1.45;
const CAM_MIN_ORBIT_PITCH = 0.12;
const MINE_SNAP_CONE = 0.24;
const MINE_SNAP_MAX_YAW = 0.6;
const MINE_SNAP_MAX_PITCH = 0.45;
const BATTERY_POWER_SECONDS = 300;
const BATTERY_BANK_MAX = 8;
const ELEMENT_LIST = ['grass', 'fire', 'water', 'earth', 'electric', 'ice', 'dark', 'flying', 'neutral'] as const;

interface Mob {
  uid: string;
  kind: 'wildpal' | 'pal' | 'zombie' | 'npc';
  // expansion: wild Pal temperament + NPC (villager, trader, guard, bandit) data
  temper?: Temperament; behavior?: string; behaviorT?: number;
  npcType?: string; faction?: 'village' | 'bandit' | 'recruited'; npcHome?: string; npcRole?: string; traderId?: string; humanId?: string;
  villagePoiId?: string; ranged?: boolean; eventTag?: string; lootTier?: number; scheduleSpot?: number;
  speciesId?: string;
  species?: PalSpecies;
  // follow-up expansion flags
  questId?: string; finalBoss?: boolean; quickRole?: string;
  ztype?: ZombieType;
  name: string;
  level: number;
  hp: number; maxHp: number; atk: number; def: number; spd: number; workSpeed: number;
  elements: Element[];
  traits: string[];
  x: number; y: number; z: number; yaw: number;
  group: THREE.Group;
  model: CreatureModel;
  height: number;
  state: string; stateTimer: number; attackCd: number; thinkTimer: number;
  homeX: number; homeZ: number; targetX: number; targetZ: number; moveX: number; moveZ: number;
  aggro: boolean; aggroUntil: number; boss: boolean; rarity: number;
  palUid?: string; baseId?: string; stationId?: string; jobOverride: string; workStuck: number; combatUntil: number;
  knockX: number; knockZ: number; fuse: number; blockCd: number; alertedUntil: number; raid: boolean;
  captureOk?: boolean; captureMesh?: THREE.Object3D; captureTier?: number;
  idleTimer: number; splash: number;
}
interface Projectile {
  group: THREE.Group; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; kind: 'orb' | 'arrow' | 'sphere'; dmg: number; speed: number;
  target?: Mob; source: string; alive: boolean; onArrive?: () => void; age: number;
  forPlayer?: boolean;
}
interface FX { mesh: THREE.Object3D; vx: number; vy: number; vz: number; life: number; maxLife: number; grav: number; spin: number }
interface StructInst { data: StructureData; obj: THREE.Group; anim: StructureAnim; light?: { color: string; intensity: number; dist: number }; baseY: number; seed: number }

const uid = (): string => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const STATION_RECIPES: Record<string, { input?: [string, number][]; output: [string, number][]; cycle: number; label: string }> = {
  logging_station: { output: [['wood', 2]], cycle: 7, label: 'chopping wood' },
  mining_station: { output: [['stone', 2]], cycle: 8, label: 'mining stone' },
  sawmill: { input: [['wood', 1]], output: [['planks', 2]], cycle: 5, label: 'sawing planks' },
  stone_cutter: { input: [['stone', 2]], output: [['stone_bricks', 1]], cycle: 6, label: 'cutting stone bricks' },
  furnace: { input: [['wood', 1]], output: [['charcoal', 1]], cycle: 5, label: 'making charcoal' },
  smelter: { input: [['iron_ingot', 1], ['coal', 1]], output: [['steel_ingot', 1]], cycle: 7, label: 'making steel' },
  cooking_station: { input: [['meat', 1]], output: [['cooked_meat', 1]], cycle: 6, label: 'cooking meat' },
  medicine_station: { input: [['healing_herb', 2], ['berries', 1]], output: [['medicine', 1]], cycle: 8, label: 'making medicine' },
  cooler: { output: [['ice_shard', 1]], cycle: 12, label: 'gathering ice shards' },
  assembler: { input: [['steel_ingot', 1], ['pal_essence', 1], ['ancient_crystal', 1]], output: [['pal_alloy', 1]], cycle: 9, label: 'forging Pal Alloy' },
};
const BASE_NAMES = ['Wildhaven', 'Emberwatch', 'Tidegarden', 'Skyhold', 'Mosslight', 'Starfall Keep'];
const ZOMBIE_NAMES: Record<ZombieType, string> = {
  standard: 'Zombie', fast: 'Runner', armored: 'Armored Zombie', poison: 'Blight Zombie', explosive: 'Blast Zombie',
  giant: 'Giant Zombie', cave: 'Cave Ghoul', skeleton: 'Skeleton', spider: 'Cave Spider', boss: 'Raid Boss',
};
const HOTBAR_PREF: Record<string, number> = { pickaxe: 0, axe: 1, sword: 2, hammer: 2, bow: 3, crossbow: 3, block: 4, sphere: 5, food: 6, armor: 7 };

export class Game {
  ui!: UI;
  audio = new AudioFX();
  isTouch = false;
  mode: 'menu' | 'loading' | 'playing' | 'paused' = 'menu';
  state!: GameState;
  world!: World;
  scene!: THREE.Scene;
  camera!: THREE.PerspectiveCamera;
  renderer!: THREE.WebGLRenderer;
  canvas!: HTMLCanvasElement;
  clock = new THREE.Clock();
  mats!: VoxelMaterials;
  private loopBound = false;
  private last = 0;

  // environment
  hemi!: THREE.HemisphereLight;
  ambient!: THREE.AmbientLight;
  sun!: THREE.DirectionalLight;
  sunTarget!: THREE.Object3D;
  skyDome!: THREE.Mesh;
  skyMat!: THREE.ShaderMaterial;
  sunMesh!: THREE.Mesh;
  moonMesh!: THREE.Mesh;
  stars!: THREE.Points;
  starMat!: THREE.PointsMaterial;
  clouds: THREE.Mesh[] = [];
  weatherPts!: THREE.Points;
  weatherMat!: THREE.PointsMaterial;
  weatherPos!: Float32Array;
  weatherKind: 'clear' | 'rain' | 'snow' | 'ash' = 'clear';
  weatherTimer = 20;
  lightPool: THREE.PointLight[] = [];
  hour = 7; dayNumber = 1; isNight = false; dayFactor = 1; underground = false; skyExposure = 1;
  private envT = 0;

  // player / runtime
  playerModel!: CreatureModel & { toolGroup: THREE.Group };
  placedKeys = new Set<string>();
  structs = new Map<string, StructInst>();
  lootBags = new Map<string, THREE.Group>();
  private lootCooldown = new Map<string, number>();
  private lootDisarmed = new Set<string>();
  private lootCollectT = 0.2;
  private nearestLoot: GroundLoot | null = null;
  palMobs = new Map<string, Mob>();
  wildMobs: Mob[] = [];
  zombies: Mob[] = [];
  npcs: Mob[] = [];
  /** Session memory of defeated or despawned NPC keys (cleared camps persist in state). */
  deadNpcs = new Set<string>();
  /** Active dynamic world event (runtime only; rewards and cleared camps persist in state). */
  event: { kind: WorldEventKind; title: string; desc: string; x: number; z: number; endsAt: number; total: number; resolved: boolean; reward: boolean; poiId?: string; baseId?: string; structureId?: string } | null = null;
  private eventNextT = 38; private eventT = 0; private npcSpawnT = 2; private distantT = 0; private npcThinkT = 0;
  projectiles: Projectile[] = [];
  fxs: FX[] = [];
  activeBoss: Mob | null = null;
  baseRings = new Map<string, THREE.LineLoop>();
  structHp = new Map<string, number>();
  private aimHit: VoxelHit | null = null;
  private mineSnapAt = 0;
  private mineSnapResumeAt = 0;
  private touchLookActive = false;
  private mineSnapSuppressed = false;
  private aimMob: Mob | null = null;
  private lockedTarget: Mob | null = null;
  private lockKind: 'attack' | 'ball' = 'attack';
  private lockedUntil = 0;
  private mobSnapAt = 0;
  private aimMobHitY = 0;
  private nearestStruct: StructInst | null = null;
  private nearestNpc: Mob | null = null;
  private targetBox!: THREE.LineSegments;
  private targetFill!: THREE.Mesh;
  private targetColor = '';
  private targetText = '';
  private promptText: string | null = null;
  placing: { kind: 'block' | 'structure'; id: string; rot: number; entry: BuildEntry; ghost: THREE.Object3D; ghostMat: THREE.MeshBasicMaterial; valid: boolean; tx: number; ty: number; tz: number; px: number; pz: number; movingId?: string } | null = null;
  mining = { key: '', progress: 0, total: 1, hitSoundT: 0, particleT: 0 };
  crafting: { recipeId: string; start: number; end: number } | null = null;
  playerVel = new THREE.Vector3();
  onGround = false;
  dodgeT = 0; dodgeCd = 0; dodgeX = 0; dodgeZ = 0; hurtFlashT = 0; attackAnimT = 0; lastHurt = -10;
  walkDist = 0; stepSoundT = 0;
  private autosaveT = 0; private objectiveT = 0; private hudMinimapT = 0; private exploredT = 0;
  private wildSpawnT = 1; private zombieSpawnT = 2; private raidSpawnT = 0;
  raidToSpawn = 0; raidSpawned = 0; private raidWave = 0;
  private growlT = 3; private blockHits = new Map<string, number>();
  private pendingSeed: number | null = null;
  private menuQuality: Quality = 'medium';
  private startTime = 0;
  private uiRefreshT = 0; private crystalSrc: { x: number; y: number; z: number } | null = null; private envT2 = 0;
  // follow-up expansion runtime state
  siege: { week: number; total: number; spawned: number; spawnT: number; baseId: string; endsAt: number } | null = null;
  dungeonRun: { key: string; name: string; x: number; y: number; z: number; wave: number; totalWaves: number; toSpawn: number; spawned: number; spawnT: number; clears: number; startedAt: number; endsAt: number; aliveCheckT: number; portal: boolean; lastX: number; lastZ: number } | null = null;
  storm = false; tutorialMoved = false; tutorialT = 0;
  // mount system runtime (player rides a deployed companion Pal)
  mount: { palUid: string; kind: MountKind; saddle: string; speed: number; stamina: number; maxStamina: number; flying: boolean; grounded: boolean; vy: number; name: string; modelH: number } | null = null;
  private spoilT = 0; private thirstT = 0;
  // economy expansion runtime flags
  _econReady = false; _econNeedT = 0; _econMobT = 0;

  // input
  keys = new Set<string>();
  joy = { x: 0, y: 0 };
  input = { primary: false, attack: false, mine: false, dragging: false, lastMX: 0, lastMY: 0, dragDist: 0 };
  pointerLocked = false;
  jumpQueued = false; jumpBufferT = 0; coyoteT = 0; hurtIFrames = 0; lavaT = 0; starveT = 0; private lastHeldKey = ''; heroAtkCd = 0; private toastT: Record<string, number> = {};

  constructor() {
    this.audio = new AudioFX();
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.menuQuality = this.isTouch ? 'low' : 'medium';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !this.isTouch, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.isTouch ? 68 : 62, window.innerWidth / window.innerHeight, 0.08, 360);
    this.clock = new THREE.Clock();
    this.mats = createVoxelMaterials(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));
    this.setupEnvironment();
    this.ui = new UI(this);
    this.ui.init();
    this.bindGlobalEvents();
    if (!this.loopBound) { this.loopBound = true; requestAnimationFrame((t) => this.loop(t)); }
  }

  // -------------------------------------------------------------------------
  // Renderer + sky + lights
  // -------------------------------------------------------------------------
  private setupEnvironment(): void {
    this.scene.background = new THREE.Color('#79b8e8');
    this.scene.fog = new THREE.Fog('#a9d4ee', 28, 84);
    this.hemi = new THREE.HemisphereLight('#cfe9ff', '#5e5a46', 0.95);
    this.scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight('#9ab8ff', 0.22);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight('#fff1d4', 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 180;
    this.sun.shadow.camera.left = -38; this.sun.shadow.camera.right = 38; this.sun.shadow.camera.top = 38; this.sun.shadow.camera.bottom = -38;
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.045;
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sun, this.sunTarget);
    this.sun.target = this.sunTarget;

    // gradient sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { topColor: { value: new THREE.Color('#3e8ee2') }, horizonColor: { value: new THREE.Color('#c5e9ff') } },
      vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vPos; void main(){ float h = normalize(vPos).y; float t = pow(clamp(h * 1.15 + 0.05, 0.0, 1.0), 0.62); gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0); }',
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 20, 14), this.skyMat);
    this.skyDome.renderOrder = -10; this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
    this.sunMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 1), new THREE.MeshBasicMaterial({ color: '#fff3b0', fog: false, toneMapped: false }));
    this.moonMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 1), new THREE.MeshBasicMaterial({ color: '#dbe8ff', fog: false, toneMapped: false }));
    this.scene.add(this.sunMesh, this.moonMesh);
    // stars
    const starPos: number[] = [];
    const srng = new RNG(424242);
    for (let i = 0; i < 420; i++) {
      const az = srng.next() * Math.PI * 2, el = Math.acos(1 - srng.next() * 0.92);
      const r = 258;
      starPos.push(Math.cos(az) * Math.sin(el) * r, Math.cos(el) * r, Math.sin(az) * Math.sin(el) * r);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#eaf3ff', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat); this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.scene.add(this.stars);
    // clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, fog: false, depthWrite: false });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cloudMat);
      c.userData.cx = (i * 47) % 190 - 95; c.userData.cz = (i * 71) % 190 - 95; c.userData.cy = 46 + (i % 4) * 6;
      c.scale.set(15 + (i % 3) * 7, 3.4, 9 + (i % 4) * 3);
      this.clouds.push(c); this.scene.add(c);
    }
    // weather particles
    const N = 650;
    this.weatherPos = new Float32Array(N * 3);
    const rng = new RNG(777);
    for (let i = 0; i < N; i++) { this.weatherPos[i * 3] = (rng.next() - 0.5) * 38; this.weatherPos[i * 3 + 1] = rng.next() * 26; this.weatherPos[i * 3 + 2] = (rng.next() - 0.5) * 38; }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(this.weatherPos, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: '#c4e5ff', size: 0.13, transparent: true, opacity: 0.65, depthWrite: false, sizeAttenuation: true });
    this.weatherPts = new THREE.Points(wg, this.weatherMat); this.weatherPts.frustumCulled = false; this.weatherPts.visible = false;
    this.scene.add(this.weatherPts);
    // pool of handheld lights used by torches, campfires, stations and crystals
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight('#ffb347', 0, 14, 1.7);
      l.position.set(0, -100, 0);
      this.lightPool.push(l); this.scene.add(l);
    }
    const tg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.003, 1.003, 1.003));
    this.targetBox = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#ffe37a', transparent: true, opacity: 0.95 }));
    this.targetBox.visible = false; this.targetBox.renderOrder = 6; this.scene.add(this.targetBox);
    this.targetFill = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), new THREE.MeshBasicMaterial({ color: '#ffe37a', transparent: true, opacity: 0.15, depthWrite: false }));
    this.targetFill.visible = false; this.targetFill.renderOrder = 5; this.scene.add(this.targetFill);
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  applySettings(): void {
    if (!this.state) return;
    const q = QUALITY_SETTINGS[this.state.settings.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.shadowMap.enabled = q.shadows;
    this.sun.castShadow = q.shadows;
    if (this.sun.shadow.mapSize.x !== q.shadowSize) {
      this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.audio.setEnabled(this.state.settings.sound);
    this.resize();
  }

  // -------------------------------------------------------------------------
  // Starting, saving and leaving worlds
  // -------------------------------------------------------------------------
  startNewFromMenu(seedText: string): void {
    const trimmed = seedText.trim();
    let seed = Math.floor(Math.random() * 2147483647);
    if (trimmed) {
      const sc = decodeSeedCode(trimmed);
      if (sc !== null) seed = sc;
      else { const n = Number(trimmed); seed = Number.isFinite(n) && n !== 0 ? Math.abs(Math.floor(n)) : Math.floor(hashString(trimmed, 991) * 2147483647); }
    }
    this.pendingSeed = seed;
    this.startGame();
  }
  continueFromMenu(): void {
    this.pendingSeed = null;
    this.startGame(true);
  }

  async startGame(savedFromDisk = false): Promise<void> {
    if (this.mode === 'loading') return;
    const prevMode = this.mode;
    this.mode = 'loading';
    this.audio.unlock();
    this.ui.showLoading(true, 'Shaping the Wildlands…', 0);
    await new Promise((r) => setTimeout(r, 45));
    try {
      if (prevMode === 'playing' || prevMode === 'paused') this.persistAndExit(false);
      this.disposeSession();
      let saved: GameState | null = null;
      if (savedFromDisk) {
        saved = loadState();
        if (!saved) { this.ui.toast('No saved world found. Starting fresh.', 'error'); }
      }
      let seed: number;
      let quality: Quality;
      if (saved) {
        seed = saved.seed; quality = saved.settings.quality; this.state = saved;
      } else {
        seed = this.pendingSeed ?? Math.floor(Math.random() * 2147483647);
        quality = this.menuQuality; this.pendingSeed = null;
      }
      this.world = new World(this.scene, this.mats, seed);
      if (saved) {
        this.world.importMods(saved.modifications || []);
      } else {
        this.state = createNewState(seed, quality, this.world.spawn);
        if (this.ui.menuWorld) this.state.settings.world = JSON.parse(JSON.stringify(this.ui.menuWorld));
        // New worlds only show tutorial hints when the player turned them on at the title screen.
        this.state.tutorialOff = !this.ui.menuTutorial;
        this.state.tutorialStep = 0;
      }
      this.mount = null;
      this.applySettings();
      this.placedKeys = new Set(this.state.placed);
      // restore structures and bases, or spawn loot caches for a new world
      for (const s of this.state.structures) this.spawnStructureRuntime(s);
      // restore ground loot bags (remove expired death bags)
      this.state.groundLoot = this.state.groundLoot.filter(b => !(b.expireAt !== undefined && this.state.worldTime >= b.expireAt));
      for (const b of this.state.groundLoot) this.spawnLootBagMesh(b);
      if (!saved) {
        for (const poi of this.world.pois) {
          if (!poi.loot) continue;
          this.state.structures.push({ id: `loot_${poi.id}`, type: 'loot_cache', x: poi.x, y: poi.y, z: poi.z, rot: (hashString(poi.id, 4) * 4) | 0, tier: poi.loot, poiId: poi.id });
        }
        for (const s of this.state.structures) if (s.type === 'loot_cache') this.spawnStructureRuntime(s);
        this.state.explored = [`${Math.floor(this.world.spawn.x / CS)},${Math.floor(this.world.spawn.z / CS)}`];
      }
      this.refreshBaseRings();
      this.ui.showLoading(true, 'Raising mountains and caverns…', 0.04);
      await new Promise((r) => setTimeout(r, 20));
      const p = this.state.player;
      if (!saved) {
        p.x = this.world.spawn.x; p.z = this.world.spawn.z;
        p.y = this.world.heights[Math.floor(p.x) + Math.floor(p.z) * WORLD_SIZE] + 1.1;
      }
      this.world.loadRadiusSync(p.x, p.z, QUALITY_SETTINGS[this.state.settings.quality].radius, (progress) => {
        this.ui.showLoading(true, 'Raising mountains and caverns…', 0.05 + progress * 0.85);
      });
      if (!saved) {
        // clear a tiny clearing so the explorer never spawns inside a tree
        const bx = Math.floor(p.x), bz = Math.floor(p.z);
        const gy = this.world.heights[bx + bz * WORLD_SIZE];
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let y = gy + 1; y <= gy + 3; y++) {
          if (this.world.getBlock(bx + dx, y, bz + dz) !== B.BEDROCK) this.world.setBlock(bx + dx, y, bz + dz, B.AIR, true);
        }
        this.world.flushDirty();
        p.x = bx + 0.5; p.z = bz + 0.5; p.y = worldTop(this.world, p.x, p.z) + 0.05;
        p.respawnX = p.x; p.respawnY = p.y; p.respawnZ = p.z;
      }
      this.playerModel = buildPlayerModel();
      this.scene.add(this.playerModel.root);
      this.updateHeldTool();
      // restore deployed Pals
      for (const pal of this.state.pals) if (pal.location !== 'box') this.spawnPalEntity(pal, true);
      EXR.restoreExpansionOnLoad(this);
      this._econReady = false; this._econNeedT = 0; this._econMobT = 0;
      ECON.econRestoreOnLoad(this); this._econReady = true;
      this.tutorialMoved = false; this.tutorialT = 0;
      this.ui.showLoading(true, 'Waking the creatures…', 0.95);
      await new Promise((r) => setTimeout(r, 15));
      this.underground = false;
      this.playerVel.set(0, 0, 0);
      this.onGround = false;
      this.mode = 'playing';
      this.startTime = performance.now();
      this.clock.getDelta();
      this.autosaveT = 0; this.objectiveT = 0;
      // spawn an initial group of Pals and let the world settle
      this.zombieSpawnT = 1.5; this.wildSpawnT = 0.2;
      for (let i = 0; i < 4; i++) this.spawnWildPal();
      this.updateCamera(0.016);
      this.updateEnvironment(0.016);
      this.updateAim();
      this.ui.showHud(true);
      this.ui.hideMenu();
      this.ui.showLoading(false);
      this.saveGame(false);
      this.ui.toast(saved ? 'Welcome back to the Wildlands.' : this.isTouch ? 'Aim with the crosshair. Tap MINE to gather wood.' : 'Click the world to capture your mouse. Aim and hold left click to gather wood.', 'info');
    } catch (err) {
      console.error(err);
      this.mode = 'menu';
      this.ui.showLoading(false);
      this.ui.toast('The world failed to load. Try a new world.', 'error');
    }
  }

  private persistAndExit(reload = true): void {
    if (this.state && this.world) this.saveGame(false);
    this.mode = 'menu';
    if (reload) window.location.reload();
  }

  saveGame(manual = false): void {
    if (!this.state || !this.world || this.mode === 'menu' || this.mode === 'loading') return;
    const p = this.state.player;
    p.x = clamp(p.x, 2, WORLD_SIZE - 3); p.z = clamp(p.z, 2, WORLD_SIZE - 3);
    this.state.modifications = this.world.exportMods();
    this.state.placed = [...this.placedKeys];
    const ok = saveState(this.state);
    if (manual) this.ui.toast(ok ? 'World saved.' : 'Could not save. Browser storage may be full.', ok ? 'good' : 'error');
  }

  quitToTitle(): void {
    this.saveGame(false);
    this.mode = 'menu';
    window.location.reload();
  }

  private disposeSession(): void {
    this.cancelPlacing();
    for (const m of [...this.wildMobs, ...this.zombies, ...this.npcs, ...this.palMobs.values()]) this.removeMob(m);
    this.wildMobs = []; this.zombies = []; this.npcs = []; this.palMobs.clear();
    this.event = null; this.eventNextT = 38; this.npcSpawnT = 2; this.distantT = 0;
    this.siege = null; this.dungeonRun = null; this.mount = null;
    for (const p of this.projectiles) this.scene.remove(p.group);
    this.projectiles = [];
    for (const f of this.fxs) this.scene.remove(f.mesh);
    this.fxs = [];
    for (const m of this.lootBags.values()) this.scene.remove(m);
    this.lootBags.clear(); this.lootCooldown.clear(); this.lootDisarmed.clear(); this.nearestLoot = null;
    this.structHp.clear();
    for (const s of this.structs.values()) this.scene.remove(s.obj);
    this.structs.clear();
    for (const r of this.baseRings.values()) { this.scene.remove(r); r.geometry.dispose(); (r.material as THREE.Material).dispose(); }
    this.baseRings.clear();
    if (this.playerModel) this.scene.remove(this.playerModel.root);
    this.activeBoss = null; this.ui.setBoss(null);
    if (this.world) { this.world.dispose(); this.world = null as unknown as World; }
    this.blockHits.clear();
    this.crafting = null;
    this.lockedTarget = null; this.lockedUntil = 0;
  }

  // -------------------------------------------------------------------------
  // Events, main loop and frame update
  // -------------------------------------------------------------------------
  private bindGlobalEvents(): void {
    window.addEventListener('resize', () => this.resize());
    const resizeForOrientation = () => { this.resize(); window.setTimeout(() => this.resize(), 150); };
    window.addEventListener('orientationchange', resizeForOrientation);
    if (window.screen && window.screen.orientation) window.screen.orientation.addEventListener('change', resizeForOrientation);
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.joy.x = 0; this.joy.y = 0; this.input.primary = false; this.input.mine = false; this.input.attack = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('mousedown', (e) => this.onCanvasDown(e));
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { this.input.primary = false; this.input.dragging = false; this.input.dragDist = 0; }
    });
    document.addEventListener('mousemove', (e) => {
      if (this.mode !== 'playing' || this.ui?.modalOpen) return;
      if (document.pointerLockElement === this.canvas) this.rotateCamera(e.movementX, e.movementY);
      else if (this.input.dragging && !this.isTouch) {
        this.input.dragDist += Math.abs(e.movementX) + Math.abs(e.movementY);
        this.rotateCamera(e.movementX, e.movementY);
        // Hold still to mine without mouse capture; drag to look around instead.
        if (this.input.dragDist > 7 && this.input.primary) this.input.primary = false;
      }
    });
    window.addEventListener('wheel', (e) => {
      if (this.mode !== 'playing' || this.ui.modalOpen || this.isTouch) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectHotbar((this.state.selectedSlot + dir + 8) % 8);
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (this.pointerLocked) this.input.dragging = false;
    });
    window.addEventListener('pagehide', () => { if (this.mode === 'playing' || this.mode === 'paused') this.saveGame(false); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && (this.mode === 'playing' || this.mode === 'paused')) this.saveGame(false); });
  }

  private requestLock(): void {
    if (this.isTouch) return;
    try {
      const req = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (req && typeof req.catch === 'function') req.catch(() => { /* drag-look fallback stays active */ });
    } catch { /* drag-look fallback */ }
  }

  private onCanvasDown(e: MouseEvent): void {
    if (this.mode !== 'playing' || this.ui.modalOpen || this.isTouch) return;
    e.preventDefault();
    if (document.pointerLockElement !== this.canvas) {
      this.requestLock();
      this.input.dragging = true; this.input.dragDist = 0;
      // Start the action immediately even if mouse capture is blocked; a drag cancels mining and turns the view.
    }
    if (e.button === 0) {
      if (this.placing) this.placeCurrent(); else this.input.primary = true;
    } else if (e.button === 2) {
      if (this.placing) this.placeCurrent(); else this.quickRightClick();
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const ae = document.activeElement as HTMLElement | null;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) {
      if (e.code === 'Escape') ae.blur();
      return;
    }
    if (this.mode === 'menu' || this.mode === 'loading') return;
    if (e.code === 'Escape') {
      if (this.ui.modalOpen) this.ui.closePanel();
      else if (this.placing) this.cancelPlacing();
      else this.ui.openPanel(this.mode === 'paused' ? 'pause' : 'pause');
      return;
    }
    if (this.mode !== 'playing') return;
    if (this.ui.modalOpen) {
      if (e.code === 'KeyB' && this.ui.panel === 'build') this.ui.closePanel();
      else if ((e.code === 'KeyI' || e.code === 'Tab') && this.ui.panel === 'inventory') this.ui.closePanel();
      else if ((e.code === 'KeyP' || e.code === 'KeyM') && this.ui.panel === 'pals') this.ui.closePanel();
      else if (e.code === 'KeyX' && this.ui.panel === 'paldex') this.ui.closePanel();
      return;
    }
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyB': this.ui.openPanel('build'); break;
      case 'KeyI': case 'Tab': this.ui.openPanel('inventory'); break;
      case 'KeyP': this.ui.openPanel('pals'); break;
      case 'KeyX': this.ui.openPanel('paldex'); break;
      case 'KeyM': this.ui.openPanel('pals', { tab: 'base' }); break;
      case 'KeyF': this.toggleMount(); break;
      case 'KeyT': this.ui.openPanel('tech'); break;
      case 'KeyE': this.interact(); break;
      case 'KeyC': this.throwSphere(); break;
      case 'KeyR': if (this.placing) this.rotatePlacing(); else this.quickUseSelected(); break;
      case 'KeyQ': this.tryDodge(); break;
      case 'Space': this.jumpQueued = true; break;
      default:
        if (e.code.startsWith('Digit')) { const n = Number(e.code.slice(5)); if (n >= 1 && n <= 8) this.selectHotbar(n - 1); }
    }
  }

  /** Camera look input, used by mouse, drag and touch swipe. Touch uses its own speed and settings. */
  rotateCamera(dx: number, dy: number, fromTouch = false): void {
    if (!this.state) return;
    const ctl = this.ui?.controls;
    const base = fromTouch ? (ctl?.touchSens ?? 1) : (this.state.settings.sensitivity || 1);
    const s = 0.0023 * base;
    const p = this.state.player;
    p.camYaw -= dx * s * (ctl?.invertX ? -1 : 1);
    // Negative pitch looks up (up to ~77 degrees); positive pitch looks down.
    p.camPitch = clamp(p.camPitch + dy * s * (this.state.settings.invertY ? -1 : 1), -1.35, 1.18);
  }

  private loop(_now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.mode === 'playing') this.update(dt);
    if (this.world && this.mode !== 'menu' && this.mode !== 'loading') this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number): void {
    if (!this.state || !this.world || !this.playerModel) return;
    this.updateCrafting(dt);
    if (this.ui.modalOpen) {
      this.ui.updateHud(dt);
      this.updateTerritoryRings();
      return;
    }
    const now = performance.now() / 1000;
    this.state.sessionTime += dt;
    this.state.worldTime += dt;
    this.updateResearch();
    this.spoilT -= dt;
    if (this.spoilT <= 0) { this.spoilT = 1.0; this.updateSpoilage(); }
    this.hurtFlashT = Math.max(0, this.hurtFlashT - dt);
    this.hurtIFrames = Math.max(0, this.hurtIFrames - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.attackAnimT = Math.max(0, this.attackAnimT - dt);
    this.updatePlayer(dt);
    this.updateLootBags(dt);
    this.world.streamTick(this.state.player.x, this.state.player.z, QUALITY_SETTINGS[this.state.settings.quality].radius, 6);
    this.updateAim();
    this.updatePlacing();
    this.updateActionInput(dt);
    this.updateWildPals(dt, now);
    this.updateNpcs(dt, now);
    this.updateEvents(dt);
    this.updateDistant(dt);
    this.updatePalWorkers(dt, now);
    this.updateZombies(dt, now);
    this.updateDefenses(dt);
    this.updateProjectiles(dt);
    this.updateFX(dt);
    this.updateBaseTick(dt);
    this.updateEnvironment(dt);
    EXR.updateExpansion(this, dt);
    ECON.econUpdate(this, dt);
    this.updateTerritoryRings();
    this.updateExploration(dt);
    this.objectiveT -= dt;
    if (this.objectiveT <= 0) { this.objectiveT = 1.2; this.checkObjective(); this.updateBossUi(); }
    this.autosaveT += dt;
    if (this.autosaveT > 25) { this.autosaveT = 0; this.saveGame(false); }
    this.ui.updateHud(dt);
    this.audio.update(dt, this.isNight, this.underground);
  }

  countAffordable(cost: Cost[]): boolean { return parseCost(cost, this.state.inv).ok; }

  /** Materials for building: bag plus every storage chest (Storage Chest, Golden Chest, chest pieces). */
  buildStock(): Record<string, number> {
    const stock: Record<string, number> = { ...this.state.inv };
    for (const s of this.state.structures) {
      if (!isStorageChestType(s.type) || !s.stock) continue;
      for (const [id, n] of Object.entries(s.stock)) {
        if ((n || 0) > 0) stock[id] = (stock[id] || 0) + n;
      }
    }
    return stock;
  }

  /** True when the pack plus storage chests can pay a build cost. */
  canAffordBuild(cost: Cost[]): boolean {
    return parseCost(cost, this.buildStock()).ok;
  }

  /** Pay a build cost from the pack first, then from storage chests. */
  payBuildCost(cost: Cost[]): boolean {
    if (!this.canAffordBuild(cost)) return false;
    const st = this.state;
    for (const c of cost) {
      let left = c.count;
      if (c.item === 'anywood') {
        left -= consumeLogs(st.inv, left);
        for (const s of st.structures) {
          if (left <= 0) break;
          if (!isStorageChestType(s.type) || !s.stock) continue;
          left -= consumeLogs(s.stock, left);
        }
      } else {
        const takeBag = Math.min(left, st.inv[c.item] || 0);
        if (takeBag > 0) {
          st.inv[c.item] = (st.inv[c.item] || 0) - takeBag;
          if (st.inv[c.item] <= 0) delete st.inv[c.item];
          left -= takeBag;
        }
        for (const s of st.structures) {
          if (left <= 0) break;
          if (!isStorageChestType(s.type) || !s.stock) continue;
          const have = s.stock[c.item] || 0;
          if (have <= 0) continue;
          const take = Math.min(left, have);
          s.stock[c.item] = have - take;
          if (s.stock[c.item] <= 0) delete s.stock[c.item];
          left -= take;
        }
      }
      if (left > 0) return false;
    }
    return true;
  }

  private updateCrafting(dt: number): void {
    if (!this.crafting) return;
    const now = performance.now();
    if (now >= this.crafting.end) {
      const id = this.crafting.recipeId;
      this.crafting = null;
      this.finishCraft(id);
    }
  }

  // -------------------------------------------------------------------------
  // Player movement, collisions and camera
  // -------------------------------------------------------------------------
  canCollide(x: number, y: number, z: number): boolean {
    const r = 0.3;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r);
    const y0 = Math.floor(y + 0.03), y1 = Math.floor(y + 1.72);
    for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) {
      if (xx < 0 || zz < 0 || xx >= WORLD_SIZE || zz >= WORLD_SIZE) return true;
      const id = this.world.getBlock(xx, yy, zz);
      if (id !== B.AIR && id !== B.WATER && id !== B.LAVA) return true;
    }
    return false;
  }

  private updatePlayer(dt: number): void {
    const p = this.state.player;
    const t = performance.now() / 1000;
    if (this.mount) { this.updateMount(dt); return; }
    const stamDrain = sStaminaDrain(this.state), stamRegen = sStaminaRegen(this.state);
    let ix = this.joy.x, iz = this.joy.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    const il = Math.hypot(ix, iz);
    if (il > 1) { ix /= il; iz /= il; }
    const fwdX = -Math.sin(p.camYaw), fwdZ = -Math.cos(p.camYaw);
    const rightX = Math.cos(p.camYaw), rightZ = -Math.sin(p.camYaw);
    let mx = fwdX * iz + rightX * ix, mz = fwdZ * iz + rightZ * ix;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const moving = il > 0.05;
    const feetId = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.15), Math.floor(p.z));
    const waistId = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.9), Math.floor(p.z));
    const inWater = feetId === B.WATER || waistId === B.WATER;
    const inLava = feetId === B.LAVA || waistId === B.LAVA;
    const wantSprint = moving && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Sprint')) && p.stamina > 0.5 && !inWater;
    let speed = wantSprint ? 6.9 : 4.45;
    if (inWater) speed *= 0.62;
    if (p.hunger <= 0) speed *= 0.82;
    if (p.thirst <= 0) speed *= 0.9;
    // carry weight: overweight explorers slow down (0 setting removes the limit entirely)
    const capW = sCarryCap(this.state);
    if (Number.isFinite(capW)) {
      const usedW = inventoryWeight(this.state.inv);
      if (usedW > capW) speed *= Math.max(0.42, 1 - ((usedW - capW) / Math.max(1, capW)) * 0.75);
    }
    if (wantSprint) p.stamina = Math.max(0, p.stamina - dt * 8.5 * stamDrain);
    else p.stamina = Math.min(100, p.stamina + dt * (moving ? 8 : 14) * stamRegen);
    let dx = 0, dz = 0;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      dx = this.dodgeX * 11 * dt; dz = this.dodgeZ * 11 * dt;
      p.stamina = Math.max(0, p.stamina - dt * 6 * stamDrain);
    } else if (moving) {
      dx = mx * speed * dt; dz = mz * speed * dt;
      const targetYaw = Math.atan2(-mx, -mz);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 14);
      this.walkDist += Math.hypot(dx, dz);
    }
    // jump / swim: buffer the tap briefly and allow a short coyote window after leaving ground.
    // This keeps JUMP working while walking over block edges and when tapping just before landing.
    const jumpHeld = this.keys.has('Space') || this.keys.has('Jump') || this.keys.has('TouchJump');
    if (this.jumpQueued) { this.jumpBufferT = 0.18; this.jumpQueued = false; }
    this.jumpBufferT = Math.max(0, this.jumpBufferT - dt);
    if (this.jumpBufferT > 0) {
      const jCost = 4 * stamDrain;
      if (inWater) { this.playerVel.y = Math.max(this.playerVel.y, 3.4); this.jumpBufferT = 0; }
      else if ((this.onGround || this.coyoteT > 0) && p.stamina >= jCost) {
        this.playerVel.y = 7.9; p.stamina -= jCost; this.onGround = false; this.coyoteT = 0; this.jumpBufferT = 0;
      }
    }
    if (inWater) {
      this.playerVel.y -= 6.5 * dt;
      if (jumpHeld) this.playerVel.y = Math.min(3.8, this.playerVel.y + 23 * dt);
      this.playerVel.y = Math.max(this.playerVel.y, -3.6);
    } else {
      this.playerVel.y -= 24 * dt;
      this.playerVel.y = Math.max(this.playerVel.y, -36);
    }
    // X axis with automatic 1-block step
    const wasGrounded = this.onGround || inWater;
    let nx = clamp(p.x + dx, 2.2, WORLD_SIZE - 2.2);
    if (!this.canCollide(nx, p.y, p.z)) p.x = nx;
    else if (wasGrounded && dx !== 0 && !this.canCollide(nx, p.y + 1.02, p.z) && !this.canCollide(p.x, p.y + 1.02, p.z)) { p.y += 1.02; p.x = nx; }
    let nz = clamp(p.z + dz, 2.2, WORLD_SIZE - 2.2);
    if (!this.canCollide(p.x, p.y, nz)) p.z = nz;
    else if (wasGrounded && dz !== 0 && !this.canCollide(p.x, p.y + 1.02, nz) && !this.canCollide(p.x, p.y + 1.02, p.z)) { p.y += 1.02; p.z = nz; }
    // Y axis
    const prevVy = this.playerVel.y;
    const ny = p.y + prevVy * dt;
    if (!this.canCollide(p.x, ny, p.z)) {
      p.y = ny;
      this.onGround = false;
    } else if (prevVy < 0) {
      p.y = Math.floor(ny) + 1;
      if (!this.canCollide(p.x, p.y, p.z)) { /* valid landing */ }
      this.onGround = true;
      if (prevVy < -13.5 && !inWater) this.hurtPlayer((-prevVy - 13) * 1.7, 'fall');
      this.playerVel.y = 0;
    } else {
      this.playerVel.y = 0;
    }
    if (this.onGround && this.playerVel.y < 0) this.playerVel.y = 0;
    if (this.onGround) this.coyoteT = 0.14; else this.coyoteT = Math.max(0, this.coyoteT - dt);
    // hazards
    this.lavaT -= dt;
    if (inLava && this.lavaT <= 0) { this.lavaT = 0.65; this.hurtPlayer(9, 'lava'); }
    // hunger, thirst, regeneration and starvation (each follows its world setting)
    const hungerMul = sHungerMul(this.state), thirstMul = sThirstMul(this.state);
    if (hungerMul <= 0) p.hunger = 100;
    else p.hunger = Math.max(0, p.hunger - dt * (wantSprint ? 0.19 : 0.115) * hungerMul);
    if (thirstMul <= 0) p.thirst = 100;
    else p.thirst = Math.max(0, p.thirst - dt * (wantSprint ? 0.16 : 0.085) * thirstMul);
    if (p.hunger > 55 && p.thirst > 25 && p.hp < p.maxHp && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + dt * 0.3);
    this.starveT -= dt;
    if (hungerMul > 0 && p.hunger <= 0 && this.starveT <= 0) { this.starveT = 1.6; this.hurtPlayer(2, 'hunger'); }
    this.thirstT -= dt;
    if (thirstMul > 0 && p.thirst <= 0 && this.thirstT <= 0) { this.thirstT = 2.2; this.hurtPlayer(1.6, 'thirst'); }
    if (p.y < 0) this.hurtPlayer(50, 'void');
    // model
    const pm = this.playerModel;
    pm.root.position.set(p.x, p.y + (inWater ? -0.06 : 0), p.z);
    pm.root.rotation.y = p.yaw;
    this.updateHeldTool();
    const movingAmp = moving || this.dodgeT > 0 ? (wantSprint ? 1.22 : 0.82) : 0;
    animateCreature(pm, t, movingAmp, this.attackAnimT > 0 || (this.mining.progress > 0 && (this.input.mine || this.input.primary)) ? 'attack' : 'idle', dt);
    this.updateCamera(dt);
  }

  private updateCamera(_dt: number): void {
    const p = this.state.player;
    const tx = p.x, ty = p.y + CAM_ANCHOR_Y, tz = p.z;
    // Orbit stays at or above shoulder height; negative pitch tilts the view and aim upward instead of sinking the camera.
    const orbitPitch = clamp(p.camPitch, CAM_MIN_ORBIT_PITCH, 1.18);
    const cosP = Math.cos(orbitPitch);
    const ox = Math.sin(p.camYaw) * cosP * CAM_DIST, oy = Math.sin(orbitPitch) * CAM_DIST, oz = Math.cos(p.camYaw) * cosP * CAM_DIST;
    const len = Math.hypot(ox, oy, oz);
    const dir = _vDir.set(ox / len, oy / len, oz / len);
    let dist = len;
    const origin = _vOrigin.set(tx, ty, tz);
    const hit = this.world.raycastSolid(origin, dir, len + 0.2);
    if (hit && hit.dist < len) dist = Math.max(1.1, hit.dist - 0.25);
    const cx = tx + dir.x * dist, cy = ty + dir.y * dist, cz = tz + dir.z * dist;
    this.camera.position.set(cx, cy, cz);
    // True look direction: the crosshair points along yaw and pitch, so you can aim at the sky and at high blocks.
    const cp = Math.cos(p.camPitch), sp = Math.sin(p.camPitch);
    const ax = -Math.sin(p.camYaw) * cp, ay = -sp, az = -Math.cos(p.camYaw) * cp;
    this.camera.lookAt(cx + ax * 8, cy + ay * 8, cz + az * 8);
  }

  tryDodge(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen || this.dodgeCd > 0 || this.mount) return;
    const p = this.state.player;
    if (p.stamina < 12 || !this.onGround) return;
    let ix = this.joy.x, iz = this.joy.y;
    if (this.keys.has('KeyW')) iz += 1; if (this.keys.has('KeyS')) iz -= 1;
    if (this.keys.has('KeyD')) ix += 1; if (this.keys.has('KeyA')) ix -= 1;
    const fwdX = -Math.sin(p.camYaw), fwdZ = -Math.cos(p.camYaw), rightX = Math.cos(p.camYaw), rightZ = -Math.sin(p.camYaw);
    let mx = fwdX * iz + rightX * ix, mz = fwdZ * iz + rightZ * ix;
    const l = Math.hypot(mx, mz);
    if (l < 0.1) { mx = fwdX; mz = fwdZ; } else { mx /= l; mz /= l; }
    this.dodgeX = mx; this.dodgeZ = mz; this.dodgeT = 0.27; this.dodgeCd = 1.15; this.hurtIFrames = 0.4;
    p.stamina -= 12;
    this.audio.swing();
  }

  hurtPlayer(dmg: number, _source: string): void {
    if (this.mode !== 'playing' || this.hurtIFrames > 0 || this.dodgeT > 0) return;
    const p = this.state.player;
    if (p.hp <= 0) return;
    // world settings: Player Damage Taken scales everything; Enemy Damage scales hostile hits; Night Danger boosts undead at night
    let mul = sPlayerDamageMul(this.state);
    if (mul <= 0) return;
    const hostile = _source === 'pal' || _source === 'zombie' || _source === 'bandit' || _source === 'explosion';
    if (hostile) mul *= sEnemyDamageMul(this.state);
    if (this.isNight && (_source === 'zombie' || _source === 'explosion')) mul *= sNightDangerMul(this.state);
    const scaled = dmg * mul;
    if (scaled <= 0) return;
    const armor = this.state.equipment.armor ? (ITEMS[this.state.equipment.armor]?.armor || 0) : 0;
    const real = Math.max(1, scaled - armor * 0.65);
    p.hp = Math.max(0, p.hp - real);
    this.hurtIFrames = 0.4; this.hurtFlashT = 0.45;
    this.audio.hurt(); this.ui.hurtFlash(); this.vibrate(30);
    if (p.hp <= 0) this.respawnPlayer();
  }

  /** Short vibration on hits and block breaks, when the device and player allow it. */
  vibrate(pattern: number | number[]): void {
    if (!this.ui?.controls?.vibrate) return;
    try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch { /* ignore */ }
  }

  private respawnPlayer(): void {
    const p = this.state.player;
    const deathX = p.x, deathZ = p.z;
    const deathY = this.underground ? p.y : worldTop(this.world, deathX, deathZ) + 0.05;
    p.x = p.respawnX; p.z = p.respawnZ;
    const top = worldTop(this.world, p.x, p.z);
    p.y = Math.max(p.respawnY, top) + 0.1;
    p.hp = Math.max(20, Math.round(p.maxHp * 0.65)); p.stamina = 100; p.hunger = Math.max(25, p.hunger);
    this.playerVel.set(0, 0, 0); this.dodgeT = 0; this.hurtIFrames = 1.5; this.jumpBufferT = 0; this.coyoteT = 0;
    this.zombies.forEach((z) => { z.aggro = false; z.aggroUntil = 0; });
    this.ui.toast('You were overwhelmed... but the Wildlands give you another chance.', 'error');
    if (this.state.settings.deathBag) {
      const dropped: Record<string, number> = {};
      for (const [id, n] of Object.entries(this.state.inv)) {
        if (n <= 0) continue;
        const drop = Math.ceil(n * 0.5);
        if (drop > 0) dropped[id] = drop;
        const left = n - drop;
        if (left > 0) this.state.inv[id] = left; else delete this.state.inv[id];
      }
      if (Object.keys(dropped).length) {
        this.spawnLootBag(dropped, deathX, deathY, deathZ, { expireAt: this.state.worldTime + 630, death: true });
        this.ui.toast('Hard mode: half of each pack stack fell into a death bag at the place you fell. Walk back within about 10 minutes to recover it.', 'error');
      }
    }
    this.updateCamera(0.016);
  }

  addXp(amount: number): void {
    const p = this.state.player;
    p.xp += amount * sXpMul(this.state);
    let need = 60 + (p.level - 1) * 45;
    while (p.xp >= need) {
      p.xp -= need; p.level++; p.maxHp += 8; p.hp = Math.min(p.maxHp, p.hp + 12);
      this.state.techPoints += 2;
      need = 60 + (p.level - 1) * 45;
      this.audio.levelUp(); this.ui.toast(`Level up! You reached level ${p.level}. Max health increased. +2 technology points.`, 'good');
      this.burst(this.state.player.x, this.state.player.y + 1.2, this.state.player.z, '#ffe27a', 12, 3.5);
    }
  }

  palTechAtkMul(): number { return techUnlocked(this.state, 'pal_combat_training') ? 1.12 : 1; }
  addTechPoints(n: number, silent = true): void {
    if (!this.state || n <= 0) return;
    this.state.techPoints += n;
    if (!silent) this.ui.toast(`+${n} technology point${n > 1 ? 's' : ''}. Press T to open the Technology tree.`, 'good');
  }

  /** Raid Frequency setting: 0 = no raids, 1-79 = every other night, 80+ = every night. */
  raidAllowedTonight(): boolean {
    const w = wsVal(this.state, 'raidFrequency');
    if (w <= 0) return false;
    if (w >= 80) return true;
    return this.dayNumber % 2 === 0;
  }

  private updateExploration(_dt: number): void {
    this.exploredT -= _dt;
    if (this.exploredT > 0) return;
    this.exploredT = 0.6;
    const p = this.state.player;
    const cx = Math.floor(p.x / CS), cz = Math.floor(p.z / CS);
    const key = `${cx},${cz}`;
    if (!this.state.explored.includes(key)) {
      this.state.explored.push(key);
      if (this.state.explored.length > 300) this.state.explored.shift();
    }
    const bio = this.world.columnBiome(Math.floor(p.x), Math.floor(p.z));
    if (bio.id !== 0 && !this.state.visitedBiomes.includes(bio.key)) {
      this.state.visitedBiomes.push(bio.key);
      this.ui.toast(`Discovered: ${bio.name}`, 'good');
      this.addXp(20);
    }
    const surf = this.world.surfaceHeight(Math.floor(p.x), Math.floor(p.z));
    const depth = Math.max(0, Math.round(surf - p.y));
    if (p.y < surf - 4 && depth > this.state.stats.deepest) this.state.stats.deepest = depth;
  }

  // -------------------------------------------------------------------------
  // Sky, day/night cycle, weather, lights and structure animation
  // -------------------------------------------------------------------------
  private updateEnvironment(dt: number): void {
    if (!this.world) return;
    const p = this.state.player;
    const t = performance.now() / 1000;
    const dayT = (this.state.worldTime % DAY_LENGTH) / DAY_LENGTH;
    this.hour = dayT * 24;
    this.dayNumber = Math.floor(this.state.worldTime / DAY_LENGTH) + 1;
    this.isNight = this.hour >= 19 || this.hour < 5.5;
    this.envT2 -= dt;
    if (this.envT2 <= 0) {
      this.envT2 = 0.25;
      let covered = p.y < this.world.surfaceHeight(Math.floor(p.x), Math.floor(p.z)) - 4;
      if (!covered) {
        const px = Math.floor(p.x), pz = Math.floor(p.z);
        for (let y = Math.floor(p.y + 3); y <= Math.floor(p.y + 11); y++) {
          const id = this.world.getBlock(px, y, pz);
          if (id !== B.AIR && id !== B.WATER && id !== B.LAVA && !(id >= B.OAK_LEAVES && id <= B.ANCIENT_LEAVES)) { covered = true; break; }
        }
      }
      this.underground = covered;
    }
    // ---- raid scheduler ----
    const raid = this.state.raid;
    if (!this.isNight && this.hour >= 5 && this.hour < 19) {
      if (raid.active) this.endRaid(this.raidSpawned >= this.raidToSpawn && this.zombies.filter(z => z.raid).length === 0);
      raid.warned = false;
    }
    if (this.isNight && !raid.active && !raid.warned && this.hour >= 19.25 && this.dayNumber >= 2 && this.raidAllowedTonight() && raid.lastDay !== this.dayNumber && this.state.bases.length > 0) {
      raid.warned = true; raid.day = this.dayNumber;
      this.ui.toast('Raid scouts sighted! Zombies attack your base at 20:00. Ready defenses and combat Pals!', 'error');
      this.audio.raid();
    }
    if (raid.warned && !raid.active && raid.day === this.dayNumber && raid.lastDay !== this.dayNumber && this.hour >= 20) this.startRaid();
    if (raid.active) {
      const daytime = this.hour >= 5 && this.hour < 19;
      const raidLeft = this.zombies.filter(z => z.raid).length;
      const allSpawned = this.raidSpawned >= this.raidToSpawn;
      if (daytime) this.endRaid(allSpawned && raidLeft === 0);
      else if (allSpawned && raidLeft === 0) this.endRaid(true);
    }

    // ---- sun / moon direction ----
    const angle = (dayT - 0.25) * Math.PI * 2;
    const sunDir = new THREE.Vector3(Math.cos(angle) * 0.82, Math.sin(angle), 0.34).normalize();
    const elev = sunDir.y;
    const dayF = smoothstep(-0.07, 0.22, elev);
    this.dayFactor = dayF;
    const under = this.underground;
    const underF = under ? 0.12 : 1;
    const dusk = Math.max(0, 1 - Math.abs(elev) / 0.3);
    const cTop = _colA.copy(_cNightTop).lerp(_cDayTop, dayF).lerp(_cDuskTop, dusk * 0.55 * underF);
    const cHor = _colB.copy(_cNightHor).lerp(_cDayHor, dayF).lerp(_cDuskHor, dusk * 0.72 * underF);
    if (under) { cTop.set('#04070e'); cHor.set('#0a111a'); }
    this.skyMat.uniforms.topColor.value.copy(cTop);
    this.skyMat.uniforms.horizonColor.value.copy(cHor);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(cHor);
    const radius = QUALITY_SETTINGS[this.state.settings.quality].radius;
    fog.near = under ? 7 : radius * 16 * 0.5;
    fog.far = under ? 42 : radius * 16 * 0.98;
    this.renderer.setClearColor(cHor);
    this.hemi.color.copy(cHor).lerp(_cWhite, 0.25);
    this.hemi.groundColor.set(under ? '#0a0c12' : this.isNight ? '#1a1e2a' : '#5b5742');
    this.hemi.intensity = (0.38 + dayF * 0.68) * (under ? 0.45 : 1);
    this.ambient.intensity = under ? 0.2 : 0.18 + dayF * 0.06;
    const lightDir = elev > -0.02 ? sunDir : _vDir.copy(sunDir).multiplyScalar(-1);
    this.sun.position.set(p.x + lightDir.x * 75, p.y + lightDir.y * 75 + 6, p.z + lightDir.z * 75);
    this.sunTarget.position.set(p.x, p.y, p.z);
    this.sunTarget.updateMatrixWorld();
    if (elev > -0.02) {
      this.sun.color.copy(_cSunLow).lerp(_cSunHigh, smoothstep(0.02, 0.35, elev));
      this.sun.intensity = (0.28 + dayF * 2.15) * underF;
    } else {
      this.sun.color.set('#9fbaff');
      this.sun.intensity = 0.62 * underF;
    }
    this.sun.castShadow = this.renderer.shadowMap.enabled && !under && elev > 0.04;
    // sky objects follow camera
    this.skyDome.position.copy(this.camera.position);
    this.sunMesh.position.copy(this.camera.position).addScaledVector(sunDir, 236);
    this.moonMesh.position.copy(this.camera.position).addScaledVector(sunDir, -236);
    this.sunMesh.visible = elev > -0.12 && !under; this.moonMesh.visible = elev < 0.08 && !under;
    this.stars.position.copy(this.camera.position);
    this.starMat.opacity = clamp(1 - dayF * 1.35, 0, 1) * (under ? 0 : 0.95);
    this.stars.visible = this.starMat.opacity > 0.02;
    this.clouds.forEach((c, i) => {
      c.userData.cx += dt * (0.55 + (i % 3) * 0.15);
      if (c.userData.cx > 110) c.userData.cx = -110;
      c.position.set(p.x + c.userData.cx, p.y + c.userData.cy, p.z + c.userData.cz);
      c.visible = !under;
    });
    // ---- weather ----
    this.weatherTimer -= dt;
    const bio = this.world.columnBiome(Math.floor(p.x), Math.floor(p.z));
    if (this.weatherTimer <= 0) {
      let next: 'clear' | 'rain' | 'snow' | 'ash' = 'clear';
      if (bio.weather === 'snow') next = 'snow'; else if (bio.weather === 'ash') next = 'ash';
      else if (bio.weather === 'rain') next = Math.random() < 0.42 ? 'rain' : 'clear';
      else next = Math.random() < 0.12 ? 'rain' : 'clear';
      this.setWeather(next);
    }
    this.updateWeatherParticles(dt);
    // ---- water, emissive blocks ----
    this.mats.updateWater(t);
    this.mats.emissivePulse(t);
    this.updateStructureAnimations(dt, t);
    this.updateLightPool(t);
  }

  private setWeather(kind: 'clear' | 'rain' | 'snow' | 'ash'): void {
    this.weatherKind = kind;
    this.weatherTimer = 45 + Math.random() * 55;
    this.weatherPts.visible = kind !== 'clear';
    if (kind === 'rain') { this.weatherMat.color.set('#bfe5ff'); this.weatherMat.size = 0.11; this.weatherMat.opacity = 0.62; }
    else if (kind === 'snow') { this.weatherMat.color.set('#ffffff'); this.weatherMat.size = 0.25; this.weatherMat.opacity = 0.9; }
    else if (kind === 'ash') { this.weatherMat.color.set('#ffb066'); this.weatherMat.size = 0.15; this.weatherMat.opacity = 0.75; }
  }

  private updateWeatherParticles(dt: number): void {
    if (this.weatherKind === 'clear') { this.weatherPts.visible = false; return; }
    const p = this.state.player;
    this.weatherPts.visible = !this.underground;
    if (this.underground) return;
    const kind = this.weatherKind;
    const speed = kind === 'rain' ? 26 : kind === 'snow' ? 3.2 : 1.8;
    const driftX = kind === 'rain' ? -2.2 : kind === 'snow' ? 1.2 : 1.8;
    const arr = this.weatherPos;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += driftX * dt; arr[i + 1] -= speed * dt; arr[i + 2] += (kind === 'snow' ? Math.sin(arr[i + 1] * 0.6 + i) * 0.5 : 0.4) * dt;
      if (arr[i + 1] < -2) {
        arr[i] = (Math.random() - 0.5) * 38; arr[i + 1] = 22 + Math.random() * 5; arr[i + 2] = (Math.random() - 0.5) * 38;
      }
    }
    this.weatherPts.position.set(p.x, p.y, p.z);
    (this.weatherPts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateStructureAnimations(dt: number, t: number): void {
    for (const s of this.structs.values()) {
      const a = s.anim;
      for (const f of a.flames) {
        if (f.userData.fy === undefined) f.userData.fy = f.position.y;
        f.scale.setScalar(0.9 + Math.sin(t * 9 + s.seed) * 0.12);
        f.position.y = (f.userData.fy as number) + Math.sin(t * 11 + s.seed) * 0.035;
      }
      for (const f of a.float) {
        if (f.userData.fy === undefined) f.userData.fy = f.position.y;
        f.position.y = (f.userData.fy as number) + Math.sin(t * 2.1 + s.seed) * 0.11;
        f.rotation.y += dt * 0.6;
      }
      const axis: 'x' | 'y' | 'z' = (s.data.type === 'stone_cutter' || s.data.type === 'sawmill') ? 'x' : (s.data.type === 'assembler' || s.data.type === 'pal_gear') ? 'z' : 'y';
      for (const o of a.spin) {
        if (s.data.type === 'turret' && o === a.rotor) continue;
        o.rotation[axis] += dt * 2.0;
      }
      if (a.crops) {
        const prog = clamp((s.data.progress || 0), 0.1, 1);
        a.crops.scale.y = 0.3 + prog * 0.75;
      }
    }
  }

  private updateLightPool(t: number): void {
    const p = this.state.player;
    const sources: { x: number; y: number; z: number; color: string; intensity: number; dist: number; d: number }[] = [];
    const lightInfo: Record<string, [string, number, number, number]> = {
      torch: ['#ffb45a', 28, 14, 1.45], campfire: ['#ff9a45', 38, 16, 0.85], watchtower: ['#ffd27a', 24, 16, 5.2],
      furnace: ['#ff8a3c', 16, 10, 0.9], smelter: ['#6fe0ff', 16, 10, 1.0], palbox: ['#6fe0ff', 15, 11, 2.3],
      healing_station: ['#7ff0c3', 12, 9, 1.3], incubator: ['#8fe9ff', 10, 8, 1.0], loot_cache: ['#ffcf6a', 12, 9, 0.9],
    };
    for (const s of this.structs.values()) {
      const info = lightInfo[s.data.type];
      if (!info) continue;
      if (s.data.type === 'loot_cache') {
        if (s.data.opened || (s.data.tier || 1) < 2) continue;
      }
      const d = Math.hypot(s.data.x - p.x, s.data.z - p.z);
      if (d > 36) continue;
      sources.push({ x: s.data.x, y: s.data.y + info[3], z: s.data.z, color: s.data.type === 'loot_cache' && (s.data.tier || 1) >= 3 ? '#ff7ab8' : info[0], intensity: info[1], dist: info[2], d });
    }
    if (sources.length < 5) {
      // find a glowing crystal nearby when deep underground
      if (this.envT2 <= 0.02 || !this.crystalSrc) {
        this.crystalSrc = null;
        const cx = Math.floor(p.x), cy = Math.floor(p.y), cz = Math.floor(p.z);
        outer: for (let dy = -4; dy <= 6; dy += 2) for (let dz = -6; dz <= 6; dz += 2) for (let dx = -6; dx <= 6; dx += 2) {
          if (this.world.getBlock(cx + dx, cy + dy, cz + dz) === B.CRYSTAL) { this.crystalSrc = { x: cx + dx + 0.5, y: cy + dy + 0.5, z: cz + dz + 0.5 }; break outer; }
        }
      }
      if (this.crystalSrc) {
        const c = this.crystalSrc;
        sources.push({ x: c.x, y: c.y, z: c.z, color: '#8f6bff', intensity: 20, dist: 11, d: Math.hypot(c.x - p.x, c.z - p.z) + 0.5 });
      }
    }
    sources.sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.lightPool.length; i++) {
      const l = this.lightPool[i];
      const s = sources[i];
      if (!s) { l.intensity = 0; l.position.set(0, -100, 0); continue; }
      l.position.set(s.x, s.y, s.z);
      l.color.set(s.color);
      l.distance = s.dist;
      l.intensity = s.intensity * (0.9 + Math.sin(t * 9 + i) * 0.08);
    }
  }

  // -------------------------------------------------------------------------
  // Aiming, target information, mining, building previews and structural support
  // -------------------------------------------------------------------------
  throttledToast(msg: string, key: string, ms = 1400, kind: 'info' | 'error' | 'good' = 'error'): void {
    const now = performance.now();
    if ((this.toastT[key] || 0) > now) return;
    this.toastT[key] = now + ms;
    this.ui.toast(msg, kind);
  }

  private setTargetText(text: string): void {
    if (text === this.targetText) return;
    this.targetText = text;
    this.ui.setTarget(text);
  }

  /** Block under the crosshair that is in reach, or null. */
  private castBlockAim(): VoxelHit | null {
    if (!this.world || !this.state) return null;
    const p = this.state.player;
    const dir = this.camera.getWorldDirection(_vDir);
    const origin = _vOrigin.copy(this.camera.position);
    for (let tries = 0; tries < 4; tries++) {
      const hit = this.world.raycast(origin, dir, 34);
      if (!hit || hit.id === B.WATER || hit.id === B.LAVA) break;
      const cx = hit.x + 0.5, cz = hit.z + 0.5;
      const dPlayer = Math.hypot(cx - p.x, (hit.y + 0.5) - (p.y + 1), cz - p.z);
      if (dPlayer > 7.3) break;
      const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
      const front = (cx - p.x) * fx + (cz - p.z) * fz;
      // Blocks high overhead stay mineable even when they sit slightly behind the player.
      const overhead = (hit.y + 0.5) > p.y + 2.4;
      if (!overhead && front < -1.2 && dPlayer > 2.0) { origin.addScaledVector(dir, hit.dist + 0.08); continue; }
      return hit;
    }
    return null;
  }

  /** True when the pack can mine this block. */
  private isMineable(def: BlockDef | undefined): boolean {
    return !!def && def.id !== 0 && Number.isFinite(def.hardness) && this.canMineWithPack(def);
  }

  private aimBlockUsable(): boolean {
    const hit = this.aimHit;
    return !!hit && this.isMineable(BLOCKS[hit.id]);
  }

  /** True when the line from the camera reaches this block before any other solid block. */
  private mineLineClear(cam: THREE.Vector3, dir: THREE.Vector3, dist: number, tx: number, ty: number, tz: number): boolean {
    if (!this.world) return false;
    const origin = _vOrigin.copy(cam);
    for (let tries = 0; tries < 6; tries++) {
      const hit = this.world.raycast(origin, dir, dist);
      if (!hit) return false;
      if (hit.id === B.WATER || hit.id === B.LAVA) { origin.addScaledVector(dir, hit.dist + 0.08); continue; }
      return hit.x === tx && hit.y === ty && hit.z === tz;
    }
    return false;
  }

  /**
   * Touch MINE aim help: find the reachable block the pack can mine that is
   * closest to the crosshair, turn the camera onto it and return its hit.
   */
  private touchMineSnap(): VoxelHit | null {
    if (!this.world || !this.state) return null;
    const p = this.state.player;
    const now = performance.now();
    if (now < this.mineSnapAt) return null;
    this.mineSnapAt = now + 90;
    const fwd = this.camera.getWorldDirection(_vDir);
    const cam = this.camera.position;
    const minDot = Math.cos(MINE_SNAP_CONE);
    const chestY = p.y + 1;
    const anchorY = p.y + CAM_ANCHOR_Y;
    const cy = anchorY + CAM_DIST * Math.sin(CAM_MIN_ORBIT_PITCH);
    const orbitR = CAM_DIST * Math.cos(CAM_MIN_ORBIT_PITCH);
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    const reach = 7.25;
    let bestX = -1, bestY = 0, bestZ = 0, bestScore = Infinity, bestYaw = p.camYaw, bestPitch = 0, bestOverhead = false;
    const x0 = Math.max(0, Math.floor(p.x - reach)), x1 = Math.min(WORLD_SIZE - 1, Math.floor(p.x + reach));
    const z0 = Math.max(0, Math.floor(p.z - reach)), z1 = Math.min(WORLD_SIZE - 1, Math.floor(p.z + reach));
    const y0 = Math.max(1, Math.floor(chestY - reach)), y1 = Math.min(WORLD_HEIGHT - 1, Math.floor(chestY + reach));
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const id = this.world.getBlock(x, y, z);
      if (id === B.AIR) continue;
      const def = BLOCKS[id];
      if (!def || def.liquid) continue;
      const bx = x + 0.5, by = y + 0.5, bz = z + 0.5;
      const dPlayer = Math.hypot(bx - p.x, by - chestY, bz - p.z);
      if (dPlayer > reach) continue;
      // Same facing rule as castBlockAim: skip blocks behind the player, except high overhead ones.
      const overhead = by > p.y + 2.0;
      if (overhead && p.camPitch > 0.25) continue; // do not pull the view up while looking at the ground
      if (!overhead && (bx - p.x) * fx + (bz - p.z) * fz < -1.2 && dPlayer > 2.0) continue;
      const tx = bx - cam.x, ty = by - cam.y, tz = bz - cam.z;
      const dCam = Math.hypot(tx, ty, tz);
      if (dCam < 0.6) continue;
      const dot = (tx * fwd.x + ty * fwd.y + tz * fwd.z) / dCam;
      // Overhead blocks use a wider cone and turn limit, so MINE can reach ceilings directly above you.
      if (overhead ? dot < 0.05 : dot < minDot) continue;
      const score = Math.acos(Math.min(1, dot)) + dPlayer * 0.01 + (overhead ? 0.05 : 0);
      if (score >= bestScore) continue;
      _vSnapTo.set(tx / dCam, ty / dCam, tz / dCam);
      if (!this.mineLineClear(cam, _vSnapTo, dCam, x, y, z) || !this.isMineable(def)) continue;
      // Aim from the opposite side of the player. Skip blocks that would swing the view too far.
      const ax = bx - p.x, az = bz - p.z;
      const flat = Math.hypot(ax, az);
      const dy = by - anchorY;
      const levelPitch = -Math.atan2(by - cy, flat + orbitR);
      const wantYaw = flat > 1e-4 ? Math.atan2(-ax, -az) : p.camYaw;
      // Looking level or up keeps the shoulder-height camera; looking down puts the camera behind the view line.
      const wantPitch = clamp(levelPitch > CAM_MIN_ORBIT_PITCH ? -Math.asin(clamp(dy / (Math.hypot(flat, dy) || 1), -1, 1)) : levelPitch, -1.35, 1.18);
      if (overhead) {
        // Overhead blocks need no horizontal turn: keep the current yaw and only tilt the view up.
        bestScore = score; bestX = x; bestY = y; bestZ = z; bestYaw = p.camYaw; bestPitch = wantPitch; bestOverhead = true;
        continue;
      }
      const yawTurn = Math.abs(Math.atan2(Math.sin(wantYaw - p.camYaw), Math.cos(wantYaw - p.camYaw)));
      if (yawTurn > MINE_SNAP_MAX_YAW || Math.abs(wantPitch - p.camPitch) > MINE_SNAP_MAX_PITCH) continue;
      bestScore = score; bestX = x; bestY = y; bestZ = z; bestYaw = wantYaw; bestPitch = wantPitch; bestOverhead = false;
    }
    if (bestX < 0) return null;
    const oldYaw = p.camYaw, oldPitch = p.camPitch;
    const bx = bestX + 0.5, by = bestY + 0.5, bz = bestZ + 0.5;
    p.camYaw = bestYaw;
    p.camPitch = bestPitch;
    this.updateCamera(0);
    // If a wall shortened the camera arm, refine from the real camera position.
    for (let i = 0; i < 2; i++) {
      const c = this.camera.position;
      const dx = bx - c.x, ddy = by - c.y, dz = bz - c.z;
      const len = Math.hypot(dx, ddy, dz) || 1;
      p.camYaw = Math.atan2(-dx, -dz);
      p.camPitch = clamp(-Math.asin(clamp(ddy / len, -1, 1)), -1.35, 1.18);
      this.updateCamera(0);
    }
    const yawTurn = Math.abs(Math.atan2(Math.sin(p.camYaw - oldYaw), Math.cos(p.camYaw - oldYaw)));
    const pitchTurn = Math.abs(p.camPitch - oldPitch);
    const maxYaw = bestOverhead ? 1.35 : MINE_SNAP_MAX_YAW;
    const maxPitch = bestOverhead ? 1.75 : MINE_SNAP_MAX_PITCH;
    const hit = yawTurn <= maxYaw + 0.02 && pitchTurn <= maxPitch + 0.02 ? this.castBlockAim() : null;
    if (hit && hit.x === bestX && hit.y === bestY && hit.z === bestZ) return hit;
    // The block cannot be aimed gently (for example, too steep or behind camera clipping). Put the view back.
    p.camYaw = oldYaw; p.camPitch = oldPitch;
    this.updateCamera(0);
    return null;
  }

  // -------------------------------------------------------------------------
  // Phone aim help: HIT and BALL snap to a near target, with optional target lock
  // -------------------------------------------------------------------------
  private meleeReach(): number {
    const id = this.activeItem();
    const tool = id ? ITEMS[id]?.tool : undefined;
    return tool && ['sword', 'hammer', 'pickaxe', 'axe', 'shovel'].includes(tool.kind) ? 3.3 : 2.55;
  }

  private mobsFor(kind: 'attack' | 'ball'): Mob[] {
    return kind === 'ball' ? this.wildMobs : [...this.zombies, ...this.wildMobs, ...this.npcs];
  }

  private mobTargetValid(m: Mob, kind: 'attack' | 'ball'): boolean {
    if (m.hp <= 0 || m.state === 'capturing' || !this.mobAlive(m)) return false;
    if (kind === 'ball') return m.kind === 'wildpal' && this.wildMobs.includes(m);
    if (m.kind === 'npc' && m.faction !== 'bandit') return false;
    return true;
  }

  private mobPoint(m: Mob): [number, number, number] {
    return [m.x, m.y + (m.height || 1) * 0.55 + (m.model?.hover || 0), m.z];
  }

  /** Turn the camera to a mob. With maxTurn > 0 the camera turns smoothly toward it. */
  private turnCameraToMob(m: Mob, maxTurn = 0): void {
    const p = this.state.player;
    const [tx, ty, tz] = this.mobPoint(m);
    if (maxTurn > 0) {
      const c = this.camera.position;
      const dx = tx - c.x, dy = ty - c.y, dz = tz - c.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const wantYaw = Math.atan2(-dx, -dz);
      const wantPitch = clamp(-Math.asin(clamp(dy / len, -1, 1)), -0.95, 1.18);
      const yawDiff = Math.atan2(Math.sin(wantYaw - p.camYaw), Math.cos(wantYaw - p.camYaw));
      p.camYaw += clamp(yawDiff, -maxTurn, maxTurn);
      p.camPitch = clamp(p.camPitch + clamp(wantPitch - p.camPitch, -maxTurn, maxTurn), -0.95, 1.18);
      this.updateCamera(0);
      return;
    }
    for (let i = 0; i < 2; i++) {
      const c = this.camera.position;
      const dx = tx - c.x, dy = ty - c.y, dz = tz - c.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      p.camYaw = Math.atan2(-dx, -dz);
      p.camPitch = clamp(-Math.asin(clamp(dy / len, -1, 1)), -0.95, 1.18);
      this.updateCamera(0);
    }
  }

  private lockMob(m: Mob, ms: number, kind: 'attack' | 'ball'): void {
    this.lockedTarget = m; this.lockKind = kind; this.lockedUntil = performance.now() + ms;
  }

  /** Keep the camera on the locked target for a short time. A look swipe cancels the lock. */
  private updateTargetLock(now: number): void {
    const m = this.lockedTarget;
    if (!m) return;
    if (!this.ui.controls.targetLock || this.touchLookActive || now > this.lockedUntil || !this.mobTargetValid(m, this.lockKind)) {
      this.lockedTarget = null;
      return;
    }
    const p = this.state.player;
    const maxDist = this.lockKind === 'attack' ? this.meleeReach() + 1.3 : 30;
    if (Math.hypot(m.x - p.x, m.z - p.z) > maxDist) { this.lockedTarget = null; return; }
    this.turnCameraToMob(m, 0.22);
  }

  /** Snap the camera to the best touch target near the crosshair. Used by HIT and BALL. */
  private touchMobSnap(kind: 'attack' | 'ball'): Mob | null {
    if (!this.world || !this.state || !this.ui.touch || !this.ui.controls.aimAssist || this.touchLookActive) return null;
    const p = this.state.player;
    const now = performance.now();
    if (now < this.mobSnapAt) return this.lockedTarget && this.mobTargetValid(this.lockedTarget, this.lockKind) ? this.lockedTarget : null;
    this.mobSnapAt = now + 140;
    const range = kind === 'attack' ? this.meleeReach() + 0.7 : 27;
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    let best: Mob | null = null; let bestScore = Infinity;
    for (const m of this.mobsFor(kind)) {
      if (!this.mobTargetValid(m, kind)) continue;
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      if (Math.abs(m.y - p.y) > (kind === 'attack' ? 3.2 : 9)) continue;
      const front = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
      if (d > 1.4 && front < (kind === 'attack' ? 0 : 0.2)) continue;
      const score = d - front * (kind === 'attack' ? 1.8 : 8);
      if (score < bestScore) { bestScore = score; best = m; }
    }
    if (!best) return null;
    this.turnCameraToMob(best, 0);
    if (this.ui.controls.targetLock) this.lockMob(best, kind === 'attack' ? 2600 : 1900, kind);
    return best;
  }

  private updateAim(): void {
    if (!this.world || !this.state) return;
    this.updateTargetLock(performance.now());
    this.aimHit = this.castBlockAim(); this.aimMob = null;
    // While touch MINE is held, help the crosshair onto a nearby block the pack can mine.
    // Looking up lets the help reach overhead blocks. A look swipe pauses it briefly so it never fights the finger.
    if (this.mineSnapSuppressed && !this.touchLookActive && performance.now() >= this.mineSnapResumeAt) this.mineSnapSuppressed = false;
    const mineFocus = this.input.mine && !this.placing;
    const wantSnap = !this.aimBlockUsable() || this.state.player.camPitch < -0.35;
    if (mineFocus && !this.touchLookActive && !this.mineSnapSuppressed && wantSnap) {
      const snapped = this.touchMineSnap();
      if (snapped) this.aimHit = snapped;
    }
    const blockHit = this.aimHit;
    const p = this.state.player;
    const dir = this.camera.getWorldDirection(_vDir);
    // pick a mob under the reticle (for labels, attacks and sphere aiming); holding MINE stays focused on blocks
    let bestDot = 0; let bestMob: Mob | null = null;
    if (!mineFocus) for (const m of [...this.wildMobs, ...this.zombies, ...this.npcs]) {
      if (m.state === 'capturing') continue;
      const vx = m.x - this.camera.position.x, vy = (m.y + m.height * 0.52 + m.model.hover) - this.camera.position.y, vz = m.z - this.camera.position.z;
      const d = Math.hypot(vx, vy, vz);
      if (d > 34 || d < 0.5) continue;
      const dot = (vx * dir.x + vy * dir.y + vz * dir.z) / d;
      const need = d < 7 ? 0.925 : d < 16 ? 0.968 : 0.98;
      if (dot < need) continue;
      if (blockHit && blockHit.dist < d - 1.2) continue;
      const bonus = m.kind === 'zombie' || m.kind === 'npc' ? 0.012 : 0;
      if (dot + bonus > bestDot) { bestDot = dot + bonus; bestMob = m; }
    }
    this.aimMob = bestMob;
    // nearest interactable structure
    let near: StructInst | null = null; let nearD = 3.7;
    for (const s of this.structs.values()) {
      if (s.data.type === 'torch' || s.data.type === 'campfire' || s.data.type === 'spike_trap' || s.data.type === 'turret' || s.data.type === 'warehouse') continue;
      const d = Math.hypot(s.data.x - p.x, s.data.z - p.z);
      if (d < nearD && Math.abs((s.data.y + 0.8) - (p.y + 0.8)) < 3.0) { nearD = d; near = s; }
    }
    this.nearestStruct = near;
    // nearest ground loot bag
    let nearBag: GroundLoot | null = null; let nearBagD = 3.3;
    for (const b of this.state.groundLoot) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < nearBagD && Math.abs(b.y - p.y) < 3.2) { nearBagD = d; nearBag = b; }
    }
    this.nearestLoot = nearBag;
    // nearest villager, trader or recruited human to talk / trade with
    let nearNpc: Mob | null = null; let nearNpcD = 3.8;
    for (const n of this.npcs) {
      if ((n.faction !== 'village' && n.faction !== 'recruited') || n.hp <= 0) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < nearNpcD && Math.abs(n.y - p.y) < 3.2) { nearNpcD = d; nearNpc = n; }
    }
    this.nearestNpc = nearNpc;
    // target block outline, highlight fill and labels
    if (!this.placing && blockHit && !this.aimMob) {
      const hx = blockHit.x + 0.5, hy = blockHit.y + 0.5, hz = blockHit.z + 0.5;
      this.targetBox.visible = true; this.targetBox.position.set(hx, hy, hz);
      this.targetFill.visible = true; this.targetFill.position.set(hx, hy, hz);
      const aimedDef = BLOCKS[blockHit.id];
      this.setTargetHighlightColor(!!aimedDef && this.canMineWithPack(aimedDef));
    } else {
      this.targetBox.visible = false; this.targetFill.visible = false;
    }
    let label = '';
    if (this.placing) {
      const afford = this.canAffordBuild(this.placing.entry.cost);
      label = `${this.placing.entry.name} — ${!afford ? 'Missing materials' : this.placing.valid ? 'Ready to place' : 'Cannot place here'}`;
    } else if (this.aimMob) {
      const m = this.aimMob;
      const rarity = m.kind === 'wildpal' ? PAL_RARITY[m.rarity] : m.kind === 'npc' && m.faction === 'bandit' ? 'Bandit' : m.kind === 'npc' ? 'Friendly' : '';
      const stars = m.boss ? '★ BOSS · ' : '';
      const temper = m.kind === 'wildpal' && m.temper ? ` · ${TEMPER_LABELS[m.temper]}` : '';
      label = `${stars}${m.name}  Lv.${m.level}  HP ${Math.ceil(m.hp)}/${m.maxHp}  [${m.elements.map(e => ELEMENT_NAMES[e]).join('/')}]${rarity ? ' · ' + rarity : ''}${temper}`;
    } else if (blockHit) {
      const def = BLOCKS[blockHit.id];
      const key = `${blockHit.x},${blockHit.y},${blockHit.z}`;
      const pct = this.mining.key === key ? ` · ${Math.round(this.mining.progress * 100)}%` : '';
      let need = '';
      if (def.tier > 0 && !this.canMineWithPack(def)) need = ` · Needs ${TOOL_TIER_NAMES[def.tier] || 'stronger'} ${def.tool === 'axe' ? 'axe' : def.tool === 'shovel' ? 'shovel' : 'pickaxe'}`;
      const dep = World.oreToDeposit(blockHit.id);
      const depTxt = dep ? ` · ${dep} deposit clue` : '';
      label = `${def.name}${pct}${need}${depTxt}`;
    }
    this.setTargetText(label);
    // interaction prompt
    let prompt: string | null = null;
    if (this.mount) {
      const mt = this.mount;
      const ctl = mt.kind === 'flying'
        ? (mt.flying ? 'Space climb · Q descend / land · Shift sprint flight' : 'Space take off · walk with WASD')
        : mt.kind === 'water' ? 'Move into water to swim · Shift fast swim · Space jump' : 'Space jump · Shift sprint';
      prompt = `Riding ${mt.name} (${mt.kind}) · ${ctl} · Stamina ${Math.round(mt.stamina)}/${mt.maxStamina} · ${this.isTouch ? 'RIDE' : 'F'} dismount`;
    } else if (this.placing) {
      prompt = this.isTouch ? `PLACE: build  ·  ROTATE  ·  B/CANCEL to stop` : `Left click / Right click: build  ·  R: rotate  ·  B or Esc: cancel`;
    } else if (nearNpc) {
      const verb = nearNpc.faction === 'recruited' ? 'Trade with' : nearNpc.npcType?.startsWith('trader') ? 'Trade with' : 'Talk to';
      prompt = `${this.isTouch ? 'INTERACT' : 'E'} · ${verb} ${nearNpc.name}`;
    } else if (this.nearestLoot) {
      prompt = `${this.isTouch ? 'INTERACT' : 'E'} · Open ${this.nearestLoot.death ? 'death bag' : 'loot bag'}`;
    } else if (near) {
      const verb = this.promptVerb(near.data.type);
      if (verb) prompt = `${this.isTouch ? 'INTERACT' : 'E'} · ${verb} ${STRUCTURE_DEFS[near.data.type]?.name || near.data.type}`;
    }
    this.ui.setPrompt(prompt);
  }

  private promptVerb(type: string): string | null {
    if (isMineType(type)) return 'Inspect';
    if (type === 'palbox') return 'Open';
    if (type === 'loot_cache') return 'Search';
    if (type === 'battery_bank') return 'Load battery';
    if (type === 'pal_charger') return 'Electrify Pals';
    if (isStorageChestType(type)) return 'Open';
    if (type === 'market_stall') return 'Market';
    if (type === 'trade_post') return 'Trade routes';
    if (ECON.econIsPieceType(type) || type === 'prefab_cottage' || type === 'prefab_tower') return 'Manage';
    if (type === 'bed') return 'Rest in';
    if (type === 'farm_plot') return 'Tend';
    if (STRUCTURE_DEFS[type]?.station && type !== 'workbench') return 'Craft at';
    if (type === 'workbench') return 'Craft at';
    if (type === 'expedition_portal') return 'Enter';
    if (BREED_FACILITIES[type] || INCUBATOR_TYPES.includes(type)) return 'Manage breeding at';
    if (type === 'feed_box' || type === 'healing_station' || type === 'training_station') return 'Manage';
    return null;
  }

  private updateActionInput(dt: number): void {
    this.heroAtkCd = Math.max(0, this.heroAtkCd - dt);
    if (this.placing) { this.mining.progress = 0; this.mining.key = ''; this.ui.setMiningRing(0, false); return; }
    const active = this.activeItem();
    const tool = active ? ITEMS[active]?.tool : undefined;
    let mineHold = this.input.mine;
    let attackInput = this.input.attack;
    if (this.input.primary) {
      const weapon = !!(tool && ['sword', 'hammer', 'bow', 'crossbow'].includes(tool.kind));
      // A weapon swings at a mob or empty air; when a block is under the crosshair, left click mines it with the best pack tool.
      if (weapon && (this.aimMob || !this.aimHit || this.nearestMeleeMob(3.1))) attackInput = true;
      else if (this.nearestMeleeMob(3.1)) attackInput = true;
      else mineHold = true;
    }
    // Phone HIT aim help: keep a target close to the crosshair, or find the next one while held.
    if (attackInput && this.ui.touch && this.ui.controls.aimAssist && !this.touchLookActive) {
      if (!this.lockedTarget && this.aimMob && this.mobTargetValid(this.aimMob, 'attack') && Math.hypot(this.aimMob.x - this.state.player.x, this.aimMob.z - this.state.player.z) <= this.meleeReach() + 1.1) {
        if (this.ui.controls.targetLock) this.lockMob(this.aimMob, 2400, 'attack');
      } else if (!this.lockedTarget || !this.mobTargetValid(this.lockedTarget, 'attack')) {
        this.touchMobSnap('attack');
      }
    }
    if (attackInput) this.heroAttack();
    if (mineHold) this.mineTick(dt);
    else { this.mining.progress = 0; this.mining.key = ''; }
    this.updateMiningRing();
  }

  /** Effective mining speed; null means the tool cannot mine this block at all. */
  private blockMineSpeed(def: BlockDef, tool: ToolDef | undefined): number | null {
    if (!Number.isFinite(def.hardness)) return null;
    if (def.tier > 0 && (!tool || tool.tier < def.tier)) return null;
    if (def.tool === 'hand') return tool ? Math.max(1.0, tool.speed * 0.85) : 1.0;
    if (tool && tool.kind === def.tool) return tool.speed;
    return 0.55;
  }

  /** Best tool for this block from the whole pack, including tools not on the hotbar. */
  private bestToolForBlock(def: BlockDef): { id: string; speed: number } | null {
    let bestId = '', bestScore = -1, bestSpeed = 0;
    for (const id of Object.keys(this.state.inv)) {
      if ((this.state.inv[id] || 0) <= 0) continue;
      const t = ITEMS[id]?.tool;
      if (!t || this.durabilityOf(id) <= 0) continue;
      const speed = this.blockMineSpeed(def, t);
      if (speed === null) continue;
      const score = speed + (t.kind === def.tool ? 0.001 : 0);
      if (score > bestScore) { bestScore = score; bestId = id; bestSpeed = speed; }
    }
    return bestId ? { id: bestId, speed: bestSpeed } : null;
  }

  private canMineWithPack(def: BlockDef): boolean {
    const active = this.activeItem();
    return this.blockMineSpeed(def, active ? ITEMS[active]?.tool : undefined) !== null || this.bestToolForBlock(def) !== null;
  }

  /** Selects a pack tool, adding it to the hotbar (or replacing a weaker same-kind tool slot) when needed. */
  private selectToolFromPack(id: string): void {
    if (!this.state || (this.state.inv[id] || 0) <= 0) return;
    const hb = this.state.hotbar;
    let idx = hb.indexOf(id);
    if (idx < 0) {
      this.autoHotbar(id);
      idx = hb.indexOf(id);
      if (idx < 0) idx = this.groupSlotFor(id);
      if (idx < 0) { const empty = hb.findIndex(x => x === null); idx = empty >= 0 ? empty : this.state.selectedSlot; }
      hb[idx] = id;
    }
    this.markSeen(id);
    if (this.state.selectedSlot !== idx) this.selectHotbar(idx);
    this.ui.refreshHotbar();
  }

  private setTargetHighlightColor(canMine: boolean): void {
    const color = canMine ? '#ffe37a' : '#ff7f86';
    if (this.targetColor === color) return;
    this.targetColor = color;
    (this.targetBox.material as THREE.LineBasicMaterial).color.set(color);
    (this.targetFill.material as THREE.MeshBasicMaterial).color.set(color);
  }

  private updateMiningRing(): void {
    const hit = this.aimHit;
    if (!hit || this.aimMob || this.placing) { this.ui.setMiningRing(0, false); return; }
    const def = BLOCKS[hit.id];
    if (!def || def.id === 0) { this.ui.setMiningRing(0, false); return; }
    const key = `${hit.x},${hit.y},${hit.z}`;
    const p = this.mining.key === key ? this.mining.progress : 0;
    this.ui.setMiningRing(p, true, !this.canMineWithPack(def));
  }

  private nearestMeleeMob(range: number): Mob | null {
    const p = this.state.player;
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    let best: Mob | null = null; let bestD = range;
    for (const m of [...this.zombies, ...this.wildMobs, ...this.npcs]) {
      if (m.state === 'capturing') continue;
      if (m.kind === 'npc' && m.faction !== 'bandit') continue;
      const dx = m.x - p.x, dz = m.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > bestD || Math.abs(m.y - p.y) > 2.7) continue;
      if (d > 1.25 && (dx * fx + dz * fz) / d < -0.15) continue;
      best = m; bestD = d;
    }
    return best;
  }

  private mineTick(dt: number): void {
    if (!this.aimHit) { this.mining.progress = 0; this.mining.key = ''; return; }
    const hit = this.aimHit;
    const key = `${hit.x},${hit.y},${hit.z}`;
    if (this.mining.key !== key) { this.mining.key = key; this.mining.progress = 0; this.mining.hitSoundT = 0; this.mining.particleT = 0; }
    const def = BLOCKS[hit.id];
    if (!def || def.id === 0) return;
    if (def.hardness === Infinity) { this.throttledToast('Bedrock is indestructible.', 'bedrock'); return; }
    const active = this.activeItem();
    let speed = this.blockMineSpeed(def, active ? ITEMS[active]?.tool : undefined);
    const best = this.bestToolForBlock(def);
    if (best && best.id !== active && (speed === null || best.speed > speed + 0.05)) {
      this.selectToolFromPack(best.id);
      speed = this.blockMineSpeed(def, ITEMS[best.id]?.tool);
      this.throttledToast(`Auto-selected ${ITEMS[best.id].name}.`, 'autotool', 1800, 'info');
    }
    if (speed === null) {
      this.throttledToast(`Needs a ${TOOL_TIER_NAMES[def.tier] || 'stronger'} ${def.tool === 'axe' ? 'axe' : def.tool === 'shovel' ? 'shovel' : 'pickaxe'}.`, 'toolreq');
      return;
    }
    this.mining.progress += dt * speed / def.hardness;
    this.mining.hitSoundT -= dt; this.mining.particleT -= dt;
    if (this.mining.hitSoundT <= 0) {
      this.mining.hitSoundT = 0.24;
      this.audio.mineHit(def.tool === 'pickaxe');
      this.attackAnimT = Math.max(this.attackAnimT, 0.12);
    }
    if (this.mining.particleT <= 0) {
      this.mining.particleT = 0.13;
      this.burst(hit.x + 0.5 + hit.nx * 0.52, hit.y + 0.5 + hit.ny * 0.52, hit.z + 0.5 + hit.nz * 0.52, blockColor(hit.id), 2, 1.4, 0.28);
    }
    if (this.mining.progress >= 1) {
      this.mining.progress = 0; this.mining.key = '';
      this.breakBlock(hit.x, hit.y, hit.z);
      this.vibrate(12);
    }
  }

  private breakBlock(x: number, y: number, z: number): void {
    const id = this.world.getBlock(x, y, z);
    const def = BLOCKS[id];
    if (!def || id === B.AIR || def.hardness === Infinity) return;
    this.world.setBlock(x, y, z, B.AIR, true);
    this.world.flushDirty();
    this.burst(x + 0.5, y + 0.5, z + 0.5, blockColor(id), 7, 2.6);
    this.audio.breakBlock(def.tool === 'pickaxe');
    if (def.drop) {
      const yMul = sYieldMul(this.state);
      const n = Math.round((def.drop.min + Math.floor(Math.random() * (def.drop.max - def.drop.min + 1))) * Math.max(0, yMul));
      if (n > 0 && (def.drop.chance === undefined || Math.random() < def.drop.chance)) this.addItemOrDrop(def.drop.item, n, x + 0.5, y, z + 0.5, false);
    }
    if (id >= B.OAK_LOG && id <= B.ANCIENT_LOG) { this.state.stats.woodGathered++; this.unlock('wood'); }
    if (def.tool === 'pickaxe') this.state.stats.stoneMined++;
    this.tip('mine', 'Hold MINE on a tree or rock. On a phone, MINE snaps to the nearest block you can mine.');
    if (def.tool === 'pickaxe' && def.drop && /(_ore|^coal$|diamond|emerald|ruby|sapphire|amethyst|ancient_crystal|star_shard)$/.test(def.drop.item)) {
      this.tip('ore', 'Smelt ore in a Furnace with coal. Build one from BUILD → Production.');
    }
    if (id === B.BERRY_BUSH) { this.unlock('berries'); if (Math.random() < 0.6) this.addItemOrDrop('seeds', 1, x + 0.5, y, z + 0.5, false); }
    this.addXp(def.xp || 1);
    const key = `${x},${y},${z}`;
    this.placedKeys.delete(key);
    this.checkSupportsAround(x, y, z, false);
    if (def.noise) this.emitNoise(x + 0.5, z + 0.5, 6 + def.noise * 9);
    const active = this.activeItem();
    if (active && ITEMS[active]?.tool) this.useDurability(active, 1);
    // if a structure's supporting block was removed, the structure stays; players can rebuild around it.
  }

  private isBlockFree(tx: number, ty: number, tz: number): boolean {
    const id = this.world.getBlock(tx, ty, tz);
    return id === B.AIR || id === B.WATER || id === B.LAVA;
  }

  private playerOccupiesCell(tx: number, ty: number, tz: number): boolean {
    const p = this.state.player;
    return tx >= Math.floor(p.x - 0.32) && tx <= Math.floor(p.x + 0.32) && tz >= Math.floor(p.z - 0.32) && tz <= Math.floor(p.z + 0.32) && ty >= Math.floor(p.y) && ty <= Math.floor(p.y + 1.72);
  }

  canPlaceBlockAt(tx: number, ty: number, tz: number): boolean {
    if (!this.world || tx < 0 || tz < 0 || tx >= WORLD_SIZE || tz >= WORLD_SIZE || ty < 1 || ty >= WORLD_HEIGHT) return false;
    if (!this.isBlockFree(tx, ty, tz)) return false;
    if (this.playerOccupiesCell(tx, ty, tz)) return false;
    const p = this.state.player;
    return Math.hypot(tx + 0.5 - p.x, ty + 0.5 - (p.y + 1), tz + 0.5 - p.z) <= 7.5;
  }

  startPlacing(kind: 'block' | 'structure', id: string): void {
    if (this.mode !== 'playing' || !this.world) return;
    const entry = BUILD_ENTRIES.find(e => e.kind === kind && e.id === id);
    if (!entry) return;
    const lock = kind === 'structure' ? structureTechLock(this.state, id) : null;
    if (lock) { this.throttledToast(`Research ${lock.name} in the Technology tree (T) to build ${entry.name}.`, 'techlock', 2000, 'error'); this.audio.error(); return; }
    if (this.ui.modalOpen) this.ui.closePanel();
    this.cancelPlacing();
    let ghost: THREE.Object3D; let ghostMat: THREE.MeshBasicMaterial;
    if (kind === 'block') {
      const m = new THREE.MeshBasicMaterial({ color: '#7fe7ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
      ghostMat = m;
      ghost = new THREE.Mesh(new THREE.BoxGeometry(1.005, 1.005, 1.005), m);
      ghost.renderOrder = 5;
    } else {
      const obj = buildStructureModel(id, { tier: 1 });
      const g = makeGhost(obj, '#7fe7ff');
      ghostMat = g.material; ghost = obj;
    }
    ghost.visible = false;
    this.scene.add(ghost);
    this.placing = { kind, id, rot: 0, entry, ghost, ghostMat, valid: false, tx: 0, ty: 0, tz: 0, px: 0, pz: 0 };
    this.audio.click();
    this.ui.refreshIfOpen();
  }

  cancelPlacing(): void {
    if (!this.placing) return;
    this.scene.remove(this.placing.ghost);
    if (this.placing.kind === 'block') (this.placing.ghost as THREE.Mesh).geometry.dispose();
    this.placing.ghostMat.dispose();
    this.placing = null;
    this.setTargetText('');
    this.ui.refreshIfOpen();
  }

  rotatePlacing(): void {
    if (!this.placing) return;
    this.placing.rot = (this.placing.rot + 1) % 4;
    this.audio.click();
  }

  /** Pick up a placed structure and put it down in a new spot. No materials are spent. */
  startMovingStructure(structId: string): void {
    if (this.mode !== 'playing' || !this.world) return;
    const inst = this.structs.get(structId);
    if (!inst) return;
    const data = inst.data;
    if (data.type === 'palbox') { this.throttledToast('The Palbox cannot be moved.', 'nomove'); this.audio.error(); return; }
    if (data.type === 'loot_cache') { this.throttledToast('Caches cannot be moved.', 'nomove'); return; }
    const entry = BUILD_ENTRIES.find(e => e.kind === 'structure' && e.id === data.type);
    if (!entry) { this.throttledToast('This structure cannot be moved.', 'nomove'); return; }
    if (this.ui.modalOpen) this.ui.closePanel();
    this.cancelPlacing();
    const obj = buildStructureModel(data.type, { tier: data.tier, opened: data.opened });
    const g = makeGhost(obj, '#7fe7ff');
    obj.visible = false;
    this.scene.add(obj);
    this.placing = { kind: 'structure', id: data.type, rot: data.rot || 0, entry, ghost: obj, ghostMat: g.material, valid: false, tx: 0, ty: 0, tz: 0, px: 0, pz: 0, movingId: data.id };
    this.throttledToast(`Moving ${STRUCTURE_DEFS[data.type]?.name || data.type}: aim at a new spot, PLACE / left click to set it down, R to rotate, Esc / B to cancel.`, 'movetip', 2600, 'info');
    this.audio.click();
    this.ui.refreshIfOpen();
  }

  /** Puts a moved structure down at the previewed spot and keeps all its contents and tier. */
  private finishMovingStructure(pl: NonNullable<Game['placing']>): void {
    const id = pl.movingId!;
    const inst = this.structs.get(id);
    const data = this.state.structures.find(s => s.id === id);
    if (!inst || !data) { this.cancelPlacing(); return; }
    const name = STRUCTURE_DEFS[data.type]?.name || data.type;
    data.x = pl.tx; data.y = pl.ty; data.z = pl.tz; data.rot = pl.rot;
    data.baseId = this.assignBaseFor(pl.tx, pl.tz, pl.ty);
    inst.obj.removeFromParent();
    delete inst.obj.userData.anim;
    this.structs.delete(id);
    this.spawnStructureRuntime(data);
    // Pals that worked here walk to the new spot.
    for (const m of this.palMobs.values()) if (m.stationId === id) { m.stationId = undefined; m.state = 'idle'; m.thinkTimer = 0; }
    this.audio.place();
    this.burst(pl.tx, pl.ty + 0.6, pl.tz, '#9fe8ff', 5, 1.8, 0.35);
    this.ui.toast(`Moved ${name}.`, 'good');
    this.saveGame(false);
    this.cancelPlacing();
  }

  private updatePlacing(): void {
    const pl = this.placing;
    if (!pl) return;
    const hit = this.aimHit;
    if (!hit) { pl.ghost.visible = false; pl.valid = false; return; }
    const p = this.state.player;
    const afford = this.canAffordBuild(pl.entry.cost);
    let valid = pl.movingId ? true : afford;
    if (pl.kind === 'block') {
      const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
      pl.tx = tx; pl.ty = ty; pl.tz = tz; pl.px = tx; pl.pz = tz;
      pl.ghost.position.set(tx + 0.5, ty + 0.5, tz + 0.5);
      valid = valid && this.canPlaceBlockAt(tx, ty, tz);
    } else if (ECON.econIsPieceType(pl.id)) {
      // Building pieces (walls, windows, doors, floors, roofs, furniture...) snap to the block grid:
      // on top of the block you aim at, under it, or in the cell beside the face you aim at.
      let bx: number, by: number, bz: number;
      if (hit.ny === 1) { bx = hit.x; by = hit.y + 1; bz = hit.z; }
      else if (hit.ny === -1) { bx = hit.x; by = hit.y - 1; bz = hit.z; }
      else { bx = hit.x + hit.nx; by = hit.y; bz = hit.z + hit.nz; }
      const ax = bx + 0.5, az = bz + 0.5;
      if (bx < 1 || bz < 1 || bx >= WORLD_SIZE - 1 || bz >= WORLD_SIZE - 1 || by < 1 || by >= WORLD_HEIGHT - 3) valid = false;
      // Stack upward over building pieces already in this column; blocks and other structures block the spot.
      for (let step = 0; step < 8; step++) {
        if (!this.isBlockFree(bx, by, bz) || !this.isBlockFree(bx, by + 1, bz)) { valid = false; break; }
        let blocked = false, pieceHere = false;
        for (const s of this.structs.values()) {
          if (s.data.type === 'loot_cache' || s.data.id === pl.movingId) continue;
          if (Math.hypot(s.data.x - ax, s.data.z - az) >= 0.75) continue;
          if (ECON.econIsPieceType(s.data.type)) { if (Math.abs(s.data.y - by) < 0.75) { pieceHere = true; break; } }
          else if (Math.abs(s.data.y - by) < 1.8) { blocked = true; break; }
        }
        if (blocked) { valid = false; break; }
        if (!pieceHere) break;
        by += 1;
        if (by >= WORLD_HEIGHT - 3) { valid = false; break; }
      }
      if (this.playerOccupiesCell(bx, by, bz) || this.playerOccupiesCell(bx, by + 1, bz)) valid = false;
      if (Math.hypot(ax - p.x, by + 0.5 - (p.y + 1), az - p.z) > 7.5) valid = false;
      pl.tx = ax; pl.ty = by; pl.tz = az; pl.px = ax; pl.pz = az;
      pl.ghost.position.set(ax, by, az);
      pl.ghost.rotation.y = pl.rot * Math.PI / 2;
    } else {
      let ax = hit.x + 0.5, az = hit.z + 0.5;
      if (hit.nx !== 0) ax += hit.nx * 0.75;
      if (hit.nz !== 0) az += hit.nz * 0.75;
      const bx = Math.floor(ax), bz = Math.floor(az);
      let baseY = hit.ny === 1 ? hit.y + 1 : this.world.topSolidY(ax, az, hit.y + 3);
      const below = this.world.getBlock(bx, baseY - 1, bz);
      if (below === B.WATER || below === B.LAVA || below === B.AIR) valid = false;
      if (!this.isBlockFree(bx, baseY, bz) || !this.isBlockFree(bx, baseY + 1, bz)) valid = false;
      // footprint flatness
      let mn = baseY, mx = baseY;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const top = this.world.topSolidY(ax + dx * 0.95, az + dz * 0.95, Math.min(254, baseY + 2));
        mn = Math.min(mn, top); mx = Math.max(mx, top);
        if (Math.abs(top - baseY) > 1) valid = false;
      }
      if (mx - mn > 2) valid = false;
      // distance to player and other structures
      if (Math.hypot(ax - p.x, az - p.z) > 6.8 || Math.abs(baseY - p.y) > 5.5) valid = false;
      for (const s of this.structs.values()) {
        if (s.data.type === 'loot_cache' || s.data.id === pl.movingId) continue;
        if (Math.hypot(s.data.x - ax, s.data.z - az) < 1.15 && Math.abs(s.data.y - baseY) < 1.8) { valid = false; break; }
      }
      if (pl.id === 'battery_bank' && !this.assignBaseFor(ax, az, baseY)) valid = false;
      if (pl.id === 'palbox') {
        if (this.state.bases.length >= 4) { valid = false; }
        for (const b of this.state.bases) if (Math.hypot(b.x - ax, b.z - az) < 17) { valid = false; break; }
        if (!this.isBlockFree(bx, baseY + 2, bz)) valid = false;
      }
      if (pl.id === 'watchtower' || pl.id === 'palbox') if (!this.isBlockFree(bx, baseY + 2, bz)) valid = false;
      if (isMineType(pl.id)) {
        const info = MINE_INFO[pl.id];
        const base = this.state.bases.find(b => b.id === this.assignBaseFor(ax, az, baseY));
        if (!base) valid = false; // resource mines must stand inside a Palbox territory
        else if (info.deposit !== 'timber' && info.deposit !== 'quarry' && !this.world.depositNear(bx, bz, info.deposit as DepositKind, 7)) valid = false;
        if (!this.isBlockFree(bx, baseY + 2, bz)) valid = false;
      }
      if (pl.id === 'haul_track' || pl.id === 'expedition_portal') {
        const base = this.state.bases.find(b => b.id === this.assignBaseFor(ax, az, baseY));
        if (!base) valid = false; // must stand inside a Palbox territory
        else if (pl.id === 'haul_track') {
          const nearMine = [...this.structs.values()].some(s => isMineType(s.data.type) && s.data.baseId === base.id && Math.hypot(s.data.x - ax, s.data.z - az) <= 7);
          if (!nearMine) valid = false; // haul tracks must be within 7 blocks of a resource mine
        }
        if (!this.isBlockFree(bx, baseY + 2, bz)) valid = false;
      }
      pl.tx = ax; pl.ty = baseY; pl.tz = az; pl.px = ax; pl.pz = az;
      pl.ghost.position.set(ax, baseY, az);
      pl.ghost.rotation.y = pl.rot * Math.PI / 2;
    }
    pl.valid = valid;
    pl.ghost.visible = true;
    pl.ghostMat.color.set(valid ? '#63f0a6' : '#ff596a');
  }

  placeCurrent(): void {
    const pl = this.placing;
    if (!pl || !pl.valid) { if (pl) { this.audio.error(); this.throttledToast(isMineType(pl.id) && pl.kind === 'structure' ? 'Resource mines need flat ground inside a Palbox territory and, for ore mines, a matching deposit within 7 blocks.' : 'Cannot place there. Check ground, distance and materials.', 'placefail'); } return; }
    if (pl.movingId) { this.finishMovingStructure(pl); return; }
    if (!this.payBuildCost(pl.entry.cost)) { this.throttledToast('Missing materials.', 'placefail'); return; }
    this.syncHotbarEmpty();
    if (pl.kind === 'block') {
      this.placeBlockAt(Number(pl.id), pl.tx, pl.ty, pl.tz, null);
    } else {
      let baseId: string | undefined;
      if (pl.id === 'palbox') {
        baseId = this.createBase(pl.tx, pl.ty, pl.tz);
      } else baseId = this.assignBaseFor(pl.tx, pl.tz, pl.ty);
      const data: StructureData = { id: uid(), type: pl.id, x: pl.tx, y: pl.ty, z: pl.tz, rot: pl.rot, baseId };
      if (pl.id === 'farm_plot') { data.planted = false; data.crop = 0; data.cropKey = FARM_CROPS[0].key; data.progress = 0; }
      if (pl.id === 'battery_bank') { data.batteries = 2; data.charge = 0; }
      if (isStorageChestType(pl.id)) data.timers = {};
      if (pl.id === 'market_stall' || pl.id === 'trade_post') { data.stock = {}; data.timers = {}; data.status = pl.id === 'trade_post' ? 'No trade route' : 'Stock goods and assign a human merchant'; }
      if (ECON.econIsPieceType(pl.id)) this.unlock('building_piece');
      if (isMineType(pl.id)) {
        const info = MINE_INFO[pl.id];
        const base = baseId ? this.state.bases.find(b => b.id === baseId) : undefined;
        let richness = 1;
        if (info.deposit === 'timber') richness = this.world.nearTimber(pl.tx, pl.tz, 8) ? 1.3 : 0.8;
        else if (info.deposit === 'quarry') richness = 0.9 + (base?.level || 1) * 0.08;
        else { const dep = this.world.depositNear(Math.floor(pl.tx), Math.floor(pl.tz), info.deposit as DepositKind, 7); richness = dep ? dep.richness : 1; }
        richness = Math.round(richness * 100) / 100;
        data.deposit = info.deposit; data.richness = richness; data.remaining = Math.round(richness * 650); data.tier = 1;
        this.state.stats.minesBuilt++;
        this.unlock('mine_built');
        this.ui.toast(`${STRUCTURE_DEFS[pl.id]?.name || 'Mine'} built. Interact with it (E) to inspect output and assign Pals.`, 'good');
      }
      this.state.structures.push(data);
      this.spawnStructureRuntime(data);
      this.state.stats.blocksPlaced++;
      this.unlock(pl.id);
      EXR.onStructurePlaced(this, data);
      if (pl.id === 'anvil' || pl.id === 'smelter' || pl.id === 'pal_gear') this.unlock('advanced_bench');
      if (pl.id === 'assembler' || pl.id === 'smelter') this.unlock('advanced_industry');
      if (pl.id === 'turret' || pl.id === 'spike_trap' || pl.id === 'watchtower') this.unlock('defense_built');
      this.addXp(10);
      this.audio.place();
      this.burst(pl.tx, pl.ty + 0.6, pl.tz, '#9fe8ff', 5, 1.8, 0.35);
      if (pl.id === 'palbox' && baseId) {
        const base = this.state.bases.find(b => b.id === baseId)!;
        this.state.player.respawnX = base.x; this.state.player.respawnZ = base.z + 2; this.state.player.respawnY = base.y + 0.3;
        this.ui.toast(`Base founded: ${base.name}. Open the Palbox (E) to deploy Pals and upgrade!`, 'good');
        this.audio.levelUp();
      }
      this.cancelPlacing();
    }
  }

  /** Direct block placement from the hotbar or from the ghost preview. */
  placeBlockAt(blockId: number, tx: number, ty: number, tz: number, cost: Cost[] | null): boolean {
    if (!this.canPlaceBlockAt(tx, ty, tz)) { this.throttledToast('Cannot place there.', 'placefail'); return false; }
    if (cost && !this.payBuildCost(cost)) { this.throttledToast('Missing materials.', 'placefail'); return false; }
    this.world.setBlock(tx, ty, tz, blockId, true);
    this.world.flushDirty();
    this.placedKeys.add(`${tx},${ty},${tz}`);
    this.state.stats.blocksPlaced++;
    this.addXp(2);
    this.audio.place();
    this.burst(tx + 0.5, ty + 0.5, tz + 0.5, '#d9e6f2', 4, 1.5, 0.3);
    this.syncHotbarEmpty();
    this.unlock('placed');
    this.checkSupportsAround(tx, ty, tz, true);
    return true;
  }

  /** Structural support: overhangs may reach 6 blocks from a grounded block. Towers are cheap vertically. */
  isSupported(key: string): boolean {
    const [sx, sy, sz] = key.split(',').map(Number);
    const MAX = 6.0;
    const best = new Map<string, number>();
    const queue: { x: number; y: number; z: number; c: number }[] = [{ x: sx, y: sy, z: sz, c: 0 }];
    best.set(key, 0);
    let steps = 0;
    while (queue.length && steps++ < 220) {
      queue.sort((a, b) => a.c - b.c);
      const cur = queue.shift()!;
      if (cur.c > MAX) continue;
      for (const [dx, dy, dz] of [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as [number, number, number][]) {
        const nx = cur.x + dx, ny = cur.y + dy, nz = cur.z + dz;
        if (nx < 0 || nz < 0 || nx >= WORLD_SIZE || nz >= WORLD_SIZE || ny < 0) continue;
        const nk = `${nx},${ny},${nz}`;
        const stepCost = dy < 0 ? 0.15 : dy > 0 ? 0.22 : 1.0;
        const nc = cur.c + stepCost;
        if (nc > MAX) continue;
        if (this.placedKeys.has(nk)) {
          const old = best.get(nk);
          if (old === undefined || nc < old - 0.001) { best.set(nk, nc); queue.push({ x: nx, y: ny, z: nz, c: nc }); }
        } else {
          const id = this.world.getBlock(nx, ny, nz);
          if (isSolidBlock(id)) return true;
        }
      }
    }
    return false;
  }

  checkSupportsAround(x: number, y: number, z: number, newlyPlaced = false): void {
    const removed: string[] = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const key of [...this.placedKeys]) {
        const [bx, by, bz] = key.split(',').map(Number);
        if (Math.abs(bx - x) > 10 || Math.abs(bz - z) > 10 || Math.abs(by - y) > 12) continue;
        if (!this.isSupported(key)) {
          removed.push(key);
          this.placedKeys.delete(key);
          this.world.setBlock(bx, by, bz, B.AIR, true);
          this.burst(bx + 0.5, by + 0.5, bz + 0.5, '#c8b89a', 5, 2.2, 0.5);
        }
      }
      if (!removed.length) break;
    }
    if (removed.length) {
      this.world.flushDirty();
      this.audio.breakBlock(true);
      this.ui.toast(newlyPlaced && removed.length === 1 ? 'Unstable! That block had no support and fell.' : `Structure collapsed! ${removed.length} unsupported block${removed.length > 1 ? 's' : ''} fell.`, 'error');
    }
  }

  // -------------------------------------------------------------------------
  // Inventory, hotbar, tools and crafting
  // -------------------------------------------------------------------------
  activeItem(): string | null {
    if (!this.state) return null;
    const id = this.state.hotbar[this.state.selectedSlot];
    return id && (this.state.inv[id] || 0) > 0 ? id : null;
  }
  countItem(id: string): number { return this.state?.inv[id] || 0; }
  durabilityOf(id: string): number {
    const def = ITEMS[id];
    if (!def?.tool) return 0;
    return this.state.durability[id] ?? def.tool.durability;
  }

  private syncHotbarEmpty(): void {
    if (!this.state) return;
    for (let i = 0; i < this.state.hotbar.length; i++) {
      const id = this.state.hotbar[i];
      if (id && (this.state.inv[id] || 0) <= 0) this.state.hotbar[i] = null;
    }
  }

  private autoHotbar(id: string): void {
    const hb = this.state.hotbar, def = ITEMS[id];
    if (!def || hb.includes(id) || def.category === 'misc') return;
    let pref = 7;
    if (def.tool) pref = HOTBAR_PREF[def.tool.kind] ?? 7;
    else if (def.category === 'block') pref = 4;
    else if (HOTBAR_PREF[def.category] !== undefined) pref = HOTBAR_PREF[def.category];
    if (hb[pref] === null || hb[pref] === undefined) hb[pref] = id;
    else { const empty = hb.findIndex(x => x === null); if (empty >= 0) hb[empty] = id; }
  }

  private groupSlotFor(id: string): number {
    const def = ITEMS[id], hb = this.state.hotbar;
    if (!def) return -1;
    for (let i = 0; i < hb.length; i++) {
      const other = hb[i]; if (!other || other === id) continue;
      const od = ITEMS[other]; if (!od) continue;
      if (def.tool && od.tool && def.tool.kind === od.tool.kind) return i;
      if (def.category === 'block' && od.category === 'block' && def.shape !== 'log') return i;
      if (def.category === od.category && (def.category === 'sphere' || def.category === 'food' || def.category === 'armor')) return i;
    }
    return -1;
  }

  selectHotbar(i: number): void {
    if (i < 0 || i > 7) return;
    this.state.selectedSlot = i;
    this.audio.click();
  }

  selectInventoryItem(id: string): void {
    if (!this.state || (this.state.inv[id] || 0) <= 0) return;
    this.markSeen(id);
    const hb = this.state.hotbar;
    let idx = hb.indexOf(id);
    if (idx < 0) {
      idx = this.groupSlotFor(id);
      if (idx < 0) { const empty = hb.findIndex(x => x === null); idx = empty >= 0 ? empty : this.state.selectedSlot; }
      hb[idx] = id;
    }
    this.state.selectedSlot = idx;
    this.audio.click();
  }

  addItem(id: string, count: number, silent = false): number {
    const def = ITEMS[id];
    if (!def || count <= 0) return 0;
    const inv = this.state.inv;
    const cur = inv[id] || 0;
    let add = Math.min(count, Math.max(0, def.stack - cur));
    if (add <= 0) { if (!silent) this.throttledToast(`Stack full: ${def.name}.`, 'stackfull'); return 0; }
    // carry weight: block pickups when the pack is full (0 setting = unlimited)
    const capW = sCarryCap(this.state);
    if (Number.isFinite(capW)) {
      const wEach = itemWeight(id);
      const used = inventoryWeight(inv);
      const fits = Math.max(0, Math.floor((capW - used + 0.001) / Math.max(0.05, wEach)));
      if (fits < add) add = fits;
      if (add <= 0) {
        if (!silent) this.throttledToast(`Too heavy! Your pack carries ${used.toFixed(1)} / ${Math.round(capW)} kg. Drop items or change Carry Weight in World Settings.`, 'tooheavy', 2000, 'error');
        return 0;
      }
    }
    inv[id] = cur + add;
    if (isPerishable(id)) markPerishable(this.state, inv, id, this.state.foodTimers, this.state.worldTime);
    const st = this.state;
    if (!st.seenItems.includes(id) && !st.newItems.includes(id)) st.newItems.push(id);
    this.autoHotbar(id);
    if (!silent) this.ui.pickup(`+${add} ${def.name}`, itemRarity(id));
    if (id.endsWith('_shard') || id === 'pal_essence' || id === 'ancient_crystal' || id === 'monster_core' || id === 'legendary_ore') this.unlock('elemental_found');
    if (cur === 0 && def.category === 'food' && id !== 'meat') this.unlock('food_found');
    return add;
  }

  removeItem(id: string, count: number): boolean {
    const inv = this.state.inv;
    if ((inv[id] || 0) < count) return false;
    inv[id] -= count;
    if (inv[id] <= 0) { delete inv[id]; this.autoRefillHotbar(id); this.syncHotbarEmpty(); }
    return true;
  }

  /** Fill the hotbar slot of an emptied consumable with the best spare from the bag. */
  private autoRefillHotbar(emptiedId: string): void {
    if (!this.state) return;
    const hb = this.state.hotbar, inv = this.state.inv;
    const slot = hb.indexOf(emptiedId);
    if (slot < 0) return;
    const oldDef = ITEMS[emptiedId];
    if (!oldDef) return;
    let candidates: string[] = [];
    if (oldDef.category === 'food') {
      candidates = Object.keys(inv).filter(id => id !== emptiedId && (inv[id] || 0) > 0 && ITEMS[id]?.food && !hb.includes(id));
      candidates.sort((a, b) => {
        const fa = ITEMS[a].food!, fb = ITEMS[b].food!;
        return (fb.hunger + fb.heal) - (fa.hunger + fa.heal);
      });
    } else if (oldDef.category === 'sphere') {
      candidates = Object.keys(inv).filter(id => (inv[id] || 0) > 0 && ITEMS[id]?.sphere && !hb.includes(id));
      candidates.sort((a, b) => (ITEMS[a].sphere?.tier || 0) - (ITEMS[b].sphere?.tier || 0));
    }
    const next = candidates[0];
    if (!next) return;
    hb[slot] = next;
    this.ui.refreshHotbar();
    this.throttledToast(`Auto-refilled hotbar with ${ITEMS[next].name}.`, 'autorefill', 1600, 'info');
  }

  /** Right after the player inspects an item, its NEW marker clears. */
  markSeen(id: string): void {
    const st = this.state;
    if (!st) return;
    st.newItems = st.newItems.filter(x => x !== id);
    if (!st.seenItems.includes(id)) st.seenItems.push(id);
  }

  /** Drop part of a stack on the ground as a loot bag. */
  dropItem(item: string, qty: number): void {
    const def = ITEMS[item]; const have = this.state.inv[item] || 0;
    if (!def || have <= 0) return;
    const n = Math.max(1, Math.min(have, Math.floor(qty) || 1));
    if (!this.removeItem(item, n)) return;
    const p = this.state.player;
    const bag = this.spawnLootBag({ [item]: n }, p.x, p.y + 0.02, p.z);
    if (bag) { this.lootCooldown.set(bag.id, performance.now() / 1000 + 1.4); this.lootDisarmed.add(bag.id); }
    this.audio.click();
    this.ui.toast(`Dropped ${n} ${def.name}. Walk over or press E on the loot bag to pick it up.`, 'info');
    this.ui.refreshIfOpen();
  }

  /** Permanently discard items (the bag UI asks for a confirm first). */
  trashItem(item: string, qty: number): void {
    const def = ITEMS[item]; const have = this.state.inv[item] || 0;
    if (!def || have <= 0) return;
    const n = Math.max(1, Math.min(have, Math.floor(qty) || 1));
    if (!this.removeItem(item, n)) return;
    this.audio.click();
    this.ui.toast(`Discarded ${n} ${def.name}.`, 'info');
    this.ui.refreshIfOpen();
  }

  /** Repair a damaged tool with materials from the bag near an Anvil or Workbench. */
  repairItem(id: string): void {
    const def = ITEMS[id];
    if (!def?.tool || (this.state.inv[id] || 0) <= 0) return;
    const max = def.tool.durability;
    if (this.durabilityOf(id) >= max) { this.throttledToast('That tool is already at full durability.', 'repairfull', 1400, 'info'); return; }
    const cost = repairCostFor(id);
    if (!cost) return;
    const p = this.state.player;
    const near = [...this.structs.values()].some(s => (s.data.type === 'anvil' || s.data.type === 'workbench') && Math.hypot(s.data.x - p.x, s.data.z - p.z) <= 6.5);
    if (!near) { this.throttledToast('Stand near an Anvil or Workbench to repair tools.', 'repairnear', 1600, 'info'); return; }
    if (!payFromMap(cost, this.state.inv)) { this.throttledToast('Missing materials to repair that tool.', 'repaircost'); this.audio.error(); return; }
    this.state.durability[id] = max;
    this.audio.craft();
    this.ui.toast(`Repaired ${def.name} to ${max}/${max}.`, 'good');
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  /** Upgrade an owned tool in place to the next tier: keep the hotbar slot and refill durability. */
  upgradeTool(id: string): void {
    const st = this.state; if (!st) return;
    const def = ITEMS[id]; const nextId = nextToolId(id); const nextDef = nextId ? ITEMS[nextId] : null;
    if (!def?.tool || !nextId || !nextDef?.tool) { this.throttledToast('This tool has no next tier.', 'upmax', 1400, 'info'); return; }
    if ((st.inv[id] || 0) <= 0) return;
    if ((st.inv[nextId] || 0) > 0) { this.throttledToast(`You already own a ${nextDef.name}.`, 'upowned', 1600, 'info'); return; }
    const r = RECIPES.find(x => x.out.item === nextId);
    const cost = toolUpgradeCost(id);
    if (!r || !cost) return;
    const tl = recipeTechLock(st, r.id);
    if (tl) { this.throttledToast(`Research ${tl.name} in the Technology tree first.`, 'uptech', 2200, 'info'); this.audio.error(); return; }
    if (r.station !== 'hand' && !this.stationNear(r.station)) {
      this.throttledToast(`Stand near a ${STRUCTURE_LIST.find(s => s.station === r.station)?.name || r.station} to upgrade this tool.`, 'upnear', 2000, 'info');
      this.audio.error(); return;
    }
    if (!parseCost(cost, st.inv).ok) { this.throttledToast('Missing materials to upgrade that tool.', 'upcost', 1600, 'error'); this.audio.error(); return; }
    const hb = st.hotbar; const oldSlot = hb.indexOf(id);
    const added = this.addItem(nextId, 1, true);
    if (added <= 0) { this.throttledToast('Your pack is too full or heavy for the upgraded tool.', 'upfull', 1900, 'error'); this.audio.error(); return; }
    payFromMap(cost, st.inv);
    const keepSlot = hb.indexOf(id) >= 0 ? hb.indexOf(id) : oldSlot;
    this.removeItem(id, 1);
    delete st.durability[id];
    st.durability[nextId] = nextDef.tool.durability;
    if (keepSlot >= 0) {
      const cur = hb.indexOf(nextId);
      if (cur >= 0 && cur !== keepSlot) hb[cur] = null;
      hb[keepSlot] = nextId;
      st.selectedSlot = keepSlot;
    }
    this.ui.salvagePending = null; this.ui.bagSel = nextId;
    this.audio.craft();
    this.ui.toast(`Upgraded ${def.name} to ${nextDef.name}. Full durability, same hotbar slot.`, 'good');
    this.ui.refreshHotbar(); this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  /** Break an owned tool back into half of its recipe materials. */
  salvageTool(id: string): void {
    const st = this.state; if (!st) return;
    const def = ITEMS[id]; if (!def?.tool || (st.inv[id] || 0) <= 0) return;
    const refund = toolSalvageItems(id); if (!refund.length) return;
    const hb = st.hotbar; const oldSlot = hb.indexOf(id);
    this.removeItem(id, 1);
    delete st.durability[id];
    for (const c of refund) this.addItemOrDrop(c.item, c.count, undefined, undefined, undefined, false);
    if (oldSlot >= 0) {
      const spare = Object.keys(st.inv).find(k => ITEMS[k]?.tool?.kind === def.tool!.kind && !hb.includes(k));
      // Replacing the slot also clears any refund item that auto-filled it; materials stay in the bag.
      hb[oldSlot] = spare || null;
      st.selectedSlot = oldSlot;
    }
    this.ui.salvagePending = null; this.ui.bagSel = null;
    this.audio.craft();
    this.ui.toast(`Salvaged ${def.name}: +${refund.map(c => `${c.count} ${itemName(c.item)}`).join(' · ')}.`, 'good');
    this.ui.refreshHotbar(); this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  /** Upgrade the bag to the next tier (20 → 30 → 40 slots per page). Old items are never lost. */
  upgradeBag(): void {
    const st = this.state;
    const cur = bagTierDef(st.bagTier || 1);
    const next = BAG_TIERS.find(t => t.tier === cur.tier + 1);
    if (!next) return;
    if (!payFromMap(next.cost, st.inv)) { this.throttledToast(`Missing materials for the ${next.name}.`, 'bagcost'); this.audio.error(); return; }
    st.bagTier = next.tier;
    this.audio.craft();
    this.ui.toast(`Bag upgraded: ${next.name}. It now shows ${bagSlotsTotal(st)} slots per page.`, 'good');
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  // ---- Storage chests ---------------------------------------------------------
  chestDeposit(chestId: string, item: string, qty: number): void {
    const s = this.structs.get(chestId); const def = ITEMS[item];
    if (!s || !isStorageChestType(s.data.type) || !def) return;
    const have = this.state.inv[item] || 0;
    if (have <= 0) return;
    const n = Math.max(1, Math.min(have, Math.floor(qty) || 1));
    if (!this.removeItem(item, n)) return;
    s.data.stock ||= {};
    s.data.timers ||= {};
    s.data.stock[item] = (s.data.stock[item] || 0) + n;
    markPerishable(this.state, s.data.stock, item, s.data.timers, this.state.worldTime);
    this.throttledToast(`Stored ${n} ${def.name}.`, 'cheststore', 900, 'good');
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  chestDepositMaterials(chestId: string): void {
    const s = this.structs.get(chestId);
    if (!s || !isStorageChestType(s.data.type)) return;
    let moved = 0, kinds = 0;
    for (const [id, n] of Object.entries({ ...this.state.inv })) {
      const d = ITEMS[id];
      if (!d || n <= 0 || (d.category !== 'resource' && d.category !== 'block')) continue;
      if (!this.removeItem(id, n)) continue;
      s.data.stock ||= {};
      s.data.timers ||= {};
      s.data.stock[id] = (s.data.stock[id] || 0) + n;
      markPerishable(this.state, s.data.stock, id, s.data.timers, this.state.worldTime);
      moved += n; kinds++;
    }
    if (moved > 0) { this.audio.craft(); this.ui.toast(`Stored ${moved} materials (${kinds} stacks) in the chest.`, 'good'); this.ui.refreshIfOpen(); this.saveGame(false); }
    else this.throttledToast('No materials in your bag to store.', 'chestempty', 1400, 'info');
  }

  chestWithdraw(chestId: string, item: string, all = false): void {
    const s = this.structs.get(chestId);
    if (!s || !isStorageChestType(s.data.type) || !s.data.stock) return;
    const keys = all ? Object.keys(s.data.stock) : [item];
    const got: string[] = []; let rarity = 0; let full = false;
    for (const k of keys) {
      const def = ITEMS[k];
      const have = s.data.stock[k] || 0;
      if (!def || have <= 0) continue;
      const space = Math.max(0, def.stack - (this.state.inv[k] || 0));
      const take = Math.min(have, space);
      if (take <= 0) { full = true; continue; }
      const add = this.addItem(k, take, true);
      if (add > 0) { got.push(`${add} ${def.name}`); rarity = Math.max(rarity, itemRarity(k)); s.data.stock[k] = have - add; if (s.data.stock[k] <= 0) delete s.data.stock[k]; }
      if ((s.data.stock[k] || 0) > 0) full = true;
    }
    if (got.length) { this.audio.pickup(); this.ui.pickup(got.join(' · '), rarity); }
    if (full) {
      const capW = sCarryCap(this.state);
      const heavy = Number.isFinite(capW) && inventoryWeight(this.state.inv) >= capW - 0.01;
      this.throttledToast(heavy ? 'Too heavy to take more. Drop items or lower the Carry Weight setting, then take the rest.' : 'Bag stacks are full for some chest items. They stay in the chest.', 'lootfull', 2200, 'info');
    }
    if (all && !Object.keys(s.data.stock).length) this.ui.toast('Chest emptied.', 'good');
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  /** Bag "Store in chest" shortcut: deposits into the closest storage chest within 6 blocks. */
  depositToNearbyChest(item: string): void {
    const p = this.state.player;
    let best: StructInst | null = null; let bd = 6.5;
    for (const s of this.structs.values()) {
      if (s.data.type !== 'storage_chest' && s.data.type !== GOLDEN_CHEST_TYPE) continue;
      const d = Math.hypot(s.data.x - p.x, s.data.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) { this.throttledToast('No Storage Chest nearby. Build one from BUILD → Storage.', 'chestnone', 1800, 'info'); return; }
    this.chestDeposit(best.data.id, item, this.state.inv[item] || 0);
  }

  // ---- Palace cheat ----------------------------------------------------------
  /** Typing "palace" in the Build search gives every base Pal, one Golden Chest with three stacks of every resource, every saddle, 90 bag slots and every technology. */
  grantPalace(): void {
    const st = this.state;
    if (!st || !this.world) return;
    const resources = ITEM_IDS.filter((id) => {
      const cat = ITEMS[id]?.category;
      return cat === 'resource' || cat === 'block';
    });

    // 1) One Palace Pal of every base species: level 255, 100000x stats, max work suitability. Existing species Pals are upgraded.
    const baseIds = new Set(PAL_SPECIES.map((sp) => sp.id));
    const owned = new Set<string>();
    for (const pal of st.pals) {
      if (!baseIds.has(pal.speciesId) || owned.has(pal.speciesId)) continue;
      const sp = PAL_SPECIES.find((s) => s.id === pal.speciesId)!;
      owned.add(sp.id);
      pal.palace = true; pal.level = PALACE_PAL_LEVEL; pal.xp = 0; pal.workLv = PALACE_WORK_MAX; pal.workXp = 0;
      pal.traits ||= [];
      if (!pal.elements?.length) pal.elements = [...sp.elements];
      const stats = palStats({ speciesId: sp.id, level: PALACE_PAL_LEVEL, traits: pal.traits, elements: pal.elements, alpha: pal.alpha, eggMove: pal.eggMove, palace: true });
      pal.maxHp = stats.hp; pal.hp = stats.hp;
      if (pal.location !== 'box') this.spawnPalEntity(pal, pal.location === 'base');
    }
    for (let i = 0; i < PAL_SPECIES.length; i++) {
      const sp = PAL_SPECIES[i];
      if (owned.has(sp.id)) continue;
      const traits: string[] = [];
      const elements = [...sp.elements];
      const stats = palStats({ speciesId: sp.id, level: PALACE_PAL_LEVEL, traits, elements, palace: true });
      st.pals.push({
        uid: uid(), speciesId: sp.id, name: sp.name, level: PALACE_PAL_LEVEL, xp: 0, hp: stats.hp, maxHp: stats.hp, traits, elements,
        gender: i % 2 ? 'M' : 'F', morale: 100, hunger: 100, location: 'box', job: 'auto', workLv: PALACE_WORK_MAX, workXp: 0, palace: true,
      });
    }

    // 2) Every resource and block: three full stacks each, all inside one Golden Chest.
    const stock: Record<string, number> = {};
    for (const item of resources) stock[item] = ITEMS[item].stack * 3;
    const oldPalace = st.structures.filter((s) => s.id.startsWith('palace_') && isStorageChestType(s.type));
    let chest: StructureData | null = oldPalace.find((s) => s.id === 'palace_gift') || oldPalace[0] || null;
    for (const s of oldPalace) {
      if (s === chest) continue;
      const inst = this.structs.get(s.id);
      if (inst) { inst.obj.removeFromParent(); this.structs.delete(s.id); }
      const idx = st.structures.indexOf(s);
      if (idx >= 0) st.structures.splice(idx, 1);
    }
    if (chest) {
      if (chest.type !== GOLDEN_CHEST_TYPE) {
        const inst = this.structs.get(chest.id);
        if (inst) { inst.obj.removeFromParent(); this.structs.delete(chest.id); }
        chest.type = GOLDEN_CHEST_TYPE;
        this.spawnStructureRuntime(chest);
      }
      chest.stock = { ...stock };
      chest.timers ||= {};
    } else {
      const p = st.player;
      let anchor = { x: p.x, z: p.z };
      let bestD = Infinity;
      for (const b of st.bases) {
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < bestD) { bestD = d; anchor = { x: b.x, z: b.z }; }
      }
      const bx = Math.floor(anchor.x), bz = Math.floor(anchor.z);
      const nearPlayer = (cx: number, cz: number): boolean => Math.hypot(cx + 0.5 - p.x, cz + 0.5 - p.z) < 1.6;
      const spot = (cx: number, cz: number): number | null => {
        if (cx < 3 || cz < 3 || cx > WORLD_SIZE - 4 || cz > WORLD_SIZE - 4) return null;
        if (nearPlayer(cx, cz)) return null;
        const y = this.world.topSolidY(cx + 0.5, cz + 0.5, 254);
        if (y < 2 || y > WORLD_HEIGHT - 4) return null;
        const below = this.world.getBlock(cx, y - 1, cz);
        if (!isSolidBlock(below)) return null;
        if (below >= B.OAK_LOG && below <= B.ANCIENT_LEAVES) return null; // not on trees
        if (below === B.CACTUS) return null;
        if (this.world.getBlock(cx, y, cz) !== B.AIR || this.world.getBlock(cx, y + 1, cz) !== B.AIR) return null;
        const px = cx + 0.5, pz = cz + 0.5;
        for (const s of st.structures) {
          if (Math.hypot(s.x - px, s.z - pz) < 1.15 && Math.abs(s.y - y) < 1.8) return null;
        }
        return y;
      };
      // Try the four sides of the base (or the player) first, then a ring scan.
      let cell: { cx: number; cz: number; y: number } | null = null;
      const sides: [number, number][] = [[bx + 4, bz], [bx - 4, bz], [bx, bz + 4], [bx, bz - 4]];
      for (const [cx, cz] of sides) {
        const y = spot(cx, cz);
        if (y !== null) { cell = { cx, cz, y }; break; }
      }
      for (let ring = 2; !cell && ring <= 250; ring += 2) {
        for (let dx = -ring; !cell && dx <= ring; dx += 2) {
          for (let dz = -ring; !cell && dz <= ring; dz += 2) {
            if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
            const cx = bx + dx, cz = bz + dz;
            const y = spot(cx, cz);
            if (y !== null) cell = { cx, cz, y };
          }
        }
      }
      for (let ring = 2; !cell && ring <= 250; ring++) {
        for (let dx = -ring; !cell && dx <= ring; dx++) {
          for (let dz = -ring; !cell && dz <= ring; dz++) {
            if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
            const y = spot(bx + dx, bz + dz);
            if (y !== null) cell = { cx: bx + dx, cz: bz + dz, y };
          }
        }
      }
      if (cell) {
        const data: StructureData = {
          id: 'palace_gift', type: GOLDEN_CHEST_TYPE, x: cell.cx + 0.5, y: cell.y, z: cell.cz + 0.5, rot: 0,
          baseId: this.assignBaseFor(cell.cx + 0.5, cell.cz + 0.5, cell.y), stock: { ...stock }, timers: {},
        };
        st.structures.push(data);
        this.spawnStructureRuntime(data);
      }
    }

    // 3) Every saddle in the bag, 90 extra bag slots and unlimited carry so the Golden Chest gift can be taken freely.
    for (const sd of SADDLES) {
      if (!ITEMS[sd.item]) continue;
      if ((st.inv[sd.item] || 0) < 1) st.inv[sd.item] = 1;
      this.markSeen(sd.item);
    }
    st.bagBonus = 90;
    st.settings.world ||= defaultWorldSettings('balanced');
    st.settings.world.values.carryWeight = 0;

    // 4) Unlock every technology.
    st.tech = [...new Set([...st.tech, ...TECH_LIST.map((t) => t.id)])];
    st.research = null;

    // Silent activation: no toast, sound or prompt reveals the cheat.
    this.ui.palboxPage = 0;
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  /** Drag a bag item onto a hotbar slot (swaps if the item is already on the hotbar). */
  hotbarSet(slot: number, item: string): void {
    if (slot < 0 || slot > 7 || !ITEMS[item] || (this.state.inv[item] || 0) <= 0) return;
    const hb = this.state.hotbar;
    while (hb.length < 8) hb.push(null);
    const oldSlot = hb.indexOf(item);
    if (oldSlot === slot) return;
    if (oldSlot >= 0) { const tmp = hb[slot]; hb[slot] = item; hb[oldSlot] = tmp; }
    else hb[slot] = item;
    this.state.selectedSlot = slot;
    this.audio.click();
    this.ui.refreshHotbar();
    this.ui.refreshIfOpen();
  }

  hotbarSwap(a: number, b: number): void {
    if (a < 0 || a > 7 || b < 0 || b > 7 || a === b) return;
    const hb = this.state.hotbar;
    while (hb.length < 8) hb.push(null);
    const tmp = hb[a]; hb[a] = hb[b]; hb[b] = tmp;
    this.audio.click();
    this.ui.refreshHotbar();
    this.ui.refreshIfOpen();
  }

  /** Drag one bag slot onto another to reorder it (switches the bag to Custom order). */
  bagMove(a: string, b: string): void {
    if (!a || !b || a === b) return;
    const inv = this.state.inv;
    if ((inv[a] || 0) <= 0 || (inv[b] || 0) <= 0) return;
    const order = this.state.bagOrder.filter(id => (inv[id] || 0) > 0);
    for (const id of Object.keys(inv)) if ((inv[id] || 0) > 0 && !order.includes(id)) order.push(id);
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia < 0 || ib < 0) return;
    order[ia] = b; order[ib] = a;
    this.state.bagOrder = order;
    this.ui.bagSort = 'custom';
    this.audio.click();
    this.ui.refreshIfOpen();
  }

  equipArmor(id: string): void {
    const def = ITEMS[id];
    if (!def?.armor || (this.state.inv[id] || 0) <= 0) return;
    this.markSeen(id);
    const old = this.state.equipment.armor;
    this.removeItem(id, 1);
    this.state.equipment.armor = id;
    if (old) this.addItem(old, 1, true);
    this.audio.craft();
    this.ui.toast(`Equipped ${def.name}. Damage reduction: ${def.armor}.`, 'good');
    this.ui.refreshIfOpen();
  }

  useItem(id: string): void {
    const def = ITEMS[id];
    if (!def || (this.state.inv[id] || 0) <= 0) return;
    this.markSeen(id);
    if (id === 'recruit_net' || id === 'master_net') { ECON.econThrowNet(this, id); return; }
    if (id.startsWith('jewel_')) { ECON.wearJewelry(this, id); return; }
    if (def.saddle) {
      this.throttledToast('Saddles are equipped automatically when you ride a compatible Pal. Keep it in your bag, make the Pal your companion, then press F (or Pals → Ride).', 'saddleinfo', 2400, 'info');
      return;
    }
    if (def.food) {
      const p = this.state.player;
      if (def.food.hunger <= 0 && p.hp >= p.maxHp - 0.5) { this.throttledToast('You are not hurt enough to need that.', 'full'); return; }
      if (def.food.hunger > 0 && p.hunger >= 99.5 && p.hp >= p.maxHp - 0.5 && (def.food.thirst || 0) <= 0) { this.throttledToast('You are full.', 'full'); return; }
      this.removeItem(id, 1);
      p.hunger = Math.min(100, p.hunger + def.food.hunger);
      if (def.food.thirst) p.thirst = Math.min(100, p.thirst + def.food.thirst);
      if (def.food.heal > 0) p.hp = Math.min(p.maxHp, p.hp + def.food.heal);
      this.audio.eat(); this.unlock('ate');
      this.burst(p.x, p.y + 1.3, p.z, '#9fe37a', 5, 1.3, 0.4);
      this.autoHotbar(id); this.syncHotbarEmpty();
      this.ui.refreshIfOpen();
      return;
    }
    if (def.armor) { this.equipArmor(id); return; }
    this.selectInventoryItem(id);
    this.ui.closePanel();
  }

  quickUseSelected(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen) return;
    const id = this.activeItem();
    if (!id) return;
    const def = ITEMS[id];
    if (def?.food || def?.armor || id === 'recruit_net' || id === 'master_net' || id.startsWith('jewel_')) this.useItem(id);
  }

  private updateHeldTool(): void {
    const jw = !!this.state?.equipment?.jewelry;
    if (this.playerModel.extra?.jewelry) this.playerModel.extra.jewelry.visible = jw;
    if (this.playerModel.extra?.ring) this.playerModel.extra.ring.visible = jw;
    const id = this.activeItem();
    const def = id ? ITEMS[id] : null;
    const show = !!(def && (def.tool || def.category === 'sphere'));
    const key = show ? `${id}|${def?.shape}|${def?.c1}` : '';
    const tg = this.playerModel.toolGroup;
    if (key === this.lastHeldKey) { tg.visible = show; return; }
    this.lastHeldKey = key;
    while (tg.children.length) tg.remove(tg.children[0]);
    if (show && id) { const mesh = buildToolMesh(id); if (mesh) tg.add(mesh); }
    tg.visible = show;
  }

  private useDurability(id: string, amount: number): void {
    const def = ITEMS[id];
    if (!def?.tool) return;
    // one shared durability slider for every tool and weapon: 0 = never loses durability
    const durMul = sDurabilityMul(this.state);
    if (durMul <= 0) return;
    amount *= durMul;
    const cur = (this.state.durability[id] ?? def.tool.durability) - amount;
    if (cur <= 0) {
      delete this.state.durability[id];
      const wasSlot = this.state.hotbar.indexOf(id);
      this.removeItem(id, 1);
      // quick-swap to a spare tool of the same kind in the bag
      let spare: string | null = null;
      if ((this.state.inv[id] || 0) <= 0) {
        const kind = def.tool.kind;
        spare = Object.keys(this.state.inv)
          .filter(k => k !== id && (this.state.inv[k] || 0) > 0 && ITEMS[k]?.tool?.kind === kind && !this.state.hotbar.includes(k))
          .sort((a, b) => {
            const ta = ITEMS[a].tool!, tb = ITEMS[b].tool!;
            return (tb.tier - ta.tier) || ((this.durabilityOf(b) / tb.durability) - (this.durabilityOf(a) / ta.durability));
          })[0] || null;
      }
      this.audio.error();
      if (spare && wasSlot >= 0) {
        this.state.hotbar[wasSlot] = spare;
        this.ui.refreshHotbar();
        this.throttledToast(`Your ${def.name} broke! Switched to ${ITEMS[spare].name}.`, 'toolbreak', 1600, 'error');
      } else this.throttledToast(`Your ${def.name} broke!`, 'toolbreak', 1200);
    } else this.state.durability[id] = cur;
  }

  stationNear(station: string): boolean {
    if (station === 'hand') return true;
    if (!this.state) return false;
    const p = this.state.player;
    for (const s of this.structs.values()) {
      if (STRUCTURE_DEFS[s.data.type]?.station !== station) continue;
      if (Math.hypot(s.data.x - p.x, s.data.z - p.z) <= 10.5 && Math.abs(s.data.y - p.y) <= 4.5) return true;
    }
    return false;
  }

  canCraftRecipe(recipe: Recipe): { ok: boolean; reason: string } {
    const def = ITEMS[recipe.out.item];
    if (!def) return { ok: false, reason: 'Unknown item' };
    const tl = recipeTechLock(this.state, recipe.id);
    if (tl) return { ok: false, reason: `Research ${tl.name} in the Technology tree (T)` };
    if (recipe.blueprint && !this.state.blueprints.includes(recipe.blueprint)) return { ok: false, reason: 'Blueprint needed (buy it from a traveling merchant)' };
    if (recipe.station !== 'hand' && !this.stationNear(recipe.station)) return { ok: false, reason: `Build a ${STRUCTURE_LIST.find(s => s.station === recipe.station)?.name || recipe.station} and stand near it` };
    if (def.stack === 1 && (this.state.inv[recipe.out.item] || 0) >= 1) return { ok: false, reason: 'Already owned' };
    if (!parseCost(recipe.cost, this.state.inv).ok) return { ok: false, reason: 'Missing materials' };
    return { ok: true, reason: '' };
  }

  startCraft(recipeId: string): void {
    if (this.mode !== 'playing') return;
    if (this.crafting) { this.ui.toast(`Still crafting ${ITEMS[RECIPE_MAP[this.crafting.recipeId]?.out.item]?.name || ''}...`, 'info'); return; }
    const r = RECIPE_MAP[recipeId];
    if (!r) return;
    const check = this.canCraftRecipe(r);
    if (!check.ok) { this.throttledToast(`${check.reason}.`, 'craftfail'); this.audio.error(); return; }
    payFromMap(r.cost, this.state.inv);
    this.syncHotbarEmpty();
    this.crafting = { recipeId, start: performance.now(), end: performance.now() + r.time * 1000 };
    this.audio.click();
    this.ui.refreshIfOpen();
  }

  private finishCraft(recipeId: string): void {
    const r = RECIPE_MAP[recipeId];
    if (!r) return;
    const def = ITEMS[r.out.item];
    if (r.out.item === 'gold_coin') {
      // Minted coins go straight into the gold purse so they can be spent at once.
      this.state.gold += r.out.count;
      this.state.stats.goldEarned += r.out.count;
      this.ui.pickup(`+${r.out.count} gold coins minted`);
    } else this.addItem(r.out.item, r.out.count, false);
    if (def?.tool) this.state.durability[r.out.item] = def.tool.durability;
    this.unlock(r.out.item); this.unlock('crafted'); this.unlock(r.cat.toLowerCase());
    if (r.out.item.endsWith('_ingot') || r.out.item === 'pal_alloy') this.unlock('smelted_ingot');
    if (r.out.item.startsWith('iron_') && (def?.tool || def?.armor)) this.unlock('iron_item');
    if (r.station === 'anvil' || r.station === 'smelter') this.unlock('advanced_bench');
    this.state.stats.crafted++;
    this.tip('craft', 'Crafted items go to your pack. Tools go to your hotbar automatically.');
    this.addXp(r.xp);
    this.audio.craft();
    const p = this.state.player;
    this.burst(p.x, p.y + 1.4, p.z, '#ffe27a', 6, 1.5, 0.4);
    this.ui.refreshIfOpen();
  }

  unlock(tag: string): void {
    if (!this.state) return;
    if (!this.state.craftingUnlocks.includes(tag)) this.state.craftingUnlocks.push(tag);
  }

  // -------------------------------------------------------------------------
  // Interactions, caches, beds and crops
  // -------------------------------------------------------------------------
  quickRightClick(): void {
    const id = this.activeItem();
    if (id === 'recruit_net' || id === 'master_net' || (id && id.startsWith('jewel_'))) { this.useItem(id); return; }
    if (id && ITEMS[id]?.placeBlock !== undefined) { this.quickPlaceSelected(); return; }
    this.interact();
  }

  quickPlaceSelected(): void {
    if (this.mode !== 'playing' || this.placing) return;
    const id = this.activeItem();
    const def = id ? ITEMS[id] : null;
    if (!id || !def || def.placeBlock === undefined) return;
    if (!this.aimHit) { this.throttledToast('Aim at a block to place on.', 'noaim'); return; }
    const tx = this.aimHit.x + this.aimHit.nx, ty = this.aimHit.y + this.aimHit.ny, tz = this.aimHit.z + this.aimHit.nz;
    this.placeBlockAt(def.placeBlock, tx, ty, tz, [{ item: id, count: 1 }]);
  }

  interact(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen) return;
    if (this.placing) { this.placeCurrent(); return; }
    const dp = this.world?.pois?.find(q => q.kind === 'dungeon' && Math.hypot(q.x - this.state.player.x, q.z - this.state.player.z) < 5.5 && Math.abs(q.y - this.state.player.y) < 7);
    if (dp) { EXR.startDungeonRun(this, dp); return; }
    if (this.nearestLoot) {
      const bag = this.nearestLoot;
      if (!bag.items || !Object.keys(bag.items).length) { this.removeLootBag(bag.id); return; }
      this.lootCooldown.delete(bag.id);
      this.audio.door();
      this.ui.openPanel('loot', { lootSource: 'bag', lootId: bag.id });
      return;
    }
    const npc = this.nearestNpc;
    if (npc && npc.hp > 0) { this.interactNpc(npc); return; }
    const s = this.nearestStruct;
    if (!s) { this.tryDrinkWater(); return; }
    const type = s.data.type;
    if (isMineType(type)) { this.audio.door(); this.ui.openPanel('mine', { mineId: s.data.id }); return; }
    if (type === 'loot_cache') { this.openLoot(s); return; }
    if (type === 'battery_bank') { this.loadBatteryBank(s); return; }
    if (type === 'pal_charger') { this.audio.door(); this.ui.openPanel('charger', { chargerId: s.data.id, baseId: s.data.baseId || this.state.bases[0]?.id }); return; }
    if (isStorageChestType(type)) { if (!s.data.stock) s.data.stock = {}; this.audio.door(); this.ui.openPanel('chest', { chestId: s.data.id }); return; }
    if (type === 'market_stall' || type === 'trade_post') { this.audio.door(); this.ui.openPanel('market', { stallId: s.data.id, baseId: s.data.baseId || this.state.bases[0]?.id }); return; }
    if (ECON.econIsPieceType(type) || type === 'prefab_cottage' || type === 'prefab_tower') { this.audio.door(); this.ui.openPanel('builder', { structId: s.data.id, baseId: s.data.baseId || this.state.bases[0]?.id }); return; }
    if (type === 'farm_plot') { this.audio.door(); this.ui.openPanel('farm', { farmId: s.data.id, baseId: s.data.baseId || this.state.bases[0]?.id }); return; }
    if (type === 'bed') { this.sleepInBed(s); return; }
    if (BREED_FACILITIES[type] || INCUBATOR_TYPES.includes(type)) { this.audio.door(); this.ui.openPanel('pals', { tab: 'breed', baseId: s.data.baseId || this.state.bases[0]?.id }); return; }
    if (type === 'palbox') { this.audio.door(); this.ui.openPanel('pals', { tab: 'base', baseId: s.data.baseId }); return; }
    if (type === 'expedition_portal') { EXR.startDungeonRun(this, null); return; }
    const def = STRUCTURE_DEFS[type];
    if (def?.station) { this.audio.door(); this.ui.openPanel('inventory', { tab: 'craft' }); return; }
    this.audio.door();
    this.ui.openPanel('pals', { tab: 'base', baseId: s.data.baseId || this.state.bases[0]?.id });
  }

  /** Opens a cache: the first open rolls its loot and shows the loot window. */
  private openLoot(s: StructInst): void {
    const data = s.data;
    if (!data.loot) {
      if (data.opened) { this.ui.toast('This cache is empty.', 'info'); return; }
      const tier = data.tier || 1;
      const pools: Record<number, [string, number][]> = {
        1: [['basic_sphere', 2], ['berries', 3], ['coal', 2], ['copper_ore', 2], ['seeds', 2], ['bandage', 1]],
        2: [['improved_sphere', 2], ['iron_ore', 3], ['planks', 6], ['bandage', 2], ['arrows', 8], ['gold_ore', 1], ['cloth', 2]],
        3: [['advanced_sphere', 2], ['monster_core', 1], ['ancient_crystal', 2], ['steel_ingot', 2], ['legendary_ore', 1], ['healing_herb', 3]],
      };
      const pool = pools[tier] || pools[1];
      const picks = tier === 3 ? pool : pool.slice(0, 4);
      data.loot = {};
      for (const [id, n] of picks) data.loot[id] = (data.loot[id] || 0) + n;
      if (s.anim.lid) s.anim.lid.rotation.x = 1.15;
      this.state.stats.scannedRuins++;
      this.unlock('scanned_ruins');
      if (tier >= 2) this.unlock('ruin_loot');
      this.addXp(20 * tier);
      this.audio.capture(true);
      this.burst(data.x, data.y + 0.9, data.z, tier === 3 ? '#ffcf4d' : '#ffe27a', 12, 2.6, 0.6);
      this.saveGame(false);
    }
    if (!Object.keys(data.loot || {}).length) { data.opened = true; this.ui.toast('This cache is empty.', 'info'); return; }
    this.audio.door();
    this.ui.openPanel('loot', { lootSource: 'cache', lootId: s.data.id });
  }

  /** Moves items from a cache or ground loot bag into the pack (what fits). */
  takeLoot(source: 'cache' | 'bag', id: string, item = '', all = false): void {
    let items: Record<string, number> | null = null;
    let isCache = false;
    let bag: GroundLoot | null = null;
    if (source === 'cache') {
      const inst = this.structs.get(id);
      if (!inst || !inst.data.loot) return;
      items = inst.data.loot; isCache = true;
    } else {
      bag = this.state.groundLoot.find(b => b.id === id) || null;
      if (!bag) { this.ui.refreshIfOpen(); return; }
      items = bag.items;
    }
    const keys = all ? Object.keys(items) : (item && (items[item] || 0) > 0 ? [item] : []);
    if (!keys.length) return;
    const got: string[] = []; let rarity = 0; let full = false;
    for (const k of keys) {
      const n = items[k] || 0; if (n <= 0) continue;
      const add = this.addItem(k, n, true);
      if (add > 0) { got.push(`${add} ${itemName(k)}`); rarity = Math.max(rarity, itemRarity(k)); items[k] = n - add; }
      if ((items[k] || 0) <= 0) delete items[k]; else full = true;
    }
    if (got.length) { this.audio.pickup(); this.ui.pickup(`${got.join(' · ')}`, rarity); }
    if (full && (got.length || !all)) this.throttledToast('Some items did not fit. They stay in the loot list — free a stack and take them.', 'lootfull', 1900, 'info');
    if (isCache) {
      const inst = this.structs.get(id);
      if (inst && inst.data.loot && !Object.keys(inst.data.loot).length) {
        inst.data.opened = true;
        if (inst.anim.lid) inst.anim.lid.rotation.x = 1.15;
        this.ui.toast('Cache emptied. Everything is in your pack.', 'good');
      }
    } else if (bag && !Object.keys(bag.items).length) {
      this.removeLootBag(bag.id);
    }
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  /** Adds what fits and drops the rest as a ground loot bag at the source position. */
  addItemOrDrop(id: string, count: number, x?: number, y?: number, z?: number, silent = true): number {
    const added = this.addItem(id, count, silent);
    const left = count - added;
    if (left > 0) {
      const p = this.state.player;
      this.spawnLootBag({ [id]: left }, x ?? p.x, y ?? p.y, z ?? p.z);
      if (!silent) this.throttledToast(`${itemName(id)} stack is full — the rest dropped as a loot bag.`, 'lootfull', 1800, 'info');
    }
    return added;
  }

  spawnLootBag(items: Record<string, number>, x: number, y: number, z: number, opts: { expireAt?: number; death?: boolean } = {}): GroundLoot | null {
    const clean: Record<string, number> = {};
    for (const [id, n] of Object.entries(items)) if (n > 0 && ITEMS[id]) clean[id] = (clean[id] || 0) + n;
    if (!Object.keys(clean).length) return null;
    for (const b of this.state.groundLoot) {
      if (!!b.death === !!opts.death && Math.hypot(b.x - x, b.z - z) < 1.4 && Math.abs(b.y - y) < 2.5) {
        for (const [id, n] of Object.entries(clean)) b.items[id] = (b.items[id] || 0) + n;
        if (opts.expireAt) b.expireAt = Math.max(b.expireAt || 0, opts.expireAt);
        return b;
      }
    }
    const bag: GroundLoot = { id: `lootbag_${uid()}`, x, y, z, items: clean };
    if (opts.expireAt !== undefined) bag.expireAt = opts.expireAt;
    if (opts.death) bag.death = true;
    this.state.groundLoot.push(bag);
    this.spawnLootBagMesh(bag);
    return bag;
  }

  private spawnLootBagMesh(bag: GroundLoot): void {
    if (this.lootBags.has(bag.id)) return;
    const grp = new THREE.Group();
    const col = bag.death ? '#ff6ad5' : '#ffcf6a';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.4), new THREE.MeshLambertMaterial({ color: bag.death ? '#5a2c64' : '#6b4a2a', emissive: col, emissiveIntensity: 0.22 }));
    body.position.y = 0.26; body.castShadow = true; grp.add(body);
    const trim = new THREE.MeshBasicMaterial({ color: col });
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.44), trim); lid.position.y = 0.52; grp.add(lid);
    const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), trim); knob.position.y = 0.66; grp.add(knob);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 2.2, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 1.5; grp.add(beam);
    grp.position.set(bag.x, bag.y, bag.z);
    this.scene.add(grp);
    this.lootBags.set(bag.id, grp);
  }

  removeLootBag(bagId: string, toastText?: string): void {
    const idx = this.state.groundLoot.findIndex(b => b.id === bagId);
    if (idx >= 0) this.state.groundLoot.splice(idx, 1);
    const mesh = this.lootBags.get(bagId);
    if (mesh) { this.scene.remove(mesh); this.lootBags.delete(bagId); }
    this.lootCooldown.delete(bagId);
    this.lootDisarmed.delete(bagId);
    if (toastText) this.ui.toast(toastText, 'info');
    if (this.ui.panel === 'loot' && this.ui.activeLootId === bagId) this.ui.closePanel();
  }

  private updateLootBags(dt: number): void {
    if (!this.state) return;
    const p = this.state.player;
    const now = performance.now() / 1000;
    const t = now;
    this.lootCollectT -= dt;
    for (let i = this.state.groundLoot.length - 1; i >= 0; i--) {
      const bag = this.state.groundLoot[i];
      if (!bag) continue;
      if (bag.expireAt !== undefined && this.state.worldTime >= bag.expireAt) {
        this.removeLootBag(bag.id, bag.death ? 'Your death bag faded away. Its items are lost.' : undefined);
        continue;
      }
      const mesh = this.lootBags.get(bag.id);
      if (mesh) {
        const d = Math.hypot(bag.x - p.x, bag.z - p.z);
        mesh.visible = d < 42;
        if (mesh.visible) { mesh.position.y = bag.y + 0.06 + Math.sin(t * 2.2 + bag.x) * 0.06; mesh.rotation.y = t * 0.7; }
      }
      // bags dropped by the player wait until the player steps away once
      if (this.lootDisarmed.has(bag.id) && Math.hypot(bag.x - p.x, bag.z - p.z) > 3.0) this.lootDisarmed.delete(bag.id);
      if (this.lootCollectT <= 0 && now >= (this.lootCooldown.get(bag.id) || 0) && !this.lootDisarmed.has(bag.id)) {
        const d = Math.hypot(bag.x - p.x, bag.z - p.z);
        if (d < 2.4 && Math.abs(bag.y - p.y) < 3.2) this.collectLootBag(bag);
      }
    }
    if (this.lootCollectT <= 0) this.lootCollectT = 0.35;
  }

  /** Picks up what fits from a ground loot bag. The rest stays for later. */
  collectLootBag(bag: GroundLoot): void {
    const got: string[] = []; let rarity = 0; let full = false;
    for (const [id, n] of Object.entries({ ...bag.items })) {
      if (n <= 0) continue;
      const add = this.addItem(id, n, true);
      if (add > 0) { got.push(`${add} ${itemName(id)}`); rarity = Math.max(rarity, itemRarity(id)); bag.items[id] = n - add; }
      if ((bag.items[id] || 0) <= 0) delete bag.items[id]; else full = true;
    }
    if (got.length) { this.audio.pickup(); this.ui.pickup(got.join(' · '), rarity); }
    if (!Object.keys(bag.items).length) this.removeLootBag(bag.id);
    else if (full && got.length) this.throttledToast('Your bag is full — some loot stays on the ground. Press E on the loot bag to see it.', 'lootfull', 1800, 'info');
  }

  private sleepInBed(s: StructInst): void {
    if (this.state.raid.active) { this.ui.toast('You cannot sleep during a raid!', 'error'); return; }
    if (!this.isNight) { this.ui.toast('You can only sleep at night.', 'info'); return; }
    const w = this.state.worldTime;
    const nextMorning = (Math.floor(w / DAY_LENGTH) + 1) * DAY_LENGTH + DAY_LENGTH * (6 / 24);
    this.state.worldTime = nextMorning;
    const p = this.state.player;
    p.hp = Math.min(p.maxHp, p.hp + 40); p.stamina = 100; p.hunger = Math.max(8, p.hunger - 10);
    if (s.data.baseId) {
      const b = this.state.bases.find(b => b.id === s.data.baseId);
      if (b) { p.respawnX = b.x; p.respawnZ = b.z + 2; p.respawnY = b.y + 0.4; }
    }
    this.ui.toast('You sleep until dawn. Health restored.', 'good');
    this.audio.craft();
  }

  private cycleFarmCrop(s: StructInst): void {
    const crop = ((s.data.crop || 0) + 1) % FARM_CROPS.length;
    s.data.crop = crop; s.data.progress = 0;
    this.ui.toast(`Farm plot now grows ${FARM_CROPS[crop].name}.`, 'info');
    this.audio.click();
  }

  // -------------------------------------------------------------------------
  // Structures, bases, Palbox progression and territory
  // -------------------------------------------------------------------------
  spawnStructureRuntime(data: StructureData): void {
    if (this.structs.has(data.id)) return;
    if (!STRUCTURE_DEFS[data.type] && data.type !== 'loot_cache') return;
    const obj = buildStructureModel(data.type, { tier: data.tier, opened: data.opened });
    obj.position.set(data.x, data.y, data.z);
    obj.rotation.y = data.rot * Math.PI / 2;
    this.scene.add(obj);
    const anim = obj.userData.anim as StructureAnim;
    for (const f of anim.float) f.userData.fy = f.position.y;
    for (const f of anim.flames) f.userData.fy = f.position.y;
    if (data.type === 'farm_plot' && anim.crops) anim.crops.scale.y = 0.3 + clamp(data.progress || 0, 0.1, 1) * 0.75;
    this.structs.set(data.id, { data, obj, anim, baseY: data.y, seed: hashString(data.id, 3) * 10 });
  }

  private createBase(x: number, y: number, z: number): string {
    const id = uid();
    let name = BASE_NAMES.find(n => !this.state.bases.some(b => b.name === n)) || `Base ${this.state.bases.length + 1}`;
    const base: BaseData = { id, name, x, y, z, level: 1, stock: {}, eggs: [], lastTick: this.state.worldTime };
    this.state.bases.push(base);
    this.refreshBaseRings();
    return id;
  }

  private assignBaseFor(x: number, z: number, y: number): string | undefined {
    let best: BaseData | undefined; let bestD = Infinity;
    for (const b of this.state.bases) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d <= baseLevelDef(b.level).radius + 0.5 && Math.abs(b.y - y) <= 12 && d < bestD) { best = b; bestD = d; }
    }
    return best?.id;
  }

  baseRadius(base: BaseData): number { return baseLevelDef(base.level).radius; }
  baseSlots(base: BaseData): number { return baseLevelDef(base.level).slots; }
  workerCount(baseId: string): number { return this.state.pals.filter(p => p.location === 'base' && p.baseId === baseId).length; }

  refreshBaseRings(): void {
    for (const r of this.baseRings.values()) { this.scene.remove(r); r.geometry.dispose(); (r.material as THREE.Material).dispose(); }
    this.baseRings.clear();
    for (const b of this.state.bases) {
      const radius = baseLevelDef(b.level).radius;
      const pts: number[] = [];
      for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const ring = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: '#62e7ff', transparent: true, opacity: 0.85, depthWrite: false }));
      ring.position.set(b.x, b.y + 0.35, b.z); ring.visible = false; ring.renderOrder = 3;
      this.scene.add(ring); this.baseRings.set(b.id, ring);
    }
  }

  updateTerritoryRings(): void {
    const manage = this.mode === 'playing' && this.ui.modalOpen && this.ui.panel === 'pals' && this.ui.palTab === 'base';
    const preview = !!this.placing && this.placing.kind === 'structure' && this.placing.id === 'palbox';
    for (const r of this.baseRings.values()) r.visible = manage || preview;
  }

  upgradeBase(baseId: string): void {
    const base = this.state.bases.find(b => b.id === baseId);
    if (!base) return;
    const next = base.level + 1;
    if (next > BASE_LEVELS.length) { this.ui.toast('This Palbox is already at its maximum level.', 'info'); return; }
    const cost = baseLevelDef(next).cost;
    if (!cost) return;
    if (!parseCost(cost, this.state.inv).ok) { this.throttledToast('Missing upgrade materials. Check the requirements list.', 'upgradefail'); this.audio.error(); return; }
    payFromMap(cost, this.state.inv);
    base.level = next;
    this.syncHotbarEmpty();
    this.refreshBaseRings();
    this.addXp(30 * next);
    this.audio.levelUp();
    this.unlock('base_up');
    const def = baseLevelDef(next);
    this.ui.toast(`${base.name} upgraded to level ${next}: ${def.title}. Radius ${def.radius}m, ${def.slots} worker slots.`, 'good');
    this.burst(base.x, base.y + 2.5, base.z, '#62e7ff', 16, 3.4, 0.8);
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  // -------------------------------------------------------------------------
  // Palbox roster: deploy, box, jobs, healing and breeding
  // -------------------------------------------------------------------------
  palSpecies(pal: PalInstance): PalSpecies { return PAL_BY_ID[pal.speciesId]; }
  palDisplayName(pal: PalInstance): string { return pal.nickname?.trim() || pal.name; }

  private removePalMob(palUid: string): void {
    const m = this.palMobs.get(palUid);
    if (!m) return;
    this.removeMob(m);
    this.palMobs.delete(palUid);
  }

  private despawnOldPalMob(palUid: string): void { this.removePalMob(palUid); }

  spawnPalEntity(pal: PalInstance, atBase: boolean): void {
    const sp = PAL_BY_ID[pal.speciesId];
    if (!sp) return;
    this.removePalMob(pal.uid);
    const elements = (pal.elements && pal.elements.length ? pal.elements : sp.elements) as Element[];
    const stats = palStats({ speciesId: pal.speciesId, level: pal.level, traits: pal.traits || [], elements, alpha: pal.alpha, eggMove: pal.eggMove, palace: pal.palace }, pal.name);
    pal.maxHp = stats.hp;
    if (!pal.hp || pal.hp > stats.hp) pal.hp = stats.hp;
    if (pal.hp <= 0) pal.hp = Math.max(1, Math.round(stats.hp * (pal.location === 'base' ? 0.4 : 0.8)));
    const model = buildPalModel(sp);
    let x = this.state.player.x + 1.6, z = this.state.player.z + 1.4;
    let y = this.state.player.y; let homeX = x, homeZ = z;
    if (pal.location === 'base') {
      const base = this.state.bases.find(b => b.id === pal.baseId);
      if (base) {
        homeX = base.x; homeZ = base.z;
        const ang = hashString(pal.uid, 9) * Math.PI * 2 + 0.3;
        x = base.x + Math.cos(ang) * 2.6; z = base.z + Math.sin(ang) * 2.6;
        y = this.world.floorBelow(x, z, base.y + 3, 8) ?? base.y;
      }
    } else {
      y = this.world.floorBelow(x, z, this.state.player.y + 2, 6) ?? this.state.player.y;
    }
    model.root.position.set(x, y + model.hover, z);
    this.scene.add(model.root);
    const mob: Mob = {
      uid: pal.uid, kind: 'pal', speciesId: pal.speciesId, species: sp, name: sp.name, level: pal.level,
      hp: pal.hp, maxHp: pal.maxHp, atk: stats.atk, def: stats.def, spd: stats.spd, workSpeed: stats.work,
      elements, traits: pal.traits || [], x, y, z, yaw: 0, group: model.root, model, height: model.height, state: 'idle', stateTimer: 0, attackCd: 0, thinkTimer: 0,
      homeX, homeZ, targetX: x, targetZ: z, moveX: 0, moveZ: 0, aggro: false, aggroUntil: 0, boss: false, rarity: sp.rarity,
      palUid: pal.uid, baseId: pal.baseId, stationId: undefined, jobOverride: pal.job || 'auto', workStuck: 0, combatUntil: 0,
      knockX: 0, knockZ: 0, fuse: 0, blockCd: 0, alertedUntil: 0, raid: false, idleTimer: 1, splash: 0,
    };
    if (atBase) mob.state = 'idle';
    this.palMobs.set(pal.uid, mob);
  }

  deployPal(uidArg: string, loc: 'base' | 'companion', baseId?: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    if (loc === 'companion') {
      for (const other of this.state.pals) {
        if (other.uid !== pal.uid && other.location === 'companion') { other.location = 'box'; other.baseId = undefined; this.removePalMob(other.uid); }
      }
      this.removePalMob(pal.uid);
      pal.location = 'companion'; pal.baseId = undefined;
      this.spawnPalEntity(pal, false);
      this.unlock('companion');
      this.ui.toast(`${this.palDisplayName(pal)} joins you as your companion!`, 'good');
      this.audio.palCry(pal.elements?.[0] || 'neutral');
      this.ui.refreshIfOpen();
      return;
    }
    const base = this.state.bases.find(b => b.id === baseId);
    if (!base) { this.throttledToast('Place a Palbox first to found a base.', 'nobase'); return; }
    if (!(pal.location === 'base' && pal.baseId === base.id)) {
      if (this.workerCount(base.id) >= this.baseSlots(base)) {
        this.throttledToast(`${base.name} is full (${this.baseSlots(base)} worker slots). Upgrade the Palbox or box another Pal.`, 'basefull');
        this.audio.error(); return;
      }
    }
    this.removePalMob(pal.uid);
    pal.location = 'base'; pal.baseId = base.id;
    this.spawnPalEntity(pal, true);
    this.unlock('deployed_worker');
    this.audio.palCry(pal.elements?.[0] || 'neutral');
    this.ui.toast(`${this.palDisplayName(pal)} is now working at ${base.name}.`, 'good');
    this.ui.refreshIfOpen();
  }

  boxPal(uidArg: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    this.removePalMob(pal.uid);
    pal.location = 'box'; pal.baseId = undefined;
    this.audio.click();
    this.ui.toast(`${this.palDisplayName(pal)} returned to the Palbox.`, 'info');
    this.ui.refreshIfOpen();
  }

  setPalJob(uidArg: string, job: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    const sp = PAL_BY_ID[pal.speciesId];
    if (job !== 'auto' && !palWorks(sp, pal.elements).includes(job as Job)) return;
    pal.job = job;
    const mob = this.palMobs.get(pal.uid);
    if (mob) { mob.jobOverride = job; mob.stationId = undefined; mob.state = 'idle'; mob.thinkTimer = 0; }
    this.ui.toast(`${this.palDisplayName(pal)}: ${JOB_NAMES[job] || job}`, 'info');
    this.ui.refreshIfOpen();
  }

  renamePal(uidArg: string, rawName: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    const name = rawName.trim().slice(0, 22);
    pal.nickname = name || undefined;
    this.ui.toast(name ? `Renamed to ${name}.` : `Name reset to ${pal.name}.`, 'info');
    this.ui.refreshIfOpen();
  }

  healPal(uidArg: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    if (pal.hp >= pal.maxHp) { this.ui.toast(`${this.palDisplayName(pal)} is already healthy.`, 'info'); return; }
    if ((this.state.inv.medicine || 0) <= 0) { this.throttledToast('No medicine. Craft some at a Medicine Station.', 'nomeds'); return; }
    this.removeItem('medicine', 1);
    pal.hp = pal.maxHp;
    const mob = this.palMobs.get(pal.uid);
    if (mob) mob.hp = mob.maxHp;
    this.audio.craft();
    this.ui.toast(`${this.palDisplayName(pal)} healed to full health.`, 'good');
    this.ui.refreshIfOpen();
  }

  /** Turns a stored Pal into an Electric Pal at a Pal Charger: costs 1 Battery and 2 Electric Shards. */
  electrifyPal(uidArg: string): void {
    const pal = this.state.pals.find(p => p.uid === uidArg);
    if (!pal) return;
    const sp = PAL_BY_ID[pal.speciesId];
    if (!sp) return;
    const cur = pal.elements && pal.elements.length ? pal.elements : sp.elements;
    if (cur.includes('electric')) { this.throttledToast(`${this.palDisplayName(pal)} is already an Electric Pal.`, 'alreadyelec'); return; }
    if ((this.state.inv.battery || 0) < 1 || (this.state.inv.electric_shard || 0) < 2) {
      this.throttledToast('A Pal Charger needs 1 Battery and 2 Electric Shards in your pack for each Pal.', 'eleccost');
      this.audio.error(); return;
    }
    this.removeItem('battery', 1); this.removeItem('electric_shard', 2);
    pal.elements = ['electric'];
    const st = palStats({ speciesId: pal.speciesId, level: pal.level, traits: pal.traits || [], elements: pal.elements, alpha: pal.alpha, eggMove: pal.eggMove, palace: pal.palace }, pal.name);
    pal.maxHp = st.hp;
    if (pal.hp > pal.maxHp) pal.hp = pal.maxHp;
    if (pal.hp <= 0) pal.hp = pal.maxHp;
    const works = palWorks(sp, pal.elements);
    if (pal.job && pal.job !== 'auto' && !works.includes(pal.job as Job)) pal.job = 'auto';
    const mob = this.palMobs.get(pal.uid);
    if (mob) {
      mob.elements = ['electric'];
      mob.maxHp = st.hp; if (mob.hp > mob.maxHp) mob.hp = mob.maxHp;
      if (mob.hp <= 0) mob.hp = st.hp;
      mob.atk = st.atk; mob.def = st.def; mob.workSpeed = st.work;
      mob.jobOverride = pal.job || 'auto'; mob.stationId = undefined; mob.state = 'idle'; mob.thinkTimer = 0;
    }
    const at = mob || this.state.player;
    this.burst(at.x, at.y + 1.0, at.z, '#ffe05a', 12, 2.4, 0.6);
    this.audio.levelUp();
    this.ui.toast(`${this.palDisplayName(pal)} is now an Electric Pal! It can work at Pal Generators and boosts mines.`, 'good');
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  /** Loads one Battery into a Battery Bank: +300 s of base power. */
  loadBatteryBank(s: StructInst): void {
    const d = s.data;
    const loaded = (d.batteries || 0) + Math.ceil((d.charge || 0) / BATTERY_POWER_SECONDS);
    if (loaded >= BATTERY_BANK_MAX) { this.throttledToast(`This Battery Bank is full (${BATTERY_BANK_MAX} batteries).`, 'bankfull'); this.audio.error(); return; }
    if ((this.state.inv.battery || 0) <= 0) { this.throttledToast('No Battery in your pack. Craft one at an Anvil: 3 Copper Wire, 1 Iron Ingot, 1 Electric Shard.', 'nobattery'); this.audio.error(); return; }
    this.removeItem('battery', 1);
    d.batteries = (d.batteries || 0) + 1;
    this.audio.click();
    this.ui.toast(`Battery loaded. +${Math.round(BATTERY_POWER_SECONDS / 60)} minutes of base power.`, 'good');
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  breedFoodAvailable(base: BaseData): boolean {
    return (base.stock[BREED_FOOD_ITEM] || 0) + (this.state.inv[BREED_FOOD_ITEM] || 0) >= BREED_FOOD_COST;
  }
  private consumeBreedFood(base: BaseData): boolean {
    let need = BREED_FOOD_COST;
    const fromStock = Math.min(need, base.stock[BREED_FOOD_ITEM] || 0);
    if (fromStock > 0) {
      base.stock[BREED_FOOD_ITEM] -= fromStock;
      if (base.stock[BREED_FOOD_ITEM] <= 0) delete base.stock[BREED_FOOD_ITEM];
      need -= fromStock;
    }
    if (need > 0) {
      if ((this.state.inv[BREED_FOOD_ITEM] || 0) >= need) { this.removeItem(BREED_FOOD_ITEM, need); need = 0; }
    }
    return need === 0;
  }
  private baseHasIncubator(baseId: string): boolean {
    return [...this.structs.values()].some(s => s.data.baseId === baseId && INCUBATOR_TYPES.includes(s.data.type));
  }
  private idleBreedingFacility(baseId: string): StructInst | null {
    const list = [...this.structs.values()].filter(s => s.data.baseId === baseId && BREED_FACILITIES[s.data.type]);
    list.sort((a, b) => BREED_FACILITIES[b.data.type].tier - BREED_FACILITIES[a.data.type].tier);
    for (const s of list) {
      if (s.data.breedA && s.data.breedB && (s.data.breedEnd || 0) > this.state.worldTime) continue;
      return s;
    }
    return null;
  }
  /** Legacy breed button: uses the best idle breeding facility in the base. */
  startBreed(baseId: string, uidA: string, uidB: string): void {
    const base = this.state.bases.find(b => b.id === baseId);
    if (!base) return;
    const fac = this.idleBreedingFacility(base.id);
    if (!fac) {
      const any = [...this.structs.values()].some(s => s.data.baseId === base.id && BREED_FACILITIES[s.data.type]);
      this.throttledToast(any ? 'All breeding facilities here are busy. Wait for the current egg to be laid.' : 'Build a breeding facility here first: Breeding Pen, Breeding Farm, Genetics Lab, Mutation Chamber or Elite Breeding Center.', 'breed', 2200);
      return;
    }
    this.assignBreeding(fac.data.id, uidA, uidB);
  }
  /** Starts a timed breeding job. Needs 2 Wheat (base storage first, then your bag) and an incubator in the base. */
  assignBreeding(facilityId: string, uidA: string, uidB: string): void {
    const s = this.structs.get(facilityId);
    const def = s ? BREED_FACILITIES[s.data.type] : undefined;
    if (!s || !def) return;
    const base = this.state.bases.find(b => b.id === s.data.baseId);
    if (!base) { this.throttledToast('Breeding facilities must stand inside a Palbox territory.', 'breed'); return; }
    if (sBreedingMul(this.state) <= 0) { this.throttledToast('Breeding is disabled: Pal Breeding Speed is 0 in World Settings.', 'breed'); return; }
    const a = this.state.pals.find(p => p.uid === uidA), b = this.state.pals.find(p => p.uid === uidB);
    if (!a || !b || a.uid === b.uid) { this.throttledToast('Choose two different Pals from the Palbox.', 'breed'); return; }
    if (a.location !== 'box' || b.location !== 'box') { this.throttledToast('Both parents must be stored in the Palbox (not deployed as companion or workers).', 'breed'); return; }
    if (s.data.breedA && s.data.breedB && (s.data.breedEnd || 0) > this.state.worldTime) { this.throttledToast(`${def.name} is busy breeding. ${Math.ceil((s.data.breedEnd || 0) - this.state.worldTime)}s left.`, 'breed'); return; }
    if (base.eggs.length >= MAX_EGGS_PER_BASE) { this.throttledToast('Egg storage is full. Hatch an egg first.', 'breed'); return; }
    if (!this.baseHasIncubator(base.id)) { this.throttledToast('Build an Incubator or Egg Incubation Facility in this base to hatch eggs.', 'breed'); return; }
    if (!this.consumeBreedFood(base)) { this.throttledToast(`Breeding needs ${BREED_FOOD_COST} Wheat. Grow wheat in a Farm Plot, or keep wheat in base storage or your bag.`, 'breed', 2400); return; }
    const sa = PAL_BY_ID[a.speciesId], sb = PAL_BY_ID[b.speciesId];
    const duration = def.seconds / Math.max(0.25, sBreedingMul(this.state));
    s.data.breedA = a.uid; s.data.breedB = b.uid; s.data.breedStart = this.state.worldTime; s.data.breedEnd = this.state.worldTime + duration;
    s.data.breedTier = def.tier;
    s.data.status = `Breeding ${this.palDisplayName(a)} × ${this.palDisplayName(b)}`;
    this.audio.palCry(sa?.elements[0] || 'neutral');
    this.ui.toast(`${this.palDisplayName(a)} and ${this.palDisplayName(b)} are breeding in the ${def.name}. Egg ready in ${Math.ceil(duration)}s.`, 'good');
    this.ui.refreshIfOpen();
  }
  private completeBreeding(s: StructInst, base: BaseData): void {
    const a = this.state.pals.find(p => p.uid === s.data.breedA), b = this.state.pals.find(p => p.uid === s.data.breedB);
    const def = BREED_FACILITIES[s.data.type];
    s.data.breedA = undefined; s.data.breedB = undefined; s.data.breedStart = undefined; s.data.breedEnd = undefined;
    if (!a || !b) { s.data.status = 'Breeding stopped (parent missing)'; return; }
    const res = breedOffspring(a, b, { worldTime: this.state.worldTime, mutationMul: sMutationMul(this.state) * (1 + (def?.mutationBonus || 0) * 2), tier: def?.tier || 1 });
    registerHybridSpecies(res.species);
    this.state.hybrids[res.species.id] = res.species;
    const sp = res.species;
    const dexReg = PALDEX.paldexBred(this.state, sp, { parents: [a.speciesId, b.speciesId], traits: res.traits, eggMove: res.eggMove, mutations: res.mutations, facility: s.data.type });
    const egg: EggData = {
      id: uid(), speciesId: sp.id, elements: res.elements, traits: res.traits,
      level: Math.min(WORLD_PAL_MAX_LEVEL, Math.max(1, Math.floor(((a.level + b.level) / 2) * 0.8) + 1)),
      readyAt: this.state.worldTime + sEggHatchSec(this.state),
      parentNames: [`${this.palDisplayName(a)} Lv.${a.level}`, `${this.palDisplayName(b)} Lv.${b.level}`],
      eggMove: res.eggMove, generation: res.generation, mutations: res.mutations, facility: s.data.type, hybrid: true,
    };
    base.eggs.push(egg);
    this.state.stats.hybridsBred++;
    s.data.status = `Laid egg: ${sp.name} (Gen ${res.generation})`;
    this.audio.palCry(sp.elements[0]); this.audio.levelUp();
    const mut = res.mutations.length ? ` Mutation: ${res.mutations.map(m => MUTATION_BY_ID[m]?.name || m).join(', ')}.` : '';
    this.ui.toast(`${sp.name} egg laid (Gen ${res.generation} hybrid from ${this.palDisplayName(a)} + ${this.palDisplayName(b)}).${mut} Paldex #${String(sp.num).padStart(4, '0')}${dexReg.isNewHybrid || dexReg.isNewDiscovery ? ' · NEW PALDEX ENTRY!' : ''} Place it in the incubator to hatch.`, 'good');
    this.addXp(20);
    this.ui.refreshIfOpen();
  }
  hatchEgg(baseId: string, eggId: string): void {
    const base = this.state.bases.find(b => b.id === baseId);
    if (!base) return;
    const idx = base.eggs.findIndex(e => e.id === eggId);
    if (idx < 0) return;
    const egg = base.eggs[idx];
    if (!this.baseHasIncubator(base.id)) { this.ui.toast('Build an Incubator or Egg Incubation Facility in this base to hatch eggs.', 'error'); return; }
    if (this.state.worldTime < egg.readyAt) { this.ui.toast(`The egg is still warming. ${Math.ceil(egg.readyAt - this.state.worldTime)}s left.`, 'info'); return; }
    const sp = PAL_BY_ID[egg.speciesId];
    if (!sp) { base.eggs.splice(idx, 1); return; }
    const stats = palStats({ speciesId: egg.speciesId, level: egg.level, traits: egg.traits, elements: egg.elements, eggMove: egg.eggMove });
    const pal: PalInstance = {
      uid: uid(), speciesId: egg.speciesId, name: sp.name, level: egg.level, xp: 0, hp: stats.hp, maxHp: stats.hp,
      traits: egg.traits, elements: egg.elements, gender: Math.random() < 0.5 ? 'M' : 'F', morale: 85, hunger: 85,
      location: 'box', job: 'auto', eggMove: egg.eggMove, workLv: 1, workXp: 0, mutations: egg.mutations?.length ? [...egg.mutations] : undefined,
    };
    this.state.pals.push(pal);
    base.eggs.splice(idx, 1);
    this.state.stats.hatches++;
    const first = !((this.state.codex[sp.id]?.caught || 0) > 0);
    this.state.codex[sp.id] = { seen: true, caught: (this.state.codex[sp.id]?.caught || 0) + 1 };
    PALDEX.paldexRegister(this.state, sp, 'hatched');
    this.unlock('hatched');
    const tp = sp.hybrid ? 2 : 0; if (tp) this.addTechPoints(tp, true);
    this.addXp(50);
    this.audio.levelUp(); this.audio.palCry(egg.elements[0] || 'neutral');
    this.burst(base.x, base.y + 1.4, base.z, '#ffd8f0', 12, 2.4, 0.7);
    const mutTxt = egg.mutations?.length ? ` Mutations: ${egg.mutations.map(m => MUTATION_BY_ID[m]?.name || m).join(', ')}.` : '';
    this.ui.toast(`The egg hatched into ${sp.name} Lv.${egg.level}${sp.hybrid ? ` (Gen ${sp.generation} hybrid${first ? ', new discovery' : ''})` : ''}! It is in your Palbox.${mutTxt}${tp ? ' +2 tech points.' : ''}`, 'good');
    this.ui.refreshIfOpen();
  }

  // -------------------------------------------------------------------------
  // Mob helpers, wild Pals and capture spheres
  // -------------------------------------------------------------------------
  private removeMob(m: Mob): void {
    if (m.captureMesh) { m.captureMesh.removeFromParent(); m.captureMesh = undefined; }
    m.group.removeFromParent();
    if (this.activeBoss === m) { this.activeBoss = null; this.ui.setBoss(null); }
  }

  /** Spawns a persistent recruited human worker at the given position. */
  spawnRecruitedMob(h: HumanWorker, x: number, y: number, z: number): Mob {
    const model = buildHumanModel('recruit_' + (h.look || 'villager_a'));
    model.root.position.set(x, y, z);
    this.scene.add(model.root);
    const m: Mob = {
      uid: `recruit_${h.id}`, kind: 'npc', npcType: 'recruited', faction: 'recruited', humanId: h.id,
      name: h.name, level: h.level, hp: h.hp, maxHp: h.maxHp, atk: 6, def: 3, spd: 2.45, workSpeed: 1, elements: ['neutral'], traits: [...(h.traits || [])],
      x, y, z, yaw: Math.random() * Math.PI * 2, group: model.root, model, height: model.height, state: 'idle', stateTimer: 0, attackCd: 0, thinkTimer: Math.random() * 2,
      homeX: x, homeZ: z, targetX: x, targetZ: z, moveX: 0, moveZ: 0, aggro: false, aggroUntil: 0, boss: false, rarity: 0, baseId: h.baseId,
      jobOverride: h.job || 'auto', workStuck: 0, combatUntil: 0, knockX: 0, knockZ: 0, fuse: 0, blockCd: 0, alertedUntil: 0, raid: false, idleTimer: 0, splash: 0,
    };
    this.npcs.push(m);
    return m;
  }

  private surfaceSpawnPoint(x: number, z: number): number | null {
    const xi = Math.floor(x), zi = Math.floor(z);
    if (xi < 3 || zi < 3 || xi > WORLD_SIZE - 4 || zi > WORLD_SIZE - 4) return null;
    const top = this.world.topSolidY(x, z, 254);
    const id = this.world.getBlock(xi, top - 1, zi);
    if (id === B.AIR || id === B.WATER || id === B.LAVA) return null;
    if (id >= B.OAK_LEAVES && id <= B.ANCIENT_LEAVES) return null;
    if (id === B.OAK_LOG || id === B.PINE_LOG || id === B.BIRCH_LOG || id === B.DARK_LOG || id === B.JUNGLE_LOG || id === B.ANCIENT_LOG || id === B.CACTUS) return null;
    if (this.world.getBlock(xi, top, zi) !== B.AIR || this.world.getBlock(xi, top + 1, zi) !== B.AIR) return null;
    return top;
  }

  /** Moves a creature along the terrain. Returns false if a ledge or wall blocks it. */
  private mobStepToward(m: Mob, tx: number, tz: number, speed: number, dt: number): boolean {
    const dx = tx - m.x, dz = tz - m.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.06) return true;
    const step = Math.min(d, speed * dt);
    const nx = clamp(m.x + (dx / d) * step, 2.2, WORLD_SIZE - 2.2), nz = clamp(m.z + (dz / d) * step, 2.2, WORLD_SIZE - 2.2);
    const ny = this.world.floorBelow(nx, nz, m.y + 1.25, 3);
    if (ny === null) return false;
    const foot = this.world.getBlock(Math.floor(nx), Math.floor(ny + 0.2), Math.floor(nz));
    if (foot === B.WATER || foot === B.LAVA || foot === B.LAVA) return false;
    const mdx = nx - m.x, mdz = nz - m.z;
    m.x = nx; m.z = nz; m.y = ny;
    const targetYaw = Math.atan2(-(dx / d), -(dz / d));
    let diff = targetYaw - m.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    m.yaw += diff * Math.min(1, dt * 10);
    m.splash = Math.max(m.splash, clamp(speed / 4.0, 0.3, 1.2));
    return true;
  }

  private tryMobStep(m: Mob, tx: number, tz: number, speed: number, dt: number): boolean {
    if (this.mobStepToward(m, tx, tz, speed, dt)) return true;
    const dx = tx - m.x, dz = tz - m.z; const d = Math.hypot(dx, dz) || 1;
    const side = (hashString(m.uid, 3) > 0.5 ? 1 : -1) * 1.8;
    const px = -dz / d * side, pz = dx / d * side;
    return this.mobStepToward(m, m.x + px, m.z + pz, speed, dt);
  }

  private placeMobModel(m: Mob, dt: number, mode = 'idle'): void {
    const t = performance.now() / 1000;
    m.group.position.set(m.x, m.y + m.model.hover + (m.kind === 'wildpal' || m.kind === 'pal' ? Math.sin(t * 2.2 + m.homeX) * 0.025 : 0), m.z);
    m.group.rotation.y = m.yaw;
    animateCreature(m.model, t, m.splash, mode, dt);
  }

  private spawnWildPal(opts: { species?: PalSpecies; x?: number; z?: number; level?: number; boss?: boolean; temper?: Temperament; eventTag?: string; baby?: boolean; homeX?: number; homeZ?: number; quiet?: boolean } = {}): Mob | null {
    if (!this.world || !this.state) return null;
    if (!opts.x && this.wildMobs.length >= this.wildCap()) return null;
    const p = this.state.player;
    for (let tries = 0; tries < 12; tries++) {
      let x: number, z: number, top: number | null;
      if (opts.x !== undefined && opts.z !== undefined) {
        x = clamp(opts.x, 5, WORLD_SIZE - 6); z = clamp(opts.z, 5, WORLD_SIZE - 6);
        top = this.surfaceSpawnPoint(x, z) ?? this.world.floorBelow(x, z, this.world.surfaceHeight(Math.floor(x), Math.floor(z)) + 2, 10);
      } else {
        const ang = Math.random() * Math.PI * 2, r = 15 + Math.random() * 20;
        x = clamp(p.x + Math.cos(ang) * r, 5, WORLD_SIZE - 6); z = clamp(p.z + Math.sin(ang) * r, 5, WORLD_SIZE - 6);
        top = this.surfaceSpawnPoint(x, z);
      }
      if (top === null) { if (opts.x !== undefined) return null; continue; }
      const bio = this.world.columnBiome(Math.floor(x), Math.floor(z));
      if (bio.id === 0 && opts.x === undefined) continue;
      const sp = opts.species || this.pickWildSpeciesAt(bio.key);
      if (!sp) { if (opts.x !== undefined) return null; continue; }
      const distFromSpawn = Math.hypot(x - this.world.spawn.x, z - this.world.spawn.z);
      let level = opts.level ?? (2 + Math.floor(distFromSpawn / 46) + Math.floor(this.dayNumber * 0.65) + Math.floor(Math.random() * 3));
      level = clamp(level, 2, WORLD_PAL_MAX_LEVEL);
      // boss difficulty setting: 0 disables bosses, 50 = standard, 100 = very strong
      const bossAllowed = wsVal(this.state, 'bossDifficulty') > 0;
      const boss = bossAllowed && (opts.boss ?? ((sp.rarity === 3 && Math.random() < 0.5) || (this.dayNumber >= 2 && Math.random() < 0.014)));
      if (boss && opts.level === undefined) level = Math.min(WORLD_PAL_MAX_LEVEL, level + 4);
      const stats = palStats({ speciesId: sp.id, level, traits: [] });
      const bossMul = sBossMul(this.state);
      const bosss = boss ? (sp.rarity === 3 ? 2.8 : 3.4) * bossMul : opts.baby ? 0.55 : 1;
      const model = buildPalModel(sp);
      const scale = boss ? 1.36 : opts.baby ? 0.68 : 1.0;
      model.root.scale.setScalar(scale);
      const yaw = Math.random() * Math.PI * 2;
      model.root.position.set(x, top + model.hover, z);
      model.root.rotation.y = yaw;
      this.scene.add(model.root);
      const temper: Temperament = opts.temper ?? (boss ? 'aggressive' : opts.baby ? 'peaceful' : palTemperament(sp));
      const m: Mob = {
        uid: `w_${uid()}`, kind: 'wildpal', speciesId: sp.id, species: sp, name: boss ? `Alpha ${sp.name}` : sp.name,
        level, hp: Math.round(stats.hp * bosss), maxHp: Math.round(stats.hp * bosss), atk: stats.atk * (boss ? 1.5 * bossMul : 1), def: stats.def, spd: stats.spd, workSpeed: stats.work,
        elements: [...sp.elements], traits: [], x, y: top, z, yaw, group: model.root, model, height: model.height * scale,
        state: 'roam', stateTimer: 0, attackCd: 0, thinkTimer: Math.random() * 2, homeX: opts.homeX ?? x, homeZ: opts.homeZ ?? z, targetX: x, targetZ: z, moveX: 0, moveZ: 0,
        aggro: false, aggroUntil: 0, boss, rarity: sp.rarity, jobOverride: 'auto', workStuck: 0, combatUntil: 0, knockX: 0, knockZ: 0, fuse: 0, blockCd: 0, alertedUntil: 0, raid: false, idleTimer: 0, splash: 0,
        temper, behavior: 'wander', behaviorT: 0, eventTag: opts.eventTag,
      };
      this.wildMobs.push(m);
      const cd = this.state.codex[sp.id];
      this.state.codex[sp.id] = { seen: true, caught: cd?.caught || 0 };
      PALDEX.paldexSee(this.state, sp);
      if (boss && !opts.quiet && !opts.eventTag) { this.activeBoss = m; this.ui.toast(`A powerful ${m.name} Lv.${level} appeared! Weaken it and use a strong sphere, or defeat it for a Monster Core.`, 'info'); }
      return m;
    }
    return null;
  }

  private pickWildSpeciesAt(bioKey: string): PalSpecies | null {
    let sp = pickWildSpecies(bioKey, this.isNight, Math.random);
    // weather conditions attract matching elemental Pals
    const weatherEl: Element | null = this.weatherKind === 'rain' ? 'electric' : this.weatherKind === 'snow' ? 'ice' : this.weatherKind === 'ash' ? 'fire' : null;
    if (weatherEl && Math.random() < 0.4) {
      const pool = PAL_SPECIES.filter(s => s.elements.includes(weatherEl) && s.habitat.includes(bioKey));
      if (pool.length) sp = pool[Math.floor(Math.random() * pool.length)];
    }
    // night favours Dark Pals
    if (this.isNight && Math.random() < 0.32) {
      const pool = PAL_SPECIES.filter(s => s.elements.includes('dark') && s.habitat.includes(bioKey));
      if (pool.length) sp = pool[Math.floor(Math.random() * pool.length)];
    }
    return sp;
  }

  private tryWildReproduce(): boolean {
    const cap = QUALITY_SETTINGS[this.state.settings.quality].wildPals;
    if (this.wildMobs.length >= cap) return false;
    for (const a of this.wildMobs) {
      if (a.boss || a.aggro || !a.species || (a.temper || 'peaceful') !== 'peaceful') continue;
      const mate = this.wildMobs.find(b => b !== a && b.speciesId === a.speciesId && !b.boss && !b.aggro && Math.hypot(b.x - a.x, b.z - a.z) < 9);
      if (!mate) continue;
      const sx = a.x + (Math.random() - 0.5) * 3, sz = a.z + (Math.random() - 0.5) * 3;
      if (this.surfaceSpawnPoint(sx, sz) === null) continue;
      const baby = this.spawnWildPal({ species: a.species, x: clamp(sx, 5, WORLD_SIZE - 6), z: clamp(sz, 5, WORLD_SIZE - 6), level: 2 + Math.floor(Math.random() * 4), temper: 'peaceful', baby: true, homeX: a.homeX, homeZ: a.homeZ, quiet: true });
      if (baby) { baby.homeX = a.homeX; baby.homeZ = a.homeZ; this.burst(baby.x, baby.y + 0.7, baby.z, '#ffd8f0', 6, 1.4, 0.5); return true; }
    }
    return false;
  }

  private updateWildPals(dt: number, now: number): void {
    const p = this.state.player;
    for (let i = this.wildMobs.length - 1; i >= 0; i--) {
      const m = this.wildMobs[i];
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d > 76 && m.state !== 'capturing') { this.removeMob(m); this.wildMobs.splice(i, 1); continue; }
      this.updateWildMob(m, dt, now);
    }
    this.wildSpawnT -= dt;
    if (this.wildSpawnT <= 0) {
      const pop = sPopMul(this.state);
      this.wildSpawnT = (1.3 + Math.random() * 1.5) / Math.max(0.4, pop);
      const cap = this.wildCap();
      if (cap > 0 && this.wildMobs.length < cap) {
        if (Math.random() < 0.2) this.tryWildReproduce();
        else this.spawnWildPal();
      }
    }
  }

  /** Chooses the next step of a wild Pal's daily routine: wander, forage, drink, group up or rest. */
  private planWildRoutine(m: Mob): void {
    m.thinkTimer = 3 + Math.random() * 4;
    const night = this.isNight;
    const rat = Math.random();
    let behavior = 'wander';
    if (night && rat < 0.6) behavior = 'rest';
    else if (rat < (night ? 0.78 : 0.36)) behavior = 'forage';
    else if (rat < (night ? 0.88 : 0.52)) behavior = 'drink';
    else if (rat < 0.7 && this.wildMobs.length > 2) behavior = 'group';
    m.behavior = behavior;
    m.behaviorT = 5 + Math.random() * 6;
    if (behavior === 'rest') { m.targetX = m.x; m.targetZ = m.z; m.behaviorT = 8 + Math.random() * 9; return; }
    const homeX = m.temper === 'peaceful' ? m.homeX * 0.35 + m.x * 0.65 : m.homeX;
    const homeZ = m.temper === 'peaceful' ? m.homeZ * 0.35 + m.z * 0.65 : m.homeZ;
    if (behavior === 'drink') {
      let bestX = homeX, bestZ = homeZ, bestH = this.world.surfaceHeight(Math.floor(m.x), Math.floor(m.z));
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 6;
        const tx = clamp(m.x + Math.cos(a) * r, 4, WORLD_SIZE - 5), tz = clamp(m.z + Math.sin(a) * r, 4, WORLD_SIZE - 5);
        const h = this.world.surfaceHeight(Math.floor(tx), Math.floor(tz));
        if (h < bestH) { bestH = h; bestX = tx; bestZ = tz; }
      }
      m.targetX = bestX; m.targetZ = bestZ; return;
    }
    if (behavior === 'group') {
      const mate = this.wildMobs.find(o => o !== m && o.speciesId === m.speciesId && Math.hypot(o.x - m.x, o.z - m.z) < 14 && Math.hypot(o.x - m.x, o.z - m.z) > 1.5);
      if (mate) { m.targetX = mate.x + (Math.random() - 0.5) * 2.5; m.targetZ = mate.z + (Math.random() - 0.5) * 2.5; return; }
    }
    const a = Math.random() * Math.PI * 6.283, r = 2 + Math.random() * (m.temper === 'peaceful' ? 8 : 5);
    m.targetX = clamp(homeX + Math.cos(a) * r, 3, WORLD_SIZE - 4);
    m.targetZ = clamp(homeZ + Math.sin(a) * r, 3, WORLD_SIZE - 4);
  }

  private updateWildMob(m: Mob, dt: number, now: number): void {
    m.splash = 0;
    if (m.state === 'capturing') {
      m.stateTimer -= dt;
      if (m.captureMesh) {
        const wob = Math.sin(now * 19) * 0.22 * Math.min(1, m.stateTimer * 2);
        m.captureMesh.position.set(m.x + Math.sin(now * 13) * 0.03, m.y + m.height * 0.5 + 0.15 + Math.abs(Math.sin(now * 7)) * 0.16, m.z);
        m.captureMesh.rotation.set(0, now * 4, wob);
      }
      if (m.stateTimer <= 0) this.resolveCapture(m);
      return;
    }
    const p = this.state.player;
    const dP = Math.hypot(p.x - m.x, p.z - m.z);
    if (m.aggro && (now > m.aggroUntil || dP > 40)) m.aggro = false;
    if (m.stateTimer > 0) m.stateTimer -= dt;
    if (m.attackCd > 0) m.attackCd -= dt;
    const temper: Temperament = m.temper || 'peaceful';
    const nightBoost = this.isNight && temper !== 'peaceful' ? 1.25 * sNightDangerMul(this.state) : 1;
    // temperament: aggressive and territorial Pals guard their home; peaceful Pals flee from strangers
    if (!m.aggro && Math.abs(m.y - p.y) < 5) {
      const aggroMul = sWildAggroMul(this.state);
      const notice = aggroMul <= 0 ? 0 : (temper === 'aggressive' ? (this.isNight ? 12 : 7) : temper === 'territorial' ? 5.5 : 3.0) * Math.min(2.2, aggroMul);
      if (dP < notice) {
        if (temper === 'peaceful') {
          if (m.state !== 'flee') { m.state = 'flee'; m.stateTimer = 3.0; }
        } else { m.aggro = true; m.aggroUntil = now + 16; }
      }
    }
    // aggressive Pals fight bandits and hostile undead near their territory
    if (temper !== 'peaceful' || m.aggro) {
      let foe: Mob | null = null;
      if (temper !== 'peaceful' && !(m.aggro && dP < 12)) {
        let bd = 10;
        for (const n of this.npcs) {
          if (n.faction === 'bandit') { /* bandits are always fair game */ }
          else if (!(m.eventTag === 'village_attack' && n.faction === 'village')) continue;
          const d = Math.hypot(n.x - m.x, n.z - m.z);
          if (d < bd) { bd = d; foe = n; }
        }
        if (!foe) for (const zm of this.zombies) { const d = Math.hypot(zm.x - m.x, zm.z - m.z); if (d < Math.min(bd, 8)) { bd = d; foe = zm; } }
      }
      if (foe) {
        const dF = Math.hypot(foe.x - m.x, foe.z - m.z) || 1;
        m.state = 'fight';
        if (dF > 2.0) this.tryMobStep(m, foe.x, foe.z, m.spd * 1.05, dt);
        else if (m.attackCd <= 0) {
          m.attackCd = 1.4; m.stateTimer = 0.32;
          this.damageMob(foe, Math.max(2, m.atk * 0.6 * nightBoost), 'pal');
          this.audio.palCry(m.elements[0]);
        }
        this.placeMobModel(m, dt, m.stateTimer > 0 ? 'attack' : 'idle');
        return;
      }
    }
    let mode = 'idle';
    if (m.aggro) {
      m.state = 'chase';
      if (m.hp / m.maxHp < 0.22 && m.rarity < 2) {
        m.state = 'flee';
        const ax = m.x + (m.x - p.x), az = m.z + (m.z - p.z);
        this.tryMobStep(m, clamp(ax, 4, WORLD_SIZE - 5), clamp(az, 4, WORLD_SIZE - 5), m.spd * 1.35, dt);
        if (dP > 34) m.aggro = false;
      } else if (dP > 2.15) {
        this.tryMobStep(m, p.x, p.z, m.spd * 1.15, dt);
      } else if (m.attackCd <= 0) {
        m.attackCd = 1.45; m.state = 'attack'; m.stateTimer = 0.32;
        this.hurtPlayer(Math.max(2, m.atk * 0.62 * nightBoost), 'pal');
        this.audio.palCry(m.elements[0]);
      }
      mode = m.stateTimer > 0 ? 'attack' : 'idle';
    } else if (m.state === 'flee' && m.stateTimer > 0) {
      const ax = m.x + (m.x - p.x), az = m.z + (m.z - p.z);
      this.tryMobStep(m, clamp(ax, 4, WORLD_SIZE - 5), clamp(az, 4, WORLD_SIZE - 5), m.spd * 1.4, dt);
    } else {
      m.thinkTimer -= dt; m.behaviorT = (m.behaviorT || 0) - dt;
      const dT = Math.hypot(m.targetX - m.x, m.targetZ - m.z);
      if (m.thinkTimer <= 0 || (m.behaviorT || 0) <= 0 || (dT < 0.7 && m.behavior !== 'rest')) this.planWildRoutine(m);
      if (m.behavior === 'rest') {
        m.state = 'rest'; mode = 'idle';
      } else if (dT > 0.7) {
        const sp = m.behavior === 'flee' ? m.spd * 1.3 : m.behavior === 'wander' ? m.spd * 0.45 : m.spd * 0.38;
        this.tryMobStep(m, m.targetX, m.targetZ, sp, dt);
        m.state = m.behavior || 'roam';
      } else if (m.behavior === 'forage') {
        m.state = 'forage'; mode = 'work';
        if (Math.random() < dt * 1.4) this.burst(m.x, m.y + 0.5, m.z, '#9fe37a', 1, 0.9, 0.3);
      } else m.state = 'roam';
    }
    this.placeMobModel(m, dt, mode);
  }

  throwSphere(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen) return;
    const inv = this.state.inv;
    const selected = this.activeItem();
    if (selected === 'recruit_net' || selected === 'master_net') { ECON.econThrowNet(this, selected); return; }
    const order = ['legendary_sphere', 'elite_sphere', 'advanced_sphere', 'improved_sphere', 'basic_sphere'];
    let sphereId: string | null = null;
    if (selected && ITEMS[selected]?.sphere && (inv[selected] || 0) > 0) sphereId = selected;
    else for (const s of order) if ((inv[s] || 0) > 0) { sphereId = s; break; }
    if (!sphereId) { this.throttledToast('No Pal Spheres. Craft Basic Spheres from stone and fiber in your pack.', 'nosphere'); this.audio.error(); return; }
    if (this.placing) this.cancelPlacing();
    // (bandits are never capturable; spheres only target wild Pals)
    // pick a wild Pal near the reticle, or the nearest wild Pal in front
    let target: Mob | null = null; let bestDot = 0;
    const camDir = this.camera.getWorldDirection(_vDir);
    for (const m of this.wildMobs) {
      if (m.state === 'capturing') continue;
      const vx = m.x - this.camera.position.x, vy = (m.y + m.height * 0.5) - this.camera.position.y, vz = m.z - this.camera.position.z;
      const d = Math.hypot(vx, vy, vz);
      if (d > 27 || d < 0.8) continue;
      const dot = (vx * camDir.x + vy * camDir.y + vz * camDir.z) / d;
      if (dot > 0.955 && dot > bestDot) { bestDot = dot; target = m; }
    }
    // Phone BALL aim help: turn the camera to the best wild Pal in front and lock on.
    if (!target && this.ui.touch && this.ui.controls.aimAssist && !this.touchLookActive) {
      const snapped = this.touchMobSnap('ball');
      if (snapped) target = snapped;
    }
    if (target && this.ui.touch && this.ui.controls.aimAssist && this.ui.controls.targetLock) this.lockMob(target, 1200, 'ball');
    if (!target) {
      let nd = 10;
      for (const m of this.wildMobs) {
        if (m.state === 'capturing') continue;
        const d = Math.hypot(m.x - this.state.player.x, m.z - this.state.player.z);
        if (d < nd) {
          const vx = m.x - this.camera.position.x, vz = m.z - this.camera.position.z;
          if (vx * camDir.x + vz * camDir.z > 0) { nd = d; target = m; }
        }
      }
    }
    this.removeItem(sphereId, 1);
    this.syncHotbarEmpty();
    this.autoHotbar(sphereId);
    const def = ITEMS[sphereId];
    const mesh = buildToolMesh(sphereId);
    if (!mesh) return;
    mesh.scale.setScalar(0.95);
    const p = this.state.player;
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    const sx = p.x + fx * 0.6, sy = p.y + 1.45, sz = p.z + fz * 0.6;
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);
    const proj: Projectile = {
      group: mesh, x: sx, y: sy, z: sz, vx: fx * 13 + (target ? (target.x - p.x) * 0.7 : 0), vy: 6.2, vz: fz * 13 + (target ? (target.z - p.z) * 0.7 : 0),
      life: target ? 5 : 1.5, kind: 'sphere', dmg: 0, speed: 23, target: target || undefined, source: sphereId, alive: true, age: 0,
    };
    if (target) proj.onArrive = () => this.captureHit(target!, sphereId);
    this.projectiles.push(proj);
    this.attackAnimT = 0.3;
    this.audio.throwSphere();
    this.unlock('threw_sphere');
  }

  private captureHit(mob: Mob, sphereId: string): void {
    if (!this.wildMobs.includes(mob) || mob.state === 'capturing') return;
    const sp = mob.species || PAL_BY_ID[mob.speciesId!];
    if (!sp) return;
    const def = ITEMS[sphereId];
    const mult = def?.sphere?.mult || 1;
    const hpFactor = 1 - (mob.hp / mob.maxHp) * 0.64;
    const lvFactor = clamp(1.14 - Math.max(0, mob.level - this.state.player.level) * 0.022, 0.38, 1.16);
    const rarityFactor = sp.rarity === 3 ? 0.62 : 1;
    const chance = clamp(sp.captureRate * mult * hpFactor * lvFactor * rarityFactor * (mob.boss ? 0.68 : 1) * sCaptureMul(this.state), 0.02, 0.97);
    mob.state = 'capturing'; mob.stateTimer = 1.2; mob.captureOk = Math.random() < chance; mob.captureTier = def?.sphere?.tier || 1;
    const mesh = buildToolMesh(sphereId);
    if (mesh) { mesh.scale.setScalar(0.95); mesh.position.set(mob.x, mob.y + mob.height * 0.5, mob.z); this.scene.add(mesh); mob.captureMesh = mesh; }
    mob.aggro = false;
    this.audio.captureTick();
    this.burst(mob.x, mob.y + mob.height * 0.5, mob.z, def?.c1 || '#7fd8ff', 8, 2.0, 0.45);
  }

  private resolveCapture(mob: Mob): void {
    if (mob.captureMesh) { mob.captureMesh.removeFromParent(); mob.captureMesh = undefined; }
    if (!this.wildMobs.includes(mob)) return;
    if (mob.captureOk) {
      const sp = mob.species || PAL_BY_ID[mob.speciesId!];
      if (!sp) return;
      const traits: string[] = [];
      if (Math.random() < 0.45) traits.push(PAL_TRAITS[Math.floor(Math.random() * PAL_TRAITS.length)].id);
      // Alpha Pals (including captured bosses) keep Alpha status: +12% stats and an element egg move
      const alpha = !!mob.boss;
      if (alpha && traits.length < 2) traits.push('guardian');
      const eggMove = alpha ? EX.ALPHA_MOVE_BY_ELEMENT[(sp.elements[0] || 'neutral') as Element] : undefined;
      const elements = [...sp.elements];
      const stats = palStats({ speciesId: sp.id, level: mob.level, traits, elements, alpha, eggMove });
      const pal: PalInstance = {
        uid: uid(), speciesId: sp.id, name: sp.name, level: mob.level, xp: 0, hp: stats.hp, maxHp: stats.hp, traits, elements,
        gender: Math.random() < 0.5 ? 'M' : 'F', morale: 85, hunger: 85, location: 'box', job: 'auto',
        alpha: alpha || undefined, eggMove, workLv: 1, workXp: 0,
      };
      this.state.pals.push(pal);
      EXR.onPalCaptured(this, mob, pal);
      const cd = this.state.codex[sp.id];
      const firstCatch = !((cd?.caught || 0) > 0);
      this.state.codex[sp.id] = { seen: true, caught: (cd?.caught || 0) + 1 };
      PALDEX.paldexCaught(this.state, sp);
      if (firstCatch) this.addTechPoints(sp.hybrid ? 2 : 1, true);
      this.state.stats.captures++;
      this.unlock('captured');
      if (sp.rarity >= 2 || mob.boss) this.unlock('legendary_caught');
      if (sp.rarity === 3) this.unlock('legendary_species');
      if (sp.habitat.length) this.unlock('codex');
      const idx = this.wildMobs.indexOf(mob);
      this.removeMob(mob);
      if (idx >= 0) this.wildMobs.splice(idx, 1);
      this.addXp(35 + mob.level * 6 + sp.rarity * 25 + (mob.boss ? 80 : 0));
      this.audio.capture(true); this.audio.palCry(sp.elements[0]);
      this.burst(mob.x, mob.y + 1.0, mob.z, '#ffd86a', 16, 3.2, 0.8);
      this.ui.toast(`Captured ${sp.name} Lv.${mob.level}${mob.boss ? ' (Alpha!)' : ''}! It is waiting in your Palbox.`, 'good');
      if (mob.boss) { this.addItem('pal_essence', 2, true); this.addItem('monster_core', 1, true); }
      this.ui.refreshIfOpen();
    } else {
      mob.state = 'roam'; mob.stateTimer = 0; mob.aggro = true; mob.aggroUntil = performance.now() / 1000 + 16;
      this.audio.capture(false);
      this.ui.toast(`${mob.name} broke free! Weaken it more or use a stronger sphere.`, 'error');
    }
  }

  private createPalFromEggOrCapture(sp: PalSpecies): void { /* reserved for future variants */ }

  // -------------------------------------------------------------------------
  // Deployed Pals: companion, base jobs, visible work and automation
  // -------------------------------------------------------------------------
  private nearestZombieTo(x: number, z: number, maxD: number): Mob | null {
    let best: Mob | null = null; let bd = maxD;
    for (const z0 of this.zombies) {
      const d = Math.hypot(z0.x - x, z0.z - z);
      if (d < bd) { bd = d; best = z0; }
    }
    // bandits are hostile too: Pals, companions, guards and turrets defend against them
    for (const n of this.npcs) {
      if (n.faction !== 'bandit') continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  private nearestStructForRaid(x: number, z: number, maxD: number): StructInst | null {
    let best: StructInst | null = null; let bd = maxD; let bestScore = Infinity;
    for (const s of this.structs.values()) {
      if (s.data.type === 'loot_cache' || s.data.type === 'torch' || s.data.type === 'campfire') continue;
      if (!s.data.baseId) continue;
      const d = Math.hypot(s.data.x - x, s.data.z - z);
      const score = d - (isMineType(s.data.type) ? 6 : 0);
      if (d < bd && score < bestScore) { bd = d; bestScore = score; best = s; }
    }
    return best;
  }

  private countWorkersAt(stationId: string): number {
    let n = 0;
    for (const m of this.palMobs.values()) if (m.stationId === stationId && (m.state === 'work' || m.state === 'walk')) n++;
    return n;
  }

  private stationJobOutput(type: string, base: BaseData): { input?: [string, number][]; output: [string, number][]; cycle: number; label: string } | null {
    const stock = base.stock;
    const has = (id: string, n: number) => (stock[id] || 0) >= n;
    if (type === 'furnace') {
      for (const ore of ['platinum_ore', 'gold_ore', 'silver_ore', 'iron_ore', 'copper_ore']) {
        if (has(ore, 1) && has('coal', 1)) return { input: [[ore, 1], ['coal', 1]], output: [[ore.replace('_ore', '_ingot'), 1]], cycle: 6, label: `Smelting ${itemName(ore.replace('_ore', '_ingot'))}` };
      }
      if (has('wood', 1)) return { input: [['wood', 1]], output: [['charcoal', 1]], cycle: 5, label: 'Making charcoal' };
      return null;
    }
    if (type === 'smelter') {
      if (has('iron_ingot', 1) && has('coal', 1)) return { input: [['iron_ingot', 1], ['coal', 1]], output: [['steel_ingot', 1]], cycle: 7, label: 'Making steel' };
      if (has('steel_ingot', 1) && has('pal_essence', 1) && has('ancient_crystal', 1)) return { input: [['steel_ingot', 1], ['pal_essence', 1], ['ancient_crystal', 1]], output: [['pal_alloy', 1]], cycle: 9, label: 'Forging Pal Alloy' };
      return null;
    }
    if (type === 'cooking_station') {
      if (has('meat', 1)) return { input: [['meat', 1]], output: [['cooked_meat', 1]], cycle: 6, label: 'Cooking meat' };
      return null;
    }
    if (type === 'assembler') {
      if (has('steel_ingot', 1) && has('pal_essence', 1) && has('ancient_crystal', 1)) return { input: [['steel_ingot', 1], ['pal_essence', 1], ['ancient_crystal', 1]], output: [['pal_alloy', 1]], cycle: 9, label: 'Forging Pal Alloy' };
      return null;
    }
    const r = STATION_RECIPES[type];
    if (!r) return null;
    if (r.input && !r.input.every(([id, n]) => has(id, n))) return null;
    return { input: r.input, output: r.output, cycle: r.cycle, label: r.label };
  }

  private findJobFor(m: Mob, base: BaseData): void {
    const sp = m.species || PAL_BY_ID[m.speciesId!];
    const qr = m.quickRole;
    if (qr === 'guard') { m.stationId = undefined; m.state = 'idle'; m.thinkTimer = 5; return; }
    const can = qr === 'haul' ? ['transporting'] : m.jobOverride !== 'auto' ? [m.jobOverride] : palWorks(sp, m.elements);
    let best: StructInst | null = null; let bestScore = Infinity;
    for (const s of this.structs.values()) {
      if (s.data.baseId !== base.id) continue;
      if (qr === 'mine' && !isMineType(s.data.type)) continue;
      if (qr === 'farm' && s.data.type !== 'farm_plot') continue;
      if (qr === 'haul' && !['warehouse', 'logging_station', 'mining_station'].includes(s.data.type)) continue;
      const def = STRUCTURE_DEFS[s.data.type];
      if (!def?.work) continue;
      if (!def.work.some(j => can.includes(j))) continue;
      if (s.data.type === 'farm_plot' && !can.some(j => ['planting', 'farming', 'watering'].includes(j))) continue;
      const workers = this.countWorkersAt(s.data.id);
      const maxW = isMineType(s.data.type) ? mineWorkerCap(this.mineLevel(s.data)) : s.data.type === 'farm_plot' ? 3 : s.data.type === 'warehouse' ? 4 : 2;
      if (workers >= maxW) continue;
      if (isMineType(s.data.type)) { if ((s.data.remaining ?? 1) <= 0) continue; }
      else if (s.data.type !== 'generator' && s.data.type !== 'warehouse' && s.data.type !== 'farm_plot' && s.data.type !== 'cooler' && !this.stationJobOutput(s.data.type, base)) continue;
      const d = Math.hypot(s.data.x - m.x, s.data.z - m.z);
      const score = d * 0.09 + workers * 3.5 + Math.random() * 0.5;
      if (score < bestScore) { bestScore = score; best = s; }
    }
    if (best) { m.stationId = best.data.id; m.state = 'walk'; m.workStuck = 0; }
    else { m.stationId = undefined; m.state = 'idle'; }
    m.thinkTimer = 5 + Math.random() * 4;
  }

  private updatePalWorkers(dt: number, now: number): void {
    for (const m of this.palMobs.values()) {
      if (this.mount && m.palUid === this.mount.palUid) continue; // ridden companion is driven by updateMount
      m.splash = 0;
      const pal = this.state.pals.find(p => p.uid === m.palUid);
      if (!pal || pal.location === 'box') { this.removePalMob(m.palUid!); continue; }
      if (m.hp <= 0) { this.faintPalMob(m); continue; }
      if (m.attackCd > 0) m.attackCd -= dt;
      if (m.stateTimer > 0) m.stateTimer -= dt;
      m.maxHp = pal.maxHp;
      if (pal.location === 'companion') { this.updateCompanion(m, dt, now); continue; }
      const base = this.state.bases.find(b => b.id === pal.baseId);
      if (!base) { m.state = 'idle'; this.placeMobModel(m, dt, 'idle'); continue; }
      const radius = baseLevelDef(base.level).radius;
      // Defend the base: any zombie or bandit inside or near the territory pulls workers into combat.
      // Guards (quick role) watch a wider area, hit 25% harder and never take production jobs.
      const isGuard = m.quickRole === 'guard';
      const guardBoost = (m.traits || []).includes('sentry') ? 1.25 : 1;
      let threat = this.nearestZombieTo(m.x, m.z, isGuard ? 17 : 10.5);
      if (!threat) {
        const bz = this.nearestZombieTo(base.x, base.z, radius + (isGuard ? 8 : 2.5));
        if (bz) threat = bz;
      }
      if (threat) {
        m.combatUntil = now + 3;
        m.state = 'combat';
        const dx = threat.x - m.x, dz = threat.z - m.z; const d = Math.hypot(dx, dz) || 1;
        m.yaw = Math.atan2(-dx / d, -dz / d);
        const dThreatBase = Math.hypot(threat.x - base.x, threat.z - base.z);
        const canApproach = dThreatBase < radius + 2.0;
        if (canApproach && d > 5.5) this.tryMobStep(m, threat.x, threat.z, Math.max(2.2, m.spd * 0.95), dt);
        if (d < 14 && m.attackCd <= 0) {
          m.attackCd = 1.35; m.stateTimer = 0.3;
          this.spawnOrb(m.x, m.y + m.height * 0.55, m.z, threat, ELEMENT_COLORS[m.elements[0]] || '#8be9fd', (m.atk * 0.9 * guardBoost + m.level * 0.5) * this.palTechAtkMul(), 'pal');
          this.audio.palCry(m.elements[0]);
        }
        this.placeMobModel(m, dt, m.stateTimer > 0 ? 'attack' : 'idle');
        continue;
      }
      if (m.state === 'combat' && now < m.combatUntil) { this.placeMobModel(m, dt, 'idle'); continue; }
      if (isGuard) {
        // Guards patrol around the Palbox and wait for threats.
        m.state = 'idle';
        m.idleTimer -= dt;
        if (m.idleTimer <= 0 || Math.hypot(m.targetX - m.x, m.targetZ - m.z) < 0.8) {
          m.idleTimer = 4 + Math.random() * 4;
          const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * Math.min(5, Math.max(1.5, radius - 2));
          m.targetX = base.x + Math.cos(a) * r; m.targetZ = base.z + Math.sin(a) * r;
        }
        if (Math.hypot(m.targetX - m.x, m.targetZ - m.z) > 0.7) this.tryMobStep(m, m.targetX, m.targetZ, Math.max(1.6, m.spd * 0.75), dt);
        pal.hp = Math.max(0, Math.min(m.hp, m.maxHp));
        this.placeMobModel(m, dt, 'idle');
        continue;
      }
      m.thinkTimer -= dt;
      const st = m.stationId ? this.structs.get(m.stationId) : undefined;
      if (!st || st.data.baseId !== base.id) { m.stationId = undefined; if (m.thinkTimer <= 0 || !st) this.findJobFor(m, base); }
      else if (m.thinkTimer <= 0) { m.thinkTimer = 6 + Math.random() * 4; }
      let mode = 'idle';
      if (m.stationId) {
        const s = this.structs.get(m.stationId)!;
        const ang = hashString(m.uid + 'work', 2) * Math.PI * 2;
        let sx = s.data.x + Math.cos(ang) * 1.05, sz = s.data.z + Math.sin(ang) * 1.05;
        const fromBase = Math.hypot(sx - base.x, sz - base.z);
        if (fromBase > radius - 0.5) { sx = base.x + (sx - base.x) * ((radius - 0.8) / fromBase); sz = base.z + (sz - base.z) * ((radius - 0.8) / fromBase); }
        const d = Math.hypot(sx - m.x, sz - m.z);
        if (d > 1.15) {
          m.state = 'walk';
          const ok = this.tryMobStep(m, sx, sz, Math.max(1.7, m.spd * 0.9) * (0.85 + m.workSpeed * 0.12), dt);
          m.workStuck = ok ? 0 : m.workStuck + dt;
          if (m.workStuck > 2.8) {
            const a2 = hashString(m.uid + 'b', 5) * Math.PI * 2;
            m.x = base.x + Math.cos(a2) * Math.min(2.5, radius - 1); m.z = base.z + Math.sin(a2) * Math.min(2.5, radius - 1);
            m.y = this.world.floorBelow(m.x, m.z, base.y + 3, 8) ?? base.y; m.workStuck = 0;
          }
        } else {
          m.state = 'work';
          const targetYaw = Math.atan2(-(s.data.x - m.x), -(s.data.z - m.z));
          let diff = targetYaw - m.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
          m.yaw += diff * Math.min(1, dt * 8);
          mode = 'work';
        }
        // workers stay inside their base territory
        const db = Math.hypot(m.x - base.x, m.z - base.z);
        if (db > radius) { const k = (radius - 0.7) / db; m.x = base.x + (m.x - base.x) * k; m.z = base.z + (m.z - base.z) * k; }
      } else {
        m.state = 'idle';
        m.idleTimer -= dt;
        if (m.idleTimer <= 0) {
          m.idleTimer = 3 + Math.random() * 4;
          const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * Math.min(4.5, radius - 2);
          m.targetX = base.x + Math.cos(a) * r; m.targetZ = base.z + Math.sin(a) * r;
        }
        if (Math.hypot(m.targetX - m.x, m.targetZ - m.z) > 0.7) this.tryMobStep(m, m.targetX, m.targetZ, Math.max(1.2, m.spd * 0.5), dt);
      }
      pal.hp = Math.max(0, Math.min(m.hp, m.maxHp));
      this.placeMobModel(m, dt, mode);
    }
  }

  private updateCompanion(m: Mob, dt: number, now: number): void {
    const p = this.state.player;
    const dPlayer = Math.hypot(p.x - m.x, p.z - m.z);
    // companion commands: follow (default), stay, attack (hunt enemies near the player)
    const cmd = this.state.companionCmd || 'follow';
    let threat = this.nearestZombieTo(m.x, m.z, cmd === 'stay' ? 6.5 : 13) || this.nearestZombieTo(p.x, p.z, cmd === 'attack' ? 28 : 9);
    if (threat && cmd === 'attack' && Math.hypot(threat.x - m.x, threat.z - m.z) > 36) threat = null;
    let mode = 'idle';
    if (threat) {
      const dx = threat.x - m.x, dz = threat.z - m.z; const d = Math.hypot(dx, dz) || 1;
      m.yaw = Math.atan2(-dx / d, -dz / d);
      if (d > 4.8) this.tryMobStep(m, threat.x, threat.z, Math.max(2.4, m.spd * 1.0), dt);
      if (d < 14 && m.attackCd <= 0) {
        m.attackCd = 1.1; m.stateTimer = 0.3;
        this.spawnOrb(m.x, m.y + m.height * 0.55, m.z, threat, ELEMENT_COLORS[m.elements[0]] || '#8be9fd', (m.atk * 0.95 + m.level * 0.55) * this.palTechAtkMul(), 'pal');
        this.audio.palCry(m.elements[0]);
      }
      mode = m.stateTimer > 0 ? 'attack' : 'idle';
    } else {
      if (dPlayer > 36) {
        m.x = p.x + 1.3; m.z = p.z + 1.3; m.y = this.world.floorBelow(m.x, m.z, p.y + 3, 8) ?? p.y;
      } else if (cmd !== 'stay') {
        const behindX = Math.sin(p.camYaw), behindZ = Math.cos(p.camYaw);
        const rightX = Math.cos(p.camYaw), rightZ = -Math.sin(p.camYaw);
        const tx = p.x + behindX * 2.1 + rightX * 1.0, tz = p.z + behindZ * 2.1 + rightZ * 1.0;
        if (Math.hypot(tx - m.x, tz - m.z) > 1.25) this.tryMobStep(m, tx, tz, Math.max(3.2, m.spd * 1.05), dt);
        else if (dPlayer < 2.0) { /* close enough */ }
      }
    }
    const pal = this.state.pals.find(pp => pp.uid === m.palUid);
    if (pal) pal.hp = Math.max(0, Math.min(m.hp, m.maxHp));
    this.placeMobModel(m, dt, mode);
  }

  private faintPalMob(m: Mob): void {
    const pal = this.state.pals.find(p => p.uid === m.palUid);
    this.removePalMob(m.palUid!);
    if (pal) {
      pal.location = 'box'; pal.baseId = undefined;
      pal.hp = Math.max(1, Math.round(pal.maxHp * 0.25));
      this.ui.toast(`${this.palDisplayName(pal)} fainted and returned to the Palbox. Use Medicine to heal it.`, 'error');
    }
    this.audio.error();
    if (this.ui.modalOpen) this.ui.refreshIfOpen();
  }

  private addStock(base: BaseData, item: string, n: number): void {
    if (n <= 0) return;
    base.stock[item] = (base.stock[item] || 0) + n;
  }
  private consumeStock(base: BaseData, input: [string, number][]): boolean {
    for (const [id, n] of input) if ((base.stock[id] || 0) < n) return false;
    for (const [id, n] of input) { base.stock[id] -= n; if (base.stock[id] <= 0) delete base.stock[id]; }
    return true;
  }

  withdrawStock(baseId: string, item: string): void {
    const base = this.state.bases.find(b => b.id === baseId);
    if (!base) return;
    const have = base.stock[item] || 0;
    if (have <= 0) return;
    let target = item, stack = ITEMS[item]?.stack || 99;
    if (item === 'wood') { target = 'oak_log'; stack = ITEMS[target].stack; }
    const space = Math.max(0, stack - (this.state.inv[target] || 0));
    const take = Math.min(have, space);
    if (take <= 0) { this.throttledToast(`Your ${itemName(target)} stack is full.`, 'stackfull'); return; }
    const got = this.addItem(target, take, true);
    if (got > 0) { base.stock[item] -= got; if (base.stock[item] <= 0) delete base.stock[item]; this.audio.pickup(); this.ui.pickup(`+${got} ${itemName(target)}`); this.ui.refreshIfOpen(); }
  }

  farmSoilOk(s: StructInst): boolean {
    const d = s.data, bx = Math.floor(d.x), by = Math.floor(d.y), bz = Math.floor(d.z);
    const ok = (id: number): boolean => id === B.DIRT || id === B.GRASS || id === B.MUD || id === B.MOSSY_STONE;
    if (ok(this.world.getBlock(bx, by - 1, bz))) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) for (let dy = -1; dy <= 0; dy++) if (ok(this.world.getBlock(bx + dx, by + dy, bz + dz))) return true;
    return false;
  }
  farmWaterOk(s: StructInst): boolean {
    if (this.weatherKind === 'rain' && !this.underground) return true;
    const d = s.data, bx = Math.floor(d.x), by = Math.floor(d.y), bz = Math.floor(d.z);
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      if (Math.abs(dx) + Math.abs(dz) > 6) continue;
      for (let dy = -1; dy <= 2; dy++) if (this.world.getBlock(bx + dx, by + dy, bz + dz) === B.WATER) return true;
    }
    return false;
  }
  /** Grows a farm plot: needs dirt/grass soil and water nearby (or rain / a Watering Pal). Pals tend, plant, water and harvest automatically. */
  private tickFarmPlot(s: StructInst, base: BaseData, workers: { mob: Mob; pal: PalInstance }[], dtB: number, bonus: number): void {
    const def = STRUCTURE_DEFS.farm_plot;
    const idx = Math.max(0, Math.min(FARM_CROPS.length - 1, s.data.crop || 0));
    const crop = FARM_CROPS[idx];
    const ws = workers.filter(w => w.mob.stationId === s.data.id && w.mob.state === 'work').slice(0, 3);
    const soil = this.farmSoilOk(s);
    const naturalWater = this.farmWaterOk(s);
    const palWater = ws.some(w => (this.palSpecies(w.pal).works || []).includes('watering'));
    const water = naturalWater || palWater;
    const rainMul = this.weatherKind === 'rain' && !this.underground ? 1.25 : 1;
    const season = EX.seasonOf(this.state.worldTime);
    const workMul = sPalWorkMul(this.state);
    if (s.data.planted === false) {
      s.data.progress = 0;
      if (ws.length && workMul > 0) { s.data.planted = true; s.data.status = `Planting ${crop.name}`; }
      else s.data.status = `Empty plot · ${soil ? 'soil OK' : 'needs dirt/grass soil'} · ${water ? 'water OK' : 'needs water within 4 blocks'} · open the Farm panel (E) to plant ${crop.name}`;
      return;
    }
    const grow = dtB * (soil ? 1 : 0.2) * (water ? 1 : 0.2) * season.crop * rainMul * Math.max(0, sRespawnMul(this.state));
    let rate = 0;
    for (const w of ws) rate += w.mob.workSpeed * clamp(w.pal.morale / 100, 0.45, 1.15) * (0.82 + w.pal.level * 0.012) * EX.palWorkMult(w.pal);
    const palBoost = ws.length > 0 ? Math.max(0.45, rate) * bonus * Math.max(0, workMul) : 0;
    s.data.progress = clamp((s.data.progress || 0) + (grow + palBoost * dtB) / (def.cycle || 9), 0, 1.3);
    s.data.status = `${soil ? '' : 'No soil! '}${water ? '' : 'Needs water! '}Growing ${crop.name}${ws.length ? ' · Pals tending' : ' · manual'}${water && !naturalWater ? ' · Pals watering' : ''}`;
    if ((s.data.progress || 0) >= 1 && ws.length > 0 && workMul > 0) {
      s.data.progress = 0; s.data.planted = true;
      const yMul = sYieldMul(this.state);
      const cnt = Math.max(1, Math.round(crop.count * Math.max(0.5, yMul)));
      this.addStock(base, crop.item, cnt);
      if (crop.seedBonus) this.addStock(base, 'seeds', crop.seedBonus);
      markPerishable(this.state, base.stock, crop.item, base.stockTimers, this.state.worldTime);
      s.data.status = `Harvested ${crop.name} → storage`;
      this.unlock('harvested_crop'); this.unlock('pal_worked'); this.unlock('auto_production');
      this.addXp(3);
    } else if ((s.data.progress || 0) >= 1) {
      s.data.status = `${crop.name} is ripe — open the Farm panel (E) to harvest`;
    }
  }

  private updateBaseTick(_dt: number): void {
    for (const base of this.state.bases) {
      if (this.state.worldTime - base.lastTick < 2) continue;
      const dtB = Math.min(8, this.state.worldTime - base.lastTick);
      base.lastTick = this.state.worldTime;
      const workers: { mob: Mob; pal: PalInstance }[] = [];
      for (const m of this.palMobs.values()) {
        if (m.baseId !== base.id || m.state === 'capturing') continue;
        const pal = this.state.pals.find(p => p.uid === m.palUid);
        if (pal) workers.push({ mob: m, pal });
      }
      const structs = [...this.structs.values()].filter(s => s.data.baseId === base.id);
      let hasPower = false;
      for (const s of structs) if (s.data.type === 'generator' && workers.some(w => w.mob.stationId === s.data.id && w.mob.state === 'work')) hasPower = true;
      for (const s of structs) if (s.data.type === 'battery_bank') {
        const d = s.data;
        if ((d.charge || 0) <= 0 && (d.batteries || 0) > 0) { d.batteries = (d.batteries || 1) - 1; d.charge = BATTERY_POWER_SECONDS; }
        if ((d.charge || 0) > 0) {
          d.charge = Math.max(0, (d.charge || 0) - dtB);
          hasPower = true;
          d.status = `Powering base (+20% production) · ${Math.ceil(d.charge)}s left · ${d.batteries || 0} spare`;
          this.unlock('power_on');
        } else d.status = 'Empty — load a Battery with E';
      }
      const warehouses = structs.filter(s => s.data.type === 'warehouse').length;
      const bonus = 1 + Math.min(2, warehouses) * 0.09 + (hasPower ? 0.2 : 0);
      const workMul = sPalWorkMul(this.state);
      for (const s of structs) {
        const type = s.data.type, def = STRUCTURE_DEFS[type];
        if (type === 'farm_plot') { this.tickFarmPlot(s, base, workers, dtB, bonus); continue; }
        if (!def?.work) continue;
        if (isMineType(type)) { this.tickMine(s, base, workers, dtB, hasPower, structs); continue; }
        const ws = workers.filter(w => w.mob.stationId === s.data.id && w.mob.state === 'work').slice(0, type === 'farm_plot' ? 3 : 2);
        if (!ws.length) { if (s.data.status !== 'Waiting for a worker') s.data.status = 'Waiting for a worker'; continue; }
        let rate = 0;
        for (const w of ws) rate += w.mob.workSpeed * clamp(w.pal.morale / 100, 0.45, 1.15) * (0.82 + w.pal.level * 0.012) * EX.palWorkMult(w.pal);
        rate = Math.max(0.45, rate) * bonus * workMul;
        if (workMul <= 0) { s.data.status = 'Pals are resting (Pal Work Speed is 0)'; continue; }
        if (type === 'generator') {
          s.data.status = 'Powering base (+20% production)'; s.data.progress = ((s.data.progress || 0) + dtB / (def.cycle || 8)) % 1;
          this.unlock('pal_worked'); this.unlock('power_on');
        } else if (type === 'warehouse') {
          s.data.status = 'Storage +9% production'; s.data.progress = 0;
          if (workers.some(w => w.mob.stationId === s.data.id)) this.unlock('pal_worked');
        } else {
          const job = this.stationJobOutput(type, base);
          if (!job) { s.data.status = type === 'cooking_station' ? 'Waiting for meat' : type === 'smelter' ? 'Waiting for iron + coal' : 'Waiting for materials'; continue; }
          s.data.status = job.label;
          s.data.progress = clamp((s.data.progress || 0) + dtB * rate / job.cycle, 0, 1);
          if ((s.data.progress || 0) >= 1) {
            if (job.input && !this.consumeStock(base, job.input)) { s.data.progress = 0.9; s.data.status = 'Waiting for materials'; continue; }
            s.data.progress = 0;
            for (const [id, n] of job.output) {
              const mult = id === 'stone' && type === 'mining_station' ? n + (Math.random() < 0.35 ? 1 : 0) : id === 'wood' && type === 'logging_station' ? n + (Math.random() < 0.3 ? 1 : 0) : n;
              this.addStock(base, id, mult);
            }
            if (type === 'mining_station') {
              const r = Math.random();
              const ore = r < 0.22 ? 'coal' : r < 0.4 ? 'copper_ore' : r < 0.52 + base.level * 0.015 ? 'iron_ore' : r < 0.56 + base.level * 0.015 ? 'silver_ore' : null;
              if (ore) this.addStock(base, ore, 1);
            }
            s.data.status = `Produced ${job.output.map(o => `${o[1]} ${itemName(o[0])}`).join(', ')}`;
            this.unlock('pal_worked'); this.unlock('auto_production');
            // smelter auto-forges a Steel Axe from 2 Steel Ingots + 1 Wood into base storage
            if (type === 'smelter' && (base.stock.steel_ingot || 0) >= 2 && (base.stock.wood || 0) >= 1) {
              base.stock.steel_ingot -= 2; if (base.stock.steel_ingot <= 0) delete base.stock.steel_ingot;
              base.stock.wood -= 1; if (base.stock.wood <= 0) delete base.stock.wood;
              this.addStock(base, 'steel_axe', 1);
              s.data.status = 'Forged a Steel Axe → storage';
              this.unlock('steel_axe'); this.unlock('crafted');
            }
            if (job.output.some(o => o[0].endsWith('_ingot') || o[0] === 'pal_alloy')) this.unlock('smelted_ingot');
            if (job.output.some(o => o[0] === 'wood' || o[0] === 'planks' || o[0] === 'stone_bricks')) this.unlock('auto_base');
            if (job.output.some(o => o[0].endsWith('_shard'))) this.unlock('elemental_found');
            this.addXp(4);
          }
        }
      }
      // feeding, beds, healing and training
      const tickIndex = Math.floor(this.state.worldTime / 2);
      if (workers.length) {
        const beds = structs.filter(s => s.data.type === 'bed').length;
        if (beds >= workers.length) for (const w of workers) w.pal.morale = Math.min(100, w.pal.morale + 0.4);
        const phMul = sPalHungerMul(this.state);
        if (phMul <= 0) {
          // Pal Hunger 0: Pals never need food
          for (const w of workers) { w.pal.hunger = 100; w.pal.morale = Math.min(100, w.pal.morale + 0.5); }
        } else {
          const feedEvery = Math.max(2, Math.round(10 / Math.min(2.2, phMul)));
          if (tickIndex % feedEvery === 0) {
            if ((base.stock.berries || 0) > 0) {
              base.stock.berries--; if (base.stock.berries <= 0) delete base.stock.berries;
              for (const w of workers) { w.pal.morale = Math.min(100, w.pal.morale + 5); w.pal.hunger = Math.min(100, w.pal.hunger + 22); }
            } else for (const w of workers) { w.pal.morale = Math.max(15, w.pal.morale - 2 * Math.min(2, phMul)); w.pal.hunger = Math.max(0, w.pal.hunger - 10 * Math.min(2, phMul)); }
          }
        }
        if (structs.some(s => s.data.type === 'healing_station')) {
          for (const w of workers) if (w.mob.hp < w.mob.maxHp) { w.mob.hp = Math.min(w.mob.maxHp, w.mob.hp + 3); w.pal.hp = w.mob.hp; }
        }
        if (structs.some(s => s.data.type === 'training_station')) {
          for (const w of workers) {
            w.pal.xp += 2 * (techUnlocked(this.state, 'pal_combat_training') ? 1.5 : 1);
            let need = 60 + (w.pal.level - 1) * 45;
            const lvlCap = w.pal.palace ? PALACE_PAL_LEVEL : WORLD_PAL_MAX_LEVEL;
            if (w.pal.xp >= need && w.pal.level < lvlCap) {
              w.pal.xp -= need; w.pal.level++;
              const st = palStats({ speciesId: w.pal.speciesId, level: w.pal.level, traits: w.pal.traits, elements: w.pal.elements, alpha: w.pal.alpha, eggMove: w.pal.eggMove, palace: w.pal.palace });
              w.pal.maxHp = st.hp; w.mob.maxHp = st.hp; w.mob.level = w.pal.level; w.mob.atk = st.atk; w.mob.def = st.def;
              w.pal.hp = Math.min(st.hp, w.mob.hp + Math.round(st.hp * 0.2)); w.mob.hp = w.pal.hp;
              this.ui.toast(`${this.palDisplayName(w.pal)} trained to level ${w.pal.level}!`, 'good');
            }
          }
        }
      }
      // work skill XP: Pals gain work skill levels (+12% work speed per level, max 5) by working
      for (const w of workers) if (w.mob.state === 'work' && w.mob.stationId) EXR.addPalWorkXp(this, w.pal, dtB * 1.5);
      // keep deployed Pal HP persisted
      for (const w of workers) w.pal.hp = Math.max(0, Math.min(Math.round(w.mob.hp), w.mob.maxHp));
      // timed breeding jobs: lay the egg when the cycle ends
      for (const s of structs) {
        if (BREED_FACILITIES[s.data.type] && s.data.breedA && s.data.breedB && (s.data.breedEnd || 0) <= this.state.worldTime) this.completeBreeding(s, base);
      }
      // Egg Hatching Time 0 = instant hatch when the egg is ready in a base with an incubator
      if (structs.some(s => INCUBATOR_TYPES.includes(s.data.type)) && wsVal(this.state, 'eggHatch') <= 0) {
        for (const e of [...base.eggs]) if (this.state.worldTime >= e.readyAt) this.hatchEgg(base.id, e.id);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Combat: noise, damage, loot, hero attacks, projectiles and particles
  // -------------------------------------------------------------------------
  emitNoise(x: number, z: number, radius: number): void {
    const now = performance.now() / 1000;
    for (const zm of this.zombies) {
      const d = Math.hypot(zm.x - x, zm.z - z);
      if (d <= radius) { zm.alertedUntil = now + 9; zm.aggro = true; zm.aggroUntil = now + 10; }
    }
  }

  private mobAlive(m: Mob): boolean {
    if (m.hp <= 0) return false;
    if (m.kind === 'wildpal') return this.wildMobs.includes(m);
    if (m.kind === 'zombie') return this.zombies.includes(m);
    if (m.kind === 'npc') return this.npcs.includes(m);
    return this.palMobs.get(m.palUid || '') === m;
  }

  damageMob(m: Mob, dmg: number, source: string): void {
    if (!this.mobAlive(m)) return;
    const real = Math.max(1, Math.round(dmg - m.def * 0.3));
    m.hp -= real;
    const now = performance.now() / 1000;
    const col = m.kind === 'wildpal' ? '#ffd86a' : m.kind === 'zombie' ? '#c5e37a' : m.kind === 'npc' ? (m.faction === 'bandit' ? '#ff8a6a' : '#ffe6a8') : '#9fe8ff';
    this.burst(m.x, m.y + m.height * 0.6, m.z, col, 5, 2.2, 0.4);
    this.audio.hit();
    if (m.hp <= 0) { m.hp = 0; this.killMob(m, source); return; }
    if (m.kind === 'wildpal' && source === 'player') { m.aggro = true; m.aggroUntil = now + 20; }
    if (m.kind === 'npc' && m.faction === 'bandit') { m.aggro = true; m.aggroUntil = now + 26; }
    if (m.kind === 'zombie') {
      m.aggro = true; m.aggroUntil = now + 22;
      if (source === 'player') this.emitNoise(m.x, m.z, 6);
      if (m.ztype === 'explosive' && m.fuse <= 0 && m.hp < m.maxHp * 0.6) m.fuse = 0.75;
    }
  }

  private hurtPalMob(m: Mob, dmg: number): void {
    if (!this.mobAlive(m)) return;
    const real = Math.max(1, Math.round(dmg - m.def * 0.3));
    m.hp -= real;
    this.burst(m.x, m.y + m.height * 0.6, m.z, '#9fe8ff', 5, 2.0, 0.4);
    if (m.hp <= 0) { m.hp = 0; this.killMob(m, 'zombie'); }
  }

  private killMob(m: Mob, source: string): void {
    const now = performance.now() / 1000;
    if (m.kind === 'pal') {
      const pal = this.state.pals.find(p => p.uid === m.palUid);
      this.removePalMob(m.palUid || '');
      if (pal) {
        pal.location = 'box'; pal.baseId = undefined; pal.hp = Math.max(1, Math.round(pal.maxHp * 0.25));
        this.ui.toast(`${this.palDisplayName(pal)} fainted and returned to the Palbox.`, 'error');
      }
      return;
    }
    if (m.kind === 'wildpal') {
      const sp = m.species || PAL_BY_ID[m.speciesId || ''];
      const idx = this.wildMobs.indexOf(m);
      if (idx < 0) return;
      EXR.onMobKilled(this, m);
      this.removeMob(m); this.wildMobs.splice(idx, 1);
      if (!sp) return;
      const drops = palDrops(sp);
      const got: string[] = [];
      for (const d of drops) {
        if (d.chance !== undefined && Math.random() > d.chance) continue;
        const n = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
        const g = this.addItemOrDrop(d.item, n, m.x, m.y + 0.15, m.z, false);
        if (g > 0) got.push(`${g} ${itemName(d.item)}`);
      }
      if (m.boss) {
        const c1 = this.addItemOrDrop('monster_core', 1, m.x, m.y + 0.15, m.z, false);
        const c2 = this.addItemOrDrop('pal_essence', 2, m.x, m.y + 0.15, m.z, false);
        if (c1 > 0) got.push(`${c1} Monster Core`);
        if (c2 > 0) got.push(`${c2} Pal Essence`);
        this.state.stats.bossesKilled++; this.unlock('boss_killed'); this.unlock('legendary_caught');
        this.addTechPoints(2, true);
      }
      this.addXp(m.boss ? 140 + m.level * 10 : 16 + m.level * 3);
      this.burst(m.x, m.y + m.height * 0.5, m.z, ELEMENT_COLORS[sp.elements[0]] || '#ffd86a', 14, 3.0, 0.7);
      if (m.boss) { this.audio.capture(true); this.ui.toast(`Defeated ${m.name} Lv.${m.level}! The Wildlands grow quieter.`, 'good'); }
      this.unlock('defeated_pal');
      if (got.length) this.ui.pickup(got.join(' · '));
      if (this.activeBoss === m) { this.activeBoss = null; this.ui.setBoss(null); }
      return;
    }
    if (m.kind === 'npc') {
      const idx = this.npcs.indexOf(m);
      if (idx < 0) return;
      this.removeMob(m); this.npcs.splice(idx, 1);
      this.deadNpcs.add(m.uid.replace(/^n_/, ''));
      if (m.eventTag) this.eventT = 0;
      if (m.faction !== 'bandit') return;
      const btype = (m.npcType || 'bandit_scavenger').replace('bandit_', '') as BanditType;
      const def = BANDIT_DEFS[btype];
      const baseGold = def ? def.gold[0] + Math.floor(Math.random() * (def.gold[1] - def.gold[0] + 1)) : 5;
      const gold = Math.max(1, Math.round(baseGold * EXR.goldMul(this)));
      const got: string[] = [`${gold} gold`];
      this.addGold(gold, false);
      if (def) for (const [item, a, b, chance] of def.drops) {
        if (Math.random() > chance) continue;
        const n = a + Math.floor(Math.random() * (b - a + 1));
        const g = this.addItemOrDrop(item, n, m.x, m.y + 0.15, m.z, false);
        if (g > 0) got.push(`${g} ${itemName(item)}`);
      }
      this.state.stats.banditsKilled++;
      this.addXp(m.level * 4 + (m.boss ? 80 : 8));
      this.burst(m.x, m.y + m.height * 0.5, m.z, '#ffb36b', m.boss ? 24 : 10, 3.0, 0.65);
      this.unlock('bandit_killed');
      this.ui.pickup(got.join(' · '));
      if (m.npcRole === 'leader' && m.npcHome && !this.state.clearedCamps.includes(m.npcHome)) {
        this.state.clearedCamps.push(m.npcHome);
        EXR.onCampCleared(this, m.npcHome);
        const reward = m.npcType === 'bandit_boss' ? 120 : 60;
        this.addGold(reward, true);
        this.ui.toast(`Bandit camp cleared! Reward: ${reward} gold.`, 'good');
        this.addXp(90);
        this.audio.levelUp();
      }
      if (m.boss && this.activeBoss === m) { this.activeBoss = null; this.ui.setBoss(null); }
      this.saveGame(false);
      return;
    }
    // zombie
    const idx = this.zombies.indexOf(m);
    if (idx < 0) return;
    this.removeMob(m); this.zombies.splice(idx, 1);
    this.state.stats.zombiesKilled++;
    const t = m.ztype || 'standard';
    const drops: [string, number, number][] = [];
    const roll = (item: string, a: number, b: number) => { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) drops.push([item, n, 1]); };
    if (m.boss) { roll('monster_core', 1, 1); roll('pal_essence', 2, 2); roll('legendary_ore', 1, 1); roll('gold_ingot', 1, 2); }
    else if (t === 'standard') { if (Math.random() < 0.55) roll('bone', 1, 1); if (Math.random() < 0.25) roll('cloth', 1, 1); if (Math.random() < 0.12) roll('coal', 1, 1); }
    else if (t === 'fast') { if (Math.random() < 0.4) roll('bone', 1, 1); if (Math.random() < 0.3) roll('cloth', 1, 1); if (Math.random() < 0.15) roll('hide', 1, 1); }
    else if (t === 'armored') { if (Math.random() < 0.45) roll('iron_ingot', 1, 1); if (Math.random() < 0.4) roll('cloth', 1, 1); }
    else if (t === 'poison') { if (Math.random() < 0.55) roll('healing_herb', 1, 2); if (Math.random() < 0.25) roll('bone', 1, 1); }
    else if (t === 'explosive') { roll('coal', 2, 3); if (Math.random() < 0.3) roll('bone', 1, 1); }
    else if (t === 'giant') { roll('bone', 2, 3); roll('hide', 1, 1); if (Math.random() < 0.6) roll('iron_ingot', 1, 1); }
    else if (t === 'cave') { if (Math.random() < 0.5) roll('bone', 1, 2); if (Math.random() < 0.4) roll('coal', 1, 2); if (Math.random() < 0.14) roll('amethyst', 1, 1); }
    else if (t === 'skeleton') { if (Math.random() < 0.55) roll('arrows', 1, 2); roll('bone', 1, 2); }
    else if (t === 'spider') { if (Math.random() < 0.5) roll('fiber', 1, 2); if (Math.random() < 0.3) roll('cloth', 1, 1); }
    const got: string[] = [];
    for (const [item, n] of drops) { const g = this.addItemOrDrop(item, n, m.x, m.y + 0.15, m.z, false); if (g > 0) got.push(`${g} ${itemName(item)}`); }
    this.addXp(12 + m.level * 3 + (m.boss ? 130 : m.ztype === 'giant' ? 35 : 0));
    this.burst(m.x, m.y + m.height * 0.5, m.z, m.boss ? '#ff6a9a' : '#b7d97a', m.boss ? 22 : 10, 3.0, 0.65);
    if (m.boss) {
      this.state.stats.bossesKilled++; this.unlock('boss_killed'); this.unlock('legendary_caught');
      this.audio.capture(true);
      this.ui.toast(`Raid Boss defeated! The horde is breaking.`, 'good');
    }
    if (got.length) this.ui.pickup(got.join(' · '));
    if (this.activeBoss === m) { this.activeBoss = null; this.ui.setBoss(null); }
    void source; void now;
  }

  heroAttack(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen || this.placing || this.heroAtkCd > 0) return;
    const p = this.state.player;
    const active = this.activeItem();
    const def = active ? ITEMS[active] : undefined;
    const tool = def?.tool;
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    if (active && def?.sphere) { this.throwSphere(); return; }
    this.attackAnimT = 0.32;
    if (tool && (tool.kind === 'bow' || tool.kind === 'crossbow')) {
      if ((this.state.inv.arrows || 0) <= 0) { this.throttledToast('No arrows. Craft arrows at a Workbench (wood, stone, feather).', 'noarrows'); this.audio.error(); return; }
      this.heroAtkCd = tool.kind === 'bow' ? 0.55 : 0.85;
      this.removeItem('arrows', 1); this.syncHotbarEmpty();
      const camDir = this.camera.getWorldDirection(_vDir);
      let target: Mob | null = null; let best = 0;
      for (const m of [...this.zombies, ...this.wildMobs, ...this.npcs]) {
        if (m.state === 'capturing') continue;
        if (m.kind === 'npc' && m.faction !== 'bandit') continue;
        const vx = m.x - this.camera.position.x, vy = m.y + m.height * 0.55 - this.camera.position.y, vz = m.z - this.camera.position.z;
        const d = Math.hypot(vx, vy, vz);
        if (d > (tool.range || 26) + 1.5 || d < 0.6) continue;
        const dot = (vx * camDir.x + vy * camDir.y + vz * camDir.z) / d;
        if (dot > 0.94 && dot > best) { best = dot; target = m; }
      }
      if (!target && this.aimMob && Math.hypot(this.aimMob.x - p.x, this.aimMob.z - p.z) < (tool.range || 26)) target = this.aimMob;
      this.launchArrow(target, tool.damage + p.level * 0.6);
      this.audio.swing();
      if (active) this.useDurability(active, 1);
      return;
    }
    const meleeKind = tool && ['sword', 'hammer', 'pickaxe', 'axe', 'shovel'].includes(tool.kind);
    const reach = meleeKind ? 3.3 : 2.55;
    let target: Mob | null = null;
    if (this.aimMob && this.aimMob.state !== 'capturing' && Math.hypot(this.aimMob.x - p.x, this.aimMob.z - p.z) <= reach + 0.8 && Math.abs(this.aimMob.y - p.y) < 3) target = this.aimMob;
    if (!target) target = this.nearestMeleeMob(reach);
    this.heroAtkCd = tool?.kind === 'hammer' ? 0.8 : tool?.kind === 'sword' ? 0.42 : 0.55;
    if (target) {
      const base = tool ? tool.damage : 4;
      const crit = Math.random() < 0.12;
      const dmg = (base + p.level * 0.8 + Math.random() * 2) * (crit ? 1.6 : 1);
      this.damageMob(target, dmg, 'player');
      this.vibrate(25);
      if (this.ui.touch && this.ui.controls.aimAssist && this.ui.controls.targetLock) this.lockMob(target, 2200, 'attack');
      if (crit) this.ui.pickup('Critical hit!');
      if (tool && active) this.useDurability(active, 1);
      // small shove
      const dx = target.x - p.x, dz = target.z - p.z; const dl = Math.hypot(dx, dz) || 1;
      target.x = clamp(target.x + dx / dl * 0.35, 2.2, WORLD_SIZE - 2.2); target.z = clamp(target.z + dz / dl * 0.35, 2.2, WORLD_SIZE - 2.2);
    } else {
      // harmless swing with small forward dust so attacks feel responsive
      this.burst(p.x + fx * 1.3, p.y + 1.0, p.z + fz * 1.3, '#e8e2d2', 2, 0.8, 0.2);
    }
    this.audio.swing();
    if (p.stamina > 4) p.stamina -= 3;
  }

  launchArrow(target: Mob | null, dmg: number): void {
    const p = this.state.player;
    const mesh = buildToolMesh('arrows') || new THREE.Group();
    const fx = -Math.sin(p.camYaw), fz = -Math.cos(p.camYaw);
    const sx = p.x + fx * 0.6, sy = p.y + 1.45, sz = p.z + fz * 0.6;
    mesh.scale.setScalar(1.0);
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);
    const camDir = this.camera.getWorldDirection(_vDir);
    let vx = camDir.x, vy = camDir.y + 0.04, vz = camDir.z;
    if (target) { const tx = target.x - sx, ty = target.y + target.height * 0.55 - sy, tz = target.z - sz; const l = Math.hypot(tx, ty, tz) || 1; vx = tx / l; vy = ty / l; vz = tz / l; }
    this.projectiles.push({ group: mesh, x: sx, y: sy, z: sz, vx: vx * 30, vy: vy * 30, vz: vz * 30, life: 2.8, kind: 'arrow', dmg, speed: 30, target: target || undefined, source: 'player', alive: true, age: 0 });
    this.audio.shot();
  }

  spawnOrb(x: number, y: number, z: number, target: Mob, color: string, dmg: number, source: string): void {
    const group = new THREE.Group();
    const core = new THREE.Mesh(_orbGeo, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    core.scale.setScalar(1.0); group.add(core);
    const halo = new THREE.Mesh(_orbGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }));
    halo.scale.setScalar(0.55); group.add(halo);
    group.position.set(x, y, z);
    this.scene.add(group);
    this.projectiles.push({ group, x, y, z, vx: 0, vy: 0, vz: 0, life: 3.6, kind: 'orb', dmg, speed: 17, target, source, alive: true, age: 0 });
  }

  private orbColor(p: Projectile): string {
    const mat = (p.group.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
    return mat ? `#${mat.color.getHexString()}` : '#8be9fd';
  }

  updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.alive) { pr.group.removeFromParent(); this.projectiles.splice(i, 1); continue; }
      pr.life -= dt; pr.age += dt;
      if (pr.life <= 0) { pr.group.removeFromParent(); this.projectiles.splice(i, 1); continue; }
      if (pr.forPlayer) {
        const pl = this.state.player;
        const pdx = pl.x - pr.x, pdy = (pl.y + 1.05) - pr.y, pdz = pl.z - pr.z;
        const pd = Math.hypot(pdx, pdy, pdz) || 1;
        if (pd < 1.25) { pr.alive = false; this.hurtPlayer(pr.dmg, 'bandit'); this.burst(pr.x, pr.y, pr.z, '#ffb36b', 4, 1.6, 0.3); continue; }
        const turn = Math.min(1, dt * 2.2);
        pr.vx += ((pdx / pd) * pr.speed - pr.vx) * turn; pr.vy += ((pdy / pd) * pr.speed - pr.vy) * turn; pr.vz += ((pdz / pd) * pr.speed - pr.vz) * turn;
        const nx0 = pr.x + pr.vx * dt, ny0 = pr.y + pr.vy * dt, nz0 = pr.z + pr.vz * dt;
        const cell0 = this.world.getBlock(Math.floor(nx0), Math.floor(ny0), Math.floor(nz0));
        if (cell0 !== B.AIR && cell0 !== B.WATER && cell0 !== B.LAVA) { this.burst(nx0, ny0, nz0, '#ffd9a0', 3, 1.4, 0.25); pr.group.removeFromParent(); this.projectiles.splice(i, 1); continue; }
        pr.x = nx0; pr.y = ny0; pr.z = nz0; pr.group.position.set(nx0, ny0, nz0); pr.group.lookAt(nx0 + pr.vx, ny0 + pr.vy, nz0 + pr.vz);
        continue;
      }
      const t = pr.target;
      let tx = pr.x + pr.vx, ty = pr.y + pr.vy, tz = pr.z + pr.vz; let hasTarget = false;
      if (t) {
        if (t.state === 'capturing' && pr.kind !== 'sphere') { /* still targetable */ }
        if (!this.mobAlive(t)) {
          if (pr.kind === 'sphere') { pr.target = undefined; } else { pr.alive = false; continue; }
        } else {
          hasTarget = true;
          tx = t.x; ty = t.y + t.height * 0.55; tz = t.z;
        }
      }
      const dx = tx - pr.x, dy = ty - pr.y, dz = tz - pr.z;
      const d = Math.hypot(dx, dy, dz) || 0.001;
      if (pr.kind === 'sphere') {
        if (hasTarget) {
          const turn = Math.min(1, dt * 4.2);
          pr.vx += ((dx / d) * pr.speed - pr.vx) * turn;
          pr.vy += ((dy / d) * pr.speed + 1.6 - pr.vy) * turn;
          pr.vz += ((dz / d) * pr.speed - pr.vz) * turn;
          if (d < 1.35) { pr.alive = false; pr.onArrive?.(); continue; }
        } else if (pr.age > 0.18) {
          pr.vy -= 14 * dt; // lobbed sphere falls when nothing is targeted
        }
      } else if (pr.kind === 'arrow') {
        if (hasTarget) {
          const turn = Math.min(1, dt * 9);
          pr.vx += ((dx / d) * pr.speed - pr.vx) * turn;
          pr.vy += ((dy / d) * pr.speed - pr.vy) * turn;
          pr.vz += ((dz / d) * pr.speed - pr.vz) * turn;
          if (d < 1.0) {
            pr.alive = false;
            this.damageMob(t!, pr.dmg, pr.source);
            continue;
          }
        } else pr.vy -= 11 * dt;
      } else if (pr.kind === 'orb') {
        if (hasTarget) {
          const turn = Math.min(1, dt * 5.5);
          pr.vx += ((dx / d) * pr.speed - pr.vx) * turn;
          pr.vy += ((dy / d) * pr.speed - pr.vy) * turn;
          pr.vz += ((dz / d) * pr.speed - pr.vz) * turn;
          if (d < 1.0) {
            pr.alive = false;
            const col = this.orbColor(pr);
            this.damageMob(t!, pr.dmg, pr.source);
            this.burst(t!.x, t!.y + t!.height * 0.55, t!.z, col, 7, 2.2, 0.4);
            continue;
          }
        } else { pr.alive = false; continue; }
      }
      const nx = pr.x + pr.vx * dt, ny = pr.y + pr.vy * dt, nz = pr.z + pr.vz * dt;
      // collide with terrain
      const cell = this.world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
      const solidHit = cell !== B.AIR && cell !== B.WATER && cell !== B.LAVA && !(cell >= B.OAK_LEAVES && cell <= B.ANCIENT_LEAVES);
      if (solidHit) {
        const col = pr.kind === 'orb' ? this.orbColor(pr) : '#d9e6f2';
        this.burst(nx, ny, nz, col, 4, 1.4, 0.28);
        if (pr.kind === 'orb') this.audio.hit();
        pr.group.removeFromParent(); this.projectiles.splice(i, 1); continue;
      }
      // untargeted arrows can still strike creatures they fly through
      if (pr.kind === 'arrow' && !hasTarget) {
        let struck: Mob | null = null;
        for (const m of [...this.zombies, ...this.wildMobs, ...this.npcs]) {
          if (m.state === 'capturing') continue;
          if (m.kind === 'npc' && m.faction !== 'bandit') continue;
          if (Math.hypot(m.x - nx, m.z - nz) < 0.85 && Math.abs(m.y + m.height * 0.5 - ny) < 1.2) { struck = m; break; }
        }
        if (struck) {
          this.damageMob(struck, pr.dmg, pr.source);
          pr.group.removeFromParent(); this.projectiles.splice(i, 1); continue;
        }
      }
      pr.x = nx; pr.y = ny; pr.z = nz;
      pr.group.position.set(nx, ny, nz);
      if (pr.kind === 'orb') { const s = 1 + Math.sin(pr.age * 22) * 0.18; pr.group.scale.setScalar(s); }
      else { pr.group.lookAt(nx + pr.vx, ny + pr.vy, nz + pr.vz); }
    }
  }

  burst(x: number, y: number, z: number, color: string, count = 6, speed = 2.5, life = 0.5): void {
    if (this.fxs.length > 170) return;
    let mat = _fxMats.get(color);
    if (!mat) { mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, toneMapped: false }); _fxMats.set(color, mat); }
    const n = Math.min(count, 26);
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(_fxGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.7 + Math.random() * 0.9);
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.25) * Math.PI, sp = speed * (0.35 + Math.random() * 0.65);
      const vx = Math.cos(a) * Math.cos(e) * sp, vz = Math.sin(a) * Math.cos(e) * sp, vy = (Math.sin(e) + 0.5) * sp;
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(mesh);
      const lf = life * (0.6 + Math.random() * 0.6);
      this.fxs.push({ mesh, vx, vy, vz, life: lf, maxLife: lf, grav: 7.5, spin: (Math.random() - 0.5) * 9 });
    }
  }

  updateFX(dt: number): void {
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const f = this.fxs[i];
      f.life -= dt;
      if (f.life <= 0) { f.mesh.removeFromParent(); this.fxs.splice(i, 1); continue; }
      f.vy -= f.grav * dt;
      f.mesh.position.x += f.vx * dt; f.mesh.position.y += f.vy * dt; f.mesh.position.z += f.vz * dt;
      f.mesh.rotation.x += f.spin * dt; f.mesh.rotation.y += f.spin * 0.7 * dt;
      const k = clamp(f.life / f.maxLife, 0, 1);
      f.mesh.scale.setScalar(Math.max(0.05, k));
    }
  }

  // -------------------------------------------------------------------------
  // Zombies, structure attacks, defenses and raids
  // -------------------------------------------------------------------------
  private nearestStructTo(x: number, z: number, maxD: number, baseId?: string): StructInst | null {
    let best: StructInst | null = null; let bd = maxD;
    for (const s of this.structs.values()) {
      if (baseId && s.data.baseId !== baseId) continue;
      const d = Math.hypot(s.data.x - x, s.data.z - z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  private baseNear(x: number, z: number, margin: number): BaseData | undefined {
    let best: BaseData | undefined; let bd = Infinity;
    for (const b of this.state.bases) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d <= baseLevelDef(b.level).radius + margin && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** Wild Pal population cap scaled by the Pal Population Density setting (0 = no wild Pals). */
  wildCap(): number {
    const pop = sPopMul(this.state);
    if (pop <= 0) return 0;
    const base = QUALITY_SETTINGS[this.state.settings.quality].wildPals;
    return Math.max(2, Math.round(base * Math.min(1.8, pop)));
  }

  private rollSurfaceZombie(): ZombieType {
    const r = Math.random(), d = this.dayNumber;
    if (d >= 5 && r < 0.07) return 'giant';
    if (d >= 4 && r < 0.17) return 'explosive';
    if (d >= 3 && r < 0.29) return 'armored';
    if (d >= 3 && r < 0.41) return 'poison';
    if (d >= 2 && r < 0.58) return 'fast';
    if (r < 0.76) return 'standard';
    return Math.random() < 0.5 ? 'skeleton' : 'spider';
  }

  private rollCaveZombie(): ZombieType {
    const r = Math.random();
    if (r < 0.26) return 'cave'; if (r < 0.46) return 'spider'; if (r < 0.64) return 'skeleton';
    if (r < 0.78) return 'standard'; return 'poison';
  }

  private spawnZombieAt(type: ZombieType, x: number, z: number, y: number, opts: { raid?: boolean; baseId?: string; bonusLevel?: number; eventTag?: string; aggro?: boolean } = {}): Mob {
    const table: Record<ZombieType, { hp: number; atk: number; spd: number; def: number }> = {
      standard: { hp: 34, atk: 6, spd: 2.7, def: 1 }, fast: { hp: 24, atk: 5, spd: 4.2, def: 0 },
      armored: { hp: 62, atk: 8, spd: 2.15, def: 6 }, poison: { hp: 32, atk: 7, spd: 2.6, def: 1 },
      explosive: { hp: 28, atk: 5, spd: 3.1, def: 0 }, giant: { hp: 135, atk: 13, spd: 1.65, def: 5 },
      cave: { hp: 42, atk: 9, spd: 2.8, def: 3 }, skeleton: { hp: 30, atk: 8, spd: 2.55, def: 1 },
      spider: { hp: 22, atk: 6, spd: 4.0, def: 0 }, boss: { hp: 250, atk: 16, spd: 2.05, def: 8 },
    };
    const tb = table[type];
    const dayMult = 1 + Math.max(0, this.dayNumber - 1) * 0.11;
    const deep = this.world.surfaceHeight(Math.floor(x), Math.floor(z)) - y > 26 ? 1.22 : 1;
    const level = clamp(1 + Math.floor(this.dayNumber * 0.8) + (this.isNight ? 1 : 0) + (opts.bonusLevel || 0), 1, 80);
    const boss = type === 'boss';
    const bMul = boss ? sBossMul(this.state) : 1;
    const hpMax = Math.round(tb.hp * dayMult * deep * (opts.raid ? 1.15 : 1) * bMul);
    const atk = tb.atk * (1 + Math.max(0, this.dayNumber - 1) * 0.06) * Math.sqrt(deep) * (boss ? bMul : 1);
    const nightSpd = this.isNight ? 0.8 + 0.2 * sNightDangerMul(this.state) : 1;
    const model = buildZombieModel(type);
    const yaw = Math.random() * Math.PI * 2;
    model.root.position.set(x, y + model.hover, z);
    model.root.rotation.y = yaw;
    this.scene.add(model.root);
    const m: Mob = {
      uid: `z_${uid()}`, kind: 'zombie', ztype: type, name: ZOMBIE_NAMES[type] || 'Zombie', level,
      hp: hpMax, maxHp: hpMax, atk, def: tb.def, spd: tb.spd * nightSpd, workSpeed: 1, elements: ['dark'], traits: [],
      x, y, z, yaw, group: model.root, model, height: model.height, state: 'idle', stateTimer: 0, attackCd: 0.4 + Math.random() * 0.6,
      thinkTimer: Math.random() * 3, homeX: x, homeZ: z, targetX: x, targetZ: z, moveX: 0, moveZ: 0,
      aggro: !!opts.raid || !!opts.aggro, aggroUntil: 0, boss, rarity: 0, baseId: opts.baseId, jobOverride: 'auto', workStuck: 0, combatUntil: 0,
      knockX: 0, knockZ: 0, fuse: 0, blockCd: 0, alertedUntil: 0, raid: !!opts.raid, idleTimer: 0, splash: 0, eventTag: opts.eventTag,
    };
    this.zombies.push(m);
    return m;
  }

  private trySurfaceZombie(): void {
    const p = this.state.player;
    for (let tries = 0; tries < 4; tries++) {
      const ang = Math.random() * Math.PI * 2, r = 15 + Math.random() * 13;
      const x = clamp(p.x + Math.cos(ang) * r, 4, WORLD_SIZE - 5), z = clamp(p.z + Math.sin(ang) * r, 4, WORLD_SIZE - 5);
      if (this.baseNear(x, z, 5)) continue;
      const top = this.surfaceSpawnPoint(x, z);
      if (top === null) continue;
      let type = this.rollSurfaceZombie();
      if (this.dayNumber >= 4 && wsVal(this.state, 'bossDifficulty') > 0 && Math.random() < 0.045 && !this.zombies.some(zm => zm.boss && !zm.raid)) type = 'boss';
      this.spawnZombieAt(type, x, z, top, { bonusLevel: type === 'boss' ? 2 : 0 });
      if (type === 'boss') this.ui.toast('A Zombie Champion stalks the night! Defeat it for a Monster Core.', 'error');
      return;
    }
  }

  private caveCellNear(x: number, z: number, aroundY: number, range: number): number | null {
    const xi = Math.floor(x), zi = Math.floor(z);
    if (xi < 3 || zi < 3 || xi > WORLD_SIZE - 4 || zi > WORLD_SIZE - 4) return null;
    const surf = this.world.surfaceHeight(xi, zi);
    for (let t = 0; t < 16; t++) {
      const y = Math.floor(aroundY + (Math.random() * 2 - 1) * range);
      if (y < 8 || y > WORLD_HEIGHT - 4 || y > surf - 5) continue;
      if (this.isBlockFree(xi, y, zi) && this.isBlockFree(xi, y + 1, zi)) {
        const below = this.world.getBlock(xi, y - 1, zi);
        if (below !== B.AIR && below !== B.WATER && below !== B.LAVA) return y;
      }
    }
    return null;
  }

  private tryCaveZombie(minD: number, maxD: number): void {
    const p = this.state.player;
    for (let tries = 0; tries < 3; tries++) {
      const ang = Math.random() * Math.PI * 2, r = minD + Math.random() * (maxD - minD);
      const x = clamp(p.x + Math.cos(ang) * r, 5, WORLD_SIZE - 6), z = clamp(p.z + Math.sin(ang) * r, 5, WORLD_SIZE - 6);
      if (this.baseNear(x, z, 3)) continue;
      const y = this.caveCellNear(x, z, p.y, 8);
      if (y === null) continue;
      this.spawnZombieAt(this.rollCaveZombie(), x, z, y, {});
      return;
    }
  }

  updateZombies(dt: number, now: number): void {
    const p = this.state.player;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      const dP = Math.hypot(z.x - p.x, z.z - p.z);
      if (dP > 80 && !z.raid) { this.removeMob(z); this.zombies.splice(i, 1); continue; }
      this.updateZombie(z, dt, now);
    }
    // natural spawning
    this.zombieSpawnT -= dt;
    if (this.zombieSpawnT <= 0) {
      this.zombieSpawnT = this.isNight ? 1.3 + Math.random() * 1.3 : 3.2 + Math.random() * 3;
      const zMul = sZombieSpawnMul(this.state);
      if (zMul > 0) {
        this.zombieSpawnT /= Math.min(2.2, zMul);
        const cap = Math.max(2, Math.round(QUALITY_SETTINGS[this.state.settings.quality].mobs * Math.min(1.6, 0.5 + zMul * 0.5)));
        if (this.zombies.length < cap) {
          const attempts = this.isNight ? 5 : 4;
          for (let a = 0; a < attempts && this.zombies.length < cap; a++) {
            if (this.isNight && Math.random() < 0.65) this.trySurfaceZombie();
            else if (this.underground) this.tryCaveZombie(9, 20);
          }
        }
      }
    }
    // raid waves
    const raid = this.state.raid;
    if (raid.active && this.raidSpawned < this.raidToSpawn) {
      this.raidSpawnT -= dt;
      if (this.raidSpawnT <= 0) { this.raidSpawnT = 1.05; this.spawnRaidZombie(); }
    }
    // ambient growls
    this.growlT -= dt;
    if (this.growlT <= 0) {
      this.growlT = 3 + Math.random() * 4;
      if (this.zombies.some(z => Math.hypot(z.x - p.x, z.z - p.z) < 17)) this.audio.zombie();
    }
  }

  private updateZombie(z: Mob, dt: number, now: number): void {
    z.splash = 0;
    if (z.stateTimer > 0) z.stateTimer -= dt;
    if (z.attackCd > 0) z.attackCd -= dt;
    if (z.blockCd > 0) z.blockCd -= dt;
    const p = this.state.player;
    const dP = Math.hypot(z.x - p.x, z.z - p.z);
    // daylight burns surface undead that are not part of a raid
    if (!z.raid && !z.boss && this.dayFactor > 0.65) {
      const surf = this.world.surfaceHeight(Math.floor(z.x), Math.floor(z.z));
      if (z.y > surf - 2.5) {
        z.hp -= dt * 2.8;
        if (Math.random() < dt * 3.5) this.burst(z.x, z.y + z.height * 0.7, z.z, '#ff9a3c', 1, 1.0, 0.35);
        if (z.hp <= 0) { this.killMob(z, 'sun'); return; }
      }
    }
    if (z.fuse > 0) {
      z.fuse -= dt; z.state = 'fuse';
      if (z.fuse <= 0) { this.explodeZombie(z); return; }
      this.placeMobModel(z, dt, 'attack');
      return;
    }
    const base = z.raid && z.baseId ? this.state.bases.find(b => b.id === z.baseId) : (z.raid ? this.state.bases[0] : undefined);
    const territory = base || this.baseNear(z.x, z.z, 2.5);
    let targetSt: StructInst | null = null;
    if (territory && dP > 5.5) targetSt = this.nearestStructTo(z.x, z.z, 18, territory.id);
    if (targetSt) {
      const dx = targetSt.data.x - z.x, dz = targetSt.data.z - z.z; const d = Math.hypot(dx, dz) || 1;
      if (d > 1.9) {
        const ok = this.tryMobStep(z, targetSt.data.x, targetSt.data.z, z.spd * 1.1, dt);
        if (!ok && z.blockCd <= 0) this.zombieSmashBlock(z, dx / d, dz / d);
      } else {
        const ty = Math.atan2(-dx / d, -dz / d);
        z.yaw = lerpAngle(z.yaw, ty, dt * 8);
        if (z.attackCd <= 0) {
          z.attackCd = 1.2; z.stateTimer = 0.32;
          this.damageStructure(targetSt, 8 + z.atk * 0.45);
          this.audio.hit();
        }
      }
      z.state = 'attackStruct';
      this.placeMobModel(z, dt, z.stateTimer > 0 ? 'attack' : 'idle');
      return;
    }
    const hunting = dP < 24 || (z.aggro && now < z.aggroUntil) || z.raid;
    if (!hunting) {
      z.aggro = false; z.thinkTimer -= dt;
      if (z.thinkTimer <= 0 || Math.hypot(z.targetX - z.x, z.targetZ - z.z) < 0.7) {
        z.thinkTimer = 3 + Math.random() * 4;
        const hx = territory ? territory.x : z.homeX, hz = territory ? territory.z : z.homeZ;
        const a = Math.random() * Math.PI * 2, r = Math.random() * 7;
        z.targetX = clamp(hx + Math.cos(a) * r, 3, WORLD_SIZE - 4); z.targetZ = clamp(hz + Math.sin(a) * r, 3, WORLD_SIZE - 4);
      }
      if (Math.hypot(z.targetX - z.x, z.targetZ - z.z) > 0.8) this.tryMobStep(z, z.targetX, z.targetZ, z.spd * 0.45, dt);
      z.state = 'roam';
      this.placeMobModel(z, dt, 'idle');
      return;
    }
    // chase and attack the player
    z.state = 'chase'; z.aggro = true; z.aggroUntil = Math.max(z.aggroUntil, now + 5);
    const mdx = (p.x - z.x) / (dP || 1), mdz = (p.z - z.z) / (dP || 1);
    if (dP > 1.85) {
      const ok = this.tryMobStep(z, p.x, p.z, z.spd, dt);
      if (!ok && z.blockCd <= 0) this.zombieSmashBlock(z, mdx, mdz);
    }
    if (dP < 2.45 && Math.abs(z.y - p.y) < 2.4 && z.attackCd <= 0) {
      z.attackCd = z.ztype === 'fast' ? 0.95 : z.ztype === 'giant' ? 1.7 : 1.25;
      z.stateTimer = 0.32;
      if (z.ztype === 'explosive') {
        if (z.fuse <= 0) z.fuse = 0.7;
      } else {
        this.hurtPlayer(Math.max(2, z.atk * (z.boss ? 1.1 : 0.9)), 'zombie');
        if (z.ztype === 'poison' && Math.random() < 0.35) p.hunger = Math.max(0, p.hunger - 6);
      }
    }
    this.placeMobModel(z, dt, z.stateTimer > 0 ? 'attack' : 'idle');
  }

  private zombieSmashBlock(z: Mob, dx: number, dz: number): void {
    z.blockCd = 1.5; z.stateTimer = 0.3;
    const p = this.state.player;
    if (!z.raid && Math.hypot(z.x - p.x, z.z - p.z) > 10) return;
    const px = Math.floor(z.x + dx * 0.95), pz = Math.floor(z.z + dz * 0.95);
    for (const yy of [Math.floor(z.y + 0.4), Math.floor(z.y + 1.1)]) {
      const id = this.world.getBlock(px, yy, pz);
      if (id === B.AIR || id === B.WATER || id === B.LAVA) continue;
      const def = BLOCKS[id];
      if (!def || id === B.BEDROCK || def.hardness === Infinity) continue;
      const key = `${px},${yy},${pz}`;
      const left = (this.blockHits.get(key) ?? (z.raid ? 5 : 7)) - 1;
      this.blockHits.set(key, left);
      this.burst(px + 0.5, yy + 0.5, pz + 0.5, blockColor(id), 4, 1.8, 0.35);
      this.audio.mineHit(false);
      if (left <= 0) {
        this.blockHits.delete(key);
        this.world.setBlock(px, yy, pz, B.AIR, true); this.world.flushDirty();
        this.placedKeys.delete(key);
        this.burst(px + 0.5, yy + 0.5, pz + 0.5, blockColor(id), 8, 2.4, 0.5);
        this.audio.breakBlock(false);
        this.checkSupportsAround(px, yy, pz, false);
      }
      break;
    }
  }

  private explodeZombie(z: Mob): void {
    const r = 4.2;
    this.burst(z.x, z.y + 0.8, z.z, '#ff8a3c', 24, 6, 0.75);
    this.burst(z.x, z.y + 0.8, z.z, '#ffe27a', 12, 3.5, 0.55);
    this.audio.explode();
    const p = this.state.player;
    if (Math.hypot(p.x - z.x, p.z - z.z) < r && Math.abs(p.y - z.y) < 3.6) this.hurtPlayer(20 + z.atk * 0.4, 'explosion');
    for (const pm of [...this.palMobs.values()]) if (Math.hypot(pm.x - z.x, pm.z - z.z) < r) this.hurtPalMob(pm, 22 + z.atk * 0.3);
    for (const s of [...this.structs.values()]) if (Math.hypot(s.data.x - z.x, s.data.z - z.z) < r + 0.5) this.damageStructure(s, 30);
    // blow out weak terrain around the blast
    const cx = Math.floor(z.x), cy = Math.floor(z.y + 0.6), cz = Math.floor(z.z);
    for (let yy = cy - 1; yy <= cy + 1; yy++) for (let zz = cz - 2; zz <= cz + 2; zz++) for (let xx = cx - 2; xx <= cx + 2; xx++) {
      if (xx < 1 || zz < 1 || xx >= WORLD_SIZE - 1 || zz >= WORLD_SIZE - 1 || yy < 2) continue;
      if (Math.hypot(xx - cx, yy - cy, zz - cz) > 2.1) continue;
      const id = this.world.getBlock(xx, yy, zz);
      const def = BLOCKS[id];
      if (id === B.AIR || id === B.WATER || id === B.LAVA || id === B.BEDROCK || !def || def.hardness > 2.6) continue;
      if (Math.random() < 0.55) { this.world.setBlock(xx, yy, zz, B.AIR, true); this.placedKeys.delete(`${xx},${yy},${zz}`); }
    }
    this.world.flushDirty();
    z.hp = 1;
    this.killMob(z, 'explosion');
  }

  private structMaxHp(data: StructureData): number {
    if (data.type === 'palbox') return 420;
    const def = STRUCTURE_DEFS[data.type];
    return 60 + (def?.cost.reduce((a, c) => a + c.count, 0) ?? 15) * 3;
  }

  private damageStructure(inst: StructInst, dmg: number): void {
    const id = inst.data.id;
    const hp = (this.structHp.get(id) ?? this.structMaxHp(inst.data)) - dmg;
    this.structHp.set(id, hp);
    const def = STRUCTURE_DEFS[inst.data.type];
    this.burst(inst.data.x, inst.data.y + 1.0, inst.data.z, def?.c2 || '#ffffff', 4, 1.8, 0.35);
    if (hp <= 0) this.destroyStructure(id);
  }

  destroyStructure(id: string): void {
    const inst = this.structs.get(id);
    if (!inst) return;
    const data = inst.data;
    const def = STRUCTURE_DEFS[data.type];
    inst.obj.removeFromParent();
    this.structs.delete(id);
    this.structHp.delete(id);
    this.state.structures = this.state.structures.filter(s => s.id !== id);
    if (isStorageChestType(data.type) && data.stock && Object.keys(data.stock).length) {
      this.spawnLootBag({ ...data.stock }, data.x, data.y + 0.05, data.z);
      this.ui.toast('The chest broke! Its contents dropped as a loot bag.', 'error');
    }
    this.burst(data.x, data.y + 1.0, data.z, def?.c2 || '#ffffff', 16, 3.2, 0.7);
    this.audio.breakBlock(true);
    if (data.baseId && data.type === 'palbox') {
      const base = this.state.bases.find(b => b.id === data.baseId);
      if (base) {
        for (const pal of this.state.pals) if (pal.location === 'base' && pal.baseId === base.id) { pal.location = 'box'; pal.baseId = undefined; this.removePalMob(pal.uid); }
        this.state.bases = this.state.bases.filter(b => b.id !== base.id);
        this.refreshBaseRings();
        this.ui.toast(`${base.name}'s Palbox was destroyed! The base territory is lost.`, 'error');
      }
    } else {
      this.ui.toast(`${def?.name || 'Structure'} was destroyed!`, 'error');
    }
    this.ui.refreshIfOpen();
  }

  updateDefenses(dt: number): void {
    const palWorkers = [...this.palMobs.values()];
    for (const s of [...this.structs.values()]) {
      const type = s.data.type;
      if (type !== 'turret' && type !== 'spike_trap') continue;
      if (type === 'turret') {
        let cd = (s.data.progress || 0) - dt;
        if (cd <= 0) {
          const target = this.nearestZombieTo(s.data.x, s.data.z, 22);
          if (target) {
            let powered = false;
            if (s.data.baseId) {
              for (const g of this.structs.values()) if (g.data.type === 'generator' && g.data.baseId === s.data.baseId && palWorkers.some(w => w.stationId === g.data.id && w.state === 'work')) powered = true;
              if (!powered) for (const b of this.structs.values()) if (b.data.type === 'battery_bank' && b.data.baseId === s.data.baseId && (b.data.charge || 0) > 0) powered = true;
            }
            cd = powered ? 0.65 : 1.35;
            this.spawnOrb(s.data.x, s.data.y + 1.45, s.data.z, target, '#6fe8ff', 9 + this.dayNumber * 0.8, 'turret');
            this.audio.shot();
          } else cd = 0.25;
        }
        s.data.progress = cd;
      } else {
        let acc = (s.data.progress || 0) + dt;
        if (acc >= 0.5) {
          acc = 0;
          for (const z of this.zombies) {
            if (Math.abs(z.x - s.data.x) < 1.4 && Math.abs(z.z - s.data.z) < 1.4 && Math.abs(z.y - s.data.y) < 2.2) {
              this.damageMob(z, 7 + this.dayNumber * 0.5, 'turret');
              this.burst(z.x, z.y + 0.3, z.z, '#e8e0d2', 3, 1.4, 0.3);
            }
          }
        }
        s.data.progress = acc;
      }
    }
  }

  startRaid(): void {
    const raid = this.state.raid;
    const base = this.state.bases.slice().sort((a, b) => Math.hypot(a.x - this.state.player.x, a.z - this.state.player.z) - Math.hypot(b.x - this.state.player.x, b.z - this.state.player.z))[0];
    if (!base) { raid.active = false; raid.lastDay = raid.day; return; }
    this.raidWave = Math.min(4, 1 + Math.floor(this.dayNumber / 5) + (base.level >= 4 ? 1 : 0));
    this.raidToSpawn = Math.max(3, Math.round((5 + this.raidWave * 2 + Math.min(7, Math.floor(this.dayNumber / 2))) * Math.max(0.4, Math.min(2, sRaidMul(this.state)))));
    this.raidSpawned = 0; this.raidSpawnT = 1.2;
    raid.active = true; raid.day = this.dayNumber; raid.endsAt = this.state.worldTime + 150;
    this.unlock('raid_active');
    this.audio.raid();
    this.ui.toast(`RAID! ${this.raidToSpawn} zombies are attacking ${base.name}. Defend the Palbox!`, 'error');
  }

  private spawnRaidZombie(): void {
    const raid = this.state.raid;
    const base = this.state.bases.slice().sort((a, b) => Math.hypot(a.x - this.state.player.x, a.z - this.state.player.z) - Math.hypot(b.x - this.state.player.x, b.z - this.state.player.z))[0];
    if (!base) { this.raidSpawned = this.raidToSpawn; return; }
    const r = baseLevelDef(base.level).radius + 4 + Math.random() * 3;
    for (let tries = 0; tries < 6; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const x = clamp(base.x + Math.cos(ang) * r, 4, WORLD_SIZE - 5), z = clamp(base.z + Math.sin(ang) * r, 4, WORLD_SIZE - 5);
      const top = this.surfaceSpawnPoint(x, z);
      const y = top ?? this.world.floorBelow(x, z, base.y + 5, 10);
      if (y === null) continue;
      let type: ZombieType;
      const roll = Math.random();
      if (this.raidSpawned === 0 && wsVal(this.state, 'bossDifficulty') > 0 && (this.raidWave >= 2 || this.dayNumber >= 6)) type = 'boss';
      else if (roll < 0.08 + this.raidWave * 0.05) type = 'giant';
      else if (roll < 0.26) type = 'fast';
      else if (roll < 0.42 && this.dayNumber >= 4) type = 'armored';
      else if (roll < 0.54 && this.dayNumber >= 5) type = 'explosive';
      else if (roll < 0.66) type = 'skeleton';
      else if (roll < 0.74) type = 'spider';
      else if (roll < 0.87) type = 'poison';
      else type = 'standard';
      this.spawnZombieAt(type, x, z, y, { raid: true, baseId: base.id, bonusLevel: 2 + this.raidWave });
      this.raidSpawned++;
      if (type === 'boss') this.ui.toast('A Raid Boss leads the horde!', 'error');
      return;
    }
    this.raidSpawned++;
  }

  endRaid(survived: boolean): void {
    const raid = this.state.raid;
    if (!raid.active) return;
    raid.active = false; raid.lastDay = raid.day; raid.warned = false;
    const remaining = this.zombies.filter(z => z.raid);
    remaining.forEach(z => { z.raid = false; z.baseId = undefined; z.homeX = z.x; z.homeZ = z.z; });
    if (survived) {
      this.state.stats.raidsSurvived++;
      this.addXp(120 + this.raidWave * 40);
      this.addItem('pal_essence', 2, true);
      if (this.raidWave >= 2) this.addItem('monster_core', 1, true);
      this.unlock('survived_raid');
      this.audio.levelUp();
      this.ui.toast(`Raid survived! The base is safe. Reward: 2 Pal Essence${this.raidWave >= 2 ? ' and 1 Monster Core' : ''}.`, 'good');
    } else {
      this.ui.toast('The raid broke off... for now.', 'info');
    }
    this.ui.refreshIfOpen();
  }

  updateBossUi(): void {
    let boss: Mob | null = (this.activeBoss && this.mobAlive(this.activeBoss)) ? this.activeBoss : null;
    if (!boss) boss = this.wildMobs.find(m => m.boss && this.mobAlive(m)) || this.zombies.find(z => z.boss && this.mobAlive(z)) || null;
    if (boss) {
      this.ui.setBoss({ name: boss.kind === 'wildpal' ? boss.name : (zombieBossName(boss.ztype) || boss.name), level: boss.level, hp: Math.ceil(boss.hp), maxHp: boss.maxHp, kind: boss.kind });
    } else this.ui.setBoss(null);
  }

  // -------------------------------------------------------------------------
  // Living-world expansion: gold, traders, NPCs, resource mines and events
  // -------------------------------------------------------------------------
  addGold(amount: number, show = true): void {
    if (!this.state) return;
    const n = Math.max(0, Math.round(amount * sGoldMul(this.state)));
    if (n <= 0) return;
    this.state.gold += n;
    this.state.stats.goldEarned += n;
    if (show) this.ui.pickup(`+${n} gold`);
    this.ui.refreshIfOpen();
  }

  spendGold(amount: number): boolean {
    if (this.state.gold < amount) return false;
    this.state.gold -= amount;
    return true;
  }

  // ---- Traders --------------------------------------------------------------
  private ensureTrader(traderId: string, kind: TraderKind): TraderState {
    let t = this.state.traders[traderId];
    if (!t) {
      const def = TRADER_DEFS[kind];
      const stock: Record<string, number> = {};
      for (const [item, qty] of def.stock) stock[item] = qty;
      t = { kind, gold: def.gold, stock, refreshAt: this.state.worldTime + def.refresh };
      this.state.traders[traderId] = t;
    }
    return t;
  }
  private refreshTrader(traderId: string, t: TraderState): void {
    const def = TRADER_DEFS[(t.kind as TraderKind)] || TRADER_DEFS.general;
    if (this.state.worldTime < t.refreshAt) return;
    t.refreshAt = this.state.worldTime + def.refresh;
    const stock: Record<string, number> = {};
    for (const [item, qty] of def.stock) stock[item] = qty;
    t.stock = stock;
    t.gold = def.gold + Math.min(600, Math.floor(this.dayNumber * 12));
    EXR.onTraderRefresh(this, traderId, t);
  }
  tradePriceBuy(kind: TraderKind, item: string, traderId = ''): number {
    return Math.max(1, Math.round(EXR.tradePriceBuyExt(this, kind, item, traderId) * ECON.econBuyMul(this, kind, item)));
  }
  tradePriceSell(kind: TraderKind, item: string, traderId = ''): number {
    return Math.max(1, Math.round(EXR.tradePriceSellExt(this, kind, item, traderId) * ECON.econSellMul(this, kind, item)));
  }

  interactNpc(npc: Mob): void {
    if (npc.faction === 'recruited' && npc.humanId) {
      this.audio.door();
      this.ui.openPanel('human_trade', { humanId: npc.humanId, baseId: npc.baseId });
      return;
    }
    if (npc.npcType?.startsWith('trader_') && npc.traderId) {
      this.ensureTrader(npc.traderId, npc.npcType.slice(7) as TraderKind);
      EXR.onTraderOpen(this, npc.traderId, npc.npcType.slice(7) as TraderKind);
      this.audio.door();
      this.ui.openPanel('trade', { traderId: npc.traderId });
      return;
    }
    if (npc.npcType === 'villager' && npc.villagePoiId) {
      EXR.ensureQuestOffer(this, npc.villagePoiId);
      this.audio.door();
      this.ui.openPanel('village', { poiId: npc.villagePoiId });
      return;
    }
    if (npc.villagePoiId) {
      // guards point you to the village services
      EXR.ensureQuestOffer(this, npc.villagePoiId);
      this.audio.door();
      this.ui.openPanel('village', { poiId: npc.villagePoiId });
      return;
    }
    if (npc.npcRole === 'guard') { this.ui.toast(`${npc.name}: "Stay alert, traveler. Bandits and aggressive Pals prowl outside the village."`, 'info'); return; }
    const lines = [
      '"Welcome to our village! The traders have fresh stock."',
      '"All ore is deep underground. Watch the HUD deposit line under your feet, then build a mine near that spot."',
      '"Bandits have been raiding the roads. Keep your gold close."',
      '"Earth Pals work fastest in mines. Fire Pals smelt ore while they dig."',
      '"Build a Quarry or Logging Camp inside your Palbox territory and the Pals do the work."',
      '"A traveling merchant may pass by with rare goods. Check the event banner."',
    ];
    this.audio.click();
    this.ui.toast(`${npc.name}: ${lines[Math.floor(hashString(npc.uid, 5) * lines.length) % lines.length]}`, 'info');
  }

  tradeBuy(traderId: string, item: string): void {
    const t = this.state.traders[traderId];
    if (!t) return;
    this.refreshTrader(traderId, t);
    EXR.onTraderOpen(this, traderId, t.kind as TraderKind);
    const kind = t.kind as TraderKind;
    if (!ITEMS[item] || t.stock[item] === undefined) return;
    const price = this.tradePriceBuy(kind, item, traderId);
    if ((t.stock[item] || 0) <= 0) { this.ui.toast('That item is out of stock. Trader stock refreshes over time.', 'info'); return; }
    if (this.state.gold < price) { this.throttledToast(`Not enough gold. You need ${price} gold.`, 'nogold'); this.audio.error(); return; }
    if (!item.startsWith('blueprint_')) {
      const got = this.addItem(item, 1, false);
      if (got <= 0) { this.throttledToast('Your pack is full for that item.', 'packfull'); return; }
    }
    this.spendGold(price); t.stock[item]--; t.gold += price;
    this.state.stats.trades++; this.unlock('traded');
    if (!item.startsWith('blueprint_')) ECON.econOnBuy(this, item, 1);
    if (item.startsWith('blueprint_')) {
      EXR.buyBlueprint(this, item);
      EXR.addRep(this, EXR.traderPoiId(traderId), 2, true);
    } else {
      this.audio.pickup();
      this.ui.pickup(`Bought ${itemName(item)} for ${price} gold`);
      EXR.addRep(this, EXR.traderPoiId(traderId), 1, true);
    }
    this.ui.refreshIfOpen();
  }

  tradeSell(traderId: string, item: string, amountArg: string): void {
    const t = this.state.traders[traderId];
    if (!t) return;
    this.refreshTrader(traderId, t);
    const kind = t.kind as TraderKind;
    if (!traderAccepts(kind, item)) return;
    const have = this.state.inv[item] || 0;
    if (have <= 0) return;
    const price = this.tradePriceSell(kind, item);
    const want = amountArg === 'all' ? have : Math.max(1, Math.min(have, parseInt(amountArg, 10) || 1));
    const qty = Math.min(want, Math.floor(t.gold / price));
    if (qty <= 0) { this.throttledToast('This trader is out of gold. Come back after their stock refreshes.', 'tradernogold'); this.audio.error(); return; }
    this.removeItem(item, qty);
    this.syncHotbarEmpty();
    t.gold -= price * qty;
    this.addGold(price * qty, false);
    ECON.econOnSell(this, item, qty);
    EXR.addRep(this, EXR.traderPoiId(traderId), Math.min(3, Math.ceil(qty / 4)), true);
    this.state.stats.trades++; this.unlock('traded'); this.audio.pickup();
    this.ui.pickup(`Sold ${qty} ${itemName(item)} for ${price * qty} gold`);
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }

  // ---- Resource mines --------------------------------------------------------
  mineLevel(s: StructureData): number { return clamp(Math.floor(s.tier || 1), 1, MINE_MAX_LEVEL); }
  private mineWorkersAt(s: StructureData): { mob: Mob; pal: PalInstance }[] {
    const out: { mob: Mob; pal: PalInstance }[] = [];
    for (const m of this.palMobs.values()) {
      if (m.stationId !== s.id) continue;
      const pal = this.state.pals.find(p => p.uid === m.palUid);
      if (pal) out.push({ mob: m, pal });
    }
    return out;
  }
  private mineWorkerMult(w: { mob: Mob; pal: PalInstance }): { mult: number; smelt: boolean; bonus: number } {
    let mult = 1, smelt = false, bonus = 0;
    const el = w.mob.elements;
    if (el.includes('earth')) mult *= 1.5;
    if (el.includes('electric')) mult *= 1.25;
    if (el.includes('fire')) smelt = true;
    if (el.includes('dark')) bonus += 0.12;
    if (el.includes('water')) mult *= 1.05;
    const works = w.mob.species?.works || [];
    if (works.includes('handiwork')) mult *= 1.15;
    if (works.includes('transporting')) mult *= 1.15;
    if (works.includes('mining') && el.includes('earth')) bonus += 0.08;
    // follow-up: work skill, new traits, egg moves and rain effects
    mult *= EX.palWorkMult(w.pal);
    if ((w.mob.traits || []).includes('miner')) mult *= 1.25;
    if (w.pal.eggMove === 'prospector') { mult *= 1.2; bonus += 0.1; }
    if (el.includes('fire') && this.weatherKind === 'rain') mult *= 0.85;
    return { mult, smelt, bonus };
  }
  private mineStored(base: BaseData, item: string): number { return base.stock[item] || 0; }
  private minePerMin(s: StructureData, base: BaseData | undefined, hasPower: boolean): number {
    const info = MINE_INFO[s.type]; if (!info) return 0;
    const level = this.mineLevel(s);
    const ws = this.mineWorkersAt(s).filter(w => w.mob.state === 'work').slice(0, mineWorkerCap(level));
    let total = 0;
    for (const w of ws) {
      const m = this.mineWorkerMult(w);
      total += w.mob.workSpeed * clamp(w.pal.morale / 100, 0.45, 1.15) * (0.82 + w.pal.level * 0.012) * m.mult;
    }
    total = Math.max(0, total) * (hasPower ? 1.2 : 1);
    if ((s.remaining ?? 1) <= 0) return 0;
    const tk = EXR.mineTrackInfo(this, s);
    if (base) {
      const warehouses = [...this.structs.values()].filter(x => x.data.baseId === base.id && x.data.type === 'warehouse').length;
      if (this.mineStored(base, info.output) >= mineStorageCap(level, warehouses) + tk.storageBonus) return 0;
    }
    return total * (s.richness || 1) * mineSpeedMult(level) * tk.speedMult * EX.seasonOf(this.state.worldTime).ore / info.cycle * 60;
  }

  private tickMine(s: StructInst, base: BaseData, workers: { mob: Mob; pal: PalInstance }[], dtB: number, hasPower: boolean, structs: StructInst[]): void {
    const d = s.data, info = MINE_INFO[d.type];
    if (!info) return;
    const level = this.mineLevel(d);
    const cap = mineWorkerCap(level);
    const assigned = this.mineWorkersAt(d);
    const ws = workers.filter(w => w.mob.stationId === d.id && w.mob.state === 'work').slice(0, cap);
    if ((d.remaining ?? 0) <= 0) { d.status = 'Deposit exhausted'; return; }
    if (!ws.length) { d.status = assigned.length ? 'Waiting for workers to arrive' : 'Waiting for a worker'; return; }
    const warehouses = structs.filter(x => x.data.type === 'warehouse').length;
    const tk = EXR.mineTrackInfo(this, d);
    const storeCap = mineStorageCap(level, warehouses) + tk.storageBonus;
    if (this.mineStored(base, info.output) >= storeCap) { d.status = 'Storage full — withdraw or upgrade'; return; }
    let total = 0; let smelt = false; let bonusChance = 0;
    for (const w of ws) {
      const m = this.mineWorkerMult(w);
      total += w.mob.workSpeed * clamp(w.pal.morale / 100, 0.45, 1.15) * (0.82 + w.pal.level * 0.012) * m.mult;
      if (m.smelt) smelt = true;
      bonusChance += m.bonus;
    }
    total = Math.max(0.3, total) * (hasPower ? 1.2 : 1);
    const richness = d.richness || 1;
    const season = EX.seasonOf(this.state.worldTime);
    const speed = total * richness * mineSpeedMult(level) * tk.speedMult * season.ore;
    d.progress = clamp((d.progress || 0) + dtB * speed / info.cycle, 0, 1.5);
    d.status = `Extracting ${info.label}${tk.tracks ? ` · ${tk.tracks} haul track${tk.tracks > 1 ? 's' : ''}` : ''}${season.ore !== 1 ? ` · ${season.name} ×${season.ore}` : ''}`;
    let guard = 0;
    while ((d.progress || 0) >= 1 && guard++ < 4) {
      d.progress = (d.progress || 0) - 1;
      if (this.mineStored(base, info.output) >= storeCap) { d.progress = 1; d.status = 'Storage full — withdraw or upgrade'; break; }
      if ((d.remaining ?? 0) <= 0) { d.remaining = 0; d.progress = 0; d.status = 'Deposit exhausted'; break; }
      let item = info.output;
      if (smelt && item.endsWith('_ore') && Math.random() < 0.25) { item = item.replace('_ore', '_ingot'); this.unlock('smelted_ingot'); }
      this.addStock(base, item, 1);
      d.remaining = Math.max(0, (d.remaining ?? 0) - 1);
      if (info.secondary && Math.random() < 0.22 + bonusChance) this.addStock(base, info.secondary[Math.floor(Math.random() * info.secondary.length)], 1);
      if (info.deposit === 'timber' && Math.random() < 0.2) this.addStock(base, Math.random() < 0.5 ? 'oak_log' : 'pine_log', 1);
      this.unlock('pal_worked'); this.unlock('auto_production'); this.unlock('mine_worked');
      d.status = `Produced 1 ${itemName(item)} → ${base.name} storage`;
      this.addXp(2);
    }
  }

  mineReport(id: string): {
    name: string; outputName: string; deposit: string; richness: number; remaining: number; stored: number; storageCap: number;
    level: number; maxLevel: number; speed: number; workerCap: number; assigned: number; perMin: number; delivery: string;
    workers: { uid: string; name: string; element: string; state: string }[]; idlePals: { uid: string; name: string; level: number }[];
    upgradeCost: Cost[]; canUpgrade: boolean; exhausted: boolean; baseName: string;
    tracks: number; trackBonus: number; haulers: number; seasonName: string; seasonOre: number;
  } | null {
    const s = this.structs.get(id);
    if (!s || !isMineType(s.data.type)) return null;
    const d = s.data, info = MINE_INFO[d.type];
    const base = this.state.bases.find(b => b.id === d.baseId);
    const level = this.mineLevel(d);
    const assigned = this.mineWorkersAt(d);
    const structs = [...this.structs.values()];
    const warehouses = structs.filter(x => x.data.type === 'warehouse' && x.data.baseId === d.baseId).length;
    const tk = EXR.mineTrackInfo(this, d);
    const storageCap = mineStorageCap(level, warehouses) + tk.storageBonus;
    const season = EX.seasonOf(this.state.worldTime);
    let hasPower = false;
    for (const g of structs) if (g.data.type === 'generator' && g.data.baseId === d.baseId && this.palMobs.values().next()) {
      for (const m of this.palMobs.values()) if (m.stationId === g.data.id && m.state === 'work') { hasPower = true; break; }
    }
    for (const b of structs) if (b.data.type === 'battery_bank' && b.data.baseId === d.baseId && (b.data.charge || 0) > 0) hasPower = true;
    const perMin = this.minePerMin(d, base, hasPower);
    const workerCap = mineWorkerCap(level);
    const stored = base ? this.mineStored(base, info.output) : 0;
    const exhausted = (d.remaining ?? 1) <= 0;
    const workers = assigned.map(w => ({ uid: w.pal.uid, name: this.palDisplayName(w.pal), element: w.mob.elements[0] || 'neutral', state: w.mob.stationId === d.id && w.mob.state === 'work' ? 'Working' : 'Walking to mine' }));
    const idlePals = base ? this.state.pals.filter(p => p.location === 'base' && p.baseId === base.id && !assigned.some(w => w.pal.uid === p.uid)).map(p => ({ uid: p.uid, name: this.palDisplayName(p), level: p.level })) : [];
    const cap = mineUpgradeCost(level);
    const canUpgrade = level < MINE_MAX_LEVEL && parseCost(cap, this.state.inv).ok;
    const delivery = !base ? 'No base storage linked' : exhausted ? 'Deposit exhausted' : stored >= storageCap ? `Storage full (${stored}/${storageCap}) — withdraw or upgrade` : `Delivering to ${base.name} storage (${stored}/${storageCap})`;
    return {
      name: STRUCTURE_DEFS[d.type]?.name || d.type, outputName: itemName(info.output), deposit: info.deposit, richness: d.richness || 1,
      remaining: Math.max(0, Math.round(d.remaining ?? 0)), stored, storageCap, level, maxLevel: MINE_MAX_LEVEL, speed: perMin > 0 ? 1 : 0,
      workerCap, assigned: assigned.length, perMin: Math.round(perMin * 10) / 10, delivery, workers, idlePals, upgradeCost: cap, canUpgrade, exhausted, baseName: base?.name || '',
      tracks: tk.tracks, trackBonus: tk.speedMult, haulers: tk.haulers, seasonName: season.name, seasonOre: season.ore,
    };
  }

  upgradeMine(structId: string): void {
    const s = this.structs.get(structId);
    if (!s || !isMineType(s.data.type)) return;
    const level = this.mineLevel(s.data);
    if (level >= MINE_MAX_LEVEL) { this.ui.toast('This mine is already at maximum level.', 'info'); return; }
    const cost = mineUpgradeCost(level);
    if (!parseCost(cost, this.state.inv).ok) { this.throttledToast('Missing materials for the mine upgrade.', 'mineupfail'); this.audio.error(); return; }
    payFromMap(cost, this.state.inv); this.syncHotbarEmpty();
    s.data.tier = level + 1;
    this.audio.levelUp();
    this.burst(s.data.x, s.data.y + 1.5, s.data.z, '#ffd36a', 12, 2.6, 0.6);
    this.ui.toast(`${STRUCTURE_DEFS[s.data.type]?.name} upgraded to level ${level + 1}: +35% speed, worker cap ${mineWorkerCap(level + 1)}, more storage.`, 'good');
    this.addXp(20 * (level + 1));
    this.unlock('mine_upgraded');
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }

  assignPalToMine(palUid: string, mineId: string): void {
    const pal = this.state.pals.find(p => p.uid === palUid);
    const s = this.structs.get(mineId);
    if (!pal || !s || !isMineType(s.data.type) || pal.location !== 'base' || pal.baseId !== s.data.baseId) { this.throttledToast('That Pal must be working in the same base as the mine.', 'mineassign'); return; }
    const mob = this.palMobs.get(pal.uid);
    const info = MINE_INFO[s.data.type];
    const sp = PAL_BY_ID[pal.speciesId];
    const can = palWorks(sp, pal.elements).some(j => info.jobs.includes(j as 'mining' | 'lumbering' | 'handiwork')) || ['earth', 'fire', 'electric', 'dark', 'water'].some(e => (pal.elements?.length ? pal.elements : sp?.elements || []).includes(e as Element));
    if (!can) { this.throttledToast(`${this.palDisplayName(pal)} has no Mining, Lumbering, Handiwork or suitable element for this mine.`, 'mineassign'); this.audio.error(); return; }
    const cap = mineWorkerCap(this.mineLevel(s.data));
    const cur = this.mineWorkersAt(s.data).filter(w => w.mob.uid !== pal.uid).length;
    if (cur >= cap) { this.throttledToast(`This mine is full (${cap} Pals). Upgrade the mine for more worker slots.`, 'mineassign'); return; }
    if (!mob) return;
    mob.jobOverride = info.jobs[0];
    mob.stationId = mineId; mob.state = 'walk'; mob.thinkTimer = 8; mob.workStuck = 0;
    if (pal.job === 'auto') pal.job = info.jobs[0];
    this.audio.click();
    this.ui.toast(`${this.palDisplayName(pal)} assigned to ${STRUCTURE_DEFS[s.data.type]?.name}.`, 'good');
    this.ui.refreshIfOpen();
  }

  // ---- Villagers, traders, guards and bandits --------------------------------
  private spawnNpc(opts: {
    type: string; x: number; z: number; y?: number; uid?: string; faction?: 'village' | 'bandit'; home?: string; role?: string;
    name?: string; traderId?: string; villagePoiId?: string; level?: number; eventTag?: string; ranged?: boolean; spot?: number;
  }): Mob | null {
    const y = opts.y ?? this.surfaceSpawnPoint(opts.x, opts.z) ?? this.world.floorBelow(opts.x, opts.z, this.world.surfaceHeight(Math.floor(opts.x), Math.floor(opts.z)) + 4, 10);
    if (y === null) return null;
    let name = 'Villager'; let hp = 40, atk = 3, def = 1, spd = 2.3, level = opts.level || 3; let boss = false; let ranged = !!opts.ranged;
    const model = buildHumanModel(opts.type);
    if (opts.type.startsWith('bandit_')) {
      const bd = BANDIT_DEFS[opts.type.slice(7) as BanditType] || BANDIT_DEFS.scavenger;
      name = bd.name; level = opts.level ?? bd.level;
      const dayMult = 1 + Math.max(0, this.dayNumber - 1) * 0.045;
      hp = Math.round(bd.hp * dayMult); atk = bd.atk * (1 + Math.max(0, this.dayNumber - 1) * 0.03); def = bd.def; spd = bd.spd; ranged = !!bd.archer; boss = bd.type === 'boss';
    } else if (opts.type === 'guard') {
      const gd = villageGuardDef(); name = opts.name || gd.name; hp = gd.hp; atk = gd.atk; def = gd.def; spd = gd.spd; level = 6;
    } else if (opts.type === 'villager') {
      const vd = villagerDef(); name = opts.name || vd.name; hp = vd.hp; atk = vd.atk; def = vd.def; spd = vd.spd; level = 2;
    } else if (opts.type.startsWith('trader_')) {
      const kind = opts.type.slice(7) as TraderKind;
      const td = TRADER_DEFS[kind] || TRADER_DEFS.general;
      name = opts.name || td.names[Math.floor(hashString(opts.traderId || `${opts.x}|${opts.z}|${opts.type}`, 5) * td.names.length) % td.names.length];
      hp = 55; atk = 4; def = 1; spd = 1.8; level = 5;
    }
    const yaw = Math.random() * Math.PI * 2;
    model.root.position.set(opts.x, y + model.hover, opts.z);
    model.root.rotation.y = yaw;
    this.scene.add(model.root);
    const faction = opts.faction || (opts.type.startsWith('bandit_') ? 'bandit' : 'village');
    const m: Mob = {
      uid: opts.uid ? `n_${opts.uid}` : `n_${uid()}`, kind: 'npc', npcType: opts.type, name, level, hp, maxHp: hp, atk, def, spd, workSpeed: 1, elements: ['neutral'], traits: [],
      x: opts.x, y, z: opts.z, yaw, group: model.root, model, height: model.height, state: 'roam', stateTimer: 0, attackCd: Math.random() * 0.6, thinkTimer: Math.random() * 2,
      homeX: opts.x, homeZ: opts.z, targetX: opts.x, targetZ: opts.z, moveX: 0, moveZ: 0, aggro: false, aggroUntil: 0, boss, rarity: boss ? 3 : 0,
      jobOverride: 'auto', workStuck: 0, combatUntil: 0, knockX: 0, knockZ: 0, fuse: 0, blockCd: 0, alertedUntil: 0, raid: false, idleTimer: 0, splash: 0,
      faction, npcHome: opts.home, npcRole: opts.role || (ranged ? 'archer' : 'melee'), traderId: opts.traderId, villagePoiId: opts.villagePoiId, ranged, eventTag: opts.eventTag, scheduleSpot: opts.spot,
    };
    this.npcs.push(m);
    if (opts.type.startsWith('trader_') && opts.traderId) this.ensureTrader(opts.traderId, opts.type.slice(7) as TraderKind);
    return m;
  }

  private populateVillage(poi: POI): void {
    const st = villageStyle(poi.style);
    const px = Math.floor(poi.x), pz = Math.floor(poi.z), by = Math.floor(poi.y);
    const top = (dx: number, dz: number): number => this.world.floorBelow(px + dx + 0.5, pz + dz + 0.5, by + 2, 8) ?? by;
    const villagerNames = ['Mira', 'Tomas', 'Elowen', 'Bram', 'Sora', 'Piet', 'Nadia', 'Corin', 'Isla', 'Rook', 'Hana', 'Doran'];
    const add = (key: string, type: string, dx: number, dz: number, extra: Partial<{ name: string; traderId: string; role: string; spot: number }> = {}): void => {
      const full = `${poi.id}:${key}`;
      if (this.deadNpcs.has(full) || this.npcs.some(n => n.uid === `n_${full}`)) return;
      this.spawnNpc({ uid: full, type, x: px + dx + 0.5, z: pz + dz + 0.5, y: top(dx, dz), villagePoiId: poi.id, ...extra });
    };
    // primary specialist trader at the market stall, sometimes a second general merchant
    add('trader0', `trader_${st.trader}`, -3, 3, { traderId: `${poi.id}:t0`, role: 'trader', spot: 0 });
    const h = hashString(poi.id, 11);
    if (h > 0.4) add('trader1', h > 0.75 ? 'trader_general' : 'trader_mineral', -3, 4, { traderId: `${poi.id}:t1`, role: 'trader', spot: 1 });
    if (st.trader === 'advanced' || h > 0.8) add('trader2', 'trader_jeweler', -3, 5, { traderId: `${poi.id}:t2`, role: 'trader', spot: 2 });
    // guards patrol the plaza
    const guards = 2 + (h > 0.55 ? 1 : 0);
    for (let i = 0; i < guards; i++) { const a = (i / 3) * Math.PI * 2 + h * 3; add(`guard${i}`, 'guard', Math.round(Math.cos(a) * 6), Math.round(Math.sin(a) * 6), { role: 'guard', spot: i + 1 }); }
    // residents with jobs and daily routines
    const villagers = 4 + Math.floor(h * 3);
    const roles = ['farmer', 'worker', 'elder', 'farmer', 'worker', 'trader'];
    for (let i = 0; i < villagers; i++) {
      const a = (i / villagers) * Math.PI * 2 + 0.7;
      const r = 3 + (i % 3) * 1.6;
      add(`villager${i}`, 'villager', Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), { role: roles[i % roles.length], name: villagerNames[(i + Math.floor(h * 12)) % villagerNames.length], spot: i });
    }
  }

  private populateCamp(poi: POI): void {
    if (this.state.clearedCamps.includes(poi.id)) return;
    const strength = Math.max(1, this.state.campStrength[poi.id] || 1);
    const px = Math.floor(poi.x), pz = Math.floor(poi.z), by = Math.floor(poi.y);
    const top = (dx: number, dz: number): number => this.world.floorBelow(px + dx + 0.5, pz + dz + 0.5, by + 2, 8) ?? by;
    const bossCamp = hashString(poi.id, 4) > 0.6;
    const leaderType = strength >= 3 && bossCamp ? 'bandit_boss' : hashString(poi.id, 6) > 0.35 ? 'bandit_leader' : 'bandit_captain';
    const roster: [string, string, number, number, string][] = [
      ['leader', leaderType, 0, 2, 'leader'],
      ['b1', 'bandit_heavy', -3, 1, 'melee'], ['b2', 'bandit_archer', 3, 2, 'archer'], ['b3', 'bandit_raider', 2, -3, 'melee'],
      ['b4', 'bandit_scavenger', -2, -3, 'melee'], ['b5', strength >= 2 ? 'bandit_scout' : 'bandit_scavenger', 4, 0, 'melee'],
      ['b6', strength >= 3 ? 'bandit_captain' : 'bandit_raider', -4, 2, 'melee'],
    ];
    const count = Math.min(roster.length, 4 + strength);
    for (let i = 0; i < count; i++) {
      const [uidk, type, dx, dz, role] = roster[i];
      const full = `${poi.id}:${uidk}`;
      if (this.deadNpcs.has(full) || this.npcs.some(n => n.uid === `n_${full}`)) continue;
      this.spawnNpc({ uid: full, type, x: px + dx + 0.5, z: pz + dz + 0.5, y: top(dx, dz), faction: 'bandit', home: poi.id, role, villagePoiId: poi.id });
    }
  }

  private rollBanditType(x: number, z: number): string {
    let nearestVillage = 9999;
    for (const poi of this.world.pois) if (poi.kind === 'village' && poi.live) nearestVillage = Math.min(nearestVillage, Math.hypot(poi.x - x, poi.z - z));
    const danger = clamp((nearestVillage - 30) / 140, 0, 1) * 0.6 + clamp((this.dayNumber - 1) / 20, 0, 1) * 0.4;
    const r = Math.random();
    if (r < 0.05 + danger * 0.1) return Math.random() < 0.2 ? 'bandit_boss' : 'bandit_captain';
    if (r < 0.2 + danger * 0.2) return 'bandit_heavy';
    if (r < 0.38) return 'bandit_archer';
    if (r < 0.55) return 'bandit_scout';
    if (r < 0.8) return 'bandit_raider';
    return 'bandit_scavenger';
  }

  private spawnBanditGroup(dist: number, size: number, opts: { eventTag?: string; cx?: number; cz?: number; types?: string[]; home?: string } = {}): Mob[] {
    const p = this.state.player;
    if (!opts.eventTag) size = Math.max(1, Math.round(size * clamp(0.5 + sBanditAggroMul(this.state) * 0.5, 0.5, 2)));
    const out: Mob[] = [];
    for (let tries = 0; tries < 14; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const cx = clamp((opts.cx ?? p.x) + Math.cos(ang) * dist, 6, WORLD_SIZE - 7), cz = clamp((opts.cz ?? p.z) + Math.sin(ang) * dist, 6, WORLD_SIZE - 7);
      if (this.world.columnBiome(Math.floor(cx), Math.floor(cz)).id === 0) continue;
      // events (mine raids, village help) may deliberately spawn right at a base or settlement
      if (!opts.eventTag && this.baseNear(cx, cz, 4)) continue;
      for (let i = 0; i < size; i++) {
        const x = clamp(cx + (Math.random() - 0.5) * 5, 5, WORLD_SIZE - 6), z = clamp(cz + (Math.random() - 0.5) * 5, 5, WORLD_SIZE - 6);
        if (this.world.columnBiome(Math.floor(x), Math.floor(z)).id === 0) continue;
        const type = opts.types?.[i % opts.types.length] || this.rollBanditType(cx, cz);
        const m = this.spawnNpc({ type, x, z, faction: 'bandit', eventTag: opts.eventTag, home: opts.home, role: type === 'bandit_leader' || type === 'bandit_boss' ? 'leader' : 'melee' });
        if (m) out.push(m);
      }
      if (out.length) return out;
    }
    return out;
  }

  private updateNpcs(dt: number, now: number): void {
    const p = this.state.player;
    this.npcSpawnT -= dt;
    if (this.npcSpawnT <= 0) {
      this.npcSpawnT = 1.6;
      for (const poi of this.world.pois) {
        const d = Math.hypot(poi.x - p.x, poi.z - p.z);
        if (poi.kind === 'village' && poi.live) {
          if (d < 52 && !this.state.visitedVillages.includes(poi.id)) {
            this.state.visitedVillages.push(poi.id); this.state.stats.villagesFound++; this.unlock('village_found');
            this.addXp(30);
            this.ui.toast(`Discovered ${poi.name} — ${villageStyle(poi.style).label} settlement. Talk to villagers and trade with merchants!`, 'good');
            this.audio.levelUp();
          }
          if (d < 66) this.populateVillage(poi);
          if (d > 120) for (let i = this.npcs.length - 1; i >= 0; i--) { const n = this.npcs[i]; if (n.faction === 'village' && n.villagePoiId === poi.id) { this.removeMob(n); this.npcs.splice(i, 1); } }
        } else if (poi.kind === 'camp' && d < 70) this.populateCamp(poi);
      }
      // roaming bandit groups on roads and in the wilds
      const roamers = this.npcs.filter(n => n.faction === 'bandit' && !n.npcHome).length;
      const banditMul = sBanditAggroMul(this.state);
      const roamerCap = banditMul <= 0 ? 0 : Math.round(4 * clamp(banditMul, 0.5, 2));
      if (roamers < roamerCap && this.npcs.length < 30 && Math.random() < 0.45 * Math.min(2, banditMul)) this.spawnBanditGroup(26 + Math.random() * 12, 2 + Math.floor(Math.random() * 3));
    }
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (n.faction !== 'recruited' && ((d > 108 && !n.eventTag) || (n.eventTag && d > 150))) { this.removeMob(n); this.npcs.splice(i, 1); continue; }
      this.updateNpc(n, dt, now);
    }
  }

  private villageCenter(m: Mob): { x: number; z: number } {
    if (m.villagePoiId) {
      const poi = this.world.pois.find(q => q.id === m.villagePoiId);
      if (poi) return { x: poi.x, z: poi.z };
    }
    return { x: m.homeX, z: m.homeZ };
  }

  private npcArrow(m: Mob, dmg: number): void {
    const sx = m.x, sy = m.y + 1.5, sz = m.z;
    const dirX = -Math.sin(m.yaw), dirZ = -Math.cos(m.yaw);
    const mesh = buildToolMesh('arrows') || new THREE.Group();
    mesh.position.set(sx, sy, sz); this.scene.add(mesh);
    this.projectiles.push({ group: mesh, x: sx, y: sy, z: sz, vx: dirX * 20, vy: 2.0, vz: dirZ * 20, life: 3.2, kind: 'arrow', dmg, speed: 22, source: 'bandit', alive: true, age: 0, forPlayer: true });
    this.audio.shot();
  }

  private updateNpc(m: Mob, dt: number, now: number): void {
    if (m.faction === 'recruited') return; // recruited workers are driven by econ-runtime
    m.splash = 0;
    if (m.stateTimer > 0) m.stateTimer -= dt;
    if (m.attackCd > 0) m.attackCd -= dt;
    const p = this.state.player;
    const dP = Math.hypot(p.x - m.x, p.z - m.z);
    let mode = 'idle';
    if (m.faction === 'bandit') {
      const bt = (m.npcType || 'bandit_scavenger').replace('bandit_', '') as BanditType;
      const bd = BANDIT_DEFS[bt] || BANDIT_DEFS.scavenger;
      const neutral = !m.eventTag && (bt === 'scavenger' || bt === 'scout');
      const bAggroMul = sBanditAggroMul(this.state);
      if (!m.aggro && bAggroMul > 0 && dP < (neutral ? 4.5 : bd.hostileRange) * Math.min(2.2, bAggroMul) && Math.abs(m.y - p.y) < 4) { m.aggro = true; m.aggroUntil = now + 24; }
      if (m.aggro && now > m.aggroUntil) m.aggro = false;
      // pick an enemy: village guards, deployed Pals, aggressive wild Pals
      let enemy: Mob | null = null; let enemyD = 13;
      for (const o of this.npcs) {
        if (o.faction !== 'village') continue;
        const d = Math.hypot(o.x - m.x, o.z - m.z) - (o.npcRole === 'guard' ? 3 : 0);
        if (d < enemyD) { enemyD = d; enemy = o; }
      }
      for (const o of this.palMobs.values()) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < enemyD) { enemyD = d; enemy = o; } }
      for (const o of this.wildMobs) { if ((o.temper === 'peaceful' && !o.aggro) || o.boss) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < 9 && d < enemyD) { enemyD = d; enemy = o; } }
      const huntPlayer = (m.aggro && dP < 30) || (m.eventTag === 'village_help' && dP < 8);
      const raidMine = m.eventTag === 'mine_raid' || m.eventTag === 'siege' || m.eventTag === 'camp_revenge';
      if (raidMine && dP > 4) {
        const targetSt = this.nearestStructForRaid(m.x, m.z, 30);
        if (targetSt) {
          const dx = targetSt.data.x - m.x, dz = targetSt.data.z - m.z; const d = Math.hypot(dx, dz) || 1;
          if (d > 2.0) this.tryMobStep(m, targetSt.data.x, targetSt.data.z, m.spd, dt);
          else if (m.attackCd <= 0) { m.attackCd = 1.25; m.stateTimer = 0.32; this.damageStructure(targetSt, 7 + m.atk * 0.4); this.audio.hit(); }
          m.state = 'raid'; this.placeMobModel(m, dt, m.stateTimer > 0 ? 'attack' : 'idle'); return;
        }
      }
      if (huntPlayer && (!enemy || dP <= enemyD + 2)) {
        m.state = 'chase';
        if (m.ranged) {
          if (dP > 4.5) { if (dP > 15) this.tryMobStep(m, p.x, p.z, m.spd, dt); }
          else this.tryMobStep(m, m.x + (m.x - p.x), m.z + (m.z - p.z), m.spd, dt);
          if (dP < 24 && m.attackCd <= 0) { m.attackCd = 2.2; m.stateTimer = 0.3; m.yaw = Math.atan2(-(p.x - m.x), -(p.z - m.z)); this.npcArrow(m, m.atk * 0.8 * (0.5 + 0.5 * Math.min(2, sBanditAggroMul(this.state)))); }
        } else {
          if (dP > 2.0) { m.yaw = Math.atan2(-(p.x - m.x), -(p.z - m.z)); this.tryMobStep(m, p.x, p.z, m.spd * 1.05, dt); }
          else if (m.attackCd <= 0) { m.attackCd = 1.25; m.stateTimer = 0.32; this.hurtPlayer(Math.max(2, m.atk * 0.85 * (0.5 + 0.5 * Math.min(2, sBanditAggroMul(this.state)))), 'bandit'); }
        }
        mode = m.stateTimer > 0 ? 'attack' : 'idle';
      } else if (enemy) {
        m.state = 'fight';
        const ex = enemy.x, ez = enemy.z; const dx = ex - m.x, dz = ez - m.z; const d = Math.hypot(dx, dz) || 1;
        m.yaw = Math.atan2(-dx / d, -dz / d);
        if (m.ranged) {
          if (d > 16) this.tryMobStep(m, ex, ez, m.spd, dt);
          if (d < 20 && m.attackCd <= 0) { m.attackCd = 2.1; m.stateTimer = 0.3; this.spawnOrb(m.x, m.y + 1.4, m.z, enemy, '#ffb36b', m.atk * 0.8, 'bandit'); this.audio.shot(); }
        } else {
          if (d > 1.95) this.tryMobStep(m, ex, ez, m.spd, dt);
          else if (m.attackCd <= 0) { m.attackCd = 1.2; m.stateTimer = 0.32; this.damageMob(enemy, m.atk, 'bandit'); }
        }
        mode = m.stateTimer > 0 ? 'attack' : 'idle';
      } else {
        // patrol or wander around home / camp
        m.state = 'roam'; m.thinkTimer -= dt;
        const dT = Math.hypot(m.targetX - m.x, m.targetZ - m.z);
        if (m.thinkTimer <= 0 || dT < 0.7) {
          m.thinkTimer = 3 + Math.random() * 5;
          const hx = m.npcHome ? (this.world.pois.find(q => q.id === m.npcHome)?.x ?? m.homeX) : m.homeX;
          const hz = m.npcHome ? (this.world.pois.find(q => q.id === m.npcHome)?.z ?? m.homeZ) : m.homeZ;
          const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * (m.npcHome ? 7 : 12);
          m.targetX = clamp(hx + Math.cos(a) * r, 4, WORLD_SIZE - 5); m.targetZ = clamp(hz + Math.sin(a) * r, 4, WORLD_SIZE - 5);
        }
        if (dT > 0.8) this.tryMobStep(m, m.targetX, m.targetZ, m.spd * 0.42, dt);
      }
      this.placeMobModel(m, dt, mode);
      return;
    }
    // ---- villagers, traders and guards ----
    const isGuard = m.npcRole === 'guard';
    let threat: Mob | null = null; let td = 13;
    for (const b of this.npcs) { if (b.faction !== 'bandit') continue; const d = Math.hypot(b.x - m.x, b.z - m.z); if (d < td) { td = d; threat = b; } }
    for (const z of this.zombies) { if (z.hp <= 0) continue; const d = Math.hypot(z.x - m.x, z.z - m.z); if (d < Math.min(td, 10)) { td = d; threat = z; } }
    if (threat && isGuard) {
      const dx = threat.x - m.x, dz = threat.z - m.z; const d = Math.hypot(dx, dz) || 1;
      m.yaw = Math.atan2(-dx / d, -dz / d);
      if (td > 2.0) this.tryMobStep(m, threat.x, threat.z, m.spd, dt);
      else if (m.attackCd <= 0) { m.attackCd = 1.1; m.stateTimer = 0.3; this.damageMob(threat, m.atk, 'guard'); this.audio.hit(); }
      m.state = 'fight'; this.placeMobModel(m, dt, m.stateTimer > 0 ? 'attack' : 'idle'); return;
    }
    if (threat && !isGuard && td < 9) {
      const vc = this.villageCenter(m);
      const tx = m.x + (m.x - threat.x) + (vc.x - m.x) * 0.15, tz = m.z + (m.z - threat.z) + (vc.z - m.z) * 0.15;
      this.tryMobStep(m, clamp(tx, 3, WORLD_SIZE - 4), clamp(tz, 3, WORLD_SIZE - 4), m.spd * 1.9, dt);
      m.state = 'flee'; this.placeMobModel(m, dt, 'idle'); return;
    }
    if (m.eventTag) { m.state = 'idle'; this.placeMobModel(m, dt, 'idle'); return; }
    const hour = this.hour;
    const sleeping = hour >= 22 || hour < 6;
    if (sleeping && !isGuard) { m.state = 'sleep'; this.placeMobModel(m, dt, 'idle'); return; }
    const social = hour >= 19 && hour < 22;
    const vc = this.villageCenter(m);
    const spot = m.scheduleSpot ?? 0;
    let tx = m.homeX, tz = m.homeZ;
    if (social && !m.npcType?.startsWith('trader_') && !isGuard) { const a = spot * 1.3; tx = vc.x + Math.cos(a) * 2.5; tz = vc.z + Math.sin(a) * 2.5; }
    else if (isGuard) { const a = now * 0.1 + spot * 1.9; tx = vc.x + Math.cos(a) * 7; tz = vc.z + Math.sin(a) * 7; }
    else if (m.npcRole === 'farmer') { tx = vc.x + 12.5 + (spot % 3); tz = vc.z - 3.5 + (spot % 2); }
    else if (m.npcRole === 'worker') { tx = vc.x - 3 + (spot % 2) * 2; tz = vc.z - 3; }
    const dT = Math.hypot(tx - m.x, tz - m.z);
    if (dT > 0.9) { this.tryMobStep(m, tx, tz, m.spd * (social ? 0.8 : 0.95), dt); m.state = 'walk'; }
    else { m.state = m.npcRole === 'farmer' ? 'work' : m.npcType?.startsWith('trader_') ? 'trade' : 'idle'; if (m.state === 'work') mode = 'work'; }
    this.placeMobModel(m, dt, mode);
  }

  // ---- Dynamic world events --------------------------------------------------
  private nearestLiveVillage(x: number, z: number, maxD: number): POI | null {
    let best: POI | null = null; let bd = maxD;
    for (const poi of this.world.pois) {
      if (poi.kind !== 'village' || !poi.live) continue;
      const d = Math.hypot(poi.x - x, poi.z - z);
      if (d < bd) { bd = d; best = poi; }
    }
    return best;
  }
  private findEventSpot(cx: number, cz: number, minR: number, maxR: number): { x: number; z: number; y: number } | null {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, r = minR + Math.random() * (maxR - minR);
      const x = clamp(cx + Math.cos(a) * r, 6, WORLD_SIZE - 7), z = clamp(cz + Math.sin(a) * r, 6, WORLD_SIZE - 7);
      const bio = this.world.columnBiome(Math.floor(x), Math.floor(z));
      if (bio.id === 0 || bio.id === 1) continue;
      if (this.baseNear(x, z, 7)) continue;
      const y = this.surfaceSpawnPoint(x, z);
      if (y === null) continue;
      return { x, z, y };
    }
    return null;
  }
  private eventHostilesAlive(kind: WorldEventKind): number {
    let n = 0;
    for (const m of this.npcs) if (m.eventTag === kind && m.faction === 'bandit') n++;
    for (const m of this.zombies) if (m.eventTag === kind) n++;
    for (const m of this.wildMobs) if (m.eventTag === kind) n++;
    return n;
  }

  /** Starts a random world event (or a specific one when forced). Returns true when the event started. */
  startRandomEvent(forced?: WorldEventKind): boolean {
    if (this.event || !this.world || !this.state) return false;
    const p = this.state.player;
    const village = this.nearestLiveVillage(p.x, p.z, 190);
    const mines = [...this.structs.values()].filter(s => isMineType(s.data.type) && s.data.baseId).sort((a, b) => Math.hypot(a.data.x - p.x, a.data.z - p.z) - Math.hypot(b.data.x - p.x, b.data.z - p.z));
    const pool: WorldEventKind[] = ['merchant_caravan', 'bandit_caravan', 'pal_migration', 'storm_rare_pal', 'zombie_horde', 'alpha_ore'];
    if (village) pool.push('village_attack', 'village_help');
    if (mines.length) pool.push('mine_raid', 'mine_raid');
    EXR.eventPoolExtras(this, pool);
    const kind: WorldEventKind = forced || pool[Math.floor(Math.random() * pool.length)];
    const def = EVENT_DEFS[kind];
    // follow-up events: bandit revenge after cleared camps, and the Cinderpeak final boss
    if (kind === 'camp_revenge' || kind === 'cinder_colossus') return EXR.startExpansionEvent(this, kind);
    let total = 0; let reward = def.hostile; let ex = p.x, ez = p.z; let poiId: string | undefined; let baseId: string | undefined; let structureId: string | undefined;

    if (kind === 'merchant_caravan') {
      const spot = this.findEventSpot(p.x, p.z, 18, 26); if (!spot) return false;
      ex = spot.x; ez = spot.z;
      const ttype = ['trader_general', 'trader_advanced', 'trader_mineral', 'trader_pal_material', 'trader_wood'][Math.floor(Math.random() * 5)];
      const traderId = `evt_${kind}_${Math.floor(this.state.worldTime)}_${Math.floor(Math.random() * 1e6)}`;
      this.spawnNpc({ type: ttype, x: spot.x, z: spot.z, y: spot.y, traderId, role: 'trader', eventTag: kind });
      for (let i = 0; i < 2; i++) this.spawnNpc({ type: 'guard', x: spot.x + (i === 0 ? 1.6 : -1.6), z: spot.z + 1.2, y: spot.y, role: 'guard', eventTag: kind });
      reward = false;
    } else if (kind === 'bandit_caravan') {
      const spot = this.findEventSpot(p.x, p.z, 20, 28); if (!spot) return false;
      ex = spot.x; ez = spot.z;
      const types = ['bandit_scavenger', 'bandit_raider', 'bandit_archer', 'bandit_scavenger', 'bandit_scout'];
      const spawned = this.spawnBanditGroup(0, 4, { cx: spot.x, cz: spot.z, types, eventTag: kind });
      if (!spawned.length) return false;
      total = spawned.length;
    } else if (kind === 'village_attack' || kind === 'village_help') {
      if (!village) return false;
      ex = village.x; ez = village.z; poiId = village.id;
      if (kind === 'village_attack') {
        const poolS = PAL_SPECIES.filter(s => s.rarity >= 1 && s.elements.some(e => e !== 'grass' && e !== 'water'));
        for (let i = 0; i < 3; i++) {
          const sp = poolS[Math.floor(Math.random() * poolS.length)];
          const a = Math.random() * Math.PI * 2;
          const x = clamp(village.x + Math.cos(a) * (11 + Math.random() * 4), 6, WORLD_SIZE - 7), z = clamp(village.z + Math.sin(a) * (11 + Math.random() * 4), 6, WORLD_SIZE - 7);
          const m = this.spawnWildPal({ species: sp, x, z, level: 8 + this.dayNumber + Math.floor(Math.random() * 4), boss: i === 0 && this.dayNumber >= 3, temper: 'aggressive', eventTag: kind, quiet: true });
          if (m) { m.homeX = village.x; m.homeZ = village.z; total++; }
        }
        if (!total) return false;
      } else {
        const spawned = this.spawnBanditGroup(0, 4, { cx: village.x, cz: village.z, types: ['bandit_raider', 'bandit_raider', 'bandit_archer', 'bandit_captain'], eventTag: kind });
        if (!spawned.length) return false;
        total = spawned.length;
      }
    } else if (kind === 'mine_raid') {
      const mine = mines[0]; if (!mine) return false;
      ex = mine.data.x; ez = mine.data.z; baseId = mine.data.baseId; structureId = mine.data.id;
      const spawned = this.spawnBanditGroup(13, 4, { cx: mine.data.x, cz: mine.data.z, types: ['bandit_raider', 'bandit_heavy', 'bandit_archer', 'bandit_raider'], eventTag: kind });
      if (!spawned.length) return false;
      total = spawned.length;
    } else if (kind === 'pal_migration') {
      const dir = Math.random() * Math.PI * 2;
      const cx = clamp(p.x + Math.cos(dir) * 30, 10, WORLD_SIZE - 11), cz = clamp(p.z + Math.sin(dir) * 30, 10, WORLD_SIZE - 11);
      const bio = this.world.columnBiome(Math.floor(cx), Math.floor(cz));
      const sp = pickWildSpecies(bio.key, this.isNight, Math.random);
      if (!sp) return false;
      ex = cx; ez = cz;
      for (let i = 0; i < 7; i++) {
        const ox = Math.cos(dir + Math.PI / 2) * (i - 3) * 2.2 + (Math.random() - 0.5) * 1.5;
        const oz = Math.sin(dir + Math.PI / 2) * (i - 3) * 2.2 + (Math.random() - 0.5) * 1.5;
        const m = this.spawnWildPal({ species: sp, x: clamp(cx + ox, 6, WORLD_SIZE - 7), z: clamp(cz + oz, 6, WORLD_SIZE - 7), level: 3 + Math.floor(Math.random() * 6), temper: 'peaceful', eventTag: kind, quiet: true });
        if (m) { m.behavior = 'wander'; m.behaviorT = 90; m.targetX = clamp(cx + Math.cos(dir) * 30 + ox, 6, WORLD_SIZE - 7); m.targetZ = clamp(cz + Math.sin(dir) * 30 + oz, 6, WORLD_SIZE - 7); }
      }
      reward = false;
    } else if (kind === 'storm_rare_pal') {
      const spot = this.findEventSpot(p.x, p.z, 20, 28); if (!spot) return false;
      ex = spot.x; ez = spot.z;
      const rare = PAL_SPECIES.filter(s => s.rarity >= 2);
      const sp = rare[Math.floor(Math.random() * rare.length)];
      const m = this.spawnWildPal({ species: sp, x: spot.x, z: spot.z, level: 16 + Math.floor(this.dayNumber * 1.5), boss: sp.rarity >= 3, temper: 'aggressive', eventTag: kind, quiet: true });
      if (!m) return false;
      total = 1;
    } else if (kind === 'zombie_horde') {
      const anchor = village ? { x: village.x, z: village.z } : { x: p.x, z: p.z };
      ex = anchor.x; ez = anchor.z; poiId = village?.id;
      const types: ZombieType[] = ['standard', 'fast', 'standard', this.dayNumber >= 3 ? 'armored' : 'poison', 'standard', 'fast'];
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 6;
        const x = clamp(anchor.x + Math.cos(a) * r, 5, WORLD_SIZE - 6), z = clamp(anchor.z + Math.sin(a) * r, 5, WORLD_SIZE - 6);
        const top = this.surfaceSpawnPoint(x, z); if (top === null) continue;
        this.spawnZombieAt(types[i % types.length], x, z, top, { bonusLevel: 1, eventTag: kind, aggro: true });
        total++;
      }
      if (!total) return false;
    } else if (kind === 'alpha_ore') {
      for (let i = 0; i < 48; i++) {
        const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 26;
        const x = clamp(p.x + Math.cos(a) * r, 8, WORLD_SIZE - 9), z = clamp(p.z + Math.sin(a) * r, 8, WORLD_SIZE - 9);
        const dep = this.world.depositAt(x, z);
        if (!dep || dep.richness < 1.35) continue;
        const sp = PAL_SPECIES.filter(s => s.rarity >= 1)[Math.floor(Math.random() * PAL_SPECIES.filter(s => s.rarity >= 1).length)];
        if (this.surfaceSpawnPoint(x, z) === null) continue;
        // let the defended column's deposit kind guide the guardian's element
        const el: Element = dep.kind === 'coal' ? 'fire' : dep.kind === 'crystal' ? 'electric' : dep.kind === 'gold' ? 'earth' : 'earth';
        const biased = PAL_SPECIES.filter(s => s.rarity >= 1 && s.elements.includes(el));
        const chosen = biased.length ? biased[Math.floor(Math.random() * biased.length)] : sp;
        const m = this.spawnWildPal({ species: chosen, x, z, level: 14 + Math.floor(this.dayNumber * 2), boss: true, temper: 'aggressive', eventTag: kind, quiet: true });
        if (!m) continue;
        ex = x; ez = z; total = 1;
        this.ui.toast(`An Alpha ${chosen.name} guards a ${dep.kind} deposit (richness ${dep.richness.toFixed(1)}) nearby!`, 'info');
        break;
      }
      if (!total) return false;
    }

    this.event = { kind, title: def.title, desc: def.desc, x: ex, z: ez, endsAt: this.state.worldTime + def.duration, total, resolved: false, reward, poiId, baseId, structureId };
    this.eventT = 0.5;
    this.audio.raid();
    this.ui.toast(`EVENT · ${def.title}: ${def.desc}`, 'info');
    return true;
  }

  private endEvent(success: boolean): void {
    const ev = this.event;
    if (!ev) return;
    this.event = null;
    for (const arr of [this.npcs, this.zombies, this.wildMobs] as Mob[][]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const m = arr[i];
        if (m.eventTag === ev.kind) { this.removeMob(m); arr.splice(i, 1); }
      }
    }
    const def = EVENT_DEFS[ev.kind];
    if (success && ev.reward) {
      const gold = Math.round(def.rewardGold * EXR.goldMul(this));
      this.addGold(gold, true);
      this.addXp(def.rewardXp);
      this.state.stats.eventsDone++;
      this.unlock('event_done');
      this.ui.toast(`${ev.title} resolved! Reward: ${gold} gold.`, 'good');
      this.audio.levelUp();
    } else if (ev.reward) this.ui.toast(`${ev.title} ended. The threat moved on.`, 'info');
    else this.ui.toast(`${ev.title} has moved on.`, 'info');
    EXR.onEventEnd(this, ev, success);
    this.saveGame(false);
  }

  private updateEvents(dt: number): void {
    this.eventT -= dt;
    const ev = this.event;
    if (ev) {
      if (this.eventT <= 0) {
        this.eventT = 1;
        if (ev.total > 0 && !ev.resolved) {
          if (this.eventHostilesAlive(ev.kind) <= 0) ev.resolved = true;
        }
        // the event is cancelled when its protected mine is destroyed
        if (ev.kind === 'mine_raid' && ev.structureId && !this.structs.has(ev.structureId)) { this.endEvent(false); return; }
      }
      if (this.state.worldTime >= ev.endsAt || ev.resolved) this.endEvent(ev.resolved && ev.reward);
      return;
    }
    this.eventNextT -= dt;
    if (this.eventNextT <= 0) {
      this.eventNextT = 48 + Math.random() * 34;
      if (this.state.raid.active) return;
      this.startRandomEvent();
    }
  }

  /** Distant simulation: traders restock, bandit camps grow, everything persists while far away. */
  private updateDistant(dt: number): void {
    this.distantT -= dt;
    if (this.distantT > 0) return;
    this.distantT = 4;
    for (const id of Object.keys(this.state.traders)) this.refreshTrader(id, this.state.traders[id]);
    for (const poi of this.world.pois) {
      if (poi.kind !== 'camp') continue;
      if (this.state.clearedCamps.includes(poi.id)) { delete this.state.campStrength[poi.id]; continue; }
      const target = Math.min(4, 1 + Math.floor((this.dayNumber - 1) / 2));
      if (target > (this.state.campStrength[poi.id] || 1)) this.state.campStrength[poi.id] = target;
    }
    EXR.updateDistantExt(this);
    void dt;
  }

  // -------------------------------------------------------------------------
  // Objectives, UI action bridge and mobile controls
  // -------------------------------------------------------------------------
  checkObjective(): void {
    const u = (t: string) => this.state.craftingUnlocks.includes(t);
    const s = this.state.stats, inv = this.state.inv;
    const done = (i: number): boolean => {
      switch (i) {
        case 0: return s.woodGathered >= 6;
        case 1: return u('wooden_pickaxe') && u('wooden_axe');
        case 2: return s.blocksPlaced >= 8;
        case 3: return ['stone_pickaxe', 'stone_axe', 'stone_sword', 'stone_shovel'].some(u);
        case 4: return s.captures >= 1;
        case 5: return u('farm_plot') && (u('harvested_crop') || u('berries') || (inv.berries || 0) > 0);
        case 6: return u('palbox') && this.state.bases.length > 0;
        case 7: return u('deployed_worker') && u('pal_worked');
        case 8: return u('furnace') && u('smelted_ingot');
        case 9: return u('advanced_bench') && (u('iron_item') || Object.keys(inv).some(k => k.startsWith('iron_')));
        case 10: return s.deepest >= 30;
        case 11: return u('hatched');
        case 12: return u('defense_built');
        case 13: return s.deepest >= 90;
        case 14: return u('elemental_found');
        case 15: return u('legendary_caught') || s.bossesKilled > 0;
        case 16: return u('advanced_industry');
        case 17: return this.state.bases.some(b => b.level >= 5) && s.raidsSurvived >= 1;
        default: return false;
      }
    };
    let advanced = false;
    while (this.state.objectiveStage < OBJECTIVES.length && done(this.state.objectiveStage)) {
      this.state.objectiveStage++;
      const next = OBJECTIVES[this.state.objectiveStage];
      if (next) this.ui.toast(`Objective complete! Next: ${next.title}`, 'good');
      else this.ui.toast('All objectives complete! The Wildlands are yours to roam, build and master.', 'good');
      this.addXp(25 + this.state.objectiveStage * 5);
      advanced = true;
    }
    if (this.state.objectiveStage >= OBJECTIVES.length) this.unlock('objective_complete');
    if (advanced) { this.audio.craft(); this.ui.refreshIfOpen(); }
    if (this.world) {
      const p = this.state.player;
      const depth = Math.max(0, Math.round(this.world.surfaceHeight(Math.floor(p.x), Math.floor(p.z)) - p.y));
      if (this.underground || depth >= 10) this.tip('cave', 'Caves are dark. Place torches and carry food. Ore veins glow in the walls.');
      if (this.isNight) this.tip('night', 'Night is dangerous. Zombies spawn after 19:00. Light your base and keep a weapon ready.');
    }
  }

  /** One short first-time tip per topic. Uses the same on/off switch as the tutorial. */
  private tip(id: string, text: string): void {
    const st = this.state;
    if (!st || st.tutorialOff) return;
    if (!Array.isArray(st.seenTips)) st.seenTips = [];
    if (st.seenTips.includes(id)) return;
    st.seenTips.push(id);
    this.ui.toast(`Tip: ${text}`, 'info');
  }

  /** Run the guided button on the HUD objective card: open the right panel or show a short tip. */
  runObjectiveGuide(): void {
    const st = this.state;
    if (!st) return;
    const go = OBJECTIVES[st.objectiveStage]?.go;
    if (!go) return;
    this.audio.click();
    switch (go.action) {
      case 'help': this.ui.openPanel('help', { focus: '#help-quickstart' }); break;
      case 'craft': this.ui.openPanel('inventory', { tab: 'craft', station: 'all', focus: go.arg }); break;
      case 'build': this.ui.openPanel('build', { cat: go.arg || 'All' }); break;
      case 'pals': this.ui.openPanel('pals', { tab: go.arg || 'box' }); break;
      case 'paldex': this.ui.openPanel('paldex'); break;
      case 'tip': this.ui.toast(go.arg || '', 'info'); break;
    }
  }

  // -------------------------------------------------------------------------
  // Technology research, food spoilage, drinking, farming and mounts
  // -------------------------------------------------------------------------
  /** Applies a world preset to the current world (sliders reset to the preset values, preset becomes Custom when tweaked). */
  applyWorldPreset(key: WorldPresetKey): void {
    if (!this.state) return;
    this.state.settings.world = presetWorld(key, this.state.settings.world);
    const def = WORLD_PRESET_BY_KEY[key];
    this.audio.click();
    this.ui.toast(`World preset: ${def?.name || key}. ${def?.desc || ''}`, 'good');
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }
  private updateResearch(): void {
    const st = this.state;
    if (!st || !st.research) return;
    if (st.worldTime < st.research.endsAt) return;
    const tid = st.research.techId;
    st.research = null;
    const t = TECH_DEFS[tid];
    if (!t) return;
    if (!st.tech.includes(tid)) st.tech.push(tid);
    this.unlock(tid);
    this.audio.levelUp();
    const bits: string[] = [];
    if (t.unlocks.structures?.length) bits.push(`new structures: ${t.unlocks.structures.map(x => STRUCTURE_DEFS[x]?.name || x).join(', ')}`);
    if (t.unlocks.recipes?.length) bits.push(`${t.unlocks.recipes.length} new recipe${t.unlocks.recipes.length > 1 ? 's' : ''}`);
    this.ui.toast(`Technology unlocked: ${t.name}!${bits.length ? ' Unlocked ' + bits.join(' and ') + '.' : ' ' + t.desc}`, 'good');
    const p = this.state.player;
    this.burst(p.x, p.y + 1.4, p.z, '#8fe9ff', 14, 2.6, 0.6);
    this.saveGame(false);
    this.ui.refreshIfOpen();
  }
  startTechResearch(techId: string): void {
    const st = this.state, t = TECH_DEFS[techId];
    if (!st || !t) return;
    if (techUnlocked(st, techId)) { this.throttledToast(`${t.name} is already unlocked.`, 'techdone', 1400, 'info'); return; }
    if (st.research) { const cur = TECH_DEFS[st.research.techId]; this.throttledToast(`Research in progress: ${cur?.name || st.research.techId} (${Math.max(0, Math.ceil(st.research.endsAt - st.worldTime))}s left).`, 'techbusy', 1800, 'info'); return; }
    const missing = t.requires.filter(r => !techUnlocked(st, r));
    if (missing.length) { this.throttledToast(`Requires ${missing.map(r => TECH_DEFS[r]?.name || r).join(' and ')} first.`, 'techreq', 2000, 'error'); this.audio.error(); return; }
    if (st.techPoints < t.cost) { this.throttledToast(`Need ${t.cost} technology points (you have ${st.techPoints}). Level up, catch new species and hatch hybrids to earn more.`, 'techpts', 2200, 'error'); this.audio.error(); return; }
    if (!parseCost(t.materials, st.inv).ok) { this.throttledToast(`Missing research materials for ${t.name}.`, 'techmats', 2000, 'error'); this.audio.error(); return; }
    st.techPoints -= t.cost; payFromMap(t.materials, st.inv); this.syncHotbarEmpty();
    st.research = { techId, endsAt: st.worldTime + t.research };
    this.audio.craft();
    this.ui.toast(`Researching ${t.name}: ${t.cost} points spent, ready in ${t.research}s.`, 'good');
    this.ui.refreshIfOpen();
    this.saveGame(false);
  }
  /** Food spoilage: perishable foods decay per stack (Food Depletion setting, 0 = never spoils). */
  private updateSpoilage(): void {
    const st = this.state;
    if (!st) return;
    if (wsVal(st, 'foodSpoilage') <= 0) { if (Object.keys(st.foodTimers || {}).length) st.foodTimers = {}; return; }
    if (!st.foodTimers) st.foodTimers = {};
    const tick = (bag: Record<string, number>, timers: Record<string, number>, isBase: boolean): boolean => {
      let changed = false;
      for (const id of Object.keys(bag)) {
        if (!isPerishable(id) || (bag[id] || 0) <= 0) continue;
        const span = sPerishableLife(st, (PERISHABLE[id] || 600) * (isBase ? 2.2 : 1));
        const due = timers[id] ?? (timers[id] = st.worldTime + span);
        if (st.worldTime >= due) {
          bag[id] -= 1; changed = true;
          if (bag[id] <= 0) { delete bag[id]; delete timers[id]; }
          else timers[id] = st.worldTime + span;
        }
      }
      return changed;
    };
    let changed = tick(st.inv, st.foodTimers, false);
    for (const base of st.bases) changed = tick(base.stock, base.stockTimers || (base.stockTimers = {}), true) || changed;
    if (changed) {
      for (const id of Object.keys(st.inv)) if (!(id in (st.foodTimers || {}))) delete st.foodTimers[id];
      this.autoRefillHotbar('__spoil__');
      this.syncHotbarEmpty();
      this.ui.refreshIfOpen();
    }
  }
  tryDrinkWater(): void {
    const st = this.state, p = st.player;
    if (sThirstMul(st) <= 0) { this.throttledToast('Thirst is disabled in World Settings.', 'thirstoff', 1400, 'info'); return; }
    if (p.thirst >= 99.5) { this.throttledToast('You are not thirsty.', 'notthirsty', 1200, 'info'); return; }
    const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
    let found = false;
    outer: for (let dx = -2; dx <= 2 && !found; dx++) for (let dz = -2; dz <= 2 && !found; dz++) for (let dy = -1; dy <= 2; dy++) {
      if (this.world.getBlock(bx + dx, by + dy, bz + dz) === B.WATER) { found = true; break; }
    }
    if (!found) { this.throttledToast('No water nearby. Stand in or next to a river, lake or ocean and press E to drink.', 'nowater', 2000, 'info'); return; }
    p.thirst = Math.min(100, p.thirst + 40);
    this.audio.eat();
    this.burst(p.x, p.y + 1.2, p.z, '#6fd8ff', 6, 1.4, 0.45);
    this.ui.pickup('+40 Thirst');
    this.ui.refreshIfOpen();
  }
  private farmPlot(id: string): StructInst | null {
    const s = this.structs.get(id);
    return s && s.data.type === 'farm_plot' ? s : null;
  }
  private farmCropOf(s: StructInst) { return FARM_CROPS[Math.max(0, Math.min(FARM_CROPS.length - 1, s.data.crop || 0))]; }
  farmSelectCrop(id: string, cropIdx: number): void {
    const s = this.farmPlot(id); if (!s) return;
    if (s.data.planted !== false && (s.data.progress || 0) > 0.02 && (s.data.progress || 0) < 1) { this.throttledToast(`${this.farmCropOf(s).name} is still growing here. Harvest it first.`, 'farmbusy', 1800, 'info'); return; }
    const idx = Math.max(0, Math.min(FARM_CROPS.length - 1, Math.floor(cropIdx)));
    s.data.crop = idx; s.data.cropKey = FARM_CROPS[idx].key; s.data.progress = 0; s.data.planted = false;
    this.audio.click();
    this.ui.toast(`Farm plot set to ${FARM_CROPS[idx].name}. Press Plant to sow it (needs dirt/grass soil and water within 4 blocks).`, 'info');
    this.ui.refreshIfOpen();
  }
  farmPlant(id: string): void {
    const s = this.farmPlot(id); if (!s) return;
    if (s.data.planted !== false) { this.throttledToast('Something is already planted here.', 'farmplanted', 1400, 'info'); return; }
    if (!this.farmSoilOk(s)) { this.throttledToast('This plot has no dirt or grass soil nearby. Place it on dirt or grass.', 'farmsoil', 2000, 'error'); return; }
    const base = this.state.bases.find(b => b.id === s.data.baseId);
    const crop = this.farmCropOf(s);
    if ((this.state.inv.seeds || 0) > 0) this.removeItem('seeds', 1);
    else if (base && (base.stock.seeds || 0) > 0) { base.stock.seeds--; if (base.stock.seeds <= 0) delete base.stock.seeds; }
    else { this.throttledToast('No seeds. Craft seeds from berries or wheat in PACK → Crafting (Farming), or harvest crops for seeds.', 'farmseeds', 2400, 'info'); return; }
    s.data.planted = true; s.data.progress = 0;
    this.audio.place();
    this.ui.toast(`Planted ${crop.name}. It needs dirt/grass soil and water within 4 blocks, or rain, or a Watering Pal to tend it.`, 'good');
    this.ui.refreshIfOpen();
  }
  farmHarvest(id: string): void {
    const s = this.farmPlot(id); if (!s) return;
    if (s.data.planted === false) { this.throttledToast('Nothing is planted in this plot.', 'farmempty', 1400, 'info'); return; }
    const crop = this.farmCropOf(s);
    if ((s.data.progress || 0) < 1) { this.throttledToast(`${crop.name} is still growing (${Math.round((s.data.progress || 0) * 100)}%).`, 'farmripe', 1400, 'info'); return; }
    const cnt = Math.max(0, Math.round(crop.count * sYieldMul(this.state)));
    const base = this.state.bases.find(b => b.id === s.data.baseId);
    // harvest goes to your pack; anything the pack cannot carry goes to base storage
    const collect = (id: string, n: number): number => {
      if (n <= 0) return 0;
      const inBag = this.addItem(id, n, true);
      const left = n - inBag;
      let stored = 0;
      if (left > 0 && base) {
        stored = left; this.addStock(base, id, left);
        markPerishable(this.state, base.stock, id, base.stockTimers, this.state.worldTime);
      }
      return inBag + stored;
    };
    const got = collect(crop.item, cnt);
    const seedsGot = crop.seedBonus ? collect('seeds', crop.seedBonus) : 0;
    s.data.progress = 0; s.data.planted = false;
    this.audio.pickup();
    this.ui.pickup(`+${got} ${crop.name}${seedsGot ? ` · +${seedsGot} seeds` : ''}`);
    if (got + seedsGot > 0) this.addXp(4);
    this.unlock('harvested_crop');
    this.ui.refreshIfOpen();
  }
  // ---- mounts ------------------------------------------------------------
  private waterSurfaceAt(x: number, z: number, y0: number): number | null {
    const xi = Math.floor(x), zi = Math.floor(z);
    for (let y = Math.min(WORLD_HEIGHT - 3, Math.floor(y0 + 2)); y >= Math.max(1, Math.floor(y0 - 7)); y--) {
      if (this.world.getBlock(xi, y, zi) === B.WATER) {
        let top = y;
        while (top < WORLD_HEIGHT - 2 && this.world.getBlock(xi, top + 1, zi) === B.WATER) top++;
        return top + 0.92;
      }
    }
    return null;
  }
  playerInWater(): boolean {
    const p = this.state.player;
    return this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.15), Math.floor(p.z)) === B.WATER
      || this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.9), Math.floor(p.z)) === B.WATER;
  }
  companionPal(): PalInstance | null {
    return this.state ? (this.state.pals.find(p => p.location === 'companion') || null) : null;
  }
  bestSaddleFor(sp: PalSpecies, kind: MountKind): SaddleDef | null {
    if (!sp.mounts.includes(kind)) return null;
    let best: SaddleDef | null = null;
    for (const sd of SADDLES) {
      if ((this.state.inv[sd.item] || 0) <= 0) continue;
      if (!saddleFits(sp, sd, kind)) continue;
      if (!best || sd.tier > best.tier) best = sd;
    }
    return best;
  }
  toggleMount(): void {
    if (this.mode !== 'playing' || this.ui.modalOpen || !this.state) return;
    if (this.mount) { this.dismount(); return; }
    const pal = this.companionPal();
    if (!pal) { this.throttledToast('No companion Pal. Deploy one from Pals → Palbox (Companion button), then ride with F.', 'mountnone', 2200, 'info'); return; }
    this.mountPal(pal.uid, 'auto');
  }
  mountPal(uidArg: string, kindArg = 'auto'): void {
    if (this.mode !== 'playing' || this.ui.modalOpen || !this.state) return;
    const p = this.state.player;
    if (this.mount) this.dismount();
    const pal = this.state.pals.find(x => x.uid === uidArg);
    if (!pal) return;
    const sp = PAL_BY_ID[pal.speciesId];
    if (!sp) return;
    if (pal.location !== 'companion') { this.throttledToast('Make this Pal your companion first (Companion button in Pals), then ride it.', 'mountcomp', 2200, 'info'); return; }
    const mob = this.palMobs.get(pal.uid);
    if (!mob || mob.hp <= 0) { this.throttledToast('Your companion is not ready to ride.', 'mountnotready', 1600, 'info'); return; }
    const kinds: MountKind[] = sp.mounts?.length ? [...sp.mounts] : [];
    if (!kinds.length) { this.throttledToast(`${sp.name} is not a mount.`, 'nomount', 1600, 'info'); return; }
    let want: MountKind | undefined = kindArg === 'land' || kindArg === 'water' || kindArg === 'flying' ? kindArg as MountKind : undefined;
    if (!want) {
      if (this.playerInWater() && kinds.includes('water')) want = 'water';
      else if (kinds.includes('land')) want = 'land';
      else if (kinds.includes('flying')) want = 'flying';
      else want = kinds[0];
    }
    if (!kinds.includes(want)) { this.throttledToast(`${sp.name} cannot be used as a ${want} mount. It can ride as: ${kinds.join(', ')}.`, 'nomountkind', 2200, 'error'); return; }
    const sd = this.bestSaddleFor(sp, want);
    if (!sd) {
      const req = SADDLES.filter(s => saddleFits(sp, s, want));
      this.throttledToast(`${sp.name} needs a compatible saddle in your pack: ${req.map(r => r.name).join(' or ') || 'none'}. Craft one at the Pal Gear Workbench and research its technology first.`, 'nosaddle', 2800, 'info');
      return;
    }
    const maxStamina = Math.round((100 + (pal.level - 1) * 1.5) * (0.9 + sp.base.spd * 0.05));
    this.mount = { palUid: pal.uid, kind: want, saddle: sd.item, speed: sd.speed, stamina: 100, maxStamina, flying: false, grounded: true, vy: 0, name: this.palDisplayName(pal), modelH: mob.height || 1.4 };
    this.dodgeT = 0; this.mining.progress = 0; this.mining.key = ''; this.jumpQueued = false;
    this.audio.palCry(sp.elements[0]);
    this.burst(mob.x, mob.y + 1, mob.z, '#ffd86a', 10, 2.2, 0.5);
    const ctl = want === 'flying' ? 'Space: take off / climb · Q: descend / land · Shift: sprint flight · ' : want === 'water' ? 'Move into water to swim · Shift: fast swim · Space: jump · ' : 'Space: jump · Shift: sprint · ';
    this.ui.toast(`Riding ${this.palDisplayName(pal)} · ${want} mount · ${sd.name}. ${ctl}${this.isTouch ? 'RIDE button' : 'F'}: dismount.`, 'good');
    this.ui.refreshIfOpen();
  }
  dismount(): void {
    if (!this.mount || !this.state) return;
    const mt = this.mount, p = this.state.player, m = this.palMobs.get(mt.palUid);
    this.mount = null; this.jumpQueued = false; this.keys.delete('TouchClimb'); this.keys.delete('TouchDescend');
    if (m) {
      const surf = this.waterSurfaceAt(m.x, m.z, m.y);
      const gy = mt.kind === 'water' && surf !== null && surf < m.y + 2
        ? surf
        : (this.world.floorBelow(m.x, m.z, m.y + 1.2, 90) ?? this.world.topSolidY(m.x, m.z, WORLD_HEIGHT - 3));
      p.x = clamp(m.x, 2.2, WORLD_SIZE - 2.2); p.z = clamp(m.z, 2.2, WORLD_SIZE - 2.2); p.y = Math.max(0.2, gy);
      for (const [ox, oz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) {
        const tx = clamp(m.x + ox, 2.2, WORLD_SIZE - 2.2), tz = clamp(m.z + oz, 2.2, WORLD_SIZE - 2.2);
        const ty = this.world.floorBelow(tx, tz, m.y + 1.2, 90);
        // only step onto nearby same-level ground (never down to an ocean floor from a water mount)
        if (ty !== null && Math.abs(ty - gy) <= 1.6 && !this.canCollide(tx, ty, tz) && !this.canCollide(tx, ty + 1, tz)) { p.x = tx; p.z = tz; p.y = ty; break; }
      }
      this.playerVel.set(0, 0, 0); this.onGround = true;
      m.x = p.x; m.z = p.z; m.y = p.y;
    }
    this.audio.click();
    this.ui.toast('Dismounted.', 'info');
  }
  /** Ridden companion movement: land running/jumping, water swimming on the surface, flying with takeoff, climb/descend and landing. */
  private updateMount(dt: number): void {
    const p = this.state.player, st = this.state, mt = this.mount;
    if (!mt) return;
    const t = performance.now() / 1000;
    const pal = st.pals.find(x => x.uid === mt.palUid);
    const m = this.palMobs.get(mt.palUid);
    if (!pal || !m || m.hp <= 0 || pal.location !== 'companion') { this.mount = null; return; }
    let ix = this.joy.x, iz = this.joy.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fwdX = -Math.sin(p.camYaw), fwdZ = -Math.cos(p.camYaw), rightX = Math.cos(p.camYaw), rightZ = -Math.sin(p.camYaw);
    let mx = fwdX * iz + rightX * ix, mz = fwdZ * iz + rightZ * ix; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const moving = il > 0.05;
    const jumpHeld = this.keys.has('Space') || this.keys.has('Jump') || this.keys.has('TouchClimb');
    const sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Sprint');
    const spDrain = sPalStaminaDrain(st), spRegen = sPalStaminaRegen(st);
    const hasStam = mt.stamina > 0.5 || spDrain <= 0;
    const canSprint = sprintHeld && moving && hasStam;
    const speedFactor = clamp(0.85 + (m.spd || 3) * 0.075, 0.9, 1.45);
    const speed = 8.4 * mt.speed * (canSprint ? 1.5 : 1) * speedFactor;
    let moved = false, mode: 'idle' | 'swim' | 'fly' = 'idle', movingAmp = 0;
    const tryLandStep = (dx: number, dz: number): boolean => {
      const nx = clamp(m.x + dx, 2.5, WORLD_SIZE - 2.5), nz = clamp(m.z + dz, 2.5, WORLD_SIZE - 2.5);
      if (!this.canCollide(nx, m.y, nz)) {
        const floor = this.world.floorBelow(nx, nz, m.y + 1.25, 4);
        if (floor !== null && floor <= m.y + 1.05) {
          m.x = nx; m.z = nz;
          if (floor >= m.y) m.y = floor;
          return true;
        }
        if (!mt.grounded) return false;
        m.x = nx; m.z = nz; return true;
      }
      // step up one block automatically (climbing mount)
      if (mt.grounded && !this.canCollide(nx, m.y + 1.04, nz) && !this.canCollide(m.x, m.y + 1.04, m.z)) {
        m.x = nx; m.z = nz; m.y += 1.04; return true;
      }
      return false;
    };
    if (mt.kind === 'flying' && mt.flying) {
      // ---- flying mount: real 3D flight ----
      const ascend = jumpHeld && hasStam;
      const descend = this.keys.has('KeyQ') || this.keys.has('TouchDescend');
      const vy = ascend ? 5.8 : descend ? -5.8 : (hasStam ? -0.35 : -3.2);
      const hsp = speed * 1.12;
      const nx = clamp(m.x + mx * hsp * dt, 2.5, WORLD_SIZE - 2.5), nz = clamp(m.z + mz * hsp * dt, 2.5, WORLD_SIZE - 2.5);
      const ny = Math.min(WORLD_HEIGHT - 4, m.y + vy * dt);
      if (!this.canCollide(nx, ny, nz) && !this.canCollide(nx, ny + 1.3, nz) && ny > 1) {
        m.x = nx; m.y = ny; m.z = nz;
      } else if (vy < 0) {
        const floor = this.world.floorBelow(m.x, m.z, m.y + 0.3, 5);
        if (floor !== null && m.y - floor <= 0.7) {
          m.y = floor; mt.flying = false; mt.grounded = true; mt.vy = 0;
          this.audio.place(); this.throttledToast(`Landed with ${mt.name}.`, 'landed', 1200, 'info');
        }
      }
      mode = 'fly'; movingAmp = 1.1;
      // flight stamina: sprint flight costs the most, climbing costs some, gliding costs a little
      if (canSprint) mt.stamina = Math.max(0, mt.stamina - dt * 9.5 * spDrain);
      else if (ascend) mt.stamina = Math.max(0, mt.stamina - dt * 2.4 * spDrain);
      else if (vy < 0) mt.stamina = Math.max(0, mt.stamina - dt * 0.8 * spDrain);
    } else {
      const surf = mt.kind === 'water' ? this.waterSurfaceAt(m.x, m.z, m.y) : null;
      if (mt.kind === 'water' && surf !== null && surf > m.y - 1.2) {
        // ---- water mount: swim on the surface ----
        m.y += (surf - m.y) * Math.min(1, dt * 6);
        if (moving) {
          const wSp = speed * (canSprint ? 1.25 : 0.95);
          const nx = clamp(m.x + mx * wSp * dt, 2.5, WORLD_SIZE - 2.5), nz = clamp(m.z + mz * wSp * dt, 2.5, WORLD_SIZE - 2.5);
          if (this.waterSurfaceAt(nx, nz, m.y) !== null) { m.x = nx; m.z = nz; moved = true; }
          else if (!this.canCollide(nx, m.y + 0.3, nz) && !this.canCollide(nx, m.y + 1.2, nz)) {
            m.x = nx; m.z = nz; moved = true;
            const fl = this.world.floorBelow(nx, nz, m.y + 1.6, 3); if (fl !== null) m.y = fl;
          }
          if (moved) mt.stamina = Math.max(0, mt.stamina - dt * 2.6 * spDrain);
        }
        mt.grounded = false; mt.vy = 0; mode = 'swim'; movingAmp = moving ? 0.85 : 0.25;
        if (!moving) mt.stamina = Math.min(mt.maxStamina, mt.stamina + dt * 9 * spRegen);
      } else {
        // ---- land movement (flying mounts also walk on the ground) ----
        if (mt.kind === 'flying' && mt.grounded && this.jumpQueued && hasStam) {
          mt.flying = true; mt.grounded = false; mt.vy = 0; m.y += 0.9; this.jumpQueued = false;
          mt.stamina = Math.max(0, mt.stamina - 4 * spDrain);
          this.burst(m.x, m.y + 0.4, m.z, '#bfe9ff', 10, 2.2, 0.5);
          this.audio.palCry(m.elements[0]);
          this.ui.toast(`${mt.name} takes off! Space: climb · Q: descend / land · Shift: sprint flight${this.isTouch ? ' · RIDE: dismount' : ''}.`, 'info');
        } else if (mt.kind !== 'flying' && mt.grounded && this.jumpQueued) {
          this.jumpQueued = false;
          mt.vy = 7.4; mt.grounded = false; mt.stamina = Math.max(0, mt.stamina - 4 * spDrain);
        }
        if (!mt.flying) {
          const landSpeed = speed * (mt.kind === 'water' ? 0.62 : 1);
          if (moving && tryLandStep(mx * landSpeed * dt, mz * landSpeed * dt)) moved = true;
          if (!mt.grounded) {
            mt.vy -= 24 * dt;
            const ny = m.y + mt.vy * dt;
            if (!this.canCollide(m.x, ny, m.z)) m.y = ny;
            else if (mt.vy <= 0) { m.y = Math.floor(ny) + 1; mt.grounded = true; mt.vy = 0; }
            else mt.vy = 0;
          } else {
            const floor = this.world.floorBelow(m.x, m.z, m.y + 1.1, 3);
            if (floor !== null) m.y = floor; else { mt.grounded = false; mt.vy = 0; }
          }
          if (!mt.grounded) mt.stamina = Math.max(0, mt.stamina - dt * 7 * spDrain);
          else if (moving && canSprint) mt.stamina = Math.max(0, mt.stamina - dt * 5.2 * spDrain);
          else mt.stamina = Math.min(mt.maxStamina, mt.stamina + dt * (moving ? 6 : 11) * spRegen);
          movingAmp = moving ? (canSprint ? 1.25 : 0.95) : 0;
        }
      }
    }
    this.jumpQueued = false;
    if (moved && moving) {
      const targetYaw = Math.atan2(-mx, -mz);
      let diff = targetYaw - m.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * Math.min(1, dt * 9);
    }
    m.x = clamp(m.x, 2.5, WORLD_SIZE - 2.5); m.z = clamp(m.z, 2.5, WORLD_SIZE - 2.5); m.y = clamp(m.y, 1, WORLD_HEIGHT - 2);
    mt.stamina = clamp(mt.stamina, 0, mt.maxStamina);
    // rider follows the mount
    p.x = m.x; p.z = m.z; p.y = m.y;
    const flyLift = mode === 'fly' ? 0.35 : 0;
    const swimDrop = mode === 'swim' ? 0.25 : 0;
    m.group.position.set(m.x, m.y + m.model.hover + flyLift - swimDrop, m.z);
    m.group.rotation.y = m.yaw;
    animateCreature(m.model, t, movingAmp, mode === 'fly' ? 'fly' : mode === 'swim' ? 'swim' : 'idle', dt);
    const pm = this.playerModel;
    pm.root.position.set(p.x, m.y + mt.modelH * 0.74 + flyLift - swimDrop + 0.15, p.z);
    pm.root.rotation.y = p.yaw;
    animateCreature(pm, t, movingAmp * 0.35, 'idle', dt);
    this.onGround = mt.kind === 'flying' ? !mt.flying : mt.grounded;
    const mid = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z));
    if (mid === B.LAVA) { this.lavaT -= dt; if (this.lavaT <= 0) { this.lavaT = 0.65; this.hurtPlayer(9, 'lava'); } }
    this.updateHeldTool();
  }

  /** Every button and list action in the interface goes through this method. */
  onUiAction(action: string, arg = ''): void {
    if (!this.state) return;
    if (ECON.econUiAction(this, action, arg)) return;
    if (EXR.expansionUiAction(this, action, arg)) return;
    switch (action) {
      case 'craft': this.startCraft(arg); break;
      case 'use': this.useItem(arg); break;
      case 'equip': this.equipArmor(arg); break;
      case 'select': this.selectInventoryItem(arg); this.ui.refreshIfOpen(); break;
      case 'hotbar': this.selectHotbar(Number(arg)); this.ui.refreshIfOpen(); break;
      case 'trash': { const [item, n] = arg.split('|'); if (item) this.trashItem(item, !n || n === 'all' ? (this.state.inv[item] || 1) : Number(n)); break; }
      case 'drop': { const [item, n] = arg.split('|'); if (item) this.dropItem(item, !n || n === 'all' ? (this.state.inv[item] || 1) : Number(n)); break; }
      case 'repair': this.repairItem(arg); break;
      case 'tool_upgrade': this.upgradeTool(arg); break;
      case 'tool_salvage': this.salvageTool(arg); break;
      case 'objective_go': this.runObjectiveGuide(); break;
      case 'bag_upgrade': this.upgradeBag(); break;
      case 'bag_deposit': this.depositToNearbyChest(arg); break;
      case 'chest_store': { const [cid, item, n] = arg.split('|'); if (cid && item) this.chestDeposit(cid, item, !n || n === 'all' ? (this.state.inv[item] || 0) : Number(n)); break; }
      case 'chest_store_materials': this.chestDepositMaterials(arg); break;
      case 'chest_take': { const [cid, item] = arg.split('|'); if (cid && item) this.chestWithdraw(cid, item); break; }
      case 'chest_take_all': this.chestWithdraw(arg, '', true); break;
      case 'loot_take': { const i = arg.indexOf('|'); if (i > 0) this.takeLoot(this.ui.lootSource, arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'loot_take_all': this.takeLoot(this.ui.lootSource, arg, '', true); break;
      case 'hotbar_set': { const [slot, item] = arg.split('|'); this.hotbarSet(Number(slot), item); break; }
      case 'hotbar_swap': { const [a, b] = arg.split('|'); this.hotbarSwap(Number(a), Number(b)); break; }
      case 'bag_move': { const [a, b] = arg.split('|'); this.bagMove(a, b); break; }
      case 'deathbag': {
        this.state.settings.deathBag = !this.state.settings.deathBag;
        this.ui.toast(this.state.settings.deathBag ? 'Death bag ON (hard mode): on death, half of each pack stack drops in a death bag you can recover.' : 'Death bag OFF: respawning keeps your whole pack.', 'info');
        this.ui.refreshIfOpen();
        break;
      }
      case 'build_pick': {
        const i = arg.indexOf(':');
        const kind = arg.slice(0, i) as 'block' | 'structure', id = arg.slice(i + 1);
        const entry = BUILD_ENTRIES.find(e => e.kind === kind && e.id === id);
        if (!entry) return;
        if (!this.canAffordBuild(entry.cost)) { this.throttledToast(`Missing materials for ${entry.name}.`, 'buildcost'); this.audio.error(); return; }
        this.ui.closePanel();
        this.startPlacing(kind, id);
        break;
      }
      case 'upgrade_base': this.upgradeBase(arg); break;
      case 'piece_move': this.startMovingStructure(arg); break;
      case 'pal_electrify': this.electrifyPal(arg); break;
      case 'palace': this.grantPalace(); break;
      case 'deploy_base': { const i = arg.indexOf('|'); this.deployPal(arg.slice(0, i), 'base', arg.slice(i + 1)); break; }
      case 'deploy_companion': this.deployPal(arg, 'companion'); break;
      case 'box_pal': this.boxPal(arg); break;
      case 'set_job': { const i = arg.indexOf('|'); this.setPalJob(arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'rename_pal': { const i = arg.indexOf('|'); if (i > 0) this.renamePal(arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'heal_pal': this.healPal(arg); break;
      case 'withdraw': { const i = arg.indexOf('|'); this.withdrawStock(arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'breed': { const [baseId, a, b] = arg.split('|'); this.startBreed(baseId, a, b); break; }
      case 'hatch': { const [baseId, eggId] = arg.split('|'); this.hatchEgg(baseId, eggId); break; }
      case 'breed_assign': { const [sid, a, b] = arg.split('|'); this.assignBreeding(sid, a || '', b || ''); break; }
      case 'tech_start': this.startTechResearch(arg); break;
      case 'mount_toggle': this.toggleMount(); break;
      case 'mount_pal': { const [uidA, kind] = arg.split('|'); this.mountPal(uidA, kind || 'auto'); break; }
      case 'dismount': this.dismount(); break;
      case 'mount_saddle': {
        const [item, n] = arg.split('|');
        if (item && (this.state.inv[item] || 0) > 0) this.removeItem(item, Math.min(this.state.inv[item], Number(n) || 1));
        break;
      }
      case 'farm_crop': { const [sid, idx] = arg.split('|'); this.farmSelectCrop(sid, Number(idx)); break; }
      case 'farm_plant': this.farmPlant(arg); break;
      case 'farm_harvest': this.farmHarvest(arg); break;
      case 'drink': this.tryDrinkWater(); break;
      case 'world_preset': this.applyWorldPreset(arg as WorldPresetKey); break;
      case 'world_slider': {
        const i = arg.indexOf('|');
        if (i > 0) {
          const k = arg.slice(0, i) as WorldSettingKey, v = Number(arg.slice(i + 1));
          if (Number.isFinite(v)) { setWsVal(this.state, k, v); this.saveGame(false); }
        }
        break;
      }
      case 'trade_buy': { const i = arg.lastIndexOf('|'); if (i > 0) this.tradeBuy(arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'trade_sell': { const [traderId, item, n] = arg.split('|'); if (traderId && item) this.tradeSell(traderId, item, n || '1'); break; }
      case 'upgrade_mine': this.upgradeMine(arg); break;
      case 'assign_mine': { const i = arg.indexOf('|'); if (i > 0) this.assignPalToMine(arg.slice(0, i), arg.slice(i + 1)); break; }
      case 'unassign_mine': this.setPalJob(arg, 'auto'); break;
      case 'save': this.saveGame(true); break;
      case 'quit': this.quitToTitle(); break;
      case 'resume': case 'close': this.ui.closePanel(); break;
      case 'quality': {
        if (!(arg in QUALITY_SETTINGS)) return;
        this.state.settings.quality = arg as Quality;
        this.applySettings();
        this.audio.click();
        this.ui.toast(`Graphics quality: ${arg}.`, 'info');
        this.ui.refreshIfOpen();
        break;
      }
      case 'sound':
        this.state.settings.sound = !this.state.settings.sound;
        this.applySettings();
        this.ui.toast(`Sound ${this.state.settings.sound ? 'on' : 'off'}.`, 'info');
        this.ui.refreshIfOpen();
        break;
      case 'sensitivity': {
        const n = Number(arg);
        if (Number.isFinite(n)) this.state.settings.sensitivity = clamp(n, 0.3, 3);
        break;
      }
      case 'invertY': this.state.settings.invertY = !this.state.settings.invertY; this.ui.refreshIfOpen(); break;
      default: break;
    }
  }

  /** Called by the touch controls when a look swipe starts or ends. */
  setTouchLook(active: boolean): void {
    if (this.touchLookActive === active) return;
    this.touchLookActive = active;
    if (active) { this.mineSnapSuppressed = true; this.lockedTarget = null; this.lockedUntil = 0; }
    else if (this.mineSnapSuppressed) this.mineSnapResumeAt = performance.now() + 220;
  }

  /** Current phone touch-button labels and visibility. Buttons that do nothing now are hidden. */
  touchUiState(): { showInteract: boolean; interactLabel: string; showUse: boolean; useLabel: string; showPlace: boolean; showBall: boolean; showRide: boolean; rideLabel: string; showDown: boolean } {
    const off = { showInteract: false, interactLabel: '', showUse: false, useLabel: 'USE', showPlace: false, showBall: false, showRide: false, rideLabel: 'RIDE', showDown: false };
    if (!this.state || !this.world || this.mode !== 'playing') return off;
    const out = { ...off };
    const placing = !!this.placing;
    const active = this.activeItem();
    const adef = active ? ITEMS[active] : undefined;
    // Context button (E): one label that changes with what you stand near.
    if (placing) {
      out.showUse = true; out.useLabel = 'ROTATE';
      out.showPlace = true;
    } else {
      const nearDungeon = this.world.pois.some(q => q.kind === 'dungeon' && Math.hypot(q.x - this.state.player.x, q.z - this.state.player.z) < 5.5 && Math.abs(q.y - this.state.player.y) < 7);
      if (this.nearestLoot) { out.showInteract = true; out.interactLabel = 'LOOT'; }
      else if (this.nearestNpc) { out.showInteract = true; out.interactLabel = 'TALK'; }
      else if (nearDungeon) { out.showInteract = true; out.interactLabel = 'ENTER'; }
      else if (this.nearestStruct) {
        const verb = this.promptVerb(this.nearestStruct.data.type) || '';
        const short: Record<string, string> = { Open: 'OPEN', Search: 'SEARCH', Inspect: 'MINES', Market: 'MARKET', 'Trade routes': 'ROUTES', Manage: 'MANAGE', 'Rest in': 'REST', Tend: 'FARM', 'Craft at': 'CRAFT', Enter: 'ENTER', 'Manage breeding at': 'BREED', 'Load battery': 'LOAD', 'Electrify Pals': 'CHARGE' };
        if (verb) { out.showInteract = true; out.interactLabel = short[verb] || 'USE'; }
      } else if (sThirstMul(this.state) > 0 && this.state.player.thirst < 99.5 && this.waterNearby()) {
        out.showInteract = true; out.interactLabel = 'DRINK';
      }
      if (adef?.food || adef?.armor || active === 'recruit_net' || active === 'master_net' || (active && active.startsWith('jewel_'))) {
        out.showUse = true; out.useLabel = adef?.food ? 'EAT' : 'USE';
      }
      if (adef?.placeBlock !== undefined) out.showPlace = true;
    }
    out.showBall = Object.entries(this.state.inv).some(([id, n]) => (n || 0) > 0 && (ITEMS[id]?.sphere || id === 'recruit_net' || id === 'master_net'));
    if (this.mount) { out.showRide = true; out.rideLabel = 'OFF'; }
    else if (this.canRideNow()) { out.showRide = true; out.rideLabel = 'RIDE'; }
    out.showDown = !!(this.mount && this.mount.kind === 'flying' && this.mount.flying);
    return out;
  }

  private waterNearby(): boolean {
    const p = this.state.player;
    const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 2; dy++) {
      if (this.world.getBlock(bx + dx, by + dy, bz + dz) === B.WATER) return true;
    }
    return false;
  }

  /** True when the companion Pal can be ridden now (it is a mount and a compatible saddle is in the pack). */
  private canRideNow(): boolean {
    for (const pal of this.state.pals) {
      if (pal.location !== 'companion') continue;
      const sp = PAL_BY_ID[pal.speciesId];
      if (!sp || !(sp.mounts || []).length) continue;
      if (sp.mounts.some(k => !!this.bestSaddleFor(sp, k))) return true;
    }
    return false;
  }

  /** Touch buttons and joystick call this. Buttons that hold an input need a matching *_end call. */
  mobileAction(action: string): void {
    if (this.mode !== 'playing') return;
    const open = this.ui.modalOpen;
    switch (action) {
      case 'jump':
        if (!open) {
          if (this.mount && this.mount.kind === 'flying' && this.mount.flying) { if (this.keys.has('TouchClimb')) this.keys.delete('TouchClimb'); else this.keys.add('TouchClimb'); }
          else { this.keys.add('TouchJump'); this.jumpQueued = true; }
        }
        break;
      case 'jump_end': this.keys.delete('TouchJump'); break;
      case 'descend': if (!open) { if (this.keys.has('TouchDescend')) this.keys.delete('TouchDescend'); else this.keys.add('TouchDescend'); } break;
      case 'mount': if (!open) this.toggleMount(); break;
      case 'tech': if (!open) this.ui.openPanel('tech'); break;
      case 'dodge': this.tryDodge(); break;
      case 'sprint': if (this.keys.has('Sprint')) this.keys.delete('Sprint'); else this.keys.add('Sprint'); break;
      case 'interact': if (!open) this.interact(); break;
      case 'attack': if (!open) {
        // Phone HIT aim help: lock a target in reach or snap the camera to the best target nearby.
        if (!this.placing && this.ui.touch && this.ui.controls.aimAssist && !this.touchLookActive) {
          const p = this.state.player;
          const inReach = this.aimMob && this.mobTargetValid(this.aimMob, 'attack') && Math.hypot(this.aimMob.x - p.x, this.aimMob.z - p.z) <= this.meleeReach() + 1.1;
          if (inReach && this.aimMob) { if (this.ui.controls.targetLock) this.lockMob(this.aimMob, 2600, 'attack'); }
          else { this.mobSnapAt = 0; this.touchMobSnap('attack'); }
        }
        this.input.attack = true; this.heroAttack();
      } break;
      case 'attack_end': this.input.attack = false; break;
      case 'mine': if (!open) { this.input.mine = true; this.mineSnapSuppressed = false; this.mineSnapResumeAt = 0; } break;
      case 'mine_end': this.input.mine = false; break;
      case 'throw': this.throwSphere(); break;
      case 'use': if (!open) { if (this.placing) this.rotatePlacing(); else this.quickUseSelected(); } break;
      case 'place': if (!open) { if (this.placing) this.placeCurrent(); else this.quickPlaceSelected(); } break;
      case 'rotate': if (this.placing) this.rotatePlacing(); break;
      case 'cancel': if (this.placing) this.cancelPlacing(); break;
      case 'build': if (!open) this.ui.openPanel('build'); break;
      case 'inventory': if (!open) this.ui.openPanel('inventory'); break;
      case 'pals': if (!open) this.ui.openPanel('pals'); break;
      case 'pause': if (!open) this.ui.openPanel('pause'); break;
      default: break;
    }
  }
}

// ---------------------------------------------------------------------------
// Module-level helpers and cached colours/geometries
// ---------------------------------------------------------------------------
const _vDir = new THREE.Vector3();
const _vOrigin = new THREE.Vector3();
const _vSnapTo = new THREE.Vector3();
const _fxGeo = new THREE.IcosahedronGeometry(0.085, 0);
const _orbGeo = new THREE.IcosahedronGeometry(0.17, 1);
const _fxMats = new Map<string, THREE.MeshBasicMaterial>();
const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _cNightTop = new THREE.Color('#050a1f');
const _cNightHor = new THREE.Color('#15213f');
const _cDayTop = new THREE.Color('#3e8ee2');
const _cDayHor = new THREE.Color('#c5e9ff');
const _cDuskTop = new THREE.Color('#3a2c6e');
const _cDuskHor = new THREE.Color('#ff9a6b');
const _cWhite = new THREE.Color('#ffffff');
const _cSunLow = new THREE.Color('#ffb36b');
const _cSunHigh = new THREE.Color('#fff3d6');

function worldTop(world: World, x: number, z: number): number {
  return world.topSolidY(x, z, WORLD_HEIGHT - 3);
}

function blockColor(id: number): string {
  const def = BLOCKS[id];
  if (!def) return '#d9e6f2';
  const it = ITEMS[def.placeItem || def.drop?.item || ''];
  return it?.c1 || '#d9e6f2';
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * clamp(t, 0, 1);
}

function zombieBossName(ztype: ZombieType | undefined): string {
  if (ztype === 'boss') return 'Raid Boss';
  return 'Zombie Champion';
}

