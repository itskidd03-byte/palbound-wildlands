import type { UI } from './ui';
import {
  ELEMENT_COLORS, ELEMENT_NAMES, JOB_NAMES, DAY_LENGTH,
} from '../data';
import { PAL_BY_ID, PAL_RARITY, PAL_RARITY_COLORS, TRAIT_BY_ID, palPalette, type PalSpecies } from '../paldata';
import {
  allPaldexSpecies, getPaldexEntry, paldexEnsurePortrait, paldexFillPortraits, paldexStats, paldexStatusLabel,
  paldexIsLegendary, paldexMountText, paldexHabitatText, paldexCombatRole, paldexParentNames, paldexOffspring, paldexDiscovered, palOwnedCount,
  ELEMENT_GLYPH, ELEMENT_STRONG, ELEMENT_WEAK, paldexDescription,
} from '../paldex';
import { MUTATION_BY_ID } from '../genetics';
import { SADDLES, saddleFits } from '../frontier';
import { codexElementStatus } from '../expansions-runtime';
import { palIcon } from './icons';
import type { Element } from '../types';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const pad4 = (n: number): string => String(Math.max(0, Math.floor(n || 0))).padStart(4, '0');
const dayOf = (t?: number): string => `Day ${Math.floor((t || 0) / DAY_LENGTH) + 1}`;

const DEX_FILTERS: [string, string][] = [
  ['all', 'All Pals'], ['caught', 'Caught'], ['bred', 'Bred'], ['hybrid', 'Hybrids'], ['undiscovered', 'Undiscovered'],
  ['combat', 'Combat'], ['working', 'Working'], ['mount', 'Mounts'], ['legendary', 'Legendary'],
];

function rarityLabel(sp: PalSpecies): string {
  const base = PAL_RARITY[sp.rarity] || 'Common';
  if (sp.hybrid) {
    if (sp.mutations?.includes('legendary_hybrid')) return 'Legendary Hybrid';
    if (sp.rarity >= 2) return 'Rare Hybrid';
    return `${base} Hybrid`;
  }
  return base;
}
function rarityColor(sp: PalSpecies): string {
  if (sp.mutations?.includes('legendary_hybrid')) return '#ffd54a';
  return PAL_RARITY_COLORS[sp.rarity] || '#9fb4c4';
}
function elBadge(e: Element, mini = false): string {
  return `<span class="pal-el ${mini ? 'mini' : ''}" style="--el:${ELEMENT_COLORS[e] || '#8fa8b8'}" title="${esc(ELEMENT_NAMES[e] || e)}"><i>${ELEMENT_GLYPH[e] || '✦'}</i>${mini ? '' : esc(ELEMENT_NAMES[e] || e)}</span>`;
}
function statBar(pct: number, cls = ''): string {
  return `<i class="mini-bar ${cls}"><b style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></b></i>`;
}
function isDisc(st: any, sp: PalSpecies): boolean {
  return paldexDiscovered(st, sp);
}

function progressHeader(ui: UI): string {
  const g = ui.game, st = g.state;
  const s = paldexStats(st);
  const goalHtml = (() => {
    const elStatus = codexElementStatus(g);
    const elAll = elStatus.every(e => e.ok);
    return `<div class="codex-goal ${st.codexGoal ? 'done' : ''}">
      <div><b>Element Research Goal: catch one Pal of every element</b>
        <small>${st.codexGoal ? 'Reward claimed. Every element is in your Paldex.' : 'Reward: 500 gold + 1 Monster Core + 200 XP (claimed once)'}</small>
        <div class="el-row">${elStatus.map(e => `<span class="el ${e.ok ? 'ok' : 'miss'}" style="--el:${ELEMENT_COLORS[e.el as keyof typeof ELEMENT_COLORS]}">${e.ok ? '✓ ' : ''}${esc(ELEMENT_NAMES[e.el as keyof typeof ELEMENT_NAMES] || e.el)}</span>`).join('')}</div>
      </div>
      <button class="btn small ${st.codexGoal ? 'ghost' : elAll ? 'primary' : 'ghost'}" data-action="codex_claim" ${st.codexGoal || !elAll ? 'disabled' : ''}>${st.codexGoal ? 'Claimed ✓' : elAll ? 'Claim Reward' : 'Catch all elements'}</button>
    </div>`;
  })();
  return `${goalHtml}
    <div class="paldex-hero">
      <div class="paldex-hero-top">
        <div><b>Collection progress</b><small>${s.discovered} of ${s.totalKnown} species discovered · each base Pal and every new hybrid has one permanent entry</small></div>
        <span class="paldex-pct">${s.completion.toFixed(s.completion >= 99.95 ? 0 : 1)}%</span>
      </div>
      ${statBar(s.completion, 'cyan')}
      <div class="paldex-stats">
        <span><b>${s.totalKnown}</b>Known species</span>
        <span><b>${s.discovered}</b>Discovered</span>
        <span><b>${s.caughtSpecies}</b>Species caught</span>
        <span><b>${s.caughtTotal}</b>Total captures</span>
        <span><b>${s.bredSpecies}</b>Species bred</span>
        <span><b>${s.hybridTotal}</b>Hybrids registered</span>
        <span><b>${s.hybridDiscovered}</b>Hybrids discovered</span>
        <span><b>${s.legendary}</b>Legendary found</span>
        <span><b>${s.fullyResearched}</b>Fully researched</span>
      </div>
    </div>`;
}

function detailHtml(ui: UI, sp: PalSpecies): string {
  const g = ui.game, st = g.state;
  let e = getPaldexEntry(st, sp.id);
  const disc = isDisc(st, sp);
  if (!disc) {
    return `<div class="paldex-detail unknown">
      <div class="paldex-detail-art"><span class="dex-silhouette big">${palIcon('#22364a', '#3d5a73', '?')}</span><span class="dex-num big">#${pad4(sp.num)}</span></div>
      <div class="paldex-detail-mid">
        <div class="paldex-detail-head"><b>#${pad4(sp.num)} ???</b><span class="pill">Undiscovered</span><button class="btn tiny ghost" data-action="pal_pick" data-arg="">Close</button></div>
        <p class="muted">This species entry is hidden. Catch, breed or encounter this Pal in the Wildlands to reveal its portrait, name, description, elemental types, habitat, combat data, work abilities and mount information.</p>
        <div class="paldex-facts">
          <span>Name: <b>???</b></span><span>Elements: <b>???</b></span><span>Habitat: <b>???</b></span><span>Rarity: <b>???</b></span>
        </div>
      </div>
    </div>`;
  }
  const portrait = paldexEnsurePortrait(st, sp) || e?.portrait || '';
  e = getPaldexEntry(st, sp.id);
  const status = paldexStatusLabel(e);
  const combatRole = e?.combatRole || paldexCombatRole(sp);
  const strong = [...new Set<Element>(sp.elements.flatMap(el => ELEMENT_STRONG[el] || []))];
  const weak = [...new Set<Element>(sp.elements.flatMap(el => ELEMENT_WEAK[el] || []))];
  const traitNames = (e?.traits && e.traits.length ? e.traits : (sp.mutations || [])).map(m => MUTATION_BY_ID[m]?.name || TRAIT_BY_ID[m]?.name || m);
  const mutNames = (e?.mutations?.length ? e.mutations : (sp.mutations || [])).map(m => MUTATION_BY_ID[m]?.name || m);
  const saddles = SADDLES.filter(s => saddleFits(sp, s)).map(s => s.name);
  const works = (sp.works || []).map(j => `<span class="trait job" title="${esc(j)}">${esc(JOB_NAMES[j] || j)}</span>`).join('') || '<span class="muted small">No base work abilities</span>';
  const parents = paldexParentNames(sp);
  const parentRows = (sp.parentSpecies || []).map((id, i) => {
    const p = PAL_BY_ID[id];
    return p ? `<button class="btn tiny ghost" data-action="pal_pick" data-arg="${esc(id)}">#${pad4(p.num)} ${esc(parents[i] || p.name)}</button>` : `<span class="chip">${esc(parents[i] || id)}</span>`;
  }).join(' ');
  const offspring = paldexOffspring(st, sp.id);
  const offspringRow = offspring.length
    ? offspring.slice(0, 8).map(o => `<button class="btn tiny ghost" data-action="pal_pick" data-arg="${esc(o.id)}">#${pad4(o.num)} ${esc(o.name)}</button>`).join(' ')
    : '';
  const genes: string[] = [];
  if (sp.secondArch) genes.push(`Secondary body: ${sp.secondArch}`);
  if (sp.parts?.length) genes.push(`Body features: ${sp.parts.join(', ')}`);
  if (mutNames.length) genes.push(`Mutations: ${mutNames.join(', ')}`);
  if (sp.bodyScale) genes.push(`Body scale ×${sp.bodyScale}`);
  if (traitNames.length && !mutNames.length) genes.push(`Traits: ${traitNames.join(', ')}`);
  const breeding = sp.hybrid
    ? `<div class="paldex-fact"><span>Generation</span><b>Gen ${sp.generation || 1} hybrid</b></div>
       <div class="paldex-fact"><span>Parents</span><div class="pal-jobs">${parentRows || '<span class="muted small">Unknown parentage</span>'}</div></div>
       <div class="paldex-fact"><span>Inherited genes</span><b>${esc(genes.join(' · ') || 'Blended parent traits')}</b></div>
       ${e?.eggMove ? `<div class="paldex-fact"><span>Egg move</span><b>${esc(String(e.eggMove).replace(/_/g, ' '))}</b></div>` : ''}`
    : `<div class="paldex-fact"><span>Classification</span><b>Base species · not a hybrid</b></div>
       <div class="paldex-fact"><span>Bred discoveries</span><div class="pal-jobs">${offspringRow || '<span class="muted small">No hybrid offspring discovered from this species yet. Breed it to create a new numbered hybrid entry.</span>'}</div></div>
       <div class="paldex-fact"><span>Genetic profile</span><b>${esc(genes.join(' · ') || 'Stable base genome')}</b></div>`;
  const elHtml = sp.elements.map(el => elBadge(el)).join('');
  return `<div class="paldex-detail">
    <div class="paldex-detail-art">
      ${portrait ? `<img src="${portrait}" alt="${esc(sp.name)} Paldex portrait" draggable="false" />` : `<span class="dex-silhouette big">${palIcon(palPalette(sp).main, palPalette(sp).accent, '❖')}</span>`}
      <span class="dex-num big">#${pad4(sp.num)}</span>
    </div>
    <div class="paldex-detail-mid">
      <div class="paldex-detail-head">
        <b>#${pad4(sp.num)} ${esc(sp.name)}</b>
        ${sp.hybrid ? `<span class="pill hybrid">Gen ${sp.generation || 1} Hybrid</span>` : sp.variant > 0 ? `<span class="pill">Variant ${sp.variant}</span>` : ''}
        <span class="rar" style="color:${rarityColor(sp)}">${esc(rarityLabel(sp))}</span>
        <span class="dex-status ${status.cls}">${esc(status.label)}</span>
        <button class="btn tiny ghost" data-action="pal_pick" data-arg="">Close</button>
      </div>
      <div class="el-row">${elHtml}</div>
      <p class="paldex-desc">${esc(e?.desc || paldexDescription(sp))}</p>
      <div class="paldex-section">
        <h5>Habitat</h5>
        <p>${esc(paldexHabitatText(sp))}</p>
      </div>
      <div class="paldex-section">
        <h5>Combat information</h5>
        <div class="paldex-facts">
          <span>Role: <b>${esc(combatRole)}</b></span>
          <span>Ability: <b>${esc(sp.combatAbility || 'Elemental Burst')}</b></span>
          <span>Strengths: <b>${strong.length ? strong.map(x => esc(ELEMENT_NAMES[x] || x)).join(', ') : 'None'}</b></span>
          <span>Weaknesses: <b>${weak.length ? weak.map(x => esc(ELEMENT_NAMES[x] || x)).join(', ') : 'None'}</b></span>
          <span>Base stats: <b>HP ${sp.base.hp} · ATK ${sp.base.atk} · DEF ${sp.base.def} · SPD ${sp.base.spd} · WORK ${sp.base.work}</b></span>
          <span>Capture rate: <b>${Math.round(sp.captureRate * 100)}%</b></span>
        </div>
      </div>
      <div class="paldex-section">
        <h5>Work abilities</h5>
        <div class="pal-jobs">${works}</div>
      </div>
      <div class="paldex-section">
        <h5>Mount information</h5>
        <p>${esc(paldexMountText(sp))}${sp.hybrid ? ' · Hybrid mount traits inherited from both parents' : ''}</p>
        <small class="muted">Saddles that fit: ${esc(saddles.join(', ') || 'none')}</small>
      </div>
      <div class="paldex-section">
        <h5>Breeding information</h5>
        <div class="paldex-facts">${breeding}</div>
      </div>
      <div class="paldex-section">
        <h5>Collection status</h5>
        <div class="paldex-facts">
          <span>Discovered: <b>${e?.discoveredAt ? dayOf(e.discoveredAt) : '—'}</b></span>
          <span>Caught: <b>${e?.caught ? `${e.caught} time${e.caught === 1 ? '' : 's'}${e.caughtAt ? ` · first on ${dayOf(e.caughtAt)}` : ''}` : 'Not caught yet'}</b></span>
          <span>Bred: <b>${e?.bred ? `${e.bred} time${e.bred === 1 ? '' : 's'}${e.bredAt ? ` · first on ${dayOf(e.bredAt)}` : ''}` : (sp.hybrid ? 'Discovered before breeding records' : 'Not bred')}</b></span>
          <span>Research: <b>${Math.round(e?.research || 0)}%${(e?.research || 0) >= 100 ? ' · Fully researched' : ''}</b></span>
        </div>
        ${statBar(e?.research || 0, 'gold')}
      </div>
    </div>
  </div>`;
}

export function paldexPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const entries = st.paldex?.entries || {};
  const all = allPaldexSpecies(st).sort((a, b) => a.num - b.num);
  const filter = ui.paldexFilter || 'all';
  const el = ui.paldexElement || 'all';
  const rar = ui.paldexRarity || 'all';
  const q = (ui.paldexSearch || '').trim().toLowerCase();
  const numMatch = /^#?0*(\d+)$/.exec(q);
  const qNum = numMatch ? Number(numMatch[1]) : null;
  const list = all.filter(sp => {
    const e = entries[sp.id];
    const disc = isDisc(st, sp);
    const caught = Math.max(e?.caught || st.codex?.[sp.id]?.caught || 0, palOwnedCount(st, sp.id));
    const bred = e?.bred || 0;
    if (filter === 'caught' && !(caught > 0)) return false;
    if (filter === 'bred' && !(bred > 0)) return false;
    if (filter === 'hybrid' && !sp.hybrid) return false;
    if (filter === 'undiscovered' && disc) return false;
    if (filter === 'combat' && !(disc && (sp.base.atk >= 12 || paldexIsLegendary(sp)))) return false;
    if (filter === 'working' && !(disc && (sp.works || []).length > 0)) return false;
    if (filter === 'mount' && !(disc && (sp.mounts || []).length > 0)) return false;
    if (filter === 'legendary' && !paldexIsLegendary(sp)) return false;
    if (el !== 'all' && !sp.elements.includes(el as Element)) return false;
    if (rar !== 'all' && sp.rarity !== Number(rar)) return false;
    if (q) {
      if (qNum !== null) { if (sp.num !== qNum) return false; }
      else if (!disc || !sp.name.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  const per = 36;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const page = Math.max(0, Math.min(pages - 1, ui.paldexPage || 0));
  ui.paldexPage = page;
  const pageList = list.slice(page * per, page * per + per);
  // lazy portrait generation only for visible discovered species (and the selected profile)
  paldexFillPortraits(st, pageList.filter(sp => isDisc(st, sp)));
  const selSp: PalSpecies | null = ui.paldexSel ? (PAL_BY_ID[ui.paldexSel] || Object.values(st.hybrids || {}).find(h => h.id === ui.paldexSel) || null) : null;
  const detail = selSp ? detailHtml(ui, selSp) : '';
  const cards = pageList.map(sp => {
    const e = entries[sp.id];
    const disc = isDisc(st, sp);
    const caught = Math.max(e?.caught || st.codex?.[sp.id]?.caught || 0, palOwnedCount(st, sp.id));
    const bred = e?.bred || 0;
    const portrait = disc ? (e?.portrait || '') : '';
    const badges = disc ? [
      caught > 0 ? `<em class="dex-b caught">★ ${caught}</em>` : '',
      bred > 0 ? `<em class="dex-b bred">Bred${bred > 1 ? ` ×${bred}` : ''}</em>` : '',
      sp.hybrid ? `<em class="dex-b hybrid">Gen ${sp.generation || 1}</em>` : '',
      paldexIsLegendary(sp) ? `<em class="dex-b legend">Legendary</em>` : '',
    ].join('') : '';
    return `<button class="paldex-card ${disc ? '' : 'unknown'} ${caught > 0 ? 'caught' : ''} ${sp.hybrid ? 'hybrid' : ''} ${ui.paldexSel === sp.id ? 'sel' : ''}" data-action="pal_pick" data-arg="${esc(sp.id)}" title="${disc ? esc(`#${pad4(sp.num)} ${sp.name}`) : `#${pad4(sp.num)} Undiscovered`}">
      <span class="dex-num">#${pad4(sp.num)}</span>
      <span class="dex-art">${disc && portrait ? `<img src="${portrait}" alt="${esc(sp.name)} Paldex portrait" loading="lazy" draggable="false" />` : `<span class="dex-silhouette">${palIcon('#22364a', '#3d5a73', disc ? '❖' : '?')}</span>`}</span>
      <span class="dex-name">${disc ? esc(sp.name) : '???'}</span>
      <span class="dex-meta">${disc ? sp.elements.map(x => elBadge(x, true)).join('') + `<em class="dex-rar" style="color:${rarityColor(sp)}">${esc(rarityLabel(sp))}</em>` : '<em class="dex-unknown">Undiscovered</em>'}</span>
      <span class="dex-badges">${badges}</span>
    </button>`;
  }).join('');
  const pager = pages > 1 ? `<div class="bag-pager"><button class="btn tiny" data-action="pal_page" data-arg="-1" ${page <= 0 ? 'disabled' : ''}>◀ Prev</button><span>Page ${page + 1} of ${pages} · entries ${page * per + 1}–${Math.min(list.length, page * per + per)} of ${list.length}</span><button class="btn tiny" data-action="pal_page" data-arg="1" ${page >= pages - 1 ? 'disabled' : ''}>Next ▶</button></div>` : '';
  const chips = DEX_FILTERS.map(([k, label]) => `<button class="chip ${filter === k ? 'on' : ''}" data-action="pal_filter" data-arg="${k}">${label}</button>`).join('');
  const elOpts = [['all', 'All elements'], ...Object.keys(ELEMENT_NAMES).map(k => [k, ELEMENT_NAMES[k as Element]])].map(([k, l]) => `<option value="${k}" ${el === k ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const rarOpts = [['all', 'All rarities'], ['0', 'Common'], ['1', 'Uncommon'], ['2', 'Rare'], ['3', 'Legendary']].map(([k, l]) => `<option value="${k}" ${rar === k ? 'selected' : ''}>${esc(l)}</option>`).join('');
  return `${progressHeader(ui)}
    <div class="paldex-toolbar">
      <input id="paldex-search" class="search" type="search" placeholder="Search species name or #number…" value="${esc(ui.paldexSearch || '')}" autocomplete="off" />
      <select class="paldex-select" data-change="palel" aria-label="Filter by element">${elOpts}</select>
      <select class="paldex-select" data-change="palrar" aria-label="Filter by rarity">${rarOpts}</select>
    </div>
    <div class="filter-row wrap paldex-chips">${chips}</div>
    ${detail}
    <div class="paldex-grid-head"><b>${list.length}</b> entr${list.length === 1 ? 'y' : 'ies'} · ${filter === 'undiscovered' ? 'hidden entries show only their number and silhouette' : 'tap a card to open its full creature profile'}</div>
    <div class="paldex-grid">${cards || `<div class="empty">No species match these filters. Try All Pals or clear the search.</div>`}</div>
    ${pager}`;
}
