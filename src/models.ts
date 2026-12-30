import * as THREE from 'three';
import { ITEMS, ELEMENT_COLORS } from './data';
import { palPalette, type PalSpecies, type Archetype } from './paldata';

// ---------------------------------------------------------------------------
// Shared low-poly geometry and flat-shaded material caches
// ---------------------------------------------------------------------------
export const G = {
  ico: new THREE.IcosahedronGeometry(1, 1),
  icoLow: new THREE.IcosahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  dodec: new THREE.DodecahedronGeometry(1, 0),
  tetra: new THREE.TetrahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 6),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 7),
  cylTaper: new THREE.CylinderGeometry(0.85, 1, 1, 7),
  torus: new THREE.TorusGeometry(1, 0.14, 6, 16),
  plane: new THREE.PlaneGeometry(1, 1),
};

const lamCache = new Map<string, THREE.MeshLambertMaterial>();
const glowCache = new Map<string, THREE.MeshBasicMaterial>();

export function lam(color: string, opts: { emissive?: string; ei?: number; opacity?: number; side?: THREE.Side } = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${opts.emissive || ''}|${opts.ei || 0}|${opts.opacity ?? 1}|${opts.side ?? 0}`;
  let m = lamCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true });
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.ei ?? 0.5; }
    if (opts.opacity !== undefined && opts.opacity < 1) { m.transparent = true; m.opacity = opts.opacity; m.depthWrite = false; }
    if (opts.side !== undefined) m.side = opts.side;
    lamCache.set(key, m);
  }
  return m;
}
export function glow(color: string, opacity = 1, side: THREE.Side = THREE.FrontSide): THREE.MeshBasicMaterial {
  const key = `${color}|${opacity}|${side}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    if (opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
    m.side = side;
    glowCache.set(key, m);
  }
  return m;
}

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, mode: 'lam' | 'glow' | 'wing' = 'lam', glowColor?: string): THREE.Mesh {
  const mat = mode === 'glow' ? glow(glowColor || color) : mode === 'wing' ? lam(color, { opacity: 0.82, side: THREE.DoubleSide }) : lam(color);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  if (mode === 'glow') m.userData.noShadow = true;
  parent.add(m);
  return m;
}
function group(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g;
}
function eyes(head: THREE.Object3D, y: number, z: number, sep: number, glowColor?: string): void {
  for (const s of [-1, 1]) {
    if (glowColor) {
      part(head, G.ico, glowColor, s * sep, y, z, 0.075, 0.085, 0.05, 0, 0, 0, 'glow');
    } else {
      part(head, G.ico, '#ffffff', s * sep, y, z, 0.078, 0.095, 0.055);
      part(head, G.ico, '#1a1a24', s * sep, y, z - 0.045, 0.043, 0.058, 0.035);
      part(head, G.ico, '#ffffff', s * sep - 0.02, y + 0.025, z - 0.07, 0.016, 0.02, 0.012, 0, 0, 0, 'glow');
    }
  }
}

export interface WingRef { obj: THREE.Object3D; side: number; base: number }
export interface CreatureModel {
  root: THREE.Group;
  kind: 'pal' | 'zombie' | 'player';
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  wings: WingRef[];
  tail?: THREE.Object3D | null;
  head?: THREE.Object3D | null;
  body?: THREE.Object3D | null;
  hover: number;
  height: number;
  extra?: Record<string, THREE.Object3D>;
}

function finish(root: THREE.Group): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      if (m.userData.noShadow || (m.material as THREE.Material).transparent) { m.castShadow = false; m.receiveShadow = false; }
      else { m.castShadow = true; m.receiveShadow = true; }
    }
  });
}

// ---------------------------------------------------------------------------
// 3D Tools held by the explorer
// ---------------------------------------------------------------------------
export function buildToolMesh(itemId: string | null | undefined): THREE.Group | null {
  const def = itemId ? ITEMS[itemId] : null;
  if (!def) return null;
  const g = new THREE.Group();
  const wood = '#8a5a32', metal = def.c1, trim = def.c2;
  const shape = def.shape;
  if (shape === 'pickaxe' || shape === 'axe' || shape === 'hammer' || shape === 'shovel') {
    part(g, G.box, wood, 0, 0.36, 0, 0.065, 0.82, 0.065);
    if (shape === 'pickaxe') {
      part(g, G.cone4, metal, -0.22, 0.75, 0, 0.08, 0.46, 0.1, 0, 0, Math.PI / 2 + 0.35);
      part(g, G.cone4, metal, 0.22, 0.75, 0, 0.08, 0.46, 0.1, 0, 0, -Math.PI / 2 - 0.35);
      part(g, G.box, metal, 0, 0.73, 0, 0.24, 0.12, 0.14);
    } else if (shape === 'axe') {
      part(g, G.box, metal, 0.16, 0.68, 0, 0.36, 0.3, 0.08);
      part(g, G.cone4, trim, 0.36, 0.68, 0, 0.12, 0.32, 0.09, 0, 0, -Math.PI / 2);
      part(g, G.box, trim, -0.08, 0.68, 0, 0.18, 0.2, 0.1);
    } else if (shape === 'hammer') {
      part(g, G.box, metal, 0, 0.76, 0, 0.5, 0.26, 0.28);
      part(g, G.box, trim, -0.26, 0.76, 0, 0.1, 0.3, 0.32);
      part(g, G.box, trim, 0.26, 0.76, 0, 0.1, 0.3, 0.32);
    } else {
      part(g, G.box, metal, 0, 0.78, 0, 0.32, 0.38, 0.09);
      part(g, G.cone4, trim, 0, 0.98, 0, 0.18, 0.24, 0.09);
    }
  } else if (shape === 'sword') {
    part(g, G.box, wood, 0, 0.1, 0, 0.07, 0.24, 0.07);
    part(g, G.box, trim, 0, 0.24, 0, 0.34, 0.08, 0.1);
    part(g, G.box, metal, 0, 0.68, 0, 0.13, 0.82, 0.045);
    part(g, G.cone4, metal, 0, 1.17, 0, 0.092, 0.24, 0.045);
    part(g, G.box, '#ffffff', 0, 0.68, -0.03, 0.03, 0.74, 0.025, 0, 0, 0, 'glow', '#ffffff');
  } else if (shape === 'bow') {
    part(g, G.torus, wood, 0, 0.4, 0, 0.32, 0.52, 0.3, 0, 0, Math.PI / 2);
    part(g, G.box, trim, 0, 0.4, 0, 0.018, 0.86, 0.018);
  } else if (shape === 'crossbow') {
    part(g, G.box, wood, 0, 0.3, 0, 0.09, 0.74, 0.11);
    part(g, G.box, metal, 0, 0.62, 0, 0.72, 0.07, 0.08);
    part(g, G.box, trim, 0, 0.69, 0, 0.02, 0.02, 0.72);
  } else if (shape === 'sphere') {
    part(g, G.ico, metal, 0, 0.28, 0, 0.2, 0.2, 0.2);
    part(g, G.ico, trim, 0, 0.37, 0, 0.16, 0.13, 0.16);
    part(g, G.torus, '#1a2436', 0, 0.28, 0, 0.19, 0.19, 0.19, Math.PI / 2);
  } else {
    part(g, G.ico, metal, 0, 0.3, 0, 0.2, 0.2, 0.2);
  }
  g.scale.setScalar(0.78);
  return g;
}

// ---------------------------------------------------------------------------
// Third-person explorer
// ---------------------------------------------------------------------------
export function buildPlayerModel(): CreatureModel & { toolGroup: THREE.Group } {
  const root = new THREE.Group();
  const jacket = '#356092', jacketDark = '#25466e', pants = '#474d63', skin = '#e6b58b', hair = '#4b2f22', boots = '#5a3a28', scarf = '#f08a3c';
  const torso = part(root, G.box, jacket, 0, 1.08, 0, 0.56, 0.64, 0.34);
  part(root, G.box, jacketDark, 0, 0.82, 0, 0.58, 0.14, 0.36);
  part(root, G.ico, jacketDark, 0, 1.24, 0.04, 0.36, 0.24, 0.31);
  part(root, G.torus, scarf, 0, 1.4, 0.02, 0.25, 0.24, 0.42, Math.PI / 2);
  part(root, G.box, scarf, 0.22, 1.22, 0.16, 0.12, 0.46, 0.08, 0.12, 0, -0.15);
  // backpack
  const pack = group(root, 0, 1.1, 0.3);
  part(pack, G.box, '#8a5a34', 0, 0, 0, 0.44, 0.5, 0.25);
  part(pack, G.box, '#c89a5c', 0, 0.14, 0.02, 0.46, 0.12, 0.27);
  part(pack, G.cyl, '#d9b078', 0, 0.3, 0, 0.1, 0.54, 0.1, 0, 0, Math.PI / 2);
  part(pack, G.box, '#5a3a28', 0.16, -0.12, 0.13, 0.14, 0.22, 0.04);
  const head = group(root, 0, 1.62, -0.01);
  part(head, G.ico, skin, 0, 0, 0, 0.3, 0.31, 0.28);
  part(head, G.ico, hair, 0, 0.13, 0.04, 0.32, 0.24, 0.3);
  part(head, G.box, hair, 0, 0.12, -0.22, 0.5, 0.14, 0.16, -0.1);
  part(head, G.ico, '#2a1b14', -0.11, 0.02, -0.25, 0.038, 0.048, 0.03);
  part(head, G.ico, '#2a1b14', 0.11, 0.02, -0.25, 0.038, 0.048, 0.03);
  part(head, G.box, '#d99b74', 0, -0.06, -0.28, 0.06, 0.07, 0.06);
  const legs: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const leg = group(root, s * 0.16, 0.78, 0); legs.push(leg);
    part(leg, G.box, pants, 0, -0.35, 0, 0.22, 0.7, 0.24);
    part(leg, G.box, boots, 0, -0.69, -0.05, 0.24, 0.2, 0.34);
    part(leg, G.box, '#2f2a2e', 0, -0.78, -0.06, 0.25, 0.06, 0.36);
  }
  const arms: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const arm = group(root, s * 0.38, 1.32, 0); arms.push(arm);
    part(arm, G.box, jacket, 0, -0.2, 0, 0.18, 0.42, 0.2);
    part(arm, G.box, jacketDark, 0, -0.39, 0, 0.2, 0.07, 0.22);
    part(arm, G.box, skin, 0, -0.52, 0, 0.15, 0.26, 0.17);
    part(arm, G.ico, skin, 0, -0.68, -0.02, 0.11, 0.12, 0.11);
    arm.rotation.x = 0;
  }
  const toolGroup = group(arms[1], 0, -0.68, -0.08);
  toolGroup.rotation.x = Math.PI + 1.3;
  // worn jewelry display: pendant on the chest and a ring on the hand
  const pendant = group(root, 0, 1.3, -0.19);
  part(pendant, G.torus, '#ffd24a', 0, 0.02, 0, 0.13, 0.11, 0.08, Math.PI / 2);
  part(pendant, G.octa, '#9ff4ff', 0, -0.08, -0.02, 0.07, 0.09, 0.05, 0, 0, 0, 'glow');
  const handRing = group(arms[1], 0, -0.64, -0.03);
  part(handRing, G.torus, '#ffd24a', 0, 0, 0, 0.105, 0.105, 0.09, Math.PI / 2);
  part(handRing, G.octa, '#ff8fb5', 0, 0.01, -0.09, 0.04, 0.05, 0.035, 0, 0, 0, 'glow');
  pendant.visible = false; handRing.visible = false;
  finish(root);
  return { root, kind: 'player', legs, arms, wings: [], hover: 0, height: 1.92, toolGroup, extra: { jewelry: pendant, ring: handRing } };
}

// ---------------------------------------------------------------------------
// Villagers, traders, guards and bandits (humanoid NPCs)
// ---------------------------------------------------------------------------
export function buildHumanModel(variant: string): CreatureModel {
  const root = new THREE.Group();
  const isBandit = variant.startsWith('bandit_');
  const banditType = isBandit ? variant.slice(7) : '';
  const traderKind = variant.startsWith('trader_') ? variant.slice(7) : '';
  const skins = ['#e8b98d', '#c98f65', '#9c6a48', '#f0cba4', '#b47e58'];
  const hairs = ['#3a2a1e', '#6b4a2a', '#20181a', '#b56a2c', '#d9c9a8', '#7c8794'];
  const idx = (variant.length * 7 + variant.charCodeAt(0)) % 5;
  let skin = skins[idx], hair = hairs[(idx + 2) % hairs.length];
  let shirt = '#4f8a6a', pants = '#4a4034', hat = '', hatType: 'none' | 'straw' | 'hood' | 'helm' | 'bandana' | 'crown' | 'cap' = 'none';
  if (variant === 'villager') { shirt = ['#a8613c', '#4f7a9a', '#7b5aa0', '#4f8a6a', '#b08a3c'][idx]; pants = '#4a4034'; hatType = idx % 2 ? 'straw' : 'none'; if (hatType === 'straw') hat = '#d9b56a'; }
  else if (variant === 'guard') { shirt = '#4c6a94'; pants = '#333b52'; hatType = 'helm'; hat = '#9aa8b6'; skin = '#d9a47a'; }
  else if (variant.startsWith('trader_')) {
    const looks: Record<string, [string, string, string]> = {
      wood: ['#6b8c3e', '#d9b56a', '#5a4630'], mineral: ['#7a6a5c', '#c9d2dc', '#3f4652'], pal_material: ['#7a4f9a', '#e7b9d9', '#3c3454'],
      general: ['#3f7f9c', '#f0d08a', '#474d63'], advanced: ['#2f6f8f', '#ffd36a', '#2a2f4a'],
      jeweler: ['#7a3f6a', '#ffd24a', '#3a2a44'],
    };
    const lk = looks[traderKind] || looks.general;
    shirt = lk[0]; hat = lk[1]; pants = lk[2]; hatType = 'cap';
    if (traderKind === 'advanced') { hatType = 'crown'; }
    if (traderKind === 'jeweler') { hatType = 'crown'; }
  } else if (variant.startsWith('recruit_')) {
    // Recruited humans keep a distinct outfit that reflects the look they had in the world.
    const look = variant.slice(8);
    const looks: Record<string, [string, string, string, 'straw' | 'cap' | 'helm' | 'bandana' | 'none']> = {
      villager_a: ['#4f8a6a', '#d9b56a', '#4a4034', 'straw'], villager_b: ['#a8613c', '#e6d3a3', '#3f4a5a', 'none'], villager_c: ['#5a7fa8', '#c98f65', '#3f4652', 'cap'],
      guard_v: ['#4c6a94', '#9aa8b6', '#333b52', 'helm'], trader_v: ['#3f7f9c', '#f0d08a', '#474d63', 'cap'], worker_v: ['#8a6a3c', '#e4c36f', '#3a3229', 'bandana'],
    };
    const lk = looks[look] || looks.villager_a;
    shirt = lk[0]; hat = lk[1]; pants = lk[2]; hatType = lk[3]; skin = skins[look.length % skins.length]; hair = hairs[(look.charCodeAt(0)) % hairs.length];
  } else if (isBandit) {
    shirt = { scavenger: '#5c4a3a', raider: '#6a3a34', heavy: '#464c56', archer: '#3f5a3a', scout: '#3a3f4a', captain: '#5a2f4a', leader: '#3d2a52', boss: '#241c30' }[banditType] || '#5c4a3a';
    pants = { scavenger: '#3a332c', raider: '#3a2c2c', heavy: '#2f353d', archer: '#2f3a2e', scout: '#2c3038', captain: '#33203a', leader: '#251b33', boss: '#16121c' }[banditType] || '#3a332c';
    skin = banditType === 'boss' || banditType === 'leader' ? '#8f8f9c' : '#c58f68';
    hair = '#231b1a';
    hatType = banditType === 'heavy' || banditType === 'boss' || banditType === 'captain' ? 'helm' : banditType === 'scout' || banditType === 'archer' ? 'hood' : 'bandana';
    hat = { heavy: '#7a8794', boss: '#3a2a52', captain: '#7a5a2f', scout: '#3a3f4a', archer: '#3f5a3a' }[banditType] || '#8a3a34';
  }
  const scale = banditType === 'heavy' ? 1.14 : banditType === 'boss' ? 1.52 : banditType === 'leader' ? 1.26 : banditType === 'captain' ? 1.16 : banditType === 'scout' ? 0.93 : 1.0;
  part(root, G.box, shirt, 0, 1.08, 0, 0.56, 0.64, 0.34);
  part(root, G.box, '#2a2622', 0, 0.82, 0, 0.58, 0.12, 0.36);
  if (traderKind) part(root, G.box, hat, 0, 1.08, -0.17, 0.12, 0.5, 0.04);
  if (isBandit) {
    part(root, G.box, '#1c1a1c', 0, 1.08, -0.19, 0.7, 0.1, 0.08);
    if (banditType === 'heavy' || banditType === 'captain' || banditType === 'leader' || banditType === 'boss') part(root, G.box, banditType === 'boss' ? '#4a3766' : '#6c7884', 0, 1.1, -0.06, 0.7, 0.52, 0.4);
  }
  const head = group(root, 0, 1.62, -0.01);
  part(head, G.ico, skin, 0, 0, 0, 0.3, 0.31, 0.28);
  if (hatType === 'none') { part(head, G.ico, hair, 0, 0.13, 0.04, 0.32, 0.24, 0.3); }
  else if (hatType === 'straw' || hatType === 'cap') { part(head, G.ico, hair, 0, 0.1, 0.06, 0.31, 0.18, 0.28); part(head, G.cyl, hat, 0, 0.24, 0, 0.46, 0.07, 0.44); part(head, G.cyl, hat, 0, 0.32, 0, 0.28, 0.16, 0.27); }
  else if (hatType === 'hood') { part(head, G.ico, hat, 0, 0.07, 0.06, 0.36, 0.34, 0.34); part(head, G.box, hat, 0, 0.34, 0.1, 0.5, 0.16, 0.3, 0.3); }
  else if (hatType === 'bandana') { part(head, G.ico, hair, 0, 0.13, 0.05, 0.32, 0.22, 0.3); part(head, G.box, hat, 0, 0.1, -0.02, 0.62, 0.14, 0.6); }
  else if (hatType === 'helm') { part(head, G.ico, hat, 0, 0.12, 0.02, 0.35, 0.26, 0.33); part(head, G.box, hat, 0, 0.02, -0.26, 0.12, 0.26, 0.08); }
  else if (hatType === 'crown') { part(head, G.ico, hair, 0, 0.13, 0.05, 0.32, 0.22, 0.3); part(head, G.cyl, hat, 0, 0.3, 0, 0.3, 0.12, 0.28); for (let i = 0; i < 4; i++) part(head, G.cone4, hat, Math.cos(i * Math.PI / 2) * 0.2, 0.4, Math.sin(i * Math.PI / 2) * 0.2, 0.06, 0.16, 0.06); }
  const eyeCol = isBandit ? (banditType === 'boss' ? '#ff4d9e' : '#ff7a4d') : undefined;
  part(head, G.ico, eyeCol || '#2a1b14', -0.11, 0.02, -0.25, eyeCol ? 0.05 : 0.038, eyeCol ? 0.055 : 0.048, 0.03, 0, 0, 0, eyeCol ? 'glow' : 'lam');
  part(head, G.ico, eyeCol || '#2a1b14', 0.11, 0.02, -0.25, eyeCol ? 0.05 : 0.038, eyeCol ? 0.055 : 0.048, 0.03, 0, 0, 0, eyeCol ? 'glow' : 'lam');
  if (isBandit) part(head, G.box, banditType === 'boss' ? '#3a2a52' : '#23201f', 0, -0.13, -0.23, 0.34, 0.12, 0.1);
  const legs: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const leg = group(root, s * 0.16, 0.78, 0); legs.push(leg);
    part(leg, G.box, pants, 0, -0.35, 0, 0.22, 0.7, 0.24);
    part(leg, G.box, isBandit ? '#1f1c1c' : '#4a3a2c', 0, -0.7, -0.05, 0.24, 0.18, 0.33);
  }
  const arms: THREE.Object3D[] = [];
  const sleeve = hatType === 'helm' && isBandit ? '#6c7884' : shirt;
  for (const s of [-1, 1]) {
    const arm = group(root, s * 0.38, 1.32, 0); arms.push(arm);
    part(arm, G.box, sleeve, 0, -0.2, 0, 0.18, 0.42, 0.2);
    part(arm, G.box, skin, 0, -0.52, 0, 0.15, 0.26, 0.17);
    part(arm, G.ico, skin, 0, -0.68, -0.02, 0.11, 0.12, 0.11);
  }
  // held equipment
  const hand = group(arms[1], 0, -0.68, -0.06);
  if (isBandit) {
    if (banditType === 'archer') {
      part(hand, G.torus, '#a9794b', 0, 0.02, -0.05, 0.3, 0.42, 0.3, 0, Math.PI / 2, 0);
      part(hand, G.box, '#e8e0cf', 0, 0, -0.05, 0.02, 0.8, 0.02);
    } else {
      const blade = banditType === 'boss' ? '#ff5c8a' : banditType === 'captain' || banditType === 'leader' ? '#c9d6e3' : '#a9b4c0';
      part(hand, G.box, '#5a3a28', 0, 0.05, 0, 0.07, 0.3, 0.07);
      part(hand, G.box, blade, 0, 0.52, 0, banditType === 'heavy' ? 0.22 : 0.1, banditType === 'heavy' ? 0.9 : 0.95, 0.07);
      if (banditType === 'heavy' || banditType === 'boss') part(hand, G.box, '#6c7884', 0, 0.05, 0, 0.36, 0.16, 0.16);
    }
  } else if (variant === 'guard') {
    part(hand, G.box, '#6a4a30', 0, 0.25, 0, 0.07, 1.3, 0.07);
    part(hand, G.cone4, '#c9d6e3', 0, 1.0, 0, 0.1, 0.36, 0.06);
  } else if (traderKind) {
    part(hand, G.box, '#c9a25c', 0, 0.2, 0, 0.18, 0.26, 0.14);
  }
  root.scale.setScalar(scale);
  finish(root);
  return { root, kind: 'player', legs, arms, wings: [], head, hover: 0, height: 1.92 * scale };
}

// ---------------------------------------------------------------------------
// Procedural Pals: 12 original archetypes x 15 element combinations
// ---------------------------------------------------------------------------
export function buildPalModel(sp: PalSpecies): CreatureModel {
  const pal = palPalette(sp);
  const main = pal.main, accent = pal.accent, belly = pal.belly;
  const root = new THREE.Group();
  const legs: THREE.Object3D[] = [], arms: THREE.Object3D[] = [], wings: WingRef[] = [];
  let tail: THREE.Object3D | null = null, head: THREE.Object3D | null = null;
  let hover = 0, height = 1.4;
  const legBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color = main, foot = accent): THREE.Group => {
    const l = group(root, x, y, z);
    part(l, G.box, color, 0, -sy / 2, 0, sx, sy, sz);
    part(l, G.box, foot, 0, -sy + 0.02, -0.03, sx + 0.03, 0.09, sz + 0.06);
    legs.push(l); return l;
  };
  const armLimb = (x: number, y: number, z: number, upper: number, fore: number, w: number, color = main, handColor = accent, handGeo: THREE.BufferGeometry = G.ico): THREE.Group => {
    const a = group(root, x, y, z);
    part(a, G.box, color, 0, -upper / 2, 0, w, upper, w);
    part(a, handGeo, handColor, 0, -upper - fore / 2, -0.02, w * 1.15, fore, w * 1.15);
    arms.push(a); return a;
  };
  const eyeCol = sp.elements[0] === 'dark' ? accent : sp.elements[0] === 'fire' ? '#ffd36a' : sp.elements[0] === 'electric' ? '#fff3a0' : undefined;
  const arch: Archetype = sp.archetype;

  if (arch === 'critter') {
    height = 1.35;
    part(root, G.ico, main, 0, 0.58, 0, 0.43, 0.4, 0.48);
    part(root, G.ico, belly, 0, 0.52, -0.28, 0.3, 0.26, 0.22);
    head = group(root, 0, 0.99, -0.33);
    part(head, G.ico, main, 0, 0, 0, 0.36, 0.34, 0.34);
    part(head, G.ico, belly, 0, -0.07, -0.23, 0.21, 0.16, 0.16);
    eyes(head, 0.04, -0.29, 0.17, eyeCol);
    for (const s of [-1, 1]) part(head, G.cone, accent, s * 0.22, 0.33, 0.02, 0.12, 0.3, 0.1, 0, 0, s * -0.35);
    part(head, G.cyl, accent, 0, 0.42, -0.02, 0.035, 0.22, 0.035);
    part(head, G.ico, belly, 0.1, 0.52, -0.02, 0.1, 0.055, 0.07, 0, 0, -0.5);
    part(head, G.ico, belly, -0.09, 0.51, -0.02, 0.09, 0.05, 0.07, 0, 0, 0.5);
    legBox(-0.25, 0.34, -0.2, 0.16, 0.3, 0.18); legBox(0.25, 0.34, -0.2, 0.16, 0.3, 0.18);
    legBox(-0.26, 0.34, 0.22, 0.17, 0.3, 0.2); legBox(0.26, 0.34, 0.22, 0.17, 0.3, 0.2);
    tail = group(root, 0, 0.62, 0.42);
    part(tail, G.ico, accent, 0, 0.06, 0.16, 0.13, 0.13, 0.22);
    part(tail, G.cone4, main, 0, 0.13, 0.36, 0.12, 0.28, 0.12, 1.15, 0, 0);
  } else if (arch === 'vulpine') {
    height = 1.32;
    part(root, G.ico, main, 0, 0.6, 0.06, 0.32, 0.3, 0.55);
    part(root, G.ico, belly, 0, 0.5, -0.28, 0.26, 0.23, 0.3);
    head = group(root, 0, 0.94, -0.46);
    part(head, G.ico, main, 0, 0, 0, 0.33, 0.31, 0.31);
    part(head, G.cone, belly, 0, -0.05, -0.35, 0.16, 0.36, 0.13, -Math.PI / 2);
    part(head, G.ico, '#2b2020', 0, -0.04, -0.66, 0.055, 0.05, 0.045);
    eyes(head, 0.06, -0.27, 0.16, eyeCol);
    for (const s of [-1, 1]) {
      part(head, G.cone, main, s * 0.19, 0.33, 0.01, 0.13, 0.35, 0.1, 0, 0, s * -0.16);
      part(head, G.cone, accent, s * 0.19, 0.3, -0.035, 0.075, 0.24, 0.06, 0, 0, s * -0.16);
    }
    legBox(-0.2, 0.42, -0.26, 0.13, 0.38, 0.15); legBox(0.2, 0.42, -0.26, 0.13, 0.38, 0.15);
    legBox(-0.21, 0.42, 0.34, 0.14, 0.4, 0.17); legBox(0.21, 0.42, 0.34, 0.14, 0.4, 0.17);
    tail = group(root, 0, 0.66, 0.54);
    part(tail, G.ico, accent, 0, 0.12, 0.2, 0.2, 0.2, 0.32, -0.35);
    part(tail, G.ico, belly, 0, 0.27, 0.48, 0.14, 0.17, 0.22, -0.3);
    part(tail, G.cone4, accent, 0, 0.46, 0.64, 0.11, 0.26, 0.11, 0.7);
  } else if (arch === 'avian') {
    height = 1.62; hover = 0.12;
    part(root, G.ico, main, 0, 0.98, 0, 0.38, 0.4, 0.43);
    part(root, G.ico, belly, 0, 0.9, -0.24, 0.28, 0.28, 0.25);
    head = group(root, 0, 1.34, -0.22);
    part(head, G.ico, main, 0, 0, 0, 0.28, 0.27, 0.28);
    part(head, G.ico, belly, 0, -0.03, -0.2, 0.19, 0.17, 0.16);
    part(head, G.cone, '#f4bd4c', 0, -0.02, -0.4, 0.11, 0.3, 0.085, -Math.PI / 2);
    eyes(head, 0.07, -0.23, 0.15, eyeCol);
    for (let i = 0; i < 3; i++) part(head, G.cone4, accent, (i - 1) * 0.09, 0.32 - Math.abs(i - 1) * 0.04, 0.04, 0.055, 0.28, 0.055, -0.35, 0, (i - 1) * -0.25);
    for (const s of [-1, 1]) {
      const w = group(root, s * 0.3, 1.06, 0.04);
      part(w, G.icoLow, accent, s * 0.36, 0.03, 0.06, 0.56, 0.07, 0.38);
      part(w, G.icoLow, main, s * 0.24, 0.04, -0.06, 0.34, 0.08, 0.26);
      wings.push({ obj: w, side: s, base: 0.12 });
    }
    for (let i = 0; i < 3; i++) part(root, G.cone4, i === 1 ? accent : main, (i - 1) * 0.14, 0.85, 0.46, 0.09, 0.46, 0.06, 1.0, 0, (i - 1) * -0.22);
    for (const s of [-1, 1]) {
      legBox(s * 0.14, 0.62, 0, 0.06, 0.58, 0.06, accent, '#f4bd4c');
    }
  } else if (arch === 'golem') {
    height = 2.0;
    part(root, G.icoLow, main, 0, 1.05, 0, 0.64, 0.68, 0.52);
    part(root, G.icoLow, accent, 0, 1.06, -0.36, 0.36, 0.4, 0.2);
    part(root, G.octa, glowColorFor(sp), 0, 1.25, -0.42, 0.13, 0.18, 0.08, 0, 0, 0, 'glow');
    head = group(root, 0, 1.64, -0.12);
    part(head, G.box, main, 0, 0, 0, 0.44, 0.38, 0.4);
    part(head, G.box, accent, 0, 0.17, -0.02, 0.52, 0.13, 0.46);
    part(head, G.box, '#1a1c25', 0, -0.01, -0.215, 0.32, 0.14, 0.04);
    eyes(head, 0.0, -0.24, 0.1, glowColorFor(sp));
    for (const s of [-1, 1]) {
      part(root, G.octa, accent, s * 0.48, 1.52, 0.04, 0.14, 0.32, 0.14, 0, 0, s * 0.25);
      part(root, G.octa, glowColorFor(sp), s * 0.58, 1.63, 0.02, 0.075, 0.2, 0.075, 0, 0, s * 0.45, 'glow');
    }
    for (const s of [-1, 1]) armLimb(s * 0.64, 1.34, 0, 0.46, 0.46, 0.26, main, accent, G.icoLow);
    legBox(-0.27, 0.56, 0, 0.3, 0.56, 0.34, main, accent); legBox(0.27, 0.56, 0, 0.3, 0.56, 0.34, main, accent);
  } else if (arch === 'serpent') {
    height = 1.55; hover = 0.05;
    tail = group(root, 0, 0.42, 0.2);
    part(tail, G.ico, main, 0, 0.06, 0.66, 0.26, 0.26, 0.34);
    part(tail, G.ico, accent, 0, 0.2, 0.44, 0.34, 0.32, 0.36);
    part(tail, G.ico, main, 0, 0.36, 0.12, 0.4, 0.38, 0.4);
    part(tail, G.ico, accent, 0, 0.58, -0.18, 0.37, 0.35, 0.37);
    part(tail, G.ico, main, 0, 0.85, -0.36, 0.31, 0.34, 0.31);
    part(tail, G.cone, accent, 0, 0.3, 1.0, 0.18, 0.44, 0.18, 1.2);
    for (const z of [0.44, 0.12, -0.18]) part(tail, G.octa, belly, 0, 0.95 - z * 0.4, z - 0.1, 0.09, 0.13, 0.09);
    head = group(root, 0, 1.22, -0.46);
    part(head, G.ico, main, 0, 0, 0, 0.34, 0.27, 0.4);
    part(head, G.ico, accent, 0, -0.05, -0.34, 0.23, 0.16, 0.25);
    eyes(head, 0.08, -0.3, 0.17, eyeCol || glowColorFor(sp));
    for (const s of [-1, 1]) part(head, G.cone, accent, s * 0.22, 0.24, 0.1, 0.09, 0.34, 0.09, -0.55, 0, s * -0.35);
    part(root, G.torus, accent, 0, 0.57, -0.18, 0.32, 0.3, 0.5, Math.PI / 2);
  } else if (arch === 'sprite') {
    height = 1.95; hover = 0.45;
    part(root, G.ico, main, 0, 1.15, 0, 0.35, 0.36, 0.34);
    part(root, G.ico, belly, 0, 1.08, -0.26, 0.23, 0.22, 0.16);
    part(root, G.ico, belly, 0.1, 1.22, -0.31, 0.06, 0.09, 0.04, 0, 0, 0, 'glow', '#1c2230');
    part(root, G.ico, belly, -0.1, 1.22, -0.31, 0.06, 0.09, 0.04, 0, 0, 0, 'glow', '#1c2230');
    for (const s of [-1, 1]) {
      part(root, G.octa, glowColorFor(sp), s * 0.44, 1.05, 0.02, 0.1, 0.15, 0.1, 0, 0, 0, 'glow');
      const w = group(root, s * 0.22, 1.32, 0.14);
      part(w, G.tetra, accent, s * 0.32, 0.08, 0.1, 0.3, 0.46, 0.06, 0, 0, s * 0.5, 'wing');
      wings.push({ obj: w, side: s, base: 0.3 });
    }
    part(root, G.cone, accent, 0, 0.72, 0.02, 0.2, 0.36, 0.2, Math.PI);
    part(root, G.octa, glowColorFor(sp), 0, 0.5, 0.04, 0.09, 0.16, 0.09, 0, 0, 0, 'glow');
    part(root, G.torus, glowColorFor(sp), 0, 1.68, 0, 0.26, 0.26, 0.26, Math.PI / 2, 0, 0, 'glow');
  } else if (arch === 'brute') {
    height = 2.08;
    part(root, G.icoLow, main, 0, 1.03, 0, 0.64, 0.62, 0.47);
    part(root, G.ico, belly, 0, 0.92, -0.32, 0.4, 0.38, 0.24);
    part(root, G.icoLow, accent, 0.42, 1.42, 0.06, 0.25, 0.2, 0.28); part(root, G.icoLow, accent, -0.42, 1.42, 0.06, 0.25, 0.2, 0.28);
    head = group(root, 0, 1.59, -0.3);
    part(head, G.ico, main, 0, 0, 0, 0.35, 0.31, 0.31);
    part(head, G.box, accent, 0, 0.14, -0.13, 0.56, 0.13, 0.2, 0.15);
    eyes(head, 0.02, -0.27, 0.15, eyeCol);
    for (const s of [-1, 1]) part(head, G.cone, belly, s * 0.21, -0.12, -0.25, 0.07, 0.26, 0.07, -0.1, 0, s * 0.18);
    part(head, G.box, '#2a2020', 0, -0.15, -0.28, 0.24, 0.06, 0.05);
    for (const s of [-1, 1]) armLimb(s * 0.68, 1.38, 0, 0.52, 0.5, 0.28, main, accent, G.icoLow);
    legBox(-0.28, 0.52, 0, 0.31, 0.52, 0.34, main, accent); legBox(0.28, 0.52, 0, 0.31, 0.52, 0.34, main, accent);
  } else if (arch === 'aqua') {
    height = 1.45; hover = 0.08;
    part(root, G.ico, main, 0, 0.68, 0, 0.4, 0.36, 0.5);
    part(root, G.ico, belly, 0, 0.58, -0.3, 0.3, 0.26, 0.24);
    head = group(root, 0, 1.02, -0.3);
    part(head, G.ico, main, 0, 0, 0, 0.3, 0.28, 0.32);
    part(head, G.ico, belly, 0, -0.06, -0.22, 0.2, 0.15, 0.14);
    eyes(head, 0.05, -0.27, 0.17, eyeCol);
    for (const s of [-1, 1]) {
      part(head, G.box, belly, s * 0.12, -0.14, -0.25, 0.08, 0.04, 0.08);
      part(head, G.cyl, accent, s * 0.17, 0.3, 0, 0.024, 0.32, 0.024, 0, 0, s * -0.25);
      part(head, G.octa, glowColorFor(sp), s * 0.21, 0.48, 0, 0.065, 0.08, 0.065, 0, 0, 0, 'glow');
    }
    part(root, G.cone, accent, 0, 1.05, 0.14, 0.12, 0.38, 0.3, -0.25);
    tail = group(root, 0, 0.68, 0.46);
    part(tail, G.ico, accent, 0, 0, 0.12, 0.2, 0.2, 0.22);
    part(tail, G.cone4, accent, -0.17, 0.1, 0.38, 0.14, 0.42, 0.07, 1.1, 0, 0.6);
    part(tail, G.cone4, accent, 0.17, 0.1, 0.38, 0.14, 0.42, 0.07, 1.1, 0, -0.6);
    for (const s of [-1, 1]) {
      const w = group(root, s * 0.36, 0.72, 0.04);
      part(w, G.cone4, accent, s * 0.25, 0, 0.08, 0.13, 0.38, 0.08, 1.2, 0, s * 0.5);
      wings.push({ obj: w, side: s, base: 0.0 });
    }
    legBox(-0.17, 0.34, -0.06, 0.15, 0.3, 0.17); legBox(0.17, 0.34, -0.06, 0.15, 0.3, 0.17);
  } else if (arch === 'insect') {
    height = 1.38; hover = 0.32;
    part(root, G.ico, main, 0, 0.82, 0.42, 0.37, 0.33, 0.42);
    part(root, G.ico, accent, 0, 0.84, 0.04, 0.31, 0.3, 0.33);
    part(root, G.box, belly, 0, 0.82, 0.14, 0.4, 0.08, 0.5);
    part(root, G.ico, accent, 0, 0.9, 0.82, 0.15, 0.15, 0.18);
    head = group(root, 0, 1.06, -0.31);
    part(head, G.ico, main, 0, 0, 0, 0.29, 0.27, 0.29);
    eyes(head, 0.03, -0.25, 0.14, eyeCol || '#fff6ae');
    for (const s of [-1, 1]) {
      part(head, G.cyl, accent, s * 0.12, 0.25, -0.18, 0.022, 0.42, 0.022, -0.55, 0, s * -0.25);
      part(head, G.ico, glowColorFor(sp), s * 0.22, 0.43, -0.3, 0.055, 0.055, 0.055, 0, 0, 0, 'glow');
      const w = group(root, s * 0.1, 1.1, 0.06);
      part(w, G.icoLow, accent, s * 0.36, 0.02, 0.2, 0.54, 0.045, 0.3, 0.1, 0, s * 0.12, 'wing');
      wings.push({ obj: w, side: s, base: 0.05 });
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const l = group(root, s * 0.25, 0.74, -0.12 + k * 0.18);
      part(l, G.box, accent, s * 0.2, -0.22, 0, 0.45, 0.055, 0.055, 0, 0, s * 0.55);
      part(l, G.box, accent, s * 0.38, -0.44, 0, 0.055, 0.4, 0.055);
      legs.push(l);
    }
    tail = group(root, 0, 0.75, 0.8);
    part(tail, G.cone4, glowColorFor(sp), 0, -0.08, 0.18, 0.09, 0.34, 0.09, Math.PI / 2 + 0.25, 0, 0);
  } else if (arch === 'dragon') {
    height = 1.95; hover = 0.08;
    part(root, G.ico, main, 0, 0.96, 0.05, 0.48, 0.46, 0.64);
    part(root, G.ico, belly, 0, 0.8, -0.3, 0.35, 0.3, 0.38);
    for (let i = 0; i < 3; i++) part(root, G.cone4, accent, 0, 1.4 - i * 0.02, -0.2 + i * 0.26, 0.075, 0.2, 0.075);
    for (const s of [-1, 1]) {
      const w = group(root, s * 0.38, 1.24, 0.14);
      part(w, G.tetra, accent, s * 0.62, 0.06, 0.34, 0.72, 0.06, 0.72, 0.05, 0, s * 0.15, 'wing');
      part(w, G.tetra, main, s * 0.38, 0.04, 0.18, 0.46, 0.07, 0.46, 0.05, 0, s * 0.15, 'wing');
      wings.push({ obj: w, side: s, base: 0.14 });
    }
    part(root, G.ico, main, 0, 1.2, -0.36, 0.26, 0.3, 0.26);
    part(root, G.ico, main, 0, 1.42, -0.46, 0.23, 0.26, 0.24);
    head = group(root, 0, 1.65, -0.55);
    part(head, G.ico, main, 0, 0, 0, 0.34, 0.28, 0.38);
    part(head, G.ico, accent, 0, -0.03, -0.36, 0.22, 0.17, 0.28);
    part(head, G.box, '#2a2428', 0, -0.06, -0.6, 0.3, 0.045, 0.08);
    eyes(head, 0.07, -0.31, 0.17, eyeCol || glowColorFor(sp));
    for (const s of [-1, 1]) {
      part(head, G.cone, accent, s * 0.18, 0.28, 0.12, 0.085, 0.42, 0.085, -0.65, 0, s * -0.25);
      part(head, G.octa, glowColorFor(sp), s * 0.22, 0.17, -0.08, 0.055, 0.09, 0.055, 0, 0, 0, 'glow');
    }
    legBox(-0.32, 0.58, -0.24, 0.18, 0.5, 0.2, main, accent); legBox(0.32, 0.58, -0.24, 0.18, 0.5, 0.2, main, accent);
    legBox(-0.33, 0.58, 0.38, 0.2, 0.52, 0.24, main, accent); legBox(0.33, 0.58, 0.38, 0.2, 0.52, 0.24, main, accent);
    tail = group(root, 0, 0.94, 0.6);
    part(tail, G.ico, main, 0, 0.02, 0.26, 0.25, 0.25, 0.34);
    part(tail, G.ico, accent, 0, -0.02, 0.58, 0.18, 0.18, 0.3);
    part(tail, G.tetra, accent, 0, 0, 0.88, 0.2, 0.05, 0.28, 0, 0, 0);
  } else if (arch === 'deer') {
    height = 1.9;
    part(root, G.ico, main, 0, 0.98, 0.05, 0.34, 0.34, 0.56);
    part(root, G.ico, belly, 0, 0.88, -0.1, 0.28, 0.24, 0.42);
    part(root, G.ico, accent, 0.12, 1.15, 0.15, 0.07, 0.07, 0.1); part(root, G.ico, accent, -0.14, 1.1, 0.3, 0.06, 0.06, 0.09);
    part(root, G.ico, main, 0, 1.27, -0.3, 0.2, 0.34, 0.22, 0.3);
    head = group(root, 0, 1.56, -0.42);
    part(head, G.ico, main, 0, 0, 0, 0.26, 0.23, 0.3);
    part(head, G.ico, belly, 0, -0.05, -0.27, 0.16, 0.13, 0.18);
    part(head, G.ico, '#2a2020', 0, -0.04, -0.45, 0.06, 0.055, 0.05);
    eyes(head, 0.05, -0.24, 0.14, eyeCol);
    for (const s of [-1, 1]) {
      part(head, G.cone, accent, s * 0.24, 0.16, 0.02, 0.1, 0.26, 0.07, 0, 0, s * -1.05);
      const ant = group(head, s * 0.14, 0.22, 0);
      part(ant, G.box, belly, 0, 0.2, 0, 0.055, 0.48, 0.055, 0, 0, s * 0.2);
      part(ant, G.box, belly, s * 0.11, 0.3, 0.02, 0.045, 0.3, 0.05, 0.15, 0, s * -0.8);
      part(ant, G.box, accent, s * 0.16, 0.46, -0.02, 0.045, 0.28, 0.05, -0.2, 0, s * -0.5);
      part(ant, G.box, belly, s * 0.02, 0.44, 0.1, 0.045, 0.26, 0.045, 0.85, 0, 0);
    }
    const legPos: [number, number][] = [[-0.23, -0.3], [0.23, -0.3], [-0.24, 0.36], [0.24, 0.36]];
    for (const [lx, lz] of legPos) legBox(lx, 0.9, lz, 0.12, 0.88, 0.14, main, accent);
    tail = group(root, 0, 1.08, 0.58);
    part(tail, G.ico, accent, 0, 0.04, 0.1, 0.13, 0.17, 0.14);
  } else {
    // simian
    height = 1.82;
    part(root, G.ico, main, 0, 0.9, 0.02, 0.43, 0.46, 0.4);
    part(root, G.ico, belly, 0, 0.82, -0.25, 0.3, 0.31, 0.22);
    head = group(root, 0, 1.44, -0.18);
    part(head, G.ico, main, 0, 0, 0, 0.33, 0.31, 0.31);
    part(head, G.ico, belly, 0, -0.03, -0.22, 0.25, 0.21, 0.15);
    part(head, G.ico, accent, 0, -0.11, -0.3, 0.17, 0.11, 0.12);
    eyes(head, 0.03, -0.33, 0.12, eyeCol);
    for (const s of [-1, 1]) {
      part(head, G.ico, accent, s * 0.34, 0.03, 0, 0.16, 0.18, 0.08);
      part(head, G.cone, accent, s * 0.09, 0.32, 0, 0.07, 0.2, 0.07, 0, 0, s * -0.25);
    }
    for (const s of [-1, 1]) armLimb(s * 0.5, 1.15, 0, 0.52, 0.52, 0.19, main, accent);
    legBox(-0.22, 0.5, 0, 0.25, 0.48, 0.27, main, accent); legBox(0.22, 0.5, 0, 0.25, 0.48, 0.27, main, accent);
    tail = group(root, 0, 0.94, 0.4);
    part(tail, G.torus, accent, 0, 0.1, 0.2, 0.23, 0.28, 0.23, 0, 0.9, 0.2);
    part(tail, G.ico, accent, 0.16, 0.22, 0.44, 0.08, 0.08, 0.12);
  }
  // rarity flourish
  if (sp.rarity >= 2) {
    const halo = part(root, G.octa, glowColorFor(sp), 0, height + 0.12, 0.12, 0.08 + sp.rarity * 0.02, 0.14 + sp.rarity * 0.03, 0.08 + sp.rarity * 0.02, 0, 0, 0, 'glow');
    halo.userData.spin = true;
  }
  // ---- genetics assembly: variant parts, inherited second-archetype features and mutations ----
  const hyParts = sp.parts || [];
  const has = (k: string): boolean => hyParts.includes(k);
  const glowC = (sp.palette && sp.palette.glow) || glowColorFor(sp);
  const sec = sp.secondArch;
  const topY = height;
  // ears / horns / crown on the head
  if (head && (has('ears') || sec === 'critter' || sec === 'vulpine' || sec === 'deer')) {
    for (const s of [-1, 1]) part(head, G.cone, accent, s * 0.24, 0.3, 0.02, 0.1, 0.34, 0.08, 0, 0, s * -0.35);
  }
  if (head && (has('horns') || sec === 'dragon' || sec === 'brute')) {
    for (const s of [-1, 1]) part(head, G.cone4, belly, s * 0.17, 0.34, 0.05, 0.07, 0.42, 0.07, -0.25, 0, s * -0.28);
  }
  if (head && (has('crown') || sec === 'insect' || sec === 'deer')) {
    for (let i = -1; i <= 1; i++) part(head, G.octa, has('crystals') ? glowC : accent, i * 0.13, 0.36 + (i === 0 ? 0.06 : 0), 0.02, 0.07, 0.16, 0.07, 0, 0, i * 0.25, i === 0 ? 'glow' : 'lam');
  }
  // wings (base archetype wings + extra wings from mutation or secondary avian/dragon archetype)
  const addWings = (y: number, z: number, span: number, extra = false): void => {
    for (const s of [-1, 1]) {
      const w = group(root, s * 0.28, y, z);
      part(w, G.icoLow, extra && has('glow') ? glowC : accent, s * span * 0.5, 0.1, 0.05, span, 0.34, 0.14, 0, 0, s * 0.25);
      part(w, G.box, main, s * span * 0.35, -0.05, 0.04, span * 0.55, 0.1, 0.12, 0, 0, s * 0.2);
      wings.push({ obj: w, side: s, base: -0.2 });
    }
  };
  if (has('wing2')) addWings(topY * 0.78, 0.28, 1.15, true);
  else if (sec === 'avian' || sec === 'dragon') addWings(topY * 0.74, 0.24, 1.05);
  if (has('fins') || sec === 'aqua') {
    part(root, G.icoLow, accent, 0, topY * 0.6, 0.42, 0.12, 0.3, 0.42, 0.5);
    for (const s of [-1, 1]) part(root, G.cone, accent, s * 0.42, topY * 0.55, 0.1, 0.08, 0.26, 0.22, 0, 0, s * -0.9);
  }
  // armor plates (elemental armor mutation, crystal growths, golem/brute secondary archetype)
  if (has('armor') || sec === 'golem' || sec === 'brute') {
    part(root, G.icoLow, has('crystals') ? glowC : accent, 0, topY * 0.62, -0.08, 0.56, 0.5, 0.5);
    for (const s of [-1, 1]) part(root, G.box, main, s * 0.4, topY * 0.58, 0.02, 0.14, 0.38, 0.46, 0, 0, s * 0.18);
    if (head) part(head, G.box, accent, 0, 0.2, -0.12, 0.34, 0.12, 0.22);
  }
  if (has('crystals')) {
    for (let i = 0; i < 5; i++) {
      const s = i % 2 === 0 ? 1 : -1, k = Math.floor(i / 2);
      part(root, G.cone4, glowC, s * (0.26 + k * 0.1), topY * (0.86 - k * 0.12), 0.22 + k * 0.12, 0.08, 0.34 + k * 0.06, 0.08, -0.35, 0, s * -0.4, 'glow');
    }
  }
  // glowing markings
  if (has('glow')) {
    for (let i = 0; i < 3; i++) part(root, G.box, glowC, 0, topY * (0.5 + i * 0.14), -0.36 - i * 0.01, 0.3 - i * 0.05, 0.045, 0.035, 0, 0, 0, 'glow');
    if (head) part(head, G.box, glowC, 0, 0.02, -0.34, 0.22, 0.05, 0.03, 0, 0, 0, 'glow');
  }
  // coat patterns: spots and stripes
  if (has('spots')) for (let i = 0; i < 4; i++) part(root, G.icoLow, accent, (i % 2 ? 1 : -1) * 0.3, topY * (0.56 + (i > 1 ? 0.16 : 0)), 0.12 + (i % 2) * 0.12, 0.1, 0.08, 0.1);
  if (has('stripes') || sec === 'serpent') for (let i = 0; i < 3; i++) part(root, G.box, accent, 0, topY * (0.46 + i * 0.12), 0.3 - i * 0.02, 0.46, 0.05, 0.06);
  if (has('scale') || has('scales') || sec === 'serpent') part(root, G.icoLow, accent, 0, topY * 0.55, 0.26, 0.34, 0.3, 0.3);
  // second tail / extra tail from mutation or secondary critter/vulpine/simian archetype
  if (has('tail2') || sec === 'vulpine' || sec === 'critter' || sec === 'simian') {
    const t2 = group(root, 0, topY * 0.5, 0.42);
    part(t2, G.cone4, accent, -0.22, 0.14, 0.26, 0.11, 0.42, 0.11, 0.85, 0, -0.35);
    part(t2, G.cone4, accent, 0.22, 0.14, 0.26, 0.11, 0.42, 0.11, 0.85, 0, 0.35);
    if (has('glow')) part(t2, G.octa, glowC, 0, 0.3, 0.5, 0.1, 0.14, 0.1, 0, 0, 0, 'glow');
  }
  // body scale (variant size, giant and miniature mutations)
  const bodyScale = sp.bodyScale || 1;
  root.scale.setScalar(bodyScale);
  const scaledHeight = height * bodyScale;
  finish(root);
  return { root, kind: 'pal', legs, arms, wings, tail, head, hover: hover * bodyScale, height: scaledHeight };
}

function glowColorFor(sp: PalSpecies): string {
  return ELEMENT_COLORS[sp.elements[0]] || '#8be9fd';
}

// ---------------------------------------------------------------------------
// Zombies, skeletons, cave spiders and bosses
// ---------------------------------------------------------------------------
export type ZombieType = 'standard' | 'fast' | 'armored' | 'poison' | 'explosive' | 'giant' | 'cave' | 'skeleton' | 'spider' | 'boss';

export function buildZombieModel(type: ZombieType): CreatureModel {
  const root = new THREE.Group();
  const legs: THREE.Object3D[] = [], arms: THREE.Object3D[] = [], wings: WingRef[] = [];
  let head: THREE.Object3D | null = null;
  let scale = 1.0;
  let height = 1.9;
  if (type === 'giant') scale = 1.55;
  if (type === 'boss') scale = 2.15;
  const skin: Record<ZombieType, string> = {
    standard: '#6f9d62', fast: '#8ab06a', armored: '#648c5b', poison: '#79b04c', explosive: '#b7563c',
    giant: '#5e8a55', cave: '#6aa3a0', skeleton: '#e4dfcf', spider: '#3b314d', boss: '#5a4178',
  };
  const shirt: Record<ZombieType, string> = {
    standard: '#4b5a76', fast: '#773e3e', armored: '#59636e', poison: '#4b783e', explosive: '#7e3524',
    giant: '#4a5066', cave: '#3c3e58', skeleton: '#3b3c48', spider: '#2a2038', boss: '#2d2240',
  };
  const pants: Record<ZombieType, string> = {
    standard: '#373b52', fast: '#34354a', armored: '#3f4854', poison: '#3e4c32', explosive: '#4e2c22',
    giant: '#33364a', cave: '#2b2c42', skeleton: '#383944', spider: '#241a30', boss: '#21182f',
  };
  const eyeColor: Record<ZombieType, string> = {
    standard: '#ffdc5c', fast: '#ff5a3c', armored: '#7ce8ff', poison: '#b6ff4a', explosive: '#ffbc3c',
    giant: '#ff7a3c', cave: '#c89cff', skeleton: '#7fe9ff', spider: '#ff4060', boss: '#ff4d9e',
  };
  const sk = skin[type], sh = shirt[type], pa = pants[type], ey = eyeColor[type];

  if (type === 'spider') {
    height = 1.05;
    part(root, G.ico, sk, 0, 0.72, 0.36, 0.45, 0.36, 0.52);
    part(root, G.ico, '#57446f', 0, 0.62, 0.46, 0.33, 0.26, 0.38);
    part(root, G.ico, sk, 0, 0.72, -0.03, 0.33, 0.3, 0.34);
    head = group(root, 0, 0.7, -0.38);
    part(head, G.ico, sk, 0, 0, 0, 0.29, 0.25, 0.3);
    for (const s of [-1, 1]) {
      part(head, G.cone, '#e8e2d2', s * 0.12, -0.15, -0.26, 0.06, 0.24, 0.06, 2.5, 0, s * 0.2);
      for (let k = 0; k < 2; k++) part(head, G.ico, ey, s * (0.08 + k * 0.08), 0.05 + (k === 0 ? 0.05 : 0), -0.26, 0.05, 0.055, 0.035, 0, 0, 0, 'glow');
    }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const l = group(root, s * 0.26, 0.68, -0.22 + k * 0.16);
      part(l, G.box, '#2c203c', s * 0.25, -0.06, 0, 0.52, 0.085, 0.085, 0, 0, s * 0.45);
      part(l, G.box, sk, s * 0.48, -0.3, 0, 0.08, 0.6, 0.08, 0, 0, -s * 0.18);
      legs.push(l);
    }
    finish(root);
    return { root, kind: 'zombie', legs, arms, wings, hover: 0, height };
  }

  const thin = type === 'skeleton' || type === 'fast' ? 0.78 : 1;
  for (const s of [-1, 1]) {
    const leg = group(root, s * 0.19, 0.76, 0); legs.push(leg);
    part(leg, G.box, type === 'skeleton' ? '#d9d3c3' : pa, 0, -0.36, 0, 0.22 * thin, 0.72, 0.24 * thin);
    part(leg, G.box, type === 'armored' ? '#77818d' : '#262731', 0, -0.7, -0.05, 0.25 * thin, 0.14, 0.34 * thin);
  }
  // torso
  part(root, G.box, sh, 0, 1.08, 0, 0.64 * thin, 0.68, 0.35 * thin);
  if (type === 'skeleton') {
    for (let i = 0; i < 3; i++) part(root, G.box, '#d9d3c3', 0, 0.9 + i * 0.17, -0.17, 0.48, 0.07, 0.07);
    part(root, G.box, '#d9d3c3', 0, 1.08, 0, 0.09, 0.6, 0.09);
  }
  if (type === 'armored' || type === 'boss') {
    part(root, G.box, type === 'boss' ? '#40305c' : '#7a8794', 0, 1.1, -0.04, 0.7, 0.56, 0.4);
    part(root, G.box, type === 'boss' ? '#5e4788' : '#a6b3bf', 0, 1.28, -0.25, 0.5, 0.12, 0.05);
    part(root, G.box, type === 'boss' ? '#5e4788' : '#a6b3bf', 0, 1.02, -0.25, 0.5, 0.12, 0.05);
  }
  if (type === 'poison') {
    part(root, G.ico, '#a8d94f', 0, 1.0, -0.22, 0.34, 0.3, 0.18);
    for (const [wx, wy] of [[-0.25, 1.25], [0.22, 0.86], [0.3, 1.22]]) part(root, G.ico, '#c7ff5c', wx, wy, -0.2, 0.08, 0.08, 0.05, 0, 0, 0, 'glow');
  }
  if (type === 'explosive') {
    part(root, G.ico, '#d45a3b', 0, 1.05, -0.18, 0.4, 0.36, 0.25);
    part(root, G.box, '#ffc13c', 0, 1.08, -0.34, 0.13, 0.5, 0.045, 0, 0, 0.5, 'glow');
    part(root, G.box, '#ffc13c', 0, 1.08, -0.34, 0.13, 0.5, 0.045, 0, 0, -0.5, 'glow');
  }
  if (type === 'boss') {
    part(root, G.octa, '#ff4d9e', 0, 1.14, -0.28, 0.2, 0.26, 0.1, 0, 0, 0, 'glow');
    part(root, G.torus, '#ff4d9e', 0, 1.44, 0.02, 0.34, 0.34, 0.44, Math.PI / 2, 0, 0, 'glow');
  }
  head = group(root, 0, 1.64, 0);
  if (type === 'skeleton') {
    part(head, G.box, '#e8e3d4', 0, 0.02, 0, 0.36, 0.36, 0.34);
    part(head, G.box, '#e8e3d4', 0, -0.2, -0.04, 0.28, 0.14, 0.25);
    for (const s of [-1, 1]) part(head, G.ico, '#17171f', s * 0.1, 0.05, -0.175, 0.085, 0.1, 0.05);
    for (const s of [-1, 1]) part(head, G.ico, ey, s * 0.1, 0.05, -0.205, 0.04, 0.05, 0.025, 0, 0, 0, 'glow');
  } else {
    part(head, G.ico, sk, 0, 0, 0, 0.31 * thin + 0.02, 0.33, 0.3);
    part(head, G.box, '#26262c', 0, -0.15, -0.21, 0.24, 0.07, 0.09);
    eyes(head, 0.04, -0.235, 0.105, ey);
    if (type === 'armored') {
      part(head, G.box, '#7a8794', 0, 0.16, 0, 0.5, 0.26, 0.44);
      part(head, G.box, '#a6b3bf', 0, 0.16, -0.22, 0.36, 0.09, 0.05);
    }
    if (type === 'fast') for (let i = 0; i < 3; i++) part(head, G.cone4, '#3a2c2c', (i - 1) * 0.12, 0.34, 0.05, 0.065, 0.24, 0.065, -0.3, 0, (i - 1) * -0.25);
    if (type === 'boss') {
      for (const s of [-1, 1]) {
        part(head, G.cone, '#3a2a52', s * 0.28, 0.28, 0, 0.11, 0.56, 0.11, -0.25, 0, s * -0.55);
        part(head, G.cone4, '#ff4d9e', s * 0.18, 0.42, -0.02, 0.055, 0.28, 0.055, -0.1, 0, s * -0.2, 'glow');
      }
    }
    if (type === 'explosive') for (let i = 0; i < 3; i++) part(head, G.cyl, '#3a2a22', 0, 0.38 + i * 0.06, 0, 0.035, 0.28, 0.035, (i - 1) * 0.3, 0, -0.25);
  }
  for (const s of [-1, 1]) {
    const arm = group(root, s * 0.4 * thin, 1.36, 0); arms.push(arm);
    part(arm, G.box, type === 'skeleton' ? '#d9d3c3' : sh, 0, -0.3, 0, 0.18 * thin + 0.02, 0.62, 0.2 * thin + 0.02);
    part(arm, G.ico, type === 'skeleton' ? '#d9d3c3' : sk, 0, -0.64, 0, 0.14, 0.15, 0.14);
    if (type === 'armored' || type === 'boss') part(arm, G.box, type === 'boss' ? '#5e4788' : '#8b98a5', 0, -0.3, 0, 0.24, 0.3, 0.26);
    arm.rotation.x = -1.25 + (type === 'boss' ? 0.25 : 0);
    arm.userData.base = arm.rotation.x;
    if (s === 1) arm.rotation.x -= 0.12;
  }
  root.scale.setScalar(scale);
  height = 1.95 * scale;
  finish(root);
  return { root, kind: 'zombie', legs, arms, wings, head, hover: 0, height };
}

// ---------------------------------------------------------------------------
// Animation shared by all creatures
// ---------------------------------------------------------------------------
export function animateCreature(m: CreatureModel, t: number, move: number, mode: string, dt: number): void {
  const moving = move > 0.05;
  const walk = Math.min(1.25, move);
  const damp = Math.min(1, dt * 10);
  const work = mode === 'work', attack = mode === 'attack', fly = mode === 'fly', swim = mode === 'swim';
  if (m.kind === 'player') {
    for (let i = 0; i < m.legs.length; i++) {
      const target = moving ? Math.sin(t * 10.5 * walk + i * Math.PI) * 0.72 * Math.min(1, walk) : 0;
      m.legs[i].rotation.x += (target - m.legs[i].rotation.x) * damp;
    }
    for (let i = 0; i < m.arms.length; i++) {
      let target = moving ? Math.sin(t * 10.5 * walk + i * Math.PI) * 0.55 * Math.min(1, walk) : 0;
      if (i === 1 && work) target = -0.25;
      if (i === 1 && attack) target = -1.9 + Math.sin(t * 20) * 0.5;
      m.arms[i].rotation.x += (target - m.arms[i].rotation.x) * Math.min(1, dt * 18);
    }
    return;
  }
  for (let i = 0; i < m.legs.length; i++) {
    const target = fly ? 0.45 : moving ? Math.sin(t * (swim ? 6.5 : 8.5) * (0.65 + walk * 0.55) + i * Math.PI * 0.5) * (m.kind === 'zombie' ? 0.55 : swim ? 0.8 : 0.62) * Math.min(1, walk) : 0;
    m.legs[i].rotation.x += (target - m.legs[i].rotation.x) * damp;
  }
  for (let i = 0; i < m.arms.length; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    if (m.kind === 'zombie') {
      const base = (m.arms[i].userData.base ?? -1.25) as number;
      m.arms[i].rotation.x = base + (moving ? Math.sin(t * 8 + i * 1.7) * 0.14 * Math.min(1, walk) : Math.sin(t * 1.8 + i) * 0.05) - (attack ? 0.5 + Math.sin(t * 16) * 0.25 : 0);
    } else {
      let target = 0;
      if (work) target = Math.sin(t * 7 + i * Math.PI) * 0.95 + 0.25;
      else if (attack) target = -0.8 + Math.sin(t * 18) * 0.9;
      else if (moving) target = Math.sin(t * 8.5 * (0.65 + walk * 0.55) + i * Math.PI) * 0.5 * Math.min(1, walk);
      else target = Math.sin(t * 1.5 + i) * 0.04;
      m.arms[i].rotation.x += (target - m.arms[i].rotation.x) * damp;
    }
  }
  for (const w of m.wings) {
    const speed = fly ? 21 : work ? 9 : attack ? 18 : moving ? 15 : 5;
    const amp = fly ? 0.88 : moving || work || attack ? 0.58 : 0.24;
    const target = w.base * w.side + Math.sin(t * speed + (w.side > 0 ? 0 : Math.PI)) * amp * w.side + (attack ? 0.25 * w.side : 0);
    w.obj.rotation.z += (target - w.obj.rotation.z) * Math.min(1, dt * 12);
  }
  if (m.tail) {
    m.tail.rotation.y = Math.sin(t * (work ? 7 : 3.2)) * (work ? 0.35 : 0.2);
    m.tail.rotation.x = Math.sin(t * 2.1) * 0.05;
  }
  if (m.head && m.kind === 'pal') {
    const target = work ? 0.24 + Math.sin(t * 6) * 0.1 : attack ? -0.15 : Math.sin(t * 1.9) * 0.04;
    m.head.rotation.x += (target - m.head.rotation.x) * damp;
    m.head.rotation.y = work ? Math.sin(t * 3.5) * 0.16 : Math.sin(t * 1.3) * 0.06;
  }
}

/** Creates a translucent placement preview by replacing all meshes with one material. */
export function makeGhost(root: THREE.Object3D, color = '#7fe7ff'): { material: THREE.MeshBasicMaterial } {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      m.material = material; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 5;
    }
  });
  return { material };
}
