import type { UI } from './ui';
import {
  ITEMS, RECIPES, BUILD_ENTRIES, BUILD_CATEGORIES, STRUCTURE_DEFS, BIOMES, ELEMENT_COLORS, ELEMENT_NAMES, JOB_NAMES,
  BASE_LEVELS, baseLevelDef, parseCost, itemName, QUALITY_SETTINGS, type Recipe,
} from '../data';
import {
  PAL_BY_ID, PAL_SPECIES, PAL_RARITY, PAL_RARITY_COLORS, PAL_TRAITS, TRAIT_BY_ID, palStats, palPalette, type PalSpecies,
} from '../paldata';
import { icon, palIcon } from './icons';
import type { PalInstance, StructureData, IconShape, Cost } from '../types';

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const STATION_NAME: Record<string, string> = {
  hand: 'By Hand', workbench: 'Workbench', stone_cutter: 'Stone Cutter', furnace: 'Furnace', smelter: 'Advanced Smelter',
  anvil: 'Anvil', sawmill: 'Sawmill', cooking_station: 'Cooking Station', chemistry_station: 'Chemistry Station',
  medicine_station: 'Medicine Station', pal_gear: 'Pal Gear Workbench', assembler: 'Industrial Assembler',
};
const STATION_ICON: Record<string, [IconShape, string, string]> = {
  hand: ['hammer', '#e4c36f', '#fff2c4'], workbench: ['table', '#b9884f', '#9aa8b6'], stone_cutter: ['gear', '#9aa8b6', '#d9b382'],
  furnace: ['furnace', '#8b9199', '#ff8a3c'], smelter: ['furnace', '#62707e', '#65d9ff'], anvil: ['hammer', '#6c7884', '#b6c3cf'],
  sawmill: ['gear', '#b9884f', '#d7e3ee'], cooking_station: ['flame', '#a35a3a', '#ffb347'], chemistry_station: ['potion', '#5c7f8c', '#7ff5ff'],
  medicine_station: ['potion', '#5ab87c', '#ff8a8a'], pal_gear: ['sphere', '#4aa8ff', '#d9c2ff'], assembler: ['machine', '#586b7c', '#67e0ff'],
};
export const STATIONS = Object.keys(STATION_NAME);

const CAT_LABEL: Record<string, string> = { resource: 'Material', block: 'Building Block', tool: 'Tool', weapon: 'Weapon', food: 'Food', sphere: 'Pal Sphere', armor: 'Armor', misc: 'Misc' };

export function haveFor(item: string, inv: Record<string, number>): number {
  if (item === 'anywood') {
    let n = 0;
    for (const [k, v] of Object.entries(inv)) if (k.endsWith('_log') || k === 'wood') n += v;
    return n;
  }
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
    const label = c.item === 'anywood' ? 'Wood' : itemName(c.item);
    return `<span class="cost ${ok ? 'ok' : 'miss'} ${compact ? 'compact' : ''}" title="${esc(label)}: ${have} / ${c.count}">${costItemIcon(c.item)}<span>${c.count} ${esc(label)}</span>${compact ? '' : `<em>${have}/${c.count}</em>`}</span>`;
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
  const armorRow = `<div class="equip-row">
    <div class="equip-slot">${eqDef ? icon(eqDef.shape, eqDef.c1, eqDef.c2) : icon('armor', '#4a5568', '#7f8ea3')}
      <div><b>${eqDef ? esc(eqDef.name) : 'No armor equipped'}</b><span>${eqDef ? `Damage reduction ${eqDef.armor}` : 'Equip Hide, Iron or Pal Alloy armor'}</span></div></div>
    <div class="equip-hint">Tap an item to add it to your hotbar. Use food and medicine to heal.</div>
  </div>`;
  if (!ids.length) return armorRow + `<div class="empty">Your pack is empty. Gather wood, stone and fiber from the world.</div>`;
  const cells = ids.map(id => {
    const def = ITEMS[id]; if (!def) return '';
    const n = inv[id];
    const dur = def.tool ? g.durabilityOf(id) : 0;
    const durPct = def.tool ? (dur / def.tool.durability) * 100 : 0;
    const actions = (def.food || def.armor) ? `<button class="btn tiny gold" data-action="use" data-arg="${id}">${def.food ? 'Eat' : 'Equip'}</button>` : '';
    return `<div class="item-cell" title="${esc(def.desc || def.name)}">
      <button class="item-main" data-action="select" data-arg="${id}">
        <span class="item-ico">${icon(def.shape, def.c1, def.c2)}</span>
        <span class="item-count">${n}</span>
        <span class="item-name">${esc(def.name)}</span>
        <span class="item-sub">${CAT_LABEL[def.category] || def.category}${def.food ? ` · +${def.food.hunger} food${def.food.heal ? `, +${def.food.heal} HP` : ''}` : ''}${def.tool ? ` · ${dur}/${def.tool.durability}` : ''}${def.armor ? ` · armor ${def.armor}` : ''}</span>
        ${def.tool ? bar(durPct, durPct < 25 ? 'red' : '') : ''}
      </button>
      ${actions}
    </div>`;
  }).join('');
  return armorRow + `<div class="item-grid">${cells}</div>`;
}

function recipeCard(ui: UI, r: Recipe, inv: Record<string, number>): string {
  const def = ITEMS[r.out.item];
  if (!def) return '';
  const check = parseCost(r.cost, inv);
  const near = r.station === 'hand' || g_stationNear(ui, r.station);
  const can = check.ok && near;
  const crafting = ui.game.crafting?.recipeId === r.id;
  const stIcon = STATION_ICON[r.station] || ['hammer', '#e4c36f', '#fff2c4'];
  const reason = !near ? `Needs a ${STATION_NAME[r.station]} nearby` : !check.ok ? 'Missing materials' : '';
  return `<div class="recipe-card ${can ? '' : 'off'} ${crafting ? 'crafting' : ''}" data-recipe="${r.id}">
    <div class="recipe-ico">${icon(def.shape, def.c1, def.c2)}<span>×${r.out.count}</span></div>
    <div class="recipe-mid">
      <div class="recipe-name">${esc(def.name)} <span class="station-tag">${icon(stIcon[0], stIcon[1], stIcon[2], 'mini')}${esc(STATION_NAME[r.station] || r.station)}</span></div>
      <div class="recipe-desc">${esc(def.desc || '')}</div>
      <div class="cost-row">${costChips(r.cost, inv, true)}</div>
    </div>
    <button class="btn small ${can ? 'primary' : 'ghost'}" data-action="craft" data-arg="${r.id}" ${can ? '' : 'disabled'} title="${esc(reason)}">${crafting ? 'Working…' : can ? 'Craft' : 'Locked'}</button>
    <div class="recipe-reason">${can ? `+${r.xp} XP · ${r.time.toFixed(1)}s` : esc(reason)}</div>
  </div>`;
}

function g_stationNear(ui: UI, station: string): boolean {
  const g = ui.game;
  const p = g.state.player;
  for (const s of g.structs.values()) {
    if (s.data.type === station && Math.hypot(s.data.x - p.x, s.data.z - p.z) <= 6.5) return true;
  }
  return false;
}

function craftTab(ui: UI): string {
  const g = ui.game, inv = g.state.inv;
  const stations = STATIONS;
  const filter = ui.craftStation;
  const list = RECIPES.filter(r => filter === 'all' || r.station === filter);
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
  const g = ui.game, inv = g.state.inv;
  const q = ui.buildSearch.trim().toLowerCase();
  const entries = BUILD_ENTRIES.filter(e => (ui.buildCat === 'All' || e.cat === ui.buildCat) && (!q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q) || e.cat.toLowerCase().includes(q)));
  const chips = BUILD_CATEGORIES.map(c => `<button class="chip ${ui.buildCat === c ? 'on' : ''}" data-action="build_cat" data-arg="${c}">${c}</button>`).join('');
  const cards = entries.map(e => {
    const ok = parseCost(e.cost, inv).ok;
    return `<div class="build-card ${ok ? '' : 'off'}" data-search="${esc((e.name + ' ' + e.desc + ' ' + e.cat).toLowerCase())}">
      <div class="build-top"><span class="build-ico">${icon(e.shape, e.c1, e.c2)}</span><div><b>${esc(e.name)}</b><small>${esc(e.cat)} · ${e.kind === 'structure' ? 'Structure' : 'Block'}</small></div></div>
      <p>${esc(e.desc)}</p>
      <div class="cost-row">${costChips(e.cost, inv, true)}</div>
      <button class="btn small ${ok ? 'primary' : 'ghost'}" data-action="build_pick" data-arg="${e.kind}:${e.id}" ${ok ? '' : 'disabled'}>${ok ? 'Place' : 'Missing materials'}</button>
    </div>`;
  }).join('');
  return `<div class="build-head">
      <input id="build-search" class="search" type="search" placeholder="Search blocks and structures…" value="${esc(ui.buildSearch)}" autocomplete="off" />
      <div class="filter-row wrap">${chips}</div>
    </div>
    <div class="build-note"><b>${entries.length}</b> entries · Structures placed inside a Palbox territory are automated by your working Pals. Blocks snap to the grid and obey support rules.</div>
    <div class="build-grid" id="build-grid">${cards || '<div class="empty">Nothing matches that search.</div>'}</div>`;
}

// ---------------------------------------------------------------------------
// Pals: Palbox roster, Base management, Breeding and Codex
// ---------------------------------------------------------------------------
function palCard(ui: UI, pal: PalInstance): string {
  const g = ui.game, sp = PAL_BY_ID[pal.speciesId];
  if (!sp) return '';
  const st = palStats({ speciesId: sp.id, level: pal.level, traits: pal.traits || [], elements: pal.elements }, pal.name);
  const maxHp = Math.max(pal.maxHp || st.hp, 1);
  const hpPct = (pal.hp / maxHp) * 100;
  const bases = g.state.bases;
  const baseName = pal.baseId ? (bases.find(b => b.id === pal.baseId)?.name || 'Base') : '';
  const locLabel = pal.location === 'box' ? 'Palbox' : pal.location === 'companion' ? 'Companion' : `Working · ${esc(baseName)}`;
  const locCls = pal.location === 'box' ? '' : pal.location === 'companion' ? 'cyan' : 'green';
  const traits = (pal.traits || []).map(t => { const tr = TRAIT_BY_ID[t]; return `<span class="trait" title="${esc(tr?.desc || '')}">${esc(tr?.name || t)}</span>`; }).join('');
  const jobs = ['auto', ...sp.works].map(j => `<option value="${j}" ${pal.job === j ? 'selected' : ''}>${esc(JOB_NAMES[j] || j)}</option>`).join('');
  const workBtns = bases.length
    ? bases.map(b => `<button class="btn tiny ${pal.location === 'base' && pal.baseId === b.id ? 'on' : ''}" data-action="deploy_base" data-arg="${pal.uid}|${b.id}">${pal.location === 'base' && pal.baseId === b.id ? 'Working here' : 'Work at ' + esc(b.name)}</button>`).join('')
    : '<span class="muted small">Build a Palbox to assign base work</span>';
  const c = palPalette(sp);
  return `<div class="pal-card">
    <div class="pal-head">
      <span class="pal-ico">${palGlyph(sp)}</span>
      <div class="pal-title">
        <b>${esc(g.palDisplayName(pal))}</b>
        <small>${esc(sp.name)} · Lv.${pal.level} · ${pal.gender === 'M' ? '♂' : '♀'} · <span class="rar" style="color:${PAL_RARITY_COLORS[sp.rarity]}">${PAL_RARITY[sp.rarity]}</span></small>
        <div class="el-row">${elBadges(pal.elements?.length ? pal.elements : sp.elements)}<span class="loc ${locCls}">${locLabel}</span></div>
      </div>
      <span class="pal-num">#${String(sp.num).padStart(3, '0')}</span>
    </div>
    <div class="pal-bars">
      <div class="bar-row"><span>HP</span>${bar(hpPct, hpPct < 30 ? 'red' : 'green')}<em>${Math.ceil(pal.hp)}/${maxHp}</em></div>
      <div class="bar-row"><span>Morale</span>${bar(pal.morale, 'gold')}<em>${Math.round(pal.morale)}%</em></div>
      <div class="bar-row"><span>Hunger</span>${bar(pal.hunger, 'orange')}<em>${Math.round(pal.hunger)}%</em></div>
    </div>
    <div class="pal-stats"><span>ATK <b>${st.atk}</b></span><span>DEF <b>${st.def}</b></span><span>SPD <b>${st.spd}</b></span><span>WORK <b>${st.work}</b></span></div>
    <div class="pal-jobs" title="Base work abilities">${sp.works.map(j => `<span class="trait job">${esc(JOB_NAMES[j] || j)}</span>`).join('')}</div>
    ${traits ? `<div class="pal-jobs">${traits}</div>` : ''}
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
  const head = `<div class="stat-strip"><span><b>${state.pals.length}</b> Captured</span><span><b>${nBox}</b> In Palbox</span><span><b>${nBase}</b> Working</span><span><b>${nComp}/1</b> Companion</span><span><b>${Object.values(state.codex).filter(c => c.caught > 0).length}/180</b> Species caught</span></div>`;
  const hint = `<div class="note">Deploy one Pal as your <b>companion</b> to fight at your side. Deploy others to a <b>base</b> and they will walk to farms and stations inside the territory and work there. Pals level up at a Training Dummy. Heal fainted Pals with <b>Medicine</b>.</div>`;
  if (!pals.length) return head + hint + `<div class="empty">No Pals yet. Weaken a wild Pal, then throw a Pal Sphere at it (C on desktop, BALL on touch).</div>`;
  return head + hint + `<div class="pal-grid">${pals.map(p => palCard(ui, p)).join('')}</div>`;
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
    return `<div class="worker-row"><span class="pal-ico small">${palGlyph(sp)}</span><div><b>${esc(g.palDisplayName(p))}</b><small>Lv.${p.level} · ${stateTxt} · Job: ${esc(JOB_NAMES[p.job] || p.job)}</small><div class="bar-row"><span>HP</span>${bar(hpPct, hpPct < 30 ? 'red' : 'green')}<em>${Math.ceil(p.hp)}/${p.maxHp}</em></div></div><button class="btn tiny" data-action="box_pal" data-arg="${p.uid}">Recall</button></div>`;
  }).join('')}</div>` : `<div class="empty small">No Pals assigned to ${esc(base.name)}. Open the <b>Palbox</b> tab and press <b>Work at ${esc(base.name)}</b> on a captured Pal. Slots: ${def.slots}.</div>`;
  const eggsHtml = base.eggs.length ? `<div class="egg-list">${base.eggs.map(e => {
    const sp = PAL_BY_ID[e.speciesId]; const left = Math.max(0, e.readyAt - state.worldTime); const ready = left <= 0;
    return `<div class="egg-row"><span class="egg-ico">${icon('egg', sp ? palPalette(sp).main : '#e7c59a', palPalette(sp || PAL_SPECIES[0]).accent)}</span><div><b>${sp ? esc(sp.name) : 'Mystery Pal'} Egg · Lv.${e.level}</b><small>${esc(e.parentNames.join(' + '))} · ${e.traits.map(t => esc(TRAIT_BY_ID[t]?.name || t)).join(', ') || 'No traits'}</small></div><button class="btn tiny ${ready ? 'primary' : 'ghost'}" data-action="hatch" data-arg="${base.id}|${e.id}" ${ready ? '' : 'disabled'}>${ready ? 'Hatch' : `Warming ${Math.ceil(left)}s`}</button></div>`;
  }).join('')}</div>` : '';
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

function breedTab(ui: UI): string {
  const g = ui.game, state = g.state;
  const bases = state.bases;
  if (!bases.length) return `<div class="empty big"><div class="empty-ico">${icon('egg', '#e7c59a', '#f5a4c4', 'xbig')}</div><b>Breeding needs a base</b><p>Place a Palbox first. Then build a <b>Breeding Facility</b> and an <b>Incubator</b> inside its territory.</p></div>`;
  let base = bases.find(b => b.id === ui.activeBaseId) || bases[0];
  ui.activeBaseId = base.id;
  const hasFacility = state.structures.some(s => s.type === 'breeding_facility' && s.baseId === base.id);
  const hasIncubator = state.structures.some(s => s.type === 'incubator' && s.baseId === base.id);
  const boxPals = state.pals.filter(p => p.location === 'box');
  const tabs = bases.map(b => `<button class="chip ${b.id === base.id ? 'on' : ''}" data-action="base_select" data-arg="${b.id}">${esc(b.name)}</button>`).join('');
  const opt = (p: PalInstance) => `<option value="${p.uid}">${esc(g.palDisplayName(p))} · Lv.${p.level} · ${esc(PAL_BY_ID[p.speciesId]?.name || '')}</option>`;
  const enough = boxPals.length >= 2;
  const selA = boxPals[0]?.uid || '', selB = boxPals[1]?.uid || boxPals[0]?.uid || '';
  const form = enough ? `<div class="breed-form">
      <label class="select-wrap"><span>Parent A</span><select id="breed-a">${boxPals.map(opt).join('')}</select></label>
      <label class="select-wrap"><span>Parent B</span><select id="breed-b">${boxPals.map((p, i) => `<option value="${p.uid}" ${i === 1 ? 'selected' : ''}>${esc(g.palDisplayName(p))} · Lv.${p.level} · ${esc(PAL_BY_ID[p.speciesId]?.name || '')}</option>`).join('')}</select></label>
      <button class="btn primary" data-action="breed_btn" data-arg="${base.id}" ${hasFacility && hasIncubator && base.eggs.length < 6 ? '' : 'disabled'}>Breed Egg</button>
    </div>` : `<div class="empty small">You need at least two Pals stored in the Palbox (not deployed) to breed. Captured Pals go to the Palbox automatically.</div>`;
  const eggs = base.eggs.length ? `<div class="egg-list">${base.eggs.map(e => {
    const sp = PAL_BY_ID[e.speciesId]; const left = Math.max(0, e.readyAt - state.worldTime); const ready = left <= 0;
    return `<div class="egg-row"><span class="egg-ico">${icon('egg', sp ? palPalette(sp).main : '#e7c59a', '#f5a4c4')}</span><div><b>${sp ? esc(sp.name) : 'Mystery'} Egg · Lv.${e.level}</b><small>${esc(e.parentNames.join(' + '))} · ${e.traits.map(t => esc(TRAIT_BY_ID[t]?.name || t)).join(', ') || 'No traits yet'}${sp ? ` · ${e.elements.map(x => esc(ELEMENT_NAMES[x] || x)).join('/')}` : ''}</small></div><button class="btn tiny ${ready ? 'primary' : 'ghost'}" data-action="hatch" data-arg="${base.id}|${e.id}" ${ready ? '' : 'disabled'}>${ready ? 'Hatch' : `Warming ${Math.ceil(left)}s`}</button></div>`;
  }).join('')}</div>` : `<div class="empty small">No eggs in the incubator. The egg appears here and warms for 30 seconds.</div>`;
  void selA; void selB;
  return `<div class="filter-row wrap">${tabs}</div>
    <div class="note">Breed two Pals stored in the Palbox. The egg inherits one parent's species, can combine both parents' elements, and inherits up to three traits (with a chance of a new mutation). Hatching adds a new Pal to your Palbox.</div>
    <div class="req-row">
      <span class="req ${hasFacility ? 'ok' : 'miss'}">${icon('egg', '#e7c59a', '#f5a4c4', 'mini')} Breeding Facility ${hasFacility ? 'built ✓' : 'missing'}</span>
      <span class="req ${hasIncubator ? 'ok' : 'miss'}">${icon('incubator', '#8adcf0', '#fff0b3', 'mini')} Incubator ${hasIncubator ? 'built ✓' : 'missing'}</span>
      <span class="req ${boxPals.length >= 2 ? 'ok' : 'miss'}">${icon('crystal', '#5bd6ff', '#c9a8ff', 'mini')} ${boxPals.length} / 2 Pals in Palbox</span>
      <span class="req ${base.eggs.length < 6 ? 'ok' : 'miss'}">${base.eggs.length} / 6 Eggs</span>
    </div>
    ${form}
    <h4 class="sec-title">Eggs at ${esc(base.name)}</h4>
    ${eggs}`;
}

function codexTab(ui: UI): string {
  const codex = ui.game.state.codex;
  const filter = ui.codexFilter;
  const counts = { all: 0, seen: 0, caught: 0 };
  const list = PAL_SPECIES.filter(sp => {
    const c = codex[sp.id]; const seen = !!c?.seen, caught = (c?.caught || 0) > 0;
    if (seen) counts.seen++; if (caught) counts.caught++; counts.all++;
    if (filter === 'seen') return seen && !caught;
    if (filter === 'caught') return caught;
    if (filter === 'unknown') return !seen;
    return true;
  });
  let detail = '';
  const selSp = ui.codexSel ? PAL_BY_ID[ui.codexSel] : null;
  if (selSp) {
    const c = codex[selSp.id];
    if (c?.seen) {
      const pal = palPalette(selSp);
      const habitats = selSp.habitat.map(b => BIOMES.find(x => x.key === b)?.name || b).join(', ');
      const traitRows = selSp.works.map(j => `<span class="trait job">${esc(JOB_NAMES[j] || j)}</span>`).join('');
      detail = `<div class="codex-detail">
        <span class="pal-ico big">${palGlyph(selSp)}</span>
        <div class="codex-detail-mid">
          <b>#${String(selSp.num).padStart(3, '0')} ${esc(selSp.name)}</b>
          <small><span class="rar" style="color:${PAL_RARITY_COLORS[selSp.rarity]}">${PAL_RARITY[selSp.rarity]}</span> · Captured ${c.caught} · Capture rate ${Math.round(selSp.captureRate * 100)}%</small>
          <div class="el-row">${elBadges(selSp.elements)}${traitRows}</div>
          <p>${esc(selSp.desc)}</p>
          <small><b>Habitat:</b> ${esc(habitats)} · <b>Base stats:</b> HP ${selSp.base.hp} · ATK ${selSp.base.atk} · DEF ${selSp.base.def} · SPD ${selSp.base.spd} · WORK ${selSp.base.work}</small>
          <small><b>Partner:</b> ${pal.main} / ${pal.accent} colors. Weaken it below 40% HP and use a stronger sphere for hard captures.</small>
        </div>
      </div>`;
    } else detail = `<div class="codex-detail"><div class="codex-detail-mid"><b>Undiscovered species</b><small>Find and see this Pal in the Wildlands to unlock its entry.</small></div></div>`;
  }
  const cells = list.map(sp => {
    const c = codex[sp.id]; const seen = !!c?.seen; const caught = c?.caught || 0;
    const ico = seen ? palGlyph(sp) : palIcon('#3c4a5a', '#5d6e80', '?');
    return `<button class="codex-cell ${seen ? '' : 'unknown'} ${caught ? 'caught' : ''} ${ui.codexSel === sp.id ? 'sel' : ''}" data-action="codex_pick" data-arg="${sp.id}" title="${seen ? esc(sp.name) : 'Undiscovered'}">
      <span class="codex-num">#${String(sp.num).padStart(3, '0')}</span>
      <span class="codex-ico">${ico}</span>
      <span class="codex-name">${seen ? esc(sp.name) : '???'}</span>
      ${seen ? `<span class="codex-dots">${sp.elements.map(e => `<i style="background:${ELEMENT_COLORS[e]}"></i>`).join('')}${caught ? `<em>★ ${caught}</em>` : ''}</span>` : ''}
    </button>`;
  }).join('');
  const chips = [['all', 'All'], ['caught', 'Caught'], ['seen', 'Seen'], ['unknown', 'Undiscovered']].map(([k, label]) => `<button class="chip ${filter === k ? 'on' : ''}" data-action="codex_filter" data-arg="${k}">${label}</button>`).join('');
  return `<div class="stat-strip"><span><b>${counts.seen}/180</b> Seen</span><span><b>${counts.caught}/180</b> Caught</span><span><b>${Object.values(codex).reduce((a, c) => a + (c.caught || 0), 0)}</b> Total captures</span></div>
    <div class="filter-row wrap">${chips}</div>
    ${detail}
    <div class="codex-grid">${cells || '<div class="empty">No species match this filter.</div>'}</div>`;
}

function palsPanel(ui: UI): string {
  const tabs: [string, string][] = [['box', 'Palbox'], ['base', 'Base'], ['breed', 'Breeding'], ['codex', 'Codex']];
  const tabBar = `<div class="tab-bar">${tabs.map(([k, l]) => `<button class="tab ${ui.palTab === k ? 'on' : ''}" data-action="pal_tab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (ui.palTab === 'base') body = baseTab(ui);
  else if (ui.palTab === 'breed') body = breedTab(ui);
  else if (ui.palTab === 'codex') body = codexTab(ui);
  else body = palboxTab(ui);
  return tabBar + body;
}

// ---------------------------------------------------------------------------
// Inventory, pause, settings, help
// ---------------------------------------------------------------------------
function inventoryPanel(ui: UI): string {
  const tabs: [string, string][] = [['items', 'Pack'], ['craft', 'Crafting']];
  const tabBar = `<div class="tab-bar">${tabs.map(([k, l]) => `<button class="tab ${ui.invTab === k ? 'on' : ''}" data-action="inv_tab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  return tabBar + (ui.invTab === 'craft' ? craftTab(ui) : itemsTab(ui));
}

function pausePanel(ui: UI): string {
  const g = ui.game, st = g.state, p = st.player;
  const hours = Math.floor(st.sessionTime / 3600), mins = Math.floor((st.sessionTime % 3600) / 60);
  return `<div class="pause-info">
      <div><span>Explorer level</span><b>${p.level}</b></div>
      <div><span>Day</span><b>${g.dayNumber}</b></div>
      <div><span>World seed</span><b>${st.seed}</b></div>
      <div><span>Play time</span><b>${hours}h ${mins}m</b></div>
      <div><span>Base Pals</span><b>${st.pals.length}</b></div>
      <div><span>Objectives</span><b>${st.objectiveStage}/${18}</b></div>
    </div>
    <div class="menu-list">
      <button class="btn primary big" data-action="resume">Resume Adventure</button>
      <button class="btn" data-action="save">Save World</button>
      <button class="btn" data-panel="settings">Settings</button>
      <button class="btn" data-panel="help">How to Play</button>
      <a class="btn ghost" href="./library.html" target="_blank" rel="noopener">Asset Library ↗</a>
      <button class="btn danger" data-action="quit">Save &amp; Quit to Title</button>
    </div>
    <div class="note center">The game is paused while this menu is open. The world autosaves every 25 seconds to this browser.</div>`;
}

function settingsPanel(ui: UI): string {
  const s = ui.game.state?.settings || { quality: 'medium', sound: true, sensitivity: 1, invertY: false };
  const qbtn = (['low', 'medium', 'high'] as const).map(q => `<button class="seg-btn ${s.quality === q ? 'on' : ''}" data-action="quality" data-arg="${q}">${q === 'low' ? 'Low · Phones' : q === 'medium' ? 'Medium' : 'High · PC'}</button>`).join('');
  return `<div class="settings-grid">
      <div class="set-row"><div><b>Graphics quality</b><small>Low: ${QUALITY_SETTINGS.low.radius * 16}m view, no shadows · Medium: ${QUALITY_SETTINGS.medium.radius * 16}m, soft shadows · High: ${QUALITY_SETTINGS.high.radius * 16}m, sharp shadows</small></div>
        <div class="seg">${qbtn}</div></div>
      <div class="set-row"><div><b>Sound</b><small>Synthesized music, wind and effects</small></div><button class="btn small ${s.sound ? 'primary' : 'ghost'}" data-action="sound">${s.sound ? 'On' : 'Off'}</button></div>
      <div class="set-row"><div><b>Look sensitivity</b><small>Camera speed for mouse and touch</small></div><div class="slider-wrap"><input type="range" min="0.4" max="2.4" step="0.1" value="${s.sensitivity || 1}" data-slider="sens" /><span id="sens-val">${(+s.sensitivity || 1).toFixed(1)}×</span></div></div>
      <div class="set-row"><div><b>Invert Y</b><small>Flip vertical camera look</small></div><button class="btn small ${s.invertY ? 'primary' : 'ghost'}" data-action="invertY">${s.invertY ? 'On' : 'Off'}</button></div>
    </div>
    <div class="panel-foot"><button class="btn primary" data-action="settings_back">Back</button></div>`;
}

function helpPanel(_ui: UI): string {
  return `<div class="help-grid">
    <section><h4>Desktop controls</h4><ul class="keys">
      <li><kbd>W A S D</kbd><span>Move</span></li><li><kbd>Mouse</kbd><span>Look (click world to capture mouse)</span></li>
      <li><kbd>Left click</kbd><span>Mine / chop / place blocks / attack</span></li><li><kbd>Right click</kbd><span>Use item / place / interact</span></li>
      <li><kbd>Space</kbd><span>Jump</span></li><li><kbd>Shift</kbd><span>Sprint</span></li>
      <li><kbd>E</kbd><span>Interact with Palbox, stations, caches, beds</span></li><li><kbd>Q</kbd><span>Dodge roll</span></li>
      <li><kbd>C</kbd><span>Throw a Pal Sphere</span></li><li><kbd>R</kbd><span>Rotate structure while placing / eat selected food</span></li>
      <li><kbd>B</kbd><span>Build menu</span></li><li><kbd>I / Tab</kbd><span>Pack &amp; crafting</span></li>
      <li><kbd>P</kbd><span>Pals, Base and Codex</span></li><li><kbd>M</kbd><span>Open Base management</span></li>
      <li><kbd>1 – 8 / Wheel</kbd><span>Select hotbar slot</span></li><li><kbd>Esc</kbd><span>Close menu / pause</span></li>
    </ul></section>
    <section><h4>Touch controls</h4><ul class="keys">
      <li><kbd>Left pad</kbd><span>Move (touch anywhere in the left lower area)</span></li><li><kbd>Right swipe</kbd><span>Look around</span></li>
      <li><kbd>MINE</kbd><span>Hold to mine the block at your crosshair</span></li><li><kbd>HIT</kbd><span>Attack with tool or weapon</span></li>
      <li><kbd>BALL</kbd><span>Throw a Pal Sphere at the targeted wild Pal</span></li><li><kbd>E</kbd><span>Interact with a nearby structure</span></li>
      <li><kbd>USE</kbd><span>Eat / use selected item, or rotate while placing</span></li><li><kbd>PLACE</kbd><span>Place the selected block or ghost structure</span></li>
      <li><kbd>JUMP / DODGE / RUN</kbd><span>Jump, dodge roll, toggle sprint</span></li>
    </ul></section>
    <section><h4>How to survive and thrive</h4><ol class="steps">
      <li><b>Gather:</b> hold MINE on a tree to collect wood. Craft planks and tools in PACK → Crafting. Place a Workbench from BUILD.</li>
      <li><b>Mine deeper:</b> stone opens copper, iron, silver, gold and platinum at depth. Use torches in caves. Bedrock at depth 200 is unbreakable.</li>
      <li><b>Catch Pals:</b> weaken a wild Pal, then throw a sphere. Fire Pals live in the desert and Cinderpeak, Ice Pals in the tundra, Water Pals on coasts, Electric Pals in highlands and jungle, Dark Pals in swamps.</li>
      <li><b>Build a base:</b> place a Palbox. Deploy Pals to work there. Build a Logging Station, Mining Station, Farm Plot, Furnace, Sawmill, Generator and Warehouse. Workers walk to each station and produce goods into base storage.</li>
      <li><b>Upgrade the Palbox:</b> open the Base tab. Each level expands the territory radius and worker slots, up to level 8 with 60 slots.</li>
      <li><b>Survive the night:</b> zombies spawn after 19:00. Build walls, Spike Traps, Turrets and a Watchtower. Keep combat Pals at the base. On even days a raid warning appears before 20:00. Exploding zombies blast walls, and some undead break blocks to reach you.</li>
      <li><b>Breed:</b> build a Breeding Facility and Incubator. Pair two stored Pals for an egg that inherits species, elements and traits.</li>
      <li><b>Grow stronger:</b> craft better tools and armor, clear treasure caches, explore dungeons and defeat Alpha and Legendary Pals and Raid Bosses for Monster Cores and Legendary Ore.</li>
    </ol></section>
    <section><h4>Credits &amp; links</h4>
      <p class="small">PALBOUND: WILDLANDS is an original voxel survival sandbox. All 3D models, terrain textures, icons, sounds and music are generated by the game's own code. No third-party game assets are bundled.</p>
      <div class="link-row">
        <a class="btn small" href="https://github.com/itskidd03-byte/palbound-wildlands" target="_blank" rel="noopener">Source on GitHub ↗</a>
        <a class="btn small" href="./library.html" target="_blank" rel="noopener">Original Asset Library ↗</a>
      </div>
      <p class="small">Reference packs used for style research and listed in the asset library: EpicVoxel Low Poly Voxel Nature Pack, Mint Fantasy Creatures &amp; Monsters, Low Poly Cave Pack, Voxel Play 4, Stylized Low Poly Forest &amp; Village Pack, Facet Voxel Terrain Editor. Check each pack's license before importing any third-party asset.</p>
    </section>
  </div>`;
}

/** Returns the title and body for the currently open panel. */
export function renderPanelContent(ui: UI): { title: string; sub: string; body: string } {
  switch (ui.panel) {
    case 'inventory': return { title: 'Pack & Crafting', sub: 'Select hotbar items, craft tools and manage equipment', body: inventoryPanel(ui) };
    case 'build': return { title: 'Build', sub: 'Blocks, furniture, production, Pal facilities and defenses', body: buildPanel(ui) };
    case 'pals': return { title: 'Pals', sub: 'Palbox roster, base automation, breeding and encyclopedia', body: palsPanel(ui) };
    case 'pause': return { title: 'Paused', sub: 'Take a breath, explorer', body: pausePanel(ui) };
    case 'settings': return { title: 'Settings', sub: 'Graphics, sound and controls', body: settingsPanel(ui) };
    case 'help': return { title: 'How to Play', sub: 'Controls, survival tips and credits', body: helpPanel(ui) };
    default: return { title: '', sub: '', body: '' };
  }
}

export { PAL_TRAITS };
