// Phone and touch control preferences, saved per device (not per world).

export interface ControlPrefs {
  /** Put the joystick on the right and action buttons on the left. */
  left: boolean;
  /** Button size multiplier (0.8–1.25). */
  scale: number;
  /** Gap between action buttons in pixels (0–10). */
  gap: number;
  /** Action button opacity (0.5–1). */
  opacity: number;
  /** Separate touch look speed multiplier (0.4–2). */
  touchSens: number;
  /** Flip horizontal camera look. */
  invertX: boolean;
  /** Limit look swipes to the right half (left half in left-handed mode). */
  lookEdge: boolean;
  /** Snap HIT and BALL to the nearest target on touch screens. */
  aimAssist: boolean;
  /** Keep the camera on the aimed target for a short time. */
  targetLock: boolean;
  /** Vibrate on hits and block breaks when the device supports it. */
  vibrate: boolean;
}

export const DEFAULT_CONTROLS: ControlPrefs = {
  left: false, scale: 1, gap: 7, opacity: 1, touchSens: 1, invertX: false,
  lookEdge: false, aimAssist: true, targetLock: true, vibrate: true,
};

const KEY = 'palbound_wildlands_controls';
const num = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;

export function loadControlPrefs(): ControlPrefs {
  const out: ControlPrefs = { ...DEFAULT_CONTROLS };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return out;
    const p = JSON.parse(raw) as Partial<ControlPrefs>;
    if (typeof p.left === 'boolean') out.left = p.left;
    out.scale = num(p.scale, 0.8, 1.25, out.scale);
    out.gap = num(p.gap, 0, 10, out.gap);
    out.opacity = num(p.opacity, 0.5, 1, out.opacity);
    out.touchSens = num(p.touchSens, 0.4, 2, out.touchSens);
    if (typeof p.invertX === 'boolean') out.invertX = p.invertX;
    if (typeof p.lookEdge === 'boolean') out.lookEdge = p.lookEdge;
    if (typeof p.aimAssist === 'boolean') out.aimAssist = p.aimAssist;
    if (typeof p.targetLock === 'boolean') out.targetLock = p.targetLock;
    if (typeof p.vibrate === 'boolean') out.vibrate = p.vibrate;
  } catch { /* keep defaults */ }
  return out;
}

export function saveControlPrefs(p: ControlPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
