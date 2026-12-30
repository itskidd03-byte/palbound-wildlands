// ---------------------------------------------------------------------------
// Paldex portraits: renders each creature from its real procedural 3D model
// with one fixed three-quarter camera, studio lights and a clean backdrop.
// Portraits are cached as compact JPEG data URLs on the saved Paldex entry.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { buildPalModel } from './models';
import { palPalette, type PalSpecies } from './paldata';

const SIZE = 176;
const QUALITY = 0.72;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let failed = false;
let backdrop: THREE.CanvasTexture | null = null;

/** Stable key describing the visible appearance of a species. */
export function palAppearanceKey(sp: PalSpecies): string {
  const pal = palPalette(sp);
  return [sp.archetype, sp.secondArch || '', sp.elements.join(','), sp.rarity, sp.variant, sp.bodyScale, (sp.parts || []).join(','), (sp.mutations || []).join(','), pal.main, pal.accent, pal.belly, pal.glow].join('|');
}

function makeBackdrop(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(128, 104, 16, 128, 128, 176);
  g.addColorStop(0, '#3a6a86');
  g.addColorStop(0.45, '#1c3a50');
  g.addColorStop(1, '#09141f');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // subtle floor shadow and vignette keep every portrait clean and consistent
  const sh = x.createRadialGradient(128, 214, 4, 128, 214, 72);
  sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = sh; x.beginPath(); x.ellipse(128, 214, 72, 16, 0, 0, Math.PI * 2); x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ensureRenderer(): boolean {
  if (failed) return false;
  if (renderer && scene && camera) return true;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    scene = new THREE.Scene();
    backdrop = makeBackdrop();
    scene.background = backdrop;
    camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    const hemi = new THREE.HemisphereLight(0xe8f8ff, 0x233140, 1.45);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3.2, 5.5, 4.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fe4ff, 1.0);
    rim.position.set(-4, 2.5, -3.5);
    scene.add(rim);
    const glow = new THREE.DirectionalLight(0xffe8b0, 0.55);
    glow.position.set(0, -2, 3);
    scene.add(glow);
    return true;
  } catch {
    failed = true; renderer = null; scene = null; camera = null;
    return false;
  }
}

/** Small coloured fallback drawn with 2D canvas, used only when WebGL is unavailable. */
function fallbackPortrait(sp: PalSpecies): string {
  const c = document.createElement('canvas');
  c.width = SIZE; c.height = SIZE;
  const x = c.getContext('2d');
  if (!x) return '';
  const pal = palPalette(sp);
  const g = x.createRadialGradient(88, 70, 8, 88, 88, 120);
  g.addColorStop(0, '#3a6a86'); g.addColorStop(1, '#09141f');
  x.fillStyle = g; x.fillRect(0, 0, SIZE, SIZE);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(88, 150, 46, 10, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = pal.main; x.beginPath(); x.ellipse(88, 96, 36, 34, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = pal.belly; x.beginPath(); x.ellipse(88, 104, 22, 20, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = pal.accent;
  x.beginPath(); x.moveTo(62, 72); x.lineTo(58, 44); x.lineTo(76, 62); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(114, 72); x.lineTo(118, 44); x.lineTo(100, 62); x.closePath(); x.fill();
  x.fillStyle = '#101820'; x.beginPath(); x.arc(77, 90, 4, 0, Math.PI * 2); x.arc(99, 90, 4, 0, Math.PI * 2); x.fill();
  return c.toDataURL('image/jpeg', QUALITY);
}

/**
 * Renders a fresh encyclopedia portrait from the actual Pal 3D model.
 * Returns a compact data URL, or null if rendering is impossible.
 */
export function renderPalPortrait(sp: PalSpecies): string | null {
  if (!ensureRenderer() || !renderer || !scene || !camera) {
    try { return fallbackPortrait(sp); } catch { return null; }
  }
  let root: THREE.Group | null = null;
  try {
    const model = buildPalModel(sp);
    root = model.root;
    scene.add(root);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.5;
    if (!Number.isFinite(radius) || radius <= 0) throw new Error('empty model');
    // fixed three-quarter camera for every species so cards read as one set
    const dir = new THREE.Vector3(0.68, 0.34, 1).normalize();
    const fov = camera.fov * Math.PI / 180;
    const dist = (radius / Math.tan(fov / 2)) * 1.28 + radius * 0.15;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center.x, center.y + size.y * 0.02, center.z);
    camera.near = Math.max(0.02, dist - radius * 4);
    camera.far = dist + radius * 8;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/jpeg', QUALITY);
    return url && url.length > 200 ? url : null;
  } catch {
    try { return fallbackPortrait(sp); } catch { return null; }
  } finally {
    if (root && scene) scene.remove(root);
  }
}
