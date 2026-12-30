// ---------------------------------------------------------------------------
// Universal resource economy runtime: human capture and workforce AI, direct
// base trading, market stalls, trade routes, dynamic prices, building upgrades
// and dismantling. Every function takes the Game instance as `g`.
// ---------------------------------------------------------------------------
import { ITEMS, RECIPES, STRUCTURE_DEFS, itemName, parseCost, payFromMap } from './data';
import {
  HUMAN_JOBS, HUMAN_SKILL_KEYS, HUMAN_TRAITS, HUMAN_NAMES, HUMAN_LOOKS, HUMAN_PREFS, JOB_STATIONS, SPECIAL_STATIONS,
  PIECE_INFO, STRUCTURE_COSTS, WOOD_MATS, STONE_MATS, METAL_MATS, STONE_FORMS, METAL_FORMS,
} from './econ-defs';
import { MINE_INFO, isMineType, itemValue } from './social';
import { recipeTechLock, techUnlocked, FARM_CROPS } from './frontier';
import * as EXR from './expansions-runtime';
import { clamp, hashString } from './core/rng';
import type { HumanWorker, StructureData, Cost } from './types';

type Any = any;

// ---------------------------------------------------------------------------
// Pricing helpers
// ---------------------------------------------------------------------------
const JEWEL_QUALITY_ORDER = ['basic', 'fine', 'rare', 'mastercrafted', 'legendary'];
const CHARISMA = [0.03, 0.06, 0.09, 0.13, 0.18];

export function wornJewelry(g: Any): { id: string; quality: number; bonus: number } | null {
  const id = g.state?.equipment?.jewelry;
  if (!id || !ITEMS[id]) return null;
  let q = 0;
  for (let i = 0; i < JEWEL_QUALITY_ORDER.length; i++) if (id.includes('_' + JEWEL_QUALITY_ORDER[i])) q = i;
  return { id, quality: q, bonus: CHARISMA[q] };
}

/** Merchant specialization: each trader pays more for their specialty and less for unrelated goods. */
export function econTradeFocus(kind: string, item: string): number {
  const jewelry = item.startsWith('jewel_') || item.startsWith('polished_') || item === 'gold_bar' || /^(diamond|emerald|ruby|sapphire)$/.test(item);
  const gold = item.startsWith('gold_');
  const wood = item.endsWith('_log') || /_(planks|beam|pole|flooring|wall|roofing|stairs|fence|gate|door|furniture|chest|platform|foundation)$/.test(item) || ['wood', 'planks', 'fiber', 'seeds', 'berries', 'wheat', 'cotton', 'mushroom', 'healing_herb', 'medicinal_flower', 'vegetables', 'cactus'].includes(item);
  const mineral = /_(ore|ingot|plate|pipe|block|slab|stair|pillar|decorative|component|bar)$/.test(item) || ['coal', 'charcoal', 'stone', 'granite', 'limestone', 'slate', 'marble', 'sand', 'gravel', 'clay', 'obsidian', 'basalt', 'magma', 'glass', 'concrete', 'crystal', 'ancient_crystal', 'amethyst', 'diamond', 'emerald', 'ruby', 'sapphire', 'legendary_ore', 'crushed_copper', 'crushed_iron', 'crushed_silver', 'crushed_gold', 'crushed_platinum'].includes(item) || item.endsWith('_shard');
  const pal = ['hide', 'fur', 'feather', 'claw', 'horn', 'scale', 'bone', 'elemental_organ', 'pal_essence', 'monster_core'].some(k => item === k || item.endsWith('_' + k));
  if (kind === 'jeweler') return jewelry || gold ? 1.2 : 0.8;
  if (kind === 'mineral') return mineral ? 1.12 : 0.88;
  if (kind === 'wood') return wood ? 1.12 : 0.88;
  if (kind === 'pal_material') return pal ? 1.12 : 0.9;
  if (kind === 'advanced') return itemValue(item) >= 60 || jewelry ? 1.1 : 0.95;
  return 1.0;
}

/** Dynamic market multiplier from supply and demand plus worn jewelry charisma. */
export function econSellMul(g: Any, kind: string, item: string): number {
  const st = g.state; const net = st?.econ?.supply?.[item] || 0;
  const supplyMul = clamp(1 - net * 0.02, 0.45, 1.2);
  const charm = 1 + (wornJewelry(g)?.bonus || 0);
  return Math.max(0.2, econTradeFocus(kind, item) * supplyMul * charm);
}
export function econBuyMul(g: Any, kind: string, item: string): number {
  const st = g.state; const net = st?.econ?.supply?.[item] || 0;
  const supplyMul = clamp(1 + net * 0.015, 0.6, 1.45);
  const focus = econTradeFocus(kind, item);
  return Math.max(0.3, supplyMul * (focus > 1 ? 0.96 : 1.03));
}
export function econOnSell(g: Any, item: string, qty: number): void {
  const s = g.state.econ.supply; s[item] = clamp((s[item] || 0) + qty, -40, 200);
}
export function econOnBuy(g: Any, item: string, qty: number): void {
  const s = g.state.econ.supply; s[item] = clamp((s[item] || 0) - qty, -40, 200);
}

// ---------------------------------------------------------------------------
// Direct human trading
// ---------------------------------------------------------------------------
function itemCategoryForPref(item: string): string {
  if (item.startsWith('jewel_') || item === 'gold_bar' || item.startsWith('gold_')) return 'jewelry';
  if (item.startsWith('polished_') || /^(diamond|emerald|ruby|sapphire|amethyst|ancient_crystal)$/.test(item)) return 'gems';
  const def = ITEMS[item];
  if (def?.food || ['berries', 'wheat', 'tomato', 'lettuce', 'potato', 'vegetables', 'mushroom'].includes(item)) return 'food';
  if (def?.tool || def?.category === 'weapon' || def?.category === 'armor') return 'tools';
  if (item.startsWith('blueprint_')) return 'books';
  return 'materials';
}
export function humanBuyPrice(g: Any, h: HumanWorker, item: string): number {
  const base = itemValue(item);
  if (base <= 0) return 0;
  const traits = (h.traits || []).map(k => HUMAN_TRAITS.find(t => t.key === k)).filter(Boolean) as typeof HUMAN_TRAITS;
  let mul = 0.58 + clamp(h.loyalty, 0, 100) / 260;
  for (const t of traits) if (t.trade) mul *= t.trade;
  if ((h.prefs || []).includes(itemCategoryForPref(item))) mul += 0.22;
  mul *= 1 + (wornJewelry(g)?.bonus || 0);
  return Math.max(1, Math.round(base * mul));
}
export function humanSellPrice(g: Any, h: HumanWorker, item: string): number {
  const base = itemValue(item);
  if (base <= 0) return 0;
  const loyaltyDisc = 1.32 - clamp(h.loyalty, 0, 100) / 500;
  return Math.max(1, Math.round(base * loyaltyDisc));
}

// ---------------------------------------------------------------------------
// Human creation, spawning and capture
// ---------------------------------------------------------------------------
function randInt(n: number): number { return Math.floor(Math.random() * n); }

function makeSkills(specialty: string[]): Record<string, number> {
  const skills: Record<string, number> = {};
  for (const k of HUMAN_SKILL_KEYS) skills[k] = Math.random() < 0.32 ? randInt(2) : 1 + randInt(2);
  for (const sp of specialty) { const cur = skills[sp] || 0; skills[sp] = Math.max(cur, 3 + randInt(2)); }
  // every worker has at least one path into advanced manufacturing
  return skills;
}

export function createHumanFromNpc(g: Any, npc: Any): HumanWorker {
  const traitPool = ['hardworker', 'cheerful', 'tough', 'trader', 'artisan', 'gourmet', 'nightowl', 'loyal'];
  const traits: string[] = [];
  while (traits.length < 2) { const t = traitPool[randInt(traitPool.length)]; if (!traits.includes(t)) traits.push(t); }
  const advanced = ['gem_polishing', 'jewelry', 'metalworking', 'crafting', 'masonry', 'medical', 'merchant', 'defense', 'cooking', 'smelting'];
  const basic = ['mining', 'logging', 'farming', 'planting', 'watering', 'gathering', 'transporting', 'storage', 'animal_care', 'refining', 'construction'];
  const specialty = [advanced[randInt(advanced.length)], basic[randInt(basic.length)]];
  if (Math.random() < 0.5) specialty.push(advanced[randInt(advanced.length)]);
  const skills = makeSkills(specialty);
  const level = Math.max(2, Math.min(20, npc.level || 3));
  const tough = traits.includes('tough') ? 1.25 : 1;
  const maxHp = Math.round((58 + level * 6) * tough);
  const prefPool = [...HUMAN_PREFS];
  const prefs: string[] = [];
  while (prefs.length < 2 && prefPool.length) prefs.push(prefPool.splice(randInt(prefPool.length), 1)[0]);
  const base = g.state.bases[0];
  const inv: Record<string, number> = {};
  const tradeGoods = ['berries', 'cloth', 'seeds', 'wheat', 'coal', 'iron_ingot', 'polished_ruby_basic', 'jewel_gold_ring_basic'];
  for (let i = 0; i < 2; i++) { const it = tradeGoods[randInt(tradeGoods.length)]; inv[it] = (inv[it] || 0) + 1 + randInt(2); }
  const name = npc.name && !/^(Villager|Village Guard)$/i.test(npc.name) ? npc.name : HUMAN_NAMES[randInt(HUMAN_NAMES.length)];
  const h: HumanWorker = {
    id: 'h_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3),
    name, look: HUMAN_LOOKS[hashString(name + ':' + npc.uid, 9) % HUMAN_LOOKS.length], baseId: base?.id,
    level, xp: 0, hp: Math.round(maxHp * clamp(npc.hp / Math.max(1, npc.maxHp), 0.35, 1)), maxHp,
    stamina: 100, hunger: 70, rest: 75, morale: 60, loyalty: 52, skills, traits, job: 'auto', equipment: [],
    inventory: inv, gold: 90 + randInt(160) + level * 8, prefs,
    personality: traits.map(k => HUMAN_TRAITS.find(t => t.key === k)?.name || k).join(' · '),
    status: 'Newly recruited', createdAt: g.state.worldTime,
  };
  return h;
}

export function econSpawnHumanMob(g: Any, h: HumanWorker): Any {
  if (!g.world || !g.state) return null;
  const existing = g.npcs.find((m: Any) => m.faction === 'recruited' && m.humanId === h.id);
  if (existing) return existing;
  const base = g.state.bases.find((b: Any) => b.id === h.baseId) || g.state.bases[0];
  if (base && h.baseId !== base.id) h.baseId = base.id;
  const cx = base ? base.x : g.state.player.x, cz = base ? base.z : g.state.player.z;
  const ang = hashString(h.id + ':spawn', 3) * Math.PI * 2;
  const r = base ? 2.2 + Math.random() * 2.2 : 2.5;
  const x = clamp(cx + Math.cos(ang) * r, 5, 507), z = clamp(cz + Math.sin(ang) * r, 5, 507);
  const y = g.world.floorBelow(x, z, (base?.y ?? g.state.player.y) + 4, 10) ?? base?.y ?? g.state.player.y;
  const m = g.spawnRecruitedMob(h, x, y, z);
  if (m) h.status = h.job === 'auto' ? 'Looking for work' : 'Heading to work';
  return m;
}

export function econRestoreOnLoad(g: Any): void {
  const st = g.state; if (!st) return;
  st.humans ||= [];
  // remove duplicate or orphan recruited NPCs
  for (let i = g.npcs.length - 1; i >= 0; i--) {
    const m = g.npcs[i];
    if (m.faction !== 'recruited') continue;
    const h = st.humans.find((x: HumanWorker) => x.id === m.humanId);
    if (!h) { g.removeMob(m); g.npcs.splice(i, 1); }
  }
  for (const h of st.humans) {
    if (!st.bases.some((b: Any) => b.id === h.baseId)) h.baseId = st.bases[0]?.id;
    econSpawnHumanMob(g, h);
  }
}

export function econThrowNet(g: Any, itemId: string): void {
  if (g.mode !== 'playing' || !g.state) return;
  if (g.state.inv[itemId] <= 0) return;
  const p = g.state.player;
  const eligible = (n: Any): boolean => !!n && n.kind === 'npc' && n.hp > 0 && (n.faction === 'village' || (n.faction === 'bandit' && n.npcType !== 'bandit_boss' && n.npcType !== 'bandit_leader' && n.npcType !== 'bandit_captain'));
  const aimed = g.aimMob;
  let target: Any = null;
  if (eligible(aimed)) target = aimed;
  if (!target) {
    let bd = 6.5;
    for (const n of g.npcs) {
      if (!eligible(n)) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < bd) { bd = d; target = n; }
    }
  }
  if (!target) { g.throttledToast('Aim at a village human or a common bandit, or stand near one, to use a Recruit Net.', 'netnotarget'); g.audio.error(); return; }
  g.removeItem(itemId, 1);
  g.syncHotbarEmpty();
  const master = itemId === 'master_net';
  const missing = 1 - target.hp / Math.max(1, target.maxHp);
  let chance = 0.26 + missing * 0.56 + (master ? 0.24 : 0) - Math.max(0, target.level - g.state.player.level) * 0.012;
  if (target.npcRole === 'guard') chance -= 0.08;
  chance = clamp(chance, 0.06, 0.96);
  g.burst(target.x, target.y + 1.1, target.z, master ? '#ffd24a' : '#e4c36f', 12, 2.4, 0.5);
  g.audio.throwSphere();
  target.attackCd = 0.6;
  if (Math.random() > chance) {
    g.ui.toast(`The ${itemName(itemId)} missed! Weaken ${target.name} to 50% health or less for a much better chance (${Math.round(chance * 100)}%).`, 'error');
    if (window.navigator?.vibrate) { try { window.navigator.vibrate(30); } catch { /* ignore */ } }
    g.ui.refreshIfOpen();
    return;
  }
  const h = createHumanFromNpc(g, target);
  g.state.humans.push(h);
  g.state.stats.captures++;
  g.unlock('recruited');
  g.unlock('captured_human');
  g.addTechPoints(1, true);
  g.addXp(40 + target.level * 5);
  const idx = g.npcs.indexOf(target);
  if (idx >= 0) { g.removeMob(target); g.npcs.splice(idx, 1); }
  econSpawnHumanMob(g, h);
  g.audio.levelUp();
  g.ui.toast(`${h.name} was recruited! ${h.personality}. Open CREW to assign a job, equipment and base.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ---------------------------------------------------------------------------
// Skill, efficiency and station selection
// ---------------------------------------------------------------------------
export function humanEfficiency(g: Any, h: HumanWorker, job?: string): number {
  const st = g.state;
  const jk = job || (h.job === 'auto' ? bestHumanJob(h) : h.job);
  const lvl = h.skills[jk] || 0;
  const traits = (h.traits || []).map(k => HUMAN_TRAITS.find(t => t.key === k)).filter(Boolean) as typeof HUMAN_TRAITS;
  let mul = 0.72 + lvl * 0.14;
  for (const t of traits) if (t.work) mul *= t.work;
  if (traits.some(t => t.key === 'artisan') && ['crafting', 'gem_polishing', 'jewelry', 'masonry', 'metalworking'].includes(jk)) mul *= 1.1;
  mul *= 0.8 + clamp(h.morale, 0, 100) / 500;
  for (const id of h.equipment || []) {
    const def = ITEMS[id];
    if (def?.tool) mul *= 1.1; else if (def?.category === 'weapon' || def?.category === 'armor') mul *= 1.04;
  }
  const jw = wornJewelry(g);
  if (jw && jw.quality >= 3) mul *= 1 + jw.quality * 0.02;
  void st;
  return clamp(mul, 0.25, 2.1);
}

export function bestHumanJob(h: HumanWorker): string {
  let best = 'gathering', bv = -1;
  for (const j of HUMAN_JOBS) {
    if (j.key === 'auto' || j.key === 'defense' || j.key === 'merchant') continue;
    const v = (h.skills[j.key] || 0) + Math.random() * 0.4;
    if (v > bv) { bv = v; best = j.key; }
  }
  return best;
}

function stationPriorityForJob(g: Any, baseId: string, job: string): Any[] {
  const types = JOB_STATIONS[job] || [];
  const out: Any[] = [];
  for (const s of g.structs.values()) {
    if (s.data.baseId !== baseId) continue;
    const idx = types.indexOf(s.data.type);
    if (idx >= 0) out.push({ s, score: idx });
  }
  return out;
}

function chooseStation(g: Any, h: HumanWorker, m: Any, base: Any): Any | null {
  const jobs = h.job === 'auto' ? [...HUMAN_SKILL_KEYS].filter(k => (h.skills[k] || 0) > 0).sort((a, b) => (h.skills[b] || 0) - (h.skills[a] || 0)) : [h.job];
  for (const job of jobs) {
    if (job === 'defense') continue;
    const cands = stationPriorityForJob(g, base.id, job);
    let best: Any = null; let bs = Infinity;
    for (const c of cands) {
      const s = c.s; const used = g.npcs.filter((n: Any) => n.faction === 'recruited' && n.humanId !== h.id && n.stationId === s.data.id).length;
      const cap = s.data.type === 'farm_plot' ? 3 : s.data.type === 'warehouse' ? 4 : s.data.type === 'market_stall' ? 1 : 2;
      if (used >= cap) continue;
      if (isMineType(s.data.type) && (s.data.remaining ?? 1) <= 0) continue;
      const dist = Math.hypot(s.data.x - m.x, s.data.z - m.z);
      const score = c.score * 4 + used * 5 + dist * 0.08 + Math.random() * 0.5;
      if (score < bs) { bs = score; best = s; }
    }
    if (best) return { st: best, job };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Work cycles
// ---------------------------------------------------------------------------
function cycleForRecipe(base: Any, r: Any): boolean {
  return parseCost(r.cost, base.stock).ok;
}
function runRecipe(g: Any, base: Any, r: Any, h: HumanWorker): void {
  if (!parseCost(r.cost, base.stock).ok) return;
  payFromMap(r.cost, base.stock);
  let count = r.out.count;
  const skill = h.skills[h.job === 'auto' ? bestHumanJob(h) : h.job] || 1;
  if (skill >= 4 && Math.random() < 0.2 + skill * 0.03) count += 1;
  if (r.out.item === 'gold_coin') {
    // Minted coins go straight into the player's gold purse.
    g.state.gold += count; g.state.stats.goldEarned += count; g.unlock('minted');
  } else base.stock[r.out.item] = (base.stock[r.out.item] || 0) + count;
  addHumanXp(g, h, 3);
  if (r.out.item === 'cloth' || r.out.item === 'planks' || r.out.item.endsWith('_ingot')) g.unlock('crafted');
  if (r.cat === 'Jewelry') { g.unlock('jewelry_made'); g.addXp(4); }
  if (r.cat === 'Gem Polishing') g.unlock('gem_polished');
  if (r.station === 'mint') g.unlock('minted');
  g.state.stats.crafted++;
}
function addHumanXp(g: Any, h: HumanWorker, amount: number): void {
  h.xp += amount;
  let need = 30 + (h.level - 1) * 24;
  while (h.xp >= need && h.level < 20) {
    h.xp -= need; h.level++; h.maxHp += 8; h.hp = Math.min(h.maxHp, h.hp + 8);
    if (h.level % 3 === 0) {
      const jk = h.job !== 'auto' && h.job !== 'defense' ? h.job : bestHumanJob(h);
      h.skills[jk] = Math.min(5, (h.skills[jk] || 1) + 1);
      g.ui.toast(`${h.name} reached level ${h.level}! ${HUMAN_JOBS.find(j => j.key === jk)?.name || jk} skill is now ${h.skills[jk]}.`, 'good');
    }
    need = 30 + (h.level - 1) * 24;
  }
}

function pickFood(base: Any): string | null {
  const order = ['cooked_meat', 'berries', 'tomato', 'lettuce', 'potato', 'vegetables', 'mushroom', 'wheat'];
  for (const id of order) if ((base.stock[id] || 0) > 0) return id;
  for (const id of Object.keys(base.stock)) if ((base.stock[id] || 0) > 0 && ITEMS[id]?.food) return id;
  return null;
}

function routeForBase(g: Any, baseId: string): string | null {
  const tp = [...g.structs.values()].find((s: Any) => s.data.baseId === baseId && s.data.type === 'trade_post' && s.data.route);
  return tp?.data.route || null;
}
export function econBaseHasTradePost(g: Any, baseId: string): boolean {
  return [...g.structs.values()].some((s: Any) => s.data.baseId === baseId && s.data.type === 'trade_post');
}
export function econBaseRoute(g: Any, baseId: string): string | null { return routeForBase(g, baseId); }

function runStallSale(g: Any, base: Any, s: Any, h: HumanWorker, eff: number): boolean {
  const stock = s.data.stock || {};
  const ids = Object.keys(stock).filter(k => (stock[k] || 0) > 0 && ITEMS[k]);
  if (!ids.length) { h.status = 'Market stall has no goods — stock it in the Market panel'; return false; }
  ids.sort((a, b) => itemValue(b) - itemValue(a));
  const item = ids[(s.data.sold || 0) % ids.length];
  const route = routeForBase(g, base.id);
  const skill = h.skills.merchant || 1;
  let price = itemValue(item) * (0.84 + skill * 0.035 + clamp(h.loyalty, 0, 100) / 500);
  if (route) price *= 1.2;
  price *= 1 + (wornJewelry(g)?.bonus || 0) * 0.5;
  price = Math.max(1, Math.round(price));
  stock[item]--; if (stock[item] <= 0) delete stock[item];
  s.data.earned = (s.data.earned || 0) + price; s.data.sold = (s.data.sold || 0) + 1;
  g.addGold(price, false);
  h.gold = Math.min(9999, h.gold + Math.max(1, Math.round(price * 0.08)));
  g.state.stats.trades++;
  g.unlock('stall_sale');
  if (route && (s.data.sold || 0) % 3 === 0) EXR.addRep(g, route, 1, true);
  h.status = `Sold ${itemName(item)} at the stall for ${price} gold`;
  s.data.status = `Sold ${itemName(item)} · +${price} gold${route ? ' · trade route bonus' : ''}`;
  h.loyalty = Math.min(100, h.loyalty + 0.15);
  addHumanXp(g, h, 2);
  return true;
}

function humanStationTask(g: Any, h: HumanWorker, m: Any, base: Any, s: Any, job: string): { label: string; cycle: number; run: () => boolean } | null {
  const type = s.data.type;
  const eff = humanEfficiency(g, h, job);
  if (type === 'market_stall') {
    const has = Object.values(s.data.stock || {}).some((n: Any) => n > 0);
    return { label: has ? 'Selling goods at the market stall' : 'Waiting for stall stock', cycle: Math.max(2.6, 6.2 / eff), run: () => runStallSale(g, base, s, h, eff) };
  }
  if (type === 'farm_plot') {
    const sObj = s;
    const crops = (g as Any).farmCrops || [];
    void crops;
    return { label: 'Tending crops', cycle: Math.max(2.5, 7.5 / eff), run: () => {
      const idx = Math.max(0, Math.min(FARM_CROPS.length - 1, sObj.data.crop || 0));
      const cropDef = FARM_CROPS[idx];
      const cropItem = cropDef.item;
      const cCount = cropDef.count;
      if (sObj.data.planted === false) {
        if ((base.stock.seeds || 0) > 0) { base.stock.seeds--; if (base.stock.seeds <= 0) delete base.stock.seeds; sObj.data.planted = true; sObj.data.progress = 0.05; h.status = 'Planted seeds'; return true; }
        h.status = 'Waiting for Crop Seeds in base storage'; return false;
      }
      if ((sObj.data.progress || 0) >= 1) {
        sObj.data.progress = 0;
        const y = Math.max(1, Math.round(cCount * (1 + (h.skills[job] || 1) * 0.05)));
        base.stock[cropItem] = (base.stock[cropItem] || 0) + y;
        base.stock.seeds = (base.stock.seeds || 0) + 1;
        h.status = `Harvested ${itemName(cropItem)} → base storage`;
        addHumanXp(g, h, 3); g.unlock('harvested_crop');
        return true;
      }
      sObj.data.progress = Math.min(1, (sObj.data.progress || 0) + 0.1 + (h.skills[job] || 1) * 0.015);
      sObj.data.watered = true;
      h.status = job === 'watering' ? 'Watering crops' : job === 'planting' ? 'Tending seedlings' : 'Farming crops';
      addHumanXp(g, h, 1);
      return true;
    } };
  }
  if (isMineType(type)) {
    const info = MINE_INFO[type];
    return { label: `Mining ${info.label}`, cycle: Math.max(2.2, (info.cycle || 8) * 0.72 / eff), run: () => {
      if ((s.data.remaining ?? 1) <= 0) { h.status = 'Deposit exhausted'; return false; }
      let item = info.output; s.data.remaining = Math.max(0, (s.data.remaining ?? 0) - 1);
      if (info.deposit === 'rare' && Math.random() < 0.22) item = ['diamond', 'emerald', 'ruby', 'sapphire', 'platinum_ore'][Math.floor(Math.random() * 5)];
      base.stock[item] = (base.stock[item] || 0) + 1;
      if (info.secondary && Math.random() < 0.24) { const sec = info.secondary[Math.floor(Math.random() * info.secondary.length)]; base.stock[sec] = (base.stock[sec] || 0) + 1; }
      h.status = `Mined ${itemName(item)} → base storage`;
      addHumanXp(g, h, 2); g.unlock('mine_worked');
      return true;
    } };
  }
  if (['mining_station', 'stone_quarry', 'logging_station', 'wood_logging_camp'].includes(type)) {
    const label = type === 'mining_station' ? 'Mining stone' : type === 'stone_quarry' ? 'Quarrying stone' : 'Chopping timber';
    return { label, cycle: Math.max(2.2, 8 / eff), run: () => {
      if (type === 'logging_station' || type === 'wood_logging_camp') {
        const log = ['oak_log', 'pine_log', 'birch_log', 'dark_log', 'jungle_log'][Math.floor(Math.random() * 5)];
        base.stock[log] = (base.stock[log] || 0) + 2;
        h.status = `Chopped 2 ${itemName(log)} → base storage`;
      } else if (type === 'stone_quarry') {
        const it = Math.random() < 0.25 ? 'gravel' : Math.random() < 0.2 ? 'limestone' : 'stone';
        base.stock[it] = (base.stock[it] || 0) + 2;
        h.status = `Quarried 2 ${itemName(it)} → base storage`;
      } else {
        base.stock.stone = (base.stock.stone || 0) + 2;
        if (Math.random() < 0.28) { const ore = Math.random() < 0.5 ? 'coal' : Math.random() < 0.5 ? 'copper_ore' : 'iron_ore'; base.stock[ore] = (base.stock[ore] || 0) + 1; h.status = `Mined stone and ${itemName(ore)}`; }
        else h.status = 'Mined 2 Stone → base storage';
      }
      addHumanXp(g, h, 2); g.unlock('auto_production');
      return true;
    } };
  }
  if (type === 'warehouse') {
    if (job === 'storage') {
      return { label: 'Managing stock', cycle: Math.max(2.4, 7 / eff), run: () => {
        if ((base.stock.cotton || 0) > 0) { base.stock.cotton--; if (base.stock.cotton <= 0) delete base.stock.cotton; base.stock.cloth = (base.stock.cloth || 0) + 2; h.status = 'Wove 2 Cloth → base storage'; addHumanXp(g, h, 2); return true; }
        if ((base.stock.fiber || 0) >= 3) { base.stock.fiber -= 3; if (base.stock.fiber <= 0) delete base.stock.fiber; base.stock.cloth = (base.stock.cloth || 0) + 1; h.status = 'Wove 1 Cloth → base storage'; addHumanXp(g, h, 2); return true; }
        h.status = 'Waiting for fiber or cotton in base storage'; return false;
      } };
    }
    return { label: 'Hauling goods into storage', cycle: Math.max(2.4, 7 / eff), run: () => {
      const pool = ['oak_log', 'stone', 'berries', 'fiber', 'seeds', 'coal'];
      const it = pool[Math.floor(Math.random() * pool.length)];
      const n = it === 'fiber' || it === 'berries' ? 3 : 2;
      base.stock[it] = (base.stock[it] || 0) + n;
      h.status = `Hauled ${n} ${itemName(it)} → base storage`;
      addHumanXp(g, h, 2); g.unlock('auto_production');
      return true;
    } };
  }
  if (type === 'feed_box' || type === 'cooler') {
    return { label: 'Caring for Pals', cycle: Math.max(2.4, 7 / eff), run: () => {
      base.stock.fur = (base.stock.fur || 0) + 1;
      for (const p of g.state.pals) if (p.baseId === base.id && p.location === 'base') p.morale = Math.min(100, (p.morale || 60) + 3);
      h.status = 'Brushed Pals: +1 Fur → base storage, Pal morale up';
      addHumanXp(g, h, 2);
      return true;
    } };
  }
  if (type === 'healing_station') {
    return { label: 'Healing workers', cycle: Math.max(2.4, 6 / eff), run: () => {
      for (const o of g.npcs) if (o.faction === 'recruited' && o.baseId === base.id && o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + 8);
      for (const m2 of g.palMobs.values()) if (m2.baseId === base.id && m2.hp < m2.maxHp) m2.hp = Math.min(m2.maxHp, m2.hp + 8);
      h.status = 'Treated injuries at the Healing Station';
      addHumanXp(g, h, 2);
      return true;
    } };
  }
  // recipe-driven stations: pick the best affordable unlocked recipe
  const recipes = RECIPES.filter(r => r.station === type && !r.blueprint && !recipeTechLock(g.state, r.id) && cycleForRecipe(base, r));
  if (recipes.length) {
    const r = recipes[Math.floor(Math.random() * recipes.length)] || recipes[0];
    return { label: `${r.cat}: ${itemName(r.out.item)}`, cycle: Math.max(2.0, r.time * 5 / eff), run: () => {
      if (!cycleForRecipe(base, r)) { h.status = 'Waiting for materials'; return false; }
      runRecipe(g, base, r, h);
      h.status = r.out.item === 'gold_coin' ? `Minted ${r.out.count} gold coins → your purse` : `Made ${r.out.count} ${itemName(r.out.item)} → base storage`;
      return true;
    } };
  }
  return null;
}

function humanFallbackTask(g: Any, h: HumanWorker, base: Any, m: Any, job: string): { label: string; cycle: number; run: () => boolean } | null {
  const eff = humanEfficiency(g, h, job);
  if (job === 'mining' || job === 'gathering' || job === 'logging' || job === 'transporting' || job === 'farming' || job === 'planting' || job === 'watering') {
    return { label: job === 'mining' ? 'Gathering stone near base' : job === 'logging' ? 'Collecting fallen wood' : 'Foraging around base', cycle: Math.max(2.6, 8 / eff), run: () => {
      if (job === 'mining') { base.stock.stone = (base.stock.stone || 0) + 1 + (Math.random() < 0.22 ? 1 : 0); if (Math.random() < 0.18) { base.stock.coal = (base.stock.coal || 0) + 1; } h.status = 'Gathered stone near base → storage'; }
      else if (job === 'logging') { const it = ['oak_log', 'pine_log', 'birch_log'][Math.floor(Math.random() * 3)]; base.stock[it] = (base.stock[it] || 0) + 1; h.status = `Collected ${itemName(it)} → storage`; }
      else if (job === 'transporting') { const it = Math.random() < 0.5 ? 'stone' : 'oak_log'; base.stock[it] = (base.stock[it] || 0) + 2; h.status = `Hauled 2 ${itemName(it)} → storage`; }
      else { const r = Math.random(); const it = r < 0.45 ? 'fiber' : r < 0.8 ? 'berries' : 'healing_herb'; base.stock[it] = (base.stock[it] || 0) + (it === 'berries' ? 2 : 1); h.status = `Foraged ${itemName(it)} → storage`; }
      addHumanXp(g, h, 1); g.unlock('auto_production');
      return true;
    } };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Worker mob update
// ---------------------------------------------------------------------------
function humanAtk(h: HumanWorker): number {
  let atk = 5 + h.level * 1.3;
  for (const id of h.equipment || []) { const t = ITEMS[id]?.tool; if (t) atk += t.damage * 0.9; }
  return atk;
}
function humanDef(h: HumanWorker): number { return (h.traits || []).includes('tough') ? 6 : 3; }

function updateHumanDefense(g: Any, m: Any, h: HumanWorker, base: Any, dt: number): void {
  const now = performance.now() / 1000;
  let threat: Any = null; let td = 17;
  for (const z of [...g.zombies, ...g.npcs]) {
    if (z.hp <= 0) continue;
    const hostile = g.zombies.includes(z) || z.faction === 'bandit';
    if (!hostile) continue;
    const d = Math.hypot(z.x - m.x, z.z - m.z);
    if (d < td) { td = d; threat = z; }
  }
  if (!threat) {
    const reach = 6 + h.skills.defense * 0.8;
    threat = g.nearestZombieTo(base.x, base.z, reach + 4) || null; td = threat ? Math.hypot(threat.x - m.x, threat.z - m.z) : 99;
  }
  let mode = 'idle';
  if (threat) {
    const dx = threat.x - m.x, dz = threat.z - m.z; const d = Math.hypot(dx, dz) || 1;
    m.yaw = Math.atan2(-dx / d, -dz / d);
    if (d > 2.0) g.tryMobStep(m, threat.x, threat.z, Math.max(2.4, m.spd), dt);
    else if (m.attackCd <= 0) {
      m.attackCd = 1.15 - (h.skills.defense || 1) * 0.05;
      m.stateTimer = 0.3;
      g.damageMob(threat, humanAtk(h) * (0.85 + (h.skills.defense || 1) * 0.08), 'human');
      g.audio.hit();
    }
    h.status = `Defending the base: fighting ${threat.name}`;
    mode = m.stateTimer > 0 ? 'attack' : 'idle';
    m.state = 'combat';
  } else {
    m.state = 'idle';
    m.idleTimer -= dt;
    if (m.idleTimer <= 0 || Math.hypot(m.targetX - m.x, m.targetZ - m.z) < 0.8) {
      m.idleTimer = 3 + Math.random() * 4;
      const ang = Math.random() * Math.PI * 2; const r = 2 + Math.random() * 5;
      m.targetX = base.x + Math.cos(ang) * r; m.targetZ = base.z + Math.sin(ang) * r;
    }
    if (Math.hypot(m.targetX - m.x, m.targetZ - m.z) > 0.7) g.tryMobStep(m, m.targetX, m.targetZ, Math.max(1.6, m.spd * 0.7), dt);
    h.status = 'Patrolling the base';
  }
  if (m.attackCd > 0) m.attackCd -= dt;
  if (m.stateTimer > 0) m.stateTimer -= dt;
  h.hp = Math.min(h.maxHp, Math.round(m.hp));
  g.placeMobModel(m, dt, mode);
  void now;
}

function updateHumanMob(g: Any, m: Any, h: HumanWorker, dt: number): void {
  if (!h || !g.state.bases.length) return;
  let base = g.state.bases.find((b: Any) => b.id === h.baseId);
  if (!base) { base = g.state.bases[0]; h.baseId = base.id; }
  m.baseId = base.id; m.stationId = h.targetStation || undefined;
  m.maxHp = h.maxHp; m.level = h.level; m.name = h.name;
  const radius = Math.max(8, g.baseRadius(base));
  if (h.resting) {
    const ang = hashString(h.id + 'rest', 2) * Math.PI * 2;
    const tx = base.x + Math.cos(ang) * 1.8, tz = base.z + Math.sin(ang) * 1.8;
    const d = Math.hypot(tx - m.x, tz - m.z);
    if (d > 1.0) g.tryMobStep(m, tx, tz, 2.2, dt);
    h.status = 'Resting at the base';
    g.placeMobModel(m, dt, 'idle');
    return;
  }
  if (h.job === 'defense') { updateHumanDefense(g, m, h, base, dt); return; }
  if (m.attackCd > 0) m.attackCd -= dt;
  m.thinkTimer -= dt;
  let chosen: Any = h.targetStation ? g.structs.get(h.targetStation) : null;
  if (!chosen || chosen.data.baseId !== base.id || m.thinkTimer <= 0) {
    m.thinkTimer = 3.5;
    const pick = chooseStation(g, h, m, base);
    chosen = pick?.st ?? null;
    if (chosen) {
      if (h.targetStation !== chosen.data.id) h.workT = 0;
      h.targetStation = chosen.data.id; m.stationId = chosen.data.id;
    } else { h.targetStation = undefined; m.stationId = undefined; h.workT = 0; }
  }
  const job = h.job === 'auto' ? (h.skills ? bestHumanJob(h) : 'gathering') : h.job;
  let task = chosen && chosen.data.baseId === base.id ? humanStationTask(g, h, m, base, chosen, job) : null;
  let mode = 'idle';
  if (chosen && chosen.data.baseId === base.id) {
    const s = chosen.data;
    const ang = hashString(h.id + 'work', 4) * Math.PI * 2;
    let sx = s.x + Math.cos(ang) * 1.12, sz = s.z + Math.sin(ang) * 1.12;
    const fromBase = Math.hypot(sx - base.x, sz - base.z);
    if (fromBase > radius - 0.6) { const k = (radius - 0.9) / fromBase; sx = base.x + (sx - base.x) * k; sz = base.z + (sz - base.z) * k; }
    const d = Math.hypot(sx - m.x, sz - m.z);
    if (d > 1.1) {
      m.state = 'walk';
      const ok = g.tryMobStep(m, sx, sz, Math.max(1.8, m.spd * 0.95) * (0.9 + (h.skills[job] || 1) * 0.03), dt);
      m.workStuck = ok ? 0 : (m.workStuck || 0) + dt;
      if (m.workStuck > 3) {
        const a2 = hashString(h.id + 'b', 5) * Math.PI * 2;
        m.x = base.x + Math.cos(a2) * 2; m.z = base.z + Math.sin(a2) * 2;
        m.y = g.world.floorBelow(m.x, m.z, base.y + 3, 8) ?? base.y; m.workStuck = 0;
      }
      if (!h.status || !h.status.startsWith('Walking')) h.status = `Walking to ${STRUCTURE_DEFS[s.type]?.name || s.type}`;
    } else {
      m.state = 'work'; mode = 'work';
      const ty = Math.atan2(-(s.x - m.x), -(s.z - m.z));
      let diff = ty - m.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * Math.min(1, dt * 8);
      if (task) {
        h.workT = (h.workT || 0) + dt;
        h.status = task.label;
        s.status = `${h.name}: ${task.label}`;
        if (h.workT >= task.cycle) {
          const ok = task.run();
          h.workT = ok ? 0 : task.cycle * 0.5;
          h.stamina = Math.max(0, h.stamina - 4);
          s.timers ||= {};
        }
      } else {
        h.status = 'Waiting for materials or a suitable workstation';
        m.state = 'idle'; mode = 'idle';
      }
    }
    const db = Math.hypot(m.x - base.x, m.z - base.z);
    if (db > radius) { const k = (radius - 0.7) / db; m.x = base.x + (m.x - base.x) * k; m.z = base.z + (m.z - base.z) * k; }
  } else {
    task = humanFallbackTask(g, h, base, m, job);
    if (task) {
      const ang = hashString(h.id + 'fallback', 6) * Math.PI * 2;
      const tx = base.x + Math.cos(ang) * 3.5, tz = base.z + Math.sin(ang) * 3.5;
      if (Math.hypot(tx - m.x, tz - m.z) > 1.1) g.tryMobStep(m, tx, tz, 2.0, dt);
      else {
        mode = 'work'; m.state = 'work';
        h.workT = (h.workT || 0) + dt;
        h.status = task.label;
        if (h.workT >= task.cycle) { task.run(); h.workT = 0; }
      }
    } else {
      m.state = 'idle';
      h.status = g.state.humans.length ? 'No workstation for this job — build one or reassign in CREW' : 'Idle';
      m.idleTimer = (m.idleTimer || 0) - dt;
      if (m.idleTimer <= 0) { m.idleTimer = 4 + Math.random() * 4; const ang = Math.random() * Math.PI * 2; m.targetX = base.x + Math.cos(ang) * 3; m.targetZ = base.z + Math.sin(ang) * 3; }
      if (Math.hypot(m.targetX - m.x, m.targetZ - m.z) > 0.8) g.tryMobStep(m, m.targetX, m.targetZ, 1.4, dt);
    }
  }
  h.hp = Math.min(h.maxHp, Math.round(m.hp));
  g.placeMobModel(m, dt, mode);
}

// ---------------------------------------------------------------------------
// Per-second needs, food, rest, morale, loyalty and levelling
// ---------------------------------------------------------------------------
function runHumanNeeds(g: Any, dtSec: number): void {
  const st = g.state;
  for (const h of st.humans) {
    const base = st.bases.find((b: Any) => b.id === h.baseId) || st.bases[0];
    const traits = (h.traits || []).map((k: string) => HUMAN_TRAITS.find(t => t.key === k)).filter(Boolean) as typeof HUMAN_TRAITS;
    const nightOwl = traits.some(t => t.key === 'nightowl');
    h.hunger = clamp(h.hunger - dtSec * 0.5, 0, 100);
    if (h.resting) {
      h.rest = clamp(h.rest + dtSec * 8, 0, 100);
      h.hunger = clamp(h.hunger - dtSec * 0.15, 0, 100);
      if (h.rest >= 88) { h.resting = false; h.status = 'Back to work'; }
    } else {
      h.rest = clamp(h.rest - dtSec * 0.34, 0, 100);
      if (h.rest <= 12 && !nightOwl) { h.resting = true; h.status = 'Exhausted — going to rest'; }
    }
    h.stamina = clamp(50 + h.rest * 0.5, 0, 100);
    let ate = false;
    if (h.hunger < 38 && base) {
      const food = pickFood(base);
      if (food) {
        base.stock[food]--; if (base.stock[food] <= 0) delete base.stock[food];
        h.hunger = clamp(h.hunger + 42, 0, 100); h.morale = clamp(h.morale + 2, 0, 100); ate = true;
      }
    }
    if (base) {
      const workers = st.humans.filter((x: HumanWorker) => x.baseId === base.id);
      const beds = [...g.structs.values()].filter((s: Any) => s.data.baseId === base.id && s.data.type === 'bed').length;
      const feedBox = [...g.structs.values()].some((s: Any) => s.data.baseId === base.id && s.data.type === 'feed_box');
      let target = 52;
      if (h.hunger >= 38) target += 8;
      if (beds >= workers.length) target += 10;
      if (feedBox) target += 5;
      for (const t of traits) if (t.morale) target = target * 1.0 + 5;
      if (h.hunger <= 5) target -= 20;
      h.morale += clamp((target - h.morale), -8 * dtSec, (traits.some(t => t.key === 'cheerful') ? 5 : 3) * dtSec);
      h.morale = clamp(h.morale, 0, 100);
      if (h.morale >= 55) h.loyalty = clamp(h.loyalty + dtSec * 0.04, 0, 100);
      else if (h.morale < 32) h.loyalty = clamp(h.loyalty - dtSec * 0.06, traits.some(t => t.key === 'loyal') ? 40 : 0, 100);
      if (h.hunger <= 0 || h.rest <= 2) h.hp = Math.max(5, h.hp - dtSec * 0.3);
      else if (h.resting) h.hp = Math.min(h.maxHp, h.hp + dtSec * 1.2);
      // injured or exhausted humans rest automatically
      if (h.hp < h.maxHp * 0.28 && !h.resting) h.resting = true;
    }
    if (ate) h.status = 'Ate a meal from base storage';
  }
}

// ---------------------------------------------------------------------------
// Main runtime tick
// ---------------------------------------------------------------------------
export function econUpdate(g: Any, dt: number): void {
  if (!g.state || !g.state.bases) return;
  if (!g._econReady) { g._econReady = true; econRestoreOnLoad(g); }
  const st = g.state;
  if (!st.humans.length) { g._econNeedT = (g._econNeedT || 0); }
  // spawn any worker that does not have a mob yet
  g._econMobT = (g._econMobT || 0) - dt;
  if (g._econMobT <= 0) {
    g._econMobT = 2;
    for (const h of st.humans) if (!g.npcs.some((m: Any) => m.faction === 'recruited' && m.humanId === h.id)) econSpawnHumanMob(g, h);
  }
  for (let i = 0; i < g.npcs.length; i++) {
    const m = g.npcs[i];
    if (m.faction !== 'recruited') continue;
    const h = st.humans.find((x: HumanWorker) => x.id === m.humanId);
    if (!h) continue;
    updateHumanMob(g, m, h, dt);
  }
  g._econNeedT = (g._econNeedT || 0) + dt;
  if (g._econNeedT >= 1) {
    const sec = Math.min(2, g._econNeedT); g._econNeedT = 0;
    runHumanNeeds(g, sec);
    st.econ.tick++;
    // market supply and demand slowly relax toward normal
    if (st.econ.tick % 25 === 0) for (const k of Object.keys(st.econ.supply)) {
      const v = st.econ.supply[k] * 0.96; if (Math.abs(v) < 0.3) delete st.econ.supply[k]; else st.econ.supply[k] = v;
    }
    // human traders slowly earn pocket money from base life
    if (st.econ.tick % 12 === 0) for (const h of st.humans) h.gold = Math.min(5000, h.gold + 2 + h.level);
  }
}

// ---------------------------------------------------------------------------
// Dismantling and upgrading
// ---------------------------------------------------------------------------
export function econIsPieceType(type: string): boolean { return type.startsWith('piece_'); }
export function econIsChestType(type: string): boolean { return /^piece_.*_(chest|container)$/.test(type); }

const UPGRADE_CHAIN: Record<string, string[]> = {
  oak: ['stone_bricks'], pine: ['stone_bricks'], birch: ['stone_bricks'], jungle: ['stone_bricks'], dark: ['stone_bricks'], ancient: ['stone_bricks'],
  cobblestone: ['stone_bricks'], smooth_stone: ['stone_bricks'], stone_bricks: ['concrete'], concrete: ['iron'], slate: ['concrete'], marble: ['gold'],
  copper: ['iron'], iron: ['steel'], steel: ['silver'], silver: ['gold'], gold: ['pal_alloy'], platinum: ['pal_alloy'], pal_alloy: [],
};
function targetForm(family: string, targetMat: string, form: string): string {
  const stone = STONE_FORMS.map(f => f.form), metal = METAL_FORMS.map(f => f.form);
  const info = PIECE_INFO[`piece_${targetMat}_${form}`];
  if (info) return form;
  const map: Record<string, string> = { flooring: 'floor', stairs: 'stair', stair: 'stair', roofing: 'roof', roof: 'roof', platform: 'foundation', slab: 'slab', decorative: 'furniture', chest: 'container', pillar: 'block', foundation: 'foundation', gate: 'block', pole: 'block', planks: 'block', beam: 'block' };
  const f2 = map[form] || form;
  if (PIECE_INFO[`piece_${targetMat}_${f2}`]) return f2;
  const pool = family === 'wood' ? stone : metal;
  void pool;
  return 'block';
}
export function econUpgradeTarget(type: string): string | null {
  const info = PIECE_INFO[type]; if (!info) return null;
  const chain = UPGRADE_CHAIN[info.mat]; if (!chain || !chain.length) return null;
  for (const tm of chain) {
    const targetMatInfo = [...WOOD_MATS, ...STONE_MATS, ...METAL_MATS].find(m => m.key === tm);
    void targetMatInfo;
    const tf = targetForm(info.family, tm, info.form);
    const target = `piece_${tm}_${tf}`;
    if (PIECE_INFO[target]) return target;
  }
  return null;
}
export function econCostText(cost: Cost[] | undefined): string {
  return (cost || []).map(c => `${c.count} ${itemName(c.item)}`).join(', ');
}
export function econUpgradeInfo(g: Any, structId: string): { target: string | null; name: string; cost: Cost[]; ok: boolean; missing: Cost[] } | null {
  const s = g.structs.get(structId); if (!s) return null;
  const target = econUpgradeTarget(s.data.type);
  if (!target) return { target: null, name: '', cost: [], ok: false, missing: [] };
  const cost = STRUCTURE_COSTS[target] || STRUCTURE_DEFS[target]?.cost || [];
  const check = parseCost(cost, g.state.inv);
  return { target, name: STRUCTURE_DEFS[target]?.name || target, cost, ok: check.ok, missing: check.missing };
}
function refreshStructure(g: Any, s: Any): void {
  s.obj.removeFromParent();
  delete s.obj.userData.anim;
  g.structs.delete(s.data.id);
  g.spawnStructureRuntime(s.data);
}
export function econUpgrade(g: Any, structId: string): void {
  const s = g.structs.get(structId); if (!s) return;
  const info = econUpgradeInfo(g, structId);
  if (!info) return;
  if (!info.target) { g.throttledToast(`${STRUCTURE_DEFS[s.data.type]?.name || 'This structure'} is already at its highest upgrade tier.`, 'upmax'); return; }
  if (!info.ok) { g.throttledToast(`Upgrade needs ${econCostText(info.cost)}.`, 'upcost'); g.audio.error(); return; }
  payFromMap(info.cost, g.state.inv);
  const oldName = STRUCTURE_DEFS[s.data.type]?.name || s.data.type;
  s.data.type = info.target;
  if (econIsChestType(info.target) || info.target === 'market_stall' || info.target === 'trade_post') { s.data.stock ||= {}; s.data.timers ||= {}; }
  refreshStructure(g, s);
  g.state.stats.blocksPlaced++;
  g.addXp(8);
  g.audio.place();
  g.ui.toast(`Upgraded ${oldName} into ${info.name}!`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}
export function econDismantle(g: Any, structId: string): void {
  const idx = g.state.structures.findIndex((x: Any) => x.id === structId);
  const s = g.structs.get(structId);
  if (idx < 0 || !s) return;
  const data = s.data;
  if (data.type === 'palbox') { g.throttledToast('The Palbox cannot be dismantled.', 'nodismantle'); return; }
  if (data.type === 'loot_cache') { g.throttledToast('Caches cannot be dismantled.', 'nodismantle'); return; }
  const cost = STRUCTURE_COSTS[data.type] || STRUCTURE_DEFS[data.type]?.cost || [];
  const refund = cost.map(c => ({ item: c.item, count: Math.max(1, Math.ceil(c.count * 0.75)) }));
  for (const c of refund) g.addItemOrDrop(c.item, c.count, data.x, data.y + 0.5, data.z);
  for (const [item, n] of Object.entries(data.stock || {}) as [string, number][]) if (n > 0) g.addItemOrDrop(item, n, data.x, data.y + 0.5, data.z);
  g.state.structures.splice(idx, 1);
  s.obj.removeFromParent();
  g.structs.delete(structId);
  g.structHp?.delete(structId);
  if (data.type === 'trade_post') {
    g.state.econ.tradeRoutes = g.state.econ.tradeRoutes.filter((r: Any) => !(r.baseId === data.baseId && r.poiId === data.route));
  }
  g.audio.place();
  g.ui.toast(`Dismantled ${STRUCTURE_DEFS[data.type]?.name || data.type}. Refunded ${econCostText(refund)}.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ---------------------------------------------------------------------------
// Direct base trading and stall inventory
// ---------------------------------------------------------------------------
export function humanSell(g: Any, humanId: string, item: string, amountArg: string): void {
  const h = g.state.humans.find((x: HumanWorker) => x.id === humanId);
  if (!h || !ITEMS[item]) return;
  const have = g.state.inv[item] || 0;
  if (have <= 0) return;
  const price = humanBuyPrice(g, h, item);
  const want = amountArg === 'all' ? have : Math.max(1, Math.min(have, parseInt(amountArg, 10) || 1));
  const qty = Math.min(want, Math.floor(h.gold / price));
  if (qty <= 0) { g.throttledToast(`${h.name} has only ${h.gold} gold. They earn more when working and selling at a stall.`, 'humangold'); g.audio.error(); return; }
  g.removeItem(item, qty);
  g.syncHotbarEmpty();
  h.gold -= price * qty;
  h.inventory[item] = (h.inventory[item] || 0) + qty;
  h.loyalty = Math.min(100, h.loyalty + 0.15 * qty);
  g.addGold(price * qty, false);
  g.state.stats.trades++;
  g.unlock('traded'); g.unlock('human_trade');
  g.audio.pickup();
  g.ui.pickup(`Sold ${qty} ${itemName(item)} to ${h.name} for ${price * qty} gold`);
  econOnSell(g, item, qty);
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

export function humanBuy(g: Any, humanId: string, item: string): void {
  const h = g.state.humans.find((x: HumanWorker) => x.id === humanId);
  if (!h || (h.inventory[item] || 0) <= 0) return;
  const price = humanSellPrice(g, h, item);
  if (!g.spendGold(price)) { g.throttledToast(`Not enough gold. ${h.name} wants ${price} gold.`, 'nogold'); g.audio.error(); return; }
  const got = g.addItem(item, 1, false);
  if (got <= 0) { g.state.gold += price; g.throttledToast('Your pack is full for that item.', 'packfull'); return; }
  h.inventory[item]--; if (h.inventory[item] <= 0) delete h.inventory[item];
  h.gold += price; h.loyalty = Math.min(100, h.loyalty + 0.1);
  g.state.stats.trades++;
  econOnBuy(g, item, 1);
  g.audio.pickup();
  g.ui.pickup(`Bought ${itemName(item)} from ${h.name} for ${price} gold`);
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

export function stallStock(g: Any, stallId: string, item: string, amountArg: string): void {
  const s = g.structs.get(stallId);
  if (!s || s.data.type !== 'market_stall' || !ITEMS[item]) return;
  const have = g.state.inv[item] || 0; if (have <= 0) return;
  const want = amountArg === 'all' ? have : Math.max(1, Math.min(have, parseInt(amountArg, 10) || 1));
  s.data.stock ||= {};
  g.removeItem(item, want); g.syncHotbarEmpty();
  s.data.stock[item] = (s.data.stock[item] || 0) + want;
  g.audio.pickup();
  g.ui.pickup(`Stocked ${want} ${itemName(item)} at the stall`);
  s.data.status = `Stocked ${want} ${itemName(item)} — assign a human with the Base Merchant job`;
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

export function stallTake(g: Any, stallId: string, item: string, all = false): void {
  const s = g.structs.get(stallId);
  if (!s || s.data.type !== 'market_stall' || !s.data.stock) return;
  const have = s.data.stock[item] || 0; if (have <= 0) return;
  const want = all ? have : 1;
  const got = g.addItem(item, want, false);
  if (got <= 0) { g.throttledToast('Your pack is full for that item.', 'packfull'); return; }
  s.data.stock[item] -= got; if (s.data.stock[item] <= 0) delete s.data.stock[item];
  g.audio.pickup(); g.ui.pickup(`Took ${got} ${itemName(item)} from the stall`);
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

export function setTradeRoute(g: Any, baseId: string, poiId: string): void {
  const base = g.state.bases.find((b: Any) => b.id === baseId);
  if (!base) return;
  const posts = [...g.structs.values()].filter((s: Any) => s.data.baseId === baseId && s.data.type === 'trade_post');
  if (!posts.length) { g.throttledToast('Build a Trade Route Post in this base first (TECH → Economy & Industry → Base Marketplace & Trade Routes).', 'noroutepost'); return; }
  if (poiId) {
    const poi = g.world.pois.find((p: Any) => p.id === poiId && p.kind === 'village');
    if (!poi) { g.throttledToast('That town is no longer available.', 'noroutetown'); return; }
    const dist = Math.hypot(poi.x - base.x, poi.z - base.z);
    if (!g.state.visitedVillages.includes(poiId) && dist > 170) { g.throttledToast('Discover a closer town first: villages register when you come within 52 blocks.', 'noroutefar'); return; }
    for (const s of posts) { s.data.route = poiId; s.data.status = `Trade route to ${poi.name} active: +20% stall sales`; }
    g.state.econ.tradeRoutes = g.state.econ.tradeRoutes.filter((r: Any) => r.baseId !== baseId);
    g.state.econ.tradeRoutes.push({ baseId, poiId, enabled: true, sold: 0, gold: 0 });
    g.state.reputation[poiId] = Math.max(0, g.state.reputation[poiId] || 0);
    g.audio.levelUp();
    g.ui.toast(`Trade route opened: ${base.name} ↔ ${poi.name}. Market stalls in this base now sell for 20% more and earn village reputation.`, 'good');
  } else {
    for (const s of posts) { s.data.route = undefined; s.data.status = 'No trade route'; }
    g.state.econ.tradeRoutes = g.state.econ.tradeRoutes.filter((r: Any) => r.baseId !== baseId);
    g.ui.toast('Trade route closed.', 'info');
  }
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

export function wearJewelry(g: Any, item: string): void {
  if (!ITEMS[item] || !item.startsWith('jewel_') || (g.state.inv[item] || 0) <= 0) return;
  if (g.state.equipment.jewelry === item) {
    g.state.equipment.jewelry = null;
    g.ui.toast(`Removed ${itemName(item)}.`, 'info');
  } else {
    g.state.equipment.jewelry = item;
    const w = wornJewelry(g)!;
    g.audio.craft();
    g.ui.toast(`Wearing ${itemName(item)}. Charisma raises merchant and human sale prices by ${Math.round(w.bonus * 100)}%.`, 'good');
  }
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ---------------------------------------------------------------------------
// UI action bridge
export function econUiAction(g: Any, action: string, arg: string): boolean {
  const st = g.state; if (!st) return false;
  switch (action) {
    case 'human_job': {
      const [id, job] = arg.split('|');
      const h = st.humans.find((x: HumanWorker) => x.id === id); if (!h) return true;
      if (!HUMAN_JOBS.some(j => j.key === job)) return true;
      h.job = job; h.workT = 0; h.targetStation = undefined; h.resting = false;
      const m = g.npcs.find((n: Any) => n.faction === 'recruited' && n.humanId === id);
      if (m) { m.stationId = undefined; m.thinkTimer = 0; }
      g.audio.click();
      g.ui.toast(`${h.name}: job set to ${HUMAN_JOBS.find(j => j.key === job)?.name}.`, 'info');
      g.saveGame(false); g.ui.refreshIfOpen(); return true;
    }
    case 'human_base': {
      const [id, baseId] = arg.split('|');
      const h = st.humans.find((x: HumanWorker) => x.id === id);
      const base = st.bases.find((b: Any) => b.id === baseId);
      if (!h || !base) return true;
      h.baseId = baseId; h.targetStation = undefined; h.workT = 0; h.resting = false;
      const m = g.npcs.find((n: Any) => n.faction === 'recruited' && n.humanId === id);
      if (m) {
        const ang = hashString(h.id + ':move', 3) * Math.PI * 2;
        m.x = clamp(base.x + Math.cos(ang) * 2.5, 5, 507); m.z = clamp(base.z + Math.sin(ang) * 2.5, 5, 507);
        m.y = g.world.floorBelow(m.x, m.z, base.y + 4, 10) ?? base.y; m.stationId = undefined; m.thinkTimer = 0;
      }
      g.ui.toast(`${h.name} reassigned to ${base.name}.`, 'good');
      g.saveGame(false); g.ui.refreshIfOpen(); return true;
    }
    case 'human_equip': {
      const [id, item] = arg.split('|');
      const h = st.humans.find((x: HumanWorker) => x.id === id);
      const def = ITEMS[item];
      if (!h || !def || (st.inv[item] || 0) <= 0) return true;
      if (!(def.tool || def.category === 'weapon' || def.category === 'armor')) { g.throttledToast('Humans can equip tools, weapons and armor.', 'humanequip'); return true; }
      if ((h.equipment || []).includes(item)) { g.throttledToast(`${h.name} already carries that.`, 'humanequip'); return true; }
      if ((h.equipment || []).length >= 3) { g.throttledToast(`${h.name} already has 3 equipment items. Remove one first.`, 'humanequip'); return true; }
      g.removeItem(item, 1); h.equipment.push(item);
      h.loyalty = Math.min(100, h.loyalty + 1);
      g.audio.craft();
      g.ui.toast(`${h.name} equipped ${def.name}.`, 'good');
      g.saveGame(false); g.ui.refreshIfOpen(); return true;
    }
    case 'human_unequip': {
      const [id, item] = arg.split('|');
      const h = st.humans.find((x: HumanWorker) => x.id === id); if (!h) return true;
      const i = h.equipment.indexOf(item); if (i < 0) return true;
      h.equipment.splice(i, 1); g.addItem(item, 1, true);
      g.ui.toast(`Returned ${itemName(item)} to your bag.`, 'info');
      g.saveGame(false); g.ui.refreshIfOpen(); return true;
    }
    case 'human_sell': { const [id, item, n] = arg.split('|'); if (id && item) humanSell(g, id, item, n || '1'); return true; }
    case 'human_buy': { const [id, item] = arg.split('|'); if (id && item) humanBuy(g, id, item); return true; }
    case 'stall_stock': { const [sid, item, n] = arg.split('|'); if (sid && item) stallStock(g, sid, item, n || '1'); return true; }
    case 'stall_take': { const [sid, item] = arg.split('|'); if (sid && item) stallTake(g, sid, item, false); return true; }
    case 'stall_take_all': { const [sid, item] = arg.split('|'); if (sid && item) stallTake(g, sid, item, true); return true; }
    case 'route_set': { const [baseId, poiId] = arg.split('|'); if (baseId) setTradeRoute(g, baseId, poiId || ''); return true; }
    case 'piece_upgrade': econUpgrade(g, arg); return true;
    case 'piece_dismantle': econDismantle(g, arg); return true;
    case 'wear_jewelry': wearJewelry(g, arg); return true;
    default: return false;
  }
}

