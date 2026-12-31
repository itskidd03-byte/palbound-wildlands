import type { UI } from './ui';
import {
  ITEMS, RECIPES, BUILD_ENTRIES, BUILD_CATEGORIES, STRUCTURE_DEFS, ELEMENT_COLORS, ELEMENT_NAMES, JOB_NAMES,
  BASE_LEVELS, baseLevelDef, parseCost, itemName, countLogs, QUALITY_SETTINGS, type Recipe,
  BAG_TIERS, bagTierDef, bagSlotsTotal, isStorageChestType, itemRarity, RARITY_COLORS, RARITY_NAMES, repairCostFor, isLogItem, RECIPE_MAP, type ItemDef,
  TOOL_TIER_NAMES, nextToolId, prevToolId, toolUpgradeCost, toolSalvageItems,
} from '../data';
import {
  WORLD_SETTING_DEFS, WORLD_PRESETS, WORLD_PRESET_BY_KEY, TECH_LIST, TECH_DEFS, TECH_CATEGORIES, techUnlocked, structureTechLock, recipeTechLock,
  FARM_CROPS, SADDLES, SADDLE_BY_ITEM, saddleFits, BREED_FACILITIES, INCUBATOR_TYPES, MAX_EGGS_PER_BASE, BREED_FOOD_COST,
  wsVal, sEggHatchSec, sBreedingMul, sMutationMul, sPalWorkMul, sYieldMul, sRespawnMul, sPerishableLife, sCarryCap, inventoryWeight,
  type TechCategory, type SaddleDef,
} from '../frontier';
import { MUTATION_BY_ID } from '../genetics';
import {
  PAL_BY_ID, PAL_SPECIES, PAL_RARITY, PAL_RARITY_COLORS, PAL_TRAITS, TRAIT_BY_ID, palStats, palPalette, palWorks, type PalSpecies,
} from '../paldata';
import { icon, palIcon } from './icons';
import { TRADER_DEFS, traderAccepts, itemValue, mineWorkerCap, type TraderKind } from '../social';
import { EGG_MOVES, eggMoveName, palWorkMax, palWorkLv, palWorkMult, workXpNeed, repBuyMul, repSellMul, repInfo, marketOf, seasonOf, seasonDayOf, REP_MAX } from '../expansions';
import { encodeSeedCode } from '../save';
import { villageReport, ROLE_LABEL, orderOf, traderPoiId, repOf } from '../expansions-runtime';
import type { PalInstance, StructureData, IconShape, Cost } from '../types';
import { crewPanel, humanTradePanel, marketPanel, builderPanel } from './econ-panels';
import { paldexPanel } from './paldex-panel';
import { paldexStats } from '../paldex';
import { wornJewelry } from '../econ-runtime';

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const STATION_NAME: Record<string, string> = {
  hand: 'By Hand', workbench: 'Workbench', stone_cutter: 'Stone Cutter', furnace: 'Furnace', smelter: 'Advanced Smelter',
  anvil: 'Anvil', sawmill: 'Sawmill', cooking_station: 'Cooking Station', chemistry_station: 'Chemistry Station',
  medicine_station: 'Medicine Station', pal_gear: 'Pal Gear Workbench', assembler: 'Industrial Assembler',
  wood_workshop: 'Wood Workshop', masonry_station: 'Masonry Station', concrete_mixer: 'Concrete Mixer', ore_crusher: 'Ore Crusher',
  foundry: 'Foundry', metalworking_bench: 'Metalworking Bench', mint: 'Minting Bench', gem_polisher: 'Gemstone Polishing Bench',
  jewelry_bench: 'Jewelry Crafting Bench', capture_station: 'Recruitment Station',
};
const STATION_ICON: Record<string, [IconShape, string, string]> = {
  hand: ['hammer', '#e4c36f', '#fff2c4'], workbench: ['table', '#b9884f', '#9aa8b6'], stone_cutter: ['gear', '#9aa8b6', '#d9b382'],
  furnace: ['furnace', '#8b9199', '#ff8a3c'], smelter: ['furnace', '#62707e', '#65d9ff'], anvil: ['hammer', '#6c7884', '#b6c3cf'],
  sawmill: ['gear', '#b9884f', '#d7e3ee'], cooking_station: ['flame', '#a35a3a', '#ffb347'], chemistry_station: ['potion', '#5c7f8c', '#7ff5ff'],
  medicine_station: ['potion', '#5ab87c', '#ff8a8a'], pal_gear: ['sphere', '#4aa8ff', '#d9c2ff'], assembler: ['machine', '#586b7c', '#67e0ff'],
  wood_workshop: ['log', '#b9884f', '#e3b47f'], masonry_station: ['gear', '#9aa8b6', '#d9b382'], concrete_mixer: ['machine', '#a8aaa6', '#d9b382'],
  ore_crusher: ['hammer', '#6c7884', '#ffb36b'], foundry: ['furnace', '#5d6975', '#ff9a4d'], metalworking_bench: ['hammer', '#6c7884', '#c9d8e6'],
  mint: ['core', '#ffd23c', '#fff3a8'], gem_polisher: ['gem', '#8fe0ff', '#ff9ad6'], jewelry_bench: ['ring', '#ffd24a', '#fff4b0'],
  capture_station: ['trap', '#e4c36f', '#d9a683'],
};
export const STATIONS = Object.keys(STATION_NAME);

const CAT_LABEL: Record<string, string> = { resource: 'Material', block: 'Building Block', tool: 'Tool', weapon: 'Weapon', food: 'Food', sphere: 'Pal Sphere', armor: 'Armor', misc: 'Misc' };

export function haveFor(item: string, inv: Record<string, number>): number {
  if (item === 'anywood') return countLogs(inv);
  if (item === 'wood') {
    let n = inv.wood || 0;
    for (const [k, v] of Object.entries(inv)) if (k.endsWith('_log')) n += v;
    return n;
  }
  return inv[item] || 0;
}

function costItemIcon(id: string): string {
  if (id === 'anywood' || id === 'wood') return icon('log', '#8a5a32', '#6b9d3f');
  const def = ITEMS[id];
  return def ? icon(def.shape, def.c1, def.c2) : icon('cube', '#9aa5b1', '#d5dde5');
}

export function costChips(cost: Cost[], inv: Record<string, number>, compact = false): string {
  return cost.map(c => {
    const have = haveFor(c.item, inv), ok = have >= c.count;
    const label = c.item === 'anywood' ? 'Any Log' : itemName(c.item);
    const tip = c.item === 'anywood' ? `Any log counts (oak, pine, birch, jungle, dark, ancient): ${have} / ${c.count}` : `${label}: ${have} / ${c.count}`;
    return `<span class="cost ${ok ? 'ok' : 'miss'} ${compact ? 'compact' : ''}" title="${esc(tip)}">${costItemIcon(c.item)}<span>${c.count} ${esc(label)}</span>${compact ? '' : `<em>${have}/${c.count}</em>`}</span>`;
  }).join('');
}

function elBadges(elements: string[]): string {
  return elements.map(e => `<span class="el" style="--el:${ELEMENT_COLORS[e as keyof typeof ELEMENT_COLORS] || '#9fb4c4'}">${esc(ELEMENT_NAMES[e as keyof typeof ELEMENT_NAMES] || e)}</span>`).join('');
}

function bar(pct: number, cls = ''): string {
  return `<i class="mini-bar ${cls}"><b style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></b></i>`;
}

function palGlyph(sp: PalSpecies): string {
  const c = palPalette(sp);
  return palIcon(c.main, c.accent, ['✦', '❖', '✧', '◆', '▲', '●', '✿', '☾', '⚡', '❄', '♆', '✹'][(sp.num - 1) % 12]);
}

// ---------------------------------------------------------------------------
// Inventory & crafting
// ---------------------------------------------------------------------------
function itemsTab(ui: UI): string {
  const g = ui.game, inv = g.state.inv, eq = g.state.equipment;
  const ids = Object.keys(inv).filter(id => (inv[id] || 0) > 0).sort((a, b) => {
    const da = ITEMS[a], db = ITEMS[b];
    const order: Record<string, number> = { tool: 0, weapon: 1, armor: 2, food: 3, sphere: 4, block: 5, resource: 6, misc: 7 };
    return (order[da?.category || 'misc'] ?? 9) - (order[db?.category || 'misc'] ?? 9) || (da?.name || a).localeCompare(db?.name || b);
  });
  const eqDef = eq.armor ? ITEMS[eq.armor] : null;
  const jw = wornJewelry(g); const jwDef = jw ? ITEMS[jw.id] : null;
  const armorRow = `<div class="equip-row">
    <div class="equip-slot">${eqDef ? icon(eqDef.shape, eqDef.c1, eqDef.c2) : icon('armor', '#4a5568', '#7f8ea3')}
      <div><b>${eqDef ? esc(eqDef.name) : 'No armor equipped'}</b><span>${eqDef ? `Damage reduction ${eqDef.armor}` : 'Equip Hide, Iron or Pal Alloy armor'}</span></div></div>
    <div class="equip-slot">${jwDef ? icon(jwDef.shape, jwDef.c1, jwDef.c2) : icon('ring', '#4a5568', '#7f8ea3')}
      <div><b>${jwDef ? esc(jwDef.name) : 'No jewelry worn'}</b><span>${jw ? `Charisma +${Math.round(jw.bonus * 100)}% on sales${jw.quality >= 3 ? ' · +' + (jw.quality * 2) + '% human work speed' : ''}` : 'Wear jewelry from your bag to boost sale prices'}</span></div>${jw ? `<button class="btn tiny" data-action="use" data-arg="${jw.id}">Remove</button>` : ''}</div>
    <div class="equip-hint">Tap an item to add it to your hotbar. Use food and medicine to heal. Recruited humans can be equipped in the Crew panel (H). <button class="btn tiny cyan" data-panel="paldex">Open Paldex Encyclopedia</button></div>
  </div>`;
  if (!ids.length) return armorRow + `<div class="empty">Your pack is empty. Gather wood, stone and fiber from the world.</div>`;
  const cells = ids.map(id => {
    const def = ITEMS[id]; if (!def) return '';
    const n = inv[id];
    const dur = def.tool ? g.durabilityOf(id) : 0;
    const durPct = def.tool ? (dur / def.tool.durability) * 100 : 0;
    const isNet = id === 'recruit_net' || id === 'master_net';
    const isJewel = id.startsWith('jewel_');
    const actions = (def.food || def.armor || isNet || isJewel) ? `<button class="btn tiny gold" data-action="use" data-arg="${id}">${def.food ? 'Eat' : isNet ? 'Aim & throw' : isJewel ? (eq.jewelry === id ? 'Unequip' : 'Wear') : 'Equip'}</button>` : '';
    return `<div class="item-cell" title="${esc(def.desc || def.name)}">
      <button class="item-main" data-action="select" data-arg="${id}">
        <span class="item-ico">${icon(def.shape, def.c1, def.c2)}</span>
        <span class="item-count">${n}</span>
        ${ui.game.state.newItems.includes(id) ? '<span class="item-new">NEW</span>' : ''}
        <span class="item-name">${esc(def.name)}</span>
        <span class="item-sub">${CAT_LABEL[def.category] || def.category}${def.food ? ` · +${def.food.hunger} food${def.food.heal ? `, +${def.food.heal} HP` : ''}` : ''}${def.tool ? ` · ${dur}/${def.tool.durability}` : ''}${def.armor ? ` · armor ${def.armor}` : ''}</span>
        ${def.tool ? bar(durPct, durPct < 25 ? 'red' : '') : ''}
      </button>
      ${actions}
    </div>`;
  }).join('');
  return armorRow + `<div class="item-grid">${cells}</div>`;
}

function toolStatLine(t: NonNullable<ItemDef['tool']>): string {
  return `${t.kind.toUpperCase()} · DMG ${t.damage} · SPD ${t.speed.toFixed(1)} · DUR ${t.durability} · Tier ${t.tier} ${TOOL_TIER_NAMES[t.tier] || ''}`;
}

function recipeCard(ui: UI, r: Recipe, inv: Record<string, number>): string {
  const def = ITEMS[r.out.item];
  if (!def) return '';
  const st = ui.game.state;
  const check = parseCost(r.cost, inv);
  const near = r.station === 'hand' || g_stationNear(ui, r.station);
  const bpOk = !r.blueprint || st.blueprints.includes(r.blueprint);
  const lock = recipeTechLock(st, r.id);
  const can = check.ok && near && bpOk && !lock && !(def.stack === 1 && (inv[r.out.item] || 0) >= 1);
  const crafting = ui.game.crafting?.recipeId === r.id;
  const stIcon = STATION_ICON[r.station] || ['hammer', '#e4c36f', '#fff2c4'];
  const reason = lock ? `Technology locked: research ${lock.name} (TECH panel, T)` : !bpOk ? 'Blueprint needed (traveling merchant)' : !near ? `Needs a ${STATION_NAME[r.station]} nearby` : def.stack === 1 && (inv[r.out.item] || 0) >= 1 ? 'Already owned' : !check.ok ? 'Missing materials' : '';
  // Complete tool sets: show current vs next stats, and an in-place upgrade when the previous tier is owned.
  let compareHtml = '';
  let upgradeBtn = '';
  if (def.tool) {
    const m = def.tool;
    const prevId = prevToolId(r.out.item);
    const prevOwned = !!(prevId && (inv[prevId] || 0) > 0 && (inv[r.out.item] || 0) <= 0);
    const curId = prevOwned ? prevId : (st.hotbar.find(h => !!h && h !== r.out.item && ITEMS[h]?.tool?.kind === m.kind) || null);
    const curDef = curId ? ITEMS[curId] : null;
    if (curDef?.tool) {
      const c = curDef.tool;
      compareHtml = `<div class="recipe-compare"><b>Current ${esc(curDef.name)}</b> DMG ${c.damage} · SPD ${c.speed.toFixed(1)} · DUR ${c.durability} → <b>Next ${esc(def.name)}</b> DMG ${m.damage}${m.damage !== c.damage ? ` (${m.damage - c.damage >= 0 ? '+' : ''}${m.damage - c.damage})` : ''} · SPD ${m.speed.toFixed(1)} · DUR ${m.durability}</div>`;
    } else compareHtml = `<div class="recipe-compare">Stats: ${esc(toolStatLine(m))}</div>`;
    if (prevOwned && prevId) {
      const ucost = toolUpgradeCost(prevId) || [];
      const upNear = r.station === 'hand' || g_stationNear(ui, r.station);
      const upOk = parseCost(ucost, inv).ok && upNear && bpOk && !lock;
      const upWhy = lock ? `Research ${lock.name} first` : !bpOk ? 'Blueprint needed' : !upNear ? `Needs a ${STATION_NAME[r.station]} nearby` : !parseCost(ucost, inv).ok ? 'Missing materials' : 'Reuses your tool in place; saves 1 wood and 1 head material';
      upgradeBtn = `<button class="btn tiny ${upOk ? 'gold' : 'ghost'}" data-action="tool_upgrade" data-arg="${prevId}" ${upOk ? '' : 'disabled'} title="${esc(upWhy)}">Upgrade ${esc(ITEMS[prevId]?.name || 'tool')} in place</button>`;
    }
  }
  return `<div class="recipe-card ${can ? '' : 'off'} ${crafting ? 'crafting' : ''}" data-recipe="${r.id}">
    <div class="recipe-ico">${icon(def.shape, def.c1, def.c2)}<span>×${r.out.count}</span></div>
    <div class="recipe-mid">
      <div class="recipe-name">${esc(def.name)} <span class="station-tag">${icon(stIcon[0], stIcon[1], stIcon[2], 'mini')}${esc(STATION_NAME[r.station] || r.station)}</span></div>
      <div class="recipe-desc">${esc(def.desc || '')}</div>
      ${compareHtml}
      <div class="cost-row">${costChips(r.cost, inv, true)}</div>
      ${upgradeBtn}
    </div>
    <button class="btn small ${can ? 'primary' : 'ghost'}" data-action="craft" data-arg="${r.id}" ${can ? '' : 'disabled'} title="${esc(reason)}">${crafting ? 'Working…' : can ? 'Craft' : lock || !near ? 'Locked' : def.stack === 1 && (inv[r.out.item] || 0) >= 1 ? 'Owned' : 'Locked'}</button>
    <div class="recipe-reason">${can ? `+${r.xp} XP · ${r.time.toFixed(1)}s` : esc(reason)}</div>
  </div>`;
}

function g_stationNear(ui: UI, station: string): boolean {
  const g = ui.game;
  const p = g.state.player;
  for (const s of g.structs.values()) {
    const type = s.data.type;
    if ((type === station || STRUCTURE_DEFS[type]?.station === station) && Math.hypot(s.data.x - p.x, s.data.z - p.z) <= 6.5) return true;
  }
  return false;
}

function craftTab(ui: UI): string {
  const g = ui.game, inv = g.state.inv;
  const stations = STATIONS;
  const filter = ui.craftStation;
  const ownedBp = g.state.blueprints;
  const list = RECIPES.filter(r => (filter === 'all' || r.station === filter) && (!r.blueprint || ownedBp.includes(r.blueprint)));
  const cats: string[] = [];
  for (const r of list) if (!cats.includes(r.cat)) cats.push(r.cat);
  const c = g.crafting;
  let progress = '';
  if (c) {
    const r = RECIPES.find(x => x.id === c.recipeId);
    const out = r ? ITEMS[r.out.item] : null;
    progress = `<div class="craft-banner" id="craft-banner"><span class="spinner"></span><b id="craft-banner-text">Crafting ${esc(out?.name || 'item')}…</b><i class="mini-bar cyan"><b id="craft-banner-bar" style="width:0%"></b></i></div>`;
  }
  const nearStations = stations.filter(st => st === 'hand' || g_stationNear(ui, st));
  const chips = `<div class="filter-row">
    <label class="select-wrap"><span>Station</span><select data-change="station">
      <option value="all" ${filter === 'all' ? 'selected' : ''}>All stations</option>
      ${stations.map(s => `<option value="${s}" ${filter === s ? 'selected' : ''}>${esc(STATION_NAME[s])}${s === 'hand' ? '' : nearStations.includes(s) ? ' ✓' : ''}</option>`).join('')}
    </select></label>
    <div class="craft-near">Nearby: ${nearStations.length ? nearStations.map(s => `<span class="chip on">${esc(STATION_NAME[s])}</span>`).join('') : '<span class="chip">hand only</span>'}</div>
  </div>`;
  const groups = cats.map(cat => {
    const rs = list.filter(r => r.cat === cat).sort((a, b) => {
      const ca = parseCost(a.cost, inv).ok && (a.station === 'hand' || g_stationNear(ui, a.station));
      const cb = parseCost(b.cost, inv).ok && (b.station === 'hand' || g_stationNear(ui, b.station));
      return Number(cb) - Number(ca);
    });
    return `<div class="recipe-group"><h4>${esc(cat)} <small>${rs.length}</small></h4>${rs.map(r => recipeCard(ui, r, inv)).join('')}</div>`;
  }).join('');
  return `${progress}${chips}<div class="recipe-list">${groups || '<div class="empty">No recipes for this station.</div>'}</div>`;
}

// ---------------------------------------------------------------------------
// Build menu
// ---------------------------------------------------------------------------
function buildPanel(ui: UI): string {
  const g = ui.game, stock = g.buildStock();
  const q = ui.buildSearch.trim().toLowerCase();
  const entries = BUILD_ENTRIES.filter(e => (ui.buildCat === 'All' || e.cat === ui.buildCat) && (!q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.cat.toLowerCase().includes(q)));
  const chips = BUILD_CATEGORIES.map(c => `<button class="chip ${ui.buildCat === c ? 'on' : ''}" data-action="build_cat" data-arg="${c}">${c}</button>`).join('');
  const cards = entries.map(e => {
    const lock = e.kind === 'structure' ? structureTechLock(g.state, e.id) : null;
    const afford = parseCost(e.cost, stock).ok;
    const ok = afford && !lock;
    return `<div class="build-card ${ok ? '' : 'off'}" data-search="${esc((e.name + ' ' + e.desc + ' ' + e.cat).toLowerCase())}">
      <div class="build-top"><span class="build-ico">${icon(e.shape, e.c1, e.c2)}</span><div><b>${esc(e.name)}</b><small>${esc(e.cat)} · ${e.kind === 'structure' ? 'Structure' : 'Block'}${lock ? ` · 🔒 ${esc(lock.name)} tech` : ''}</small></div></div>
      <p>${esc(e.desc)}</p>
      <div class="cost-row">${costChips(e.cost, stock, true)}</div>
      <button class="btn small ${ok ? 'primary' : 'ghost'}" data-action="build_pick" data-arg="${e.kind}:${e.id}" ${ok ? '' : 'disabled'} title="${lock ? `Research ${esc(lock.name)} in the TECH panel (T)` : afford ? '' : 'Missing materials'}">${lock ? `Tech: ${esc(lock.name)}` : afford ? 'Place' : 'Missing materials'}</button>
    </div>`;
  }).join('');
  return `<div class="build-head">
      <input id="build-search" class="search" type="search" placeholder="Search blocks and structures…" value="${esc(ui.buildSearch)}" autocomplete="off" />
      <div class="filter-row wrap">${chips}</div>
    </div>
    <div class="build-note"><b>${entries.length}</b> entries · Build costs use materials in your bag and storage chests. Structures placed inside a Palbox territory are automated by your working Pals and recruited humans. Blocks snap to the grid and obey support rules. <button class="btn tiny cyan" data-action="open_builder">Manage / upgrade buildings</button></div>
    <div class="build-grid" id="build-grid">${cards || '<div class="empty">Nothing matches that search.</div>'}</div>`;
}

// ---------------------------------------------------------------------------
// Pals: Palbox roster, Base management, Breeding and Codex
// ---------------------------------------------------------------------------
function palCard(ui: UI, pal: PalInstance): string {
  const g = ui.game, sp = PAL_BY_ID[pal.speciesId];
  if (!sp) return '';
  const st = palStats({ speciesId: sp.id, level: pal.level, traits: pal.traits || [], elements: pal.elements, alpha: pal.alpha, eggMove: pal.eggMove, palace: pal.palace }, pal.name);
  const maxHp = Math.max(pal.maxHp || st.hp, 1);
  const hpPct = (pal.hp / maxHp) * 100;
  const bases = g.state.bases;
  const baseName = pal.baseId ? (bases.find(b => b.id === pal.baseId)?.name || 'Base') : '';
  const locLabel = pal.location === 'box' ? 'Palbox' : pal.location === 'companion' ? 'Companion' : `Working · ${esc(baseName)}`;
  const locCls = pal.location === 'box' ? '' : pal.location === 'companion' ? 'cyan' : 'green';
  const traits = (pal.traits || []).map(t => { const tr = TRAIT_BY_ID[t]; return `<span class="trait" title="${esc(tr?.desc || '')}">${esc(tr?.name || t)}</span>`; }).join('');
  const mods = `${pal.alpha ? '<span class="trait alpha" title="Alpha Pal: +12% stats, bonus work and capture value">★ Alpha +12%</span>' : ''}${pal.eggMove && EGG_MOVES[pal.eggMove] ? `<span class="trait move" title="Egg move: ${esc(EGG_MOVES[pal.eggMove].desc)}">${esc(EGG_MOVES[pal.eggMove].name)}</span>` : ''}`;
  const palJobs = palWorks(sp, pal.elements);
  const jobs = ['auto', ...palJobs].map(j => `<option value="${j}" ${pal.job === j ? 'selected' : ''}>${esc(JOB_NAMES[j] || j)}</option>`).join('');
  const mob = g.palMobs.get(pal.uid);
  const curRole = (mob?.quickRole || 'auto') as string;
  const wLv = palWorkLv(pal);
  const wMax = palWorkMax(pal);
  const wPct = wLv >= wMax ? 100 : ((pal.workXp || 0) / workXpNeed(wLv)) * 100;
  const roleRow = pal.location === 'base'
    ? `<div class="role-row"><span class="muted small">Quick role</span>${['mine', 'farm', 'haul', 'guard', 'auto'].map(r => `<button class="btn tiny ${curRole === r ? 'on' : ''}" data-action="pal_role" data-arg="${pal.uid}|${r}">${esc(ROLE_LABEL[r])}</button>`).join('')}</div>`
    : '';
  const cmd = g.state.companionCmd || 'follow';
  const cmdRow = pal.location === 'companion'
    ? `<div class="role-row"><span class="muted small">Command</span>${([['follow', 'Follow'], ['stay', 'Stay'], ['attack', 'Hunt'], ['return', 'Return']] as [string, string][]).map(([k, l]) => `<button class="btn tiny ${k !== 'return' && cmd === k ? 'on' : ''}" data-action="pal_cmd" data-arg="${k}">${l}</button>`).join('')}</div>`
    : '';
  const workBtns = bases.length
    ? bases.map(b => `<button class="btn tiny ${pal.location === 'base' && pal.baseId === b.id ? 'on' : ''}" data-action="deploy_base" data-arg="${pal.uid}|${b.id}">${pal.location === 'base' && pal.baseId === b.id ? 'Working here' : 'Work at ' + esc(b.name)}</button>`).join('')
    : '<span class="muted small">Build a Palbox to assign base work</span>';
  const c = palPalette(sp);
  const mutIds = pal.mutations?.length ? pal.mutations : (sp.mutations || []);
  const hybridRow = sp.hybrid ? `<div class="pal-jobs" title="Hybrid genetics and mutations"><span class="trait move">Gen ${sp.generation || 1} Hybrid</span>${mutIds.map(m => `<span class="trait alpha" title="${esc(MUTATION_BY_ID[m]?.desc || '')}">${esc(MUTATION_BY_ID[m]?.name || m)}</span>`).join('')}${sp.potential ? `<span class="trait">Potential ×${(+sp.potential).toFixed(2)}</span>` : ''}<span class="trait">Mount T${sp.mountTier || 1}</span></div>` : '';
  const mountKinds = sp.mounts || [];
  const mountRow = mountKinds.length ? `<div class="role-row"><span class="muted small">Mount: ${mountKinds.map(k => `${k} (T${sp.mountTier || 1})`).join(' / ')}</span>${pal.location === 'companion' ? mountKinds.map(k => {
    const sd = g.bestSaddleFor(sp, k);
    return `<button class="btn tiny ${sd ? 'cyan' : 'ghost'}" data-action="mount_pal" data-arg="${pal.uid}|${k}" title="${sd ? `Ride with ${esc(sd.name)}` : `Needs a compatible ${k} saddle in your pack`}">Ride · ${k}${sd ? '' : ' (no saddle)'}</button>`;
  }).join('') : '<span class="muted small">Set as Companion to ride</span>'}</div>` : '';
  return `<div class="pal-card">
    <div class="pal-head">
      <span class="pal-ico">${palGlyph(sp)}</span>
      <div class="pal-title">
        <b>${esc(g.palDisplayName(pal))}</b>
        <small>${esc(sp.name)} · Lv.${pal.level} · ${pal.gender === 'M' ? '♂' : '♀'} · <span class="rar" style="color:${PAL_RARITY_COLORS[sp.rarity]}">${PAL_RARITY[sp.rarity]}</span>${sp.hybrid ? ` · Gen ${sp.generation || 1} hybrid` : ''}</small>
        <div class="el-row">${elBadges(pal.elements?.length ? pal.elements : sp.elements)}<span class="loc ${locCls}">${locLabel}</span></div>
      </div>
      <span class="pal-num">#${String(sp.num).padStart(3, '0')}</span>
    </div>
    <div class="pal-bars">
      <div class="bar-row"><span>HP</span>${bar(hpPct, hpPct < 30 ? 'red' : 'green')}<em>${Math.ceil(pal.hp)}/${maxHp}</em></div>
      <div class="bar-row"><span>Morale</span>${bar(pal.morale, 'gold')}<em>${Math.round(pal.morale)}%</em></div>
      <div class="bar-row"><span>Hunger</span>${bar(pal.hunger, 'orange')}<em>${Math.round(pal.hunger)}%</em></div>
      <div class="bar-row"><span>Work Lv</span>${bar(wPct, 'cyan')}<em>Lv.${wLv}/${wMax} · ×${palWorkMult(pal).toFixed(2)}${wLv < wMax ? '' : ' max'}</em></div>
    </div>
    <div class="pal-stats"><span>ATK <b>${st.atk}</b></span><span>DEF <b>${st.def}</b></span><span>SPD <b>${st.spd}</b></span><span>WORK <b>${st.work}</b></span></div>
    <div class="pal-jobs" title="Base work abilities">${palJobs.map(j => `<span class="trait job">${esc(JOB_NAMES[j] || j)}</span>`).join('')}</div>
    ${traits || mods ? `<div class="pal-jobs">${traits}${mods}</div>` : ''}
    ${hybridRow}${mountRow}
    ${roleRow}${cmdRow}
    <div class="pal-actions">
      <button class="btn tiny cyan" data-action="deploy_companion" data-arg="${pal.uid}" ${pal.location === 'companion' ? 'disabled' : ''}>${pal.location === 'companion' ? 'With you' : 'Companion'}</button>
      ${workBtns}
      <button class="btn tiny" data-action="box_pal" data-arg="${pal.uid}" ${pal.location === 'box' ? 'disabled' : ''}>To Palbox</button>
      <button class="btn tiny gold" data-action="heal_pal" data-arg="${pal.uid}">Heal</button>
    </div>
    <div class="pal-edit">
      <label class="select-wrap"><span>Job</span><select data-change="paljob" data-uid="${pal.uid}">${jobs}</select></label>
      <input class="rename" id="rename-${pal.uid}" type="text" maxlength="22" placeholder="${esc(sp.name)}" value="${esc(pal.nickname || '')}" />
      <button class="btn tiny" data-action="rename_btn" data-uid="${pal.uid}">Rename</button>
    </div>
  </div>`;
}

function palboxTab(ui: UI): string {
  const g = ui.game, state = g.state;
  const pals = state.pals.slice().sort((a, b) => {
    const order = { companion: 0, base: 1, box: 2 } as Record<string, number>;
    return (order[a.location] - order[b.location]) || (b.level - a.level) || a.name.localeCompare(b.name);
  });
  const nBox = state.pals.filter(p => p.location === 'box').length;
  const nBase = state.pals.filter(p => p.location === 'base').length;
  const nComp = state.pals.filter(p => p.location === 'companion').length;
  const ds = paldexStats(state);
  const head = `<div class="stat-strip"><span><b>${state.pals.length}</b> Captured</span><span><b>${nBox}</b> In Palbox</span><span><b>${nBase}</b> Working</span><span><b>${nComp}/1</b> Companion</span><span><b>${ds.caughtSpecies}/${ds.totalKnown}</b> Species caught</span><span><b>${ds.hybridTotal}</b> Hybrids registered</span></div>`;
  const hint = `<div class="note">Deploy one Pal as your <b>companion</b> to fight at your side. Deploy others to a <b>base</b> and they will walk to farms and stations inside the territory and work there. Pals level up at a Training Dummy. Heal fainted Pals with <b>Medicine</b>. <button class="btn tiny cyan" data-panel="paldex">Open Paldex Encyclopedia (X)</button> <small class="muted">${ds.discovered}/${ds.totalKnown} species discovered · ${ds.completion.toFixed(1)}% complete</small></div>`;
  if (!pals.length) return head + hint + `<div class="empty">No Pals yet. Weaken a wild Pal, then throw a Pal Sphere at it (C on desktop, BALL on touch).</div>`;
  // Page the roster so huge collections (for example after the Palace cheat) stay quick to render.
  const per = 30;
  const pages = Math.max(1, Math.ceil(pals.length / per));
  const page = Math.max(0, Math.min(pages - 1, ui.palboxPage || 0));
  ui.palboxPage = page;
  const shown = pals.slice(page * per, page * per + per);
  const pager = pages > 1 ? `<div class="bag-pager"><button class="btn tiny" data-action="palbox_page" data-arg="-1" ${page <= 0 ? 'disabled' : ''}>◀ Prev</button><span>Page ${page + 1} of ${pages} · Pals ${page * per + 1}–${Math.min(pals.length, page * per + per)} of ${pals.length}</span><button class="btn tiny" data-action="palbox_page" data-arg="1" ${page >= pages - 1 ? 'disabled' : ''}>Next ▶</button></div>` : '';
  return head + hint + `<div class="pal-grid">${shown.map(p => palCard(ui, p)).join('')}</div>${pager}`;
}

function structIcon(data: StructureData): string {
  const def = STRUCTURE_DEFS[data.type];
  if (!def) return icon('cube', '#8b9199', '#c7d0d8');
  return icon(def.shape, def.c1, def.c2);
}

function baseTab(ui: UI): string {
  const g = ui.game, state = g.state;
  const bases = state.bases;
  if (!bases.length) {
    return `<div class="empty big"><div class="empty-ico">${icon('crystal', '#5bd6ff', '#c9a8ff', 'xbig')}</div><b>No base yet</b><p>Open the BUILD menu, choose the <b>Pal</b> category and place a <b>Palbox</b> on open ground. The Palbox creates a circular territory where your Pals live, work and defend.</p><button class="btn primary" data-panel="build">Open Build Menu</button></div>`;
  }
  let base = bases.find(b => b.id === ui.activeBaseId);
  if (!base) { base = bases[0]; ui.activeBaseId = base.id; }
  const def = baseLevelDef(base.level);
  const nextDef = base.level < BASE_LEVELS.length ? baseLevelDef(base.level + 1) : null;
  const structs = state.structures.filter(s => s.baseId === base.id);
  const workers = state.pals.filter(p => p.location === 'base' && p.baseId === base.id);
  const mobs = [...g.palMobs.values()].filter(m => m.baseId === base.id);
  const working = mobs.filter(m => m.state === 'work').length;
  const stock = Object.entries(base.stock).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  let defense = 0;
  for (const s of structs) { if (s.type === 'turret') defense += 14; else if (s.type === 'spike_trap') defense += 6; else if (s.type === 'watchtower') defense += 10; else if (s.type === 'palbox') defense += 6; }
  defense += workers.length * 2;
  defense += mobs.filter(m => m.quickRole === 'guard').length * 6;
  defense += Object.values(state.hiredGuards).filter(hg => g.dayNumber < hg.untilDay).length * 8;
  const avgMorale = workers.length ? Math.round(workers.reduce((a, p) => a + p.morale, 0) / workers.length) : 0;
  const tabs = bases.map(b => `<button class="chip ${b.id === base!.id ? 'on' : ''}" data-action="base_select" data-arg="${b.id}">${esc(b.name)} <small>Lv.${b.level}</small></button>`).join('');
  const upgrade = nextDef ? (() => {
    const cost = nextDef.cost || [];
    const ok = parseCost(cost, state.inv).ok;
    return `<div class="upgrade-box">
      <div><b>Upgrade to Level ${nextDef.level}: ${esc(nextDef.title)}</b><small>Radius ${def.radius}m → ${nextDef.radius}m · Worker slots ${def.slots} → ${nextDef.slots} · More facilities and stronger defense</small></div>
      <div class="cost-row">${costChips(cost, state.inv, true)}</div>
      <button class="btn small ${ok ? 'primary' : 'ghost'}" data-action="upgrade_base" data-arg="${base.id}" ${ok ? '' : 'disabled'}>${ok ? 'Upgrade Palbox' : 'Missing materials'}</button>
    </div>`;
  })() : `<div class="upgrade-box maxed"><b>Palbox Level ${base.level} — ${esc(def.title)}</b><small>Maximum level reached. Radius ${def.radius}m · ${def.slots} worker slots.</small></div>`;
  const stockHtml = stock.length ? `<div class="stock-grid">${stock.map(([item, n]) => {
    const d = ITEMS[item];
    const ico = d ? icon(d.shape, d.c1, d.c2) : icon('cube', '#9aa5b1', '#d5dde5');
    return `<div class="stock-cell"><span class="stock-ico">${ico}</span><div><b>${n}</b><small>${esc(item === 'wood' ? 'Wood (logs)' : itemName(item))}</small></div><button class="btn tiny" data-action="withdraw" data-arg="${base.id}|${item}">Take</button></div>`;
  }).join('')}</div>` : `<div class="empty small">Storage is empty. Deployed Pals add crops and materials here when they finish work cycles.</div>`;
  const structsHtml = structs.length ? `<div class="struct-list">${structs.map(s => {
    const sd = STRUCTURE_DEFS[s.type];
    if (!sd) return '';
    const wcount = mobs.filter(m => m.stationId === s.id && (m.state === 'work' || m.state === 'walk')).length;
    const ws = mobs.filter(m => m.stationId === s.id && m.state === 'work');
    const prog = sd.work ? Math.round(Math.max(0, Math.min(1, s.progress || 0)) * 100) : -1;
    const status = s.status || (sd.station ? 'Crafting station' : sd.work ? 'Idle' : '');
    return `<div class="struct-row">
      <span class="struct-ico">${structIcon(s)}</span>
      <div class="struct-mid"><b>${esc(sd.name)}</b><small>${esc(status)}${sd.work ? ` · Workers ${wcount}/${s.type === 'farm_plot' ? 3 : 2}` : ''}</small>${prog >= 0 ? bar(prog, ws.length ? 'cyan' : '') : ''}</div>
      ${sd.work ? `<span class="struct-job">${sd.work.map(j => esc(JOB_NAMES[j] || j)).join(' / ')}</span>` : ''}
    </div>`;
  }).join('')}</div>` : `<div class="empty small">No structures here yet. Place farms, stations, beds and defenses inside the blue territory ring.</div>`;
  const workersHtml = workers.length ? `<div class="worker-list">${workers.map(p => {
    const sp = PAL_BY_ID[p.speciesId]; if (!sp) return '';
    const mob = g.palMobs.get(p.uid);
    const hpPct = (p.hp / Math.max(1, p.maxHp)) * 100;
    const stateTxt = !mob ? 'Stored' : mob.state === 'work' ? 'Working' : mob.state === 'walk' ? 'Walking to job' : mob.state === 'combat' ? 'In combat!' : 'Waiting';
    const role = mob?.quickRole ? ` · Role: ${esc(ROLE_LABEL[mob.quickRole] || mob.quickRole)}` : '';
    const wk = ` · Work Lv.${palWorkLv(p)}`;
    return `<div class="worker-row"><span class="pal-ico small">${palGlyph(sp)}</span><div><b>${esc(g.palDisplayName(p))}${p.alpha ? ' ★' : ''}</b><small>Lv.${p.level} · ${stateTxt}${wk} · Job: ${esc(JOB_NAMES[p.job] || p.job)}${role}${p.eggMove ? ' · ' + esc(eggMoveName(p.eggMove)) : ''}</small><div class="bar-row"><span>HP</span>${bar(hpPct, hpPct < 30 ? 'red' : 'green')}<em>${Math.ceil(p.hp)}/${p.maxHp}</em></div></div><button class="btn tiny" data-action="box_pal" data-arg="${p.uid}">Recall</button></div>`;
  }).join('')}</div>` : `<div class="empty small">No Pals assigned to ${esc(base.name)}. Open the <b>Palbox</b> tab and press <b>Work at ${esc(base.name)}</b> on a captured Pal. Slots: ${def.slots}.</div>`;
  const eggsHtml = base.eggs.length ? `<div class="egg-list">${base.eggs.map(e => eggRow(ui, base.id, e)).join('')}</div>` : '';
  return `<div class="filter-row wrap">${tabs}</div>
    <div class="base-hero">
      <div class="base-top"><div><h3>${esc(base.name)} <span class="pill">Level ${base.level} · ${esc(def.title)}</span></h3><small>Territory radius <b>${def.radius}m</b> · Worker slots <b>${working}/${def.slots}</b> in use (${workers.length} assigned) · 2 Pal workers per station, 3 per farm</small></div></div>
      <div class="base-stats">
        <div><span>Defense rating</span><b>${defense}</b></div>
        <div><span>Workers present</span><b>${mobs.length}/${workers.length}</b></div>
        <div><span>Average morale</span><b>${workers.length ? avgMorale + '%' : '—'}</b></div>
        <div><span>Berries (food)</span><b>${base.stock.berries || 0}</b></div>
        <div><span>Structures</span><b>${structs.length}</b></div>
        <div><span>Eggs</span><b>${base.eggs.length}</b></div>
      </div>
      ${upgrade}
    </div>
    <h4 class="sec-title">Resource Storage <small>Pals deposit produce here. Withdraw to your pack.</small></h4>
    ${stockHtml}
    <h4 class="sec-title">Workers <small>Pals stay inside the territory while working. Defensive Pals fight zombies automatically.</small></h4>
    ${workersHtml}
    <h4 class="sec-title">Structures & Production <small>Live status of every facility in this base.</small></h4>
    ${structsHtml}
    ${eggsHtml ? `<h4 class="sec-title">Incubating Eggs</h4>${eggsHtml}` : ''}`;
}

const clampPct = (v: number): number => Math.max(0, Math.min(100, v * 100));

function eggRow(ui: UI, baseId: string, e: import('../types').EggData): string {
  const g = ui.game, state = g.state;
  const sp = PAL_BY_ID[e.speciesId];
  const left = Math.max(0, e.readyAt - state.worldTime); const ready = left <= 0;
  const pal = sp ? palPalette(sp) : palPalette(PAL_SPECIES[0]);
  const muts = (e.mutations || []).map(m => `<span class="trait alpha" title="${esc(MUTATION_BY_ID[m]?.desc || '')}">${esc(MUTATION_BY_ID[m]?.name || m)}</span>`).join('');
  return `<div class="egg-row"><span class="egg-ico">${icon('egg', pal.main, pal.accent)}</span><div><b>${sp ? esc(sp.name) : 'Mystery Pal'} Egg${e.generation ? ` · Gen ${e.generation}` : ''} · Lv.${e.level}${sp?.hybrid ? ' · Hybrid' : ''}</b>
      <small>${esc((e.parentNames || []).join(' + '))} · ${(e.elements || []).map(x => esc(ELEMENT_NAMES[x] || x)).join('/')} · ${(e.traits || []).map(t => esc(TRAIT_BY_ID[t]?.name || t)).join(', ') || 'No traits'}${e.eggMove ? ` · Egg move: ${esc(eggMoveName(e.eggMove))}` : ''}${e.facility && BREED_FACILITIES[e.facility] ? ` · ${esc(BREED_FACILITIES[e.facility].name)}` : ''}</small>
      ${muts ? `<div class="pal-jobs">${muts}</div>` : ''}</div>
      <button class="btn tiny ${ready ? 'primary' : 'ghost'}" data-action="hatch" data-arg="${baseId}|${e.id}" ${ready ? '' : 'disabled'}>${ready ? 'Hatch' : `Warming ${Math.ceil(left)}s`}</button></div>`;
}

function breedTab(ui: UI): string {
  const g = ui.game, state = g.state;
  const bases = state.bases;
  if (!bases.length) return `<div class="empty big"><div class="empty-ico">${icon('egg', '#e7c59a', '#f5a4c4', 'xbig')}</div><b>Breeding needs a base</b><p>Place a Palbox first. Then research a breeding technology in the TECH panel (T) and build a breeding facility and an incubator inside its territory.</p></div>`;
  let base = bases.find(b => b.id === ui.activeBaseId) || bases[0];
  ui.activeBaseId = base.id;
  const structs = [...g.structs.values()].filter(s => s.data.baseId === base.id);
  const facs = structs.filter(s => BREED_FACILITIES[s.data.type]).sort((a, b) => BREED_FACILITIES[b.data.type].tier - BREED_FACILITIES[a.data.type].tier);
  const incs = structs.filter(s => INCUBATOR_TYPES.includes(s.data.type));
  const boxPals = state.pals.filter(p => p.location === 'box');
  const wheatStock = base.stock.wheat || 0, wheatBag = state.inv.wheat || 0;
  const wheat = wheatStock + wheatBag;
  const breedMul = sBreedingMul(state);
  const tabs = bases.map(b => `<button class="chip ${b.id === base.id ? 'on' : ''}" data-action="base_select" data-arg="${b.id}">${esc(b.name)}</button>`).join('');
  const opt = (p: PalInstance, sel = false) => `<option value="${p.uid}" ${sel ? 'selected' : ''}>${esc(g.palDisplayName(p))} · Lv.${p.level} · ${esc(PAL_BY_ID[p.speciesId]?.name || '')}${PAL_BY_ID[p.speciesId]?.hybrid ? ` (Gen ${PAL_BY_ID[p.speciesId].generation || 1})` : ''}</option>`;
  const canBreedBase = incs.length > 0 && boxPals.length >= 2 && breedMul > 0;
  const facCards = facs.map(s => {
    const def = BREED_FACILITIES[s.data.type];
    const busy = !!(s.data.breedA && s.data.breedB && (s.data.breedEnd || 0) > state.worldTime);
    const left = Math.max(0, (s.data.breedEnd || 0) - state.worldTime);
    const pa = busy ? state.pals.find(p => p.uid === s.data.breedA) : null;
    const pb = busy ? state.pals.find(p => p.uid === s.data.breedB) : null;
    const secs = Math.max(0.1, def.seconds / Math.max(0.25, breedMul));
    const mutOdds = sMutationMul(state) * (1 + def.mutationBonus * 2);
    const span = Math.max(0.1, (s.data.breedEnd || 0) - (s.data.breedStart || 0));
    const body = busy
      ? `<div class="note small">Breeding <b>${esc(pa ? g.palDisplayName(pa) : '?')} × ${esc(pb ? g.palDisplayName(pb) : '?')}</b> · egg in <b>${Math.ceil(left)}s</b>${bar(clampPct(1 - left / span), 'cyan')}<small class="muted">${esc(s.data.status || '')}</small></div>`
      : boxPals.length < 2
        ? `<div class="note small">Store at least two Pals in the Palbox to assign parents.</div>`
        : `<div class="breed-form">
            <label class="select-wrap"><span>Parent A</span><select id="breed-a-${s.data.id}">${boxPals.map(p => opt(p)).join('')}</select></label>
            <label class="select-wrap"><span>Parent B</span><select id="breed-b-${s.data.id}">${boxPals.map((p, i) => opt(p, i === 1)).join('')}</select></label>
            <button class="btn primary" data-action="breed_fac_btn" data-arg="${s.data.id}" ${canBreedBase && wheat >= BREED_FOOD_COST ? '' : 'disabled'}>Breed here (${BREED_FOOD_COST} wheat)</button>
          </div>`;
    return `<div class="breed-fac">
      <div class="breed-fac-head"><b>${esc(def.name)}</b><span class="pill">Tier ${def.tier} · ${secs.toFixed(0)}s cycle · mutation odds ×${mutOdds.toFixed(2)}</span><small>${esc(def.desc)}</small></div>
      ${body}
    </div>`;
  }).join('');
  const allTypes = ['breeding_pen', 'breeding_facility', 'breeding_farm', 'genetics_lab', 'incubation_facility', 'mutation_chamber', 'elite_breeding_center'];
  const reqRow = `<div class="req-row">
      <span class="req ${facs.length ? 'ok' : 'miss'}">${icon('egg', '#e7c59a', '#f5a4c4', 'mini')} Breeding facility ${facs.length ? `${facs.length} built ✓` : 'missing'}</span>
      <span class="req ${incs.length ? 'ok' : 'miss'}">${icon('incubator', '#8adcf0', '#fff0b3', 'mini')} Incubator ${incs.length ? `${incs.length} built ✓` : 'missing'}</span>
      <span class="req ${boxPals.length >= 2 ? 'ok' : 'miss'}">${boxPals.length} / 2 Pals in Palbox</span>
      <span class="req ${wheat >= BREED_FOOD_COST ? 'ok' : 'miss'}">${costItemIcon('wheat')} Wheat ${wheat} / ${BREED_FOOD_COST} (base ${wheatStock}, bag ${wheatBag})</span>
      <span class="req ${breedMul > 0 ? 'ok' : 'miss'}">Breeding speed ×${breedMul.toFixed(2)}</span>
      <span class="req ${base.eggs.length < MAX_EGGS_PER_BASE ? 'ok' : 'miss'}">${base.eggs.length} / ${MAX_EGGS_PER_BASE} Eggs</span>
    </div>`;
  const eggs = base.eggs.length
    ? `<div class="egg-list">${base.eggs.map(e => eggRow(ui, base.id, e)).join('')}</div>`
    : `<div class="empty small">No eggs yet. Assign two Palbox Pals to a facility; after the breeding cycle an egg appears here and warms for ${sEggHatchSec(state).toFixed(0)}s (Egg Hatching Time setting).</div>`;
  const hybrids = Object.values(state.hybrids || {});
  const db = hybrids.length ? `<div class="hybrid-grid">${hybrids.slice().sort((a, b) => (b.generation || 0) - (a.generation || 0)).slice(0, 40).map(h => {
    const hp = palPalette(h);
    const par = (h.parentSpecies || []).map(idn => PAL_BY_ID[idn]?.name || '?').join(' + ');
    return `<button class="hybrid-card" data-action="paldex_open" data-arg="${esc(h.id)}" title="Open Paldex entry #${String(h.num).padStart(4, '0')} ${esc(h.name)}"><span class="pal-ico small">${palIcon(hp.main, hp.accent, '❖')}</span><div><b>#${String(h.num).padStart(4, '0')} ${esc(h.name)}</b><small>Gen ${h.generation || 1} · ${h.elements.map(x => esc(ELEMENT_NAMES[x] || x)).join('/')} · Mount: ${(h.mounts || []).join('/') || 'none'} · T${h.mountTier || 1}</small><small class="muted">${esc(par)}${h.mutations?.length ? ` · ${h.mutations.map(m => esc(MUTATION_BY_ID[m]?.name || m)).join(', ')}` : ''}</small></div></button>`;
  }).join('')}</div>` : `<div class="empty small">No hybrids discovered yet. Breed your first pair to start the hybrid database.</div>`;
  return `<div class="filter-row wrap">${tabs}</div>
    <div class="note"><b>How breeding works:</b> assign two Pals stored in the Palbox to a breeding facility with at least <b>${BREED_FOOD_COST} Wheat</b> (grown in Farm Plots; base storage is used first, then your bag). After the cycle the facility lays a physical egg in the base incubator. Hatch it when warm. Every egg is a new hybrid: it inherits body parts, elements, work abilities, mount types, stats and traits from both parents — and hybrids can breed again to make Generation 2, 3, 4… Higher-tier facilities, generation and the <b>Pal Mutation Chance</b> slider raise mutation odds.</div>
    <div class="filter-row wrap"><button class="btn small cyan" data-panel="paldex">Open Paldex Encyclopedia (X) · ${Object.keys(state.hybrids || {}).length} registered hybrid species</button></div>
    ${reqRow}
    <h4 class="sec-title">Breeding facilities at ${esc(base.name)} <small>Research them in TECH (T → Breeding). Placeable types: ${allTypes.map(t => BREED_FACILITIES[t]?.name || STRUCTURE_DEFS[t]?.name || t).join(', ')}.</small></h4>
    ${facCards || `<div class="empty small">No breeding facility built here yet. Open TECH (T) → Breeding, research Breeding Pen, then build a Basic Breeding Pen or Breeding Facility inside your Palbox territory.</div>`}
    <h4 class="sec-title">Eggs at ${esc(base.name)} <small>Eggs hatch in an incubator. Egg Hatching Time 0 = instant hatch.${incs.length ? '' : ' No incubator built yet.'}</small></h4>
    ${eggs}
    <h4 class="sec-title">Hybrid database <small>${hybrids.length} hybrid${hybrids.length === 1 ? '' : 's'} discovered · each has its own persistent identity saved in this world.</small></h4>
    ${db}`;
}

function palsPanel(ui: UI): string {
  const tabs: [string, string][] = [['box', 'Palbox'], ['base', 'Base'], ['breed', 'Breeding'], ['paldex', 'Paldex']];
  const tabBar = `<div class="tab-bar">${tabs.map(([k, l]) => `<button class="tab ${ui.palTab === k ? 'on' : ''}" data-action="pal_tab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (ui.palTab === 'base') body = baseTab(ui);
  else if (ui.palTab === 'breed') body = breedTab(ui);
  else if (ui.palTab === 'paldex') body = paldexPanel(ui);
  else body = palboxTab(ui);
  return tabBar + body;
}

// ---------------------------------------------------------------------------
// Gold, traders and resource mines (living-world expansion)
// ---------------------------------------------------------------------------
function goldBanner(ui: UI): string {
  const g = ui.game;
  return `<div class="gold-banner">${icon('core', '#ffd23c', '#fff3a8')}<div><b>${g.state.gold} Gold Coins</b><small>Earn gold by trading resources, bandit loot, dynamic events and dungeons. Your gold is saved with the world.</small></div></div>`;
}

function tradePanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const id = ui.activeTraderId || '';
  const t = st.traders[id];
  if (!t) return `<div class="empty">This trader has moved on.</div>`;
  const kind = t.kind as TraderKind;
  const def = TRADER_DEFS[kind] || TRADER_DEFS.general;
  const npc = g.npcs.find(n => n.traderId === id);
  const left = Math.max(0, Math.ceil(t.refreshAt - st.worldTime));
  const o = orderOf(g, id);
  const poiId = traderPoiId(id);
  const rInfo = poiId ? repInfo(repOf(g, poiId)) : null;
  const market = marketOf(st);
  const stockIds = Object.keys(t.stock).filter(k => ITEMS[k]);
  const stockRows = stockIds.map((item) => {
    const qty = t.stock[item] || 0;
    const price = g.tradePriceBuy(kind, item, id);
    const d = ITEMS[item]; if (!d) return '';
    const can = qty > 0 && st.gold >= price;
    return `<div class="trade-row ${qty > 0 ? '' : 'off'}">
      <span class="trade-ico">${icon(d.shape, d.c1, d.c2)}</span>
      <div class="trade-mid"><b>${esc(d.name)}</b><small>${esc(d.desc || '')}</small></div>
      <span class="trade-qty">${qty} left</span>
      <span class="trade-price">${price} <i class="coin-dot"></i></span>
      <button class="btn tiny ${can ? 'primary' : 'ghost'}" data-action="trade_buy" data-arg="${esc(id)}|${item}" ${can ? '' : 'disabled'}>Buy</button>
    </div>`;
  }).join('');
  const sellIds = Object.keys(st.inv).filter(item => (st.inv[item] || 0) > 0 && traderAccepts(kind, item))
    .sort((a, b) => itemValue(b) * (st.inv[b] || 0) - itemValue(a) * (st.inv[a] || 0));
  const sellRows = sellIds.map(item => {
    const d = ITEMS[item]; if (!d) return '';
    const have = st.inv[item] || 0;
    const price = g.tradePriceSell(kind, item, id);
    const can = t.gold >= price;
    return `<div class="trade-row">
      <span class="trade-ico">${icon(d.shape, d.c1, d.c2)}</span>
      <div class="trade-mid"><b>${esc(d.name)} ×${have}</b><small>Base value ${itemValue(item)} gold</small></div>
      <span class="trade-price">${price} <i class="coin-dot"></i></span>
      <button class="btn tiny ${can ? 'gold' : 'ghost'}" data-action="trade_sell" data-arg="${esc(id)}|${item}|1" ${can ? '' : 'disabled'}>Sell 1</button>
      <button class="btn tiny ${can ? 'primary' : 'ghost'}" data-action="trade_sell" data-arg="${esc(id)}|${item}|all" ${can ? '' : 'disabled'}>Sell all</button>
    </div>`;
  }).join('');
  const oAnyLog = !!o && o.item === 'oak_log';
  const oHave = o ? (oAnyLog ? countLogs(st.inv) : (st.inv[o.item] || 0)) : 0;
  const oName = o ? (oAnyLog ? 'Any Log (oak, pine, birch, jungle, dark or ancient)' : itemName(o.item)) : '';
  const orderHtml = o ? `<div class="order-card ${o.done ? 'done' : ''}">
      <span class="trade-ico">${ITEMS[o.item] ? icon(ITEMS[o.item].shape, ITEMS[o.item].c1, ITEMS[o.item].c2) : icon('cube', '#9aa5b1', '#d5dde5')}</span>
      <div class="trade-mid"><b>Special order: ${o.count} × ${esc(oName)}</b><small>Bonus: ${o.gold} gold, ${o.xp} XP${poiId ? `, +${o.rep} village reputation` : ''} · refreshes with trader stock (${left}s)</small><span class="muted small">You have ${oHave} / ${o.count}</span></div>
      <button class="btn tiny ${!o.done && oHave >= o.count ? 'gold' : 'ghost'}" data-action="deliver_order" data-arg="${esc(id)}" ${o.done || oHave < o.count ? 'disabled' : ''}>${o.done ? 'Delivered ✓' : 'Deliver'}</button>
    </div>` : '';
  const repLine = rInfo ? `<div class="trade-rep"><span class="pill" style="color:${rInfo.color}">Village rank: ${esc(rInfo.name)} · ${repOf(g, poiId!)} rep</span><small>Your prices in this village: buy ×${repBuyMul(rInfo.tier).toFixed(2)} · sell ×${repSellMul(rInfo.tier).toFixed(2)}${rInfo.next !== null ? ` · next rank at ${rInfo.next} rep` : ' · max rank'}${rInfo.tier >= 2 ? ' · extra stock unlocked' : ''}</small></div>` : '';
  const marketLine = market ? `<div class="market-note">Market shift · ${esc(market.label)} · ${Math.max(0, Math.ceil(market.until - st.worldTime))}s left</div>` : '';
  return `${goldBanner(ui)}
    <div class="trade-head">
      <div><b>${esc(npc?.name || def.title)}</b> <span class="pill">${esc(def.title)}</span><small>${esc(def.blurb)}</small></div>
      <div class="trade-purse" title="Stock, trader gold and the special order refresh in ${left} seconds"><span>Trader gold</span><b>${t.gold}</b><span>Restock in ${left}s</span></div>
    </div>
    ${repLine}${marketLine}
    ${orderHtml}
    <h4 class="sec-title">Buy from ${esc(def.title)} <small>Prices rise with rarity. Village rank lowers buy prices, market shifts change them for a limited time, and blueprints are learned when bought.</small></h4>
    <div class="trade-list">${stockRows || '<div class="empty small">No stock.</div>'}</div>
    <h4 class="sec-title">Sell to ${esc(def.title)} <small>Only goods this merchant buys are listed. Bulk sales are limited by the trader's gold.</small></h4>
    <div class="trade-list">${sellRows || '<div class="empty small">You have nothing this trader wants. Gather logs, ores, creature materials or crafted goods and come back.</div>'}</div>`;
}

function minePanel(ui: UI): string {
  const g = ui.game;
  const id = ui.activeMineId || '';
  const rep = g.mineReport(id);
  if (!rep) return `<div class="empty">This mine is no longer here.</div>`;
  const workersHtml = rep.workers.length
    ? rep.workers.map(w => `<div class="worker-row"><span class="el" style="--el:${ELEMENT_COLORS[w.element as keyof typeof ELEMENT_COLORS] || '#9fb4c4'}">${esc(ELEMENT_NAMES[w.element as keyof typeof ELEMENT_NAMES] || w.element)}</span><div><b>${esc(w.name)}</b><small>${esc(w.state)}</small></div><button class="btn tiny" data-action="unassign_mine" data-arg="${w.uid}">Unassign</button></div>`).join('')
    : `<div class="empty small">No Pals assigned yet. Pick a base Pal below to put it to work here.</div>`;
  const idleHtml = rep.idlePals.slice(0, 10).map(p => `<button class="chip" data-action="assign_mine" data-arg="${p.uid}|${id}">${esc(p.name)} Lv.${p.level} · Assign</button>`).join('');
  const canUp = rep.level < rep.maxLevel;
  const nextCap = mineWorkerCap(rep.level + 1);
  return `<div class="mine-hero">
      <div><b>${esc(rep.name)}</b> <span class="pill">Upgrade level ${rep.level}/${rep.maxLevel}</span><small>Base: ${esc(rep.baseName || '—')} · Built inside Palbox territory</small></div>
      <div class="mine-stats">
        <div><span>Resource type</span><b>${esc(rep.outputName)}</b></div>
        <div><span>Deposit richness</span><b>${esc(rep.deposit)} · ${rep.richness.toFixed(2)}×</b></div>
        <div><span>Remaining capacity</span><b>${rep.remaining}</b></div>
        <div><span>Extraction speed</span><b>${rep.exhausted ? 'Depleted' : rep.perMin > 0 ? 'Active' : 'Waiting'}</b></div>
        <div><span>Production per minute</span><b>${rep.perMin} / min</b></div>
        <div><span>Storage</span><b>${rep.stored} / ${rep.storageCap}</b></div>
        <div><span>Assigned Pals / required</span><b>${rep.assigned} / ${rep.workerCap} worker slots</b></div>
        <div><span>Resource delivery status</span><b>${esc(rep.delivery)}</b></div>
        <div><span>Haul tracks / warehouse haulers</span><b>${rep.tracks}/2 tracks · ${rep.haulers} haulers · ×${rep.trackBonus.toFixed(2)} speed</b></div>
        <div><span>Season ore output</span><b>${esc(rep.seasonName)} ×${rep.seasonOre}</b></div>
      </div>
    </div>
    ${canUp ? `<div class="upgrade-box"><div><b>Upgrade to Level ${rep.level + 1}</b><small>+35% extraction speed · worker cap ${rep.workerCap} → ${nextCap} · +30 storage capacity</small></div><div class="cost-row">${costChips(rep.upgradeCost, g.state.inv, true)}</div><button class="btn small ${rep.canUpgrade ? 'primary' : 'ghost'}" data-action="upgrade_mine" data-arg="${id}" ${rep.canUpgrade ? '' : 'disabled'}>${rep.canUpgrade ? 'Upgrade Mine' : 'Missing materials'}</button></div>` : `<div class="upgrade-box maxed"><b>Maximum upgrade level reached</b><small>This extraction facility is fully upgraded.</small></div>`}
    <div class="note">Earth Pals mine faster (+50%). Fire Pals can smelt ore into ingots while mining (but work 15% slower in rain). Electric Pals boost extraction (+25%) and a powered generator adds +20%. Handiwork and Transport Pals speed up work and delivery. Dark Pals uncover extra secondary materials. Output fills the mine storage until you withdraw it or upgrade.<br><b>Haul logistics:</b> each Haul Cart Track within 7 blocks of this mine adds +50 storage and +25% speed (max 2). Pals working at a Warehouse (Transporting) each add +50 storage and +8% speed (max 4). <b>Pal skills:</b> each work-skill level adds +12% speed; the Deep Miner trait adds +25%; the Prospector egg move adds +20% output and extra secondary ore. <b>Season:</b> ore output is ×${rep.seasonOre} in ${esc(rep.seasonName)}; in spring, depleted deposits slowly refill.</div>
    <h4 class="sec-title">Assigned Pals <small>Workers walk to the mine and animate while extracting.</small></h4>
    <div class="worker-list">${workersHtml}</div>
    <h4 class="sec-title">Assign a base Pal <small>${rep.assigned >= rep.workerCap ? 'Mine is full — upgrade for more worker slots.' : 'Earth, Fire, Electric, Water, Dark or mining / lumbering / handiwork Pals can work here.'}</small></h4>
    <div class="filter-row wrap">${idleHtml || '<span class="muted small">No free Pals in this base. Deploy Pals from the Palbox tab first.</span>'}</div>`;
}

// ---------------------------------------------------------------------------
// Inventory, pause, settings, help
// ---------------------------------------------------------------------------
const BAG_FILTERS: [string, string][] = [['all', 'All'], ['gear', 'Gear'], ['food', 'Food'], ['blocks', 'Blocks'], ['materials', 'Materials'], ['other', 'Other']];
const BAG_SORTS: [string, string][] = [['type', 'Type'], ['name', 'Name'], ['value', 'Value'], ['custom', 'Custom']];
const BAG_ORDER: Record<string, number> = { tool: 0, weapon: 1, armor: 2, food: 3, sphere: 4, block: 5, resource: 6, misc: 7 };

function bagFilterOk(d: ItemDef, filter: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'gear') return d.category === 'tool' || d.category === 'weapon' || d.category === 'armor';
  if (filter === 'food') return d.category === 'food';
  if (filter === 'blocks') return d.category === 'block';
  if (filter === 'materials') return d.category === 'resource';
  return d.category === 'sphere' || d.category === 'misc';
}

/** Bag item ids after search, filter and sort. */
function bagIds(ui: UI): string[] {
  const g = ui.game, inv = g.state.inv;
  const q = ui.bagSearch.trim().toLowerCase();
  const ids = Object.keys(inv).filter(id => (inv[id] || 0) > 0 && ITEMS[id] && bagFilterOk(ITEMS[id], ui.bagFilter) && (!q || ITEMS[id].name.toLowerCase().includes(q)));
  if (ui.bagSort === 'custom') {
    const ord = g.state.bagOrder || [];
    ids.sort((a, b) => {
      const ia = ord.indexOf(a), ib = ord.indexOf(b);
      return (ia < 0 ? 99999 : ia) - (ib < 0 ? 99999 : ib) || ITEMS[a].name.localeCompare(ITEMS[b].name);
    });
  } else if (ui.bagSort === 'name') ids.sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
  else if (ui.bagSort === 'value') ids.sort((a, b) => itemValue(b) * (inv[b] || 0) - itemValue(a) * (inv[a] || 0) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  else ids.sort((a, b) => (BAG_ORDER[ITEMS[a].category] ?? 9) - (BAG_ORDER[ITEMS[b].category] ?? 9) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  return ids;
}

function nearRepairStation(ui: UI): boolean { return g_stationNear(ui, 'anvil') || g_stationNear(ui, 'workbench'); }
function nearChest(ui: UI): boolean {
  const g = ui.game, p = g.state.player;
  for (const s of g.structs.values()) if (isStorageChestType(s.data.type) && Math.hypot(s.data.x - p.x, s.data.z - p.z) <= 6.5) return true;
  return false;
}
function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}

function bagPanel(ui: UI): string {
  const g = ui.game, st = g.state, inv = st.inv;
  const ids = bagIds(ui);
  const slots = bagSlotsTotal(st);
  const tierIdx = Math.max(0, Math.min(2, (st.bagTier || 1) - 1));
  const pages = Math.max(1, Math.ceil(ids.length / slots));
  const page = Math.max(0, Math.min(ui.bagPage, pages - 1));
  ui.bagPage = page;
  if (ui.bagSel && ((inv[ui.bagSel] || 0) <= 0 || !ITEMS[ui.bagSel])) ui.bagSel = null;
  const shown = ids.slice(page * slots, page * slots + slots);
  const totalItems = Object.values(inv).reduce((a, n) => a + (n > 0 ? n : 0), 0);
  const totalKinds = Object.keys(inv).filter(id => (inv[id] || 0) > 0).length;
  const cells = Array.from({ length: slots }, (_, i) => {
    const id = shown[i];
    const def = id ? ITEMS[id] : null;
    if (!id || !def) {
      return `<button class="bag-slot empty" data-action="bag_slot" data-arg="" aria-label="Empty bag slot ${i + 1}">
        <span class="bag-num">${i + 1}</span><span class="bag-plus">+</span><span class="bag-name">Empty</span></button>`;
    }
    const n = inv[id] || 0;
    const dur = def.tool ? g.durabilityOf(id) : 0;
    const durPct = def.tool ? (dur / def.tool.durability) * 100 : 0;
    const rar = itemRarity(id);
    const isNew = st.newItems.includes(id);
    return `<button class="bag-slot r${rar} ${ui.bagSel === id ? 'sel' : ''}" data-action="bag_slot" data-arg="${id}" data-drag-item="${id}" data-drop-bag="${id}" draggable="true" title="${esc(def.name)} ×${n} · drag to hotbar or another slot" style="--rar:${RARITY_COLORS[rar]}">
      <i class="bag-rar"></i>
      <span class="bag-num">${page * slots + i + 1}</span>
      <span class="bag-count">${n}</span>
      ${isNew ? '<span class="bag-new">NEW</span>' : ''}
      <span class="bag-ico">${icon(def.shape, def.c1, def.c2)}</span>
      <span class="bag-name">${esc(def.name)}</span>
      ${def.tool ? bar(durPct, durPct < 25 ? 'red' : '') : ''}
    </button>`;
  }).join('');

  const selId = ui.bagSel && (inv[ui.bagSel] || 0) > 0 && ITEMS[ui.bagSel] ? ui.bagSel : null;
  let detail = `<div class="bag-detail empty"><b>Click a slot to see the item</b><small>Each item kind takes one slot. This bag shows ${slots} slots per page; drag slots to the hotbar, use the arrows to page, or upgrade the bag for more slots.</small></div>`;
  if (selId) {
    const def = ITEMS[selId];
    const n = inv[selId] || 0;
    const dur = def.tool ? g.durabilityOf(selId) : 0;
    const durPct = def.tool ? Math.max(0, Math.min(100, (dur / def.tool.durability) * 100)) : 0;
    const inHotbar = st.hotbar.includes(selId);
    const rar = itemRarity(selId);
    const sub = `${CAT_LABEL[def.category] || def.category} · ×${n} in bag${def.stack ? ` · stack max ${def.stack}` : ''}${def.tool ? ` · durability ${dur}/${def.tool.durability}` : ''}${def.armor ? ` · armor ${def.armor}` : ''}${def.food ? ` · +${def.food.hunger} food${def.food.heal ? `, +${def.food.heal} HP` : ''}` : ''}`;
    const useBtn = (def.food || def.armor) ? `<button class="btn tiny gold" data-action="use" data-arg="${selId}">${def.food ? 'Eat' : 'Equip'}</button>` : '';

    // compare with what is equipped / on the hotbar
    let compare = '';
    if (def.armor) {
      const eqId = st.equipment.armor; const eqDef = eqId ? ITEMS[eqId] : null;
      if (eqDef && eqId !== selId) {
        const diff = (def.armor || 0) - (eqDef.armor || 0);
        compare = `Compared with equipped ${eqDef.name}: armor ${diff >= 0 ? '+' : ''}${diff}`;
      } else if (!eqDef) compare = `No armor equipped. Equipping gives ${def.armor} armor.`;
    } else if (def.tool) {
      const curId = st.hotbar.find(h => !!h && h !== selId && ITEMS[h]?.tool?.kind === def.tool!.kind) || null;
      const curDef = curId ? ITEMS[curId] : null;
      if (curDef?.tool) {
        const c = curDef.tool, m = def.tool;
        const parts: string[] = [];
        if (m.damage !== c.damage) parts.push(`damage ${m.damage - c.damage >= 0 ? '+' : ''}${m.damage - c.damage}`);
        if (m.speed !== c.speed) parts.push(`speed ${m.speed - c.speed >= 0 ? '+' : ''}${(m.speed - c.speed).toFixed(1)}`);
        if (m.tier !== c.tier) parts.push(`tier ${m.tier - c.tier >= 0 ? '+' : ''}${m.tier - c.tier}`);
        if (m.durability !== c.durability) parts.push(`durability ${m.durability - c.durability >= 0 ? '+' : ''}${m.durability - c.durability}`);
        if (parts.length) compare = `Compared with hotbar ${curDef.name}: ${parts.join(', ')}`;
      }
    }

    // recipes that use this item
    const used = RECIPES.filter(r => r.cost.some(c => c.item === selId || ((c.item === 'anywood' || c.item === 'wood') && isLogItem(selId))));
    const usedHtml = used.length
      ? `<div class="bag-used">${used.slice(0, 8).map(r => {
        const out = ITEMS[r.out.item]; if (!out) return '';
        const c = r.cost.find(x => x.item === selId || ((x.item === 'anywood' || x.item === 'wood') && isLogItem(selId)));
        return `<button class="used-chip" data-action="bag_slot" data-arg="${r.out.item}" title="Used in ${esc(STATION_NAME[r.station] || r.station)}" ${(inv[r.out.item] || 0) <= 0 ? 'disabled' : ''}>${icon(out.shape, out.c1, out.c2, 'mini')}<span>${esc(out.name)}${c ? ` ×${c.count}` : ''}</span></button>`;
      }).join('')}${used.length > 8 ? `<span class="muted small">+${used.length - 8} more recipes</span>` : ''}</div>`
      : '<div class="muted small">Not used in any recipe.</div>';

    // repair box for damaged tools
    let repairHtml = '';
    if (def.tool) {
      const rcost = repairCostFor(selId) || [];
      const nearOk = nearRepairStation(ui);
      const costOk = parseCost(rcost, inv).ok;
      const damaged = dur < def.tool.durability;
      repairHtml = `<div class="bag-extra"><b>Repair</b><small>${damaged ? `${dur}/${def.tool.durability} durability` : 'Full durability ✓'} · ${nearOk ? 'Anvil/Workbench nearby ✓' : 'Stand near an Anvil or Workbench'}</small><div class="cost-row">${costChips(rcost, inv, true)}</div><button class="btn tiny ${damaged && nearOk && costOk ? 'gold' : 'ghost'}" data-action="repair" data-arg="${selId}" ${damaged && nearOk && costOk ? '' : 'disabled'}>Repair</button></div>`;
    }

    // tool progression: next tier compare, upgrade in place, and salvage for half the materials
    let toolExtra = '';
    if (def.tool) {
      const m = def.tool;
      const nextId = nextToolId(selId);
      const nextDef = nextId ? ITEMS[nextId] : null;
      const nextCompare = nextDef?.tool
        ? `<small class="bag-compare">Next ${esc(nextDef.name)}: ${esc(toolStatLine(nextDef.tool))} (DMG ${nextDef.tool.damage - m.damage >= 0 ? '+' : ''}${nextDef.tool.damage - m.damage}, DUR ${nextDef.tool.durability - m.durability >= 0 ? '+' : ''}${nextDef.tool.durability - m.durability})</small>`
        : '<small class="bag-compare">Top tier for this tool kind.</small>';
      let upBox = '';
      if (nextId && nextDef?.tool) {
        const r = RECIPES.find(x => x.out.item === nextId);
        const ucost = toolUpgradeCost(selId) || [];
        const lock = r ? recipeTechLock(st, r.id) : null;
        const nearOk = !!r && (r.station === 'hand' || g_stationNear(ui, r.station));
        const costOk = parseCost(ucost, inv).ok;
        const owned = (inv[nextId] || 0) > 0;
        const why = owned ? `You already own a ${nextDef.name}` : lock ? `Research ${lock.name} first` : !nearOk ? `Needs a ${STATION_NAME[r!.station]} nearby` : !costOk ? 'Missing materials' : 'Reuses this tool in place, keeps its hotbar slot and refills durability';
        const ok = !owned && !lock && nearOk && costOk;
        upBox = `<div class="bag-extra"><b>Upgrade to ${esc(nextDef.name)}</b><small>${esc(why)}</small><div class="cost-row">${costChips(ucost, inv, true)}</div><button class="btn tiny ${ok ? 'gold' : 'ghost'}" data-action="tool_upgrade" data-arg="${selId}" ${ok ? '' : 'disabled'}>Upgrade in place</button></div>`;
      }
      const refund = toolSalvageItems(selId);
      const refundTxt = refund.map(c => `${c.count} ${esc(itemName(c.item))}`).join(', ');
      const asking = ui.salvagePending === selId;
      const salvageBox = `<div class="bag-extra danger"><b>Salvage tool</b><small>Break this tool into half of its recipe materials${refundTxt ? `: ${refundTxt}` : ''}.</small>${asking
        ? `<div class="bag-split danger"><b>Salvage ${esc(def.name)}?</b><small class="muted">This destroys the tool. You get ${refundTxt}.</small><button class="btn tiny danger" data-action="salvage_confirm">Yes, salvage</button><button class="btn tiny ghost" data-action="salvage_cancel">Cancel</button></div>`
        : `<button class="btn tiny danger" data-action="salvage_ask" data-arg="${selId}" ${refund.length ? '' : 'disabled'}>Salvage…</button>`}</div>`;
      toolExtra = `<div class="tool-extra">${nextCompare}${upBox}${salvageBox}</div>`;
    }

    // split / drop and trash confirm rows
    let splitHtml = '';
    if (ui.trashPending === selId) {
      const q = Math.max(1, Math.min(n, ui.trashQty || n));
      splitHtml = `<div class="bag-split danger"><b>Discard ${q} ${esc(def.name)} permanently?</b><small class="muted">This cannot be undone.</small><button class="btn tiny danger" data-action="trash_confirm">Yes, discard ${q}</button><button class="btn tiny ghost" data-action="trash_cancel">Cancel</button></div>`;
    } else if (ui.splitId === selId) {
      splitHtml = `<div class="bag-split"><label>Amount <input id="split-qty" type="number" min="1" max="${n}" value="${Math.max(1, Math.min(n, ui.splitQty))}" /></label><button class="btn tiny cyan" data-action="split_drop">Drop on ground</button><button class="btn tiny danger" data-action="split_trash_ask">Discard…</button><button class="btn tiny ghost" data-action="split_close">Cancel</button><small class="muted">Pick 1 to ${n}. Dropped items become a loot bag that you can pick up again.</small></div>`;
    }

    const chestBtn = nearChest(ui) ? `<button class="btn tiny cyan" data-action="bag_deposit" data-arg="${selId}">Store stack in chest</button>` : '';
    detail = `<div class="bag-detail">
      <span class="bag-detail-ico r${rar}" style="--rar:${RARITY_COLORS[rar]}">${icon(def.shape, def.c1, def.c2)}</span>
      <div class="bag-detail-mid">
        <b>${esc(def.name)} <span class="pill">${n} in bag</span> <span class="pill" style="color:${RARITY_COLORS[rar]}">${RARITY_NAMES[rar]}</span></b>
        <small>${esc(sub)}</small>
        <p>${esc(def.desc || 'No description.')}</p>
        ${compare ? `<small class="bag-compare">${esc(compare)}</small>` : ''}
        ${def.tool ? bar(durPct, durPct < 25 ? 'red' : '') : ''}
        <div class="bag-used-wrap"><small class="muted">Used in</small>${usedHtml}</div>
      </div>
      <div class="bag-actions">
        <button class="btn tiny ${inHotbar ? 'ghost' : 'cyan'}" data-action="select" data-arg="${selId}">${inHotbar ? 'On hotbar · Select' : 'Add to hotbar'}</button>
        ${useBtn}
        <button class="btn tiny" data-action="split_ask" data-arg="${selId}">Split / Drop</button>
        ${chestBtn}
        <button class="btn tiny danger" data-action="trash_ask" data-arg="${selId}">Trash</button>
      </div>
      ${repairHtml}${toolExtra}${splitHtml}
    </div>`;
  }

  const pager = pages > 1 ? `<div class="bag-pager">
      <button class="btn tiny" data-action="bag_page" data-arg="-1" ${page <= 0 ? 'disabled' : ''}>◀ Prev</button>
      <span>Page ${page + 1} of ${pages}</span>
      <button class="btn tiny" data-action="bag_page" data-arg="1" ${page >= pages - 1 ? 'disabled' : ''}>Next ▶</button>
    </div>` : '';

  const tools = `<div class="bag-tools">
      <input id="bag-search" class="search" type="search" placeholder="Search items…" value="${esc(ui.bagSearch)}" autocomplete="off" />
      <div class="filter-row wrap">${BAG_FILTERS.map(([k, l]) => `<button class="chip ${ui.bagFilter === k ? 'on' : ''}" data-action="bag_filter" data-arg="${k}">${l}</button>`).join('')}</div>
      <div class="filter-row wrap bag-sort"><span class="muted small">Sort</span>${BAG_SORTS.map(([k, l]) => `<button class="chip ${ui.bagSort === k ? 'on' : ''}" data-action="bag_sort" data-arg="${k}">${l}</button>`).join('')}</div>
    </div>`;

  const curTier = bagTierDef(st.bagTier || 1);
  const nextTier = BAG_TIERS.find(t => t.tier === curTier.tier + 1);
  let upgradeHtml = '';
  if (nextTier) {
    const ok = parseCost(nextTier.cost, inv).ok;
    upgradeHtml = `<div class="bag-upgrade"><div><b>Upgrade bag: ${esc(nextTier.name)}</b><small>${slots} → ${nextTier.slots + Math.max(0, Math.floor(st.bagBonus || 0))} slots per page · keeps every item</small></div><div class="cost-row">${costChips(nextTier.cost, inv, true)}</div><button class="btn tiny ${ok ? 'gold' : 'ghost'}" data-action="bag_upgrade" ${ok ? '' : 'disabled'}>${ok ? 'Upgrade bag' : 'Missing materials'}</button></div>`;
  } else upgradeHtml = `<div class="bag-upgrade maxed"><b>${esc(curTier.name)} · ${slots} slots per page — maximum tier</b><small>Every item kind stays in your bag; extra kinds page over automatically.</small></div>`;

  const log = ui.lootLog.slice(-9).reverse();
  const logHtml = `<div class="loot-log-wrap"><div class="loot-log-head"><h4 class="sec-title">Recent loot <small>${RARITY_NAMES.map((n, i) => `<span style="color:${RARITY_COLORS[i]}">${n}</span>`).join(' · ')}</small></h4>${log.length ? '<button class="btn tiny ghost" data-action="log_clear">Clear</button>' : ''}</div><div class="loot-log">${log.length ? log.map(e => `<span class="loot-log-row" style="color:${RARITY_COLORS[e.rarity] || '#dbeefb'}">${esc(e.text)}</span>`).join('') : '<span class="muted small">No loot yet. Search a cache, defeat enemies or collect a loot bag.</span>'}</div></div>`;

  const noMatch = !ids.length && (ui.bagSearch.trim() || ui.bagFilter !== 'all');
  return `<div class="stat-strip"><span><b>${shown.length}/${slots}</b> slots filled on this page</span><span><b>${noMatch ? `${ids.length}/${totalKinds}` : totalKinds}</b> item kinds${noMatch ? ' shown' : ''}</span><span><b>${totalItems}</b> items in bag</span><span><b>${esc(curTier.name)}</b> ${slots} slots · page ${page + 1}/${pages}</span></div>
    ${tools}
    ${noMatch ? `<div class="empty small">No items match your search or filter.</div>` : ''}
    <div class="bag-grid t${tierIdx + 1}" role="group" aria-label="Inventory bag, ${slots} slots per page">${cells}</div>
    ${pager}
    ${detail}
    ${upgradeHtml}
    <div class="trash-drop" data-drop-trash><span>Drag an item here to discard it</span></div>
    ${logHtml}`;
}

function lootPanel(ui: UI): string {
  const g = ui.game, st = g.state, src = ui.lootSource, id = ui.activeLootId || '';
  let items: Record<string, number> | null = null; let title = ''; let sub = '';
  if (src === 'cache') {
    const s = st.structures.find(x => x.id === id);
    if (s) { items = s.loot || {}; title = `Cache · Tier ${s.tier || 1}`; sub = 'Take what fits. Items you leave stay in the cache until you take them or free a stack.'; }
  } else {
    const b = st.groundLoot.find(x => x.id === id);
    if (b) { items = b.items; title = b.death ? 'Death Bag' : 'Loot Bag'; sub = b.death ? `Hard mode death bag · fades in ${fmtTime((b.expireAt || 0) - st.worldTime)} · walk over it or take items here.` : 'Items that did not fit earlier. Walk over the bag or take them here.'; }
  }
  const ids = items ? Object.keys(items).filter(k => (items![k] || 0) > 0 && ITEMS[k]) : [];
  if (!items || !ids.length) return `<div class="empty big"><b>This ${src === 'cache' ? 'cache' : 'loot bag'} is empty.</b><p>Nothing left to take here.</p><button class="btn small ghost" data-ui-close>Close</button></div>`;
  ids.sort((a, b) => itemRarity(b) - itemRarity(a) || itemValue(b) * items![b] - itemValue(a) * items![a]);
  const rows = ids.map(k => {
    const d = ITEMS[k], n = items![k], r = itemRarity(k), have = st.inv[k] || 0;
    const space = Math.max(0, d.stack - have);
    const full = space <= 0;
    return `<div class="loot-row" style="--rar:${RARITY_COLORS[r]}">
      <span class="loot-ico">${icon(d.shape, d.c1, d.c2)}</span>
      <div class="loot-mid"><b>${esc(d.name)} <i style="color:${RARITY_COLORS[r]}">${RARITY_NAMES[r]}</i></b><small>You have ${have} / ${d.stack}${full ? ' · stack full' : ''}</small></div>
      <span class="loot-count">×${n}</span>
      <button class="btn tiny ${full ? 'ghost' : 'primary'}" data-action="loot_take" data-arg="${id}|${k}" ${full ? 'disabled' : ''}>Take</button>
    </div>`;
  }).join('');
  return `<div class="loot-hero"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><button class="btn small gold" data-action="loot_take_all" data-arg="${id}">Take all that fits</button></div>
    <div class="loot-list">${rows}</div>`;
}

function chestPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const s = st.structures.find(x => x.id === ui.activeChestId && isStorageChestType(x.type));
  if (!s) return `<div class="empty">This chest is gone.</div>`;
  s.stock ||= {};
  const stock = Object.entries(s.stock).filter(([k, n]) => n > 0 && ITEMS[k]).sort((a, b) => itemRarity(b[0]) - itemRarity(a[0]) || b[1] - a[1]);
  const bagIdsSorted = Object.keys(st.inv).filter(k => (st.inv[k] || 0) > 0 && ITEMS[k]).sort((a, b) => (BAG_ORDER[ITEMS[a].category] ?? 9) - (BAG_ORDER[ITEMS[b].category] ?? 9) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  const chestTotal = stock.reduce((a, [, n]) => a + n, 0);
  const stackCount = stock.reduce((a, [k, n]) => a + Math.ceil(n / Math.max(1, ITEMS[k]?.stack || 1)), 0);
  const takeRows = stock.length ? stock.map(([k, n]) => {
    const d = ITEMS[k], r = itemRarity(k), space = Math.max(0, d.stack - (st.inv[k] || 0));
    return `<div class="loot-row" style="--rar:${RARITY_COLORS[r]}"><span class="loot-ico">${icon(d.shape, d.c1, d.c2)}</span><div class="loot-mid"><b>${esc(d.name)}</b><small>${space > 0 ? `Take up to ${Math.min(space, n)}` : 'Bag stack full'}</small></div><span class="loot-count">×${n}</span><button class="btn tiny ${space > 0 ? 'primary' : 'ghost'}" data-action="chest_take" data-arg="${s.id}|${k}" ${space > 0 ? '' : 'disabled'}>Take</button></div>`;
  }).join('') : '<div class="empty small">The chest is empty. Store items from your bag below.</div>';
  const storeRows = bagIdsSorted.length ? bagIdsSorted.map(k => {
    const d = ITEMS[k], n = st.inv[k] || 0;
    return `<div class="loot-row"><span class="loot-ico">${icon(d.shape, d.c1, d.c2)}</span><div class="loot-mid"><b>${esc(d.name)} ×${n}</b><small>${CAT_LABEL[d.category] || d.category}</small></div><button class="btn tiny" data-action="chest_store" data-arg="${s.id}|${k}|all">Store stack</button></div>`;
  }).join('') : '<div class="empty small">Your bag is empty.</div>';
  return `<div class="loot-hero"><div><b>${esc(STRUCTURE_DEFS[s.type]?.name || 'Storage Chest')}</b><small>${stackCount} stacks · ${chestTotal} items stored. Press E on the chest to open it. If the chest breaks, its contents drop as a loot bag.</small></div><div class="bag-actions"><button class="btn small gold" data-action="chest_take_all" data-arg="${s.id}" ${stock.length ? '' : 'disabled'}>Take all</button><button class="btn small cyan" data-action="chest_store_materials" data-arg="${s.id}">Store all materials</button></div></div>
    <h4 class="sec-title">In the chest <small>Take up to your stack limit; extra items stay in the chest.</small></h4>
    <div class="loot-list">${takeRows}</div>
    <h4 class="sec-title">Your bag <small>Store a whole stack per click, or store every resource and block at once.</small></h4>
    <div class="loot-list">${storeRows}</div>`;
}

function inventoryPanel(ui: UI): string {
  const tabs: [string, string][] = [['items', 'Pack'], ['craft', 'Crafting']];
  const tabBar = `<div class="tab-bar">${tabs.map(([k, l]) => `<button class="tab ${ui.invTab === k ? 'on' : ''}" data-action="inv_tab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  return tabBar + goldBanner(ui) + (ui.invTab === 'craft' ? craftTab(ui) : itemsTab(ui));
}

function villagePanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const v = villageReport(g, ui.activeVillageId || '');
  if (!v) return `<div class="empty">This village is no longer available.</div>`;
  const q = v.quest;
  const pct = Math.max(0, Math.min(100, v.pct));
  const repHeader = `<div class="village-hero">
      <div class="village-top"><div><h3>${esc(v.name)} <span class="pill" style="color:${v.tierColor}">${esc(v.tierName)} · ${v.rep} / ${REP_MAX} rep</span></h3><small>${v.next !== null ? `Next rank at ${v.next} reputation` : 'Maximum reputation reached'} · Trade prices here: buy ×${v.buyMul.toFixed(2)}, sell ×${v.sellMul.toFixed(2)}</small></div></div>
      ${bar(pct, 'cyan')}
      ${v.market ? `<div class="market-note">Market shift · ${esc(v.market)}</div>` : ''}
    </div>`;
  const perk = (ok: boolean, name: string, desc: string) => `<div class="perk ${ok ? 'ok' : 'miss'}"><b>${ok ? '✓' : '🔒'} ${esc(name)}</b><small>${esc(desc)}</small></div>`;
  const perks = `<div class="perk-grid">
      ${perk(true, 'Trade rank', `Current prices: buy ×${v.buyMul.toFixed(2)}, sell ×${v.sellMul.toFixed(2)}. Known: sell +5%. Trusted: buy −5%, sell +10%. Hero: buy −12%, sell +15%.`)}
      ${perk(v.perkGuard, 'Hire a base guard', `Known (20 rep) · ${v.guardCost} gold for ${v.guardDays} days: a guard defends your nearest base day and night.`)}
      ${perk(v.perkSleep, 'Rest until dawn', 'Trusted (50 rep): rest at the inn to wake at 06:00 with health, stamina and food restored.')}
      ${perk(v.perkPlot, 'Buy a village plot', `Trusted (50 rep) · ${v.plotCost} gold: founds a new Palbox base site beside the village.`)}
      ${perk(v.tier >= 2, 'Extra trader stock', v.tier >= 2 ? 'Unlocked: this village traders now sell extra rare goods.' : 'Unlocks at Trusted (50 rep): village traders add rare goods to their stock.')}
    </div>`;
  let questHtml = `<div class="empty small">No quest right now. Wait a moment and talk to a villager again.</div>`;
  if (q) {
    const progTxt = q.kind === 'gather' ? `${v.questProgress} / ${q.count} collected`
      : q.kind === 'clear_camp' ? (v.questProgress >= 1 ? 'Bandit camp cleared' : 'Bandit camp not cleared yet')
      : (v.questProgress >= 1 ? 'Lost Pal captured' : 'Lost Pal not found yet');
    const btn = q.status === 'offered'
      ? `<button class="btn small primary" data-action="quest_accept" data-arg="${esc(v.id)}">Accept Quest</button>`
      : v.questDone ? `<button class="btn small gold" data-action="quest_claim" data-arg="${esc(v.id)}">Turn In &amp; Claim Reward</button>`
      : `<button class="btn small ghost" disabled>In Progress</button>`;
    questHtml = `<div class="quest-card ${q.status === 'active' && v.questDone ? 'ready' : ''}">
        <div class="quest-mid"><div class="quest-title"><b>${esc(q.title)}</b> <span class="pill">${q.status === 'offered' ? 'Offer' : v.questDone ? 'Ready to turn in' : 'Active'}</span></div>
          <small>${esc(q.desc)}</small>
          <small><b>Giver:</b> ${esc(q.giver)} · <b>Progress:</b> ${esc(progTxt)}</small>
          <div class="bar-row"><span>Progress</span>${bar(q.kind === 'gather' ? (v.questProgress / Math.max(1, q.count || 1)) * 100 : v.questProgress * 100, 'cyan')}<em>${q.kind === 'gather' ? `${v.questProgress}/${q.count}` : `${Math.round(v.questProgress * 100)}%`}</em></div>
          <div class="quest-rewards"><span class="pill">${q.rewardGold} gold</span> <span class="pill">${q.rewardXp} XP</span> <span class="pill">+${q.rewardRep} rep</span>${q.rewardItem ? ` <span class="pill">${q.rewardItem.count} × ${esc(itemName(q.rewardItem.item))}</span>` : ''}</div>
        </div>
        ${btn}
      </div>`;
  }
  const guard = v.guardActive
    ? `<div class="service-row"><div><b>Guard hired: ${esc(st.hiredGuards[v.id]?.name || 'Guard')}</b><small>Guards your nearest base day and night until day ${v.guardUntil}.</small></div><span class="pill">Active</span></div>`
    : `<div class="service-row"><div><b>Hire a base guard</b><small>${v.perkGuard ? `A guard protects your nearest base for ${v.guardDays} days.` : 'Requires Known (20 reputation).'}</small></div><button class="btn small ${v.perkGuard && st.gold >= v.guardCost ? 'primary' : 'ghost'}" data-action="hire_guard" data-arg="${esc(v.id)}" ${v.perkGuard && st.gold >= v.guardCost ? '' : 'disabled'}>${v.guardCost} gold</button></div>`;
  const sleep = `<div class="service-row"><div><b>Rest until dawn</b><small>${v.perkSleep ? 'Recover health, stamina and food and wake at 06:00.' : 'Requires Trusted (50 reputation).'}</small></div><button class="btn small ${v.perkSleep ? 'cyan' : 'ghost'}" data-action="village_rest" data-arg="${esc(v.id)}" ${v.perkSleep ? '' : 'disabled'}>Rest</button></div>`;
  const plot = v.plotOwned
    ? `<div class="service-row"><div><b>Village plot owned</b><small>Your Palbox base beside the village is registered. Open the Palbox to deploy Pals.</small></div><span class="pill">Owned</span></div>`
    : `<div class="service-row"><div><b>Buy a village plot</b><small>${v.perkPlot ? 'Founds a new Palbox base site beside the village (max 4 bases).' : 'Requires Trusted (50 reputation).'}</small></div><button class="btn small ${v.perkPlot && st.gold >= v.plotCost ? 'primary' : 'ghost'}" data-action="village_plot" data-arg="${esc(v.id)}" ${v.perkPlot && st.gold >= v.plotCost ? '' : 'disabled'}>${v.plotCost} gold</button></div>`;
  return `${repHeader}
    <h4 class="sec-title">Reputation perks <small>Earn reputation with quests, special orders, trades, and by defending the village during events.</small></h4>
    ${perks}
    <h4 class="sec-title">Village quest <small>One quest per village at a time. Accept it, finish it, then turn it in here.</small></h4>
    ${questHtml}
    <h4 class="sec-title">Village services</h4>
    <div class="service-list">${guard}${sleep}${plot}</div>`;
}

// ---------------------------------------------------------------------------
// Farm plot, World Settings and Technology panels
// ---------------------------------------------------------------------------
function farmPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const s = ui.activeFarmId ? g.structs.get(ui.activeFarmId) : undefined;
  if (!s || s.data.type !== 'farm_plot') return `<div class="empty">This farm plot no longer exists.</div><button class="btn small ghost" data-ui-close>Close</button>`;
  const d = s.data;
  const idx = Math.max(0, Math.min(FARM_CROPS.length - 1, d.crop || 0));
  const crop = FARM_CROPS[idx];
  const base = st.bases.find(b => b.id === d.baseId) || st.bases[0];
  const soil = g.farmSoilOk(s), water = g.farmWaterOk(s);
  const workers = [...g.palMobs.values()].filter(m => m.stationId === d.id && m.state === 'work');
  let palWater = false;
  for (const m of workers) { const pal = st.pals.find(p => p.uid === m.palUid); if (pal && (g.palSpecies(pal).works || []).includes('watering')) { palWater = true; break; } }
  const seedBag = st.inv.seeds || 0, seedBase = base?.stock.seeds || 0;
  const planted = d.planted !== false;
  const prog = clampPct((d.progress || 0) / 1);
  const ripe = planted && (d.progress || 0) >= 1;
  const workMul = sPalWorkMul(st), yieldMul = sYieldMul(st), respMul = sRespawnMul(st);
  const season = seasonOf(st.worldTime);
  const rain = g.weatherKind === 'rain' && !g.underground;
  const cropBtns = FARM_CROPS.map((c, i) => `<button class="chip crop-chip ${i === idx ? 'on' : ''}" data-action="farm_crop" data-arg="${d.id}|${i}" title="${esc(c.desc)}">${costItemIcon(c.item)} ${esc(c.name)}${c.key === 'wheat' ? ' ★' : ''}</button>`).join('');
  const status = planted ? (ripe ? `${crop.name} is ripe — harvest it!` : `Growing ${crop.name} · ${Math.round(prog)}%`) : 'Empty plot — choose a crop and press Plant.';
  const growInfo = [
    soil ? 'Soil ✓ (dirt/grass)' : 'Soil ✗ — needs dirt/grass under or beside the plot',
    water ? (rain && !palWater ? 'Water ✓ (rain)' : palWater && !g.farmWaterOk(s) ? 'Water ✓ (Watering Pal)' : 'Water ✓') : 'Water ✗ — water within 4 blocks, rain, or a Watering Pal',
    `Season ${season.name} ×${season.crop.toFixed(2)}${rain ? ' · rain +25%' : ''}`,
    `Resource respawn ×${respMul.toFixed(2)}`,
    `Pal work ×${Math.max(0, workMul).toFixed(2)}${workers.length ? ` · ${workers.length} tending` : ' · no Pals tending'}`,
  ];
  const rows = FARM_CROPS.map((c, i) => {
    const it = ITEMS[c.item];
    return `<div class="crop-row ${i === idx ? 'sel' : ''}"><span class="crop-ico">${it ? icon(it.shape, it.c1, it.c2) : icon('cube', c.icon[0], c.icon[1])}</span><div><b>${esc(c.name)} ${c.key === 'wheat' ? '<span class="pill">Breeding food</span>' : ''}</b><small>${esc(c.desc)} · Harvest ×${Math.max(0, Math.round(c.count * yieldMul))}${c.seedBonus ? ` + ${c.seedBonus} seeds` : ''}</small></div><button class="btn tiny ${i === idx ? 'on' : 'ghost'}" data-action="farm_crop" data-arg="${d.id}|${i}">${i === idx ? 'Selected' : 'Select'}</button></div>`;
  }).join('');
  return `<div class="farm-hero">
      <div class="farm-top"><div><b>Farm Plot · ${esc(base?.name || 'Base')}</b> <span class="pill">${esc(status)}</span><small>${esc(d.status || '')}</small></div>
        <div class="bag-actions">
          <button class="btn small ${!planted && (seedBag + seedBase) > 0 && soil ? 'primary' : 'ghost'}" data-action="farm_plant" data-arg="${d.id}" ${!planted && (seedBag + seedBase) > 0 ? '' : 'disabled'}>Plant ${esc(crop.name)}</button>
          <button class="btn small ${ripe ? 'gold' : 'ghost'}" data-action="farm_harvest" data-arg="${d.id}" ${ripe ? '' : 'disabled'}>Harvest</button>
        </div></div>
      ${bar(prog, ripe ? 'gold' : 'green')}
      <div class="req-row">${growInfo.map(t => `<span class="req ${t.includes('✗') ? 'miss' : 'ok'}">${esc(t)}</span>`).join('')}
        <span class="req ${seedBag + seedBase > 0 ? 'ok' : 'miss'}">Seeds: bag ${seedBag} · base ${seedBase}</span>
        <span class="req ${palWater ? 'ok' : 'miss'}">Watering Pal: ${palWater ? 'yes' : 'no'}</span>
      </div>
    </div>
    <h4 class="sec-title">Crop <small>Wheat (★) is the breeding food: Pals need ${BREED_FOOD_COST} Wheat per egg. Every crop grows in dirt with water.</small></h4>
    <div class="filter-row wrap">${cropBtns}</div>
    <div class="note">${esc(crop.desc)}${crop.key === 'wheat' ? ` Breeding uses ${BREED_FOOD_COST} wheat per egg; base storage is used before your bag.` : ''} Harvest by hand here, or let Pals with <b>Planting / Farming / Watering</b> tend, plant, water and harvest the plot automatically and store the produce in base storage.</div>
    <h4 class="sec-title">All crops <small>Planting uses 1 Crop Seed from your bag (then base storage). Harvests return seeds.</small></h4>
    <div class="crop-list">${rows}</div>`;
}

function chargerPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const s = ui.activeChargerId ? g.structs.get(ui.activeChargerId) : undefined;
  if (!s || s.data.type !== 'pal_charger') return `<div class="empty">This Pal Charger no longer exists.</div><button class="btn small ghost" data-ui-close>Close</button>`;
  const batt = st.inv.battery || 0, shard = st.inv.electric_shard || 0;
  const costOk = batt >= 1 && shard >= 2;
  const pals = st.pals.slice().sort((a, b) => Number(!!a.elements?.includes('electric')) - Number(!!b.elements?.includes('electric')));
  const rows = pals.map(pal => {
    const sp = PAL_BY_ID[pal.speciesId]; if (!sp) return '';
    const els = pal.elements?.length ? pal.elements : sp.elements;
    const isElec = els.includes('electric');
    const loc = pal.location === 'box' ? 'Palbox' : pal.location === 'base' ? `Working · ${g.state.bases.find(b => b.id === pal.baseId)?.name || 'Base'}` : 'Companion';
    return `<div class="crop-row">
      <span class="pal-ico small">${palGlyph(sp)}</span>
      <div><b>${esc(g.palDisplayName(pal))}</b><small>${esc(sp.name)} · Lv.${pal.level} · ${esc(loc)}</small><div class="el-row">${elBadges(els)}</div></div>
      <button class="btn tiny ${isElec ? 'ghost' : costOk ? 'primary' : 'ghost'}" data-action="pal_electrify" data-arg="${pal.uid}" ${isElec || !costOk ? 'disabled' : ''}>${isElec ? 'Electric Pal' : 'Make Electric'}</button>
    </div>`;
  }).join('');
  return `<div class="note">Each Pal costs <b>1 Battery</b> and <b>2 Electric Shards</b> from your pack. You have <b>${batt}</b> Batteries and <b>${shard}</b> Electric Shards. An Electric Pal gains the <b>Generating</b> job: it runs Pal Generators, powers the base and boosts mines. Its other work skills stay.</div>
    <h4 class="sec-title">Your Pals <small>${pals.length} stored</small></h4>
    <div class="crop-list">${rows || '<div class="empty small">No Pals yet. Catch one in the wild with a Pal Sphere.</div>'}</div>
    <div class="filter-row wrap"><button class="btn small" data-action="resume">Back to game</button></div>`;
}

function worldPanel(ui: UI): string {
  const g = ui.game;
  const st = g.state && g.mode !== 'menu' ? g.state : null;
  const ws = (st?.settings.world) || ui.menuWorld;
  const vals = ws.values;
  const presetBtns = WORLD_PRESETS.map(p => `<button class="chip wp-chip ${ws.preset === p.key ? 'on' : ''}" data-wp-chip="${p.key}" data-action="world_preset" data-arg="${p.key}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join('');
  const pdesc = WORLD_PRESET_BY_KEY[ws.preset]?.desc || '';
  const groups: string[] = [];
  for (const d of WORLD_SETTING_DEFS) if (!groups.includes(d.group)) groups.push(d.group);
  const rows = groups.map(grp => `<h4 class="sec-title">${esc(grp)}</h4>${WORLD_SETTING_DEFS.filter(d => d.group === grp).map(d => {
    const v = vals[d.key] ?? 50;
    return `<div class="set-row ws-row" id="ws-row-${d.key}"><div><b>${esc(d.name)}</b><small>${esc(d.desc)}</small><small class="muted">${esc(d.low)} · 50 = standard · ${esc(d.high)}</small></div><div class="slider-wrap"><input type="range" min="0" max="100" step="1" value="${v}" data-slider="world" data-key="${d.key}" aria-label="${esc(d.name)}" /><span id="ws-val-${d.key}">${v}</span></div></div>`;
  }).join('')}`).join('');
  const head = st
    ? `<div class="note">Current world preset: <b>${esc(WORLD_PRESET_BY_KEY[ws.preset]?.name || ws.preset)}</b>. Changes apply immediately and are saved with this world. Moving a slider switches the preset to Custom World.</div>`
    : `<div class="note">These settings are saved into the new world when you press <b>New World</b>. Preset: <b>${esc(WORLD_PRESET_BY_KEY[ws.preset]?.name || ws.preset)}</b> — ${esc(pdesc)}</div>`;
  return `${head}
    <h4 class="sec-title">Presets <small>Choose a starting point, then fine-tune any slider.</small></h4>
    <div class="filter-row wrap">${presetBtns}</div>
    <div class="note small">${esc(pdesc)}</div>
    ${rows}
    <div class="panel-foot"><button class="btn primary" data-action="world_back">Back</button></div>`;
}

function techPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const cur = st.research;
  const curDef = cur ? TECH_DEFS[cur.techId] : null;
  const unlockedCount = TECH_LIST.filter(t => techUnlocked(st, t.id)).length;
  const banner = cur && curDef
    ? `<div class="tech-banner"><div class="tech-banner-top"><span class="spinner"></span><b id="tech-research-text">${esc(curDef.name)} · ${Math.max(0, Math.ceil(cur.endsAt - st.worldTime))}s left</b><span class="pill">Researching</span></div><i class="mini-bar cyan"><b id="tech-research-bar" style="width:0%"></b></i><small class="muted">Only one technology can be researched at a time. It unlocks automatically when the timer ends.</small></div>`
    : `<div class="tech-banner idle"><b>No research in progress</b><small class="muted">Technology points: level up (+2), catch a new species (+1), hatch or catch a hybrid (+2), defeat a boss (+2). Materials are paid when research starts.</small></div>`;
  const cats: [string, string, string][] = [['all', 'All', '#8fe9ff'], ...TECH_CATEGORIES.map(c => [c.key as string, c.name, c.color] as [string, string, string])];
  const chips = cats.map(([k, l, col]) => `<button class="chip ${ui.techCat === k ? 'on' : ''}" data-action="tech_cat" data-arg="${k}" style="${ui.techCat === k ? `--chip:${col}` : ''}">${esc(l)}</button>`).join('');
  const list = TECH_LIST.filter(t => ui.techCat === 'all' || t.category === ui.techCat);
  const shown = [...list].sort((a, b) => Number(techUnlocked(st, a.id)) - Number(techUnlocked(st, b.id)) || a.tier - b.tier || a.cost - b.cost);
  const cards = shown.map(t => {
    const done = techUnlocked(st, t.id);
    const missing = t.requires.filter(r => !techUnlocked(st, r));
    const cat = TECH_CATEGORIES.find(c => c.key === t.category);
    const matsOk = parseCost(t.materials, st.inv).ok;
    const ptsOk = st.techPoints >= t.cost;
    const busy = !!cur;
    const researching = cur?.techId === t.id;
    const can = !done && !busy && !missing.length && ptsOk && matsOk;
    const un = [...(t.unlocks.structures || []).map(x => `🏠 ${STRUCTURE_DEFS[x]?.name || x}`), ...(t.unlocks.recipes || []).map(r => `⚒ ${ITEMS[RECIPE_MAP[r]?.out.item || '']?.name || r}`), ...(t.unlocks.flags || []).map(f => `★ ${f === 'pal_combat_training' ? 'All Pals +12% damage, faster training' : f.replace(/_/g, ' ')}`)];
    const reason = missing.length ? `Requires: ${missing.map(r => TECH_DEFS[r]?.name || r).join(', ')}` : !ptsOk ? `Need ${t.cost} tech points (you have ${st.techPoints})` : !matsOk ? 'Missing research materials' : busy ? 'Another research is in progress' : '';
    return `<div class="tech-card ${done ? 'done' : can ? 'ready' : 'off'} ${researching ? 'researching' : ''}" style="--tech:${cat?.color || '#8fe9ff'}">
      <div class="tech-head"><span class="tech-tier">T${t.tier}</span><div><b>${esc(t.name)}</b><small>${esc(cat?.name || t.category)} · ${t.cost === 0 ? 'Starter' : `${t.cost} point${t.cost > 1 ? 's' : ''}`} · ${t.research === 0 ? 'instant' : `${t.research}s research`}</small></div><span class="pill">${done ? 'Unlocked ✓' : researching ? 'Researching…' : `${t.cost} TP`}</span></div>
      <p>${esc(t.desc)}</p>
      ${t.materials.length ? `<div class="cost-row">${costChips(t.materials, st.inv, true)}</div>` : ''}
      ${un.length ? `<div class="tech-unlocks">${un.map(u => `<span class="tech-unlock">${esc(u)}</span>`).join('')}</div>` : ''}
      ${t.requires.length ? `<small class="muted">Requires: ${t.requires.map(r => `${techUnlocked(st, r) ? '✓' : '🔒'} ${esc(TECH_DEFS[r]?.name || r)}`).join(' · ')}</small>` : ''}
      ${done ? '' : `<button class="btn small ${can ? 'primary' : 'ghost'}" data-action="tech_start" data-arg="${t.id}" ${can ? '' : 'disabled'} title="${esc(reason)}">${researching ? 'Researching…' : can ? 'Research' : 'Locked'}</button>${reason && !researching ? `<small class="tech-reason">${esc(reason)}</small>` : ''}`}
    </div>`;
  }).join('');
  return `${banner}
    <div class="stat-strip"><span><b>${st.techPoints}</b> Tech points</span><span><b>${unlockedCount}/${TECH_LIST.length}</b> Technologies unlocked</span><span><b>${Object.keys(st.hybrids || {}).length}</b> Hybrids bred</span></div>
    <div class="filter-row wrap">${chips}</div>
    <div class="tech-grid">${cards}</div>`;
}

function pausePanel(ui: UI): string {
  const g = ui.game, st = g.state, p = st.player;
  const hours = Math.floor(st.sessionTime / 3600), mins = Math.floor((st.sessionTime % 3600) / 60);
  const season = seasonOf(st.worldTime);
  const ds = paldexStats(st);
  return `<div class="pause-info">
      <div><span>Explorer level</span><b>${p.level}</b></div>
      <div><span>Day</span><b>${g.dayNumber}</b></div>
      <div><span>Season</span><b>${esc(season.name)} · day ${seasonDayOf(st.worldTime)}/3</b></div>
      <div><span>World seed</span><b>${st.seed}</b></div>
      <div><span>Play time</span><b>${hours}h ${mins}m</b></div>
      <div><span>Base Pals</span><b>${st.pals.length}</b></div>
      <div><span>Objectives</span><b>${st.objectiveStage}/${18}</b></div>
      <div><span>Gold</span><b>${st.gold}</b></div>
      <div><span>Trades</span><b>${st.stats.trades}</b></div>
      <div><span>Quests completed</span><b>${st.stats.questsDone}</b></div>
      <div><span>Special orders</span><b>${st.stats.ordersDone}</b></div>
      <div><span>Dungeons cleared</span><b>${st.stats.dungeonsCleared}</b></div>
      <div><span>Sieges survived</span><b>${st.stats.siegesSurvived}</b></div>
      <div><span>Bandits defeated</span><b>${st.stats.banditsKilled}</b></div>
      <div><span>Villages found</span><b>${st.stats.villagesFound}</b></div>
      <div><span>Final boss</span><b>${st.finalBossDefeated ? 'Colossus defeated ✓' : 'Not defeated'}</b></div>
      <div><span>Hybrids bred</span><b>${Object.keys(st.hybrids || {}).length}</b></div>
      <div><span>Paldex discovered</span><b>${ds.discovered}/${ds.totalKnown} (${ds.completion.toFixed(1)}%)</b></div>
      <div><span>Tech points</span><b>${st.techPoints}</b></div>
      <div><span>Technologies</span><b>${TECH_LIST.filter(t => techUnlocked(st, t.id)).length}/${TECH_LIST.length}</b></div>
    </div>
    <h4 class="sec-title">Share world <small>Seed code = same map for a new game. Save code = all progress.</small></h4>
    <div class="share-box">
      <div class="share-row"><input class="search" id="share-seed" type="text" readonly value="${esc(encodeSeedCode(st.seed))}" /><button class="btn tiny" data-action="share_seed">Seed code</button></div>
      <textarea id="share-code" class="share-code" rows="3" placeholder="PALB-SAVE-1:... (press Create save code, or paste a friend's code here and press Import)" spellcheck="false">${esc(ui.shareCode || '')}</textarea>
      ${ui.shareError ? `<div class="share-err">${esc(ui.shareError)}</div>` : ''}
      <div class="filter-row wrap"><button class="btn small primary" data-action="share_export">Create save code</button><button class="btn small cyan" data-action="share_import">Import pasted save code</button></div>
      <small class="muted">${ui.shareCode ? `Save code ready (${ui.shareCode.length} characters). Select the text and copy it to share, or keep it as a backup.` : 'Save codes include terrain edits, bases, Pals, gold, quests and reputation. Importing replaces the save in this browser.'}</small>
    </div>
    <div class="menu-list">
      <button class="btn primary big" data-action="resume">Resume Adventure</button>
      <button class="btn" data-action="save">Save World</button>
      <button class="btn" data-panel="paldex">Paldex Encyclopedia</button>
      <button class="btn" data-panel="tech">Technology Tree</button>
      <button class="btn" data-panel="crew">Crew &amp; Base Market</button>
      <button class="btn" data-action="open_builder">Building Manager</button>
      <button class="btn" data-panel="world">World Settings</button>
      <button class="btn" data-panel="settings">Settings</button>
      <button class="btn" data-panel="help">How to Play</button>
      <button class="btn" data-action="tutorial_toggle">${st.tutorialOff ? 'Show Tutorial Hints' : 'Hide Tutorial Hints'}</button>
      <button class="btn ghost" data-action="tutorial_restart">Restart Tutorial</button>
      <a class="btn ghost" href="./library.html" target="_blank" rel="noopener">Asset Library ↗</a>
      <button class="btn danger" data-action="quit">Save &amp; Quit to Title</button>
    </div>
    <div class="note center">The game is paused while this menu is open. The world autosaves every 25 seconds to this browser.</div>`;
}

function phoneControlsSection(ui: UI): string {
  const c = ui.controls;
  const tog = (key: 'left' | 'lookEdge' | 'aimAssist' | 'targetLock' | 'vibrate' | 'invertX', on: boolean, onLabel = 'On', offLabel = 'Off') =>
    `<button class="btn small ${on ? 'primary' : 'ghost'}" data-action="ctl" data-arg="${key}">${on ? onLabel : offLabel}</button>`;
  return `<div class="set-section phone-set"><h4>Phone controls <small>Saved on this device · changes apply right away</small></h4>
    <div class="set-row"><div><b>Left-handed layout</b><small>Move pad on the right, action buttons on the left</small></div>${tog('left', c.left, 'Left-handed', 'Right-handed')}</div>
    <div class="set-row"><div><b>Button size</b><small>Scales the round action buttons</small></div><div class="slider-wrap"><input type="range" min="0.8" max="1.25" step="0.05" value="${c.scale}" data-slider="btnscale" /><span id="btnscale-val">${Math.round(c.scale * 100)}%</span></div></div>
    <div class="set-row"><div><b>Button spacing</b><small>Gap between action buttons</small></div><div class="slider-wrap"><input type="range" min="0" max="10" step="1" value="${c.gap}" data-slider="btngap" /><span id="btngap-val">${Math.round(c.gap)}px</span></div></div>
    <div class="set-row"><div><b>Button opacity</b><small>How solid the action buttons look</small></div><div class="slider-wrap"><input type="range" min="0.5" max="1" step="0.05" value="${c.opacity}" data-slider="btnopacity" /><span id="btnopacity-val">${Math.round(c.opacity * 100)}%</span></div></div>
    <div class="set-row"><div><b>Touch look speed</b><small>Separate from the mouse look sensitivity slider</small></div><div class="slider-wrap"><input type="range" min="0.4" max="2" step="0.1" value="${c.touchSens}" data-slider="touchsens" /><span id="touchsens-val">${c.touchSens.toFixed(1)}×</span></div></div>
    <div class="set-row"><div><b>Invert X</b><small>Flip horizontal look (mouse and touch)</small></div>${tog('invertX', c.invertX)}</div>
    <div class="set-row"><div><b>Right-side look area</b><small>Only start look swipes on the right half; left half in left-handed layout</small></div>${tog('lookEdge', c.lookEdge)}</div>
    <div class="set-row"><div><b>Aim help for HIT and BALL</b><small>On touch screens, snap to the nearest target near the crosshair</small></div>${tog('aimAssist', c.aimAssist)}</div>
    <div class="set-row"><div><b>Target lock</b><small>Keep the camera on the aimed target for a short time after HIT or BALL. A look swipe cancels the lock.</small></div>${tog('targetLock', c.targetLock)}</div>
    <div class="set-row"><div><b>Vibration</b><small>Short buzz on block breaks, hits and damage (when the device supports it)</small></div>${tog('vibrate', c.vibrate)}</div>
  </div>`;
}

function settingsPanel(ui: UI): string {
  const s = ui.game.state?.settings || { quality: 'medium', sound: true, sensitivity: 1, invertY: false, deathBag: false };
  const qbtn = (['low', 'medium', 'high'] as const).map(q => `<button class="seg-btn ${s.quality === q ? 'on' : ''}" data-action="quality" data-arg="${q}">${q === 'low' ? 'Low · Phones' : q === 'medium' ? 'Medium' : 'High · PC'}</button>`).join('');
  return `<div class="settings-grid">
      <div class="set-row"><div><b>Graphics quality</b><small>Low: ${QUALITY_SETTINGS.low.radius * 16}m view, no shadows · Medium: ${QUALITY_SETTINGS.medium.radius * 16}m, soft shadows · High: ${QUALITY_SETTINGS.high.radius * 16}m, sharp shadows</small></div>
        <div class="seg">${qbtn}</div></div>
      <div class="set-row"><div><b>Sound</b><small>Synthesized music, wind and effects</small></div><button class="btn small ${s.sound ? 'primary' : 'ghost'}" data-action="sound">${s.sound ? 'On' : 'Off'}</button></div>
      <div class="set-row"><div><b>Look sensitivity</b><small>Camera speed for mouse and touch</small></div><div class="slider-wrap"><input type="range" min="0.4" max="2.4" step="0.1" value="${s.sensitivity || 1}" data-slider="sens" /><span id="sens-val">${(+s.sensitivity || 1).toFixed(1)}×</span></div></div>
      <div class="set-row"><div><b>Invert Y</b><small>Flip vertical camera look</small></div><button class="btn small ${s.invertY ? 'primary' : 'ghost'}" data-action="invertY">${s.invertY ? 'On' : 'Off'}</button></div>
      ${phoneControlsSection(ui)}
      <div class="set-row"><div><b>World Settings</b><small>Per-world survival sliders and presets: carry weight, hunger, thirst, stamina, egg hatching, durability, food spoilage, combat, creatures, resources and rewards.</small></div><button class="btn small cyan" data-panel="world">Open World Settings</button></div>
      <div class="set-row"><div><b>Death bag (hard mode)</b><small>When you die, half of each pack stack drops in a pink death bag at the spot where you fell. Walk back within about 10 minutes to recover it. Off by default: respawn keeps your whole pack.</small></div><button class="btn small ${s.deathBag ? 'danger' : 'ghost'}" data-action="deathbag">${s.deathBag ? 'On · hard mode' : 'Off'}</button></div>
    </div>
    <div class="panel-foot"><button class="btn primary" data-action="settings_back">Back</button></div>`;
}

function helpPanel(_ui: UI): string {
  return `<div class="help-grid">
    <section class="help-quick" id="help-quickstart"><h4>Quick Start</h4>
      <ol class="steps">
        <li><b>Gather:</b> hold MINE on a tree or rock. Craft a Workbench, then tools in PACK → Crafting.</li>
        <li><b>Build a Palbox:</b> place it from BUILD. Deploy Pals to work there.</li>
        <li><b>Catch Pals:</b> weaken a wild Pal, then press C or BALL to throw a sphere.</li>
        <li><b>Upgrade tools:</b> when you own the next tier materials, open BAG and press Upgrade in place. Old tools can be salvaged for half their recipe materials.</li>
        <li><b>Phone:</b> use the pad to move, swipe to look. MINE and HIT help by snapping to a target. Customize buttons in Settings → Phone controls.</li>
      </ol></section>
    <section class="help-phone"><h4>Phone in 3 steps</h4>
      <ol class="steps">
        <li><b>Move:</b> drag the pad in the lower corner.</li>
        <li><b>Look:</b> swipe the screen away from the pad and buttons.</li>
        <li><b>Act:</b> hold MINE to gather. The context button (E) changes with what is nearby, and unused buttons hide themselves.</li>
      </ol></section>
    <details class="help-sec"><summary>Desktop controls</summary><ul class="keys">
      <li><kbd>W A S D</kbd><span>Move</span></li><li><kbd>Mouse</kbd><span>Look (click world to capture mouse)</span></li>
      <li><kbd>Left click</kbd><span>Mine / chop / place blocks / attack</span></li><li><kbd>Right click</kbd><span>Use item / place / interact</span></li>
      <li><kbd>Space</kbd><span>Jump</span></li><li><kbd>Shift</kbd><span>Sprint</span></li>
      <li><kbd>E</kbd><span>Interact with Palbox, stations, caches, beds</span></li><li><kbd>Q</kbd><span>Dodge roll</span></li>
      <li><kbd>C</kbd><span>Throw a Pal Sphere</span></li><li><kbd>R</kbd><span>Rotate structure while placing / eat selected food</span></li>
      <li><kbd>B</kbd><span>Build menu</span></li><li><kbd>I / Tab</kbd><span>Pack &amp; crafting</span></li>
      <li><kbd>P</kbd><span>Pals, Base and Paldex</span></li><li><kbd>X</kbd><span>Open the Paldex creature encyclopedia</span></li><li><kbd>M</kbd><span>Open Base management</span></li>
      <li><kbd>F</kbd><span>Ride / dismount your companion Pal (needs a compatible saddle). While flying: Space = climb, Q = descend / land, Shift = sprint flight</span></li>
      <li><kbd>T</kbd><span>Technology tree</span></li><li><kbd>E</kbd><span>Drink from water when no structure is nearby</span></li>
      <li><kbd>1 – 8 / Wheel</kbd><span>Select hotbar slot</span></li><li><kbd>Esc</kbd><span>Close menu / pause</span></li>
    </ul></details>
    <details class="help-sec"><summary>Touch controls</summary><ul class="keys">
      <li><kbd>Move pad</kbd><span>Move. Left side by default; switch sides in Settings → Phone controls → Left-handed layout.</span></li><li><kbd>Swipe</kbd><span>Look around. Touch look speed, invert X and a right-side-only look area are in Settings → Phone controls.</span></li>
      <li><kbd>MINE</kbd><span>Hold to mine. It snaps onto a nearby block you can mine.</span></li><li><kbd>HIT</kbd><span>Attack. With aim help on, it snaps to the nearest target and can hold a short target lock. Swipe to cancel the lock.</span></li>
      <li><kbd>BALL</kbd><span>Throw a sphere. With aim help on, it turns to the best wild Pal in front and locks on.</span></li><li><kbd>E / context</kbd><span>One button that changes with what is near: LOOT, TALK, OPEN, SEARCH, MINES, CRAFT, ENTER, DRINK and more. It hides when nothing is near.</span></li>
      <li><kbd>USE</kbd><span>Eat / use the selected item, or rotate while placing. Hidden when not useful.</span></li><li><kbd>PLACE</kbd><span>Place the selected block or ghost structure. Hidden when you cannot place.</span></li>
      <li><kbd>JUMP · DODGE · RUN</kbd><span>Jump, dodge roll, toggle sprint.</span></li><li><kbd>DOWN · RIDE</kbd><span>Only appear while flying or when a rideable companion with a compatible saddle is ready.</span></li>
    </ul><p class="small">Portrait and landscape phones both work: rotate your device and the HUD rearranges to keep the buttons clear. Button size, spacing, opacity, left-handed layout, touch look speed, invert X, look area, aim help, target lock and vibration are saved on this device.</p></details>
    <details class="help-sec"><summary>How to survive and thrive</summary><ol class="steps">
      <li><b>Gather:</b> hold MINE on a tree to collect wood. Every tree gives its own log (Oak, Pine, Birch, Jungle, Darkwood, Ancient) and every log counts as wood: recipes, buildings, timber quests and trader orders accept any of them. Craft planks and tools in PACK → Crafting. Tools come in complete sets of pickaxe, axe, shovel, sword and hammer across six tiers: Wooden, Stone, Copper, Iron, Steel and Crystal. Each tool tier unlocks new blocks and ores: stone opens copper; copper opens iron, silver and amethyst; iron opens gold, emerald, diamond and obsidian; steel opens platinum, ruby, sapphire and Ancient Crystal; crystal opens Starfall Ore (Star Shards) for the Starlight Sword. Place a Workbench from BUILD. Tutorial hints and first-time tips are optional: turn them on or off on the title screen before New World, press Skip on the HUD card, or show, hide or restart them in the pause menu.</li>
      <li><b>Bag and looting:</b> click <b>BAG</b> on the HUD to open your bag. It starts at 20 slots per page and upgrades to 30 and 40 slots with materials (Trail Bag → Woven Satchel → Expedition Pack); extra item kinds page over and nothing is ever lost. Search, filter (Gear, Food, Blocks, Materials, Other) and sort by Type, Name, Value or Custom. Click a slot to see rarity, what it is used in, a stat comparison with the same tool on your hotbar, the next-tier stats, Repair near an Anvil or Workbench, Upgrade in place (costs the next recipe minus one wood and one head material, keeps the hotbar slot and refills durability) and Salvage for half of the recipe materials. Drag slots to the hotbar, drag one slot onto another to reorder in Custom sort, or drag to the discard zone. Use Split / Drop to drop part of a stack as a loot bag, and Trash to discard with a confirm. When a stack is full, extra loot drops as a glowing loot bag instead of vanishing. Press E on a cache to open its loot window (Take or Take all that fits); leftovers stay in the cache. Ground loot bags collect automatically when you walk near them, or press E to open the bag. Build a <b>Storage Chest</b> (BUILD → Storage) to store stacks or all materials; press E to open it. NEW dots mark items you have not inspected yet, pickup colors show rarity (Common, Uncommon, Rare, Epic, Legendary), and Recent loot at the bottom of the bag keeps a short history. Food and spheres refill their hotbar slot from your bag when a stack runs out, and a broken tool swaps to the best spare of the same kind. Turn on <b>Death bag (hard mode)</b> in Settings to drop half of each stack in a pink recoverable death bag when you die.</li>
      <li><b>Mine deeper:</b> stone opens copper; copper opens iron, silver and amethyst; iron opens gold, emerald, diamond and obsidian; steel opens platinum, ruby, sapphire and Ancient Crystal; crystal opens Starfall Ore in the deepest layers. Use torches in caves. Bedrock at depth 200 is unbreakable.</li>
      <li><b>Catch Pals:</b> weaken a wild Pal, then throw a sphere. Fire Pals live in the desert and Cinderpeak, Ice Pals in the tundra, Water Pals on coasts, Electric Pals in highlands and jungle, Dark Pals in swamps.</li>
      <li><b>Paldex encyclopedia (X):</b> every base species has a permanent number from #0001 to #3600, and every new hybrid gets the next free number from #3601. A wild encounter reveals a species' entry, a catch adds to its capture count, and breeding a new hybrid registers its own numbered entry immediately with parents, generation, genes and a rendered portrait from its real 3D model. Catching ten of one species counts ten captures but still one species entry. Open the Paldex from the HUD, pause menu, Pack, Palbox, Breeding tab or with X; filter by caught, bred, hybrid, undiscovered, element, rarity, combat, working, mount or legendary, search by name or number, and tap any card for its full profile. Undiscovered species hide their name, portrait, description, habitat and elements. Open the Paldex in the old Codex tab, Breeding tab hybrid cards, or Pals → Paldex tab.</li>
      <li><b>Build a base:</b> place a Palbox. Deploy Pals to work there. Build a Logging Station, Mining Station, Farm Plot, Furnace, Sawmill, Generator and Warehouse. Workers walk to each station and produce goods into base storage.</li>
      <li><b>Upgrade the Palbox:</b> open the Base tab. Each level expands the territory radius and worker slots, up to level 8 with 60 slots.</li>
      <li><b>Survive the night:</b> zombies spawn after 19:00. Build walls, Spike Traps, Turrets and a Watchtower. Keep combat Pals at the base. On even days a raid warning appears before 20:00. Exploding zombies blast walls, and some undead break blocks to reach you.</li>
      <li><b>Technology tree (T):</b> press T or open it from the pause menu. Technologies are grouped by Survival, Pal Management, Pal Gear, Breeding, Base Production and Combat. Each has unlock requirements, a technology point cost, research materials and a research timer; when finished it unlocks structures and recipes for real. Earn points by levelling up (+2), catching a new species (+1), catching or hatching a hybrid (+2) and defeating bosses (+2). Locked structures and recipes show which technology to research. Old saves get retroactive tech for what they already built.</li>
      <li><b>World Settings:</b> choose a preset on the title screen (Hardcore, Balanced, Relaxed, Creative Building or Custom) and press <b>Customize World Sliders</b>, or open World Settings from the pause menu later. 26 sliders (0–100) cover carry weight, hunger, thirst, stamina, egg hatching time, weapon and tool durability (one shared slider), food depletion, player damage taken, enemy damage, wild Pal aggression, bandit aggression, zombie spawn rate, night danger, resource yield, resource respawn, Pal work speed, Pal hunger, Pal stamina, Pal breeding speed, Pal mutation chance, capture difficulty, boss difficulty, XP gain, gold rewards, base raid frequency and Pal population density. 0 disables most mechanics; settings are saved with the world and in save codes.</li>
      <li><b>Grow wheat and crops:</b> build a Farm Plot (BUILD → Farming) on dirt or grass with water within 4 blocks (or rain / a Watering Pal). Press E on the plot to open the Farm panel: choose Wheat, Berries, Tomatoes, Lettuce, Potatoes, Healing Herbs, Medicinal Flowers, Vegetables or Cotton, then Plant (uses 1 Crop Seed — craft seeds from berries or wheat in PACK → Crafting), and Harvest when ripe. Wheat is the breeding food. Pals with Planting, Farming or Watering tend plots: they plant, water and harvest automatically and store produce in the base. Yield scales with Resource Gathering Yield; growth scales with Respawn Rate, season and rain.</li>
      <li><b>Breed, hybrids and genetics:</b> research Breeding Pen in TECH → Breeding, then build a breeding facility (Breeding Pen, Breeding Facility, Advanced Breeding Farm, Genetics Laboratory, Mutation Chamber or Elite Breeding Center) and an Incubator or Incubation Facility inside your Palbox territory. Press E on a facility, pick two Pals stored in the Palbox and spend 2 Wheat. After the cycle an egg is laid in the base incubator; hatch it when warm (Egg Hatching Time). Every egg makes a genuinely new hybrid: a registered species with its own saved identity, mixed body parts and colours, one or more elements, work abilities, mount types, stats and traits. Hybrids can breed again to make Generation 2, 3, 4 and beyond. Mutations (giant, miniature, extra wings, multiple tails, elemental armor, crystal growths, glowing markings, rare colours, work aptitude, combat traits, mount ability, legendary hybrid) are more likely with higher-tier facilities, higher generation and the Pal Mutation Chance slider. Discovered hybrids are listed in the Breeding tab and the Codex.</li>
      <li><b>Ride Pal mounts:</b> deploy a Pal as your Companion, craft a compatible saddle at the Pal Gear Workbench and keep it in your pack, then press F (RIDE on touch). Land mounts run, sprint with Shift, jump with Space and climb one-block steps. Water mounts swim on rivers, lakes and oceans (Shift = fast swim). Flying mounts take off with Space, climb with Space, descend and land with Q, and sprint-fly with Shift. Mounts consume Pal stamina (Pal Stamina slider) and really move you through the 3D world. Saddles: Basic, Fast Riding Harness, Reinforced, Heavy, Water, Flying, Advanced Elemental (dual-element mounts) and Hybrid Mount Equipment (bred hybrids). Press F again to dismount.</li>
      <li><b>Drink and eat:</b> your WATER bar drains over time; press E while standing in or next to water to drink (+40). Food spoils over time depending on the Food Depletion slider; cooked meals last longer in base storage. Thirst and hunger can each be disabled in World Settings.</li>
      <li><b>Grow stronger:</b> craft better tools and armor, clear treasure caches, explore dungeons and defeat Alpha and Legendary Pals and Raid Bosses for Monster Cores and Legendary Ore.</li>
      <li><b>Explore the 512×512 world:</b> travel beyond the horizon to find living villages, desert bazaars, snow towns, coastal piers, frontier forts, industrial settlements, ruins, bandit camps, dungeons and mineshafts. Gold diamonds on the minimap mark villages, red dots mark bandit camps.</li>
      <li><b>Trade for gold:</b> walk up to a village merchant and press E / INTERACT to open the trade menu. Sell resources and creature materials for gold, buy tools, spheres, seeds and rare goods. Every trader has own stock and gold that refresh over time.</li>
      <li><b>Build automated resource mines:</b> all ore is deep underground — nothing lies on the grass. Walk over a spot and read the deposit line on the HUD (kind, richness, depth), then place the matching mine inside your Palbox territory within 7 blocks of it. Caves also expose ore veins you can mine. The Quarry and Wood Logging Camp need no deposit. Interact with a mine to see richness, remaining capacity, production per minute, storage, delivery status and upgrade level, and to assign Pals. Earth, Fire, Electric, Water, Dark, Handiwork, Mining, Lumbering and Transporting Pals each help.</li>
      <li><b>Fight bandits and survive events:</b> bandit scavengers, raiders, heavy armor, archers, scouts, captains, leaders and warlords roam the roads and guard camps. Clear a camp leader for a gold reward. Watch the event banner for merchant caravans, bandit caravans, village attacks, mine raids, Pal migrations, storm Pals, zombie hordes and Alpha Pals guarding rich deposits.</li>
      <li><b>Help villages and earn reputation:</b> press E / INTERACT on a villager or village guard to open the <b>Village</b> panel. Accept quests (gather goods, clear a nearby bandit camp, or find and capture a lost Pal) and turn them in for gold, XP and reputation. Ranks: Stranger (0), Known (20), Trusted (50), Hero (90). Higher ranks give better trade prices, extra trader stock at Trusted, rest-until-dawn at Trusted, a hireable base guard from Known, and a Palbox plot beside the village at Trusted (800 gold). Cleared bandit camps rebuild after about two days, stronger each time.</li>
      <li><b>Special orders, blueprints and market shifts:</b> every trader offers one <b>special order</b> (deliver goods for bonus gold and reputation) that refreshes with their stock. Traveling merchant caravans sell rare <b>blueprints</b> that unlock bulk Steel Ingot, Charcoal, Sphere and Amethyst Alloy recipes. Finishing events also shifts market prices for 15 minutes.</li>
      <li><b>Pal roles and commands:</b> in Pals → Palbox, give a base Pal a quick role: Mine (mines only), Farm (farm plots only), Haul (warehouse and transport jobs), Guard (patrols the base, +25% damage, never takes jobs) or Auto. Your companion has commands: Follow, Stay, Hunt (attacks enemies near you) and Return. Pals raise their work skill level (max 5, +12% work speed per level) by working. Alpha Pals (bosses) keep +12% stats and an element egg move; eggs can inherit egg moves from parents.</li>
      <li><b>Mine logistics:</b> build a <b>Haul Cart Track</b> within 7 blocks of a resource mine inside your base (+50 storage, +25% speed, max 2 per mine). Pals working at a Warehouse each add +50 storage and +8% mine speed (max 4). Smelters auto-forge Steel Axes from 2 Steel Ingots and 1 Wood into base storage.</li>
      <li><b>Seasons and weather:</b> the year has four seasons of 3 days each: Spring (crops +20%, ore +10%, depleted mines slowly refill), Summer (crops +5%), Autumn (crops +15%, Earth Pals common), Winter (crops −35%, ore −5%). Rain boosts farm growth by 25% but Fire Pals work 15% slower in mines and storms attract rare Pals.</li>
      <li><b>Dungeons and the expedition portal:</b> press E at a dungeon entrance in the world, or build an <b>Expedition Portal</b> in your base and press E, to start a 3-wave dungeon run. Clear all waves for gold, XP, Amethyst, Pal Essence and a rare Pal egg (sent to a base Incubator).</li>
      <li><b>Weekly siege and final boss:</b> every 7th night (days 7, 14, 21 and so on) at 20:00, bandits and the undead lay siege to your base. Survive for gold, a Monster Core, village reputation and a spot in your record. After you survive a siege (day 10 or later) the <b>Cinderpeak Colossus</b> can appear as an event; defeat or capture it for the Cinderpeak Crown. Finish the Codex goal (catch one Pal of each element) and claim 500 gold and a Monster Core in the Codex tab.</li>
      <li><b>Universal economy, jewelry and crew:</b> research the <b>Economy &amp; Industry</b> technologies (TECH, T). Build a Wood Workshop, Masonry Station, Concrete Mixer, Ore Crusher, Foundry, Metalworking Bench, Mint, Gemstone Polishing Bench and Jewelry Crafting Bench to turn every log, stone, ore and gem into processed goods, building pieces and five grades of jewelry. Sell anything to any merchant: specialists pay more for their focus goods, and prices react to supply and demand. Capture weakened humans with Recruit Nets (crafted at a Recruitment Station), assign them one of 21 jobs in the <b>Crew</b> panel (H), equip them, and trade with them directly by pressing E. Stock a Market Stall and assign a Base Merchant to earn gold while you explore; add a Trade Route Post to connect a discovered town for +20% stall sales and village reputation. Press E on a placed building piece or use BUILD → Manage / upgrade buildings to upgrade wood → stone → concrete → metal → advanced in place, or dismantle for a 75% refund.</li>
      <li><b>Share worlds:</b> in the pause menu, press <b>Seed code</b> or <b>Create save code</b>. Paste a <b>PALB-SEED-…</b> code into the New World seed box for the same map, or paste a <b>PALB-SAVE-1:…</b> code into the pause menu and press Import to load a friend's full save.</li>
    </ol></details>
    <details class="help-sec"><summary>Credits &amp; links</summary>
      <p class="small">PALBOUND: WILDLANDS is an original voxel survival sandbox. All 3D models, terrain textures, icons, sounds and music are generated by the game's own code. No third-party game assets are bundled.</p>
      <div class="link-row">
        <a class="btn small" href="https://github.com/itskidd03-byte/palbound-wildlands" target="_blank" rel="noopener">Source on GitHub ↗</a>
        <a class="btn small" href="./library.html" target="_blank" rel="noopener">Original Asset Library ↗</a>
      </div>
      <p class="small">Reference packs used for style research and listed in the asset library: EpicVoxel Low Poly Voxel Nature Pack, Mint Fantasy Creatures &amp; Monsters, Low Poly Cave Pack, Voxel Play 4, Stylized Low Poly Forest &amp; Village Pack, Facet Voxel Terrain Editor. Check each pack's license before importing any third-party asset.</p>
    </details>
  </div>`;
}

/** Returns the title and body for the currently open panel. */
export function renderPanelContent(ui: UI): { title: string; sub: string; body: string } {
  switch (ui.panel) {
    case 'bag': {
      const slots = bagSlotsTotal(ui.game.state);
      return { title: 'Inventory Bag', sub: `${slots} slots per page · search, sort, split, repair and upgrade`, body: bagPanel(ui) };
    }
    case 'loot': {
      const isDeath = ui.lootSource === 'bag' && ui.game.state.groundLoot.find(b => b.id === ui.activeLootId)?.death;
      return { title: isDeath ? 'Death Bag' : ui.lootSource === 'bag' ? 'Loot Bag' : 'Cache Loot', sub: 'Take items from the loot list — what does not fit stays here', body: lootPanel(ui) };
    }
    case 'chest': return { title: 'Storage Container', sub: 'Deposit stacks and materials, or take them back to your bag', body: chestPanel(ui) };
    case 'crew': return { title: 'Crew & Base Market', sub: 'Recruited humans, jobs, equipment, direct trading and marketplace', body: crewPanel(ui) };
    case 'human_trade': return { title: 'Trade with Crew', sub: 'Sell goods directly to your recruited humans and buy what they carry', body: humanTradePanel(ui) };
    case 'market': return { title: 'Base Market', sub: 'Stock market stalls, assign a merchant and open trade routes', body: marketPanel(ui) };
    case 'builder': return { title: 'Building Manager', sub: 'Move, upgrade or dismantle placed buildings', body: builderPanel(ui) };
    case 'charger': return { title: 'Pal Charger', sub: 'Turn stored Pals into Electric Pals with a Battery and Electric Shards', body: chargerPanel(ui) };
    case 'inventory': return { title: 'Pack & Crafting', sub: 'Select hotbar items, craft tools and manage equipment', body: inventoryPanel(ui) };
    case 'build': return { title: 'Build', sub: 'Blocks, furniture, production, Pal facilities and defenses', body: buildPanel(ui) };
    case 'pals': return { title: 'Pals', sub: 'Palbox roster, base automation, breeding and encyclopedia', body: palsPanel(ui) };
    case 'paldex': return { title: 'Paldex Encyclopedia', sub: 'Every species has one permanent entry · catch, breed and encounter to complete your collection', body: paldexPanel(ui) };
    case 'trade': return { title: 'Trade', sub: 'Buy and sell goods for gold coins', body: tradePanel(ui) };
    case 'mine': return { title: 'Resource Mine', sub: 'Deposit, assigned Pals, production, storage and upgrades', body: minePanel(ui) };
    case 'village': return { title: 'Village', sub: 'Quests, reputation perks and village services', body: villagePanel(ui) };
    case 'pause': return { title: 'Paused', sub: 'Take a breath, explorer', body: pausePanel(ui) };
    case 'farm': return { title: 'Farm Plot', sub: 'Plant wheat and other crops, water them, harvest or let Pals tend them', body: farmPanel(ui) };
    case 'world': return { title: 'World Settings', sub: '0–100 survival sliders and presets, saved per world', body: worldPanel(ui) };
    case 'tech': return { title: 'Technology Tree', sub: 'Spend technology points and research materials to unlock facilities, gear and upgrades', body: techPanel(ui) };
    case 'settings': return { title: 'Settings', sub: 'Graphics, sound, phone controls and accessibility', body: settingsPanel(ui) };
    case 'help': return { title: 'How to Play', sub: 'Quick Start, controls, survival tips and credits', body: helpPanel(ui) };
    default: return { title: '', sub: '', body: '' };
  }
}

export { PAL_TRAITS };
