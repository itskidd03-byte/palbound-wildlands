// ---------------------------------------------------------------------------
// Recursive Pal genetics: hybrids inherit body parts, elements, stats, work
// skills, mounts, colours and traits from both parents. Any hybrid can breed
// again. Every offspring is registered as its own persistent species.
// ---------------------------------------------------------------------------
import {
  PAL_BY_ID, PAL_TRAITS, ELEMENT_PREFIX, PAL_ARCHETYPE_BY_KEY, registerHybridSpecies,
  HYBRID_SPECIES, mountTypesFor, palPalette, type PalSpecies, type Archetype, type MountKind,
} from './paldata';
import { EGG_MOVES, EGG_MOVE_IDS } from './expansions';
import type { Element, PalInstance } from './types';
import { hashString } from './core/rng';

export interface MutationDef { id: string; name: string; desc: string; legendary?: boolean }
export const MUTATIONS: MutationDef[] = [
  { id: 'giant', name: 'Giant Body', desc: 'Much larger body, +15% health and +8% attack.' },
  { id: 'miniature', name: 'Miniature Body', desc: 'Small body, +20% speed and +10% work speed.' },
  { id: 'extra_wings', name: 'Extra Wings', desc: 'A second pair of wings. Can fly as a mount.' },
  { id: 'multi_tail', name: 'Multiple Tails', desc: 'Twin tails and quicker footwork.' },
  { id: 'elemental_armor', name: 'Elemental Armor', desc: 'Plated hide, +20% defense.' },
  { id: 'crystal_growths', name: 'Crystal Growths', desc: 'Glowing crystal spurs, +8% defense.' },
  { id: 'glowing_markings', name: 'Glowing Markings', desc: 'Bright rune markings, +10% work speed.' },
  { id: 'rare_colors', name: 'Rare Colours', desc: 'A rare colour variant of the species.' },
  { id: 'work_aptitude', name: 'Enhanced Work Aptitude', desc: 'Adds a work skill and +15% work speed.' },
  { id: 'combat_trait', name: 'Exceptional Combat Trait', desc: '+18% attack.' },
  { id: 'mount_ability', name: 'Unique Mount Ability', desc: 'Top mount tier and an extra mount class.' },
  { id: 'legendary_hybrid', name: 'Legendary Hybrid', desc: 'Extremely rare. +20% all stats, maximum rarity.', legendary: true },
];
export const MUTATION_BY_ID: Record<string, MutationDef> = Object.fromEntries(MUTATIONS.map(m => [m.id, m]));
const COMMON_MUTATIONS = MUTATIONS.filter(m => !m.legendary);
const ELEMENT_LIST: Element[] = ['grass', 'water', 'fire', 'earth', 'electric', 'ice', 'dark', 'flying', 'neutral'];
const MOUNT_LIST: MountKind[] = ['land', 'water', 'flying'];

function hex(n: number): string { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); }
function mixColor(a: string, b: string, t: number, shade = 0): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t + shade));
  const g = Math.max(0, Math.min(255, ((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t + shade));
  const bl = Math.max(0, Math.min(255, (pa & 255) * (1 - t) + (pb & 255) * t + shade));
  return `#${hex(r)}${hex(g)}${hex(bl)}`;
}

function uniqueHybridName(base: string): string {
  const names = new Set(Object.values(HYBRID_SPECIES).map(s => s.name));
  if (!names.has(base)) return base;
  const ROM = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  for (const r of ROM) if (!names.has(`${base} ${r}`)) return `${base} ${r}`;
  let n = 11;
  while (names.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

function archNoun(arch: Archetype): string { return PAL_ARCHETYPE_BY_KEY[arch]?.noun || 'Pal'; }

export interface BreedResult {
  species: PalSpecies;
  traits: string[];
  elements: Element[];
  eggMove?: string;
  generation: number;
  mutations: string[];
}

/**
 * Combines two parents into a persistent first/new-generation hybrid species.
 * Works with base Pals, hybrids, and hybrids of hybrids to any generation.
 */
export function breedOffspring(a: PalInstance, b: PalInstance, opts: { worldTime: number; mutationMul?: number; tier?: number; rand?: () => number }): BreedResult {
  const rnd = opts.rand || Math.random;
  const sa = PAL_BY_ID[a.speciesId], sb = PAL_BY_ID[b.speciesId];
  if (!sa || !sb) throw new Error('Unknown parent species');
  const genA = sa.generation || 0, genB = sb.generation || 0;
  const generation = Math.max(genA, genB) + 1;
  const mutationMul = Math.max(0, opts.mutationMul ?? 1);
  const tier = Math.max(1, Math.min(6, opts.tier || 1));

  // ---- appearance archetypes: one parent gives body, the other adds features
  const useAAsBody = rnd() < 0.5;
  const bodySp = useAAsBody ? sa : sb, otherSp = useAAsBody ? sb : sa;
  const archetype = bodySp.archetype;
  const secondArch: Archetype | undefined = otherSp.archetype !== archetype ? otherSp.archetype : undefined;
  const ea = a.elements?.length ? a.elements : sa.elements;
  const eb = b.elements?.length ? b.elements : sb.elements;
  // ---- elements: inherits from both parents, up to three
  const elSet: Element[] = [];
  for (const e of [ea[0], eb[0], ...ea.slice(1), ...eb.slice(1)]) if (e && !elSet.includes(e)) elSet.push(e);
  while (elSet.length < 2) {
    const extra = ELEMENT_LIST[Math.floor(rnd() * ELEMENT_LIST.length) % ELEMENT_LIST.length];
    if (!elSet.includes(extra)) elSet.push(extra);
  }
  if (elSet.length > 3) elSet.length = 3;
  const elements = elSet.slice(0, 3);

  // ---- bodily parts: union of both parents' parts plus hybrid cross features
  const parts = new Set<string>();
  for (const p of [...(sa.parts || []), ...(sb.parts || [])]) if (rnd() < 0.7) parts.add(p);
  const crossParts: Record<Archetype, string> = {
    critter: 'ears', vulpine: 'ears', avian: 'wings', golem: 'armor', serpent: 'tail2', sprite: 'glow',
    brute: 'armor', aqua: 'fins', insect: 'crown', dragon: 'horns', deer: 'crown', simian: 'tail2',
  };
  if (secondArch) parts.add(crossParts[secondArch] || 'stripes');
  if (rnd() < 0.4) parts.add(crossParts[archetype] || 'stripes');

  // ---- mutations
  const mutations: string[] = [];
  const baseChance = 0.075 * mutationMul + (tier >= 2 ? 0.02 : 0) + Math.min(0.05, generation * 0.004);
  if (rnd() < baseChance) mutations.push(COMMON_MUTATIONS[Math.floor(rnd() * COMMON_MUTATIONS.length) % COMMON_MUTATIONS.length].id);
  if (rnd() < baseChance * 0.28) {
    const pool = COMMON_MUTATIONS.filter(m => !mutations.includes(m.id));
    if (pool.length) mutations.push(pool[Math.floor(rnd() * pool.length) % pool.length].id);
  }
  const legendaryChance = 0.0025 * mutationMul * (generation >= 3 ? 2 : 1) * (1 + (tier - 1) * 0.15);
  if (rnd() < legendaryChance) { if (!mutations.includes('legendary_hybrid')) mutations.push('legendary_hybrid'); }

  // ---- parts from mutations
  if (mutations.includes('extra_wings')) parts.add('wing2');
  if (mutations.includes('multi_tail')) parts.add('tail2');
  if (mutations.includes('elemental_armor')) parts.add('armor');
  if (mutations.includes('crystal_growths')) parts.add('crystals');
  if (mutations.includes('glowing_markings')) parts.add('glow');
  if (mutations.includes('legendary_hybrid')) { parts.add('glow'); parts.add('crystals'); parts.add('wing2'); }

  // ---- size & palette
  const sizeVar = 0.9 + rnd() * 0.25;
  let bodyScale = Math.round(((sa.bodyScale + sb.bodyScale) / 2) * sizeVar * 100) / 100;
  if (mutations.includes('giant')) bodyScale = Math.round(bodyScale * 1.3 * 100) / 100;
  if (mutations.includes('miniature')) bodyScale = Math.round(bodyScale * 0.72 * 100) / 100;
  bodyScale = Math.max(0.55, Math.min(1.9, bodyScale));
  if (mutations.includes('giant')) bodyScale = Math.max(1.3, bodyScale);
  const ca = palPalette(sa), cb = palPalette(sb);
  const hue = Math.round((sa.hueShift + sb.hueShift) / 2 + (rnd() - 0.5) * 36);
  const rareColors = mutations.includes('rare_colors');
  const blend = 0.35 + rnd() * 0.3;
  const shade = Math.round((rnd() - 0.5) * 30) + (rareColors ? 45 : 0) + (mutations.includes('legendary_hybrid') ? 25 : 0);
  const palette = {
    main: mixColor(ca.main, cb.main, blend, shade),
    accent: mixColor(cb.accent, ca.accent, blend, rareColors ? 30 : 0),
    belly: mixColor(ca.belly, cb.belly, 0.5, rareColors ? 20 : 0),
    glow: mixColor(ca.glow, cb.glow, blend, rareColors ? 35 : 0),
  };

  // ---- mounts: inherited from both parents plus element and mutation links
  const mountSet = new Set<MountKind>([...(sa.mounts || []), ...(sb.mounts || [])]);
  if (elements.includes('water') && (archetype === 'aqua' || archetype === 'serpent' || secondArch === 'aqua')) mountSet.add('water');
  if ((elements.includes('flying') || secondArch === 'avian' || secondArch === 'dragon' || archetype === 'dragon') && (parts.has('wing2') || parts.has('wings') || archetype === 'dragon' || secondArch === 'dragon')) mountSet.add('flying');
  if (mutations.includes('mount_ability')) {
    for (const m of MOUNT_LIST) if (!mountSet.has(m) && rnd() < 0.75) mountSet.add(m);
    mountSet.add(MOUNT_LIST[Math.floor(rnd() * 3) % 3]);
  }
  let mounts = [...mountSet];
  if (!mounts.length) mounts = mountTypesFor(archetype, elements, 1, [...parts]);
  if (!mounts.length) mounts = ['land'];
  let mountTier = Math.max(sa.mountTier || 1, sb.mountTier || 1);
  if (generation >= 3) mountTier = Math.min(4, mountTier + 1);
  if (mutations.includes('mount_ability') || mutations.includes('legendary_hybrid')) mountTier = Math.max(3, mountTier);

  // ---- work skills
  const works = [...new Set([...(sa.works || []), ...(sb.works || [])])].slice(0, 6);
  if (mutations.includes('work_aptitude')) {
    const extra = (['planting', 'watering', 'farming', 'handiwork', 'transporting'] as const)[Math.floor(rnd() * 5) % 5];
    if (!works.includes(extra as never)) works.push(extra as never);
    if (works.length < 6) works.push('kindling');
  }
  const bodyArchJob = PAL_ARCHETYPE_BY_KEY[archetype]?.job;
  if (bodyArchJob && !works.includes(bodyArchJob) && works.length < 6) works.push(bodyArchJob);

  // ---- rarity, stats and potential
  const rarityBase = Math.max(sa.rarity, sb.rarity) + (sa.rarity !== sb.rarity ? 0.35 : 0) + (generation >= 3 ? 0.45 : 0) + (generation >= 5 ? 0.35 : 0)
    + (mutations.includes('crystal_growths') ? 0.3 : 0) + (mutations.includes('legendary_hybrid') ? 1 : 0);
  const rarity = Math.max(0, Math.min(3, Math.round(rarityBase))) as 0 | 1 | 2 | 3;
  const potential = Math.round(Math.min(1.7, ((sa.potential + sb.potential) / 2) * (0.96 + rnd() * 0.15) * (1 + Math.min(0.18, generation * 0.015)) * (tier >= 4 ? 1.05 : 1)) * 100) / 100;
  const statMix = 0.35 + rnd() * 0.3;
  const b1 = sa.base, b2 = sb.base;
  let hp = b1.hp * (1 - statMix) + b2.hp * statMix;
  let atk = b1.atk * (1 - statMix) + b2.atk * statMix;
  let def = b1.def * (1 - statMix) + b2.def * statMix;
  let spd = b1.spd * (1 - statMix) + b2.spd * statMix;
  let work = b1.work * (1 - statMix) + b2.work * statMix;
  const genBoost = 1 + Math.min(0.4, (generation - 1) * 0.035) + Math.max(0, potential - 1) * 0.25 + (tier >= 4 ? 0.04 : 0);
  hp *= genBoost; atk *= genBoost; def *= genBoost; spd *= 1 + Math.min(0.25, (generation - 1) * 0.02); work *= Math.min(1.35, genBoost);
  if (mutations.includes('giant')) { hp *= 1.15; atk *= 1.08; }
  if (mutations.includes('miniature')) { spd *= 1.2; work *= 1.1; }
  if (mutations.includes('elemental_armor')) def *= 1.2;
  if (mutations.includes('crystal_growths')) def *= 1.08;
  if (mutations.includes('glowing_markings')) work *= 1.1;
  if (mutations.includes('work_aptitude')) work *= 1.15;
  if (mutations.includes('combat_trait')) atk *= 1.18;
  if (mutations.includes('mount_ability')) spd *= 1.08;
  if (mutations.includes('multi_tail')) spd *= 1.06;
  if (mutations.includes('legendary_hybrid')) { hp *= 1.2; atk *= 1.2; def *= 1.2; spd *= 1.1; work *= 1.2; }

  // ---- name: element prefix + both archetype nouns, with generations adding titles
  const elemPart = elements.length > 1 && elements[0] !== elements[1]
    ? `${ELEMENT_PREFIX[elements[0]]}${ELEMENT_PREFIX[elements[1]].toLowerCase()}`
    : ELEMENT_PREFIX[elements[0]];
  let title = '';
  if (mutations.includes('legendary_hybrid')) title = 'Mythic ';
  else if (generation >= 5) title = 'Elder ';
  else if (generation >= 3) title = 'Ancient ';
  const nounA = archNoun(archetype);
  const nounB = secondArch ? archNoun(secondArch) : archNoun(archetype);
  const name = uniqueHybridName(`${title}${elemPart} ${nounA}${nounB.toLowerCase()}`);

  // ---- traits and egg move inheritance
  const traits: string[] = [];
  for (const t of [...(a.traits || []), ...(b.traits || [])]) if (!traits.includes(t) && rnd() < 0.55 && traits.length < 3) traits.push(t);
  if (mutations.includes('combat_trait') && traits.length < 3 && !traits.includes('brave')) traits.push('brave');
  if (mutations.includes('work_aptitude') && traits.length < 3 && !traits.includes('diligent')) traits.push('diligent');
  if (rnd() < 0.18 && traits.length < 3) {
    const pool = PAL_TRAITS.map(t => t.id).filter(t => !traits.includes(t));
    if (pool.length) traits.push(pool[Math.floor(rnd() * pool.length) % pool.length]);
  }
  let eggMove: string | undefined;
  const movePool = [a.eggMove, b.eggMove].filter(Boolean) as string[];
  if (movePool.length && rnd() < 0.7) eggMove = movePool[Math.floor(rnd() * movePool.length) % movePool.length];
  if (!eggMove && rnd() < 0.1) eggMove = EGG_MOVE_IDS[Math.floor(rnd() * EGG_MOVE_IDS.length) % EGG_MOVE_IDS.length];
  if (!eggMove && mutations.includes('legendary_hybrid')) eggMove = EGG_MOVE_IDS[Math.floor(rnd() * EGG_MOVE_IDS.length) % EGG_MOVE_IDS.length];

  const ancestrySet = new Set<string>();
  for (const s of [...(sa.ancestry || []), ...(sb.ancestry || []), sa.id, sb.id]) ancestrySet.add(s);
  const ancestry = [...ancestrySet].slice(-12);
  const ability = elements[0] && elements[1]
    ? `${ELEMENT_PREFIX[elements[0]]} ${elements[0] === 'fire' ? 'Ember' : 'Elemental'} Burst`
    : `${ELEMENT_PREFIX[elements[0]]} Burst`;
  let num = 3601;
  while (HYBRID_SPECIES[`num_${num}`]) num++;
  HYBRID_SPECIES[`num_${num}`] = { id: `num_${num}` } as PalSpecies;
  const id = `hy_${generation}_${hashString(`${sa.id}|${sb.id}|${opts.worldTime}|${name}|${rnd()}`, 13).toString(36).slice(2, 10)}`;
  const sp: PalSpecies = {
    id, num, name, archetype, elements, rarity,
    base: {
      hp: Math.round(hp * 10) / 10, atk: Math.round(atk * 10) / 10, def: Math.round(def * 10) / 10,
      spd: Math.round(Math.max(1.4, spd) * 100) / 100, work: Math.round(work * 100) / 100,
    },
    works, habitat: [...new Set([...sa.habitat, ...sb.habitat])],
    captureRate: Math.max(0.08, Math.min(0.6, [0.5, 0.42, 0.3, 0.16][rarity] - Math.min(0.08, generation * 0.008))),
    desc: `A generation ${generation} hybrid bred from ${sa.name} and ${sb.name}. It combines their body, elements and abilities into a new creature.`,
    variant: generation, bodyScale, hueShift: hue, parts: [...parts], mounts, mountTier,
    combatAbility: ability, potential, hybrid: true, generation, parentSpecies: [sa.id, sb.id], ancestry,
    mutations, secondArch, palette,
  };
  delete HYBRID_SPECIES[`num_${num}`];
  registerHybridSpecies(sp);
  return { species: sp, traits, elements, eggMove, generation, mutations };
}

/** Chance helper used by capture and boss difficulty settings. */
export function speciesLabel(sp: PalSpecies): string {
  if (!sp.hybrid) return sp.variant > 0 ? `Base · Variant ${sp.variant}` : 'Base species';
  return `Gen ${sp.generation || 1} Hybrid`;
}
