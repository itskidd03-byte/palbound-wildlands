import * as THREE from 'three';
import {
  B, BIOMES, BLOCKS, WORLD_SIZE, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, BEDROCK_Y,
  isSolidBlock, type BiomeDef, type TreeKind,
} from './data';
import { fbm2, noise2, noise3, hash2, hash3, clamp, smoothstep, RNG } from './core/rng';
import { tileUV, type VoxelMaterials } from './textures';

const WS = WORLD_SIZE, CS = CHUNK_SIZE, WH = WORLD_HEIGHT;
export type ChunkKey = string;
export interface VoxelHit { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: number; dist: number }
export interface POI { id: string; kind: string; name: string; x: number; y: number; z: number; loot?: number; boss?: boolean; danger?: boolean; desc: string }
export interface OreVein { y: number; ore: number }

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
  readonly spawn = { x: 128.5, y: 220, z: 128.5 };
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
        const x = Math.floor(128 + Math.cos(ang) * r), z = Math.floor(128 + Math.sin(ang) * r);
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
        const x = Math.floor(128 + Math.cos(a) * r), z = Math.floor(128 + Math.sin(a) * r);
        if (x < 4 || z < 4 || x > WS - 5 || z > WS - 5) continue;
        if (this.biomes[x + z * WS] !== 0 && this.heights[x + z * WS] > SEA_LEVEL + 1) { best = { x, z, score: 0 }; break outer; }
      }
    }
    const bx = best?.x ?? 128, bz = best?.z ?? 128;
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
  private findSite(rng: RNG, allowed: string[], minDist: number, maxDist: number, minFromSpawn = 24, rawClear = 8): { x: number; z: number; h: number } | null {
    for (let tries = 0; tries < 240; tries++) {
      const ang = rng.next() * Math.PI * 2;
      const r = minDist + rng.next() * (maxDist - minDist);
      const x = Math.floor(128 + Math.cos(ang) * r), z = Math.floor(128 + Math.sin(ang) * r);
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

    // ---- Villages ----------------------------------------------------------
    const villageNames = ['Willowmere Ruins', 'Ashford Hollow', 'Mossbell Hamlet', 'Dunewatch Remains'];
    for (let v = 0; v < 4; v++) {
      const site = this.findSite(rng, ['plains', 'forest', 'highlands', 'pine_forest'], 26, 112, 28, 14);
      if (!site) continue;
      const { x: vx, z: vz } = site;
      const by = site.h + 1;
      const houses: [number, number, number, number][] = [[-6, -5, 5, 4], [4, -5, 5, 5], [-1, 4, 6, 4]];
      for (const [ox, oz, w, d] of houses) {
        const x0 = vx + ox, z0 = vz + oz;
        for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) {
          for (let fy = by - 4; fy <= by; fy++) pos(x0 + dx, fy, z0 + dz, rng.next() > 0.3 ? B.STONE_BRICKS : B.MOSSY_STONE);
          pos(x0 + dx, by + 1, z0 + dz, B.PLANKS);
          clearAbove(x0 + dx, z0 + dz, by + 2, by + 10);
        }
        for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) {
          const edge = dx === 0 || dz === 0 || dx === w - 1 || dz === d - 1;
          if (!edge) continue;
          const corner = (dx === 0 || dx === w - 1) && (dz === 0 || dz === d - 1);
          const door = dz === d - 1 && dx === Math.floor(w / 2);
          const window = dz === 0 && dx === Math.floor(w / 2);
          for (let h = 1; h <= 3; h++) {
            if (door && h <= 2) continue;
            if (window && h === 2) { pos(x0 + dx, by + 1 + h, z0 + dz, B.GLASS); continue; }
            pos(x0 + dx, by + 1 + h, z0 + dz, corner ? B.OAK_LOG : (h === 3 ? B.STONE_BRICKS : B.PLANKS));
          }
        }
        for (let dx = -1; dx <= w; dx++) for (let dz = -1; dz <= d; dz++) {
          const inside = dx >= 0 && dz >= 0 && dx < w && dz < d;
          if (inside) pos(x0 + dx, by + 5, z0 + dz, rng.next() > 0.35 ? B.BRICKS : B.STONE_BRICKS); else pos(x0 + dx, by + 5, z0 + dz, B.STONE_BRICKS);
          if (dx >= 1 && dz >= 1 && dx < w - 1 && dz < d - 1) { pos(x0 + dx, by + 6, z0 + dz, B.BRICKS); pos(x0 + dx, by + 7, z0 + dz, B.BRICKS); }
          clearAbove(x0 + dx, z0 + dz, by + 8, by + 14);
        }
      }
      // a little central well / plaza marker
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { pos(vx + dx, by, vz + dz, B.STONE_BRICKS); pos(vx + dx, by + 2, vz + dz, B.STONE_BRICKS); }
      pos(vx, by + 1, vz - 1, B.WATER); pos(vx, by + 2, vz, B.AIR); pos(vx, by + 3, vz, B.AIR);
      pos(vx + 2, by + 2, vz, B.MOSSY_STONE);
      const name = villageNames[v % villageNames.length];
      poi('village', name, vx + 0.5, by + 1, vz + 1.8, 'An abandoned village. Search the cache and rebuild it as an outpost.', { loot: 2 });
    }

    // ---- Ancient ruins -----------------------------------------------------
    for (let i = 0; i < 7; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'jungle', 'desert', 'highlands', 'mountain'], 20, 114, 20, 9);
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

    // ---- Enemy camps -------------------------------------------------------
    for (let i = 0; i < 3; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'desert', 'volcanic', 'swamp', 'highlands'], 30, 116, 34, 8);
      if (!site) continue;
      const { x, z, h } = site;
      const by = h + 1;
      for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
        if (dx * dx + dz * dz <= 20) { pos(x + dx, by, z + dz, rng.next() > 0.3 ? B.ASH : B.BASALT); for (let y = by + 1; y <= by + 5; y++) pos(x + dx, y, z + dz, B.AIR); }
      }
      for (let a = 0; a < 16; a++) {
        if (a % 3 === 0) continue;
        const px = x + Math.round(Math.cos((a / 16) * Math.PI * 2) * 5), pz = z + Math.round(Math.sin((a / 16) * Math.PI * 2) * 5);
        const ph = 2 + Math.floor(rng.next() * 2);
        for (let y = 1; y <= ph; y++) pos(px, by + y, pz, B.DARK_LOG);
        pos(px, by + ph + 1, pz, B.OBSIDIAN);
      }
      pos(x - 2, by + 1, z - 2, B.DARK_LOG); pos(x - 2, by + 2, z - 2, B.BASALT);
      poi('camp', `Raider Camp ${i + 1}`, x + 0.5, by + 1, z + 1.6, 'A hostile camp. Zombies gather here at night. Break their cache!', { loot: 2, danger: true });
    }

    // ---- Ancient groves ------------------------------------------------------
    for (let i = 0; i < 3; i++) {
      const site = this.findSite(rng, ['forest', 'plains', 'jungle', 'highlands'], 22, 108, 32, 7);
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
    const dungeonNames = ['Hollow Deep', 'Sunken Vault'];
    const dungeonFloors = [56, 26];
    for (let i = 0; i < 2; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'highlands', 'desert', 'pine_forest', 'mountain', 'jungle', 'snowy'], 34, 110, 46, 12);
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
    for (let i = 0; i < 3; i++) {
      const site = this.findSite(rng, ['plains', 'forest', 'highlands', 'mountain', 'desert', 'pine_forest'], 22, 110, 30, 16);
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
      // ore veins: 5 deterministic short veins per column
      const veins: OreVein[] = [];
      const rng = new RNG(Math.floor(hash2(wx, wz, seed + 1717) * 1e9));
      const maxDepth = Math.max(6, h - 6);
      if (!isWaterColumn) {
        for (let v = 0; v < 5; v++) {
          const depth = 6 + Math.pow(rng.next(), 0.85) * (maxDepth - 8);
          veins.push({ y: Math.floor(h - depth), ore: this.pickOre(depth, rng.next()) });
        }
      }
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
      const x = Math.min(WS - 1, Math.floor(px * 1.6)), z = Math.min(WS - 1, Math.floor(py * 1.6));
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
