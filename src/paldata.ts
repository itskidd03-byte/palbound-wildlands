import type { Element, Job } from './types';
import { hashString } from './core/rng';

export type Archetype = 'critter' | 'vulpine' | 'avian' | 'golem' | 'serpent' | 'sprite' | 'brute' | 'aqua' | 'insect' | 'dragon' | 'deer' | 'simian';
export type MountKind = 'land' | 'water' | 'flying';

export interface PalSpecies {
  id: string;
  num: number;
  name: string;
  archetype: Archetype;
  elements: Element[];
  rarity: 0 | 1 | 2 | 3;
  base: { hp: number; atk: number; def: number; spd: number; work: number };
  works: Job[];
  habitat: string[];
  captureRate: number;
  desc: string;
  // genetics & variant fields (base variants and recursive hybrids)
  variant: number;
  bodyScale: number;
  hueShift: number;
  parts: string[];
  mounts: MountKind[];
  mountTier: number;
  combatAbility: string;
  potential: number;
  // hybrid-only data
  hybrid?: boolean;
  generation?: number;
  parentSpecies?: string[];
  ancestry?: string[];
  mutations?: string[];
  secondArch?: Archetype;
  palette?: { main: string; accent: string; belly: string; glow: string };
}

interface ArchDef { key: Archetype; prefix: string; noun: string; hp: number; atk: number; def: number; spd: number; work: number; job: Job; desc: string }
const ARCHETYPES: ArchDef[] = [
  { key: 'critter', noun: 'Kit', prefix: 'Bramble', hp: 42, atk: 8, def: 8, spd: 3.2, work: 1.0, job: 'farming', desc: 'A round, curious forager that loves tending sprouts.' },
  { key: 'vulpine', noun: 'Fox', prefix: 'Vulpy', hp: 36, atk: 11, def: 6, spd: 4.4, work: 0.95, job: 'handiwork', desc: 'A clever fox-like Pal with a bushy, expressive tail.' },
  { key: 'avian', noun: 'Wing', prefix: 'Zephy', hp: 34, atk: 9, def: 6, spd: 4.8, work: 0.9, job: 'transporting', desc: 'A light-winged scout that rides the warm winds.' },
  { key: 'golem', noun: 'Golem', prefix: 'Terrak', hp: 62, atk: 10, def: 14, spd: 1.9, work: 1.1, job: 'mining', desc: 'A living boulder. Slow, steady and immensely strong.' },
  { key: 'serpent', noun: 'Serpent', prefix: 'Slyth', hp: 40, atk: 12, def: 7, spd: 4.0, work: 0.95, job: 'medicine', desc: 'A lithe coil of scales that knows the secrets of herbs.' },
  { key: 'sprite', noun: 'Wisp', prefix: 'Lumin', hp: 28, atk: 12, def: 5, spd: 4.2, work: 1.15, job: 'generating', desc: 'A floating spark of living energy.' },
  { key: 'brute', noun: 'Brute', prefix: 'Grumble', hp: 64, atk: 14, def: 11, spd: 2.3, work: 1.1, job: 'lumbering', desc: 'A heavy-shouldered powerhouse with a soft heart.' },
  { key: 'aqua', noun: 'Fin', prefix: 'Tidal', hp: 40, atk: 9, def: 8, spd: 3.8, work: 1.05, job: 'watering', desc: 'A playful swimmer with bright fins and a bubbly nature.' },
  { key: 'insect', noun: 'Moth', prefix: 'Flutter', hp: 30, atk: 10, def: 5, spd: 4.5, work: 1.05, job: 'planting', desc: 'A delicate pollinator that hums around flowers.' },
  { key: 'dragon', noun: 'Drake', prefix: 'Draco', hp: 54, atk: 16, def: 10, spd: 3.2, work: 1.1, job: 'kindling', desc: 'A proud winged hunter with an ancient spark inside.' },
  { key: 'deer', noun: 'Stag', prefix: 'Antler', hp: 44, atk: 9, def: 8, spd: 4.6, work: 1.0, job: 'planting', desc: 'A graceful forest guardian with branching antlers.' },
  { key: 'simian', noun: 'Ape', prefix: 'Crag', hp: 48, atk: 13, def: 9, spd: 3.4, work: 1.15, job: 'handiwork', desc: 'A dexterous climber that can build almost anything.' },
];

interface ComboDef { suffix: string; elements: Element[]; rarity: 0 | 1 | 2 | 3; addJob?: Job }
const COMBOS: ComboDef[] = [
  { suffix: 'kit', elements: ['grass'], rarity: 0 },
  { suffix: 'lily', elements: ['grass', 'water'], rarity: 0 },
  { suffix: 'fang', elements: ['fire', 'dark'], rarity: 1 },
  { suffix: 'crag', elements: ['earth', 'fire'], rarity: 0 },
  { suffix: 'fin', elements: ['ice', 'water'], rarity: 1 },
  { suffix: 'root', elements: ['grass', 'earth'], rarity: 0 },
  { suffix: 'zap', elements: ['electric', 'water'], rarity: 1 },
  { suffix: 'shade', elements: ['dark', 'ice'], rarity: 2 },
  { suffix: 'wing', elements: ['flying', 'electric'], rarity: 1 },
  { suffix: 'puff', elements: ['neutral'], rarity: 0 },
  { suffix: 'glacier', elements: ['water', 'ice'], rarity: 1 },
  { suffix: 'flare', elements: ['fire', 'flying'], rarity: 2 },
  { suffix: 'dusk', elements: ['earth', 'dark'], rarity: 2 },
  { suffix: 'spark', elements: ['electric', 'fire'], rarity: 2 },
  { suffix: 'gale', elements: ['grass', 'flying'], rarity: 3, addJob: 'farming' },
];

const ELEMENT_JOBS: Record<Element, Job[]> = {
  grass: ['planting', 'farming'], water: ['watering'], fire: ['kindling'], earth: ['mining'],
  electric: ['generating'], ice: ['cooling'], dark: ['medicine'], flying: ['transporting'], neutral: ['handiwork', 'transporting'],
};
/** Jobs a Pal can do from its species and its current elements. Electric Pals gain Generating. */
export function palWorks(sp: PalSpecies | undefined, elements?: Element[]): Job[] {
  if (!sp) return [];
  const el = elements && elements.length ? elements : sp.elements;
  const out = [...sp.works];
  for (const e of el) for (const j of ELEMENT_JOBS[e] || []) if (!out.includes(j)) out.push(j);
  return out;
}
const HABITATS: Record<Element, string[]> = {
  grass: ['plains', 'forest', 'jungle', 'pine_forest', 'highlands'],
  water: ['beach', 'swamp', 'jungle', 'ocean'],
  fire: ['volcanic', 'desert'],
  earth: ['desert', 'mountain', 'highlands', 'plains'],
  electric: ['highlands', 'plains', 'jungle', 'desert'],
  ice: ['snowy', 'mountain', 'pine_forest', 'ocean'],
  dark: ['swamp', 'forest', 'pine_forest', 'volcanic', 'mountain'],
  flying: ['mountain', 'highlands', 'plains', 'beach', 'snowy'],
  neutral: ['plains', 'forest', 'beach', 'highlands'],
};
const ELEMENT_ADJ: Record<Element, string> = {
  grass: 'verdant', water: 'tidal', fire: 'ember', earth: 'stony', electric: 'stormy',
  ice: 'frostbitten', dark: 'shadowy', flying: 'windswept', neutral: 'wild',
};
export const ELEMENT_PREFIX: Record<Element, string> = {
  grass: 'Verdant', water: 'Tidal', fire: 'Ember', earth: 'Terran', electric: 'Volt',
  ice: 'Frost', dark: 'Umbral', flying: 'Gale', neutral: 'Wild',
};
export const COMBAT_ABILITY: Record<Element, { name: string; desc: string }> = {
  grass: { name: 'Verdant Mend', desc: 'Regenerates a little health and slows enemies.' },
  water: { name: 'Tidal Crash', desc: 'Knocks back foes with a crushing wave.' },
  fire: { name: 'Ember Burst', desc: 'Burns the target for extra damage.' },
  earth: { name: 'Stone Guard', desc: 'Raises defense and staggers attackers.' },
  electric: { name: 'Volt Arc', desc: 'Chains lightning to nearby enemies.' },
  ice: { name: 'Frost Aura', desc: 'Chills and slows nearby foes.' },
  dark: { name: 'Shadow Veil', desc: 'Drains health from struck targets.' },
  flying: { name: 'Gale Dash', desc: 'Strikes quickly and boosts movement speed.' },
  neutral: { name: 'Wild Bash', desc: 'A steady, heavy tackle.' },
};

const VARIANT_ADJ = ['Moss', 'Dusk', 'Coral', 'Iron', 'Sand', 'Crystal', 'Frost', 'Ember', 'Storm', 'Moon', 'Sun', 'Jade', 'Obsidian', 'Cloud', 'Bloom', 'Dune', 'Aurora', 'Void', 'Prism'];
const PART_KEYS = ['horns', 'ears', 'crown', 'armor', 'crystals', 'glow', 'spots', 'stripes', 'tail2', 'wing2'];
const LAND_ARCHS: Archetype[] = ['critter', 'vulpine', 'golem', 'brute', 'deer', 'simian', 'serpent', 'dragon'];

export function mountTypesFor(arch: Archetype, elements: Element[], tier: number, parts: string[]): MountKind[] {
  const out: MountKind[] = [];
  const land = LAND_ARCHS.includes(arch) || tier >= 2;
  const water = arch === 'aqua' || (elements.includes('water') && ['serpent', 'dragon', 'brute', 'critter'].includes(arch));
  const flying = arch === 'avian' || arch === 'dragon' || parts.includes('wing2') || (elements.includes('flying') && ['insect', 'sprite', 'dragon', 'serpent', 'aqua'].includes(arch));
  if (land) out.push('land');
  if (water) out.push('water');
  if (flying) out.push('flying');
  if (!out.length && ['sprite', 'insect', 'serpent', 'aqua'].includes(arch)) out.push('flying');
  return out;
}

function buildSpecies(): PalSpecies[] {
  const out: PalSpecies[] = [];
  let num = 1;
  for (const combo of COMBOS) {
    for (const arch of ARCHETYPES) {
      for (let v = 0; v < 20; v++) {
        if (v === 0 && false) continue;
        // v = 0 keeps the 180 original species intact; v = 1..19 adds the expanded base roster.
        if (out.length >= 3600) break;
        const baseId = `s_${arch.key}_${combo.suffix}`;
        const id = v === 0 ? baseId : `${baseId}_v${v}`;
        const h = hashString(id, 77);
        const h2 = hashString(id, 23);
        const h3 = hashString(id, 51);
        const rarity = combo.rarity;
        const works: Job[] = [];
        for (const el of combo.elements) for (const j of ELEMENT_JOBS[el]) if (!works.includes(j)) works.push(j);
        if (!works.includes(arch.job)) works.push(arch.job);
        if (combo.addJob && !works.includes(combo.addJob)) works.push(combo.addJob);
        // variants can carry an extra work suitability
        if (v > 0) {
          const extra = (Object.keys(ELEMENT_JOBS) as Element[])[Math.floor(h2 * 9) % 9];
          const ej = ELEMENT_JOBS[extra][0];
          if (!works.includes(ej)) works.push(ej);
        }
        const habitat = new Set<string>();
        for (const el of combo.elements) for (const b of HABITATS[el]) habitat.add(b);
        const vBoost = v === 0 ? 0 : (h2 - 0.3) * 0.22;
        const hp = Math.round((arch.hp + rarity * 8 + (h - 0.5) * 10) * (1 + vBoost) * 10) / 10;
        const atk = Math.round((arch.atk + rarity * 2 + (h - 0.5) * 3) * (1 + vBoost * 0.8) * 10) / 10;
        const def = Math.round((arch.def + rarity * 1.5 + (h - 0.5) * 2) * (1 + vBoost) * 10) / 10;
        const spd = Math.round((arch.spd + rarity * 0.15 + (v > 0 ? (h3 - 0.5) * 0.5 : 0)) * 10) / 10;
        const names = combo.elements.map(e => ELEMENT_ADJ[e]).join(' and ');
        const parts: string[] = [];
        if (v > 0) {
          const count = 1 + Math.floor(h2 * 3);
          for (let k = 0; k < count; k++) {
            const pk = PART_KEYS[Math.floor(hashString(id + ':' + k, 7 + k) * PART_KEYS.length) % PART_KEYS.length];
            if (!parts.includes(pk)) parts.push(pk);
          }
        }
        const bodyScale = v === 0 ? 1 : Math.round((0.82 + h3 * 0.48) * 100) / 100;
        const mountTier = Math.max(1, Math.min(3, 1 + (rarity >= 2 ? 1 : 0) + (bodyScale >= 1.12 ? 1 : 0)));
        const mounts = mountTypesFor(arch.key, combo.elements, mountTier, parts);
        const variantName = v === 0 ? `${arch.prefix}${combo.suffix}` : `${VARIANT_ADJ[v - 1]} ${arch.prefix}${combo.suffix}`;
        const ability = COMBAT_ABILITY[combo.elements[0]];
        out.push({
          id, num: num++, name: variantName, archetype: arch.key, elements: [...combo.elements], rarity,
          base: { hp, atk, def, spd, work: Math.round((arch.work + rarity * 0.05 + vBoost * 0.3) * 100) / 100 },
          works: works.slice(0, 5), habitat: [...habitat],
          captureRate: Math.max(0.08, Math.min(0.66, [0.56, 0.46, 0.34, 0.18][rarity] - v * 0.008)),
          desc: `${arch.desc} Its ${names} nature shapes both its temper and its talents.${v > 0 ? ` This ${VARIANT_ADJ[v - 1]} variant is a rare find with a ${ability.name} combat ability.` : ''}`,
          variant: v, bodyScale, hueShift: v === 0 ? 0 : Math.round((h2 - 0.5) * 70), parts,
          mounts, mountTier, combatAbility: ability.name, potential: Math.round((0.95 + h3 * 0.35 + rarity * 0.04) * 100) / 100,
        });
      }
    }
  }
  return out;
}

export const PAL_SPECIES: PalSpecies[] = buildSpecies();
const BASE_BY_ID: Record<string, PalSpecies> = Object.fromEntries(PAL_SPECIES.map(p => [p.id, p]));
/** Dynamically registered hybrid species (also saved in each world's hybrid database). */
export const HYBRID_SPECIES: Record<string, PalSpecies> = {};
export function registerHybridSpecies(sp: PalSpecies): void { HYBRID_SPECIES[sp.id] = sp; }
export function getPalSpecies(id: string): PalSpecies | undefined { return BASE_BY_ID[id] || HYBRID_SPECIES[id]; }
/** Next free permanent Paldex number. Base species use 1..3600; hybrids continue from 3601. */
export function nextPaldexNumber(): number {
  let max = PAL_SPECIES.length;
  for (const sp of Object.values(HYBRID_SPECIES)) if (sp && typeof sp.num === 'number' && sp.num > max) max = sp.num;
  return max + 1;
}
/** Base species plus registered hybrids. Object.keys() returns only the static base roster. */
export const PAL_BY_ID: Record<string, PalSpecies> = new Proxy(BASE_BY_ID, {
  get(target, prop: string) { return target[prop] ?? HYBRID_SPECIES[prop]; },
  has(target, prop: string) { return prop in target || prop in HYBRID_SPECIES; },
});
export const PAL_ARCHETYPES = ARCHETYPES;
export const PAL_ARCHETYPE_BY_KEY: Record<string, ArchDef> = Object.fromEntries(ARCHETYPES.map(a => [a.key, a]));
export const PAL_RARITY = ['Common', 'Uncommon', 'Rare', 'Legendary'];
export const PAL_RARITY_COLORS = ['#9fb4c4', '#5fd08a', '#5bb8ff', '#ffcf4d'];

export const PAL_TRAITS: { id: string; name: string; desc: string; atk?: number; hp?: number; work?: number; def?: number; spd?: number }[] = [
  { id: 'brave', name: 'Brave', desc: '+12% attack', atk: 0.12 },
  { id: 'sturdy', name: 'Sturdy', desc: '+15% max health', hp: 0.15 },
  { id: 'diligent', name: 'Diligent', desc: '+20% work speed', work: 0.2 },
  { id: 'swift', name: 'Swift', desc: '+12% movement speed', spd: 0.12 },
  { id: 'guardian', name: 'Guardian', desc: '+15% defense', def: 0.15 },
  { id: 'lucky', name: 'Lucky', desc: '+10% all stats', atk: 0.1, hp: 0.1, work: 0.1, def: 0.1 },
  { id: 'elemental', name: 'Elemental Surge', desc: '+18% attack with two elements', atk: 0.18 },
  { id: 'gentle', name: 'Gentle', desc: '+10% work speed, +5% health', work: 0.1, hp: 0.05 },
  { id: 'miner', name: 'Deep Miner', desc: '+25% output when working at a resource mine' },
  { id: 'sentry', name: 'Sentry', desc: '+25% damage when fighting for your base' },
];
export const TRAIT_BY_ID = Object.fromEntries(PAL_TRAITS.map(t => [t.id, t]));

export const WORLD_PAL_MAX_LEVEL = 100;
export const PALACE_PAL_LEVEL = 255;
export const PALACE_STAT_MULT = 100000;
export const PALACE_WORK_MAX = 10;

export function palStats(p: { speciesId: string; level: number; traits: string[]; elements?: Element[]; alpha?: boolean; eggMove?: string; palace?: boolean }, name?: string): { hp: number; atk: number; def: number; spd: number; work: number } {
  const sp = PAL_BY_ID[p.speciesId] || PAL_SPECIES[0];
  const l = Math.max(1, p.level);
  const mult = 1 + (l - 1) * 0.09;
  const pot = sp.potential || 1;
  let hp = sp.base.hp * mult * (0.9 + pot * 0.1) + l * 4;
  let atk = sp.base.atk * mult * (0.9 + pot * 0.1) + l * 0.8;
  let def = sp.base.def * mult;
  let spd = sp.base.spd;
  let work = sp.base.work + l * 0.012;
  for (const tid of p.traits) {
    const t = TRAIT_BY_ID[tid];
    if (!t) continue;
    if (tid === 'elemental' && (p.elements || sp.elements).length < 2) continue;
    hp *= 1 + (t.hp || 0); atk *= 1 + (t.atk || 0); def *= 1 + (t.def || 0); spd *= 1 + (t.spd || 0); work *= 1 + (t.work || 0);
  }
  if (p.alpha) { hp *= 1.12; atk *= 1.12; def *= 1.12; }
  const EGG_STAT: Record<string, [number, number, number, number]> = { flame_burst: [1, 1.25, 1, 1], stone_skin: [1, 1, 1.2, 1], wind_step: [1, 1, 1, 1.15], verdant_aura: [1.18, 1, 1, 1] };
  const em = p.eggMove ? EGG_STAT[p.eggMove] : undefined;
  if (em) { hp *= em[0]; atk *= em[1]; def *= em[2]; spd *= em[3]; }
  if (p.palace) { hp *= PALACE_STAT_MULT; atk *= PALACE_STAT_MULT; def *= PALACE_STAT_MULT; spd *= PALACE_STAT_MULT; work *= PALACE_STAT_MULT; }
  return { hp: Math.round(hp), atk: Math.round(atk * 10) / 10, def: Math.round(def * 10) / 10, spd: Math.round(spd * 100) / 100, work: Math.round(work * 100) / 100 };
}

/** Palette used by the procedural 3D Pal model builder. */
export function palPalette(sp: PalSpecies): { main: string; accent: string; belly: string; glow: string } {
  if (sp.palette) return sp.palette;
  const base: Record<Element, [string, string]> = {
    grass: ['#5fae4b', '#c8e66b'], water: ['#3a8fce', '#8fe0ff'], fire: ['#e25738', '#ffc24d'],
    earth: ['#a8804e', '#e3c186'], electric: ['#e0b536', '#fff08a'], ice: ['#7ec6df', '#e0fbff'],
    dark: ['#66508e', '#c39cff'], flying: ['#8fb5d6', '#e8f7ff'], neutral: ['#bba98a', '#f0e4c9'],
  };
  const primary = sp.elements[0];
  const secondary = sp.elements[1] || primary;
  const [m1, a1] = base[primary];
  const [, a2] = base[secondary];
  const h = Math.floor(hashString(sp.id, 5) * 22) - 11 + (sp.hueShift || 0);
  const shade = (hex: string, amt: number) => {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  };
  const main = shade(m1, h);
  const accent = secondary === primary ? a1 : (hashString(sp.id, 9) > 0.5 ? a1 : a2);
  return { main, accent, belly: '#f2e7d0', glow: base[primary][1] };
}

export function pickWildSpecies(biomeKey: string, isNight: boolean, rng: () => number): PalSpecies | null {
  // Weighted sampling over the full 3,600 base roster. Variants are rarer than the original 180.
  const pool: { sp: PalSpecies; w: number }[] = [];
  for (const sp of PAL_SPECIES) {
    let w = 0;
    for (const el of sp.elements) {
      if (el === 'dark' && isNight) w += 1.5;
      if (el === 'grass' && biomeKey === 'plains') w += 1;
    }
    if (sp.habitat.includes(biomeKey)) w += 1.0;
    if (isNight && sp.elements[0] === 'dark') w += 1.3;
    if (!isNight && sp.elements[0] === 'dark') w *= 0.55;
    if (w > 0) {
      const rarityW = [1, 0.55, 0.24, 0.045][sp.rarity];
      let finalW = w * rarityW * (sp.variant > 0 ? 0.4 : 1);
      if (isNight && sp.rarity === 3) finalW *= 1.8;
      pool.push({ sp, w: finalW });
    }
  }
  if (!pool.length) return null;
  const total = pool.reduce((a, b) => a + b.w, 0);
  let r = rng() * total;
  for (const p of pool) { r -= p.w; if (r <= 0) return p.sp; }
  return pool[pool.length - 1].sp;
}

/** Elemental loot table for defeating a wild Pal. */
export function palDrops(sp: PalSpecies): { item: string; min: number; max: number; chance?: number }[] {
  const drops: { item: string; min: number; max: number; chance?: number }[] = [
    { item: `${sp.elements[0]}_shard`, min: 1, max: 1 },
    { item: 'meat', min: 1, max: 1 },
  ];
  const group = sp.archetype;
  if (group === 'critter' || group === 'deer') drops.push({ item: 'hide', min: 1, max: 1, chance: 0.7 }, { item: 'horn', min: 1, max: 1, chance: group === 'deer' ? 0.6 : 0.15 });
  else if (group === 'avian' || group === 'insect' || group === 'dragon') drops.push({ item: 'feather', min: 1, max: 2, chance: 0.8 }, { item: 'scale', min: 1, max: 1, chance: group === 'dragon' ? 0.7 : 0.2 });
  else if (group === 'vulpine' || group === 'brute') drops.push({ item: 'fur', min: 1, max: 2, chance: 0.7 }, { item: 'claw', min: 1, max: 1, chance: 0.5 });
  else if (group === 'golem' || group === 'simian') drops.push({ item: 'claw', min: 1, max: 1, chance: 0.6 }, { item: 'bone', min: 1, max: 1, chance: 0.5 });
  else if (group === 'serpent' || group === 'aqua') drops.push({ item: 'scale', min: 1, max: 2, chance: 0.8 }, { item: 'elemental_organ', min: 1, max: 1, chance: 0.3 });
  else drops.push({ item: 'elemental_organ', min: 1, max: 1, chance: 0.5 });
  if (sp.rarity >= 2 || sp.hybrid) drops.push({ item: 'pal_essence', min: 1, max: 1, chance: sp.rarity === 3 || sp.hybrid ? 1 : 0.7 });
  if (sp.rarity === 3 || sp.generation && sp.generation >= 4) drops.push({ item: 'legendary_ore', min: 1, max: 1, chance: 0.8 });
  return drops;
}
