// ---------------------------------------------------------------------------
// Follow-up gameplay expansion runtime. All functions take the Game instance
// as `g` so the new systems stay in one module while game.ts calls small hooks.
// ---------------------------------------------------------------------------
import { DAY_LENGTH, ITEMS, RECIPE_MAP, STRUCTURE_DEFS, WORLD_SIZE, itemName, JOB_NAMES, countLogs, consumeLogs } from './data';
import { PAL_BY_ID, PAL_SPECIES, PAL_TRAITS } from './paldata';
import {
  TRADER_DEFS, EVENT_DEFS, MINE_INFO, isMineType, mineStorageCap, mineSpeedMult, mineWorkerCap, itemValue as traderItemValue, type TraderKind,
} from './social';
import * as EX from './expansions';
import { encodeSaveCode, encodeSeedCode, decodeSaveCode, saveState } from './save';
import { clamp, hashString } from './core/rng';
import type { PalInstance, StructureData } from './types';
import { wsVal, sRaidMul } from './frontier';

type Any = any;

// ===========================================================================
// Reputation
// ===========================================================================
export function villagePoi(g: Any, id: string): Any {
  return g.world?.pois?.find((q: Any) => q.id === id && q.kind === 'village') || null;
}
export function repOf(g: Any, poiId: string): number {
  return Math.max(0, Math.min(EX.REP_MAX, g.state.reputation[poiId] || 0));
}
export function traderPoiId(traderId: string): string | null {
  const i = traderId.indexOf(':');
  return i > 0 ? traderId.slice(0, i) : null;
}
export function addRep(g: Any, poiId: string | null | undefined, amount: number, silent = false): void {
  if (!poiId || amount <= 0 || !g.state) return;
  const poi = villagePoi(g, poiId);
  if (!poi) return;
  const before = repOf(g, poiId), after = Math.min(EX.REP_MAX, before + amount);
  if (after === before) return;
  g.state.reputation[poiId] = after;
  const tb = EX.repTier(before), ta = EX.repTier(after);
  if (!silent) g.ui.pickup(`+${after - before} ${poi.name} reputation`);
  if (ta > tb) {
    g.ui.toast(`${poi.name}: reputation rank up — ${EX.REP_TIERS[ta].name}!`, 'good');
    g.audio.levelUp();
  }
}

// ===========================================================================
// Trader pricing, stock extras, orders, blueprints and market shifts
// ===========================================================================
export function tradePriceBuyExt(g: Any, kind: TraderKind, item: string, traderId = ''): number {
  const def = TRADER_DEFS[kind] || TRADER_DEFS.general;
  let price = Math.max(1, Math.ceil(traderItemValue(item) * def.sellRate));
  const poiId = traderPoiId(traderId);
  if (poiId) price *= EX.repBuyMul(EX.repTier(repOf(g, poiId)));
  const m = EX.marketOf(g.state);
  if (m) price *= m.buyMul;
  return Math.max(1, Math.round(price));
}
export function tradePriceSellExt(g: Any, kind: TraderKind, item: string, traderId = ''): number {
  const def = TRADER_DEFS[kind] || TRADER_DEFS.general;
  let price = Math.max(1, Math.floor(traderItemValue(item) * def.buyRate));
  const poiId = traderPoiId(traderId);
  if (poiId) price *= EX.repSellMul(EX.repTier(repOf(g, poiId)));
  const m = EX.marketOf(g.state);
  if (m) price *= m.sellMul;
  return Math.max(1, Math.floor(price));
}
export function traderExtras(g: Any, traderId: string, kind: TraderKind): [string, number][] {
  const st = g.state, out: [string, number][] = [];
  // traveling merchant caravans (any trader kind) carry the rare blueprints you do not own yet
  if (traderId.startsWith('evt_')) {
    for (const id of EX.BLUEPRINT_IDS) if (!st.blueprints.includes(id)) out.push([id, 1]);
  }
  void kind;
  const poiId = traderPoiId(traderId);
  if (poiId && EX.repTier(repOf(g, poiId)) >= 2) {
    for (const [item, qty] of (EX.REP_BONUS_STOCK[kind] || [])) out.push([item, qty]);
  }
  return out;
}
export function orderOf(g: Any, traderId: string): Any {
  const t = g.state.traders[traderId];
  if (!t) return null;
  const kind = t.kind as TraderKind;
  const def = TRADER_DEFS[kind] || TRADER_DEFS.general;
  const cycle = Math.floor(t.refreshAt / Math.max(1, def.refresh));
  let o = g.state.orders[traderId];
  if (!o || o.cycle !== cycle) {
    const made = EX.makeOrder(traderId, kind, cycle);
    if (!made) return null;
    g.state.orders[traderId] = made;
    o = made;
  }
  return o;
}
export function onTraderOpen(g: Any, traderId: string, kind: TraderKind): void {
  const t = g.state.traders[traderId];
  if (!t) return;
  for (const [item, qty] of traderExtras(g, traderId, kind)) if (t.stock[item] === undefined) t.stock[item] = qty;
  orderOf(g, traderId);
}
export function onTraderRefresh(g: Any, traderId: string, t: Any): void {
  const kind = t.kind as TraderKind;
  for (const [item, qty] of traderExtras(g, traderId, kind)) t.stock[item] = qty;
  orderOf(g, traderId);
}
export function deliverOrder(g: Any, traderId: string): void {
  const st = g.state, t = st.traders[traderId];
  if (!t) return;
  const o = orderOf(g, traderId);
  if (!o) return;
  if (o.done) { g.ui.toast('This order is already delivered. Wait for the trader to restock for a new order.', 'info'); return; }
  const anyLog = EX.orderIsAnyLog(o);
  const have = anyLog ? countLogs(st.inv) : (st.inv[o.item] || 0);
  if (have < o.count) { g.throttledToast?.(`Order needs ${o.count} × ${EX.orderItemLabel(o.item)} (you have ${have}).`, 'orderfail'); g.audio.error(); return; }
  if (anyLog) consumeLogs(st.inv, o.count); else g.removeItem(o.item, o.count);
  g.syncHotbarEmpty();
  o.done = true;
  g.addGold(Math.round(o.gold * goldMul(g)) + 0, true);
  g.addXp(o.xp);
  addRep(g, traderPoiId(traderId), o.rep);
  st.stats.ordersDone++;
  g.unlock('order_done');
  g.audio.levelUp();
  g.ui.toast(`Special order delivered! Bonus: ${o.gold} gold.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}
export function buyBlueprint(g: Any, item: string): boolean {
  const st = g.state;
  if (!item.startsWith('blueprint_') || !ITEMS[item]) return false;
  if (!st.blueprints.includes(item)) st.blueprints.push(item);
  const bp = EX.BLUEPRINTS[item];
  const names = EX.blueprintRecipeIds(item).map(id => { const r = RECIPE_MAP[id]; return r ? `${r.out.count}× ${itemName(r.out.item)}` : id; }).join(', ');
  g.unlock('blueprint');
  g.unlock('blueprint_' + item.replace('blueprint_', ''));
  g.audio.levelUp();
  g.ui.toast(`${bp?.name || itemName(item)} learned! New recipes unlocked${names ? ': ' + names : ''}. Open PACK → Crafting.`, 'good');
  g.saveGame(false);
  return true;
}

// ===========================================================================
// Gold bonus (golden_paw egg move)
// ===========================================================================
export function goldMul(g: Any): number {
  return g.state?.pals?.some((p: PalInstance) => p.location !== 'box' && p.eggMove === 'golden_paw') ? 1.15 : 1;
}

// ===========================================================================
// Village report, quests and services
// ===========================================================================
function makeQuestFor(g: Any, poiId: string, salt: number): Any {
  const st = g.state;
  const h = hashString(poiId + ':qk:' + salt, 17);
  const camps = (g.world?.pois || []).filter((p: Any) => p.kind === 'camp' && !st.clearedCamps.includes(p.id));
  if (camps.length > 0 && h < 0.3) {
    const c = camps[Math.floor(hashString(poiId + ':qc:' + salt, 3) * camps.length) % camps.length];
    return EX.newCampQuest(poiId, salt, c.id, c.name || 'Bandit Camp', g.dayNumber);
  }
  if (h >= 0.3 && h < 0.56) {
    const pool = PAL_SPECIES.filter(s => s.rarity <= 1);
    const sp = pool[Math.floor(hashString(poiId + ':ql:' + salt, 5) * pool.length) % pool.length] || PAL_SPECIES[0];
    return EX.newLostPalQuest(poiId, salt, sp.id, sp.name);
  }
  return EX.newGatherQuest(poiId, salt);
}
export function ensureQuestOffer(g: Any, poiId: string): void {
  const st = g.state;
  if (!villagePoi(g, poiId)) return;
  const cycles = Object.values(st.campCycles || {}).reduce((a: number, b: Any) => a + (Number(b) || 0), 0);
  const salt = st.stats.questsDone + cycles + 1;
  if (!st.quests.some((q: Any) => q.poiId === poiId)) st.quests.push(makeQuestFor(g, poiId, salt));
  const q = st.quests.find((x: Any) => x.poiId === poiId);
  if (q && q.kind === 'lost_pal' && q.status === 'active') ensureQuestPals(g, poiId);
}
export function ensureQuestPals(g: Any, poiId: string): void {
  const st = g.state;
  const q = st.quests.find((x: Any) => x.poiId === poiId && x.kind === 'lost_pal' && x.status === 'active');
  if (!q || (q.progress || 0) >= 1) return;
  if (q.targetUid && g.wildMobs.some((m: Any) => m.uid === q.targetUid && m.hp > 0)) return;
  const poi = villagePoi(g, poiId);
  const sp = PAL_BY_ID[q.targetSpecies || ''];
  if (!poi || !sp) return;
  for (let tries = 0; tries < 24; tries++) {
    const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 10;
    const x = clamp(poi.x + Math.cos(a) * r, 6, WORLD_SIZE - 7), z = clamp(poi.z + Math.sin(a) * r, 6, WORLD_SIZE - 7);
    if (g.surfaceSpawnPoint(x, z) === null) continue;
    if (g.baseNear?.(x, z, 5)) continue;
    const m = g.spawnWildPal({ species: sp, x, z, level: 4 + Math.floor(g.dayNumber / 2), temper: 'peaceful', quiet: true });
    if (!m) continue;
    m.questId = q.id; m.name = `Lost ${sp.name}`; m.homeX = poi.x; m.homeZ = poi.z; m.behavior = 'wander';
    q.targetUid = m.uid;
    return;
  }
}
export function acceptQuest(g: Any, poiId: string): void {
  const st = g.state;
  ensureQuestOffer(g, poiId);
  const q = st.quests.find((x: Any) => x.poiId === poiId);
  if (!q) return;
  if (q.status === 'active') return;
  q.status = 'active'; q.acceptedAt = st.worldTime;
  g.audio.click();
  if (q.kind === 'lost_pal') { q.targetUid = undefined; ensureQuestPals(g, poiId); }
  g.ui.toast(`Quest accepted: ${q.title}. ${q.desc}`, 'info');
  g.ui.refreshIfOpen();
  g.saveGame(false);
}
export function claimQuest(g: Any, poiId: string): void {
  const st = g.state;
  const q = st.quests.find((x: Any) => x.poiId === poiId);
  if (!q || q.status !== 'active') return;
  if (!EX.questComplete(q, st)) { g.throttledToast?.('Quest is not complete yet.', 'questfail'); g.audio.error(); return; }
  if (q.kind === 'gather') { if (q.item === 'anywood') consumeLogs(st.inv, q.count); else g.removeItem(q.item, q.count); g.syncHotbarEmpty(); }
  const gold = Math.round(q.rewardGold * goldMul(g));
  g.addGold(gold, true);
  g.addXp(q.rewardXp);
  addRep(g, poiId, q.rewardRep);
  if (q.rewardItem) g.addItemOrDrop(q.rewardItem.item, q.rewardItem.count, undefined, undefined, undefined, false);
  st.quests = st.quests.filter((x: Any) => x.id !== q.id);
  st.stats.questsDone++;
  g.unlock('quest_done');
  g.audio.levelUp();
  g.ui.toast(`Quest complete: ${q.title}! Reward: ${gold} gold, ${q.rewardXp} XP, +${q.rewardRep} reputation${q.rewardItem ? `, ${q.rewardItem.count} ${itemName(q.rewardItem.item)}` : ''}.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}
export function onCampCleared(g: Any, campPoiId: string): void {
  const st = g.state;
  st.campClearedAt[campPoiId] = st.worldTime;
  let changed = false;
  for (const q of st.quests) {
    if (q.kind === 'clear_camp' && q.targetPoi === campPoiId && q.status === 'active' && (q.progress || 0) < 1) {
      q.progress = 1; changed = true;
      g.ui.toast(`Quest ready: return to the village to turn in "${q.title}".`, 'good');
    }
  }
  if (changed) { g.saveGame(false); g.ui.refreshIfOpen(); }
}
export function onPalCaptured(g: Any, mob: Any, pal: PalInstance): void {
  const st = g.state;
  if (mob.finalBoss && !st.finalBossDefeated) {
    st.finalBossDefeated = true;
    g.addItemOrDrop('colossus_crown', 1, undefined, undefined, undefined, false);
    g.unlock('colossus_beaten');
    g.ui.toast('The Cinder Colossus is defeated and captured! You earned the Cinderpeak Crown.', 'good');
  }
  if (mob.questId) {
    const q = st.quests.find((x: Any) => x.id === mob.questId);
    if (q && q.kind === 'lost_pal' && (q.progress || 0) < 1) {
      q.progress = 1;
      g.ui.toast(`You found the lost Pal! Return to the village to turn in "${q.title}".`, 'good');
      g.ui.refreshIfOpen();
    }
  }
  void pal;
}
export function onMobKilled(g: Any, m: Any): void {
  const st = g.state;
  if (m.kind === 'wildpal') {
    if (m.finalBoss && !st.finalBossDefeated) {
      st.finalBossDefeated = true;
      g.addItemOrDrop('colossus_crown', 1, undefined, undefined, undefined, false);
      g.unlock('colossus_beaten');
      g.ui.toast('The Cinderpeak Colossus falls! You earned the Cinderpeak Crown.', 'good');
    }
    if (m.questId) {
      const q = st.quests.find((x: Any) => x.id === m.questId);
      if (q && (q.progress || 0) < 1) {
        q.targetUid = undefined;
        g.ui.toast('The lost Pal ran away! Return to the village and search again.', 'error');
      }
    }
  }
}
export function villageReport(g: Any, poiId: string): Any {
  const st = g.state, poi = villagePoi(g, poiId);
  if (!poi) return null;
  ensureQuestOffer(g, poiId);
  const rep = repOf(g, poiId), info = EX.repInfo(rep), tier = info.tier;
  const q = st.quests.find((x: Any) => x.poiId === poiId) || null;
  const guard = st.hiredGuards[poiId];
  const market = EX.marketOf(st);
  return {
    id: poiId, name: poi.name, rep, tier, tierName: info.name, tierColor: info.color, next: info.next, pct: info.pct,
    giver: q?.giver || EX.questGiverName(poiId, 1),
    quest: q, questProgress: q ? EX.questProgress(q, st) : 0, questDone: q ? EX.questComplete(q, st) : false,
    perkGuard: tier >= EX.REP_GUARD_MIN, perkSleep: tier >= EX.REP_SLEEP_MIN, perkPlot: tier >= EX.REP_PLOT_MIN, perkTrade: tier >= 1,
    buyMul: EX.repBuyMul(tier), sellMul: EX.repSellMul(tier),
    guardActive: !!guard && g.dayNumber < guard.untilDay, guardUntil: guard?.untilDay || 0, guardCost: EX.GUARD_HIRE_COST, guardDays: EX.GUARD_HIRE_DAYS,
    plotOwned: !!st.villagePlots[poiId], plotCost: EX.VILLAGE_PLOT_COST,
    market: market ? market.label : null,
    maxed: rep >= EX.REP_MAX,
  };
}
export function hireGuard(g: Any, poiId: string): void {
  const st = g.state;
  if (!villagePoi(g, poiId)) return;
  const tier = EX.repTier(repOf(g, poiId));
  if (tier < EX.REP_GUARD_MIN) { g.ui.toast('This village must know you (reputation 20) before you can hire a guard.', 'info'); return; }
  const cur = st.hiredGuards[poiId];
  if (cur && g.dayNumber < cur.untilDay) { g.ui.toast(`${cur.name} already guards your base until day ${cur.untilDay}.`, 'info'); return; }
  if (st.gold < EX.GUARD_HIRE_COST) { g.throttledToast?.(`Not enough gold. Hiring a guard costs ${EX.GUARD_HIRE_COST} gold.`, 'nogold'); g.audio.error(); return; }
  g.spendGold(EX.GUARD_HIRE_COST);
  const names = ['Garrick', 'Halden', 'Maren', 'Bors', 'Tessa', 'Ovid'];
  const name = names[Math.floor(hashString(poiId + ':' + g.dayNumber, 7) * names.length) % names.length] + ' the Guard';
  st.hiredGuards[poiId] = { name, untilDay: g.dayNumber + EX.GUARD_HIRE_DAYS };
  spawnHiredGuard(g, poiId, name);
  g.audio.levelUp();
  g.ui.toast(`${name} hired for ${EX.GUARD_HIRE_DAYS} days! He guards your base day and night.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}
export function spawnHiredGuard(g: Any, poiId: string, name: string): void {
  const st = g.state;
  const uid = `hired_${poiId}`;
  if (g.npcs.some((n: Any) => n.uid === 'n_' + uid)) return;
  const p = st.player;
  const base = st.bases.slice().sort((a: Any, b: Any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  const cx = base ? base.x : p.x, cz = base ? base.z : p.z;
  const cy = base ? base.y : p.y;
  for (let tries = 0; tries < 12; tries++) {
    const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 2.2;
    const x = clamp(cx + Math.cos(a) * r, 4, WORLD_SIZE - 5), z = clamp(cz + Math.sin(a) * r, 4, WORLD_SIZE - 5);
    const y = g.surfaceSpawnPoint(x, z) ?? g.world.floorBelow(x, z, cy + 4, 10);
    if (y === null) continue;
    const m = g.spawnNpc({ uid, type: 'guard', x, z, y, role: 'guard', name });
    if (m) { m.homeX = cx; m.homeZ = cz; m.villagePoiId = undefined; return; }
  }
}
export function restInVillage(g: Any, poiId: string): void {
  const st = g.state;
  if (!villagePoi(g, poiId)) return;
  if (EX.repTier(repOf(g, poiId)) < EX.REP_SLEEP_MIN) { g.ui.toast('The village inn opens only for Trusted friends (reputation 50).', 'info'); return; }
  const day = Math.floor(st.worldTime / DAY_LENGTH);
  st.worldTime = (day + 1) * DAY_LENGTH + (6 / 24) * DAY_LENGTH;
  const p = st.player;
  p.hp = p.maxHp; p.stamina = 100; p.hunger = Math.max(p.hunger, 65);
  if (st.raid.active) g.endRaid(false);
  g.ui.closePanel();
  g.audio.levelUp();
  g.ui.toast('You rest at the village inn until dawn. Health, stamina and food restored.', 'good');
  g.saveGame(false);
}
export function buyVillagePlot(g: Any, poiId: string): void {
  const st = g.state, poi = villagePoi(g, poiId);
  if (!poi) return;
  if (EX.repTier(repOf(g, poiId)) < EX.REP_PLOT_MIN) { g.ui.toast('Village plots are sold only to Trusted friends (reputation 50).', 'info'); return; }
  if (st.villagePlots[poiId]) { g.ui.toast('You already own a plot beside this village.', 'info'); return; }
  if (st.bases.length >= 4) { g.ui.toast('You already have 4 bases. Dismantle a Palbox to free a slot.', 'info'); return; }
  if (st.gold < EX.VILLAGE_PLOT_COST) { g.throttledToast?.(`Not enough gold. A village plot costs ${EX.VILLAGE_PLOT_COST} gold.`, 'nogold'); g.audio.error(); return; }
  let spot: { x: number; z: number; y: number } | null = null;
  for (let tries = 0; tries < 40 && !spot; tries++) {
    const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 7;
    const x = clamp(poi.x + Math.cos(a) * r, 6, WORLD_SIZE - 7), z = clamp(poi.z + Math.sin(a) * r, 6, WORLD_SIZE - 7);
    const bx = Math.floor(x), bz = Math.floor(z);
    const y = g.surfaceSpawnPoint(x, z);
    if (y === null) continue;
    if (g.world.getBlock(bx, y, bz) !== 0 || g.world.getBlock(bx, y + 1, bz) !== 0 || g.world.getBlock(bx, y + 2, bz) !== 0) continue;
    if (g.world.getBlock(bx, y - 1, bz) === 0 || g.world.getBlock(bx, y - 1, bz) === 8) continue;
    let flat = true;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const top = g.world.topSolidY(x + dx * 0.95, z + dz * 0.95, Math.min(254, y + 2));
      if (Math.abs(top - (y - 1)) > 1) { flat = false; break; }
    }
    if (!flat) continue;
    if (st.bases.some((b: Any) => Math.hypot(b.x - x, b.z - z) < 17)) continue;
    if ([...g.structs.values()].some((s: Any) => Math.hypot(s.data.x - x, s.data.z - z) < 2.5)) continue;
    spot = { x, z, y };
  }
  if (!spot) { g.ui.toast('No free flat ground beside this village right now. Try again from another side.', 'error'); return; }
  g.spendGold(EX.VILLAGE_PLOT_COST);
  g.addXp(40);
  const px = Math.floor(spot.x) + 0.5, pz = Math.floor(spot.z) + 0.5;
  const baseId = g.createBase(px, spot.y, pz) as string;
  const data: StructureData = { id: 'plot_' + Math.floor(Math.random() * 1e9).toString(36), type: 'palbox', x: px, y: spot.y, z: pz, rot: 0, baseId };
  st.structures.push(data);
  st.placed.push(`${Math.floor(px)},${spot.y},${Math.floor(pz)}`);
  g.placedKeys?.add?.(`${Math.floor(px)},${spot.y},${Math.floor(pz)}`);
  g.spawnStructureRuntime(data);
  st.villagePlots[poiId] = baseId;
  st.player.respawnX = px; st.player.respawnZ = pz + 2; st.player.respawnY = spot.y + 0.3;
  g.unlock('palbox'); g.unlock('village_plot');
  g.audio.levelUp();
  const base = st.bases.find((b: Any) => b.id === baseId);
  g.burst(px, spot.y + 1.5, pz, '#62e7ff', 16, 3.2, 0.8);
  g.ui.toast(`Village plot bought! ${base?.name || 'New base'} founded beside ${poi.name}. Open the Palbox to deploy Pals.`, 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ===========================================================================
// Pal quick roles, companion commands and work skill
// ===========================================================================
export function setPalRole(g: Any, uid: string, role: string): void {
  const pal = g.state.pals.find((p: PalInstance) => p.uid === uid);
  if (!pal) return;
  const mob = g.palMobs.get(uid);
  if (role === 'auto' || role === 'mine' || role === 'farm' || role === 'haul' || role === 'guard') {
    if (!mob || pal.location !== 'base') { g.throttledToast?.('Deploy this Pal to a base first to give it a work role.', 'rolefail'); return; }
    mob.quickRole = role === 'auto' ? undefined : role;
    mob.stationId = undefined; mob.state = 'idle'; mob.thinkTimer = 0;
    if (role === 'auto') { pal.job = 'auto'; mob.jobOverride = 'auto'; }
    g.audio.click();
    g.ui.toast(`${g.palDisplayName(pal)}: ${ROLE_LABEL[role]}${role === 'guard' ? ' (guards the base, +25% damage)' : ''}`, 'info');
    g.ui.refreshIfOpen();
    return;
  }
  g.setPalJob(uid, role);
}
export const ROLE_LABEL: Record<string, string> = { auto: 'Auto job', mine: 'Mine', farm: 'Farm', haul: 'Haul', guard: 'Guard' };
export function palCommand(g: Any, cmd: string): void {
  const st = g.state;
  const comp = st.pals.find((p: PalInstance) => p.location === 'companion');
  if (cmd === 'return') {
    if (!comp) { g.ui.toast('No companion is deployed.', 'info'); return; }
    g.boxPal(comp.uid);
    return;
  }
  if (cmd === 'follow' || cmd === 'stay' || cmd === 'attack') {
    if (!comp) { g.ui.toast('Deploy a companion first (Pals → Palbox → Companion).', 'info'); return; }
    st.companionCmd = cmd;
    const label = cmd === 'follow' ? 'Follow me' : cmd === 'stay' ? 'Stay here' : 'Attack nearby enemies';
    g.audio.click();
    g.ui.toast(`${g.palDisplayName(comp)}: ${label}.`, 'info');
    g.ui.refreshIfOpen();
  }
}
export function companionCommand(g: Any): string { return g.state?.companionCmd || 'follow'; }
export function addPalWorkXp(g: Any, pal: PalInstance | undefined, amount: number): void {
  if (!pal || amount <= 0) return;
  const max = EX.palWorkMax(pal);
  pal.workLv = Math.max(1, Math.min(max, Math.floor(pal.workLv || 1)));
  if (pal.workLv >= max) { pal.workXp = 0; return; }
  pal.workXp = (pal.workXp || 0) + amount;
  let need = EX.workXpNeed(pal.workLv);
  let leveled = false;
  while ((pal.workXp || 0) >= need && pal.workLv < max) {
    pal.workXp = (pal.workXp || 0) - need;
    pal.workLv++;
    leveled = true;
    need = EX.workXpNeed(pal.workLv);
  }
  if (pal.workLv >= max) pal.workXp = 0;
  if (leveled && g.mode === 'playing') {
    g.ui.pickup(`${g.palDisplayName(pal)} work skill reached Lv.${pal.workLv}!`);
    g.audio.craft();
  }
}

// ===========================================================================
// Mine logistics helpers (haul tracks + warehouse haulers + seasons)
// ===========================================================================
export function mineTrackInfo(g: Any, d: StructureData): { tracks: number; trackIds: string[]; haulers: number; storageBonus: number; speedMult: number } {
  const baseStructs = [...g.structs.values()].filter((s: Any) => s.data.baseId === d.baseId);
  const tracks = baseStructs
    .filter((s: Any) => s.data.type === 'haul_track' && Math.hypot(s.data.x - d.x, s.data.z - d.z) <= 7 && Math.abs(s.data.y - d.y) <= 3)
    .sort((a: Any, b: Any) => Math.hypot(a.data.x - d.x, a.data.z - d.z) - Math.hypot(b.data.x - d.x, b.data.z - d.z))
    .slice(0, 2);
  let haulers = 0;
  for (const wh of baseStructs) {
    if (wh.data.type !== 'warehouse') continue;
    let n = 0;
    for (const m of g.palMobs.values()) if (m.stationId === wh.data.id && m.state === 'work' && m.baseId === d.baseId) n++;
    haulers += Math.min(2, n);
  }
  haulers = Math.min(4, haulers);
  const tc = tracks.length;
  return { tracks: tc, trackIds: tracks.map((t: Any) => t.data.id), haulers, storageBonus: tc * 50 + haulers * 50, speedMult: 1 + tc * 0.25 + haulers * 0.08 };
}
export function seasonNow(g: Any): EX.SeasonDef { return EX.seasonOf(g.state.worldTime); }

// ===========================================================================
// Structure placement hooks
// ===========================================================================
export function onStructurePlaced(g: Any, data: StructureData): void {
  if (data.type === 'haul_track') {
    g.unlock('haul_track');
    const mine = [...g.structs.values()].filter((s: Any) => isMineType(s.data.type) && s.data.baseId === data.baseId && Math.hypot(s.data.x - data.x, s.data.z - data.z) <= 7)
      .sort((a: Any, b: Any) => Math.hypot(a.data.x - data.x, a.data.z - data.z) - Math.hypot(b.data.x - data.x, b.data.z - data.z))[0];
    if (mine) g.ui.toast(`Haul Cart Track linked to ${STRUCTURE_DEFS[mine.data.type]?.name || 'mine'}: +50 storage and +25% speed.`, 'good');
    else g.ui.toast('Haul Cart Track built. Place it within 7 blocks of a resource mine to link it.', 'info');
  } else if (data.type === 'expedition_portal') {
    g.unlock('expedition_portal');
    g.ui.toast('Expedition Portal online. Interact with it (E) to start a 3-room dungeon run from your base.', 'good');
  }
}

// ===========================================================================
// Weekly night siege & final boss
// ===========================================================================
function nearestBase(g: Any): Any {
  const p = g.state.player;
  return g.state.bases.slice().sort((a: Any, b: Any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null;
}
export function updateSiege(g: Any, dt: number): void {
  const st = g.state;
  if (!st) return;
  // weekly night siege: day 7, 14, 21 ... at 20:00. World settings: Raid Frequency 0 = no sieges, 80+ = every night.
  const raidW = wsVal(st, 'raidFrequency');
  const nightly = raidW >= 80;
  if (!g.siege && st.bases.length > 0 && raidW > 0 && g.dayNumber >= EX.SIEGE_FIRST_DAY && g.hour >= 20 && (nightly || g.dayNumber % 7 === 0)) {
    const week = Math.max(1, Math.floor(g.dayNumber / 7));
    const key = nightly ? g.dayNumber : week;
    if (st.lastSiegeWeek < key && !st.raid.active) {
      startSiege(g, week);
      if (nightly) st.lastSiegeWeek = g.dayNumber;
    }
  }
  const s = g.siege;
  if (!s) return;
  const base = st.bases.find((b: Any) => b.id === s.baseId);
  if (!base) { g.siege = null; return; }
  s.spawnT -= dt;
  const alive = siegeAlive(g);
  if (s.spawned < s.total && s.spawnT <= 0) {
    s.spawnT = Math.max(0.9, 2.2 - s.week * 0.12);
    spawnSiegeEnemy(g, s, base);
    s.spawned++;
  }
  if (st.worldTime >= s.endsAt && (s.spawned < s.total || alive > 0)) {
    // siege timed out: attackers lose interest and become ordinary roamers
    clearSiegeMobs(g, false);
    g.siege = null;
    g.ui.toast('The night siege broke off. The base still stands.', 'info');
    return;
  }
  if (s.spawned >= s.total && alive <= 0) {
    g.siege = null;
    st.stats.siegesSurvived++;
    const reward = Math.round((140 + s.week * 45) * goldMul(g));
    g.addGold(reward, true);
    g.addXp(160 + s.week * 40);
    g.addItemOrDrop('monster_core', 1, undefined, undefined, undefined, true);
    st.defenseBest = Math.max(st.defenseBest, s.total);
    g.unlock('siege_survived');
    const v = g.world ? g.nearestLiveVillage?.(base.x, base.z, 220) : null;
    if (v) addRep(g, v.id, 10);
    g.audio.levelUp();
    g.ui.toast(`Weekly siege survived! ${s.total} attackers defeated. Reward: ${reward} gold, 1 Monster Core${v ? ', +10 village reputation' : ''}.`, 'good');
    g.saveGame(false);
  }
}
function siegeAlive(g: Any): number {
  let n = 0;
  for (const m of g.npcs) if (m.faction === 'bandit' && m.eventTag === 'siege') n++;
  for (const m of g.zombies) if (m.eventTag === 'siege') n++;
  return n;
}
function clearSiegeMobs(g: Any, remove: boolean): void {
  for (const arr of [g.npcs, g.zombies] as Any[][]) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const m = arr[i];
      if (m.eventTag !== 'siege') continue;
      if (remove) { g.removeMob(m); arr.splice(i, 1); }
      else { m.eventTag = undefined; m.raid = false; }
    }
  }
}
function startSiege(g: Any, week: number): void {
  const st = g.state, base = nearestBase(g);
  if (!base) return;
  const total = Math.max(4, Math.round(EX.siegeCount(week, st.clearedCamps.length) * clamp(sRaidMul(st), 0.5, 2)));
  g.siege = { week, total, spawned: 0, spawnT: 0.4, baseId: base.id, endsAt: st.worldTime + 230 };
  st.lastSiegeWeek = week;
  g.audio.raid();
  g.ui.toast(`NIGHT SIEGE! ${total} bandits and undead are attacking ${base.name}. Defend the Palbox!`, 'error');
}
function spawnSiegeEnemy(g: Any, s: Any, base: Any): void {
  const week = s.week, i = s.spawned;
  const r = g.baseRadius(base) + 5 + Math.random() * 4;
  for (let tries = 0; tries < 8; tries++) {
    const a = Math.random() * Math.PI * 2;
    const x = clamp(base.x + Math.cos(a) * r, 5, WORLD_SIZE - 6), z = clamp(base.z + Math.sin(a) * r, 5, WORLD_SIZE - 6);
    const y = g.surfaceSpawnPoint(x, z) ?? g.world.floorBelow(x, z, base.y + 6, 12);
    if (y === null) continue;
    // hero units: a zombie boss and a bandit captain lead the assault
    if (i === 0 && wsVal(g.state, 'bossDifficulty') > 0) { g.spawnZombieAt('boss', x, z, y, { raid: true, baseId: base.id, bonusLevel: 2 + week, eventTag: 'siege', aggro: true }); g.ui.toast('A Raid Boss leads the siege!', 'error'); return; }
    if (i === 1) {
      const m = g.spawnNpc({ type: 'bandit_captain', x, z, y, faction: 'bandit', role: 'melee', eventTag: 'siege', level: 10 + week * 2 });
      if (m) { m.boss = true; g.ui.toast('A Bandit Captain commands the siege!', 'error'); }
      return;
    }
    if (i % 3 === 2) {
      const zt = ['fast', 'armored', 'standard', 'explosive', 'poison'][Math.floor(Math.random() * 5)];
      g.spawnZombieAt(zt, x, z, y, { raid: true, baseId: base.id, bonusLevel: 1 + week, eventTag: 'siege', aggro: true });
    } else {
      const bt = ['bandit_raider', 'bandit_heavy', 'bandit_archer', 'bandit_scout', 'bandit_raider'][Math.floor(Math.random() * 5)];
      g.spawnNpc({ type: bt, x, z, y, faction: 'bandit', role: bt === 'bandit_archer' ? 'archer' : 'melee', eventTag: 'siege', level: 6 + week * 2, ranged: bt === 'bandit_archer' });
    }
    return;
  }
}

// ===========================================================================
// Dynamic events: extra pool entries, camp revenge, final boss, end rewards
// ===========================================================================
export function eventPoolExtras(g: Any, pool: string[]): void {
  const st = g.state;
  if (st.clearedCamps.length >= 2 && st.bases.length > 0) pool.push('camp_revenge');
  if (g.dayNumber >= 10 && st.stats.siegesSurvived >= 1 && !st.finalBossDefeated) pool.push('cinder_colossus');
  if (g.weatherKind === 'rain' || g.storm) { pool.push('storm_rare_pal', 'storm_rare_pal'); }
}
export function startExpansionEvent(g: Any, kind: string): boolean {
  const st = g.state, p = st.player, def = EVENT_DEFS[kind as keyof typeof EVENT_DEFS];
  if (!def) return false;
  if (kind === 'camp_revenge') {
    const base = nearestBase(g);
    if (!base) return false;
    const count = Math.min(14, 5 + Math.floor(g.dayNumber / 4) + Math.min(4, st.clearedCamps.length));
    const types = ['bandit_raider', 'bandit_heavy', 'bandit_archer', 'bandit_scout', 'bandit_raider'];
    if (count >= 7) types.unshift('bandit_captain');
    const spawned = g.spawnBanditGroup(g.baseRadius(base) + 5, count, { cx: base.x, cz: base.z, types, eventTag: 'camp_revenge' });
    if (!spawned.length) return false;
    g.event = { kind, title: def.title, desc: def.desc, x: base.x, z: base.z, endsAt: st.worldTime + def.duration, total: spawned.length, resolved: false, reward: true, baseId: base.id };
    g.eventT = 0.5; g.audio.raid();
    g.ui.toast(`EVENT · ${def.title}: ${def.desc}`, 'error');
    return true;
  }
  if (kind === 'cinder_colossus') {
    let spot: Any = null;
    for (let i = 0; i < 12 && !spot; i++) spot = g.findEventSpot(p.x, p.z, 22, 34);
    if (!spot) return false;
    const fireBoss = PAL_SPECIES.filter(s => s.elements.includes('fire') && s.rarity >= 2);
    const pool = fireBoss.length ? fireBoss : (PAL_SPECIES.filter(s => s.elements.includes('fire')).length ? PAL_SPECIES.filter(s => s.elements.includes('fire')) : PAL_SPECIES);
    const sp = pool[Math.floor(Math.random() * pool.length)];
    const level = 34 + Math.floor(g.dayNumber * 0.6) + Math.min(8, (st.lastSiegeWeek || 1) * 2);
    const m = g.spawnWildPal({ species: sp, x: spot.x, z: spot.z, level, boss: true, temper: 'aggressive', eventTag: kind, quiet: true });
    if (!m) return false;
    m.finalBoss = true; m.name = 'Cinder Colossus';
    m.maxHp = Math.round(m.maxHp * 2.0); m.hp = m.maxHp; m.atk *= 1.3;
    m.aggro = true; m.aggroUntil = performance.now() / 1000 + 900;
    g.activeBoss = m;
    g.ui.setBoss({ name: m.name, level: m.level, hp: m.hp, maxHp: m.maxHp, kind: 'wildpal' });
    g.event = { kind, title: def.title, desc: def.desc, x: spot.x, z: spot.z, endsAt: st.worldTime + def.duration, total: 1, resolved: false, reward: true };
    g.eventT = 0.5; g.audio.raid();
    g.ui.toast(`FINAL BOSS · ${def.title}: ${def.desc}`, 'error');
    return true;
  }
  return false;
}
export function onEventEnd(g: Any, ev: Any, success: boolean): void {
  const st = g.state;
  if (!st || !ev) return;
  if (success && ev.poiId) {
    if (ev.kind === 'village_attack') addRep(g, ev.poiId, 18);
    else if (ev.kind === 'village_help') addRep(g, ev.poiId, 12);
  }
  const def = EVENT_DEFS[ev.kind as keyof typeof EVENT_DEFS];
  const shift = EX.marketShiftFor(ev.kind);
  if (shift && (success || (def && !def.hostile))) {
    st.market = { until: st.worldTime + EX.MARKET_DURATION, sellMul: shift.sellMul, buyMul: shift.buyMul, label: shift.label };
    g.ui.toast(`Market shift (15 min): ${shift.label}.`, 'info');
  }
}

// ===========================================================================
// Distant simulation extensions (guards, camps, spring refill, quest Pals)
// ===========================================================================
export function updateDistantExt(g: Any): void {
  const st = g.state;
  if (!st || !g.world) return;
  // hired guards go home when their contract ends
  for (const poiId of Object.keys(st.hiredGuards)) {
    const hg = st.hiredGuards[poiId];
    if (g.dayNumber >= hg.untilDay) {
      delete st.hiredGuards[poiId];
      const uid = 'n_hired_' + poiId;
      for (let i = g.npcs.length - 1; i >= 0; i--) if (g.npcs[i].uid === uid) { g.removeMob(g.npcs[i]); g.npcs.splice(i, 1); }
      g.ui.toast(`${hg.name}'s contract ended. Hire a guard again at the village.`, 'info');
    }
  }
  // cleared bandit camps rebuild after a while, stronger each time
  for (const poi of g.world.pois) {
    if (poi.kind !== 'camp' || !st.clearedCamps.includes(poi.id)) continue;
    const at = st.campClearedAt[poi.id];
    if (!at || st.worldTime - at < EX.CAMP_RESPAWN) continue;
    st.clearedCamps = st.clearedCamps.filter((id: string) => id !== poi.id);
    const cyc = (st.campCycles[poi.id] || 0) + 1;
    st.campCycles[poi.id] = cyc;
    st.campStrength[poi.id] = Math.min(4, 1 + cyc + Math.floor((g.dayNumber - 1) / 6));
    delete st.campClearedAt[poi.id];
    for (const k of [...g.deadNpcs]) if (k.startsWith(poi.id + ':')) g.deadNpcs.delete(k);
    const p = st.player;
    if (Math.hypot(poi.x - p.x, poi.z - p.z) < 90) {
      g.ui.toast(`Bandits rebuilt ${poi.name || 'a camp'} (strength ${st.campStrength[poi.id]}). Clear it again for rewards.`, 'info');
    }
  }
  // spring rain slowly refills depleted resource mines
  if (EX.seasonOf(st.worldTime).key === 'spring') {
    for (const s of g.structs.values()) {
      const d = s.data;
      if (!isMineType(d.type)) continue;
      const max = Math.round((d.richness || 1) * 650);
      if ((d.remaining ?? max) < max) d.remaining = Math.min(max, (d.remaining ?? 0) + 8);
    }
  }
  // lost Pal quests: respawn the target when the player is near the village
  const p = st.player;
  for (const q of st.quests) {
    if (q.kind !== 'lost_pal' || q.status !== 'active' || (q.progress || 0) >= 1) continue;
    if (q.targetUid && !g.wildMobs.some((m: Any) => m.uid === q.targetUid && m.hp > 0)) q.targetUid = undefined;
    const poi = villagePoi(g, q.poiId);
    if (!q.targetUid && poi && Math.hypot(poi.x - p.x, poi.z - p.z) < 62) ensureQuestPals(g, q.poiId);
  }
  if (st.market && st.worldTime >= st.market.until) st.market = null;
}

// ===========================================================================
// Tutorial / onboarding
// ===========================================================================
export function updateTutorial(g: Any, dt: number): void {
  const st = g.state;
  if (!st || st.tutorialOff) return;
  g.tutorialT = (g.tutorialT || 0) - dt;
  if (g.tutorialT > 0) return;
  g.tutorialT = 0.5;
  g.tutorialMoved = g.walkDist > 4;
  const step = st.tutorialStep;
  if (step >= EX.TUTORIAL_STEPS.length) { st.tutorialOff = true; return; }
  if (EX.tutorialDone(step, st, g.tutorialMoved, [...g.structs.values()].map((s: Any) => s.data))) {
    st.tutorialStep = step + 1;
    const next = EX.TUTORIAL_STEPS[st.tutorialStep];
    if (next) { g.ui.toast(`Tutorial ${st.tutorialStep + 1}/${EX.TUTORIAL_STEPS.length} · ${next.title}: ${next.hint}`, 'info'); g.audio.click(); }
    else { g.ui.toast('Tutorial complete! Explore, build and master the Wildlands.', 'good'); g.audio.levelUp(); st.tutorialOff = true; }
    g.ui.refreshIfOpen();
  }
}
export function tutorialView(g: Any): { show: boolean; step: number; total: number; title: string; hint: string } {
  const st = g.state;
  const total = EX.TUTORIAL_STEPS.length;
  if (!st || st.tutorialOff || st.tutorialStep >= total) return { show: false, step: total, total, title: '', hint: '' };
  const s = EX.TUTORIAL_STEPS[st.tutorialStep];
  return { show: true, step: st.tutorialStep, total, title: s.title, hint: s.hint };
}

// ===========================================================================
// Codex goal: catch one Pal of every element
// ===========================================================================
export const CODEX_ELEMENTS = ['grass', 'fire', 'water', 'earth', 'electric', 'ice', 'dark', 'flying', 'neutral'];
export function codexElementStatus(g: Any): { el: string; ok: boolean }[] {
  const codex = g.state.codex || {};
  const have = new Set<string>();
  for (const sp of PAL_SPECIES) if ((codex[sp.id]?.caught || 0) > 0) for (const e of sp.elements) have.add(e);
  return CODEX_ELEMENTS.map(el => ({ el, ok: have.has(el) }));
}
export function codexClaim(g: Any): void {
  const st = g.state;
  if (st.codexGoal) return;
  const status = codexElementStatus(g);
  if (status.some(s => !s.ok)) { g.throttledToast?.('Catch at least one Pal of every element to claim the Codex goal.', 'codexfail'); g.audio.error(); return; }
  st.codexGoal = true;
  g.addGold(EX.CODEX_GOAL_GOLD, true);
  g.addItemOrDrop('monster_core', 1, undefined, undefined, undefined, true);
  g.addXp(200);
  g.unlock('codex_goal');
  g.audio.levelUp();
  g.ui.toast('Codex goal complete! You caught every element. Reward: 500 gold, 1 Monster Core, 200 XP.', 'good');
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ===========================================================================
// Dungeon runs
// ===========================================================================
function freeSpotNear(g: Any, cx: number, cy: number, cz: number, rMin: number, rMax: number): { x: number; y: number; z: number } | null {
  for (let tries = 0; tries < 18; tries++) {
    const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
    const x = clamp(cx + Math.cos(a) * r, 5, WORLD_SIZE - 6), z = clamp(cz + Math.sin(a) * r, 5, WORLD_SIZE - 6);
    let y = g.surfaceSpawnPoint(x, z);
    if (y === null || Math.abs((y as number) - cy) > 7) y = g.world.floorBelow(x, z, cy + 3, 9);
    if (y === null || Math.abs((y as number) - cy) > 11) continue;
    return { x, y: y as number, z };
  }
  return null;
}
export function startDungeonRun(g: Any, poi: Any | null): void {
  const st = g.state, p = st.player;
  if (!st) return;
  if (g.dungeonRun) { g.ui.toast('A dungeon run is already in progress.', 'info'); return; }
  if (g.siege) { g.ui.toast('Defend your base first! A siege is in progress.', 'error'); return; }
  const key = poi ? poi.id : 'portal';
  const x = poi ? poi.x : p.x, y = poi ? poi.y : p.y, z = poi ? poi.z : p.z;
  const name = poi ? (poi.name || 'Dungeon') : 'Expedition Rift';
  const clears = st.dungeonClears[key] || 0;
  st.dungeonClears[key] = clears;
  g.dungeonRun = { key, name, x, y, z, wave: 0, totalWaves: EX.DUNGEON_WAVES, toSpawn: 0, spawned: 0, spawnT: 0.3, clears, startedAt: st.worldTime, endsAt: st.worldTime + 330, aliveCheckT: 0, portal: !poi, lastX: x, lastZ: z };
  g.audio.raid();
  g.ui.toast(`${name}: dungeon run started! Clear ${EX.DUNGEON_WAVES} waves for gold, gems and a rare Pal egg.`, 'info');
}
function dungeonAlive(g: Any): number {
  let n = 0;
  for (const m of g.npcs) if (m.faction === 'bandit' && m.eventTag === 'dungeon') n++;
  for (const m of g.zombies) if (m.eventTag === 'dungeon') n++;
  return n;
}
function clearDungeonMobs(g: Any): void {
  for (const arr of [g.npcs, g.zombies] as Any[][]) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const m = arr[i];
      if (m.eventTag === 'dungeon') { g.removeMob(m); arr.splice(i, 1); }
    }
  }
}
function beginWave(g: Any, run: Any): void {
  const wave = run.wave; // 0-based
  const count = 3 + wave * 2 + Math.min(3, Math.floor(g.dayNumber / 5));
  run.toSpawn = count; run.spawned = 0; run.spawnT = 0.4;
  g.ui.toast(`${run.name}: wave ${wave + 1}/${run.totalWaves} — ${count} enemies incoming!`, 'info');
  g.audio.raid();
}
export function updateDungeonRun(g: Any, dt: number): void {
  const run = g.dungeonRun;
  if (!run || !g.state) return;
  const st = g.state, p = st.player;
  const centerX = run.portal ? p.x : run.x, centerZ = run.portal ? p.z : run.z;
  run.lastX = centerX; run.lastZ = centerZ;
  if (st.worldTime >= run.endsAt || Math.hypot(p.x - centerX, p.z - centerZ) > 85) {
    clearDungeonMobs(g);
    g.dungeonRun = null;
    g.ui.toast(`${run.name}: run over. You left the dungeon area.`, 'info');
    return;
  }
  if (run.toSpawn <= 0 && run.spawned <= 0) {
    beginWave(g, run);
  }
  run.spawnT -= dt;
  if (run.spawned < run.toSpawn && run.spawnT <= 0) {
    run.spawnT = 0.75;
    const spot = freeSpotNear(g, centerX, p.y, centerZ, 7, 11) || freeSpotNear(g, centerX, p.y, centerZ, 4, 12);
    if (!spot) { run.spawned++; run.spawnT = 0.1; return; }
    const wave = run.wave, last = run.spawned === run.toSpawn - 1;
    const bonus = 1 + run.clears + wave;
    if (last && wave === run.totalWaves - 1) {
      // final wave ends with a champion
      if (Math.random() < 0.5) {
        const m = g.spawnNpc({ type: run.clears >= 1 ? 'bandit_boss' : 'bandit_captain', x: spot.x, z: spot.z, y: spot.y, faction: 'bandit', role: 'melee', eventTag: 'dungeon', level: 10 + run.clears * 2 + g.dayNumber / 3 });
        if (!m) g.spawnZombieAt('boss', spot.x, spot.z, spot.y, { bonusLevel: bonus, eventTag: 'dungeon', aggro: true });
      } else g.spawnZombieAt('boss', spot.x, spot.z, spot.y, { bonusLevel: bonus, eventTag: 'dungeon', aggro: true });
    } else if (Math.random() < 0.45) {
      const bt = ['bandit_raider', 'bandit_archer', 'bandit_scout', 'bandit_heavy'][Math.floor(Math.random() * 4)];
      g.spawnNpc({ type: bt, x: spot.x, z: spot.z, y: spot.y, faction: 'bandit', role: bt === 'bandit_archer' ? 'archer' : 'melee', eventTag: 'dungeon', level: 5 + run.clears * 2 + wave * 2, ranged: bt === 'bandit_archer' });
    } else {
      const zt = ['standard', 'fast', 'skeleton', 'spider', 'poison', 'armored', 'explosive'][Math.floor(Math.random() * 7)];
      g.spawnZombieAt(zt, spot.x, spot.z, spot.y, { bonusLevel: bonus, eventTag: 'dungeon', aggro: true });
    }
    run.spawned++;
  } else if (run.spawned >= run.toSpawn) {
    run.aliveCheckT = (run.aliveCheckT || 0) - dt;
    if (run.aliveCheckT <= 0) {
      run.aliveCheckT = 0.4;
      if (dungeonAlive(g) <= 0) {
        run.wave++;
        if (run.wave >= run.totalWaves) { completeDungeonRun(g, run); return; }
        beginWave(g, run);
        run.spawned = 0; run.spawnT = 0.6;
      }
    }
  }
}
function completeDungeonRun(g: Any, run: Any): void {
  const st = g.state;
  g.dungeonRun = null;
  clearDungeonMobs(g);
  const rw = EX.dungeonReward(run.clears);
  const gold = Math.round(rw.gold * goldMul(g));
  st.dungeonClears[run.key] = run.clears + 1;
  st.stats.dungeonsCleared++;
  g.addGold(gold, true);
  g.addXp(rw.xp);
  g.addItemOrDrop('pal_essence', 2, undefined, undefined, undefined, true);
  g.addItemOrDrop('amethyst', 2 + Math.min(6, run.clears), undefined, undefined, undefined, true);
  g.unlock('dungeon_clear');
  // bonus ore
  g.addItemOrDrop(['iron_ore', 'silver_ore', 'gold_ore', 'crystal_ore'][Math.min(3, Math.floor(run.clears / 2))] || 'iron_ore', 4, undefined, undefined, undefined, true);
  // rare Pal egg goes to a base incubator
  const rare = PAL_SPECIES.filter(s => s.rarity >= 2);
  const sp = rare[Math.floor(Math.random() * rare.length)] || PAL_SPECIES[0];
  const incubatorBase = st.bases.find((b: Any) => b.eggs.length < 6 && st.structures.some((s: Any) => s.type === 'incubator' && s.baseId === b.id));
  if (incubatorBase) {
    const eggMove = Math.random() < 0.65 ? EX.EGG_MOVE_IDS[Math.floor(Math.random() * EX.EGG_MOVE_IDS.length)] : undefined;
    incubatorBase.eggs.push({ id: Math.random().toString(36).slice(2, 10), speciesId: sp.id, elements: [...sp.elements], traits: [], level: 8 + run.clears * 2, readyAt: st.worldTime + 30, parentNames: [`${run.name} reward`], eggMove });
    g.ui.toast(`${run.name} cleared! Rewards: ${gold} gold, ${rw.xp} XP, 2 Pal Essence, Amethyst and a rare ${sp.name} egg in ${incubatorBase.name}'s incubator.`, 'good');
  } else {
    const bonus = Math.round(80 * goldMul(g));
    g.addGold(bonus, true);
    g.ui.toast(`${run.name} cleared! Rewards: ${gold + bonus} gold (incl. +${bonus} no-incubator bonus), ${rw.xp} XP, 2 Pal Essence and Amethyst. Build an Incubator in a base for a rare Pal egg reward.`, 'good');
  }
  g.audio.levelUp();
  g.saveGame(false);
  g.ui.refreshIfOpen();
}

// ===========================================================================
// Per-frame entry point, siege/dungeon/tutorial views for the HUD
// ===========================================================================
export function updateExpansion(g: Any, dt: number): void {
  if (!g.state) return;
  g.storm = g.weatherKind === 'rain';
  updateSiege(g, dt);
  updateDungeonRun(g, dt);
  updateTutorial(g, dt);
}

export function siegeView(g: Any): { active: boolean; left: number; week: number; total: number } {
  const s = g.siege;
  if (!s) return { active: false, left: 0, week: 0, total: 0 };
  return { active: true, left: Math.max(0, s.total - s.spawned) + siegeAlive(g), week: s.week, total: s.total };
}
export function dungeonView(g: Any): Any {
  const r = g.dungeonRun;
  if (!r) return null;
  const left = Math.max(0, r.toSpawn - r.spawned) + dungeonAlive(g);
  return { name: r.name, wave: r.wave + 1, totalWaves: r.totalWaves, left, secs: Math.max(0, Math.ceil(r.endsAt - g.state.worldTime)) };
}
export function activeDungeonPoi(g: Any): string | null {
  return g.dungeonRun && !g.dungeonRun.portal ? g.dungeonRun.key : null;
}
export function expansionPois(g: Any): { x: number; z: number; color: string; label: string }[] {
  const out: { x: number; z: number; color: string; label: string }[] = [];
  if (g.event) out.push({ x: g.event.x, z: g.event.z, color: '#ffcf5c', label: 'Event' });
  if (g.siege && g.state.bases.length) { const b = g.state.bases.find((x: Any) => x.id === g.siege.baseId); if (b) out.push({ x: b.x, z: b.z, color: '#ff5c4d', label: 'Siege' }); }
  if (g.dungeonRun) out.push({ x: g.dungeonRun.lastX ?? g.dungeonRun.x, z: g.dungeonRun.lastZ ?? g.dungeonRun.z, color: '#b58cff', label: 'Dungeon' });
  return out;
}

// ===========================================================================
// On-load restore: hired guards, quest Pals, cleanup
// ===========================================================================
export function restoreExpansionOnLoad(g: Any): void {
  const st = g.state;
  if (!st) return;
  for (const poiId of Object.keys(st.hiredGuards)) {
    const hg = st.hiredGuards[poiId];
    if (!hg || g.dayNumber >= hg.untilDay) { delete st.hiredGuards[poiId]; continue; }
    spawnHiredGuard(g, poiId, hg.name);
  }
  for (const q of st.quests) if (q.kind === 'lost_pal' && q.status === 'active' && (q.progress || 0) < 1) { q.targetUid = undefined; }
  // clear stale runtime entities
  for (const arr of [g.npcs, g.zombies] as Any[][]) for (let i = arr.length - 1; i >= 0; i--) { const m = arr[i]; if (m.eventTag === 'siege' || m.eventTag === 'dungeon' || m.eventTag === 'camp_revenge') { g.removeMob(m); arr.splice(i, 1); } }
  g.siege = null; g.dungeonRun = null;
  if (st.market && st.worldTime >= st.market.until) st.market = null;
}

// ===========================================================================
// UI action bridge: returns true when handled
// ===========================================================================
export function expansionUiAction(g: Any, action: string, arg: string): boolean {
  const st = g.state;
  if (!st) return false;
  switch (action) {
    case 'quest_accept': acceptQuest(g, arg); return true;
    case 'quest_claim': claimQuest(g, arg); return true;
    case 'hire_guard': hireGuard(g, arg); return true;
    case 'village_rest': restInVillage(g, arg); return true;
    case 'village_plot': buyVillagePlot(g, arg); return true;
    case 'deliver_order': deliverOrder(g, arg); return true;
    case 'pal_role': { const i = arg.indexOf('|'); if (i > 0) setPalRole(g, arg.slice(0, i), arg.slice(i + 1)); return true; }
    case 'pal_cmd': palCommand(g, arg); return true;
    case 'codex_claim': codexClaim(g); return true;
    case 'tutorial_skip':
      st.tutorialOff = true; g.ui.toast('Tutorial hidden. Turn it back on any time from MENU.', 'info'); g.ui.refreshIfOpen(); return true;
    case 'tutorial_toggle': {
      if (st.tutorialOff) {
        if (st.tutorialStep >= EX.TUTORIAL_STEPS.length) st.tutorialStep = 0;
        st.tutorialOff = false;
        g.ui.toast(`Tutorial hints on (${st.tutorialStep + 1}/${EX.TUTORIAL_STEPS.length}). Press Skip on the HUD card to hide them.`, 'info');
      } else {
        st.tutorialOff = true;
        g.ui.toast('Tutorial hints off. Turn them on any time from MENU.', 'info');
      }
      g.audio.click(); g.ui.refreshIfOpen(); return true;
    }
    case 'tutorial_restart':
      st.tutorialStep = 0; st.tutorialOff = false; g.tutorialT = 0; g.tutorialMoved = false; g.walkDist = 0;
      g.ui.toast('Tutorial restarted. Press Skip on the HUD card to hide it.', 'info'); g.audio.click(); g.ui.refreshIfOpen(); return true;
    case 'share_seed': {
      g.ui.shareCode = encodeSeedCode(st.seed); g.ui.shareError = ''; g.audio.click();
      g.ui.toast(`Seed code ready: ${g.ui.shareCode}. Paste it in the title screen New World seed box to create the same map.`, 'info');
      g.ui.refreshIfOpen(); return true;
    }
    case 'share_export': {
      try { g.ui.shareCode = encodeSaveCode(st); g.ui.shareError = ''; g.audio.click(); }
      catch { g.ui.shareError = 'Could not create a save code. Browser storage may be full.'; }
      g.ui.refreshIfOpen(); return true;
    }
    case 'share_import': {
      const el = typeof document !== 'undefined' ? document.getElementById('share-code') as HTMLTextAreaElement | null : null;
      const code = (el?.value || '').trim();
      const imported = code ? decodeSaveCode(code) : null;
      if (!imported) { g.ui.shareError = 'That is not a valid PALB-SAVE-1 code. Paste the full text.'; g.ui.refreshIfOpen(); return true; }
      g.mode = 'menu';
      saveState(imported);
      g.ui.shareError = '';
      g.ui.toast('World imported! Loading the shared save...', 'good');
      window.setTimeout(() => window.location.reload(), 450);
      return true;
    }
    default: return false;
  }
}

// Keep PLANTS/JOB helper referenced so tree-shakers do not complain about unused imports
void JOB_NAMES; void MINE_INFO; void mineStorageCap; void mineSpeedMult; void mineWorkerCap; void PAL_TRAITS;
