import type { UI } from './ui';
import { ITEMS, STRUCTURE_DEFS, itemName, parseCost, countLogs, RECIPE_MAP } from '../data';
import { HUMAN_JOBS, HUMAN_TRAITS, HUMAN_SKILL_KEYS, HUMAN_PREFS } from '../econ-defs';
import {
  humanBuyPrice, humanSellPrice, econUpgradeInfo, econCostText, econIsPieceType, econIsChestType,
  wornJewelry, econBaseHasTradePost, econBaseRoute, econTradeFocus,
} from '../econ-runtime';
import { itemValue } from '../social';
import { icon } from './icons';
import type { HumanWorker, Cost, IconShape } from '../types';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

function miniBar(pct: number, cls = ''): string {
  return `<i class="mini-bar ${cls}"><b style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></b></i>`;
}
function itemIcon(id: string): string {
  if (id === 'anywood' || id === 'wood') return icon('log', '#8a5a32', '#6b9d3f');
  const d = ITEMS[id]; return d ? icon(d.shape, d.c1, d.c2) : icon('cube', '#9aa5b1', '#d5dde5');
}
function costRow(cost: Cost[] | undefined, inv: Record<string, number>): string {
  return (cost || []).map(c => {
    const have = c.item === 'anywood' ? countLogs(inv) : c.item === 'wood' ? Object.entries(inv).reduce((n, [k, v]) => n + (k === 'wood' || k.endsWith('_log') ? v : 0), 0) : (inv[c.item] || 0);
    const ok = have >= c.count;
    return `<span class="cost ${ok ? 'ok' : 'miss'} compact" title="${esc(itemName(c.item))}: ${have} / ${c.count}">${itemIcon(c.item)}<span>${c.count} ${esc(itemName(c.item))}</span></span>`;
  }).join('');
}
const jobName = (k: string): string => HUMAN_JOBS.find(j => j.key === k)?.name || k;
const prefLabel: Record<string, string> = { gems: 'gemstones', jewelry: 'jewelry', food: 'food', materials: 'building materials', tools: 'tools & weapons', books: 'books & curios' };
const PREF_ICON: Record<string, [IconShape, string, string]> = {
  gems: ['gem', '#ff7d9c', '#9fe7ff'], jewelry: ['ring', '#ffd24a', '#fff4b0'], food: ['flame', '#a35a3a', '#ffb347'],
  materials: ['cube', '#9aa8b6', '#d9b382'], tools: ['hammer', '#e4c36f', '#fff2c4'], books: ['cloth', '#b9884f', '#f1e3c4'],
};

// ---------------------------------------------------------------------------
// Crew panel: workers, jobs, bases, equipment, capture guide
// ---------------------------------------------------------------------------
export function crewPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const tab = ui.crewTab || 'workers';
  const humans = st.humans || [];
  const bases = st.bases || [];
  const tabs = `<div class="tab-bar">
    <button class="tab ${tab === 'workers' ? 'on' : ''}" data-action="crew_tab" data-arg="workers">Workforce · ${humans.length}</button>
    <button class="tab ${tab === 'market' ? 'on' : ''}" data-action="crew_tab" data-arg="market">Base Market</button>
    <button class="tab ${tab === 'guide' ? 'on' : ''}" data-action="crew_tab" data-arg="guide">Capture Guide</button>
  </div>`;
  if (tab === 'market') return tabs + `<div class="market-tabs-note"><button class="btn small cyan" data-action="open_market">Open Full Market &amp; Trade Routes</button></div>` + marketPanel(ui, true);
  if (tab === 'guide') return tabs + captureGuide(ui);

  const nets = (st.inv.recruit_net || 0) + (st.inv.master_net || 0);
  const strip = `<div class="stat-strip">
    <span><b>${humans.length}</b> Recruited humans</span>
    <span><b>${nets}</b> Recruit nets in bag</span>
    <span><b>${st.econ?.tradeRoutes?.length || 0}</b> Trade routes</span>
    <span><b>${wornJewelry(g) ? `${Math.round((wornJewelry(g)!.bonus) * 100)}%` : '0%'}</b> Jewelry charisma</span>
    <span><b>${st.gold}</b> Gold</span>
  </div>`;
  if (!humans.length) {
    return tabs + strip + `<div class="empty big"><div class="empty-ico">${icon('trap', '#e4c36f', '#d9a683', 'xbig')}</div><b>No humans recruited yet</b>
      <p>Find villagers, traders, guards or bandits in the world. Weaken a human until their health is low, then select a <b>Recruit Net</b> in your hotbar and press <b>C</b> / the <b>BALL</b> button / right-click to capture them. Captured humans join your crew, keep their own inventory, stats and skills, and travel to the base you assign.</p>
      <div class="filter-row wrap"><button class="btn small cyan" data-action="crew_tab" data-arg="guide">Open Capture Guide</button><button class="btn small" data-panel="inventory" data-action="inv_tab" data-arg="craft">Craft nets</button></div>
    </div>`;
  }
  const baseOpts = (h: HumanWorker): string => bases.length
    ? bases.map(b => `<option value="${b.id}" ${h.baseId === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')
    : '<option value="">No base built</option>';
  const equipables = Object.keys(st.inv).filter(id => (st.inv[id] || 0) > 0 && ITEMS[id] && (ITEMS[id].tool || ITEMS[id].category === 'weapon' || ITEMS[id].category === 'armor')).slice(0, 16);
  const cards = humans.map(h => {
    const m = g.npcs.find(n => n.faction === 'recruited' && n.humanId === h.id);
    const hpPct = h.maxHp ? (h.hp / h.maxHp) * 100 : 0;
    const topSkills = HUMAN_SKILL_KEYS.slice().sort((a, b) => (h.skills[b] || 0) - (h.skills[a] || 0));
    const skills = topSkills.map(k => {
      const lv = h.skills[k] || 1;
      return `<span class="trait job ${k === h.job ? 'on' : ''}" title="${esc(jobName(k))}: Lv.${lv} — ${esc(HUMAN_JOBS.find(j => j.key === k)?.desc || '')}">${esc(jobName(k))} <b>Lv.${lv}</b></span>`;
    }).join('');
    const traits = (h.traits || []).map(t => { const td = HUMAN_TRAITS.find(x => x.key === t); return `<span class="trait alpha" title="${esc(td?.desc || '')}">${esc(td?.name || t)}</span>`; }).join('');
    const prefs = (h.prefs || []).map(p => `<span class="chip on" title="Pays more for ${esc(prefLabel[p] || p)}">${icon(PREF_ICON[p]?.[0] || 'star', PREF_ICON[p]?.[1] || '#ffd24a', PREF_ICON[p]?.[2] || '#fff4b0', 'mini')} ${esc(prefLabel[p] || p)}</span>`).join('');
    const jobOpts = HUMAN_JOBS.map(j => `<option value="${j.key}" ${h.job === j.key ? 'selected' : ''}>${esc(j.name)}</option>`).join('');
    const eqRow = h.equipment.length
      ? h.equipment.map(id => `<button class="btn tiny" data-action="human_unequip" data-arg="${h.id}|${id}" title="Click to return to your bag">${itemIcon(id)} ${esc(itemName(id))} ✕</button>`).join('')
      : '<span class="muted small">No equipment. Equip a tool, weapon or armor from your bag to raise work and combat power.</span>';
    const eqGive = equipables.length
      ? `<div class="filter-row wrap">${equipables.map(id => `<button class="btn tiny ghost" data-action="human_equip" data-arg="${h.id}|${id}" title="Give ${esc(ITEMS[id].name)} to ${esc(h.name)}">+ ${esc(ITEMS[id].name)} ×${st.inv[id]}</button>`).join('')}</div>`
      : '';
    const invKinds = Object.entries(h.inventory || {}).filter(([, n]) => n > 0);
    const invRow = invKinds.length ? invKinds.slice(0, 10).map(([id, n]) => `<span class="trait" title="${esc(itemName(id))}">${itemIcon(id)} ${esc(itemName(id))} ×${n}</span>`).join('') : '<span class="muted small">Carries no goods yet.</span>';
    return `<div class="pal-card crew-card">
      <div class="pal-head">
        <span class="pal-ico">${icon('armor', '#e4c36f', '#d9a683')}</span>
        <div class="pal-title"><b>${esc(h.name)}</b>
          <small>Lv.${h.level} · ${esc(jobName(h.job))} · ${esc(m ? (h.status || 'At base') : 'Waiting for a base')}</small>
          <div class="el-row"><span class="loc ${m ? 'green' : ''}">${m ? 'On site' : bases.length ? 'Unassigned' : 'No base'}</span>${h.resting ? '<span class="loc gold">Resting</span>' : ''}</div>
        </div>
        <span class="pal-num">${icon('armor', '#8fe9ff', '#ffffff', 'mini')}</span>
      </div>
      <div class="pal-bars">
        <div class="bar-row"><span>Health</span>${miniBar(hpPct, hpPct < 30 ? 'red' : 'green')}<em>${Math.ceil(h.hp)}/${h.maxHp}</em></div>
        <div class="bar-row"><span>Morale</span>${miniBar(h.morale, 'gold')}<em>${Math.round(h.morale)}%</em></div>
        <div class="bar-row"><span>Loyalty</span>${miniBar(h.loyalty, 'cyan')}<em>${Math.round(h.loyalty)}%</em></div>
        <div class="bar-row"><span>Hunger</span>${miniBar(h.hunger, 'orange')}<em>${Math.round(h.hunger)}%</em></div>
        <div class="bar-row"><span>Stamina</span>${miniBar(h.stamina, 'cyan')}<em>${Math.round(h.stamina)}%</em></div>
      </div>
      <div class="pal-edit">
        <label class="select-wrap"><span>Job</span><select data-change="humanjob" data-id="${h.id}">${jobOpts}</select></label>
        <label class="select-wrap"><span>Base</span><select data-change="humanbase" data-id="${h.id}">${baseOpts(h)}</select></label>
        <button class="btn tiny gold" data-action="open_human" data-arg="${h.id}" ${m ? '' : 'title="Assign a base first" '} ${m ? '' : 'disabled'}>Trade · ${h.gold} gold</button>
      </div>
      <div class="note small">${esc(h.status || 'No task yet. Assign a job and make sure the base has the matching station and supplies in base storage.')}</div>
      <h4 class="sec-title">Preferences <small>Buys these goods for more gold</small></h4>
      <div class="filter-row wrap">${prefs}</div>
      ${traits ? `<div class="pal-jobs">${traits}</div>` : ''}
      <h4 class="sec-title">Equipment <small>Tools, weapons and armor raise efficiency and defense</small></h4>
      <div class="filter-row wrap">${eqRow}</div>${eqGive}
      <h4 class="sec-title">Inventory <small>${h.gold} gold · ${Math.round(h.xp)} XP</small></h4>
      <div class="pal-jobs">${invRow}</div>
      <h4 class="sec-title">Work suitability</h4>
      <div class="pal-jobs">${skills}</div>
    </div>`;
  }).join('');
  return tabs + strip + `<div class="note">Humans walk to matching stations in their base, consume materials from base storage, work a full cycle and deposit finished goods back into storage. Jobs without a station (gathering, planting, watering, animal care, medical treatment, base defense) work directly around the base. Idle humans rest and eat from base food.</div><div class="pal-grid">${cards}</div>`;
}

function captureGuide(ui: UI): string {
  const g = ui.game, st = g.state;
  const netRows = ['recruit_net', 'master_net'].map(id => {
    const r = RECIPE_MAP[id] || Object.values(RECIPE_MAP).find((x: any) => x.out?.item === id);
    const count = st.inv[id] || 0;
    return `<div class="loot-row"><span class="loot-ico">${itemIcon(id)}</span><div class="loot-mid"><b>${esc(itemName(id))} ×${count}</b><small>${esc(ITEMS[id]?.desc || '')}</small>${r ? `<div class="cost-row">${costRow(r.cost, st.inv)}</div>` : ''}</div>${r ? `<span class="station-tag">${esc(itemName(r.out.item))}</span>` : ''}</div>`;
  }).join('');
  return `<div class="note"><b>How to recruit humans:</b></div>
    <ol class="help-list">
      <li>Research <b>Human Resources</b> in TECH → Economy &amp; Industry, then build a <b>Recruitment Station</b> at your base.</li>
      <li>Craft a <b>Recruit Net</b> (or <b>Master Recruit Net</b>, +35% capture chance) at the Recruitment Station.</li>
      <li>Find an eligible human in the world: villagers, traders, guards in towns, or bandits on the roads and camps.</li>
      <li>Damage the human to lower their health. Capture chance rises sharply below 60% health (Master Net works up to 75%).</li>
      <li>Select the net in your hotbar and press <b>C</b> (desktop), the <b>BALL</b> button (touch), or right-click while aiming at the human.</li>
      <li>Captured humans become persistent crew members in this panel. Assign a base and job; they walk to stations and work automatically.</li>
    </ol>
    <h4 class="sec-title">Recruit nets</h4>
    <div class="loot-list">${netRows}</div>
    <div class="note small">Bandit leaders and bosses are too strong to recruit. Villagers, traders, guards and common bandits are eligible. Recruited humans you meet in the world can also be traded with directly by pressing E.</div>`;
}

// ---------------------------------------------------------------------------
// Direct base trading with a recruited human
// ---------------------------------------------------------------------------
export function humanTradePanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const h = (st.humans || []).find(x => x.id === ui.activeHumanId);
  if (!h) return `<div class="empty">This human is no longer in your crew.</div>`;
  const bonus = wornJewelry(g)?.bonus || 0;
  const head = `<div class="loot-hero"><div><b>${esc(h.name)}</b><small>${esc(jobName(h.job))} · Lv.${h.level} · Loyalty ${Math.round(h.loyalty)}% · Morale ${Math.round(h.morale)}% · Wallet ${h.gold} gold</small></div><div class="bag-actions"><button class="btn small" data-action="resume">Done</button></div></div>
    <div class="note small">${h.name} pays more for their preferences: ${(h.prefs || []).map(p => esc(prefLabel[p] || p)).join(', ') || 'none'}. ${bonus > 0 ? `Your worn jewelry adds +${Math.round(bonus * 100)}% to sale prices.` : 'Wear jewelry to raise sale prices.'} Humans earn gold from market stall sales and their own trading.</div>`;
  const bag = Object.keys(st.inv).filter(id => (st.inv[id] || 0) > 0 && ITEMS[id]).sort((a, b) => humanBuyPrice(g, h, b) - humanBuyPrice(g, h, a));
  const sellRows = bag.length ? bag.map(id => {
    const n = st.inv[id] || 0, price = humanBuyPrice(g, h, id);
    const canAfford = h.gold >= price;
    const focus = econTradeFocus('general', id);
    const pref = (h.prefs || []).includes(id.includes('jewel') ? 'jewelry' : id.startsWith('polished_') || id.endsWith('_gem') ? 'gems' : (ITEMS[id].food ? 'food' : (ITEMS[id].tool || ITEMS[id].category === 'weapon' || ITEMS[id].category === 'armor') ? 'tools' : ITEMS[id].category === 'resource' || ITEMS[id].category === 'block' ? 'materials' : ''));
    const max = Math.min(n, Math.floor(h.gold / price));
    return `<div class="loot-row"><span class="loot-ico">${itemIcon(id)}</span><div class="loot-mid"><b>${esc(itemName(id))} ×${n}</b><small>${price} gold each${pref ? ' · preference bonus' : ''}${focus !== 1 ? ` · demand ×${focus.toFixed(2)}` : ''}${canAfford ? ` · can buy ${max}` : ' · not enough gold'}</small></div>
      <button class="btn tiny ${canAfford ? 'primary' : 'ghost'}" data-action="human_sell" data-arg="${h.id}|${id}|1" ${canAfford ? '' : 'disabled'}>Sell 1</button>
      <button class="btn tiny ${max > 1 ? 'gold' : 'ghost'}" data-action="human_sell" data-arg="${h.id}|${id}|all" ${canAfford ? '' : 'disabled'}>Sell ${max > 1 ? `×${max}` : ''}</button></div>`;
  }).join('') : '<div class="empty small">Your bag has nothing to sell.</div>';
  const theirs = Object.entries(h.inventory || {}).filter(([id, n]) => n > 0 && ITEMS[id]);
  const buyRows = theirs.length ? theirs.map(([id, n]) => {
    const price = humanSellPrice(g, h, id);
    return `<div class="loot-row"><span class="loot-ico">${itemIcon(id)}</span><div class="loot-mid"><b>${esc(itemName(id))} ×${n}</b><small>${price} gold each · ${esc(ITEMS[id].desc || '')}</small></div>
      <button class="btn tiny ${st.gold >= price ? 'cyan' : 'ghost'}" data-action="human_buy" data-arg="${h.id}|${id}" ${st.gold >= price ? '' : 'disabled'}>Buy · ${price}g</button></div>`;
  }).join('') : '<div class="empty small">They are not carrying any goods. Sell them items above and they will trade them later.</div>';
  return head + `<h4 class="sec-title">Sell to ${esc(h.name)} <small>You get gold immediately; items move into their inventory</small></h4><div class="loot-list">${sellRows}</div>
    <h4 class="sec-title">Buy from ${esc(h.name)} <small>Gold ${st.gold}</small></h4><div class="loot-list">${buyRows}</div>`;
}

// ---------------------------------------------------------------------------
// Base marketplace: stalls, merchant stock, trade routes
// ---------------------------------------------------------------------------
export function marketPanel(ui: UI, embedded = false): string {
  const g = ui.game, st = g.state;
  const bases = st.bases || [];
  const base = bases.find(b => b.id === ui.activeBaseId) || bases[0];
  if (!base) return `<div class="empty">Build a base with a Palbox first, then add a Market Stall.</div>`;
  const baseStructs = st.structures.filter(s => s.baseId === base.id);
  const stalls = baseStructs.filter(s => s.type === 'market_stall');
  const hasPost = econBaseHasTradePost(g, base.id);
  const route = econBaseRoute(g, base.id);
  const humans = (st.humans || []).filter(h => h.baseId === base.id);
  const bag = Object.keys(st.inv).filter(id => (st.inv[id] || 0) > 0 && ITEMS[id]).sort((a, b) => itemValue(b) - itemValue(a)).slice(0, 60);
  const villages = (g.world?.pois || []).filter(p => p.kind === 'village' && (p.live !== false) && (st.visitedVillages.includes(p.id) || Math.hypot(p.x - base.x, p.z - base.z) <= 170));
  const stallHtml = stalls.length ? stalls.map(s => {
    const stock = Object.entries(s.stock || {}).filter(([id, n]) => (n as number) > 0 && ITEMS[id]);
    const merchant = humans.find(h => h.job === 'merchant' && (!h.targetStation || h.targetStation === s.id || ![...g.structs.values()].some(o => o.data.id === h.targetStation && o.data.type === 'market_stall')));
    const rows = stock.length ? stock.map(([id, n]) => `<div class="loot-row"><span class="loot-ico">${itemIcon(id)}</span><div class="loot-mid"><b>${esc(itemName(id))} ×${n}</b><small>Base value ${itemValue(id)} gold · selling at ≈${Math.round(itemValue(id) * (0.84 + (merchant?.skills.trading || 2) * 0.035) * (route ? 1.2 : 1))} gold each</small></div><button class="btn tiny" data-action="stall_take" data-arg="${s.id}|${id}">Take 1</button><button class="btn tiny ghost" data-action="stall_take_all" data-arg="${s.id}|${id}">Take all</button></div>`).join('') : '<div class="empty small">The stall is empty. Stock goods below.</div>';
    const stockBtns = bag.length ? `<div class="filter-row wrap">${bag.map(id => `<button class="btn tiny ghost" data-action="stall_stock" data-arg="${s.id}|${id}|1" title="Stock 1 ${esc(itemName(id))}">${esc(itemName(id))} ×${st.inv[id]}</button>`).join('')}</div>` : '<div class="empty small">Your bag is empty.</div>';
    return `<div class="pal-card crew-card">
      <div class="pal-head"><span class="pal-ico">${icon('chest', '#b9884f', '#ffd36a')}</span><div class="pal-title"><b>Market Stall</b><small>${merchant ? `Merchant: ${esc(merchant.name)} · Loyalty ${Math.round(merchant.loyalty)}%` : 'No human assigned as Base Merchant'} · ${route ? 'Trade route active' : 'Local customers only'}</small><div class="el-row"><span class="loc ${merchant ? 'green' : 'red'}">${merchant ? 'Open for business' : 'Needs merchant'}</span></div></div></div>
      <div class="pal-bars"><div class="bar-row"><span>Sales</span><em>${s.sold || 0} items sold · ${s.earned || 0} gold earned</em></div></div>
      <div class="note small">${esc(s.status || 'Stock goods and assign a human with the Base Merchant job.')}</div>
      <h4 class="sec-title">On the stall <small>Customers buy one item per work cycle</small></h4><div class="loot-list">${rows}</div>
      <h4 class="sec-title">Stock from your bag <small>Tap an item to add 1 · use the bag or warehouse for bulk goods</small></h4>${stockBtns}
    </div>`;
  }).join('') : `<div class="empty">No market stall in ${esc(base.name)}. Research <b>Base Marketplace &amp; Trade Routes</b> in TECH → Economy &amp; Industry, then place a Market Stall from BUILD → Economy.</div>`;
  const stallPicker = bases.length > 1 ? `<div class="filter-row wrap">${bases.map(b => `<button class="chip ${b.id === base.id ? 'on' : ''}" data-action="base_select" data-arg="${b.id}">${esc(b.name)}</button>`).join('')}</div>` : '';
  const routeHtml = `<div class="pal-card crew-card"><div class="pal-head"><span class="pal-ico">${icon('tower', '#b9884f', '#67d9ff')}</span><div class="pal-title"><b>Trade Routes</b><small>${hasPost ? (route ? `Route to ${esc((g.world?.pois || []).find(p => p.id === route)?.name || 'a town')}` : 'No route selected') : 'Build a Trade Route Post in this base to open routes'}</small><div class="el-row"><span class="loc ${route ? 'green' : ''}">${route ? '+20% stall sales · +village rep' : 'No route bonus'}</span></div></div></div>
    <div class="note small">A trade route connects this base to a discovered town. Each stall sale gives +20% gold and every few sales adds village reputation. A human with the <b>Transporting</b> job also runs goods along the route.</div>
    ${hasPost ? `<div class="filter-row wrap">${villages.map(p => `<button class="btn tiny ${route === p.id ? 'on primary' : 'ghost'}" data-action="route_set" data-arg="${base.id}|${p.id}">${esc(p.name)} · ${Math.round(Math.hypot(p.x - base.x, p.z - base.z))}m</button>`).join('') || '<span class="muted small">No discovered town within range. Visit a village first.</span>'}${route ? `<button class="btn tiny danger" data-action="route_set" data-arg="${base.id}|">Close route</button>` : ''}</div>` : ''}
  </div>`;
  const merchantList = humans.length ? `<div class="note small">Humans in ${esc(base.name)}: ${humans.map(h => `<b>${esc(h.name)}</b> (${esc(jobName(h.job))})`).join(', ')}. Set the merchant for this base below.</div>
    <div class="filter-row wrap">${humans.map(h => `<button class="btn tiny ${h.job === 'merchant' ? 'on primary' : 'ghost'}" data-action="human_job" data-arg="${h.id}|${h.job === 'merchant' ? 'auto' : 'merchant'}">${h.job === 'merchant' ? '✓ Merchant: ' : 'Make merchant: '}${esc(h.name)}</button>`).join('')}</div>`
    : `<div class="note small">No humans assigned to this base yet. Capture humans in the world, then assign them to ${esc(base.name)} in the Crew panel and choose the Base Merchant job.</div>`;
  return `${stallPicker}${stallHtml}<h4 class="sec-title">Who runs the stall?</h4>${merchantList}${routeHtml}`;
}

// ---------------------------------------------------------------------------
// Building manager: upgrade / dismantle placed structures and pieces
// ---------------------------------------------------------------------------
export function builderPanel(ui: UI): string {
  const g = ui.game, st = g.state;
  const bases = st.bases || [];
  const base = bases.find(b => b.id === ui.activeBaseId) || bases[0];
  const all = st.structures.filter(s => STRUCTURE_DEFS[s.type]);
  const list = base ? all.filter(s => s.baseId === base.id) : all;
  const cur = all.find(s => s.id === ui.activeStructId) || list.find(s => econIsPieceType(s.type)) || list[0] || null;
  const basePicker = bases.length > 1 ? `<div class="filter-row wrap">${bases.map(b => `<button class="chip ${base && b.id === base.id ? 'on' : ''}" data-action="base_select" data-arg="${b.id}">${esc(b.name)}</button>`).join('')}</div>` : '';
  const pickRows = list.length ? list.slice().sort((a, b) => Number(econIsPieceType(b.type)) - Number(econIsPieceType(a.type)) || a.type.localeCompare(b.type)).map(s => {
    const def = STRUCTURE_DEFS[s.type];
    return `<button class="btn tiny ${cur?.id === s.id ? 'on primary' : 'ghost'}" data-action="open_builder" data-arg="${s.id}" title="${esc(def?.name || s.type)}">${esc(def?.name || s.type)}</button>`;
  }).join(' ') : '';
  if (!cur) return `${basePicker}<div class="empty">No placed structures in ${esc(base?.name || 'your bases')} yet. Place building pieces from BUILD → Economy, Buildings or Luxury, then press E on a piece or open this manager from the pause/world menu to upgrade or dismantle it.</div>`;
  const def = STRUCTURE_DEFS[cur.type];
  const info = econUpgradeInfo(g, cur.id);
  const upHtml = info && info.target
    ? `<div class="upgrade-box"><div><b>Upgrade to ${esc(info.name)}</b><small>Keeps the building in place — no need to rebuild. Costs are paid from your bag and storage chests.</small><div class="cost-row">${costRow(info.cost, g.buildStock())}</div></div><button class="btn small ${info.ok ? 'primary' : 'ghost'}" data-action="piece_upgrade" data-arg="${cur.id}" ${info.ok ? '' : 'disabled'}>${info.ok ? 'Upgrade' : `Needs ${esc(econCostText(info.missing))}`}</button></div>`
    : `<div class="upgrade-box maxed"><b>${esc(def?.name || cur.type)}</b><small>${econIsPieceType(cur.type) ? 'Highest upgrade tier reached.' : 'Stations and facilities cannot be upgraded into another tier.'}</small></div>`;
  const refundPct = 75;
  const canMove = cur.type !== 'palbox' && cur.type !== 'loot_cache';
  return `${basePicker}
    <div class="pal-card crew-card">
      <div class="pal-head"><span class="pal-ico">${icon(def?.shape || 'cube', def?.c1 || '#9aa8b6', def?.c2 || '#d5dde5')}</span><div class="pal-title"><b>${esc(def?.name || cur.type)}</b><small>${cur.type.startsWith('piece_') ? 'Building piece' : 'Structure'} · Base: ${esc(bases.find(b => b.id === cur.baseId)?.name || '—')}</small><div class="el-row"><span class="loc">${cur.sold ? `${cur.sold} sold · ${cur.earned || 0} gold earned` : cur.route ? 'Trade route active' : cur.stock ? `${Object.values(cur.stock).reduce((a, n) => a + (n as number), 0)} items stored` : 'Placed'}</span></div></div></div>
      <p class="note small">${esc(def?.desc || '')}</p>
      ${upHtml}
      <div class="filter-row wrap"><button class="btn small cyan" data-action="piece_move" data-arg="${cur.id}" ${canMove ? '' : 'disabled'}>Move · pick a new spot</button><button class="btn small danger" data-action="piece_dismantle" data-arg="${cur.id}">Dismantle · refund ${refundPct}% of cost</button><button class="btn small" data-action="resume">Back to game</button></div>
    </div>
    <h4 class="sec-title">Structures in ${esc(base?.name || 'your base')} <small>${list.length} placed</small></h4>
    <div class="filter-row wrap">${pickRows || '<span class="muted small">None</span>'}</div>`;
}
