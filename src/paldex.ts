// ---------------------------------------------------------------------------
// Paldex encyclopedia: species registry, automatic discovery, collection
// tracking, descriptions and persistent entries for base Pals and hybrids.
// ---------------------------------------------------------------------------
import { PAL_SPECIES, PAL_BY_ID, PAL_ARCHETYPE_BY_KEY, nextPaldexNumber, type PalSpecies, type MountKind } from './paldata';
import { ELEMENT_NAMES, BIOME_BY_KEY } from './data';
import { MUTATION_BY_ID } from './genetics';
import { palAppearanceKey, renderPalPortrait } from './paldex-portrait';
import { getPortrait, putPortrait } from './portrait-store';
import type { Element, GameState, PaldexEntry, PaldexState } from './types';

export const PALDEX_BASE_TOTAL = PAL_SPECIES.length;

export type PaldexRegisterKind = 'seen' | 'caught' | 'hatched' | 'bred';

export const ELEMENT_GLYPH: Record<Element, string> = {
  grass: '❦', water: '≈', fire: '▲', earth: '◆', electric: '⚡', ice: '❄', dark: '☾', flying: '➤', neutral: '✦',
};

/** Simple elemental advantage chart shown on Paldex profiles. */
export const ELEMENT_STRONG: Record<Element, Element[]> = {
  grass: ['water', 'earth'], water: ['fire', 'earth'], fire: ['grass', 'ice'], earth: ['electric', 'fire'],
  electric: ['water', 'flying'], ice: ['grass', 'flying'], dark: ['neutral', 'dark'], flying: ['grass', 'earth'], neutral: [],
};
export const ELEMENT_WEAK: Record<Element, Element[]> = {
  grass: ['fire', 'ice', 'flying'], water: ['electric', 'grass'], fire: ['water', 'earth'], earth: ['water', 'grass', 'flying'],
  electric: ['earth'], ice: ['fire', 'earth'], dark: ['grass', 'flying'], flying: ['electric', 'ice'], neutral: ['dark'],
};

const ELEMENT_BEHAVIOR: Record<Element, string> = {
  grass: 'calm and patient, it prefers to graze and tend growing things until provoked',
  water: 'playful and curious, it follows rivers and pools and loves to splash travellers',
  fire: 'bold and hot-tempered, it flares up when challenged and naps near warm stones',
  earth: 'steady and stubborn, it digs for shiny ore and guards its burrow with quiet resolve',
  electric: 'restless and clever, it crackles with static and races along ridgelines',
  ice: 'reserved and precise, it keeps to cool shade and strikes only when the moment is right',
  dark: 'secretive and watchful, it prowls at dusk and remembers every path it has walked',
  flying: 'free-spirited and alert, it rides the wind and watches the ground from above',
  neutral: 'friendly and adaptable, it settles easily into new places and follows its nose',
};

const COMBAT_ROLE_BY_ELEMENT: Partial<Record<Element, string>> = {
  electric: 'Fast elemental striker', flying: 'Agile skirmisher', fire: 'Aggressive burst attacker',
  ice: 'Control attacker with slowing power', dark: 'Sustained drain attacker', earth: 'Sturdy front-line bruiser',
  grass: 'Durable support fighter', water: 'Balanced wave fighter', neutral: 'Reliable all-rounder',
};

const MOUNT_LABEL: Record<MountKind | string, string> = { land: 'Land mount', water: 'Water mount', flying: 'Flying mount' };

export function paldexEmptyState(): PaldexState { return { entries: {}, version: 1 }; }

/** Copy of the Paldex safe to put in the main save: portraits live in IndexedDB instead. */
export function paldexForSave(paldex: PaldexState | undefined): PaldexState {
  const entries: Record<string, PaldexEntry> = {};
  if (paldex?.entries) {
    for (const [id, e] of Object.entries(paldex.entries)) {
      if (!e) continue;
      const { portrait: _portrait, ...rest } = e;
      entries[id] = rest;
    }
  }
  return { entries, version: paldex?.version || 1 };
}

function snapEntry(sp: PalSpecies): PaldexEntry {
  return {
    speciesId: sp.id, num: sp.num, name: sp.name, desc: '',
    elements: [...sp.elements], rarity: sp.rarity, habitat: [...sp.habitat], works: [...sp.works], mounts: [...(sp.mounts || [])],
    combatRole: paldexCombatRole(sp), combatAbility: sp.combatAbility || '',
    traits: [...(sp.mutations || [])], mutations: [...(sp.mutations || [])],
    hybrid: !!sp.hybrid, generation: sp.generation, parents: sp.parentSpecies ? [...sp.parentSpecies] : undefined,
    discovered: false, seen: false, caught: 0, bred: 0, research: 0,
  };
}

export function paldexCombatRole(sp: PalSpecies): string {
  if (sp.base.def >= 13 && sp.base.atk >= 11) return 'Armored guardian and bruiser';
  if ((sp.works || []).includes('medicine') && sp.base.hp >= 46) return 'Support healer and tank';
  if (sp.base.spd >= 4.5 && sp.base.atk >= 11) return 'Fast elemental attacker';
  if (sp.base.atk >= 14) return sp.base.spd >= 3.5 ? 'Swift heavy attacker' : 'Heavy front-line brawler';
  if (sp.base.hp >= 55) return 'Enduring frontline fighter';
  if (sp.base.spd >= 4.6) return 'Agile skirmisher';
  const byEl = COMBAT_ROLE_BY_ELEMENT[sp.elements[0]];
  if (byEl) return byEl;
  if (sp.base.atk >= 11) return 'Balanced elemental attacker';
  return 'Versatile all-rounder';
}

function biomeNames(keys: string[]): string {
  return keys.map(k => BIOME_BY_KEY[k]?.name || k.replace(/_/g, ' ')).join(', ');
}

function elementList(els: Element[]): string {
  return els.map(e => ELEMENT_NAMES[e] || e).join(' and ');
}

/** Builds a unique descriptive paragraph for a species from its real data. */
export function paldexDescription(sp: PalSpecies): string {
  const arch = PAL_ARCHETYPE_BY_KEY[sp.archetype];
  const rarityName = ['Common', 'Uncommon', 'Rare', 'Legendary'][sp.rarity] || 'Common';
  const els = sp.elements;
  const elNames = elementList(els);
  const behavior = els.map(e => ELEMENT_BEHAVIOR[e]).join('; and ');
  const habitat = sp.hybrid ? 'Palbox breeding facilities and the bases of dedicated trainers' : biomeNames(sp.habitat);
  const rareTags: string[] = [];
  if (!sp.hybrid && sp.variant > 0) rareTags.push(`rare variant ${sp.variant} of the ${arch?.prefix || ''}${sp.archetype} line`);
  if (sp.parts?.includes('horns')) rareTags.push('distinctive horns');
  if (sp.parts?.includes('crystals')) rareTags.push('glowing crystal growths');
  if (sp.parts?.includes('wing2')) rareTags.push('an extra pair of wings');
  if (sp.parts?.includes('armor')) rareTags.push('plated hide');
  if (sp.parts?.includes('tail2')) rareTags.push('twin tails');
  if (sp.parts?.includes('glow')) rareTags.push('luminous markings');
  const looks = rareTags.length ? ` Its most striking features include ${rareTags.join(', ')}.` : '';
  const sizeNote = sp.bodyScale >= 1.12 ? ' It is noticeably larger than most of its kind.' : sp.bodyScale <= 0.88 ? ' It is small and compact for its kind.' : '';
  if (sp.hybrid) {
    const pa = sp.parentSpecies?.[0] ? PAL_BY_ID[sp.parentSpecies[0]] : null;
    const pb = sp.parentSpecies?.[1] ? PAL_BY_ID[sp.parentSpecies[1]] : null;
    const parentTxt = pa && pb ? `${pa.name} and ${pb.name}` : 'two blended parent species';
    const mutTxt = sp.mutations?.length ? ` Its lineage carries ${sp.mutations.map(m => MUTATION_BY_ID[m]?.name || m).join(', ')}.` : '';
    const archB = sp.secondArch ? PAL_ARCHETYPE_BY_KEY[sp.secondArch] : null;
    return `${sp.name} is a generation ${sp.generation || 1} ${rarityName.toLowerCase()} hybrid born from ${parentTxt}. ` +
      `It combines the ${arch?.noun?.toLowerCase() || 'creature'} body of its line${archB ? ` with the ${archB.noun.toLowerCase()} features of its other parent` : ''}, giving it ${elNames} elemental power. ` +
      `${arch?.desc || 'It is a unique creature shaped by its mixed heritage.'} ${behavior}.${looks}${sizeNote} ` +
      `It is most often raised in ${habitat}. Its signature ability is ${sp.combatAbility || 'Elemental Burst'}, and it fights as a ${paldexCombatRole(sp).toLowerCase()}.${mutTxt}`;
  }
  return `${sp.name} is a ${rarityName.toLowerCase()} ${elNames}-type ${arch?.noun?.toLowerCase() || 'Pal'} with ${sp.habitat.length ? 'a home range across ' + habitat : 'a wide range'}. ` +
    `${arch?.desc || 'It is an original creature of the Wildlands.'} ${behavior[0].toUpperCase() + behavior.slice(1)}.${looks}${sizeNote} ` +
    `Its ${elNames} nature shapes its talents and its ${sp.combatAbility || 'Wild Bash'} combat ability. Trainers can find it in ${biomeNames(sp.habitat) || 'many biomes'}.`;
}

/** All species known to a world: the 3,600 base species plus its registered hybrids. */
export function allPaldexSpecies(st: GameState): PalSpecies[] {
  const out: PalSpecies[] = PAL_SPECIES.slice();
  const seen = new Set(out.map(s => s.id));
  for (const sp of Object.values(st.hybrids || {})) if (sp && sp.id && !seen.has(sp.id)) { seen.add(sp.id); out.push(sp); }
  return out;
}

/** Number of living Pals of one species in the Palbox, bases or companion slot. */
export function palOwnedCount(st: GameState, speciesId: string): number {
  let n = 0;
  for (const p of st.pals || []) if (p.speciesId === speciesId) n++;
  return n;
}

/** True when a species is known: seen, caught, bred or currently owned as a Pal. */
export function paldexDiscovered(st: GameState, sp: PalSpecies): boolean {
  const e = st.paldex?.entries?.[sp.id];
  if (e?.discovered || e?.seen || st.codex?.[sp.id]?.seen) return true;
  return (st.pals || []).some(p => p.speciesId === sp.id);
}

/** Returns the saved entry for a species, or null when it is still undiscovered. */
export function getPaldexEntry(st: GameState, speciesId: string): PaldexEntry | null {
  return st.paldex?.entries?.[speciesId] || null;
}

function refreshSnapshot(e: PaldexEntry, sp: PalSpecies): void {
  e.speciesId = sp.id; e.num = sp.num; e.name = sp.name;
  e.elements = [...sp.elements]; e.rarity = sp.rarity; e.habitat = [...sp.habitat];
  e.works = [...sp.works]; e.mounts = [...(sp.mounts || [])];
  e.combatRole = paldexCombatRole(sp); e.combatAbility = sp.combatAbility || '';
  e.mutations = [...(sp.mutations || [])];
  e.hybrid = !!sp.hybrid; e.generation = sp.generation;
  if (sp.parentSpecies?.length) e.parents = [...sp.parentSpecies];
  if (!e.desc) e.desc = paldexDescription(sp);
}

/** Ensures the entry has a current rendered portrait. */
export function paldexEnsurePortrait(st: GameState, sp: PalSpecies, force = false): string | null {
  if (!st.paldex) st.paldex = paldexEmptyState();
  let e = st.paldex.entries[sp.id];
  if (!e) {
    // A Pal owned in the Palbox/team counts as known even before its first entry is saved.
    const own = palOwnedCount(st, sp.id);
    const c = st.codex?.[sp.id];
    if (own <= 0 && !c?.seen && !((c?.caught || 0) > 0)) return null;
    const now = st.worldTime ?? 0;
    e = snapEntry(sp); e.desc = paldexDescription(sp);
    e.discovered = true; e.seen = true;
    e.caught = Math.max(c?.caught || 0, own);
    e.discoveredAt = now;
    if (e.caught > 0) { e.caughtAt = now; e.research = 35; }
    st.paldex.entries[sp.id] = e;
  }
  const key = palAppearanceKey(sp);
  if (!force) {
    const stored = getPortrait(sp.id, key);
    if (stored) { e.portrait = stored; e.portraitRev = key; return stored; }
    // Old saves stored the thumbnail in the entry; move it to the portrait store.
    if (e.portrait && e.portraitRev === key) { putPortrait(sp.id, key, e.portrait); return e.portrait; }
  }
  const url = renderPalPortrait(sp);
  if (url) { e.portrait = url; e.portraitRev = key; putPortrait(sp.id, key, url); }
  return e.portrait || null;
}

/** Fills missing portraits for a list of species (used lazily for the visible Paldex page). */
export function paldexFillPortraits(st: GameState, species: PalSpecies[]): void {
  for (const sp of species) if (paldexDiscovered(st, sp)) paldexEnsurePortrait(st, sp);
}

export interface PaldexRegisterResult { entry: PaldexEntry; isNewDiscovery: boolean; isNewHybrid: boolean; portraitReady: boolean; }

/**
 * Registers a species encounter, catch, hatch or breeding success.
 * Species entries are shared; each capture increments the capture counter.
 */
export function paldexRegister(st: GameState, sp: PalSpecies, kind: PaldexRegisterKind, opts: { parents?: string[]; traits?: string[]; eggMove?: string; mutations?: string[]; facility?: string; now?: number } = {}): PaldexRegisterResult {
  if (!st.paldex) st.paldex = paldexEmptyState();
  const entries = st.paldex.entries;
  const now = opts.now ?? st.worldTime ?? 0;
  let e = entries[sp.id];
  const wasDiscovered = !!e?.discovered;
  if (!e) { e = snapEntry(sp); e.desc = paldexDescription(sp); entries[sp.id] = e; }
  refreshSnapshot(e, sp);
  if (!e.desc) e.desc = paldexDescription(sp);
  if (kind === 'bred' && opts.parents?.length) e.parents = [...opts.parents];
  if (opts.traits?.length || kind === 'bred') e.traits = [...(opts.traits || [])];
  if (opts.mutations?.length) e.mutations = [...opts.mutations];
  if (opts.eggMove) e.eggMove = opts.eggMove;
  e.discovered = true; e.seen = true;
  if (e.discoveredAt == null) e.discoveredAt = now;
  if (kind === 'caught') { e.caught = (e.caught || 0) + 1; e.caughtAt = now; e.research = Math.min(100, (e.research || 0) + 35); }
  else if (kind === 'hatched') { e.caught = (e.caught || 0) + 1; e.caughtAt = now; e.research = Math.min(100, (e.research || 0) + 30); if (sp.hybrid && !e.bred) { e.bred = 1; e.bredAt = now; } }
  else if (kind === 'bred') { e.bred = (e.bred || 0) + 1; e.bredAt = now; e.research = Math.min(100, (e.research || 0) + 35); }
  else if (!wasDiscovered) { e.research = Math.min(100, (e.research || 0) + 15); }
  const key = palAppearanceKey(sp);
  let portraitReady = !!e.portrait;
  if (!e.portrait || e.portraitRev !== key) portraitReady = !!paldexEnsurePortrait(st, sp);
  return { entry: e, isNewDiscovery: !wasDiscovered, isNewHybrid: !!sp.hybrid && kind === 'bred' && !wasDiscovered, portraitReady };
}

/** Convenience wrappers used by the game loop. */
export function paldexSee(st: GameState, sp: PalSpecies): PaldexRegisterResult { return paldexRegister(st, sp, 'seen'); }
export function paldexCaught(st: GameState, sp: PalSpecies): PaldexRegisterResult { return paldexRegister(st, sp, 'caught'); }
export function paldexBred(st: GameState, sp: PalSpecies, opts: { parents?: string[]; traits?: string[]; eggMove?: string; mutations?: string[]; facility?: string } = {}): PaldexRegisterResult { return paldexRegister(st, sp, 'bred', opts); }

export interface PaldexStats {
  totalKnown: number; baseTotal: number; hybridTotal: number;
  discovered: number; caughtSpecies: number; caughtTotal: number; bredSpecies: number;
  hybridDiscovered: number; legendary: number; completion: number; fullyResearched: number;
}

export function paldexStats(st: GameState): PaldexStats {
  const species = allPaldexSpecies(st);
  const entries = st.paldex?.entries || {};
  const owned = new Map<string, number>();
  for (const p of st.pals || []) owned.set(p.speciesId, (owned.get(p.speciesId) || 0) + 1);
  let discovered = 0, caughtSpecies = 0, caughtTotal = 0, bredSpecies = 0, hybridDiscovered = 0, legendary = 0, fullyResearched = 0;
  for (const sp of species) {
    const e = entries[sp.id];
    const own = owned.get(sp.id) || 0;
    const disc = !!(e?.discovered || e?.seen || st.codex?.[sp.id]?.seen || own > 0);
    if (!disc) continue;
    discovered++;
    const caught = Math.max(e?.caught ?? st.codex?.[sp.id]?.caught ?? 0, own);
    if (caught > 0) caughtSpecies++;
    caughtTotal += caught;
    if ((e?.bred || 0) > 0) bredSpecies++;
    if (sp.hybrid) hybridDiscovered++;
    if (sp.rarity === 3 || sp.mutations?.includes('legendary_hybrid')) legendary++;
    if ((e?.research || 0) >= 100) fullyResearched++;
  }
  const totalKnown = species.length;
  return {
    totalKnown, baseTotal: PALDEX_BASE_TOTAL, hybridTotal: totalKnown - PALDEX_BASE_TOTAL,
    discovered, caughtSpecies, caughtTotal, bredSpecies, hybridDiscovered, legendary, fullyResearched,
    completion: totalKnown > 0 ? Math.min(100, (discovered / totalKnown) * 100) : 0,
  };
}

/** Paldex entry display value for collection status. */
export function paldexStatusLabel(e: PaldexEntry | null): { label: string; cls: string } {
  if (!e || !e.discovered) return { label: 'Undiscovered', cls: 'unknown' };
  if ((e.research || 0) >= 100) return { label: 'Fully researched', cls: 'done' };
  if (e.bred > 0 && e.caught > 0) return { label: 'Caught & bred', cls: 'bred' };
  if (e.bred > 0) return { label: 'Bred', cls: 'bred' };
  if (e.caught > 0) return { label: 'Caught', cls: 'caught' };
  return { label: 'Encountered', cls: 'seen' };
}

/** True when a species is a legendary or carries the legendary hybrid mutation. */
export function paldexIsLegendary(sp: PalSpecies): boolean {
  return sp.rarity === 3 || !!sp.mutations?.includes('legendary_hybrid');
}

export function paldexMountText(sp: PalSpecies): string {
  if (!sp.mounts?.length) return 'Not rideable';
  return sp.mounts.map(m => `${MOUNT_LABEL[m] || m} (Tier ${sp.mountTier || 1})`).join(' · ');
}

export function paldexHabitatText(sp: PalSpecies): string {
  if (sp.hybrid) return 'Bred at a Palbox breeding facility (hatched from an egg)';
  return biomeNames(sp.habitat) || 'Unknown';
}

/** Selects parent species names for display. */
export function paldexParentNames(sp: PalSpecies): string[] {
  return (sp.parentSpecies || []).map(id => PAL_BY_ID[id]?.name || id);
}

/** Finds discovered hybrids that list this species as a parent. */
export function paldexOffspring(st: GameState, speciesId: string): PalSpecies[] {
  return Object.values(st.hybrids || {}).filter(h => (h.parentSpecies || []).includes(speciesId));
}

/** Ensures every hybrid species has a unique permanent number across the registry. */
export function paldexAssignUniqueNumbers(st: GameState): void {
  const used = new Set<number>();
  for (const sp of PAL_SPECIES) used.add(sp.num);
  let max = PALDEX_BASE_TOTAL;
  const hybrids = Object.values(st.hybrids || {});
  for (const sp of hybrids) max = Math.max(max, sp.num || 0);
  for (const sp of hybrids) {
    if (!sp.num || sp.num <= PALDEX_BASE_TOTAL || used.has(sp.num)) {
      sp.num = ++max;
    }
    used.add(sp.num);
  }
  // keep entry numbers synced; never duplicate an existing entry number
  for (const sp of hybrids) {
    const e = st.paldex?.entries?.[sp.id];
    if (e) { e.num = sp.num; e.name = sp.name; }
  }
}

/** Normalizes and migrates Paldex data when a save loads. */
export function normalizePaldex(st: GameState): void {
  if (!st.paldex || typeof st.paldex !== 'object') st.paldex = paldexEmptyState();
  if (!st.paldex.entries || typeof st.paldex.entries !== 'object') st.paldex.entries = {};
  st.paldex.version = 1;
  st.hybrids = (st.hybrids && typeof st.hybrids === 'object') ? st.hybrids : {};
  paldexAssignUniqueNumbers(st);
  const entries = st.paldex.entries;
  // migrate legacy codex entries so old saves keep all discoveries and captures
  for (const [id, c] of Object.entries(st.codex || {})) {
    const sp = PAL_BY_ID[id]; if (!sp || !c) continue;
    let e = entries[id];
    if (!e) {
      e = snapEntry(sp); e.desc = paldexDescription(sp);
      entries[id] = e;
    }
    refreshSnapshot(e, sp);
    if (c.seen || (c.caught || 0) > 0) { e.discovered = true; e.seen = true; }
    e.caught = Math.max(e.caught || 0, c.caught || 0);
    if (e.caught > 0) e.research = Math.max(e.research || 0, Math.min(100, 35 + (e.caught - 1) * 20));
    if (!e.desc) e.desc = paldexDescription(sp);
  }
  // existing saved hybrids are already part of this world's collection
  for (const sp of Object.values(st.hybrids)) {
    if (!sp || !sp.id) continue;
    let e = entries[sp.id];
    if (!e) {
      e = snapEntry(sp); e.desc = paldexDescription(sp);
      e.discovered = true; e.seen = true; e.bred = Math.max(1, e.bred || 0); e.bredAt = e.bredAt ?? st.worldTime;
      e.research = Math.max(e.research || 0, 35);
      e.parents = sp.parentSpecies ? [...sp.parentSpecies] : undefined;
      e.generation = sp.generation;
      entries[sp.id] = e;
    } else {
      refreshSnapshot(e, sp); e.discovered = true; e.seen = true;
      if (!e.bred) e.bred = 1;
      if (!e.desc) e.desc = paldexDescription(sp);
    }
  }
  // sanitize entry counters and drop entries for missing base species
  for (const [id, e] of Object.entries(entries)) {
    if (!e || typeof e !== 'object') { delete entries[id]; continue; }
    // Move embedded portraits from older saves out of the main save and into IndexedDB.
    if (typeof e.portrait === 'string' && e.portrait.startsWith('data:image/')) {
      const sp0 = PAL_BY_ID[id];
      const rev = e.portraitRev || (sp0 ? palAppearanceKey(sp0) : '');
      if (rev) { e.portraitRev = rev; putPortrait(id, rev, e.portrait); }
    }
    delete e.portrait;
    const sp = PAL_BY_ID[id];
    if (!sp) continue;
    refreshSnapshot(e, sp);
    e.caught = Math.max(0, Math.floor(Number(e.caught) || 0));
    e.bred = Math.max(0, Math.floor(Number(e.bred) || 0));
    e.research = Math.max(0, Math.min(100, Number.isFinite(e.research) ? e.research : 0));
    e.discovered = !!(e.discovered || e.seen || e.caught > 0 || e.bred > 0);
    e.seen = e.discovered;
    if (!e.desc) e.desc = paldexDescription(sp);
    if (!Array.isArray(e.elements) || !e.elements.length) e.elements = [...sp.elements];
    e.num = sp.num;
  }
  // make sure a hybrid species number never collides with a saved entry number
  const entryNums = new Map<number, string>();
  for (const [id, e] of Object.entries(entries)) if (e.discovered) entryNums.set(e.num, id);
  for (const sp of Object.values(st.hybrids)) {
    const other = entryNums.get(sp.num);
    if (other && other !== sp.id) { sp.num = nextPaldexNumber(); const e = entries[sp.id]; if (e) e.num = sp.num; }
  }
}
