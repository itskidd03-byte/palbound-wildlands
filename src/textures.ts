import * as THREE from 'three';
import { T } from './data';

// All 64 block textures are painted at runtime into one original pixel-art atlas.
interface TileDef { name: string; base: string; pattern: string; accent: string }
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = (h: string, f: number): string => {
  const [r, g, b] = hex(h);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
};

const stone = (base: string): TileDef => ({ name: 'stone', base, pattern: 'stone', accent: '#00000022' });
export const TILE_DEFS: TileDef[] = [];
const add = (name: string, base: string, pattern = 'noise', accent = '#00000022'): void => { TILE_DEFS.push({ name, base, pattern, accent }); };

add('grass_top', '#66b74b', 'grass_top', '#9fe062');
add('grass_side', '#8b5e3c', 'grass_side', '#66b74b');
add('dirt', '#8b5e3c', 'dirt', '#6a452b');
add('stone', '#8b9199', 'stone', '#5f666e');
add('granite', '#9a6c66', 'speckle', '#d4a69c');
add('limestone', '#d6cfae', 'stone', '#a79f84');
add('slate', '#4e5968', 'stone', '#313a47');
add('marble', '#e4e2dc', 'marble', '#aeb6c4');
add('sand', '#dfc57e', 'dunes', '#f6e6ad');
add('sandstone_top', '#d9b266', 'ripple', '#f5d995');
add('sandstone_side', '#c79d58', 'layers', '#edcf8a');
add('gravel', '#85817d', 'pebbles', '#b9b5ad');
add('clay', '#9a9593', 'speckle', '#c9bdb4');
add('mud', '#4d3b2b', 'speckle', '#6f573e');
add('snow', '#e8f4f8', 'snow', '#ffffff');
add('ice', '#9ad9ee', 'ice', '#e4faff');
add('water', '#297fcc', 'water', '#78c9ff');
add('lava', '#ff6a1c', 'lava', '#ffd84a');
add('magma', '#3a1c1a', 'magma', '#ff7d2a');
add('obsidian', '#211a33', 'crystal', '#7051b8');
add('bedrock', '#3a3a42', 'pebbles', '#17171d');
add('oak_side', '#7b532e', 'bark', '#a17445');
add('oak_top', '#b38a55', 'rings', '#7b532e');
add('oak_leaves', '#3f8f45', 'leaves', '#79c35d');
add('pine_side', '#5b3e2a', 'bark', '#7e5a3a');
add('pine_top', '#8a6a43', 'rings', '#5b3e2a');
add('pine_leaves', '#2b6746', 'leaves', '#4c9b65');
add('birch_side', '#ddd7c5', 'birch', '#3e3a36');
add('birch_top', '#c9b98f', 'rings', '#8d7f60');
add('birch_leaves', '#6bae4e', 'leaves', '#b0dd6a');
add('dark_side', '#3d2b3a', 'bark', '#64465c');
add('dark_top', '#6e5164', 'rings', '#3d2b3a');
add('dark_leaves', '#463568', 'leaves', '#8d6ec5');
add('jungle_side', '#6d5a34', 'bark', '#9b824e');
add('jungle_top', '#9c834c', 'rings', '#6d5a34');
add('jungle_leaves', '#258a43', 'leaves', '#66cf6e');
add('ancient_side', '#4f4659', 'bark', '#a78cd9');
add('ancient_top', '#8b7ba0', 'rings', '#4f4659');
add('ancient_leaves', '#5e4f8b', 'leaves', '#cfb2ff');
add('coal_ore', '#8b9199', 'ore', '#262930');
add('copper_ore', '#8b9199', 'ore', '#e0864b');
add('iron_ore', '#8b9199', 'ore', '#e9c7a5');
add('silver_ore', '#8b9199', 'ore', '#f3f8ff');
add('gold_ore', '#8b9199', 'ore', '#ffd84d');
add('platinum_ore', '#8b9199', 'ore', '#aeeeff');
add('diamond_ore', '#8b9199', 'ore', '#58e8ee');
add('emerald_ore', '#8b9199', 'ore', '#3ce07e');
add('ruby_ore', '#8b9199', 'ore', '#f34d69');
add('sapphire_ore', '#8b9199', 'ore', '#4f7cff');
add('amethyst_ore', '#8b9199', 'ore', '#b177ff');
add('crystal', '#7b57f2', 'crystal', '#aef5ff');
add('planks', '#b9884f', 'planks', '#d7a96b');
add('stone_bricks', '#7e858d', 'bricks', '#555c64');
add('bricks', '#a94d39', 'bricks', '#6f2e23');
add('concrete', '#a8aaa6', 'speckle', '#c9cbc6');
add('metal_block', '#6f7e8c', 'metal', '#bdcbd7');
add('alloy_block', '#4cb7cb', 'metal', '#e0b8ff');
add('glass', '#9ad9ee', 'glass', '#e7fbff');
add('cactus', '#3f9c58', 'cactus', '#a3e89a');
add('basalt_side', '#3d3f48', 'layers', '#5d606b');
add('basalt_top', '#4a4c55', 'rings', '#2e3038');
add('mossy_stone', '#62735a', 'mossy', '#8ca57f');
add('ash', '#5a5553', 'speckle', '#8e8580');
add('berry_bush', '#356f3f', 'berries', '#e0445c');

if (TILE_DEFS.length !== 64) console.warn('Atlas tile count mismatch', TILE_DEFS.length);

function drawTile(ctx: CanvasRenderingContext2D, def: TileDef, ox: number, oy: number, size: number, tileIndex: number): void {
  const N = 16, px = size / N;
  const [br, bg, bb] = hex(def.base);
  const [ar, ag, ab] = hex(def.accent);
  // deterministic per-tile noise table
  const rnd: number[] = [];
  let h = (tileIndex + 1) * 2654435761;
  for (let i = 0; i < N * N * 4; i++) { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); rnd.push(((h >>> 0) / 4294967296)); }
  const cell = (x: number, y: number, f: number, r = br, g = bg, b = bb, a = 1): void => {
    ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, Math.round(r * f)))},${Math.max(0, Math.min(255, Math.round(g * f)))},${Math.max(0, Math.min(255, Math.round(b * f)))},${a})`;
    ctx.fillRect(ox + x * px, oy + y * px, Math.ceil(px), Math.ceil(px));
  };
  const A = (x: number, y: number, f = 1, a = 1): void => cell(x, y, f, ar, ag, ab, a);
  const Bk = (x: number, y: number, f = 0.7): void => cell(x, y, f);
  const r = (x: number, y: number) => rnd[(y * N + x) & (rnd.length - 1)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = 0.88 + r(x, y) * 0.24;
    const p = def.pattern;
    if (p === 'grass_top') { cell(x, y, n * (r(x + 3, y + 7) > 0.78 ? 1.13 : 1)); if (r(x + 11, y + 2) > 0.86) cell(x, y, 0.8); }
    else if (p === 'grass_side') {
      const top = 4 + Math.floor(r(x, 2) * 2);
      if (y < top) cell(x, y, n * 0.95, ar, ag, ab); else cell(x, y, n);
      if (r(x, 9) > 0.8) Bk(x, y, 0.82);
    }
    else if (p === 'dirt') { cell(x, y, n); if (r(x + 5, y + 1) > 0.86) Bk(x, y, 0.76); if (r(x + 1, y + 8) > 0.93) A(x, y, 0.8); }
    else if (p === 'stone') { const band = Math.sin((x * 0.7 + y * 0.35) + 1.3) * 0.04; cell(x, y, n + band); if (r(x + 3, y + 4) > 0.9) Bk(x, y, 0.82); }
    else if (p === 'speckle') { cell(x, y, n); if (r(x + 7, y + 3) > 0.84) A(x, y, 0.85 + r(x, y) * 0.25); }
    else if (p === 'marble') { const v = Math.sin((x + y) * 0.8) * Math.sin((x - y) * 0.45); cell(x, y, n + v * 0.06); if (Math.abs(v) > 0.9) A(x, y, 0.55, 0.55); }
    else if (p === 'dunes') { cell(x, y, n); if ((Math.sin(x * 0.8 + y * 0.25) + 1) > 1.75) A(x, y, 0.9, 0.7); }
    else if (p === 'ripple') { cell(x, y, n + Math.sin(x * 0.75 + y * 0.4) * 0.04); if ((y + Math.round(Math.sin(x * 0.8))) % 6 === 0) A(x, y, 0.78, 0.6); }
    else if (p === 'layers') { cell(x, y, n); if (y % 4 === 0) Bk(x, y, 0.72); if (y % 4 === 1) A(x, y, 1, 0.25); }
    else if (p === 'pebbles') { cell(x, y, n); const chunk = r(x >> 1, y >> 1); if (chunk > 0.62) A(x, y, 0.55 + chunk * 0.4, 0.55); if (chunk < 0.2) Bk(x, y, 0.6); }
    else if (p === 'snow') { cell(x, y, n); if (r(x + 2, y + 9) > 0.93) A(x, y, 1); if (r(x, y) < 0.05) cell(x, y, 0.86); }
    else if (p === 'ice') { cell(x, y, n); if ((x + y) % 7 === 0 || (x - y + 32) % 9 === 0) A(x, y, 0.9, 0.55); if (r(x, y) > 0.86) cell(x, y, 1.15); }
    else if (p === 'water') { cell(x, y, 0.9 + Math.sin(x * 0.6 + y * 0.3) * 0.1); if ((y + Math.round(Math.sin(x * 0.7) * 2)) % 5 === 0) A(x, y, 0.9, 0.55); }
    else if (p === 'lava') { const v = Math.sin(x * 0.45 + y * 0.2) + Math.sin(y * 0.6); cell(x, y, 1); if (v > 0.7) cell(x, y, 1, 255, 240, 120); else if (v < -0.9) cell(x, y, 0.72, 190, 50, 10); }
    else if (p === 'magma') { cell(x, y, n); const crack = Math.abs(Math.sin(x * 0.55) + Math.cos(y * 0.65)) < 0.24; if (crack) cell(x, y, 1, ar, ag, ab); }
    else if (p === 'crystal') { cell(x, y, 0.8 + Math.abs(Math.sin(x * 0.6 + y * 0.4)) * 0.4); if ((x + y) % 6 === 1 || Math.abs(x - y) === 0) A(x, y, 1, 0.85); }
    else if (p === 'bark') { cell(x, y, n * (0.9 + 0.12 * Math.sin(x * 1.3))); if (r(x, y >> 2) > 0.83) Bk(x, y, 0.68); if (x % 5 === 0) A(x, y, 0.85, 0.5); }
    else if (p === 'rings') { const d = Math.hypot(x - 7.5, y - 7.5); cell(x, y, n); if (Math.round(d) % 3 === 0) A(x, y, 0.7, 0.65); if (d < 1.6) Bk(x, y, 0.6); }
    else if (p === 'leaves') { cell(x, y, n * (r(x >> 1, y >> 1) > 0.5 ? 1.06 : 0.86)); if (r(x + 4, y + 8) > 0.82) A(x, y, 0.95, 0.8); if (r(x + 9, y + 2) > 0.9) Bk(x, y, 0.62); }
    else if (p === 'birch') { cell(x, y, n); const mark = (y % 5 === 1 && (x + Math.floor(r(y, 3) * 5)) % 7 < 3); if (mark) cell(x, y, 0.5, 55, 50, 45); if (r(x, y) > 0.9) Bk(x, y, 0.85); }
    else if (p === 'ore') { cell(x, y, n); const blob = Math.hypot((x % 5) - 2, (y % 5) - 2); if (blob < 1.25 && r(x + 2, y + 6) > 0.2) cell(x, y, 1, ar, ag, ab); if (blob < 0.7) cell(x, y, 1.25, Math.min(255, ar + 50), Math.min(255, ag + 50), Math.min(255, ab + 50)); }
    else if (p === 'planks') { const board = y % 4; cell(x, y, n * (board === 0 ? 0.74 : board === 1 ? 1.06 : 0.96)); if (x === (y < 8 ? 5 : 11)) Bk(x, y, 0.62); if (r(x, y >> 1) > 0.9) A(x, y, 0.8, 0.5); }
    else if (p === 'bricks') { const row = Math.floor(y / 4); const off = row % 2 === 0 ? 0 : 4; cell(x, y, n * (y % 4 === 0 || (x + off) % 8 === 0 ? 0.8 : 1)); if (y % 4 === 0 || (x + off) % 8 === 0) A(x, y, 0.62, 0.9); }
    else if (p === 'metal') { cell(x, y, n * (0.92 + 0.1 * Math.sin(x * 0.8 + y * 0.5))); if (x === 0 || y === 0 || x === 1) Bk(x, y, 0.62); if (x === 2 && y === 2) A(x, y, 1.2); if (x === 13 && y === 13) A(x, y, 1.2); }
    else if (p === 'glass') { cell(x, y, n * 0.85 + 0.15, 154, 217, 238, 0.34); if (x === 0 || y === 0 || x === 15 || y === 15) A(x, y, 0.95, 0.9); if ((x + y === 8) || (x + y === 9) || (x + y === 10 && x < 9)) cell(x, y, 1.3, 240, 252, 255, 0.65); }
    else if (p === 'cactus') { cell(x, y, n * (x % 4 === 1 ? 0.78 : 1)); if (x % 4 === 1 && y % 3 === 0) A(x, y, 1, 0.8); }
    else if (p === 'mossy') { cell(x, y, n); const m = Math.sin(x * 0.6 + y * 0.4) * Math.sin(y * 0.7); if (m > 0.25) cell(x, y, 0.9, 100, 140, 82); if (r(x, y) > 0.9) Bk(x, y, 0.73); }
    else if (p === 'berries') { cell(x, y, n * (r(x >> 1, y >> 1) > 0.5 ? 1.05 : 0.85)); if (r(x + 3, y + 5) > 0.84) A(x, y, 0.95, 0.9); for (const [bx, by] of [[3, 4], [10, 3], [6, 10], [12, 11], [2, 13], [9, 14]]) if (x === bx && y === by) { cell(x, y, 1, ar, ag, ab); cell(x, y, 1.25, 255, 150, 160); } }
    else cell(x, y, n);
  }
}

export interface VoxelMaterials { opaque: THREE.MeshLambertMaterial; water: THREE.MeshPhongMaterial; emissive: THREE.MeshBasicMaterial; atlas: THREE.CanvasTexture; updateWater: (t: number) => void; emissivePulse: (t: number) => void }

export function createVoxelMaterials(maxAniso = 4): VoxelMaterials {
  const TILE = 64, SIZE = 512;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, SIZE, SIZE);
  TILE_DEFS.forEach((def, i) => {
    const ox = (i % 8) * TILE, oy = Math.floor(i / 8) * TILE;
    // background bleed padding to avoid mip seams
    ctx.fillStyle = def.base; ctx.fillRect(ox, oy, TILE, TILE);
    drawTile(ctx, def, ox, oy, TILE, i);
  });
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = maxAniso;
  atlas.needsUpdate = true;

  const opaque = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
  const emissive = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, toneMapped: false });
  const water = new THREE.MeshPhongMaterial({
    map: atlas, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false,
    shininess: 110, specular: new THREE.Color('#c8f2ff'),
  });
  const waterUniforms: { value: number }[] = [];
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    waterUniforms.push(shader.uniforms.uTime);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float uTime;\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wx = position.x + modelMatrix[3].x;
        float wz = position.z + modelMatrix[3].z;
        transformed.y += sin(wx * 0.55 + wz * 0.35 + uTime * 1.7) * 0.035 + cos(wx * 0.23 - wz * 0.45 + uTime * 1.1) * 0.025;`);
  };
  water.customProgramCacheKey = () => 'palbound-water-v1';
  return {
    opaque, water, emissive, atlas,
    updateWater: (t: number) => { for (const u of waterUniforms) u.value = t; },
    emissivePulse: (t: number) => { const k = 0.9 + Math.sin(t * 2.2) * 0.1; emissive.color.setRGB(k, k, k); },
  };
}

export function tileUV(tile: number): [number, number, number, number] {
  const col = tile % 8, row = Math.floor(tile / 8), pad = 0.004;
  return [col / 8 + pad, 1 - (row + 1) / 8 + pad, (col + 1) / 8 - pad, 1 - row / 8 - pad];
}
