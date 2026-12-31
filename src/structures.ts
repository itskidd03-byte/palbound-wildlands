import * as THREE from 'three';
import { lam, glow, G } from './models';
import { PIECE_INFO } from './econ-defs';

function p(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, mode: 'lam' | 'glow' = 'lam'): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mode === 'glow' ? glow(color) : lam(color));
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(rx, ry, rz);
  if (mode === 'glow') mesh.userData.noShadow = true;
  parent.add(mesh);
  return mesh;
}
function grp(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g;
}
function flame(parent: THREE.Object3D, x: number, y: number, z: number, s = 1): THREE.Mesh {
  const g = grp(parent, x, y, z);
  p(g, G.cone, '#ff7a2e', 0, 0.12 * s, 0, 0.12 * s, 0.34 * s, 0.12 * s, 0, 0, 0, 'glow');
  p(g, G.cone, '#ffd35a', 0, 0.06 * s, -0.01, 0.07 * s, 0.22 * s, 0.07 * s, 0, 0, 0, 'glow');
  return g as unknown as THREE.Mesh;
}
export interface StructureAnim {
  spin: THREE.Object3D[];
  float: THREE.Object3D[];
  flames: THREE.Object3D[];
  lid?: THREE.Object3D;
  crops?: THREE.Object3D;
  rotor?: THREE.Object3D;
  glow: THREE.Mesh[];
}
function anim(root: THREE.Group): StructureAnim {
  const a: StructureAnim = { spin: [], float: [], flames: [], glow: [] };
  root.userData.anim = a;
  return a;
}
function finish(root: THREE.Group): THREE.Group {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      if (m.userData.noShadow || (m.material as THREE.Material).transparent) { m.castShadow = false; m.receiveShadow = false; }
      else { m.castShadow = true; m.receiveShadow = true; }
    }
  });
  return root;
}
const WOOD = '#b9884f', WOOD_D = '#7a5434', WOOD_L = '#d6a66a', STONE = '#8b9199', STONE_D = '#5d646c', METAL = '#7c8a97', METAL_D = '#4e5b67', DARK = '#2f3440';

/** Builds an original low-poly 3D model for every base facility. */
export function buildStructureModel(type: string, opts: { tier?: number; opened?: boolean } = {}): THREE.Group {
  const root = new THREE.Group();
  const a = anim(root);
  if (type.startsWith('piece_')) {
    const info = PIECE_INFO[type];
    if (info) { buildEconPiece(root, a, info); return finish(root); }
  }
  switch (type) {
    case 'palbox': {
      p(root, G.cyl, STONE_D, 0, 0.15, 0, 1.0, 0.3, 1.0);
      p(root, G.cyl, STONE, 0, 0.38, 0, 0.78, 0.18, 0.78);
      p(root, G.box, METAL_D, 0, 0.85, 0, 0.8, 0.8, 0.8, 0, Math.PI / 4);
      p(root, G.box, '#49bfe0', 0, 0.85, -0.02, 0.56, 0.56, 0.84, 0, Math.PI / 4);
      p(root, G.octa, '#8fe9ff', 0, 0.85, -0.56, 0.2, 0.28, 0.08, 0, 0, 0, 'glow');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, METAL, sx * 0.36, 1.35, sz * 0.36, 0.1, 0.9, 0.1);
      p(root, G.ico, '#9d7bff', 0, 2.1, 0, 0.3, 0.36, 0.3, 0, 0, 0, 'glow');
      const ring1 = p(root, G.torus, '#6fe6ff', 0, 1.95, 0, 0.62, 0.62, 0.62, Math.PI / 2, 0, 0, 'glow');
      const ring2 = p(root, G.torus, '#c79bff', 0, 2.35, 0, 0.45, 0.45, 0.45, Math.PI / 2, 0, 0, 'glow');
      a.spin.push(ring1, ring2); a.float.push(root.children[root.children.length - 4]);
      p(root, G.box, STONE, 0, 0.56, -0.72, 0.7, 0.16, 0.28, 0.35);
      p(root, G.box, '#55d7ff', 0, 0.64, -0.76, 0.42, 0.05, 0.16, 0.35, 0, 0, 'glow');
      break;
    }
    case 'workbench': {
      p(root, G.box, WOOD, 0, 0.95, 0, 1.9, 0.16, 0.95);
      p(root, G.box, WOOD_L, 0, 1.04, 0, 1.95, 0.06, 1.0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.78, 0.46, sz * 0.34, 0.16, 0.92, 0.16);
      p(root, G.box, WOOD_D, 0, 0.42, 0.38, 1.7, 0.1, 0.1);
      p(root, G.box, METAL, -0.42, 1.1, 0, 0.7, 0.06, 0.16, 0, 0.25);
      p(root, G.box, WOOD_D, -0.7, 1.14, -0.12, 0.1, 0.12, 0.34);
      p(root, G.box, METAL, 0.25, 1.1, 0.06, 0.5, 0.07, 0.3);
      p(root, G.box, WOOD_L, 0.58, 1.12, -0.1, 0.22, 0.22, 0.22);
      p(root, G.box, '#d8dde2', 0.2, 1.1, -0.22, 0.3, 0.05, 0.12);
      break;
    }
    case 'stone_cutter': {
      p(root, G.box, WOOD_D, 0, 0.5, 0, 1.5, 0.12, 0.8);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.62, 0.25, sz * 0.3, 0.15, 0.5, 0.15);
      p(root, G.box, STONE, 0, 0.72, 0, 1.6, 0.28, 0.9);
      p(root, G.box, STONE_D, 0, 1.0, 0, 1.0, 0.16, 0.6);
      const blade = grp(root, 0, 1.42, 0);
      p(blade, G.cyl, '#d5e0e8', 0, 0, 0, 0.48, 0.07, 0.48, 0, 0, Math.PI / 2);
      p(blade, G.cyl, '#8fa1b0', 0, 0, 0, 0.12, 0.09, 0.12, 0, 0, Math.PI / 2);
      for (let i = 0; i < 8; i++) { const ang = (i / 8) * Math.PI * 2; p(blade, G.cone4, '#f2f7fa', Math.cos(ang) * 0.5, Math.sin(ang) * 0.5, 0, 0.07, 0.18, 0.08, 0, 0, ang - Math.PI / 2); }
      a.spin.push(blade);
      p(root, G.box, METAL_D, 0, 1.18, 0.42, 1.2, 0.18, 0.12);
      p(root, G.box, METAL_D, 0, 1.15, -0.42, 1.2, 0.12, 0.1);
      break;
    }
    case 'furnace': {
      p(root, G.box, STONE_D, 0, 0.18, 0, 1.5, 0.36, 1.3);
      p(root, G.box, STONE, 0, 0.95, 0, 1.3, 1.25, 1.1);
      p(root, G.box, '#6b7279', 0, 0.95, 0, 1.36, 0.14, 1.16);
      p(root, G.box, '#5b6168', 0, 1.62, 0, 1.5, 0.16, 1.3);
      p(root, G.box, '#161b22', 0, 0.72, -0.56, 0.7, 0.58, 0.08);
      p(root, G.box, '#161b22', 0, 0.72, 0.56, 0.7, 0.58, 0.08);
      a.flames.push(flame(root, 0, 0.47, -0.6, 1.2), flame(root, 0, 0.47, 0.6, 1.0));
      p(root, G.box, STONE_D, 0.3, 1.95, 0.18, 0.44, 0.9, 0.44);
      p(root, G.box, '#474d54', 0.3, 2.42, 0.18, 0.54, 0.12, 0.54);
      p(root, G.ico, '#ff9c45', -0.35, 1.66, -0.2, 0.1, 0.12, 0.1, 0, 0, 0, 'glow');
      p(root, G.box, WOOD_D, 0.55, 0.18, -0.72, 0.18, 0.36, 0.5, 0, 0.2);
      break;
    }
    case 'smelter': {
      p(root, G.box, '#3b444f', 0, 0.2, 0, 1.8, 0.4, 1.5);
      p(root, G.box, METAL, 0, 1.0, 0, 1.5, 1.2, 1.2);
      p(root, G.box, METAL_D, 0, 1.68, 0, 1.7, 0.18, 1.36);
      p(root, G.box, '#161b22', 0, 0.84, -0.62, 0.9, 0.5, 0.08);
      for (let i = 0; i < 4; i++) p(root, G.box, '#6fe0ff', -0.36 + i * 0.24, 0.84, -0.67, 0.08, 0.36, 0.05, 0, 0, 0, 'glow');
      p(root, G.cyl, METAL_D, 0.42, 2.1, 0.18, 0.24, 1.1, 0.24);
      p(root, G.cyl, '#8da0b0', 0.42, 2.68, 0.18, 0.32, 0.14, 0.32);
      p(root, G.torus, '#d9773e', 0, 1.9, -0.35, 0.3, 0.34, 0.3, 0, 0, 0, 'glow');
      p(root, G.cyl, '#d9773e', 0, 2.16, -0.35, 0.16, 0.1, 0.16);
      p(root, G.cyl, '#ffe0a0', -0.7, 0.95, -0.62, 0.09, 0.72, 0.09, 0, 0, 0, 'glow');
      p(root, G.box, '#232a33', -0.7, 1.35, -0.62, 0.28, 0.14, 0.24);
      p(root, G.box, '#d9773e', 0.55, 0.5, -0.74, 0.56, 0.26, 0.2, 0.2);
      break;
    }
    case 'anvil': {
      p(root, G.cyl, WOOD_D, 0, 0.3, 0, 0.55, 0.6, 0.55);
      p(root, G.box, '#3d434c', 0, 0.7, 0, 0.8, 0.2, 0.56);
      p(root, G.box, '#59616c', 0, 0.86, 0, 0.52, 0.18, 0.4);
      p(root, G.box, '#7e8996', 0, 1.05, 0, 1.2, 0.24, 0.48);
      p(root, G.cone4, '#7e8996', 0.78, 1.05, 0, 0.22, 0.5, 0.22, 0, 0, -Math.PI / 2);
      p(root, G.box, '#2e343c', -0.2, 1.2, 0.04, 0.42, 0.08, 0.2);
      p(root, G.box, WOOD, -0.62, 1.32, 0.08, 0.06, 0.86, 0.06, 0, 0, -0.5);
      p(root, G.box, METAL, -0.85, 1.68, 0.08, 0.34, 0.22, 0.24, 0, 0, -0.5);
      break;
    }
    case 'sawmill': {
      p(root, G.box, WOOD_D, 0, 0.22, 0, 2.0, 0.22, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.86, 0.78, sz * 0.34, 0.18, 1.1, 0.18);
      p(root, G.box, WOOD, 0, 1.32, 0, 2.0, 0.16, 0.85);
      p(root, G.cyl, WOOD_D, -0.25, 0.68, 0.1, 0.26, 1.5, 0.26, 0, 0, Math.PI / 2);
      p(root, G.cyl, WOOD_L, -0.25, 0.68, 0.1, 0.2, 1.52, 0.2, 0, 0, Math.PI / 2);
      const blade = grp(root, 0.35, 1.58, 0);
      p(blade, G.cyl, '#d5e0e8', 0, 0, 0, 0.44, 0.06, 0.44, 0, 0, Math.PI / 2);
      p(blade, G.cyl, '#a04b3b', 0, 0, 0, 0.14, 0.09, 0.14, 0, 0, Math.PI / 2);
      a.spin.push(blade);
      p(root, G.box, WOOD_L, 0.45, 1.04, -0.2, 0.9, 0.12, 0.3);
      p(root, G.box, WOOD_D, 0, 0.42, -0.3, 1.3, 0.2, 0.16);
      break;
    }
    case 'cooking_station': {
      for (let i = 0; i < 3; i++) { const ang = (i / 3) * Math.PI * 2; p(root, G.cyl, WOOD_D, Math.cos(ang) * 0.42, 0.7, Math.sin(ang) * 0.42, 0.05, 1.4, 0.05, Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35); }
      p(root, G.torus, '#34373e', 0, 1.38, 0, 0.42, 0.42, 0.42, Math.PI / 2);
      p(root, G.ico, '#3b3e46', 0, 0.95, 0, 0.44, 0.34, 0.44);
      p(root, G.cyl, '#565b64', 0, 1.16, 0, 0.46, 0.1, 0.46);
      p(root, G.cyl, WOOD_L, 0.1, 1.34, -0.12, 0.035, 0.75, 0.035, 0.3, 0, -0.3);
      for (let i = 0; i < 6; i++) { const ang = i * 1.05; p(root, G.icoLow, i % 2 ? STONE : STONE_D, Math.cos(ang) * 0.45, 0.13, Math.sin(ang) * 0.45, 0.18, 0.13, 0.18); }
      a.flames.push(flame(root, 0, 0.2, 0, 1.5), flame(root, 0.16, 0.16, 0.1, 1.0), flame(root, -0.14, 0.16, -0.06, 1.1));
      p(root, G.ico, '#f2d98a', 0, 1.28, 0, 0.24, 0.08, 0.24);
      break;
    }
    case 'chemistry_station': {
      p(root, G.box, WOOD_D, 0, 0.92, 0, 1.7, 0.14, 0.85);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, '#4a5c66', sx * 0.72, 0.45, sz * 0.3, 0.12, 0.9, 0.12);
      p(root, G.box, '#3b6f7c', 0, 1.06, 0, 1.5, 0.12, 0.7);
      const cols = ['#62d7ff', '#8cffcb', '#ff8ad8'];
      for (let i = 0; i < 3; i++) {
        const x = -0.45 + i * 0.45;
        p(root, G.ico, cols[i], x, 1.3, -0.05, 0.15, 0.17, 0.15, 0, 0, 0, 'glow');
        p(root, G.cyl, cols[i], x, 1.5, -0.05, 0.06, 0.32, 0.06);
        p(root, G.cyl, '#cfe1e8', x, 1.68, -0.05, 0.085, 0.09, 0.085);
      }
      p(root, G.cyl, '#7b8f99', 0.62, 1.32, 0.22, 0.055, 0.64, 0.055);
      p(root, G.torus, '#3c4a53', 0.62, 1.62, 0.22, 0.13, 0.13, 0.13, Math.PI / 2);
      p(root, G.box, '#22303a', 0, 0.55, -0.36, 1.2, 0.4, 0.08);
      break;
    }
    case 'medicine_station': {
      p(root, G.box, '#e7e3d5', 0, 0.92, 0, 1.55, 0.14, 0.85);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, '#8ba397', sx * 0.66, 0.45, sz * 0.3, 0.12, 0.9, 0.12);
      p(root, G.box, '#e9f4ee', 0, 1.5, 0.3, 0.9, 0.95, 0.1);
      p(root, G.box, '#3fbf7a', 0, 1.62, 0.24, 0.2, 0.56, 0.05, 0, 0, 0, 'glow');
      p(root, G.box, '#3fbf7a', 0, 1.62, 0.24, 0.56, 0.2, 0.05, 0, 0, 0, 'glow');
      p(root, G.ico, '#6ce0a0', -0.4, 1.16, -0.1, 0.14, 0.18, 0.14, 0, 0, 0, 'glow');
      p(root, G.cyl, '#f0f4f2', -0.4, 1.34, -0.1, 0.09, 0.18, 0.09);
      p(root, G.cyl, '#d5dde1', 0.1, 1.12, -0.12, 0.16, 0.2, 0.16);
      p(root, G.ico, '#f08f9d', 0.48, 1.16, -0.08, 0.18, 0.14, 0.18);
      p(root, G.box, '#d4dcd8', 0.48, 1.02, -0.02, 0.2, 0.06, 0.32);
      break;
    }
    case 'pal_gear': {
      p(root, G.box, WOOD_D, 0, 0.9, 0, 1.8, 0.14, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, METAL_D, sx * 0.76, 0.44, sz * 0.32, 0.14, 0.88, 0.14);
      p(root, G.box, '#4c9bd0', 0, 1.02, 0, 1.6, 0.1, 0.8);
      p(root, G.torus, '#4c9bd0', 0, 1.02, 0, 0.34, 0.34, 0.34, 0, 0, 0, 'glow');
      const orb = grp(root, -0.4, 1.45, -0.05);
      p(orb, G.ico, '#49a9ff', 0, 0, 0, 0.25, 0.25, 0.25);
      p(orb, G.ico, '#d9f2ff', 0, 0.12, 0, 0.17, 0.12, 0.17);
      p(orb, G.torus, '#1e2b3d', 0, 0, 0, 0.26, 0.26, 0.26, Math.PI / 2);
      p(orb, G.box, '#d9c2ff', 0, 0, -0.24, 0.2, 0.6, 0.35, 0, 0, 0.5, 'glow');
      a.float.push(orb);
      p(root, G.box, '#7e8f9d', 0.35, 1.12, 0.1, 0.55, 0.2, 0.4);
      p(root, G.box, '#55d7ff', 0.35, 1.24, 0.1, 0.36, 0.05, 0.26, 0, 0, 0, 'glow');
      p(root, G.box, '#e2b8ff', 0.68, 1.12, 0.1, 0.08, 0.28, 0.3);
      break;
    }
    case 'assembler': {
      p(root, G.box, '#36414d', 0, 0.22, 0, 2.3, 0.44, 1.7);
      p(root, G.box, METAL, -0.25, 1.25, 0, 1.65, 1.65, 1.4);
      p(root, G.box, METAL_D, -0.25, 2.12, 0, 1.8, 0.2, 1.55);
      p(root, G.box, '#1a2630', -0.25, 1.4, -0.71, 1.1, 0.72, 0.07);
      for (let i = 0; i < 3; i++) p(root, G.box, '#62e0ff', -0.63 + i * 0.38, 1.8, -0.76, 0.26, 0.1, 0.04, 0, 0, 0, 'glow');
      const gearA = grp(root, -0.55, 1.22, -0.76);
      const gearB = grp(root, 0.05, 1.22, -0.76);
      for (const g of [gearA, gearB]) {
        p(g, G.torus, '#5fd4ee', 0, 0, 0, 0.26, 0.26, 0.26, 0, 0, 0, 'glow');
        for (let i = 0; i < 6; i++) { const ang = (i / 6) * Math.PI * 2; p(g, G.box, '#8ae5f7', Math.cos(ang) * 0.3, Math.sin(ang) * 0.3, 0, 0.1, 0.1, 0.05); }
      }
      a.spin.push(gearA, gearB);
      p(root, G.box, '#596875', 0.85, 0.72, 0, 0.5, 0.5, 1.3);
      for (let i = 0; i < 4; i++) p(root, G.cyl, i % 2 ? '#9aa8b6' : '#d9a13c', 0.85, 1.0, -0.45 + i * 0.3, 0.13, 0.5, 0.13, 0, 0, Math.PI / 2);
      p(root, G.cyl, '#d9773e', 0.62, 2.15, 0.25, 0.2, 1.1, 0.2);
      p(root, G.ico, '#ff9b4a', 0.62, 2.72, 0.25, 0.14, 0.14, 0.14, 0, 0, 0, 'glow');
      p(root, G.box, '#4b5966', 0.85, 0.45, -0.9, 0.4, 0.36, 0.3);
      break;
    }
    case 'bed': {
      p(root, G.box, WOOD_D, 0, 0.28, 0, 0.95, 0.18, 1.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.4, 0.2, sz * 0.84, 0.12, 0.4, 0.12);
      p(root, G.box, WOOD, 0, 0.66, -0.9, 0.98, 0.95, 0.12);
      p(root, G.box, '#eef0e8', 0, 0.48, -0.05, 0.82, 0.24, 1.65);
      p(root, G.box, '#e7a8a1', 0, 0.58, 0.32, 0.86, 0.16, 1.1);
      p(root, G.box, '#f6f3e8', 0, 0.6, -0.65, 0.55, 0.18, 0.34);
      p(root, G.box, '#c97f7a', 0, 0.64, 0.86, 0.86, 0.1, 0.14);
      break;
    }
    case 'feed_box': {
      p(root, G.box, WOOD_D, 0, 0.3, 0, 1.5, 0.16, 0.8);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.65, 0.2, sz * 0.3, 0.14, 0.4, 0.14);
      p(root, G.box, WOOD, 0, 0.62, -0.36, 1.6, 0.5, 0.12);
      p(root, G.box, WOOD, 0, 0.62, 0.36, 1.6, 0.5, 0.12);
      for (const sx of [-1, 1]) p(root, G.box, WOOD_L, sx * 0.78, 0.62, 0, 0.12, 0.5, 0.8);
      for (let i = 0; i < 9; i++) p(root, G.icoLow, i % 3 === 0 ? '#d6b44d' : '#e9cd67', -0.56 + (i % 5) * 0.28, 0.6 + (i % 3) * 0.05, -0.16 + ((i * 3) % 4) * 0.11, 0.17, 0.13, 0.17);
      break;
    }
    case 'farm_plot': {
      p(root, G.box, '#5b3f28', 0, 0.16, 0, 2.75, 0.32, 2.75);
      p(root, G.box, '#6f4d30', 0, 0.33, 0, 2.55, 0.08, 2.55);
      for (let i = -1; i <= 1; i++) p(root, G.box, '#4a321e', 0, 0.39, i * 0.78, 2.5, 0.08, 0.22);
      for (const sx of [-1, 1]) { p(root, G.box, WOOD_D, sx * 1.34, 0.2, 0, 0.14, 0.36, 2.75); p(root, G.box, WOOD_D, 0, 0.2, sx * 1.34, 2.75, 0.36, 0.14); }
      const crops = grp(root, 0, 0.4, 0);
      for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 3; iz++) {
        const x = (ix - 1) * 0.78, z = (iz - 1) * 0.78;
        for (let k = 0; k < 3; k++) {
          const ang = k * 2.1 + ix + iz;
          p(crops, G.cone, k === 1 ? '#8bcf4e' : '#6dbb45', x + Math.cos(ang) * 0.13, 0.26, z + Math.sin(ang) * 0.13, 0.11, 0.52, 0.11, 0.14 * Math.cos(ang), 0, 0.16 * Math.sin(ang));
          p(crops, G.icoLow, '#b7e36d', x + Math.cos(ang) * 0.2, 0.48, z + Math.sin(ang) * 0.2, 0.09, 0.06, 0.14, 0.45, ang, 0);
        }
        p(crops, G.ico, (ix + iz) % 2 ? '#e6b84d' : '#d95b4c', x, 0.4, z, 0.09, 0.09, 0.09);
      }
      a.crops = crops;
      break;
    }
    case 'mining_station': {
      p(root, G.box, '#5c646d', 0, 0.16, 0, 2.1, 0.32, 1.7);
      for (const sx of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.85, 0.95, 0.1, 0.16, 1.6, 0.16);
      p(root, G.box, WOOD, 0, 1.78, 0.1, 2.05, 0.18, 0.3);
      p(root, G.cyl, METAL_D, 0, 1.52, 0.1, 0.09, 1.85, 0.09, 0, 0, Math.PI / 2);
      const wheel = grp(root, 0, 1.52, 0.1);
      p(wheel, G.torus, '#aab7c2', 0, 0, 0, 0.34, 0.34, 0.34, 0, 0, 0);
      p(wheel, G.box, WOOD_D, 0, 0, 0, 0.7, 0.08, 0.08);
      p(wheel, G.box, WOOD_D, 0, 0, 0, 0.08, 0.7, 0.08);
      a.spin.push(wheel);
      for (const [rx, rz, s] of [[-0.55, -0.45, 0.42], [0.5, -0.4, 0.34], [0.56, 0.42, 0.3]] as [number, number, number][]) {
        p(root, G.icoLow, STONE_D, rx, 0.45 + s / 2, rz, s, s * 0.9, s);
        p(root, G.octa, '#d98a4b', rx + 0.05, 0.6 + s / 2, rz - s * 0.36, 0.09, 0.09, 0.05, 0, 0, 0, 'glow');
      }
      p(root, G.box, '#2f3740', 0.1, 1.88, 0.1, 0.36, 0.38, 0.4);
      break;
    }
    case 'logging_station': {
      p(root, G.box, '#5a4630', 0, 0.12, 0, 1.9, 0.24, 1.5);
      p(root, G.cyl, WOOD_D, -0.35, 0.48, 0.1, 0.38, 0.6, 0.38);
      p(root, G.cyl, '#c79a62', -0.35, 0.8, 0.1, 0.33, 0.06, 0.33);
      p(root, G.torus, WOOD_D, -0.35, 0.84, 0.1, 0.22, 0.22, 0.22, Math.PI / 2);
      p(root, G.cyl, WOOD_D, 0.35, 0.45, 0.1, 0.3, 1.05, 0.3, 0, 0, Math.PI / 2);
      p(root, G.cyl, WOOD_L, 0.35, 0.45, -0.38, 0.26, 0.06, 0.26, 0, 0, Math.PI / 2);
      p(root, G.cyl, WOOD_D, 0.25, 0.45, 0.48, 0.26, 0.95, 0.26, 0, 0, Math.PI / 2);
      p(root, G.box, WOOD, 0.62, 0.86, 0.1, 0.08, 0.95, 0.08, 0, 0, -0.6);
      p(root, G.box, '#d7e1e8', 0.88, 1.2, 0.1, 0.38, 0.3, 0.08, 0, 0, -0.6);
      p(root, G.box, '#8a5a32', -0.3, 1.25, -0.35, 1.4, 0.16, 0.5);
      for (let i = 0; i < 3; i++) p(root, G.icoLow, '#78c45a', -0.8 + i * 0.5, 1.42, -0.35, 0.22, 0.14, 0.22);
      break;
    }
    case 'generator': {
      p(root, G.box, '#39434e', 0, 0.25, 0, 1.6, 0.5, 1.3);
      p(root, G.box, METAL, 0, 0.72, 0, 1.3, 0.5, 1.0);
      p(root, G.box, '#2a3038', 0, 0.72, -0.52, 0.8, 0.26, 0.06);
      for (let i = 0; i < 4; i++) p(root, G.box, '#ffe05a', -0.27 + i * 0.18, 0.72, -0.56, 0.08, 0.16, 0.04, 0, 0, 0, 'glow');
      p(root, G.cyl, '#6c7783', 0, 1.2, 0, 0.36, 0.54, 0.36);
      for (let i = 0; i < 4; i++) p(root, G.torus, '#d9773e', 0, 1.0 + i * 0.12, 0, 0.38, 0.38, 0.38, Math.PI / 2);
      const rotor = grp(root, 0, 1.56, 0);
      p(rotor, G.cyl, '#61d7ff', 0, 0, 0, 0.22, 0.2, 0.22, 0, 0, 0, 'glow');
      for (let i = 0; i < 4; i++) { const ang = (i / 4) * Math.PI * 2; p(rotor, G.box, '#c1d0dc', Math.cos(ang) * 0.45, 0.08, Math.sin(ang) * 0.45, 0.48, 0.06, 0.16, 0, -ang, 0); }
      a.spin.push(rotor);
      p(root, G.box, '#59e0ff', 0.42, 0.46, -0.66, 0.16, 0.2, 0.05, 0, 0, 0, 'glow');
      p(root, G.cyl, '#3a424b', -0.55, 1.3, 0.3, 0.06, 0.9, 0.06);
      break;
    }
    case 'cooler': {
      p(root, G.box, '#63727d', 0, 0.2, 0, 1.5, 0.4, 1.25);
      p(root, G.box, '#9bb7c4', 0, 0.88, 0, 1.35, 1.0, 1.1);
      p(root, G.box, '#d8edf4', 0, 1.42, 0, 1.48, 0.16, 1.22);
      p(root, G.box, '#7ddcf3', 0, 0.92, -0.57, 0.9, 0.62, 0.06, 0, 0, 0, 'glow');
      p(root, G.octa, '#caf8ff', -0.55, 1.65, -0.28, 0.22, 0.44, 0.22, 0, 0, -0.25, 'glow');
      p(root, G.octa, '#a7efff', 0.55, 1.58, 0.25, 0.18, 0.36, 0.18, 0, 0, 0.25, 'glow');
      p(root, G.torus, '#69cfe8', 0, 1.25, -0.6, 0.22, 0.22, 0.2);
      break;
    }
    case 'storage_chest': {
      p(root, G.box, '#6c6658', 0, 0.09, 0, 1.45, 0.18, 1.05);
      p(root, G.box, '#8a5a32', 0, 0.48, 0, 1.28, 0.62, 0.9);
      p(root, G.box, '#b9884f', 0, 0.86, 0, 1.34, 0.22, 0.96, 0.06);
      p(root, G.box, '#e4b866', 0, 0.5, -0.46, 1.32, 0.13, 0.05);
      p(root, G.box, '#e4b866', -0.56, 0.48, 0, 0.12, 0.66, 0.94);
      p(root, G.box, '#e4b866', 0.56, 0.48, 0, 0.12, 0.66, 0.94);
      p(root, G.box, '#ffd76a', 0, 0.68, -0.49, 0.2, 0.24, 0.06, 0, 0, 0, 'glow');
      p(root, G.box, '#3b3935', 0, 0.67, -0.53, 0.07, 0.14, 0.04);
      break;
    }
    case 'golden_chest': {
      p(root, G.box, '#6b5316', 0, 0.09, 0, 1.45, 0.18, 1.05);
      p(root, G.box, '#b8860b', 0, 0.48, 0, 1.28, 0.62, 0.9);
      p(root, G.box, '#e0b02e', 0, 0.86, 0, 1.34, 0.22, 0.96, 0.06);
      p(root, G.box, '#ffe27a', 0, 0.5, -0.46, 1.32, 0.13, 0.05);
      p(root, G.box, '#fff0a0', -0.56, 0.48, 0, 0.12, 0.66, 0.94);
      p(root, G.box, '#fff0a0', 0.56, 0.48, 0, 0.12, 0.66, 0.94);
      p(root, G.box, '#fff7c2', 0, 0.68, -0.49, 0.2, 0.24, 0.06, 0, 0, 0, 'glow');
      p(root, G.box, '#4a3a12', 0, 0.67, -0.53, 0.07, 0.14, 0.04);
      break;
    }
    case 'warehouse': {
      p(root, G.box, '#6c6658', 0, 0.14, 0, 2.3, 0.28, 2.0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.96, 0.95, sz * 0.8, 0.18, 1.65, 0.18);
      for (const sz of [-1, 1]) { p(root, G.box, WOOD, 0, 1.48, sz * 0.82, 2.1, 0.16, 0.14); p(root, G.box, WOOD, 0, 0.75, sz * 0.82, 2.1, 0.14, 0.14); }
      p(root, G.box, '#9c6d42', 0, 1.95, -0.82, 1.05, 1.65, 0.12);
      p(root, G.box, '#c48e59', 0, 1.95, -0.89, 0.86, 1.48, 0.04);
      p(root, G.box, '#3b3935', 0, 2.1, -0.94, 0.07, 0.28, 0.04);
      p(root, G.box, WOOD_D, 0, 2.78, 0, 2.6, 0.14, 2.2, 0.12);
      p(root, G.box, '#7a5434', 0, 2.64, 0, 2.3, 0.14, 2.0, 0.12);
      p(root, G.box, WOOD_L, 0.72, 0.85, -0.95, 0.56, 0.56, 0.5);
      p(root, G.box, WOOD_L, 0.2, 0.72, 0.86, 0.5, 0.5, 0.45);
      p(root, G.box, '#d3ae70', -0.64, 0.72, 0.86, 0.56, 0.6, 0.46);
      break;
    }
    case 'healing_station': {
      p(root, G.cyl, '#d5dcd6', 0, 0.2, 0, 0.85, 0.4, 0.85);
      p(root, G.cyl, '#f0f4ee', 0, 0.46, 0, 0.58, 0.24, 0.58);
      p(root, G.torus, '#46c98a', 0, 0.84, 0, 0.62, 0.62, 0.62, Math.PI / 2, 0, 0, 'glow');
      const orb = grp(root, 0, 1.45, 0);
      p(orb, G.octa, '#7ff0c3', 0, 0, 0, 0.3, 0.46, 0.3, 0, 0, 0, 'glow');
      p(orb, G.octa, '#e7fff5', 0, 0, 0, 0.16, 0.28, 0.16, 0, 0, 0, 'glow');
      a.float.push(orb);
      for (const s of [-1, 1]) { p(root, G.box, '#f0f4ee', s * 0.82, 0.8, 0, 0.16, 1.4, 0.16); p(root, G.box, '#46c98a', s * 0.82, 1.38, 0, 0.26, 0.26, 0.26, 0, 0, 0, 'glow'); }
      break;
    }
    case 'breeding_facility': {
      p(root, G.box, '#6f4d30', 0, 0.12, 0, 2.6, 0.24, 2.6);
      for (let i = 0; i < 13; i++) {
        const t = i / 12 - 0.5, x = i % 2 === 0 ? t * 2.5 : (i % 4 === 1 ? 1.22 : -1.22);
        const z = i % 2 === 0 ? (i % 4 === 0 ? -1.22 : 1.22) : t * 2.5;
        p(root, G.box, WOOD_D, x, 0.55, z, 0.14, 0.9, 0.14);
        p(root, G.box, WOOD_L, x, 0.9, z, i % 2 === 0 ? 0.4 : 0.18, 0.12, i % 2 === 0 ? 0.18 : 0.4);
      }
      p(root, G.cyl, '#e3c06a', 0, 0.3, 0, 0.78, 0.16, 0.78);
      for (let i = 0; i < 8; i++) { const ang = i * 0.8; p(root, G.box, '#d4b15c', Math.cos(ang) * 0.5, 0.42, Math.sin(ang) * 0.5, 0.55, 0.05, 0.09, 0, ang, 0.15); }
      p(root, G.ico, '#f4e0c2', -0.24, 0.56, -0.1, 0.2, 0.26, 0.2);
      p(root, G.ico, '#f6c6da', 0.24, 0.54, 0.14, 0.18, 0.24, 0.18);
      p(root, G.ico, '#d7ecf8', 0.02, 0.54, -0.3, 0.16, 0.22, 0.16);
      const heart = grp(root, 0, 1.8, 0);
      p(heart, G.octa, '#ff8ab8', 0, 0, 0, 0.2, 0.26, 0.16, 0, 0, 0, 'glow');
      a.float.push(heart);
      break;
    }
    case 'incubator': {
      p(root, G.cyl, '#6c7780', 0, 0.2, 0, 0.9, 0.4, 0.9);
      p(root, G.cyl, '#a8b6be', 0, 0.46, 0, 0.78, 0.18, 0.78);
      p(root, G.ico, '#d8eef5', 0, 1.0, 0, 0.72, 0.86, 0.72, 0, 0, 0, 'glow');
      p(root, G.ico, '#bfe7f2', 0, 1.0, 0, 0.76, 0.9, 0.76);
      p(root, G.ico, '#87cfe2', 0, 1.0, 0, 0.66, 0.8, 0.66, 0, 0, 0, 'glow');
      p(root, G.ico, '#fff0c2', 0, 0.95, -0.05, 0.32, 0.4, 0.32);
      p(root, G.ico, '#f1b5cf', 0, 0.92, 0.1, 0.12, 0.14, 0.12);
      p(root, G.cyl, '#e2b24c', 0, 1.88, 0, 0.1, 0.16, 0.1);
      p(root, G.ico, '#61d7ff', 0, 1.98, 0, 0.16, 0.16, 0.16, 0, 0, 0, 'glow');
      p(root, G.box, '#59c6e0', 0.82, 0.95, -0.1, 0.12, 1.15, 0.16);
      p(root, G.box, '#48a8c4', 0.82, 1.48, -0.1, 0.2, 0.14, 0.24);
      const ring = p(root, G.torus, '#8fe9ff', 0, 0.6, 0, 0.7, 0.7, 0.7, Math.PI / 2, 0, 0, 'glow');
      a.spin.push(ring);
      break;
    }
    case 'training_station': {
      p(root, G.box, WOOD_D, 0, 0.12, 0, 1.1, 0.24, 1.1);
      p(root, G.cyl, WOOD_D, 0, 1.15, 0, 0.14, 2.1, 0.14);
      p(root, G.box, WOOD, 0, 1.55, 0, 1.45, 0.14, 0.14);
      p(root, G.box, WOOD, 0, 0.55, 0, 1.0, 0.12, 0.3);
      p(root, G.ico, '#d9c29b', 0, 2.05, 0, 0.32, 0.36, 0.3, 0, 0, 0.1);
      p(root, G.box, '#b24c42', 0, 2.05, -0.25, 0.38, 0.08, 0.1);
      p(root, G.ico, '#c9a678', 0, 1.2, 0, 0.46, 0.52, 0.36);
      p(root, G.box, '#8f6b47', 0, 1.2, -0.4, 0.7, 0.12, 0.16);
      p(root, G.cone4, '#c2ccd5', 0.55, 1.87, 0, 0.07, 0.34, 0.07);
      p(root, G.box, '#7f8d99', 0.52, 1.58, 0, 0.08, 0.14, 0.14);
      break;
    }
    case 'turret': {
      p(root, G.cyl, STONE_D, 0, 0.2, 0, 0.7, 0.4, 0.7);
      p(root, G.cyl, METAL_D, 0, 0.62, 0, 0.5, 0.5, 0.5);
      p(root, G.box, METAL, 0, 0.94, 0, 0.8, 0.2, 0.8);
      const head = grp(root, 0, 1.25, 0);
      p(head, G.box, '#5f6d79', 0, 0, 0, 0.72, 0.48, 0.78);
      p(head, G.box, '#3b4650', 0, 0.05, 0, 0.56, 0.3, 0.86);
      p(head, G.cyl, '#80919e', 0, 0.02, -0.6, 0.13, 0.72, 0.13, Math.PI / 2);
      p(head, G.cyl, '#2f3942', 0, 0.02, -0.98, 0.16, 0.14, 0.16, Math.PI / 2);
      p(head, G.box, '#62e0ff', 0, 0.16, -0.4, 0.3, 0.08, 0.08, 0, 0, 0, 'glow');
      p(head, G.ico, '#62e0ff', 0.38, 0.14, -0.1, 0.1, 0.1, 0.1, 0, 0, 0, 'glow');
      a.rotor = head; a.spin.push(head);
      for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + Math.PI / 4; p(root, G.box, METAL_D, Math.cos(ang) * 0.45, 0.34, Math.sin(ang) * 0.45, 0.3, 0.24, 0.14, 0, -ang, 0); }
      break;
    }
    case 'spike_trap': {
      p(root, G.box, WOOD_D, 0, 0.1, 0, 1.5, 0.2, 1.5);
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        p(root, G.cone4, '#d8e1e8', ix * 0.44, 0.46, iz * 0.44, 0.14, 0.62, 0.14, 0, 0.3 * (ix + iz), 0);
        p(root, G.cone4, '#9aa6b0', ix * 0.44, 0.3, iz * 0.44, 0.2, 0.38, 0.2, 0, 0.3 * (ix + iz), 0);
      }
      p(root, G.box, METAL_D, 0, 0.2, 0, 1.56, 0.12, 1.56);
      break;
    }
    case 'watchtower': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.62, 1.9, sz * 0.62, 0.2, 3.8, 0.2, 0, 0, sx * 0.08 * sz);
      p(root, G.box, WOOD, 0, 1.3, 0, 1.5, 0.14, 1.5);
      p(root, G.box, WOOD, 0, 2.6, 0, 1.5, 0.14, 1.5);
      for (const s of [-1, 1]) { p(root, G.box, WOOD_D, s * 0.72, 3.2, 0, 0.12, 2.4, 0.12, 0, 0, s * 0.55); p(root, G.box, WOOD_D, 0, 3.2, s * 0.72, 0.12, 2.4, 0.12, s * 0.55, 0, 0); }
      p(root, G.box, WOOD, 0, 3.86, 0, 2.0, 0.18, 2.0);
      p(root, G.box, WOOD_D, 0, 3.72, 0, 1.7, 0.16, 1.7);
      for (const s of [-1, 1]) {
        p(root, G.box, WOOD, s * 0.9, 4.3, 0, 0.12, 0.8, 2.0); p(root, G.box, WOOD, 0, 4.3, s * 0.9, 2.0, 0.8, 0.12);
      }
      for (const s of [-1, 1]) p(root, G.box, WOOD_D, s * 0.7, 5.05, 0, 0.14, 2.0, 0.14, 0, 0, s * 0.65);
      p(root, G.box, '#b24c42', 0, 5.7, 0, 2.4, 0.2, 1.9, 0, 0, 0);
      p(root, G.box, WOOD_D, 0, 4.5, 0, 0.16, 1.1, 0.16);
      a.flames.push(flame(root, 0, 5.1, 0, 1.3));
      p(root, G.cyl, '#3a332e', 0, 5.0, 0, 0.22, 0.12, 0.22);
      break;
    }
    case 'torch': {
      p(root, G.box, WOOD_D, 0, 0.55, 0, 0.11, 1.1, 0.11);
      p(root, G.icoLow, STONE_D, 0, 0.08, 0, 0.26, 0.14, 0.26);
      p(root, G.cyl, '#4a3a2e', 0, 1.14, 0, 0.16, 0.2, 0.16);
      a.flames.push(flame(root, 0, 1.2, 0, 1.25));
      break;
    }
    case 'campfire': {
      for (let i = 0; i < 7; i++) { const ang = (i / 7) * Math.PI * 2; p(root, G.icoLow, i % 2 ? STONE : STONE_D, Math.cos(ang) * 0.48, 0.12, Math.sin(ang) * 0.48, 0.2, 0.15, 0.2); }
      for (let i = 0; i < 3; i++) p(root, G.cyl, WOOD_D, 0, 0.22 + i * 0.03, 0, 0.12, 0.9, 0.12, Math.PI / 2, (i / 3) * Math.PI, 0.1);
      a.flames.push(flame(root, 0, 0.32, 0, 2.0), flame(root, 0.17, 0.28, 0.08, 1.2), flame(root, -0.15, 0.28, -0.08, 1.3));
      break;
    }
    case 'loot_cache': {
      const tier = opts.tier || 1;
      const shell = tier === 3 ? '#4c3a72' : tier === 2 ? '#4f5d68' : '#8a5a32';
      const trim = tier === 3 ? '#ffcf4d' : tier === 2 ? '#c4d2dc' : '#e0b354';
      p(root, G.box, '#3d434a', 0, 0.13, 0, 1.12, 0.26, 0.78);
      p(root, G.box, shell, 0, 0.52, 0, 1.02, 0.56, 0.68);
      p(root, G.box, trim, 0, 0.52, -0.35, 1.06, 0.12, 0.05);
      for (const s of [-1, 1]) p(root, G.box, trim, s * 0.45, 0.52, -0.34, 0.12, 0.58, 0.08);
      const lid = grp(root, 0, 0.8, 0.34);
      p(lid, G.box, shell, 0, 0, -0.34, 1.02, 0.2, 0.68);
      p(lid, G.box, trim, 0, 0.1, -0.34, 1.06, 0.07, 0.5);
      p(lid, G.box, trim, 0, 0, 0.01, 0.2, 0.3, 0.1);
      a.lid = lid;
      if (tier >= 2) { p(root, G.ico, tier === 3 ? '#ff4d9e' : '#ffd36a', 0, 0.86, 0, 0.1, 0.12, 0.1, 0, 0, 0, 'glow'); }
      if (opts.opened) lid.rotation.x = 1.15;
      break;
    }
    case 'wood_logging_camp': {
      p(root, G.box, WOOD_D, 0, 0.08, 0, 2.3, 0.16, 2.1);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.95, 0.5, sz * 0.85, 0.18, 0.8, 0.18);
      p(root, G.box, '#b24c42', 0, 1.72, 0.05, 2.5, 0.14, 1.0, 0.32);
      p(root, G.box, '#8f3b34', 0, 1.72, -0.95, 2.5, 0.14, 1.0, -0.32);
      p(root, G.cyl, '#8a5a32', -0.5, 0.55, 0, 0.42, 1.9, 0.42, 0, Math.PI / 2, 0, 'lam');
      for (let i = 0; i < 4; i++) p(root, G.cyl, i % 2 ? '#9b6a3e' : '#d6a66a', 0.25, 0.36 + (i % 2) * 0.28, -0.35 + (i % 2) * 0.5, 0.2, 1.5, 0.2, Math.PI / 2, 0, 0);
      const saw = grp(root, 0.55, 1.05, 0.3);
      p(saw, G.cyl, '#d5e0e8', 0, 0, 0, 0.46, 0.08, 0.46, 0, 0, Math.PI / 2);
      for (let i = 0; i < 10; i++) { const ang = (i / 10) * Math.PI * 2; p(saw, G.cone4, '#f2f7fa', Math.cos(ang) * 0.5, Math.sin(ang) * 0.5, 0, 0.07, 0.16, 0.09, 0, 0, ang - Math.PI / 2); }
      a.spin.push(saw);
      p(root, G.box, WOOD, 0.55, 0.6, 0.3, 0.3, 0.9, 0.3);
      break;
    }
    case 'stone_quarry': {
      for (let i = 0; i < 3; i++) p(root, G.box, i === 1 ? STONE : STONE_D, 0, 0.22 + i * 0.34, 0, 2.5 - i * 0.5, 0.34, 2.3 - i * 0.5);
      for (let i = 0; i < 5; i++) p(root, G.icoLow, i % 2 ? STONE : '#a3abb3', -0.8 + i * 0.4, 1.36, (i % 2 ? -0.3 : 0.35), 0.3, 0.26, 0.3, i, i * 0.7, 0);
      for (const sx of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.95, 1.5, 0.55, 0.16, 2.0, 0.16);
      p(root, G.box, WOOD, 0, 2.45, 0.55, 2.2, 0.14, 0.2);
      p(root, G.box, WOOD_D, 0, 2.2, 0.55, 0.14, 0.5, 0.14);
      p(root, G.box, '#8f99a3', 0.25, 1.75, 0.55, 0.5, 0.36, 0.26);
      p(root, G.box, '#d9b382', -0.6, 1.5, 0.0, 0.32, 0.4, 0.32);
      a.float.push(root.children[root.children.length - 4]);
      break;
    }
    case 'coal_mine': case 'copper_mine': case 'iron_mine': case 'silver_mine': case 'gold_mine': case 'crystal_mine': case 'rare_mineral_mine': {
      const oreCol: Record<string, string> = { coal_mine: '#2c2f36', copper_mine: '#d9793e', iron_mine: '#b4c0cc', silver_mine: '#e8f2ff', gold_mine: '#ffd23c', crystal_mine: '#9b6bff', rare_mineral_mine: '#4be3f2' };
      const ore = oreCol[type] || '#ffd23c';
      const tier = type === 'rare_mineral_mine' || type === 'crystal_mine' ? 2 : type === 'gold_mine' || type === 'silver_mine' ? 1 : 0;
      // hillside frame
      p(root, G.box, STONE_D, 0, 0.2, 0.45, 2.5, 0.4, 1.5);
      p(root, G.box, tier >= 1 ? METAL_D : STONE, 0, 1.05, 1.1, 2.7, 1.7, 0.4);
      p(root, G.box, tier >= 1 ? METAL : '#a3abb3', 0, 1.95, 1.1, 2.9, 0.22, 0.5);
      p(root, G.box, '#12151b', 0, 0.86, 0.88, 1.2, 1.3, 0.1);
      for (const sx of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.7, 0.95, 0.82, 0.18, 1.5, 0.22);
      p(root, G.box, WOOD, 0, 1.72, 0.82, 1.72, 0.2, 0.3);
      if (tier >= 1) for (let i = 0; i < 4; i++) p(root, G.box, METAL, (i % 2 ? 0.95 : -0.95), 0.5 + Math.floor(i / 2) * 0.7, 0.86, 0.1, 0.5, 0.1);
      // ore boulders and crystal veins
      for (let i = 0; i < 5; i++) p(root, G.icoLow, i % 3 === 0 ? ore : STONE, -1.25 + (i % 2) * 2.5 + (i > 1 ? 0 : 0), 0.42 + (i % 3) * 0.3, 0.4 + (i % 2) * 0.4, 0.34, 0.3, 0.34, i * 0.5, i * 0.9, 0);
      p(root, G.ico, ore, 0.35, 0.5, 0.55, 0.26, 0.3, 0.26, 0, 0, 0, 'glow');
      // rails and cart
      p(root, G.box, '#3c4048', -0.25, 0.42, -0.2, 0.12, 0.08, 2.2);
      p(root, G.box, '#3c4048', 0.15, 0.42, -0.2, 0.12, 0.08, 2.2);
      const cart = grp(root, -0.05, 0.62, -0.9);
      p(cart, G.box, METAL_D, 0, 0, 0, 0.78, 0.46, 1.0);
      p(cart, G.box, METAL, 0, 0.24, 0, 0.84, 0.1, 1.06);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(cart, G.cyl, '#262a30', sx * 0.42, -0.22, sz * 0.34, 0.16, 0.08, 0.16, 0, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) p(cart, G.icoLow, ore, -0.2 + (i % 2) * 0.4, 0.28 + (i > 1 ? 0.1 : 0), -0.2 + Math.floor(i / 2) * 0.36, 0.2, 0.18, 0.2, i, i * 0.6, 0);
      // mine lantern
      p(root, G.box, WOOD_D, 1.05, 2.35, 0.8, 0.12, 0.5, 0.12);
      const lamp = p(root, G.box, '#ffd36a', 1.05, 2.56, 0.8, 0.26, 0.3, 0.26, 0, 0, 0, 'glow');
      a.glow.push(lamp);
      a.spin.push(cart);
      break;
    }
    case 'haul_track': {
      // ore cart on rails: mine logistics that speeds up nearby mines
      for (const dx of [-0.34, 0.34]) p(root, G.box, '#3c4048', dx, 0.09, 0, 0.09, 0.08, 2.2);
      for (let i = 0; i < 5; i++) p(root, G.box, WOOD_D, 0, 0.05, -0.86 + i * 0.44, 1.05, 0.09, 0.16);
      const hcart = grp(root, 0, 0.38, 0.05);
      p(hcart, G.box, METAL_D, 0, 0, 0, 0.7, 0.42, 0.92);
      p(hcart, G.box, METAL, 0, 0.22, 0, 0.78, 0.1, 1.0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(hcart, G.cyl, '#262a30', sx * 0.38, -0.2, sz * 0.32, 0.15, 0.07, 0.15, 0, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) p(hcart, G.icoLow, i % 2 ? '#ffd36a' : '#b4c0cc', -0.18 + (i % 2) * 0.36, 0.27 + (i > 1 ? 0.1 : 0), -0.2 + Math.floor(i / 2) * 0.36, 0.2, 0.18, 0.2, i, i * 0.6, 0);
      const lamp = p(root, G.box, '#ffd36a', 0.95, 0.72, 0.9, 0.18, 0.24, 0.18, 0, 0, 0, 'glow');
      a.glow.push(lamp);
      a.spin.push(hcart);
      break;
    }
    case 'expedition_portal': {
      // rift gate: stone arch with a slowly turning crystal ring
      p(root, G.box, STONE_D, 0, 0.18, 0, 3.0, 0.36, 1.4);
      p(root, G.box, STONE, 0, 0.42, 0, 2.4, 0.18, 1.0);
      for (const sx of [-1, 1]) {
        p(root, G.box, STONE, sx * 1.12, 1.5, 0, 0.56, 2.3, 0.9);
        p(root, G.box, METAL, sx * 1.12, 2.7, 0, 0.7, 0.2, 1.0);
        p(root, G.ico, '#5fe3ff', sx * 1.12, 1.7, 0.5, 0.24, 0.3, 0.24, 0, 0, 0, 'glow');
      }
      p(root, G.box, STONE_D, 0, 2.78, 0, 2.9, 0.42, 1.0);
      p(root, G.ico, '#b98cff', 0, 3.22, 0, 0.42, 0.42, 0.42, 0, 0, 0, 'glow');
      const rift = grp(root, 0, 1.5, -0.1);
      p(rift, G.box, '#1a1240', 0, 0, 0, 1.5, 2.0, 0.12);
      p(rift, G.box, '#7a5cff', 0, 0, 0.07, 0.9, 1.7, 0.08, 0, 0, 0, 'glow');
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        p(rift, G.ico, i % 2 ? '#5fe3ff' : '#c58cff', Math.cos(ang) * 0.72, Math.sin(ang) * 0.85, 0.16, 0.2, 0.22, 0.14, i, i * 0.5, 0, 'glow');
      }
      a.spin.push(rift);
      break;
    }
    case 'breeding_pen': {
      // fenced pen with hay bed, water trough and a floating heart
      p(root, G.box, WOOD_D, 0, 0.1, 0, 3.0, 0.2, 3.0);
      p(root, G.box, '#e3c06a', 0, 0.22, 0.15, 1.3, 0.14, 1.1);
      for (let i = 0; i < 13; i++) {
        const t = i / 12 - 0.5, x = i % 2 === 0 ? t * 2.85 : (i % 4 === 1 ? 1.4 : -1.4);
        const z = i % 2 === 0 ? (i % 4 === 0 ? -1.4 : 1.4) : t * 2.85;
        p(root, G.box, WOOD_D, x, 0.55, z, 0.14, 0.9, 0.14);
        p(root, G.box, WOOD_L, x, 0.88, z, i % 2 === 0 ? 0.4 : 0.16, 0.12, i % 2 === 0 ? 0.16 : 0.4);
      }
      p(root, G.cyl, '#8fe0ff', -0.95, 0.3, 1.05, 0.36, 0.14, 0.36, 0, 0, 0, 'glow');
      p(root, G.box, WOOD_D, -0.95, 0.24, 1.05, 0.72, 0.12, 0.72);
      p(root, G.box, '#e7c59a', 0.2, 0.35, -0.1, 0.62, 0.18, 0.52);
      p(root, G.ico, '#f4e0c2', 0.05, 0.56, -0.1, 0.2, 0.26, 0.2);
      p(root, G.ico, '#f6c6da', 0.38, 0.54, 0.05, 0.18, 0.24, 0.18);
      const heart = grp(root, 0.2, 1.75, -0.1);
      p(heart, G.octa, '#ff8ab8', 0, 0, 0, 0.2, 0.27, 0.18, 0, 0, 0, 'glow');
      a.float.push(heart);
      break;
    }
    case 'breeding_farm': {
      // barn with silo, hay loft and a warm lantern
      p(root, G.box, WOOD_D, 0, 0.12, 0, 3.4, 0.24, 2.8);
      p(root, G.box, '#a65b3f', 0, 1.05, 0.55, 2.4, 1.85, 1.5);
      for (const sx of [-1, 1]) p(root, G.box, WOOD_L, sx * 1.22, 1.05, 0.55, 0.14, 1.95, 1.62);
      p(root, G.box, '#7a3f2c', 0, 2.1, 0.55, 2.7, 0.22, 1.8, 0.12);
      p(root, G.box, '#7a3f2c', 0, 2.35, 0.55, 2.3, 0.2, 1.5, -0.3);
      p(root, G.box, '#3b2a22', 0, 0.95, -0.21, 0.95, 1.5, 0.1);
      p(root, G.box, '#e3c06a', 0, 0.36, -0.98, 1.5, 0.2, 0.7);
      p(root, G.cyl, '#d9c291', -1.45, 1.15, -0.7, 0.52, 2.3, 0.52);
      p(root, G.cone, '#a65b3f', -1.45, 2.45, -0.7, 0.62, 0.42, 0.62);
      p(root, G.box, '#e3c06a', 1.1, 0.55, -0.9, 0.9, 0.35, 0.7);
      p(root, G.ico, '#f4e0c2', 1.0, 0.85, -0.9, 0.16, 0.22, 0.16);
      p(root, G.ico, '#f6c6da', 1.15, 0.82, -1.05, 0.15, 0.2, 0.15);
      const lamp = p(root, G.ico, '#ffd36a', 0, 1.55, -0.3, 0.14, 0.18, 0.14, 0, 0, 0, 'glow');
      a.glow.push(lamp);
      const heart = grp(root, 1.1, 1.7, -0.9);
      p(heart, G.octa, '#ff8ab8', 0, 0, 0, 0.18, 0.24, 0.16, 0, 0, 0, 'glow');
      a.float.push(heart);
      break;
    }
    case 'genetics_lab': {
      // glass dome with a spinning DNA helix
      p(root, G.cyl, STONE_D, 0, 0.18, 0, 1.5, 0.36, 1.5);
      p(root, G.cyl, METAL, 0, 0.42, 0, 1.25, 0.16, 1.25);
      p(root, G.ico, '#8fe0ff', 0, 1.3, 0, 1.12, 1.2, 1.12, 0, 0, 0, 'glow');
      p(root, G.ico, '#bfe7f2', 0, 1.3, 0, 1.16, 1.24, 1.16);
      p(root, G.ico, '#5ec8e8', 0, 1.3, 0, 0.98, 1.08, 0.98, 0, 0, 0, 'glow');
      const helix = grp(root, 0, 1.3, 0);
      for (let i = 0; i < 8; i++) {
        const y = -0.5 + i * 0.14, ang = i * 0.8;
        p(helix, G.ico, i % 2 ? '#ff8ad0' : '#63f2ff', Math.cos(ang) * 0.24, y, Math.sin(ang) * 0.24, 0.12, 0.12, 0.12, 0, 0, 0, 'glow');
        p(helix, G.box, '#e7f7ff', -Math.cos(ang) * 0.24, y, -Math.sin(ang) * 0.24, 0.1, 0.06, 0.1, 0, 0, 0, 'glow');
      }
      a.spin.push(helix);
      for (const sx of [-1, 1]) { p(root, G.box, METAL_D, sx * 1.35, 0.9, 0, 0.22, 1.3, 0.22); p(root, G.ico, sx > 0 ? '#ff8ad0' : '#63f2ff', sx * 1.35, 1.65, 0, 0.2, 0.24, 0.2, 0, 0, 0, 'glow'); }
      p(root, G.cyl, '#e2b24c', 0, 2.55, 0, 0.12, 0.3, 0.12);
      p(root, G.octa, '#b58cff', 0, 2.8, 0, 0.26, 0.36, 0.26, 0, 0, 0, 'glow');
      break;
    }
    case 'incubation_facility': {
      // rack of glass incubators with eggs and warm lamps
      p(root, G.box, METAL_D, 0, 0.15, 0, 2.8, 0.3, 1.6);
      p(root, G.box, METAL, 0, 0.36, 0, 2.6, 0.14, 1.4);
      for (let i = 0; i < 3; i++) {
        const x = -0.8 + i * 0.8;
        p(root, G.ico, '#d8eef5', x, 1.12, 0, 0.56, 0.92, 0.56, 0, 0, 0, 'glow');
        p(root, G.ico, '#bfe7f2', x, 1.12, 0, 0.6, 0.96, 0.6);
        p(root, G.ico, '#87cfe2', x, 1.12, 0, 0.5, 0.84, 0.5, 0, 0, 0, 'glow');
        p(root, G.ico, '#fff0c2', x - 0.1, 0.92, -0.05, 0.26, 0.34, 0.26);
        p(root, G.ico, '#f1b5cf', x + 0.12, 0.9, 0.08, 0.1, 0.12, 0.1);
        p(root, G.cyl, '#e2b24c', x, 1.66, 0, 0.09, 0.14, 0.09);
      }
      p(root, G.box, '#59c6e0', 1.36, 0.95, -0.1, 0.14, 1.2, 0.16);
      p(root, G.box, '#48a8c4', 1.36, 1.52, -0.1, 0.22, 0.14, 0.24);
      p(root, G.box, '#59c6e0', -1.36, 0.95, -0.1, 0.14, 1.2, 0.16);
      const ring = p(root, G.torus, '#8fe9ff', 0, 0.62, 0, 1.2, 1.2, 1.2, Math.PI / 2, 0, 0, 'glow');
      a.spin.push(ring);
      break;
    }
    case 'mutation_chamber': {
      // glowing chamber with energy coils and suspended crystal
      p(root, G.cyl, STONE_D, 0, 0.2, 0, 1.35, 0.4, 1.35);
      p(root, G.cyl, METAL, 0, 0.48, 0, 1.1, 0.2, 1.1);
      p(root, G.cyl, '#b58cff', 0, 1.35, 0, 0.74, 1.7, 0.74, 0, 0, 0, 'glow');
      p(root, G.cyl, '#7a5cff', 0, 1.35, 0, 0.5, 1.5, 0.5, 0, 0, 0, 'glow');
      for (let i = 0; i < 3; i++) {
        const ang = i * 2.094;
        const cx = Math.cos(ang) * 0.95, cz = Math.sin(ang) * 0.95;
        p(root, G.box, METAL_D, cx, 1.3, cz, 0.16, 2.2, 0.16);
        p(root, G.torus, '#63f2ff', cx, 1.4, cz, 0.34, 0.34, 0.34, Math.PI / 2, 0, 0, 'glow');
      }
      p(root, G.box, METAL, 0, 2.45, 0, 1.9, 0.18, 1.9);
      p(root, G.cyl, METAL_D, 0, 2.65, 0, 0.4, 0.26, 0.4);
      const core = grp(root, 0, 2.98, 0);
      p(core, G.octa, '#c58cff', 0, 0, 0, 0.3, 0.42, 0.3, 0, 0, 0, 'glow');
      p(core, G.octa, '#63f2ff', 0, 0, 0, 0.16, 0.24, 0.16, 0, 0, 0, 'glow');
      a.float.push(core);
      const ring = p(root, G.torus, '#ff8ad0', 0, 1.4, 0, 1.02, 1.02, 1.02, Math.PI / 2, 0, 0, 'glow');
      a.spin.push(ring);
      break;
    }
    case 'elite_breeding_center': {
      // domed hall with twin spires, golden rings and glowing eggs
      p(root, G.cyl, STONE_D, 0, 0.16, 0, 2.1, 0.32, 2.1);
      p(root, G.cyl, '#e8e2d8', 0, 0.42, 0, 1.8, 0.24, 1.8);
      p(root, G.cyl, '#d9b24b', 0, 0.56, 0, 1.4, 0.12, 1.4);
      for (const sx of [-1, 1]) {
        p(root, G.box, '#efe6da', sx * 1.55, 1.3, -0.4, 0.4, 2.2, 0.4);
        p(root, G.cone, '#d9b24b', sx * 1.55, 2.62, -0.4, 0.42, 0.7, 0.42);
        p(root, G.octa, '#ffcf6a', sx * 1.55, 3.12, -0.4, 0.2, 0.3, 0.2, 0, 0, 0, 'glow');
      }
      p(root, G.ico, '#f4efe6', 0, 1.3, 0.2, 1.3, 1.05, 1.3);
      p(root, G.ico, '#ffe9f4', 0, 1.34, 0.2, 1.2, 0.95, 1.2, 0, 0, 0, 'glow');
      for (let i = 0; i < 3; i++) {
        const x = -0.62 + i * 0.62;
        p(root, G.ico, i === 1 ? '#ffd7ea' : '#d9ecff', x, 1.02, -0.62, 0.26, 0.36, 0.26);
        p(root, G.octa, i === 1 ? '#ff8ac4' : '#63f2ff', x, 1.4, -0.66, 0.1, 0.14, 0.08, 0, 0, 0, 'glow');
      }
      const halo = p(root, G.torus, '#ffcf6a', 0, 2.5, 0.2, 0.9, 0.9, 0.9, Math.PI / 2, 0, 0, 'glow');
      a.spin.push(halo);
      const heart = grp(root, 0, 3.05, 0.2);
      p(heart, G.octa, '#ffcf6a', 0, 0, 0, 0.3, 0.42, 0.24, 0, 0, 0, 'glow');
      a.float.push(heart);
      break;
    }
    case 'wood_workshop': {
      p(root, G.box, WOOD_D, 0, 0.5, 0, 1.8, 0.14, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.75, 0.25, sz * 0.33, 0.16, 0.5, 0.16);
      for (let i = 0; i < 3; i++) p(root, G.cyl, '#8a5a32', -0.55, 0.72, -0.22 + i * 0.22, 0.12, 0.66, 0.12, 0, 0, Math.PI / 2);
      const saw = p(root, G.cyl, '#d9e2ea', 0.45, 1.02, 0, 0.36, 0.05, 0.36, Math.PI / 2); a.spin.push(saw);
      p(root, G.box, '#e3b47f', 0.45, 0.62, 0, 0.5, 0.14, 0.5);
      break;
    }
    case 'masonry_station': {
      p(root, G.box, STONE_D, 0, 0.35, 0, 1.7, 0.5, 0.9);
      p(root, G.box, STONE, 0, 0.64, 0, 1.78, 0.12, 0.98);
      p(root, G.box, '#b3b2a8', -0.4, 0.9, 0, 0.62, 0.36, 0.5);
      p(root, G.box, '#a7aeb5', 0.35, 0.86, 0.05, 0.5, 0.28, 0.42);
      p(root, G.box, '#8a5a32', 0.62, 0.98, -0.15, 0.1, 0.56, 0.1, 0, 0, -0.4);
      p(root, G.box, METAL, 0.86, 1.26, -0.15, 0.34, 0.2, 0.12, 0, 0, -0.4);
      break;
    }
    case 'concrete_mixer': {
      p(root, G.box, METAL_D, 0, 0.25, 0, 1.3, 0.5, 1.1);
      const drum = grp(root, 0, 1.05, 0);
      p(drum, G.cyl, '#a8aaa6', 0, 0, 0, 0.62, 0.95, 0.62, 0, 0, Math.PI / 2 - 0.5);
      p(drum, G.torus, '#7f817d', 0, 0, 0, 0.64, 0.64, 0.64, Math.PI / 2 - 0.5);
      p(drum, G.cyl, '#5d646c', 0.2, 0.1, 0, 0.24, 0.3, 0.24); a.spin.push(drum);
      p(root, G.cyl, '#c6c8c3', 0.85, 0.72, 0.2, 0.3, 0.5, 0.3);
      break;
    }
    case 'ore_crusher': {
      p(root, G.box, METAL_D, 0, 0.35, 0, 1.5, 0.7, 1.2);
      p(root, G.box, '#4e5b67', 0, 1.35, 0, 1.5, 0.6, 0.9);
      p(root, G.box, '#2f3440', 0, 1.36, -0.46, 0.8, 0.36, 0.06);
      for (const sx of [-1, 1]) p(root, G.box, METAL, sx * 0.86, 0.8, 0, 0.16, 1.2, 1.0);
      const wheel = grp(root, 0.98, 0.95, 0);
      p(wheel, G.cyl, '#d9b382', 0, 0, 0, 0.42, 0.16, 0.42, 0, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) p(wheel, G.box, '#7a5434', 0, 0, 0, 0.14, 0.76, 0.14, i * Math.PI / 4);
      a.spin.push(wheel);
      break;
    }
    case 'foundry': {
      p(root, G.box, '#4e5b67', 0, 0.45, 0, 1.9, 0.9, 1.5);
      p(root, G.box, '#5d6975', 0, 1.35, 0.1, 1.6, 1.1, 1.2);
      p(root, G.cyl, '#3a434c', 0, 2.15, 0.1, 0.45, 1.4, 0.45);
      p(root, G.box, '#1c1f26', 0, 1.05, -0.52, 0.72, 0.56, 0.1);
      const fire = p(root, G.box, '#ff9a4d', 0, 0.95, -0.55, 0.5, 0.34, 0.08, 0, 0, 0, 'glow'); a.flames.push(fire);
      p(root, G.box, '#c97a3a', 0, 0.92, 1.0, 0.6, 0.18, 0.5);
      p(root, G.box, '#ffd24a', -0.5, 1.0, 0.95, 0.24, 0.14, 0.3);
      break;
    }
    case 'metalworking_bench': {
      p(root, G.box, '#5d646c', 0, 0.5, 0, 1.6, 0.24, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, METAL_D, sx * 0.66, 0.25, sz * 0.32, 0.18, 0.5, 0.18);
      p(root, G.box, METAL, -0.35, 0.78, 0, 0.62, 0.26, 0.36);
      p(root, G.cone4, METAL, -0.35, 0.98, -0.22, 0.24, 0.46, 0.36, Math.PI / 2);
      for (let i = 0; i < 3; i++) p(root, G.cyl, i === 0 ? '#d9793e' : i === 1 ? '#9aa8b6' : '#f4bb35', 0.3 + i * 0.22, 0.7, 0.12, 0.08, 0.62, 0.08, Math.PI / 2);
      p(root, G.box, '#d9b382', 0.42, 0.72, -0.24, 0.36, 0.12, 0.24);
      break;
    }
    case 'mint': {
      p(root, G.box, WOOD_D, 0, 0.55, 0, 1.5, 0.2, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.62, 0.28, sz * 0.33, 0.16, 0.56, 0.16);
      p(root, G.box, '#7a8794', 0, 1.35, 0, 0.3, 1.3, 0.3);
      p(root, G.cyl, '#ffd23c', 0, 2.02, 0, 0.28, 0.18, 0.28);
      p(root, G.box, '#9aa8b6', 0, 1.08, 0, 0.72, 0.22, 0.62);
      for (let i = 0; i < 3; i++) p(root, G.cyl, '#ffd23c', 0.36 + i * 0.13, 0.74, 0.1, 0.1, 0.06, 0.1);
      p(root, G.cyl, '#fff2a8', -0.38, 0.74, 0.08, 0.14, 0.08, 0.14, 0, 0, 0, 'glow');
      break;
    }
    case 'gem_polisher': {
      p(root, G.box, '#4e5b67', 0, 0.42, 0, 1.5, 0.24, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, METAL_D, sx * 0.62, 0.22, sz * 0.32, 0.16, 0.44, 0.16);
      const disc = p(root, G.cyl, '#c7d6e6', 0.3, 0.92, 0, 0.46, 0.12, 0.46, 0, 0, Math.PI / 2); a.spin.push(disc);
      p(root, G.cyl, '#d9b382', 0.3, 0.92, 0.08, 0.12, 0.16, 0.12, 0, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) p(root, G.octa, ['#d73552', '#365ee0', '#35d7e8', '#22b46b'][i], -0.5, 0.62, -0.24 + i * 0.16, 0.11, 0.14, 0.11, 0, 0, 0, 'glow');
      p(root, G.cone, '#8fe0ff', -0.15, 0.88, -0.1, 0.16, 0.34, 0.16, 0, 0, 0, 'glow');
      break;
    }
    case 'jewelry_bench': {
      p(root, G.box, '#6b4a5c', 0, 0.68, 0, 1.5, 0.16, 0.85);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, '#4d3442', sx * 0.62, 0.34, sz * 0.3, 0.14, 0.68, 0.14);
      p(root, G.box, '#f0d9a0', 0, 0.8, 0, 1.42, 0.06, 0.78);
      for (let i = 0; i < 4; i++) p(root, G.octa, ['#ffd24a', '#d73552', '#35d7e8', '#22b46b'][i], -0.45 + i * 0.3, 0.92, -0.12, 0.13, 0.17, 0.13, 0, 0, 0, 'glow');
      p(root, G.torus, '#ffd24a', -0.15, 0.92, 0.18, 0.16, 0.16, 0.1, Math.PI / 2);
      const lamp = p(root, G.ico, '#fff2a8', 0.58, 1.38, 0, 0.12, 0.14, 0.12, 0, 0, 0, 'glow'); a.float.push(lamp);
      p(root, G.box, '#7a8794', 0.58, 1.1, 0, 0.08, 0.46, 0.08);
      break;
    }
    case 'recruitment_station': {
      p(root, G.box, WOOD_D, 0, 0.5, 0, 1.6, 0.16, 0.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD, sx * 0.7, 0.25, sz * 0.34, 0.16, 0.5, 0.16);
      p(root, G.box, WOOD, 0, 1.25, 0.36, 1.7, 0.14, 0.14);
      for (const sx of [-1, 1]) p(root, G.box, WOOD, sx * 0.82, 0.92, 0.36, 0.14, 1.5, 0.14);
      p(root, G.box, '#e4c36f', 0, 1.08, 0.36, 1.2, 0.72, 0.05);
      p(root, G.box, '#d9a683', -0.25, 1.08, 0.32, 0.5, 0.5, 0.05, 0, 0, 0, 'glow');
      p(root, G.box, '#c9c2a8', 0.35, 0.72, 0, 0.36, 0.12, 0.42);
      p(root, G.torus, '#ffd24a', 0.62, 0.86, -0.12, 0.2, 0.2, 0.2, Math.PI / 2, 0, 0, 'glow');
      break;
    }
    case 'market_stall': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, WOOD_D, sx * 0.9, 1.0, sz * 0.55, 0.14, 2.0, 0.14);
      p(root, G.box, WOOD, 0, 0.68, -0.45, 2.0, 0.72, 0.32);
      p(root, G.box, WOOD_L, 0, 1.08, -0.45, 2.06, 0.12, 0.42);
      for (let i = 0; i < 6; i++) p(root, G.box, i % 2 ? '#f0d08a' : '#c9583e', -0.82 + i * 0.33, 2.12, 0, 0.34, 0.22, 1.36, 0.3, 0, 0);
      p(root, G.box, '#e4c36f', -0.52, 1.22, -0.42, 0.36, 0.3, 0.3);
      p(root, G.box, '#d73552', 0.0, 1.2, -0.42, 0.26, 0.26, 0.26);
      p(root, G.box, '#35d7e8', 0.42, 1.2, -0.42, 0.3, 0.26, 0.3);
      p(root, G.box, '#d9b382', 1.05, 1.4, -0.3, 0.08, 1.0, 0.08);
      p(root, G.box, '#ffd36a', 1.05, 1.84, -0.42, 0.6, 0.34, 0.08, 0, 0, 0, 'glow');
      break;
    }
    case 'trade_post': {
      p(root, G.cyl, WOOD_D, 0, 0.3, 0, 0.72, 0.25, 0.72);
      p(root, G.cyl, WOOD, 0, 1.5, 0, 0.16, 2.6, 0.16);
      p(root, G.box, WOOD_D, 0, 2.42, 0.05, 1.5, 0.86, 0.14);
      p(root, G.box, '#f2e7c9', 0, 2.42, -0.04, 1.3, 0.66, 0.05);
      p(root, G.box, '#b3b2a8', 0, 2.42, -0.08, 0.9, 0.46, 0.04);
      p(root, G.box, '#c9583e', 0.22, 2.48, -0.11, 0.12, 0.12, 0.04, 0, 0, 0, 'glow');
      p(root, G.box, '#67d9ff', -0.2, 2.34, -0.11, 0.1, 0.1, 0.04, 0, 0, 0, 'glow');
      p(root, G.box, WOOD, 0, 2.96, 0, 1.7, 0.12, 0.5);
      p(root, G.ico, '#ffd36a', 1.0, 2.7, -0.1, 0.16, 0.2, 0.16, 0, 0, 0, 'glow');
      p(root, G.box, WOOD_D, 1.0, 2.4, -0.1, 0.08, 0.48, 0.08);
      break;
    }
    case 'luxury_monument': {
      p(root, G.box, '#d9d7d0', 0, 0.25, 0, 1.6, 0.5, 1.6);
      p(root, G.box, '#e4e2dc', 0, 0.58, 0, 1.2, 0.2, 1.2);
      p(root, G.box, '#f4bb35', 0, 1.55, 0, 0.7, 1.9, 0.7);
      p(root, G.cone4, '#ffd24a', 0, 2.82, 0, 0.56, 0.7, 0.56);
      p(root, G.box, '#fff2a8', 0, 1.5, -0.37, 0.3, 0.8, 0.05, 0, 0, 0, 'glow');
      const halo = p(root, G.torus, '#ffd24a', 0, 2.5, 0, 0.72, 0.72, 0.72, Math.PI / 2, 0, 0, 'glow'); a.spin.push(halo);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.cyl, '#ffd24a', sx * 0.82, 0.8, sz * 0.82, 0.14, 0.6, 0.14);
      break;
    }
    case 'prefab_cottage': {
      p(root, G.box, '#c99762', 0, 0.1, 0, 3.4, 0.2, 3.0);
      for (const [x, z, w, d] of [[-1.65, 0, 0.2, 3.0], [1.65, 0, 0.2, 3.0], [0, -1.45, 3.4, 0.2], [0, 1.45, 3.4, 0.2]] as number[][]) p(root, G.box, '#c99762', x, 1.35, z, w, 2.3, d);
      for (const s of [-1, 1]) p(root, G.box, '#b56a45', s * 0.86, 2.85, 0, 2.1, 0.18, 3.4, 0, 0, s * 0.62);
      p(root, G.box, '#8a5a32', 0, 1.25, 1.52, 0.8, 1.7, 0.12);
      p(root, G.box, '#e3b47f', 0, 1.25, 1.56, 0.62, 1.4, 0.06);
      p(root, G.ico, '#ffd36a', 1.25, 1.5, 1.54, 0.24, 0.28, 0.08, 0, 0, 0, 'glow');
      p(root, G.box, '#8b9199', 1.05, 3.15, 0.55, 0.4, 1.1, 0.4);
      break;
    }
    case 'prefab_tower': {
      p(root, G.cyl, STONE_D, 0, 0.2, 0, 1.5, 0.4, 1.5);
      p(root, G.cyl, STONE, 0, 2.4, 0, 1.15, 4.0, 1.15);
      p(root, G.cyl, STONE_D, 0, 4.5, 0, 1.45, 0.34, 1.45);
      for (let i = 0; i < 6; i++) { const ang = i * Math.PI / 3; p(root, G.box, STONE, Math.cos(ang) * 1.15, 4.95, Math.sin(ang) * 1.15, 0.42, 0.6, 0.42); }
      p(root, G.box, '#4e5b67', 0, 1.05, 1.08, 0.8, 1.7, 0.12);
      p(root, G.box, '#7a8794', 0, 1.05, 1.14, 0.62, 1.5, 0.06);
      for (const y of [1.9, 3.2, 4.1]) p(root, G.box, '#1c1f26', 0.1, y, 1.12, 0.26, 0.5, 0.1);
      p(root, G.cyl, WOOD_D, 0, 5.55, 0, 0.07, 1.2, 0.07);
      p(root, G.box, '#c9583e', 0.36, 5.84, 0, 0.62, 0.36, 0.05, 0, 0, 0, 'glow');
      break;
    }
    // MORE_STRUCTURES
    case 'battery_bank': {
      p(root, G.box, '#39434e', 0, 0.3, 0, 1.9, 0.6, 1.1);
      p(root, G.box, METAL, 0, 0.78, 0, 1.7, 0.5, 0.9);
      for (let i = 0; i < 3; i++) {
        p(root, G.cyl, '#d9773e', -0.52 + i * 0.52, 1.18, 0, 0.2, 0.5, 0.2);
        p(root, G.cyl, '#ffe05a', -0.52 + i * 0.52, 1.46, 0, 0.12, 0.1, 0.12, 0, 0, 0, 'glow');
      }
      p(root, G.box, '#67d9ff', 0, 0.78, -0.47, 0.9, 0.14, 0.06, 0, 0, 0, 'glow');
      break;
    }
    case 'pal_charger': {
      p(root, G.cyl, '#3a424b', 0, 0.18, 0, 0.8, 0.36, 0.8);
      p(root, G.cyl, METAL, 0, 0.65, 0, 0.55, 0.8, 0.55);
      p(root, G.box, '#2a3038', 0, 0.8, -0.56, 0.7, 0.5, 0.1);
      for (let i = 0; i < 3; i++) p(root, G.box, '#ffe05a', -0.2 + i * 0.2, 0.8, -0.62, 0.08, 0.24, 0.05, 0, 0, 0, 'glow');
      p(root, G.torus, '#67d9ff', 0, 1.45, 0, 0.5, 0.5, 0.5, Math.PI / 2, 0, 0, 'glow');
      const beamRing = p(root, G.torus, '#ffe05a', 0, 1.45, 0, 0.34, 0.34, 0.34, 0, 0, 0, 'glow');
      a.spin.push(beamRing);
      p(root, G.ico, '#fff3a0', 0, 1.45, 0, 0.2, 0.28, 0.2, 0, 0, 0, 'glow');
      p(root, G.cyl, '#6c7783', 0, 2.0, 0, 0.06, 0.8, 0.06);
      p(root, G.octa, '#67d9ff', 0, 2.45, 0, 0.14, 0.2, 0.14, 0, 0, 0, 'glow');
      break;
    }
    default: {
      p(root, G.box, WOOD, 0, 0.5, 0, 1.2, 1, 1.2);
      p(root, G.box, WOOD_D, 0, 1.05, 0, 1.3, 0.12, 1.3);
    }
  }
  return finish(root);
}

/** Original low-poly model for every generated wood, stone and metal building piece. */
function buildEconPiece(root: THREE.Group, a: StructureAnim, info: { family: string; form: string; c1: string; c2: string; c3: string }): void {
  const c1 = info.c1, c2 = info.c2, c3 = info.c3, form = info.form;
  const glowC = info.family === 'metal' ? c2 : c1;
  switch (form) {
    case 'block':
      p(root, G.box, c3, 0, 0.46, 0, 0.98, 0.94, 0.98);
      p(root, G.box, c1, 0, 0.5, 0, 0.9, 0.84, 0.9);
      p(root, G.box, c2, 0, 0.96, 0, 0.94, 0.08, 0.94);
      break;
    case 'slab':
      p(root, G.box, c3, 0, 0.13, 0, 0.98, 0.26, 0.98);
      p(root, G.box, c1, 0, 0.29, 0, 0.9, 0.07, 0.9);
      p(root, G.box, c2, 0, 0.34, -0.32, 0.86, 0.03, 0.14);
      break;
    case 'floor':
    case 'flooring':
      p(root, G.box, c3, 0, 0.07, 0, 1.0, 0.14, 1.0);
      for (let i = 0; i < 4; i++) p(root, G.box, i % 2 ? c1 : c2, 0, 0.16, -0.375 + i * 0.25, 0.96, 0.04, 0.22);
      break;
    case 'foundation':
      p(root, G.box, c3, 0, 0.2, 0, 1.02, 0.4, 1.02);
      p(root, G.box, c1, 0, 0.42, 0, 0.96, 0.12, 0.96);
      p(root, G.box, c2, 0, 0.5, 0, 0.7, 0.06, 0.7);
      break;
    case 'platform':
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, c3, sx * 0.38, 0.18, sz * 0.38, 0.12, 0.36, 0.12);
      p(root, G.box, c3, 0, 0.38, 0, 1.0, 0.12, 1.0);
      p(root, G.box, c1, 0, 0.47, 0, 0.94, 0.08, 0.94);
      p(root, G.box, c2, 0.42, 0.53, 0, 0.08, 0.05, 0.9);
      break;
    case 'wall':
      p(root, G.box, c3, 0, 0.98, 0, 0.96, 1.96, 0.2);
      p(root, G.box, c1, 0, 0.98, -0.04, 0.9, 1.86, 0.18);
      p(root, G.box, c2, 0, 1.94, -0.06, 0.98, 0.14, 0.24);
      p(root, G.box, c2, 0, 0.94, -0.14, 0.82, 0.1, 0.06);
      if (info.family === 'metal') p(root, G.ico, glowC, 0.36, 1.56, -0.15, 0.05, 0.05, 0.03, 0, 0, 0, 'glow');
      break;
    case 'pillar':
      p(root, G.box, c3, 0, 0.1, 0, 0.56, 0.2, 0.56);
      p(root, G.cyl, c1, 0, 1.0, 0, 0.24, 1.7, 0.24);
      p(root, G.cyl, c2, 0, 1.78, 0, 0.3, 0.14, 0.3);
      p(root, G.box, c3, 0, 1.92, 0, 0.62, 0.16, 0.62);
      p(root, G.box, c2, 0, 1.54, -0.24, 0.5, 0.1, 0.06);
      break;
    case 'beam':
      p(root, G.box, c3, 0, 0.25, 0.6, 0.22, 0.5, 0.22);
      p(root, G.box, c1, 0, 1.75, 0, 1.8, 0.24, 0.24);
      p(root, G.box, c2, 0, 1.9, 0, 1.86, 0.06, 0.28);
      p(root, G.box, c3, 0.82, 0.85, 0, 0.14, 1.5, 0.14);
      break;
    case 'pole':
      p(root, G.cyl, c3, 0, 0.08, 0, 0.18, 0.16, 0.18);
      p(root, G.cyl, c1, 0, 1.0, 0, 0.07, 1.9, 0.07);
      p(root, G.box, c2, 0, 1.55, 0, 0.5, 0.06, 0.06);
      p(root, G.ico, glowC, 0, 1.98, 0, 0.1, 0.12, 0.1, 0, 0, 0, info.family === 'metal' ? 'glow' : 'lam');
      break;
    case 'roof':
    case 'roofing':
      for (const s of [-1, 1]) p(root, G.box, c1, s * 0.37, 1.2, 0, 0.9, 0.14, 1.04, 0, 0, s * 0.72);
      p(root, G.box, c3, 0, 1.62, 0, 0.18, 0.14, 1.08);
      for (const s of [-1, 1]) p(root, G.box, c2, s * 0.62, 1.03, 0, 0.06, 0.1, 1.04, 0, 0, s * 0.72);
      break;
    case 'stairs':
    case 'stair':
      for (let i = 0; i < 3; i++) {
        p(root, G.box, c1, 0, 0.16 + i * 0.32, -0.33 + i * 0.33, 1.0, 0.32, 0.36);
        p(root, G.box, c2, 0, 0.34 + i * 0.32, -0.33 + i * 0.33, 1.0, 0.05, 0.38);
      }
      p(root, G.box, c3, -0.44, 0.5, 0, 0.1, 1.0, 1.0);
      p(root, G.box, c3, 0.44, 0.5, 0, 0.1, 1.0, 1.0);
      break;
    case 'fence':
      for (const sx of [-1, 1]) { p(root, G.box, c3, sx * 0.42, 0.55, 0, 0.16, 1.1, 0.16); p(root, G.box, c2, sx * 0.42, 1.13, 0, 0.2, 0.08, 0.2); }
      for (const y of [0.42, 0.82]) p(root, G.box, c1, 0, y, 0, 0.9, 0.1, 0.09);
      break;
    case 'gate':
      for (const sx of [-1, 1]) { p(root, G.box, c3, sx * 0.52, 0.9, 0, 0.22, 1.8, 0.26); p(root, G.box, c2, sx * 0.52, 1.84, 0, 0.28, 0.12, 0.32); }
      for (let i = 0; i < 5; i++) p(root, G.box, c1, -0.3 + i * 0.15, 1.05, 0, 0.08, 1.25, 0.08);
      p(root, G.box, c2, 0, 1.55, 0, 0.86, 0.1, 0.12);
      p(root, G.box, c1, 0, 0.64, 0, 0.86, 0.1, 0.12);
      break;
    case 'door':
      p(root, G.box, c3, -0.44, 1.0, 0, 0.14, 1.96, 0.24);
      p(root, G.box, c3, 0.44, 1.0, 0, 0.14, 1.96, 0.24);
      p(root, G.box, c3, 0, 1.98, 0, 1.0, 0.14, 0.26);
      p(root, G.box, c1, 0, 0.98, 0, 0.76, 1.82, 0.12);
      p(root, G.box, c2, 0.1, 1.36, -0.06, 0.24, 0.5, 0.05);
      p(root, G.ico, glowC, 0.26, 0.92, -0.08, 0.06, 0.06, 0.05, 0, 0, 0, 'glow');
      break;
    case 'furniture':
      p(root, G.box, c1, 0, 0.72, 0, 1.0, 0.12, 0.68);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, c3, sx * 0.4, 0.36, sz * 0.26, 0.12, 0.7, 0.12);
      p(root, G.box, c2, 0, 0.8, -0.26, 0.94, 0.1, 0.14);
      p(root, G.box, c3, -0.36, 0.45, 0.02, 0.42, 0.08, 0.38);
      p(root, G.box, c3, 0.3, 0.2, 0.68, 0.42, 0.08, 0.38);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p(root, G.box, c1, 0.3 + sx * 0.16, 0.11, 0.68 + sz * 0.14, 0.07, 0.22, 0.07);
      break;
    case 'chest':
      p(root, G.box, c3, 0, 0.27, 0, 0.86, 0.5, 0.6);
      p(root, G.box, c1, 0, 0.3, 0, 0.8, 0.42, 0.54);
      p(root, G.cyl, c2, 0, 0.56, 0, 0.3, 0.84, 0.42, 0, 0, Math.PI / 2);
      p(root, G.box, '#ffd24a', 0, 0.5, -0.3, 0.16, 0.2, 0.08, 0, 0, 0, 'glow');
      p(root, G.box, c3, 0, 0.08, 0, 0.9, 0.14, 0.64);
      break;
    case 'container':
      p(root, G.box, c3, 0, 0.5, 0, 0.84, 1.0, 0.84);
      p(root, G.box, c1, 0, 0.5, 0, 0.76, 0.92, 0.76);
      for (const y of [0.22, 0.78]) p(root, G.box, c2, 0, y, 0, 0.82, 0.08, 0.82);
      p(root, G.box, '#ffd24a', 0, 0.5, -0.4, 0.16, 0.24, 0.08, 0, 0, 0, 'glow');
      break;
    case 'decorative':
      p(root, G.box, c3, 0, 0.25, 0, 0.8, 0.5, 0.8);
      p(root, G.box, c1, 0, 0.58, 0, 0.64, 0.16, 0.64);
      p(root, G.cyl, c2, 0, 0.98, 0, 0.14, 0.64, 0.14);
      p(root, G.octa, c2, 0, 1.42, 0, 0.26, 0.34, 0.26, 0, 0, 0, 'lam');
      p(root, G.torus, c1, 0, 0.94, 0, 0.34, 0.34, 0.34, Math.PI / 2);
      break;
    default:
      p(root, G.box, c3, 0, 0.3, 0, 0.7, 0.6, 0.7);
      p(root, G.cyl, c1, 0, 0.82, 0, 0.22, 0.36, 0.22);
      p(root, G.torus, c2, 0, 0.82, 0, 0.34, 0.34, 0.34);
      break;
  }
}
