import * as THREE from 'three';
import {
  B, BIOMES, BLOCKS, WORLD_SIZE, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, BEDROCK_Y,
  isSolidBlock, type BiomeDef, type TreeKind,
} from './data';
import { fbm2, noise2, noise3, hash2, hash3, clamp, smoothstep, RNG } from './core/rng';
import { tileUV, type VoxelMaterials } from './textures';
import { villageStyle, type DepositKind } from './social';

const WS = WORLD_SIZE, CS = CHUNK_SIZE, WH = WORLD_HEIGHT;
export type ChunkKey = string;
export interface VoxelHit { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: number; dist: number }
export interface POI { id: string; kind: string; name: string; x: number; y: number; z: number; loot?: number; boss?: boolean; danger?: boolean; desc: string; live?: boolean; style?: string; camp?: string; biome?: string; extra?: string }
export interface OreVein { y: number; ore: number }
export interface DepositInfo { kind: DepositKind; richness: number; count: number; depth: number }

interface SectionMeshes { opaque?: THREE.Mesh; water?: THREE.Mesh; emissive?: THREE.Mesh }
interface Chunk {
  cx: number; cz: number; data: Uint8Array;
  sections: Map<number, SectionMeshes>;
  meshed: boolean;
}
interface GeoBuf { pos: number[]; uv: number[]; col: number[]; idx: number[] }

const FACES: { n: [number, number, number]; v: [number, number, number][]; shade: number; uv: [number, number][] }[] = [
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.82, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.74, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.52, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.68, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
];

const visOpaque = (id: number): boolean => id !== B.AIR && id !== B.WATER && id !== B.GLASS;

export class World {
  readonly scene: THREE.Scene;
  readonly mats: VoxelMaterials;
  readonly seed: number;
  readonly heights = new Uint16Array(WS * WS);
  readonly biomes = new Uint8Array(WS * WS);
  readonly spawn = { x: WS / 2 + 0.5, y: 220, z: WS / 2 + 0.5 };
  readonly pois: POI[] = [];
  readonly chunks = new Map<ChunkKey, Chunk>();
  readonly modified = new Map<string, number>();
  readonly modsByChunk = new Map<ChunkKey, Map<string, [number, number, number, number]>>();
  private readonly chunkFeatures = new Map<ChunkKey, [number, number, number, number][]>();
  private readonly dirty = new Set<string>();
  private lastStreamKey = '';
  private pendingChunks: [number, number][] = [];

  constructor(scene: THREE.Scene, mats: VoxelMaterials, seed: number) {
    this.scene = scene;
    this.mats = mats;
    this.seed = seed | 0;
    for (let z = 0; z < WS; z++) for (let x = 0; x < WS; x++) {
      const c = this.computeColumn(x, z);
      this.heights[x + z * WS] = c.h;
      this.biomes[x + z * WS] = c.b;
    }
    this.findSpawn();
    this.planFeatures();
  }

  // -------------------------------------------------------------------------
  // Columns, biomes, surface
  // -------------------------------------------------------------------------
  private computeColumn(x: number, z: number): { h: number; b: number } {
    const s = this.seed;
    const rawE = fbm2(x * 0.0085 + 3.1, z * 0.0085 - 1.7, s, 4);
    const rawT = fbm2(x * 0.006 + 11.3, z * 0.006 + 5.1, s + 500, 3);
    const rawM = fbm2(x * 0.006 - 8.2, z * 0.006 + 21.4, s + 900, 3);
    const detail = fbm2(x * 0.032, z * 0.032, s + 1300, 3);
    const ridge = Math.pow(1 - Math.abs(fbm2(x * 0.013 + 2.3, z * 0.013 - 4.6, s + 1700, 3) * 2 - 1), 2.0);
    const e = clamp((rawE - 0.5) * 2.2 + 0.5, 0, 1);
    const temp = clamp((rawT - 0.5) * 2.4 + 0.5, 0, 1);
    const moist = clamp((rawM - 0.5) * 2.4 + 0.5, 0, 1);
    const volc = noise2(x * 0.017 + 37.2, z * 0.017 - 19.4, s + 2100);
    let h: number;
    let bio: number;
    if (e < 0.34) {
      h = SEA_LEVEL - 4 - (0.34 - e) * 180;
      bio = 0;
    } else if (e < 0.372) {
      h = SEA_LEVEL - 1 + ((e - 0.34) / 0.032) * 3.5;
      bio = h < SEA_LEVEL - 1 ? 0 : (temp < 0.30 ? 8 : 1);
    } else {
      h = SEA_LEVEL + 1 + (e - 0.43) * 40 + (detail - 0.5) * 14 + ridge * 31 * smoothstep(0.4, 0.66, e);
      if (temp > 0.60 && volc > 0.66) bio = 10;
      else if (temp < 0.335) bio = 8;
      else if (h > SEA_LEVEL + 26 || (ridge > 0.73 && h > SEA_LEVEL + 13)) bio = 9;
      else if (temp > 0.64 && moist < 0.47) bio = 6;
      else if (temp > 0.55 && moist > 0.6 && h < SEA_LEVEL + 17) bio = 5;
      else if (moist > 0.66 && e < 0.56 && h < SEA_LEVEL + 14) bio = 7;
      else if (e > 0.60 && ridge > 0.46) bio = 11;
      else if (moist > 0.55) bio = temp < 0.46 ? 4 : 3;
      else if (moist > 0.47 && temp < 0.42) bio = 4;
      else bio = 2;
      if (bio === 7) h = Math.min(h, SEA_LEVEL + 5);
      if (bio === 5) h = Math.min(h, SEA_LEVEL + 18);
      if (bio === 6) h = Math.max(h, SEA_LEVEL + 3);
    }
    return { h: clamp(Math.floor(h), 40, 252), b: bio };
  }

  private findSpawn(): void {
    const good = new Set([2, 3, 11, 4]);
    let best: { x: number; z: number; score: number } | null = null;
    for (let r = 0; r < 110; r += 3) {
      const steps = Math.max(1, Math.floor(r * 0.8));
      for (let a = 0; a < steps; a++) {
        const ang = (a / steps) * Math.PI * 2;
        const x = Math.floor(WS / 2 + Math.cos(ang) * r), z = Math.floor(WS / 2 + Math.sin(ang) * r);
        if (x < 10 || z < 10 || x > WS - 11 || z > WS - 11) continue;
        const b = this.biomes[x + z * WS];
        if (!good.has(b)) continue;
        const h = this.heights[x + z * WS];
        const hs = [this.heights[x + 1 + z * WS], this.heights[x - 1 + z * WS], this.heights[x + (z + 1) * WS], this.heights[x + (z - 1) * WS]];
        const slope = Math.max(...hs) - Math.min(...hs);
        if (h < SEA_LEVEL + 2 || h > SEA_LEVEL + 26 || slope > 3) continue;
        const score = (b === 2 ? 3 : 1) - slope - r * 0.02;
        if (!best || score > best.score) best = { x, z, score };
        if (best && r < 30) break;
      }
      if (best && r > 35) break;
    }
    if (!best) {
      // deterministic fallback: pick the first walkable land column
      outer: for (let r = 0; r < 120; r += 2) for (let a = 0; a < 60; a++) {
        const x = Math.floor(WS / 2 + Math.cos(a) * r), z = Math.floor(WS / 2 + Math.sin(a) * r);
        if (x < 4 || z < 4 || x > WS - 5 || z > WS - 5) continue;
        if (this.biomes[x + z * WS] !== 0 && this.heights[x + z * WS] > SEA_LEVEL + 1) { best = { x, z, score: 0 }; break outer; }
      }
    }
    const bx = best?.x ?? WS / 2, bz = best?.z ?? WS / 2;
    this.spawn.x = bx + 0.5; this.spawn.z = bz + 0.5;
    this.spawn.y = this.heights[bx + bz * WS] + 1.05;
  }

  columnBiome(x: number, z: number): BiomeDef {
    if (x < 0 || z < 0 || x >= WS || z >= WS) return BIOMES[0];
    return BIOMES[this.biomes[(x | 0) + (z | 0) * WS]];
  }
  surfaceHeight(x: number, z: number): number {
    if (x < 0 || z < 0 || x >= WS || z >= WS) return 150;
    return this.heights[(x | 0) + (z | 0) * WS];
  }
  surfaceBlock(x: number, z: number): number {
    const b = this.columnBiome(x, z);
    const h = this.surfaceHeight(x, z);
    if (h < SEA_LEVEL) return b.surface;
    return b.surface;
  }

  // -------------------------------------------------------------------------
  // World features: ruins, villages, camps, dungeons, mineshafts
  // -------------------------------------------------------------------------
  /** The deterministic ore veins of one column. Reused by chunk generation and the deposit survey. */
  columnVeins(wx: number, wz: number): OreVein[] {
    if (wx < 0 || wz < 0 || wx >= WS || wz >= WS) return [];
    const ci = wx + wz * WS;
    const h = this.heights[ci];
    const veins: OreVein[] = [];
    if (h < SEA_LEVEL + 1) return veins;
    const rng = new RNG(Math.floor(hash2(wx, wz, this.seed + 1717) * 1e9));
    const maxDepth = Math.max(6, h - 6);
    for (let v = 0; v < 5; v++) {
      const depth = 6 + Math.pow(rng.next(), 0.85) * (maxDepth - 8);
      veins.push({ y: Math.floor(h - depth), ore: this.pickOre(depth, rng.next()) });
    }
    return veins;
  }

  static oreToDeposit(ore: number): DepositKind | null {
    if (ore === B.COAL_ORE) return 'coal';
    if (ore === B.COPPER_ORE) return 'copper';
    if (ore === B.IRON_ORE) return 'iron';
    if (ore === B.SILVER_ORE) return 'silver';
    if (ore === B.GOLD_ORE) return 'gold';
    if (ore === B.CRYSTAL || ore === B.AMETHYST_ORE) return 'crystal';
    if (ore === B.PLATINUM_ORE || ore === B.DIAMOND_ORE || ore === B.EMERALD_ORE || ore === B.RUBY_ORE || ore === B.SAPPHIRE_ORE) return 'rare';
    return null;
  }

  /** Strongest resource deposit in a column, or null when the column has no ore veins. */
  depositAt(x: number, z: number): DepositInfo | null {
    const xi = Math.floor(x), zi = Math.floor(z);
    const veins = this.columnVeins(xi, zi);
    if (!veins.length) return null;
    const h = this.heights[xi + zi * WS];
    const counts = new Map<DepositKind, { n: number; top: number }>();
    for (const v of veins) {
      const k = World.oreToDeposit(v.ore);
      if (!k) continue;
      const c = counts.get(k) || { n: 0, top: 999 };
      c.n++; c.top = Math.min(c.top, h - v.y);
      counts.set(k, c);
    }
    let best: DepositInfo | null = null;
    for (const [kind, c] of counts) {
      const richness = clamp(0.6 + c.n * 0.45 + (hash2(xi, zi, this.seed + 6161) - 0.5) * 0.5 - Math.max(0, c.top - 40) * 0.003, 0.5, 2.5);
      if (!best || richness > best.richness) best = { kind, richness: Math.round(richness * 100) / 100, count: c.n, depth: c.top };
    }
    return best;
  }

  /** Best matching deposit near a point (used to validate and tune resource mines). */
  depositNear(x: number, z: number, kind: DepositKind, radius: number): { x: number; z: number; kind: DepositKind; richness: number; dist: number; depth: number } | null {
    let best: { x: number; z: number; kind: DepositKind; richness: number; dist: number; depth: number } | null = null;
    let bestScore = -Infinity;
    const r = Math.ceil(radius);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist > radius) continue;
      const dep = this.depositAt(x + dx, z + dz);
      if (!dep || dep.kind !== kind) continue;
      const score = dep.richness - dist * 0.06;
      if (score > bestScore) { bestScore = score; best = { x: x + dx, z: z + dz, kind, richness: dep.richness, dist, depth: dep.depth }; }
    }
    return best;
  }

  /** True when the area has trees or is a wooded biome (logging camp suitability). */
  nearTimber(x: number, z: number, radius: number): boolean {
    const xi = Math.floor(x), zi = Math.floor(z);
    const b = this.columnBiome(xi, zi);
    if (b.trees) return true;
    for (let dz = -radius; dz <= radius; dz += 3) for (let dx = -radius; dx <= radius; dx += 3) {
      const bb = this.columnBiome(xi + dx, zi + dz);
      if (bb.trees && bb.treeChance > 0.02) return true;
    }
    return false;
  }

  private findSite(rng: RNG, allowed: string[], minDist: number, maxDist: number, minFromSpawn = 24, rawClear = 8): { x: number; z: number; h: number } | null {
    for (let tries = 0; tries < 240; tries++) {
      const ang = rng.next() * Math.PI * 2;
      const r = minDist + rng.next() * (maxDist - minDist);
      const x = Math.floor(WS / 2 + Math.cos(ang) * r), z = Math.floor(WS / 2 + Math.sin(ang) * r);
      if (x < rawClear || z < rawClear || x > WS - rawClear - 1 || z > WS - rawClear - 1) continue;
      if (Math.hypot(x - this.spawn.x, z - this.spawn.z) < minFromSpawn) continue;
      const bio = this.columnBiome(x, z);
      if (!allowed.includes(bio.key)) continue;
      const h = this.heights[x + z * WS];
      if (h <= SEA_LEVEL + 1 || h > SEA_LEVEL + 40) continue;
      let mn = h, mx = h;
      for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 3], [3, 0], [-3, 0], [0, -3]]) {
        const hh = this.heights[(x + dx) + (z + dz) * WS];
        mn = Math.min(mn, hh); mx = Math.max(mx, hh);
      }
      if (mx - mn > 3) continue;
      return { x, z, h };
    }
    return null;
  }

  private planFeatures(): void {
    const rng = new RNG(this.seed ^ 0x51f15e);
    const allBlocks: [number, number, number, number][] = [];
    const pos = (x: number, y: number, z: number, id: number): void => {
      if (x >= 0 && z >= 0 && x < WS && z < WS && y >= 0 && y < WH) allBlocks.push([x, y, z, id]);
    };
    const clearAbove = (x: number, z: number, y0: number, y1: number): void => {
      for (let y = y0; y <= y1; y++) pos(x, y, z, B.AIR);
    };
    const poi = (kind: string, name: string, x: number, y: number, z: number, desc: string, extra: Partial<POI> = {}): void => {
      this.pois.push({ id: `poi_${this.pois.length}`, kind, name, x, y, z, desc, ...extra });
    };

    // ---- Living villages & abandoned settlements ---------------------------
    const blk = (key: string): number => (B as Record<string, number>)[key.toUpperCase()] ?? B.STONE_BRICKS;
    const villagePlans: { biomes: string[]; style: string; abandoned?: boolean }[] = [
      { biomes: ['plains', 'forest', 'jungle', 'pine_forest', 'highlands'], style: 'woodland' },
      { biomes: ['mountain', 'highlands', 'pine_forest'], style: 'mountain' },
      { biomes: ['desert'], style: 'desert' },
      { biomes: ['plains', 'highlands', 'forest', 'jungle'], style: 'woodland' },
      { biomes: ['snowy', 'pine_forest', 'mountain'], style: 'snow' },
      { biomes: ['beach', 'plains', 'jungle'], style: 'coastal' },
      { biomes: ['plains', 'highlands', 'forest', 'swamp'], style: 'frontier' },
      { biomes: ['desert', 'volcanic', 'plains'], style: 'desert' },
      { biomes: ['plains', 'highlands', 'mountain'], style: 'industrial' },
      { biomes: ['highlands', 'plains', 'forest'], style: 'frontier' },
      { biomes: ['plains', 'forest', 'highlands'], style: 'woodland', abandoned: true },
      { biomes: ['plains', 'forest', 'highlands'], style: 'woodland', abandoned: true },
    ];
    const usedVillageNames = new Set<string>();
    const buildVillage = (vx: number, vz: number, by: number, styleKey: string, abandoned: boolean): void => {
      const st = villageStyle(styleKey);
      const wall = blk(st.wall), frame = blk(st.frame), roof = blk(st.roof), roof2 = st.roof2 === 'steel_roof' ? B.METAL_BLOCK : blk(st.roof2), found = blk(st.foundation), path = blk(st.path);
      const R = 17;
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        if (dx * dx + dz * dz > R * R) continue;
        const wx = vx + dx, wz = vz + dz;
        if (wx < 2 || wz < 2 || wx > WS - 3 || wz > WS - 3) continue;
        const hh = this.heights[wx + wz * WS];
        pos(wx, by - 1, wz, path);
        for (let y = Math.min(hh + 1, by - 1); y < by - 1; y++) pos(wx, y, wz, found);
        clearAbove(wx, wz, by, by + 13);
      }
      // plaza floor and central lantern monument
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 4) continue;
        pos(vx + dx, by - 1, vz + dz, path);
      }
      pos(vx, by, vz, B.STONE_BRICKS); pos(vx, by + 1, vz, abandoned ? B.MOSSY_STONE : B.CRYSTAL);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pos(vx + dx, by, vz + dz, frame);
      const house = (x0: number, z0: number, w: number, d: number): void => {
        const doorSide = (x0 + w / 2) < 0 ? 'east' : 'west';
        for (let dx = -1; dx <= w; dx++) for (let dz = -1; dz <= d; dz++) {
          const wx = vx + x0 + dx, wz = vz + z0 + dz;
          const inside = dx >= 0 && dz >= 0 && dx < w && dz < d;
          if (inside) pos(wx, by, wz, wall === B.SANDSTONE || wall === B.PLANKS ? wall : found);
          clearAbove(wx, wz, by + 1, by + 11);
        }
        for (let h = 1; h <= 3; h++) for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) {
          const edgeX = dx === 0 || dx === w - 1, edgeZ = dz === 0 || dz === d - 1;
          if (!edgeX && !edgeZ) continue;
          const corner = edgeX && edgeZ;
          if (h <= 2 && ((doorSide === 'east' && dx === w - 1 && dz === Math.floor(d / 2)) || (doorSide === 'west' && dx === 0 && dz === Math.floor(d / 2)))) continue;
          let id: number = wall;
          if (corner || h === 3) id = frame;
          else if (h === 2 && ((edgeX && !edgeZ && dz === Math.floor(d / 2)) || (edgeZ && !edgeX && dx === Math.floor(w / 2)))) id = B.GLASS;
          if (abandoned && rng.next() < 0.22) continue;
          pos(vx + x0 + dx, by + h, vz + z0 + dz, id);
        }
        for (let dx = -1; dx <= w; dx++) for (let dz = -1; dz <= d; dz++) {
          if (abandoned && rng.next() < 0.32) continue;
          pos(vx + x0 + dx, by + 4, vz + z0 + dz, (dx + dz) % 2 === 0 ? roof : roof2);
        }
        for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) {
          if (dx === 0 || dz === 0 || dx === w - 1 || dz === d - 1) {
            if (abandoned && rng.next() < 0.45) continue;
            pos(vx + x0 + dx, by + 5, vz + z0 + dz, roof2);
          }
        }
        if (!abandoned) { pos(vx + x0, by + 6, vz + z0, B.STONE_BRICKS); pos(vx + x0, by + 7, vz + z0, B.CRYSTAL); }
        // interior light and a little furniture block
        pos(vx + x0 + Math.floor(w / 2), by + 3, vz + z0 + Math.floor(d / 2), abandoned ? B.AIR : B.CRYSTAL);
        if (!abandoned) pos(vx + x0 + 1, by + 1, vz + z0 + 1, frame);
      };
      house(-10, -10, 5, 5); house(5, -11, 6, 5); house(-11, 5, 5, 6); house(5, 5, 6, 5);
      // market stall
      for (const [sx, sz] of [[-4, 2], [-2, 2], [-4, 4], [-2, 4]]) { pos(vx + sx, by, vz + sz, frame); pos(vx + sx, by + 1, vz + sz, frame); }
      for (let sx = -4; sx <= -2; sx++) for (let sz = 2; sz <= 4; sz++) pos(vx + sx, by + 2, vz + sz, abandoned ? B.AIR : roof2);
      pos(vx - 3, by + 1, vz + 3, B.PLANKS); pos(vx - 3, by + 2, vz + 3, abandoned ? B.AIR : B.CRYSTAL);
      // storage shed
      for (let dx = 0; dx < 3; dx++) for (let dz = 0; dz < 3; dz++) {
        pos(vx + 4 + dx, by, vz - 4 + dz, found); clearAbove(vx + 4 + dx, vz - 4 + dz, by + 1, by + 6);
        if ((dx === 0 || dx === 2 || dz === 0 || dz === 2) && !(dx === 1 && dz === 2)) { pos(vx + 4 + dx, by + 1, vz - 4 + dz, wall); pos(vx + 4 + dx, by + 2, vz - 4 + dz, wall); }
        pos(vx + 4 + dx, by + 3, vz - 4 + dz, roof);
      }
      if (!abandoned) pos(vx + 5, by + 1, vz - 3, B.PLANKS);
      // farm plot
      if (st.farms) for (let dx = 11; dx <= 14; dx++) for (let dz = -5; dz <= -2; dz++) {
        pos(vx + dx, by - 1, vz + dz, B.MUD); clearAbove(vx + dx, vz + dz, by, by + 2);
        if (rng.next() < 0.45) pos(vx + dx, by, vz + dz, B.BERRY_BUSH);
      }
      // defensive palisade with gates for frontier / desert / industrial settlements
      if (st.walls) {
        for (let a = 0; a < 96; a++) {
          const ang = (a / 96) * Math.PI * 2;
          const dx = Math.round(Math.cos(ang) * 15.5), dz = Math.round(Math.sin(ang) * 15.5);
          if (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) continue;
          clearAbove(vx + dx, vz + dz, by, by + 8); pos(vx + dx, by - 1, vz + dz, found);
          const tower = Math.abs(dx) >= 10 && Math.abs(dz) >= 10;
          const hgt = tower ? 5 : 3;
          for (let y = 0; y < hgt; y++) pos(vx + dx, by + y, vz + dz, tower && y === hgt - 1 ? B.CRYSTAL : (a % 5 === 0 ? frame : wall));
        }
      }
      // coastal pier
      if (st.dock) {
        for (let dz = 17; dz <= 24; dz++) for (let dx = -1; dx <= 1; dx++) {
          clearAbove(vx + dx, vz + dz, by, by + 4); pos(vx + dx, by - 1, vz + dz, B.PLANKS);
          if (dz === 24 && dx !== 0) for (let y = 1; y <= 4; y++) pos(vx + dx, by - 1 - y, vz + dz, B.OAK_LOG);
        }
      }
      // extra lamp posts along the roads
      if (!abandoned) for (const [lx, lz] of [[2, 10], [-2, -10], [10, -2], [-10, 2]]) {
        clearAbove(vx + lx, vz + lz, by, by + 4);
        pos(vx + lx, by, vz + lz, frame); pos(vx + lx, by + 1, vz + lz, frame); pos(vx + lx, by + 2, vz + lz, B.CRYSTAL);
      }
    };
    for (let v = 0; v < villagePlans.length; v++) {
      const plan = villagePlans[v];
      let site = this.findSite(rng, plan.biomes, 36, WS / 2 - 30, 46, 22);
      if (!site) site = this.findSite(rng, ['plains', 'forest', 'highlands', 'pine_forest', 'desert', 'jungle', 'snowy'], 36, WS / 2 - 30, 46, 22);
      if (!site) continue;
      const { x: vx, z: vz } = site;
      const by = site.h + 1;
      const st = villageStyle(plan.style);
      buildVillage(vx, vz, by, plan.style, !!plan.abandoned);
      const name = st.names.find(n => !usedVillageNames.has(n)) || `${st.names[0]} ${v + 1}`;
      usedVillageNames.add(name);
      if (plan.abandoned) {
        poi('village', `${name} Ruins`, vx + 0.5, by + 1, vz + 1.8, 'An abandoned settlement. Search the cache and rebuild it as an outpost.', { loot: 2, style: st.key, biome: this.columnBiome(vx, vz).key });
      } else {
        poi('village', name, vx + 0.5, by + 1, vz + 1.8, `${st.label} settlement. Visit the traders, guards and villagers, and take village requests.`, { live: true, style: st.key, biome: this.columnBiome(vx, vz).key });
      }
    }

    // ---- Ancient ruins -----------------------------------------------------
    for (let i = 0; i < 13; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'jungle', 'desert', 'highlands', 'mountain', 'snowy', 'volcanic'], 24, WS / 2 - 24, 24, 10);
      if (!site) continue;
      const { x, z, h } = site;
      const by = h + 1;
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        clearAbove(x + dx, z + dz, by + 1, by + 8);
        if ((Math.abs(dx) === 3 || Math.abs(dz) === 3) && rng.next() > 0.25) pos(x + dx, by, z + dz, rng.next() > 0.5 ? B.MOSSY_STONE : B.STONE_BRICKS);
        else if (Math.abs(dx) <= 2 && Math.abs(dz) <= 2) pos(x + dx, by, z + dz, rng.next() > 0.35 ? B.STONE_BRICKS : B.MOSSY_STONE);
      }
      const pillars: [number, number, number][] = [[-2, -2, 4], [2, -2, 3], [-2, 2, 3], [2, 2, 5], [0, -2, 2]];
      for (const [dx, dz, ph] of pillars) for (let y = 1; y <= ph; y++) pos(x + dx, by + y, z + dz, y === ph ? B.MOSSY_STONE : B.STONE_BRICKS);
      pos(x, by + 1, z - 1, B.STONE_BRICKS); pos(x, by + 1, z, B.CRYSTAL); pos(x, by + 1, z + 1, B.STONE_BRICKS);
      pos(x, by + 2, z, B.AIR);
      poi('ruin', `Ancient Ruin ${i + 1}`, x + 0.5, by + 1, z + 2.2, 'Old stones and a humming crystal. Loot the relic cache.', { loot: 1 });
    }

    // ---- Bandit camps -------------------------------------------------------
    const campNames = ['Ravenwood Camp', 'Cutthroat Hollow', 'Ashen Post', 'Red Dune Hideout', 'Wolfpine Camp', 'Mirefen Den', 'Highroad Redoubt', 'Cinder Hideout'];
    for (let i = 0; i < 8; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'desert', 'volcanic', 'swamp', 'highlands', 'pine_forest', 'mountain', 'snowy', 'jungle'], 34, WS / 2 - 26, 42, 12);
      if (!site) continue;
      const { x, z, h } = site;
      const by = h + 1;
      for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) {
        if (dx * dx + dz * dz > 72) continue;
        pos(x + dx, by - 1, z + dz, rng.next() > 0.35 ? B.ASH : B.GRAVEL);
        clearAbove(x + dx, z + dz, by, by + 9);
      }
      // defensive palisade with gates
      for (let a = 0; a < 64; a++) {
        const ang = (a / 64) * Math.PI * 2;
        const px = x + Math.round(Math.cos(ang) * 8), pz = z + Math.round(Math.sin(ang) * 8);
        if (Math.abs(px - x) <= 1 || Math.abs(pz - z) <= 1) continue;
        const ph = 2 + (a % 4 === 0 ? 1 : 0);
        for (let y = 0; y < ph; y++) pos(px, by + y, pz, a % 4 === 0 ? B.BASALT : B.DARK_LOG);
        if (a % 4 === 0) pos(px, by + ph, pz, B.OBSIDIAN);
      }
      // tents (layered cloth blocks)
      const tent = (tx: number, tz: number, cloth: number): void => {
        for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) pos(x + tx + dx, by, z + tz + dz, cloth);
        for (let dx = -2; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) { if (Math.abs(dx) === 2) continue; pos(x + tx + dx, by + 1, z + tz + dz, cloth); }
        for (let dx = -1; dx <= 1; dx++) pos(x + tx + dx, by + 2, z + tz, B.BRICKS);
        pos(x + tx, by + 3, z + tz, B.DARK_LOG);
      };
      tent(-5, -5, B.BRICKS); tent(5, -5, B.PLANKS); tent(-5, 5, B.BRICKS);
      // fire pit, watchtower and resource stockpile
      pos(x, by, z, B.MAGMA); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pos(x + dx, by, z + dz, B.BASALT);
      for (let y = 0; y < 5; y++) { pos(x + 4, by + y, z + 4, B.DARK_LOG); pos(x + 5, by + y, z + 4, B.DARK_LOG); pos(x + 4, by + y, z + 5, B.DARK_LOG); pos(x + 5, by + y, z + 5, B.DARK_LOG); }
      for (let dx = 3; dx <= 6; dx++) for (let dz = 3; dz <= 6; dz++) { pos(x + dx, by + 5, z + dz, B.BASALT); if (dx === 3 || dx === 6 || dz === 3 || dz === 6) pos(x + dx, by + 6, z + dz, B.OBSIDIAN); }
      pos(x + 4, by + 6, z + 4, B.CRYSTAL);
      for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) { pos(x + 1 + dx, by, z - 5 + dz, B.PLANKS); pos(x + 1 + dx, by + 1, z - 5 + dz, dx === 0 && dz === 0 ? B.STONE_BRICKS : B.PLANKS); }
      poi('camp', campNames[i % campNames.length], x + 0.5, by + 1, z + 1.6, 'A bandit camp with tents, a watchtower, a fire pit and a loot cache guarded by bandits. Clear the camp for gold.', { loot: 2, danger: true, camp: 'bandit' });
    }

    // ---- Ancient groves ------------------------------------------------------
    for (let i = 0; i < 5; i++) {
      const site = this.findSite(rng, ['forest', 'plains', 'jungle', 'highlands', 'swamp'], 26, WS / 2 - 24, 36, 9);
      if (!site) continue;
      const { x, z, h } = site;
      const by = h + 1;
      for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) for (let y = 0; y < 11; y++) pos(x + dx, by + y, z + dz, B.ANCIENT_LOG);
      for (let dx = -4; dx <= 5; dx++) for (let dz = -4; dz <= 5; dz++) for (let dy = 8; dy <= 15; dy++) {
        const d = Math.hypot(dx - 0.5, dz - 0.5, (dy - 12.5) * 1.3);
        if (d < 4.8 + rng.next() * 0.8) pos(x + dx, by + dy, z + dz, d < 2.2 ? B.CRYSTAL : B.ANCIENT_LEAVES);
      }
      for (const [dx, dz] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) for (let k = 1; k <= 4; k++) pos(x + dx + (dx > 0 ? k - 1 : -(k - 1)), by + 1, z + dz, B.ANCIENT_LOG);
      poi('grove', `Elder Grove ${i + 1}`, x + 1, by + 1, z + 1, 'A colossal ancient tree with a crystal heart. A landmark of the Wildlands.');
    }

    // ---- Dungeons -----------------------------------------------------------
    const dungeonNames = ['Hollow Deep', 'Sunken Vault', 'Ember Crypt', 'Frost Barrow'];
    const dungeonFloors = [60, 34, 48, 22];
    for (let i = 0; i < 4; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'highlands', 'desert', 'pine_forest', 'mountain', 'jungle', 'snowy', 'volcanic'], 42, WS / 2 - 26, 56, 14);
      if (!site) continue;
      const x0 = site.x - 5, z0 = site.z - 5, fy = dungeonFloors[i];
      const S = 11;
      for (let dx = 0; dx < S; dx++) for (let dz = 0; dz < S; dz++) {
        for (let dy = -1; dy <= 6; dy++) {
          const edge = dx === 0 || dz === 0 || dx === S - 1 || dz === S - 1 || dy === 6 || dy === -1;
          const pillar = (dx === 3 || dx === 7) && (dz === 3 || dz === 7) && dy >= 1 && dy <= 4;
          let id: number = B.AIR;
          if (dy === -1) id = rng.next() > 0.25 ? B.STONE_BRICKS : B.MOSSY_STONE;
          else if (edge) id = (dy === 6 && rng.next() > 0.7) ? B.MOSSY_STONE : B.STONE_BRICKS;
          else if (pillar) id = dy === 4 ? B.CRYSTAL : B.STONE_BRICKS;
          pos(x0 + dx, fy + dy, z0 + dz, id);
        }
      }
      // crystal lamps and inner shrine
      for (const [lx, lz] of [[2, 2], [8, 2], [2, 8], [8, 8]]) { pos(x0 + lx, fy + 4, z0 + lz, B.CRYSTAL); pos(x0 + lx, fy + 5, z0 + lz, B.STONE_BRICKS); }
      for (let dx = 4; dx <= 6; dx++) for (let dz = 4; dz <= 6; dz++) { pos(x0 + dx, fy, z0 + dz, B.STONE_BRICKS); if (dx === 5 && dz === 5) pos(x0 + dx, fy + 4, z0 + dz, B.CRYSTAL); }
      // entrance shaft from the surface
      const sx = x0 + 5, sz = z0 + 5;
      for (let y = fy + 6; y <= this.heights[site.x + site.z * WS] + 2; y++) { pos(sx, y, sz, B.AIR); pos(sx + 1, y, sz, B.AIR); pos(sx, y, sz + 1, B.AIR); pos(sx + 1, y, sz + 1, B.AIR); if (y % 6 === 0) pos(sx, y, sz, B.PLANKS); }
      pos(sx, fy + 6, sz, B.AIR); pos(sx + 1, fy + 6, sz, B.AIR); pos(sx, fy + 6, sz + 1, B.AIR); pos(sx + 1, fy + 6, sz + 1, B.AIR);
      poi('dungeon', `${dungeonNames[i]} Dungeon`, x0 + 5.5, fy + 1, z0 + 6.5, 'A sealed underground dungeon. A boss guards its crystal vault.', { loot: 3, boss: true, danger: true });
    }

    // ---- Abandoned mineshafts ------------------------------------------------
    for (let i = 0; i < 6; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'highlands', 'mountain', 'desert', 'pine_forest', 'snowy', 'volcanic'], 28, WS / 2 - 24, 38, 18);
      if (!site) continue;
      const surf = site.h, sy = Math.max(8, surf - 72 - i * 8);
      const x0 = site.x - 6, z0 = site.z, len = 30;
      for (let dx = 0; dx < len; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          pos(x0 + dx, sy, z0 + dz, B.PLANKS);
          for (let dy = 1; dy <= 3; dy++) pos(x0 + dx, sy + dy, z0 + dz, B.AIR);
        }
        if (dx % 5 === 2) {
          for (let dy = 1; dy <= 3; dy++) { pos(x0 + dx, sy + dy, z0 - 1, B.OAK_LOG); pos(x0 + dx, sy + dy, z0 + 1, B.OAK_LOG); }
          pos(x0 + dx, sy + 4, z0 - 1, B.PLANKS); pos(x0 + dx, sy + 4, z0, B.PLANKS); pos(x0 + dx, sy + 4, z0 + 1, B.PLANKS);
        }
      }
      // small treasure alcove at the end
      for (let dx = len - 2; dx <= len + 1; dx++) for (let dz = -2; dz <= 2; dz++) { pos(x0 + dx, sy, z0 + dz, B.PLANKS); for (let dy = 1; dy <= 3; dy++) pos(x0 + dx, sy + dy, z0 + dz, B.AIR); }
      pos(x0 + len, sy + 1, z0 - 2, B.CRYSTAL); pos(x0 + len, sy + 1, z0 + 2, B.CRYSTAL);
      // access shaft from the surface
      for (let y = sy - 1; y <= surf + 2; y++) { pos(x0 + 1, y, z0, B.AIR); pos(x0 + 2, y, z0, B.AIR); pos(x0 + 1, y, z0 + 1, B.AIR); pos(x0 + 2, y, z0 + 1, B.AIR); }
      poi('mine', `Lost Mineshaft ${i + 1}`, x0 + len - 0.5, sy + 1, z0 + 0.5, 'An abandoned mineshaft rich in ore, deep underground.', { loot: 2 });
    }

    for (const [x, y, z, id] of allBlocks) {
      if (x < 0 || z < 0 || x >= WS || z >= WS || y < 1 || y >= WH) continue;
      const cx = x >> 4, cz = z >> 4, key = `${cx},${cz}`;
      let arr = this.chunkFeatures.get(key);
      if (!arr) { arr = []; this.chunkFeatures.set(key, arr); }
      arr.push([x & 15, y, z & 15, id]);
    }
  }

  // -------------------------------------------------------------------------
  // Chunk generation
  // -------------------------------------------------------------------------
  private chunkKey(cx: number, cz: number): ChunkKey { return `${cx},${cz}`; }

  ensureChunk(cx: number, cz: number): Chunk | null {
    if (cx < 0 || cz < 0 || cx >= WS / CS || cz >= WS / CS) return null;
    const key = this.chunkKey(cx, cz);
    let ch = this.chunks.get(key);
    if (ch) return ch;
    ch = { cx, cz, data: new Uint8Array(CS * CS * WH), sections: new Map(), meshed: false };
    this.chunks.set(key, ch);
    this.generateChunk(ch);
    const mods = this.modsByChunk.get(key);
    if (mods) for (const [x, y, z, id] of mods.values()) ch.data[(y << 8) | (z << 4) | x] = id;
    return ch;
  }

  private stratStone(x: number, y: number, z: number): number {
    const s = this.seed;
    const n = noise2(x * 0.045 + y * 0.07, z * 0.045 - y * 0.035, s + 3111);
    if (n < 0.26) return B.SLATE;
    if (n < 0.43) return B.LIMESTONE;
    if (n < 0.53) return B.GRANITE;
    if (n > 0.87) return B.MARBLE;
    return B.STONE;
  }

  private pickOre(depth: number, r: number): number {
    if (depth < 26) return r < 0.78 ? B.COAL_ORE : B.COPPER_ORE;
    if (depth < 64) return r < 0.36 ? B.COAL_ORE : r < 0.76 ? B.COPPER_ORE : B.IRON_ORE;
    if (depth < 104) return r < 0.16 ? B.COAL_ORE : r < 0.34 ? B.COPPER_ORE : r < 0.72 ? B.IRON_ORE : r < 0.9 ? B.SILVER_ORE : B.AMETHYST_ORE;
    if (depth < 146) return r < 0.08 ? B.COAL_ORE : r < 0.30 ? B.IRON_ORE : r < 0.54 ? B.SILVER_ORE : r < 0.72 ? B.GOLD_ORE : r < 0.85 ? B.AMETHYST_ORE : r < 0.93 ? B.EMERALD_ORE : r < 0.98 ? B.DIAMOND_ORE : B.CRYSTAL;
    if (depth < 185) return r < 0.12 ? B.SILVER_ORE : r < 0.32 ? B.GOLD_ORE : r < 0.44 ? B.PLATINUM_ORE : r < 0.58 ? B.DIAMOND_ORE : r < 0.66 ? B.EMERALD_ORE : r < 0.76 ? B.RUBY_ORE : r < 0.86 ? B.SAPPHIRE_ORE : B.CRYSTAL;
    return r < 0.08 ? B.GOLD_ORE : r < 0.30 ? B.PLATINUM_ORE : r < 0.46 ? B.DIAMOND_ORE : r < 0.62 ? B.RUBY_ORE : r < 0.76 ? B.SAPPHIRE_ORE : r < 0.88 ? B.EMERALD_ORE : B.CRYSTAL;
  }

  private generateChunk(ch: Chunk): void {
    const data = ch.data, cx = ch.cx, cz = ch.cz, seed = this.seed;
    const modHash = (x: number, y: number, z: number, salt: number): number => hash3(x, y, z, seed + salt);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = cx * CS + lx, wz = cz * CS + lz;
      const ci = wx + wz * WS;
      const h = this.heights[ci];
      const biome = BIOMES[this.biomes[ci]];
      const isWaterColumn = h < SEA_LEVEL;
      // ore veins: the same deterministic 5 veins per column that the deposit survey reads
      const veins: OreVein[] = isWaterColumn ? [] : this.columnVeins(wx, wz);
      const topSnow = biome.id === 9 && h > SEA_LEVEL + 32;
      for (let y = 0; y <= 255; y++) {
        let id: number = B.AIR;
        if (y <= BEDROCK_Y || (y === BEDROCK_Y + 1 && modHash(wx, y, wz, 9) < 0.55)) id = B.BEDROCK;
        else if (y <= h) {
          const depth = h - y;
          if (depth === 0) id = topSnow ? B.SNOW : biome.surface;
          else if (depth < 4) id = biome.sub;
          else id = this.stratStone(wx, y, wz);
          const inCaveZone = y >= 4 && y <= h - 5;
          if (inCaveZone) {
            const dn = noise3(wx * 0.052, y * 0.075, wz * 0.052, seed + 101);
            const worm = noise3(wx * 0.03, y * 0.045, wz * 0.03, seed + 202);
            const gate = noise3(wx * 0.02, y * 0.035, wz * 0.02, seed + 303);
            const df = clamp(depth / 190, 0, 1);
            let cave = dn > 0.705 - df * 0.04;
            if (!cave && Math.abs(worm - 0.5) < 0.025 && gate > 0.5) cave = true;
            if (!cave && df > 0.4 && Math.abs(worm - 0.5) < 0.017 && gate > 0.58) cave = true;
            if (cave) id = y <= 25 ? B.LAVA : B.AIR;
          }
          if (veins.length && (id === B.STONE || id === B.SLATE || id === B.LIMESTONE || id === B.GRANITE || id === B.MARBLE)) {
            for (const vein of veins) if (Math.abs(y - vein.y) <= 1) id = vein.ore;
          }
        } else if (isWaterColumn && y <= SEA_LEVEL) id = B.WATER;
        data[(y << 8) | (lz << 4) | lx] = id;
      }
    }
    // vegetation
    let feat = this.chunkFeatures.get(this.chunkKey(cx, cz));
    if (feat) for (const [lx, y, lz, id] of feat) data[(y << 8) | (lz << 4) | lx] = id;
    this.decorateTrees(ch, feat ? feat : null);
    // visible surface ore boulders mark rich deposits (survey clue for prospectors)
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = cx * CS + lx, wz = cz * CS + lz, ci = wx + wz * WS;
      const b = this.biomes[ci];
      if (b === 0 || b === 1) continue;
      const h = this.heights[ci];
      if (h < SEA_LEVEL + 1 || h > WH - 5) continue;
      const dep = this.depositAt(wx, wz);
      if (!dep) continue;
      const roll = hash2(wx, wz, seed + 919);
      if (roll > 0.055 * dep.richness) continue;
      const oreId = dep.kind === 'coal' ? B.COAL_ORE : dep.kind === 'copper' ? B.COPPER_ORE : dep.kind === 'iron' ? B.IRON_ORE
        : dep.kind === 'silver' ? B.SILVER_ORE : dep.kind === 'gold' ? B.GOLD_ORE : dep.kind === 'crystal' ? B.CRYSTAL
        : [B.DIAMOND_ORE, B.EMERALD_ORE, B.RUBY_ORE, B.SAPPHIRE_ORE, B.PLATINUM_ORE][Math.floor(hash2(wx, wz, seed + 77) * 5) % 5];
      for (let yy = h + 1; yy <= h + 2; yy++) {
        const idx = (yy << 8) | (lz << 4) | lx;
        if (data[idx] === B.AIR) data[idx] = oreId; else break;
      }
    }
  }

  private decorateTrees(ch: Chunk, _feat: [number, number, number, number][] | null): void {
    const data = ch.data, cx = ch.cx, cz = ch.cz;
    const put = (wx: number, wy: number, wz: number, id: number, force = false): void => {
      const lx = wx - cx * CS, lz = wz - cz * CS;
      if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || wy < 1 || wy >= WH) return;
      const idx = (wy << 8) | (lz << 4) | lx;
      const cur = data[idx];
      if (!force && cur !== B.AIR && !(cur >= B.OAK_LEAVES && cur <= B.ANCIENT_LEAVES) && cur !== B.SNOW && cur !== B.GRASS) return;
      data[idx] = id;
    };
    const logFor: Record<string, number> = { oak: B.OAK_LOG, pine: B.PINE_LOG, birch: B.BIRCH_LOG, dark: B.DARK_LOG, jungle: B.JUNGLE_LOG, ancient: B.ANCIENT_LOG };
    const leafFor: Record<string, number> = { oak: B.OAK_LEAVES, pine: B.PINE_LEAVES, birch: B.BIRCH_LEAVES, dark: B.DARK_LEAVES, jungle: B.JUNGLE_LEAVES, ancient: B.ANCIENT_LEAVES };
    for (let wz = cz * CS - 3; wz < cz * CS + CS + 3; wz++) for (let wx = cx * CS - 3; wx < cx * CS + CS + 3; wx++) {
      if (wx < 2 || wz < 2 || wx > WS - 3 || wz > WS - 3) continue;
      const ci = wx + wz * WS;
      if (this.heights[ci] < SEA_LEVEL + 1) continue;
      const biome = BIOMES[this.biomes[ci]];
      if (!biome.trees) continue;
      const r = hash2(wx, wz, this.seed + 404);
      if (r >= biome.treeChance) continue;
      // no trees inside planned village/camp platform air columns
      const h = this.heights[ci] + 1;
      const rng = new RNG(Math.floor(r * 1e9) ^ wx * 31 ^ wz * 17);
      const kind: TreeKind = biome.trees;
      if (kind === 'cactus') {
        const th = 2 + rng.int(0, 1);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, B.CACTUS, true);
        continue;
      }
      if (!kind) continue;
      const log = logFor[kind], leaf = leafFor[kind];
      if (kind === 'oak') {
        const th = rng.int(4, 6);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
          const rad = dy <= -1 ? 2 : 1.4;
          if (dx * dx + dz * dz > rad * rad + 0.6) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          if (dy === 1 && Math.abs(dx) + Math.abs(dz) > 1) continue;
          put(wx + dx, h + th + dy, wz + dz, leaf);
        }
        put(wx, h + th + 1, wz, leaf);
      } else if (kind === 'birch') {
        const th = rng.int(5, 7);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
          if (dx * dx + dz * dz > (dy <= -1 ? 4.6 : 2.2)) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          put(wx + dx, h + th + dy, wz + dz, leaf);
        }
        put(wx, h + th + 1, wz, leaf);
      } else if (kind === 'pine') {
        const th = rng.int(6, 9);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let layer = 0; layer < 5; layer++) {
          const y = h + th - 2 + layer;
          const rad = layer === 0 ? 2.6 : layer === 1 ? 2.3 : layer === 2 ? 1.7 : layer === 3 ? 1.2 : 0;
          for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
            if (dx * dx + dz * dz > rad * rad || (layer < 3 && Math.abs(dx) + Math.abs(dz) > rad + 1)) continue;
            if (dx === 0 && dz === 0 && layer < 4) continue;
            put(wx + dx, y, wz + dz, leaf);
          }
        }
      } else if (kind === 'dark') {
        const th = rng.int(5, 7);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let dy = -1; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
          const rad = dy <= 0 ? 2.8 : 1.9;
          if (dx * dx + dz * dz > rad * rad) continue;
          if (dx === 0 && dz === 0 && dy <= 0) continue;
          put(wx + dx, h + th + dy, wz + dz, leaf);
        }
      } else if (kind === 'jungle') {
        const th = rng.int(9, 13);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let dy = -1; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
          const rad = dy <= 0 ? 3.2 : 2.1;
          if (dx * dx + dz * dz > rad * rad) continue;
          if (dx === 0 && dz === 0 && dy <= 0) continue;
          put(wx + dx, h + th + dy, wz + dz, leaf);
        }
        // hanging vine-like leaves
        for (let k = 0; k < 5; k++) { const vx = wx + rng.int(-3, 3), vz = wz + rng.int(-3, 3); for (let y = 1; y <= rng.int(1, 3); y++) put(vx, h + th - y, vz, leaf); }
      } else {
        const th = rng.int(7, 10);
        for (let y = 0; y < th; y++) put(wx, h + y, wz, log, true);
        for (let dy = 0; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
          if (dx * dx + dz * dz > (dy === 0 ? 6.5 : 3.2)) continue;
          put(wx + dx, h + th + dy, wz + dz, leaf);
        }
      }
    }
    // scattered berry bushes in forests / plains
    for (let wz = cz * CS; wz < cz * CS + CS; wz++) for (let wx = cx * CS; wx < cx * CS + CS; wx++) {
      if (wx < 1 || wz < 1 || wx > WS - 2 || wz > WS - 2) continue;
      const ci = wx + wz * WS, b = this.biomes[ci];
      if (b !== 2 && b !== 3 && b !== 4 && b !== 11) continue;
      const p = b === 3 ? 0.012 : b === 2 ? 0.007 : 0.005;
      if (hash2(wx, wz, this.seed + 808) > p) continue;
      const h = this.heights[ci] + 1;
      const idx = (h << 8) | ((wz & 15) << 4) | (wx & 15);
      if (data[idx] === B.AIR) data[idx] = B.BERRY_BUSH;
    }
  }

  // -------------------------------------------------------------------------
  // Block access and terrain edits
  // -------------------------------------------------------------------------
  getBlock(x: number, y: number, z: number): number {
    if (y < 0) return B.BEDROCK;
    if (y >= WH || x < 0 || z < 0 || x >= WS || z >= WS) return B.AIR;
    const cx = x >> 4, cz = z >> 4;
    const ch = this.ensureChunk(cx, cz);
    if (!ch) return B.AIR;
    return ch.data[(y << 8) | ((z & 15) << 4) | (x & 15)];
  }

  setBlock(x: number, y: number, z: number, id: number, record = true): void {
    if (x < 0 || z < 0 || x >= WS || z >= WS || y < 0 || y >= WH) return;
    const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15;
    const ch = this.ensureChunk(cx, cz);
    if (!ch) return;
    const idx = (y << 8) | (lz << 4) | lx;
    if (ch.data[idx] === id) return;
    ch.data[idx] = id;
    if (record) {
      const key = `${x},${y},${z}`;
      this.modified.set(key, id);
      const ck = this.chunkKey(cx, cz);
      let m = this.modsByChunk.get(ck);
      if (!m) { m = new Map(); this.modsByChunk.set(ck, m); }
      m.set(`${lx},${y},${lz}`, [lx, y, lz, id]);
    }
    if (ch.meshed) {
      const sy = y >> 4;
      this.markDirty(cx, cz, sy);
      if (lx === 0) this.markDirty(cx - 1, cz, sy);
      if (lx === 15) this.markDirty(cx + 1, cz, sy);
      if (lz === 0) this.markDirty(cx, cz - 1, sy);
      if (lz === 15) this.markDirty(cx, cz + 1, sy);
      if ((y & 15) === 0) this.markDirty(cx, cz, sy - 1);
      if ((y & 15) === 15) this.markDirty(cx, cz, sy + 1);
    }
  }

  importMods(mods: [number, number, number, number][]): void {
    for (const [x, y, z, id] of mods) {
      if (x < 0 || z < 0 || x >= WS || z >= WS || y < 0 || y >= WH) continue;
      this.modified.set(`${x},${y},${z}`, id);
      const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15;
      const ck = this.chunkKey(cx, cz);
      let m = this.modsByChunk.get(ck);
      if (!m) { m = new Map(); this.modsByChunk.set(ck, m); }
      m.set(`${lx},${y},${lz}`, [lx, y, lz, id]);
    }
  }
  exportMods(): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const [key, id] of this.modified) {
      const [x, y, z] = key.split(',').map(Number);
      out.push([x, y, z, id]);
    }
    return out;
  }

  applySavedModsToLoaded(): void {
    for (const ch of this.chunks.values()) {
      const mods = this.modsByChunk.get(this.chunkKey(ch.cx, ch.cz));
      if (!mods) continue;
      for (const [x, y, z, id] of mods.values()) ch.data[(y << 8) | (z << 4) | x] = id;
    }
  }

  // -------------------------------------------------------------------------
  // Meshing
  // -------------------------------------------------------------------------
  private markDirty(cx: number, cz: number, sy: number): void {
    if (sy < 0 || sy > 15) return;
    this.dirty.add(`${cx},${sy},${cz}`);
  }

  flushDirty(): void {
    if (!this.dirty.size) return;
    for (const key of this.dirty) {
      const [cx, sy, cz] = key.split(',').map(Number);
      const ch = this.chunks.get(this.chunkKey(cx, cz));
      if (!ch || !ch.meshed) continue;
      this.buildSectionMesh(ch, sy);
    }
    this.dirty.clear();
  }

  private buildSectionMesh(ch: Chunk, sy: number): void {
    const cx = ch.cx, cz = ch.cz;
    const data = ch.data;
    const left = cx > 0 ? this.ensureChunk(cx - 1, cz) : null;
    const right = cx < WS / CS - 1 ? this.ensureChunk(cx + 1, cz) : null;
    const back = cz > 0 ? this.ensureChunk(cx, cz - 1) : null;
    const front = cz < WS / CS - 1 ? this.ensureChunk(cx, cz + 1) : null;
    const opaque: GeoBuf = { pos: [], uv: [], col: [], idx: [] };
    const water: GeoBuf = { pos: [], uv: [], col: [], idx: [] };
    const emissive: GeoBuf = { pos: [], uv: [], col: [], idx: [] };
    const y0 = sy * CS;
    const neighbor = (lx: number, ly: number, lz: number, y: number, face: number): number => {
      // face: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
      if (face === 2) return y < 255 ? data[((y + 1) << 8) | (lz << 4) | lx] : B.AIR;
      if (face === 3) return y > 0 ? data[((y - 1) << 8) | (lz << 4) | lx] : B.BEDROCK;
      if (face === 0) {
        if (lx < 15) return data[(y << 8) | (lz << 4) | (lx + 1)];
        return right ? right.data[(y << 8) | (lz << 4)] : B.AIR;
      }
      if (face === 1) {
        if (lx > 0) return data[(y << 8) | (lz << 4) | (lx - 1)];
        return left ? left.data[(y << 8) | (lz << 4) | 15] : B.AIR;
      }
      if (face === 4) {
        if (lz < 15) return data[(y << 8) | ((lz + 1) << 4) | lx];
        return front ? front.data[(y << 8) | lx] : B.AIR;
      }
      if (lz > 0) return data[(y << 8) | ((lz - 1) << 4) | lx];
      return back ? back.data[(y << 8) | (15 << 4) | lx] : B.AIR;
    };
    const emit = (buf: GeoBuf, lx: number, ly: number, lz: number, face: number, tile: number, shade: number, blockId: number): void => {
      const f = FACES[face];
      const [u0, v0, u1, v1] = tileUV(tile);
      const base = buf.pos.length / 3;
      for (let k = 0; k < 4; k++) {
        const v = f.v[k];
        buf.pos.push(lx + v[0], ly + v[1], lz + v[2]);
        buf.uv.push(f.uv[k][0] ? u1 : u0, f.uv[k][1] ? v1 : v0);
        // subtle per-face tint so adjacent blocks read clearly
        const t = 0.96 + ((lx * 13 + lz * 7 + ly * 5 + blockId * 3) & 7) * 0.008;
        const s = shade * t;
        buf.col.push(s, s, s);
      }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (let ly = 0; ly < CS; ly++) {
      const y = y0 + ly;
      for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
        const id = data[(y << 8) | (lz << 4) | lx];
        if (id === B.AIR) continue;
        const def = BLOCKS[id];
        if (id === B.WATER) {
          for (let face = 0; face < 6; face++) {
            const n = neighbor(lx, ly, lz, y, face);
            if (n === B.WATER) continue;
            if (visOpaque(n)) continue;
            emit(water, lx, ly, lz, face, def.tiles[face === 2 ? 0 : face === 3 ? 2 : 1], face === 2 ? 1.0 : 0.85, id);
          }
          continue;
        }
        const buf = def.emissive ? emissive : opaque;
        for (let face = 0; face < 6; face++) {
          const n = neighbor(lx, ly, lz, y, face);
          if (n === id) continue;
          if (visOpaque(n)) continue;
          const tile = face === 2 ? def.tiles[0] : face === 3 ? def.tiles[2] : def.tiles[1];
          emit(buf, lx, ly, lz, face, tile, FACES[face].shade, id);
        }
      }
    }
    const old = ch.sections.get(sy);
    if (old) {
      for (const m of [old.opaque, old.water, old.emissive]) {
        if (m) { this.scene.remove(m); m.geometry.dispose(); }
      }
    }
    const section: SectionMeshes = {};
    const make = (buf: GeoBuf, mat: THREE.Material, shadows: boolean, order?: number): THREE.Mesh | undefined => {
      if (!buf.idx.length) return undefined;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
      g.setIndex(buf.idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.position.set(cx * CS, y0, cz * CS);
      m.castShadow = shadows; m.receiveShadow = shadows;
      m.matrixAutoUpdate = false; m.updateMatrix();
      if (order !== undefined) m.renderOrder = order;
      this.scene.add(m);
      return m;
    };
    section.opaque = make(opaque, this.mats.opaque, true);
    section.emissive = make(emissive, this.mats.emissive, false);
    section.water = make(water, this.mats.water, false, 2);
    ch.sections.set(sy, section);
  }

  private loadChunkMeshes(ch: Chunk): void {
    if (ch.meshed) return;
    ch.meshed = true;
    for (let sy = 0; sy < 16; sy++) this.buildSectionMesh(ch, sy);
  }

  private unloadChunkMesh(ch: Chunk): void {
    for (const sec of ch.sections.values()) {
      for (const m of [sec.opaque, sec.water, sec.emissive]) {
        if (m) { this.scene.remove(m); m.geometry.dispose(); }
      }
    }
    ch.sections.clear();
    ch.meshed = false;
  }

  /** Loads all chunks inside the radius synchronously. Used by the loading screen. */
  loadRadiusSync(px: number, pz: number, radius: number, onProgress?: (p: number) => void): void {
    const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS);
    const list: [number, number, number][] = [];
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dz * dz > (radius + 0.5) * (radius + 0.5)) continue;
      list.push([pcx + dx, pcz + dz, dx * dx + dz * dz]);
    }
    list.sort((a, b) => a[2] - b[2]);
    let done = 0;
    for (const [cx, cz] of list) {
      const ch = this.ensureChunk(cx, cz);
      if (ch && !ch.meshed) this.loadChunkMeshes(ch);
      done++;
      if (onProgress && (done % 4 === 0 || done === list.length)) onProgress(done / list.length);
    }
    this.lastStreamKey = `${pcx},${pcz},${radius}`;
  }

  /** Streams chunks near the player with a small frame budget. Returns true when all are loaded. */
  streamTick(px: number, pz: number, radius: number, budgetMs = 6): boolean {
    const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS);
    const key = `${pcx},${pcz},${radius}`;
    if (key !== this.lastStreamKey) {
      this.lastStreamKey = key;
      this.pendingChunks = [];
      for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dz * dz > (radius + 0.6) * (radius + 0.6)) continue;
        const cx = pcx + dx, cz = pcz + dz;
        if (cx < 0 || cz < 0 || cx >= WS / CS || cz >= WS / CS) continue;
        const ch = this.chunks.get(this.chunkKey(cx, cz));
        if (!ch || !ch.meshed) this.pendingChunks.push([cx, cz]);
      }
      this.pendingChunks.sort((a, b) => ((a[0] - pcx) ** 2 + (a[1] - pcz) ** 2) - ((b[0] - pcx) ** 2 + (b[1] - pcz) ** 2));
      // unload distant chunks
      for (const [k, ch] of this.chunks) {
        if (Math.abs(ch.cx - pcx) > radius + 1 || Math.abs(ch.cz - pcz) > radius + 1) {
          this.unloadChunkMesh(ch);
          this.chunks.delete(k);
        }
      }
    }
    const start = performance.now();
    while (this.pendingChunks.length) {
      const [cx, cz] = this.pendingChunks[0];
      const ch = this.ensureChunk(cx, cz);
      if (ch && !ch.meshed) this.loadChunkMeshes(ch);
      this.pendingChunks.shift();
      if (performance.now() - start > budgetMs) break;
    }
    return this.pendingChunks.length === 0;
  }

  dispose(): void {
    for (const ch of this.chunks.values()) this.unloadChunkMesh(ch);
    this.chunks.clear();
  }

  // -------------------------------------------------------------------------
  // Queries: raycast, heights, collision helpers
  // -------------------------------------------------------------------------
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, step = 0.06): VoxelHit | null {
    let px = 0, py = 0, pz = 0;
    const len = dir.length() || 1;
    const dx = dir.x / len, dy = dir.y / len, dz = dir.z / len;
    for (let d = 0.02; d <= maxDist; d += step) {
      const x = Math.floor(origin.x + dx * d), y = Math.floor(origin.y + dy * d), z = Math.floor(origin.z + dz * d);
      if (y < 0 || y >= WH) return null;
      if (x === px && y === py && z === pz) continue;
      const id = this.getBlock(x, y, z);
      if (id !== B.AIR && id !== B.WATER && id !== B.LAVA) {
        let nx = px - x, ny = py - y, nz = pz - z;
        if (nx === 0 && ny === 0 && nz === 0) { nx = 0; ny = 1; nz = 0; }
        px = x; py = y; pz = z;
        return { x, y, z, nx, ny, nz, id, dist: d };
      }
      if (id === B.WATER || id === B.LAVA) {
        let nx = px - x, ny = py - y, nz = pz - z;
        if (nx === 0 && ny === 0 && nz === 0) { nx = 0; ny = 1; nz = 0; }
        px = x; py = y; pz = z;
        return { x, y, z, nx, ny, nz, id, dist: d };
      }
      px = x; py = y; pz = z;
    }
    return null;
  }

  /** Raycast that ignores liquids and world geometry is stopped at edge. */
  raycastSolid(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): VoxelHit | null {
    const hit = this.raycast(origin, dir, maxDist);
    if (!hit) return null;
    if (hit.id === B.WATER || hit.id === B.LAVA) return null;
    return hit;
  }

  topSolidY(x: number, z: number, fromY = WH - 1): number {
    const xi = Math.floor(x), zi = Math.floor(z);
    for (let y = Math.min(WH - 1, Math.floor(fromY)); y >= 0; y--) {
      const id = this.getBlock(xi, y, zi);
      if (isSolidBlock(id)) return y + 1;
    }
    return 1;
  }

  /** Finds a walkable floor at or below fromY, within maxDrop blocks. Returns feet height or null. */
  floorBelow(x: number, z: number, fromY: number, maxDrop = 4): number | null {
    const xi = Math.floor(x), zi = Math.floor(z);
    const start = Math.min(WH - 2, Math.ceil(fromY));
    for (let y = start; y >= Math.max(1, start - maxDrop); y--) {
      const id = this.getBlock(xi, y - 1, zi);
      const above = this.getBlock(xi, y, zi);
      const above2 = this.getBlock(xi, y + 1, zi);
      if (isSolidBlock(id) && !isSolidBlock(above) && !isSolidBlock(above2)) return y;
    }
    return null;
  }

  isSolidAt(x: number, y: number, z: number): boolean { return isSolidBlock(this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))); }

  /** Render-only column map for the minimap. */
  makeMapCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = 160; c.height = 160;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(160, 160);
    for (let py = 0; py < 160; py++) for (let px = 0; px < 160; px++) {
      const x = Math.min(WS - 1, Math.floor(px * WS / 160)), z = Math.min(WS - 1, Math.floor(py * WS / 160));
      const b = this.biomes[x + z * WS];
      const h = this.heights[x + z * WS];
      const col = BIOMES[b].color;
      const f = 0.82 + clamp((h - 190) / 200, 0, 0.3) + (hash2(x, z, this.seed) - 0.5) * 0.08;
      const r = Math.min(255, parseInt(col.slice(1, 3), 16) * f), g = Math.min(255, parseInt(col.slice(3, 5), 16) * f), bl = Math.min(255, parseInt(col.slice(5, 7), 16) * f);
      img.data[(py * 160 + px) * 4] = r; img.data[(py * 160 + px) * 4 + 1] = g; img.data[(py * 160 + px) * 4 + 2] = bl; img.data[(py * 160 + px) * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
}
