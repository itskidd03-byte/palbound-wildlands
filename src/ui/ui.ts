import type { Game } from '../game';
import { ITEMS, OBJECTIVES, STRUCTURE_DEFS, BUILD_CATEGORIES, parseCost, baseLevelDef, WORLD_SIZE, bagSlotsFor } from '../data';
import { icon } from './icons';
import { renderPanelContent, esc } from './panels';
import { clamp } from '../core/rng';
import { hasSave } from '../save';
import { tutorialView, siegeView, dungeonView, expansionPois } from '../expansions-runtime';
import { seasonOf, seasonDayOf } from '../expansions';
import type { Quality, IconShape } from '../types';
import { loadControlPrefs, saveControlPrefs, type ControlPrefs } from '../control-prefs';
import {
  WORLD_PRESETS, WORLD_PRESET_BY_KEY, presetWorld, TECH_DEFS, inventoryWeight, sCarryCap,
  type WorldSettings, type WorldSettingKey, type WorldPresetKey,
} from '../frontier';

export interface BossInfo { name: string; level: number; hp: number; maxHp: number; kind: string }

type PalTab = 'box' | 'base' | 'breed' | 'paldex';
type InvTab = 'items' | 'craft';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export class UI {
  game: Game;
  touch = false;
  panel: string | null = null;
  invTab: InvTab = 'items';
  bagSel: string | null = null;
  bagPage = 0;
  bagSort: 'type' | 'name' | 'value' | 'custom' = 'type';
  bagFilter = 'all';
  bagSearch = '';
  splitId: string | null = null;
  splitQty = 1;
  trashPending: string | null = null;
  trashQty = 1;
  lootSource: 'cache' | 'bag' = 'cache';
  activeLootId: string | undefined;
  activeChestId: string | undefined;
  lootLog: { text: string; rarity: number; at: number }[] = [];
  private dragPayload = '';
  palTab: PalTab = 'box';
  buildCat = 'All';
  buildSearch = '';
  palboxPage = 0;
  craftStation = 'all';
  activeBaseId: string | undefined;
  activeTraderId: string | undefined;
  activeMineId: string | undefined;
  activeVillageId: string | undefined;
  shareCode = '';
  shareError = '';
  settingsFrom = 'menu';
  menuWorld: WorldSettings = presetWorld('balanced');
  menuTutorial = false;
  /** Phone/touch control settings, saved per device. */
  controls: ControlPrefs = loadControlPrefs();
  salvagePending: string | null = null;
  touchIntroStep = 0;
  private touchIntroShown = false;
  private touchUiSig = '';
  private quickSig = '';
  private focusSel = '';
  worldFrom: 'menu' | 'pause' | 'settings' = 'menu';
  activeFarmId: string | undefined;
  activeChargerId: string | undefined;
  activeHumanId: string | undefined;
  activeStallId: string | undefined;
  activeStructId: string | undefined;
  crewTab = 'workers';
  techCat = 'all';
  // Paldex encyclopedia filters and selection
  private paldexScrollDetail = false;
  paldexFilter = 'all';
  paldexElement = 'all';
  paldexRarity = 'all';
  paldexSearch = '';
  paldexSel: string | null = null;
  paldexPage = 0;

  private root!: HTMLElement;
  private loadingEl!: HTMLElement; private loadText!: HTMLElement; private loadBar!: HTMLElement;
  private menuEl!: HTMLElement; private hudEl!: HTMLElement; private hotbarEl!: HTMLElement;
  private targetEl!: HTMLElement; private promptEl!: HTMLElement;
  private wrapEl!: HTMLElement; private sheetEl!: HTMLElement;
  private toastsEl!: HTMLElement; private pickupsEl!: HTMLElement; private hurtEl!: HTMLElement;
  private placingBar!: HTMLElement; private placingText!: HTMLElement; private placingKeys!: HTMLElement;
  private bossBar!: HTMLElement; private bossLabel!: HTMLElement; private bossFill!: HTMLElement; private bossText!: HTMLElement;
  private raidEl!: HTMLElement;
  private minimapCv: HTMLCanvasElement | null = null; private minimapCtx: CanvasRenderingContext2D | null = null;
  private mapBase: HTMLCanvasElement | null = null;
  private boss: BossInfo | null = null;
  private resetScroll = false;
  private mineRingEl: HTMLElement | null = null;
  private mineRingFill: SVGCircleElement | null = null;
  private mineRingSig = '';
  private minimapT = 0;
  private hurtFlashV = 0;
  private hotbarSig = '';
  private objSig = '';
  private timeSig = '';
  private raidSig = '';
  private eventSig = '';
  private bossSig = '';
  private placingSig = '';
  private tutorialSig = '';
  private pickupCount = 0;
  private lastLoadingText = '';

  // touch state
  private lookId: number | null = null; private lookLX = 0; private lookLY = 0;
  private joyId: number | null = null; private joyCX = 0; private joyCY = 0;

  constructor(game: Game) { this.game = game; }

  get modalOpen(): boolean { return this.panel !== null; }

  // -------------------------------------------------------------------------
  // Boot: build the DOM shell
  // -------------------------------------------------------------------------
  init(): void {
    this.touch = this.game.isTouch || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    document.body.classList.toggle('touch', this.touch);
    // Tutorial hints are optional and off by default for new worlds; remember the player's choice.
    try { this.menuTutorial = localStorage.getItem('palbound_wildlands_tutorial_opt') === '1'; } catch { /* keep default off */ }
    this.root = $('ui-root');
    this.root.innerHTML = `
      <div id="hurt-flash" class="hurt-flash"></div>

      <div id="hud" class="hud hidden">
        <div class="hud-tl">
          <div class="vitals panel-glass">
            <div class="lvl-row">
              <span class="lvl-badge" id="hud-lvl">1</span>
              <div class="lvl-meta"><b>Explorer</b><small id="hud-xptext">0 / 60 XP</small></div>
              <span class="day-chip" id="hud-time">Day 1 · 07:00</span>
            </div>
            <div class="bar-row"><span>HP</span><div class="hud-bar hp"><i id="hud-hp"></i></div><em id="hud-hp-text">100/100</em></div>
            <div class="bar-row"><span>STA</span><div class="hud-bar sta"><i id="hud-sta"></i></div><em id="hud-sta-text"></em></div>
            <div class="bar-row"><span>FOOD</span><div class="hud-bar food"><i id="hud-food"></i></div><em id="hud-food-text"></em></div>
            <div class="bar-row"><span>WATER</span><div class="hud-bar thirst"><i id="hud-thirst"></i></div><em id="hud-thirst-text"></em></div>
            <div class="xpbar"><i id="hud-xp"></i></div>
            <div class="gold-line" title="Gold Coins"><span class="gold-ico">●</span><b id="hud-gold">0</b><span class="gold-label">GOLD</span></div>
            <div class="weight-line" id="hud-weight" title="Pack weight. Change Carry Weight in World Settings.">Pack 0 kg</div>
          </div>
          <div class="objective panel-glass" id="hud-objective">
            <span class="obj-tag" id="hud-obj-tag">Objective 1/18</span>
            <b id="hud-obj-title"></b>
            <small id="hud-obj-hint"></small>
            <button class="btn tiny cyan obj-go hidden" id="hud-obj-go" data-action="objective_go"></button>
          </div>
          <div class="tutorial panel-glass hidden" id="hud-tutorial">
            <div class="tut-top"><span class="obj-tag" id="hud-tut-step">Tutorial 1/9</span><button class="tut-skip" data-action="tutorial_skip" title="Hide tutorial hints">Skip</button></div>
            <b id="hud-tut-title"></b>
            <small id="hud-tut-hint"></small>
          </div>
        </div>

        <div class="hud-tc">
          <div class="biome-chip panel-glass"><span id="hud-biome">Meadow Plains</span><em id="hud-weather"></em><em id="hud-depth"></em></div>
          <div class="prospect-chip panel-glass hidden" id="hud-prospect-chip"><span id="hud-prospect"></span></div>
          <div id="hud-raid" class="raid-banner hidden"></div>
          <div id="hud-event" class="event-banner hidden"></div>
          <div id="boss-bar" class="boss-bar hidden">
            <div class="boss-top"><span class="boss-tag">BOSS</span><b id="boss-label"></b><em id="boss-text"></em></div>
            <div class="boss-track"><i id="boss-fill"></i></div>
          </div>
        </div>

        <div class="hud-tr">
          <div class="minimap-wrap panel-glass">
            <canvas id="minimap" width="164" height="164"></canvas>
            <div class="minimap-label"><span id="map-coords">128, 128</span><span>N ↑</span></div>
          </div>
          <div class="quick-row">
            <button class="hud-btn" data-panel="bag" title="Open your inventory bag"><b>BAG</b><small id="bag-slot-label">20</small></button>
            <button class="hud-btn" data-panel="inventory"><b>PACK</b><small>I</small></button>
            <button class="hud-btn" data-panel="pals"><b>PALS</b><small>P</small></button>
            <button class="hud-btn hidden" data-quick="paldex" data-panel="paldex" title="Open the Paldex creature encyclopedia"><b>PALDEX</b><small>X</small></button>
            <button class="hud-btn hidden" data-quick="crew" data-panel="crew" title="Recruited humans, jobs, base market and building manager"><b>CREW</b><small>H</small></button>
            <button class="hud-btn" data-panel="build"><b>BUILD</b><small>B</small></button>
            <button class="hud-btn hidden" data-quick="tech" data-panel="tech"><b>TECH</b><small>T</small></button>
            <button class="hud-btn hidden" data-quick="ride" id="ride-btn" data-action="mount_toggle" title="Ride your companion Pal with a compatible saddle (F)"><b id="ride-btn-label">RIDE</b><small>F</small></button>
            <button class="hud-btn" data-action="pause_open"><b>MENU</b><small>Esc</small></button>
          </div>
        </div>

        <div class="crosshair" aria-hidden="true"><i></i><i></i></div>
        <div id="mine-ring" class="mine-ring hidden" aria-hidden="true">
          <svg viewBox="0 0 44 44"><circle class="mine-ring-track" cx="22" cy="22" r="17" /><circle class="mine-ring-fill" cx="22" cy="22" r="17" /></svg>
        </div>
        <div id="target-label" class="target-pill hidden"></div>

        <div class="hud-bc">
          <div id="prompt-label" class="prompt-pill hidden"></div>
          <div id="placing-bar" class="placing-bar hidden"><b id="placing-text"></b><span id="placing-keys" class="placing-keys"></span></div>
          <div id="hotbar" class="hotbar"></div>
          <div class="controls-hint" id="controls-hint">WASD move · Shift sprint · Space jump · LMB mine/attack · RMB use · E interact · C sphere · Q dodge · R rotate</div>
        </div>

        <div id="mobile-controls" class="mobile-controls">
          <div id="joy-zone" class="joy-zone">
            <div class="joy-base" id="joy-base"><div class="joy-knob" id="joy-knob"></div></div>
            <span class="joy-hint">MOVE</span>
          </div>
          <div class="touch-actions">
            <button class="tbtn run" data-touch="sprint" id="tbtn-run">RUN</button>
            <button class="tbtn" data-touch="jump">JUMP</button>
            <button class="tbtn hidden" data-touch="descend" id="tbtn-descend">DOWN</button>
            <button class="tbtn hidden" data-touch="mount" id="tbtn-mount">RIDE</button>
            <button class="tbtn hidden" data-touch="use" id="tbtn-use">USE</button>
            <button class="tbtn" data-touch="dodge">DODGE</button>
            <button class="tbtn hidden ctx" data-touch="interact" id="tbtn-interact">E</button>
            <button class="tbtn hidden" data-touch="place" id="tbtn-place">PLACE</button>
            <button class="tbtn ball hidden" data-touch="throw" id="tbtn-ball">BALL</button>
            <button class="tbtn hit" data-touch="attack">HIT</button>
            <button class="tbtn mine" data-touch="mine">MINE</button>
          </div>
        </div>
      </div>

      <div id="touch-intro" class="touch-intro hidden" role="dialog" aria-label="Phone controls guide">
        <div class="ti-top"><span class="obj-tag" id="touch-intro-step">Phone controls 1/3</span><button class="ti-skip" data-action="touch_intro_skip">Skip</button></div>
        <b id="touch-intro-title"></b>
        <small id="touch-intro-text"></small>
        <div class="ti-row"><button class="btn tiny ghost" data-action="touch_intro_skip">Skip</button><button class="btn tiny primary" id="touch-intro-next" data-action="touch_intro_next">Next</button></div>
      </div>

      <div id="menu-screen" class="menu-screen">
        <div class="menu-shade" aria-hidden="true"></div>
        <img class="menu-art" src="./assets/hero.svg" alt="" aria-hidden="true" />
        <div class="menu-shade" aria-hidden="true"></div>
        <div class="menu-inner">
          <div class="menu-badge">VOXEL SURVIVAL SANDBOX</div>
          <div class="menu-brand">
            <img class="menu-icon" src="./assets/icons/icon-192.png" alt="PALBOUND: WILDLANDS game icon" />
            <h1 class="logo"><span class="logo-top">PALBOUND</span><span class="logo-sub">WILDLANDS</span></h1>
          </div>
          <p class="menu-tag">Explore a living 512-block open world. Visit villages, trade for gold, build automated mines with your Pals, fight roaming bandits and survive the night.</p>
          <div class="menu-chips">
            <span>512×512 world</span><span>3,600+ base Pals</span><span>Recursive hybrid breeding</span><span>Land, water &amp; flying mounts</span><span>Technology tree</span><span>26 world sliders &amp; presets</span><span>Wheat &amp; crop farming</span><span>Living villages &amp; traders</span><span>Dynamic events</span><span>12 biomes</span><span>Night raids</span>
          </div>
          <div class="menu-actions">
            <button id="btn-continue" class="btn primary big hidden" data-action="continue">▶ Continue Adventure</button>
            <div class="new-row">
              <input id="seed-input" type="text" maxlength="48" placeholder="World seed or PALB-SEED-… code" autocomplete="off" spellcheck="false" />
              <button class="btn primary big" data-action="start_new">New World</button>
              <button class="btn icon-btn" data-action="random_seed" title="Random seed" aria-label="Random seed">⟳</button>
            </div>
            <div class="menu-tut">
              <button class="chip wp-chip ${this.menuTutorial ? 'on' : ''}" id="menu-tutorial-btn" data-action="menu_tutorial" aria-pressed="${this.menuTutorial}">Tutorial: ${this.menuTutorial ? 'On' : 'Off'}</button>
              <small id="menu-tutorial-note">${this.menuTutorial ? 'On: a 9-step guide shows on the HUD.' : 'Optional guide. Off = start playing at once.'}</small>
            </div>
            <div class="menu-world">
              <span class="menu-world-label">World preset</span>
              <div class="filter-row wrap">${WORLD_PRESETS.map(p => `<button class="chip wp-chip ${this.menuWorld.preset === p.key ? 'on' : ''}" data-action="menu_preset" data-arg="${p.key}" title="${esc(p.desc)}">${esc(p.name)}</button>`).join('')}</div>
              <small class="menu-world-desc" id="menu-world-desc">${esc(WORLD_PRESET_BY_KEY[this.menuWorld.preset]?.desc || '')}</small>
              <button class="btn ghost small" data-panel="world">⚙ Customize World Sliders</button>
            </div>
          </div>
          <div class="menu-links">
            <button class="btn ghost" data-panel="help">How to Play</button>
            <button class="btn ghost" data-panel="settings">Settings</button>
            <a class="btn ghost" href="./library.html" target="_blank" rel="noopener">Asset Library ↗</a>
            <a class="btn ghost" href="https://github.com/itskidd03-byte/palbound-wildlands" target="_blank" rel="noopener">GitHub ↗</a>
          </div>
          <div class="menu-foot">Original procedural low-poly 3D built with Three.js. Works on Android browsers and desktop. In-game art, icons and sound are original procedural work.</div>
        </div>
      </div>

      <div id="loading-screen" class="loading hidden">
        <div class="loading-inner">
          <img src="./assets/icons/icon-512.png" alt="Palbound: Wildlands" class="loading-logo loading-icon" />
          <h2 id="load-text">Shaping the Wildlands…</h2>
          <div class="load-track"><i id="load-bar"></i></div>
          <small>Generating voxel terrain, caves, forests and creatures</small>
        </div>
      </div>

      <div id="panel-wrap" class="panel-wrap"><div class="panel-sheet" id="panel-sheet" role="dialog" aria-modal="true"></div></div>
      <div id="pickups" class="pickups"></div>
      <div id="toasts" class="toasts"></div>
    `;

    this.loadingEl = $('loading-screen'); this.loadText = $('load-text'); this.loadBar = $('load-bar');
    this.menuEl = $('menu-screen'); this.hudEl = $('hud'); this.hotbarEl = $('hotbar');
    this.targetEl = $('target-label'); this.promptEl = $('prompt-label');
    this.wrapEl = $('panel-wrap'); this.sheetEl = $('panel-sheet');
    this.toastsEl = $('toasts'); this.pickupsEl = $('pickups'); this.hurtEl = $('hurt-flash');
    this.placingBar = $('placing-bar'); this.placingText = $('placing-text'); this.placingKeys = $('placing-keys');
    this.bossBar = $('boss-bar'); this.bossLabel = $('boss-label'); this.bossFill = $('boss-fill'); this.bossText = $('boss-text');
    this.raidEl = $('hud-raid');
    this.minimapCv = $('minimap') as HTMLCanvasElement; this.minimapCtx = this.minimapCv.getContext('2d');

    const cont = $<HTMLButtonElement>('btn-continue');
    cont.classList.toggle('hidden', !hasSave());

    this.bindEvents();
    this.bindTouch();
    this.bindJoystick();
    this.applyControls();
  }

  /** Apply phone layout and feedback preferences to the live controls. */
  applyControls(): void {
    const mc = document.getElementById('mobile-controls');
    if (mc) {
      mc.classList.toggle('lefty', this.controls.left);
      mc.style.setProperty('--tbtn-scale', String(this.controls.scale));
      mc.style.setProperty('--tbtn-gap', `${this.controls.gap}px`);
      mc.style.setProperty('--tbtn-alpha', String(this.controls.opacity));
    }
  }

  /** Change one device-saved phone/touch preference. */
  setControl<K extends keyof ControlPrefs>(key: K, value: ControlPrefs[K], rerender = false): void {
    this.controls = { ...this.controls, [key]: value };
    saveControlPrefs(this.controls);
    this.applyControls();
    if (rerender) this.renderPanel();
  }

  // -------------------------------------------------------------------------
  // Event delegation
  // -------------------------------------------------------------------------
  private bindEvents(): void {
    document.addEventListener('pointerdown', () => { this.game.audio.unlock(); }, { passive: true });

    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t === this.wrapEl) { this.closePanel(); return; }
      if (t.closest('[data-ui-close]')) { this.closePanel(); return; }
      // The panel sheet itself carries data-panel="<name>"; any other element with data-panel (HUD, menu, or buttons inside a panel) opens that panel.
      const panelBtn = t.closest('[data-panel]') as HTMLElement | null;
      if (panelBtn && panelBtn !== this.sheetEl) { const nm = panelBtn.dataset.panel; if (nm) this.openPanel(nm); return; }
      const actEl = t.closest('[data-action]') as HTMLElement | null;
      if (actEl) { this.handleAction(actEl.dataset.action || '', actEl.dataset.arg || '', actEl); return; }
    });

    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (t.id === 'build-search') {
        const inp = t as HTMLInputElement;
        const q = inp.value.trim().toLowerCase();
        if (q === 'palace') {
          this.buildSearch = '';
          inp.value = '';
          this.game.onUiAction('palace');
          return;
        }
        this.buildSearch = inp.value;
        this.sheetEl.querySelectorAll<HTMLElement>('.build-card').forEach((card) => {
          card.classList.toggle('hidden', !!q && !(card.dataset.search || '').includes(q));
        });
      } else if (t.matches('[data-slider="sens"]')) {
        this.game.onUiAction('sensitivity', (t as HTMLInputElement).value);
        const v = document.getElementById('sens-val'); if (v) v.textContent = `${(+t.value).toFixed(1)}×`;
      } else if (t.matches('[data-slider="touchsens"], [data-slider="btnscale"], [data-slider="btngap"], [data-slider="btnopacity"]')) {
        const sl = t.dataset.slider;
        const val = Number((t as HTMLInputElement).value);
        if (sl === 'touchsens') {
          this.setControl('touchSens', val);
          const o = document.getElementById('touchsens-val'); if (o) o.textContent = `${val.toFixed(1)}×`;
        } else if (sl === 'btnscale') {
          this.setControl('scale', val);
          const o = document.getElementById('btnscale-val'); if (o) o.textContent = `${Math.round(val * 100)}%`;
        } else if (sl === 'btngap') {
          this.setControl('gap', val);
          const o = document.getElementById('btngap-val'); if (o) o.textContent = `${Math.round(val)}px`;
        } else {
          this.setControl('opacity', val);
          const o = document.getElementById('btnopacity-val'); if (o) o.textContent = `${Math.round(val * 100)}%`;
        }
      } else if (t.matches('[data-slider="world"]')) {
        this.setWorldSlider((t as HTMLInputElement).dataset.key as WorldSettingKey, Number((t as HTMLInputElement).value));
      } else if (t.id === 'paldex-search') {
        this.paldexSearch = (t as HTMLInputElement).value;
        this.paldexPage = 0;
        this.resetScroll = false;
        this.renderPanel();
        const pinp = document.getElementById('paldex-search') as HTMLInputElement | null;
        if (pinp) { pinp.focus(); const pv = pinp.value; try { pinp.setSelectionRange(pv.length, pv.length); } catch { /* ignore */ } }
      } else if (t.id === 'bag-search') {
        this.bagSearch = (t as HTMLInputElement).value;
        this.bagPage = 0;
        this.resetScroll = false;
        this.renderPanel();
        const inp = document.getElementById('bag-search') as HTMLInputElement | null;
        if (inp) { inp.focus(); const v = inp.value; try { inp.setSelectionRange(v.length, v.length); } catch { /* ignore */ } }
      }
    });

    // Drag and drop: bag slots ↔ hotbar slots, bag reorder, and trash target
    this.root.addEventListener('dragstart', (e) => {
      const el = (e.target as HTMLElement | null)?.closest('[data-drag-item],[data-hb]') as HTMLElement | null;
      if (!el) return;
      let payload = '';
      if (el.dataset.dragItem) payload = `bag:${el.dataset.dragItem}`;
      else if (el.dataset.hb !== undefined && el.dataset.hbItem) payload = `hb:${el.dataset.hb}:${el.dataset.hbItem}`;
      if (!payload) return;
      this.dragPayload = payload;
      try { e.dataTransfer?.setData('text/plain', payload); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; } catch { /* ignore */ }
      el.classList.add('dragging');
    });
    this.root.addEventListener('dragend', (e) => {
      (e.target as HTMLElement | null)?.classList.remove('dragging');
      this.sheetEl.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      this.dragPayload = '';
    });
    this.root.addEventListener('dragover', (e) => {
      const drop = (e.target as HTMLElement | null)?.closest('[data-drop-bag],[data-hb],[data-drop-trash]') as HTMLElement | null;
      if (!drop || !this.dragPayload) return;
      if (drop.dataset.dropTrash !== undefined && !this.dragPayload.startsWith('bag:')) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      drop.classList.add('drag-over');
    });
    this.root.addEventListener('dragleave', (e) => {
      (e.target as HTMLElement | null)?.classList?.remove('drag-over');
    });
    this.root.addEventListener('drop', (e) => {
      const drop = (e.target as HTMLElement | null)?.closest('[data-drop-bag],[data-hb],[data-drop-trash]') as HTMLElement | null;
      if (!drop) return;
      e.preventDefault();
      drop.classList.remove('drag-over');
      const payload = this.dragPayload;
      this.dragPayload = '';
      if (!payload) return;
      const parts = payload.split(':');
      const kind = parts[0];
      const g = this.game;
      if (drop.dataset.dropTrash !== undefined) {
        if (kind === 'bag' && parts[1]) {
          this.bagSel = parts[1];
          this.trashPending = parts[1]; this.trashQty = g.state.inv[parts[1]] || 1; this.splitId = null;
          this.audioClick(); this.renderPanel();
        }
        return;
      }
      if (drop.dataset.hb !== undefined) {
        const slot = Number(drop.dataset.hb);
        if (kind === 'bag' && parts[1]) g.onUiAction('hotbar_set', `${slot}|${parts[1]}`);
        else if (kind === 'hb') { const from = Number(parts[1]); if (from !== slot) g.onUiAction('hotbar_swap', `${from}|${slot}`); }
        return;
      }
      if (drop.dataset.dropBag && kind === 'bag' && parts[1]) {
        const dst = drop.dataset.dropBag;
        if (dst && dst !== parts[1]) g.onUiAction('bag_move', `${parts[1]}|${dst}`);
      }
    });

    this.root.addEventListener('change', (e) => {
      const t = e.target as HTMLSelectElement;
      if (t.matches('[data-change="station"]')) {
        this.craftStation = t.value; this.resetScroll = true; this.renderPanel();
      } else if (t.matches('[data-change="paljob"]')) {
        this.game.onUiAction('set_job', `${t.dataset.uid || ''}|${t.value}`);
      } else if (t.matches('[data-change="humanjob"]')) {
        this.game.onUiAction('human_job', `${t.dataset.id || ''}|${t.value}`);
      } else if (t.matches('[data-change="humanbase"]')) {
        this.game.onUiAction('human_base', `${t.dataset.id || ''}|${t.value}`);
      } else if (t.matches('[data-change="palel"]')) {
        this.paldexElement = t.value; this.paldexPage = 0; this.resetScroll = true; this.renderPanel();
      } else if (t.matches('[data-change="palrar"]')) {
        this.paldexRarity = t.value; this.paldexPage = 0; this.resetScroll = true; this.renderPanel();
      }
    });

    this.root.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement;
      if (e.key === 'Enter' && t.classList.contains('rename')) {
        e.preventDefault();
        const btn = t.parentElement?.querySelector('[data-action="rename_btn"]') as HTMLElement | null;
        if (btn) btn.click();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.panel && (this.game.mode === 'menu' || this.game.mode === 'loading')) this.closePanel();
    });
  }

  private handleAction(action: string, arg: string, actEl: HTMLElement): void {
    const g = this.game;
    switch (action) {
      case 'start_new': {
        const inp = document.getElementById('seed-input') as HTMLInputElement | null;
        const seedText = inp?.value || '';
        this.closePanel();
        g.startNewFromMenu(seedText);
        return;
      }
      case 'continue': this.closePanel(); g.continueFromMenu(); return;
      case 'menu_tutorial': {
        this.menuTutorial = !this.menuTutorial;
        try { localStorage.setItem('palbound_wildlands_tutorial_opt', this.menuTutorial ? '1' : '0'); } catch { /* ignore */ }
        const b = document.getElementById('menu-tutorial-btn');
        if (b) { b.classList.toggle('on', this.menuTutorial); b.setAttribute('aria-pressed', String(this.menuTutorial)); b.textContent = `Tutorial: ${this.menuTutorial ? 'On' : 'Off'}`; }
        const note = document.getElementById('menu-tutorial-note');
        if (note) note.textContent = this.menuTutorial ? 'On: a 9-step guide shows on the HUD.' : 'Optional guide. Off = start playing at once.';
        g.audio.click();
        return;
      }
      case 'random_seed': {
        const inp = document.getElementById('seed-input') as HTMLInputElement | null;
        if (inp) { inp.value = String(Math.floor(Math.random() * 999999) + 1); g.audio.click(); }
        return;
      }
      case 'pause_open': this.openPanel('pause'); return;
      case 'open_human': this.openPanel('human_trade', { humanId: arg }); return;
      case 'open_market': this.activeStallId = arg || undefined; this.openPanel('market', { baseId: this.activeBaseId }); return;
      case 'open_builder': this.activeStructId = arg || undefined; this.openPanel('builder', { baseId: this.activeBaseId }); return;
      case 'paldex_open': this.openPanel('paldex', { speciesId: arg || undefined }); return;
      case 'pal_filter': this.paldexFilter = arg || 'all'; this.paldexPage = 0; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'pal_pick': this.paldexSel = arg || null; this.paldexScrollDetail = !!arg; this.resetScroll = !arg; this.audioClick(); this.renderPanel(); return;
      case 'pal_page': this.paldexPage = Math.max(0, (this.paldexPage || 0) + (Number(arg) || 0)); this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'palbox_page': this.palboxPage = Math.max(0, (this.palboxPage || 0) + (Number(arg) || 0)); this.resetScroll = false; this.audioClick(); this.renderPanel(); return;
      case 'crew_tab': this.crewTab = arg || 'workers'; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'deathbag': g.onUiAction('deathbag'); this.renderPanel(); return;
      case 'resume': this.closePanel(); return;
      case 'inv_tab': this.invTab = arg as InvTab; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'bag_slot':
        this.bagSel = arg || null;
        if (arg && g.state) g.markSeen(arg);
        this.splitId = null; this.trashPending = null; this.salvagePending = null;
        this.audioClick(); this.renderPanel();
        if (arg) (document.querySelector('.bag-detail') as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
        return;
      case 'bag_page': {
        this.bagPage = Math.max(0, this.bagPage + (Number(arg) || 0));
        this.splitId = null; this.trashPending = null;
        this.audioClick(); this.renderPanel(); return;
      }
      case 'bag_sort': this.bagSort = arg as typeof this.bagSort; this.bagPage = 0; this.audioClick(); this.renderPanel(); return;
      case 'bag_filter': this.bagFilter = arg; this.bagPage = 0; this.splitId = null; this.trashPending = null; this.audioClick(); this.renderPanel(); return;
      case 'split_ask': this.splitId = this.splitId === arg ? null : arg; this.splitQty = Math.max(1, Math.floor((g.state.inv[arg] || 1) / 2)); this.trashPending = null; this.audioClick(); this.renderPanel(); return;
      case 'split_close': this.splitId = null; this.audioClick(); this.renderPanel(); return;
      case 'split_drop': {
        const id = this.splitId; if (!id) return;
        this.splitId = null; g.onUiAction('drop', `${id}|${this.readQty()}`); return;
      }
      case 'split_trash_ask': {
        const id = this.splitId; if (!id) return;
        this.trashPending = id; this.trashQty = this.readQty(); this.splitId = null; this.renderPanel(); return;
      }
      case 'trash_ask':
        this.trashPending = arg || null; this.trashQty = arg ? (g.state.inv[arg] || 1) : 1; this.splitId = null;
        this.audioClick(); this.renderPanel(); return;
      case 'trash_cancel': this.trashPending = null; this.trashQty = 1; this.audioClick(); this.renderPanel(); return;
      case 'trash_confirm': {
        const id = this.trashPending; const qty = this.trashQty;
        this.trashPending = null; this.trashQty = 1;
        if (id) g.onUiAction('trash', `${id}|${qty}`);
        return;
      }
      case 'salvage_ask': this.salvagePending = arg || null; this.splitId = null; this.trashPending = null; this.audioClick(); this.renderPanel(); return;
      case 'salvage_cancel': this.salvagePending = null; this.audioClick(); this.renderPanel(); return;
      case 'salvage_confirm': {
        const id = this.salvagePending; this.salvagePending = null;
        if (id) g.onUiAction('tool_salvage', id);
        return;
      }
      case 'ctl': {
        const k = arg as 'left' | 'lookEdge' | 'aimAssist' | 'targetLock' | 'vibrate' | 'invertX';
        if (k in this.controls) { this.setControl(k, !this.controls[k], true); g.audio.click(); }
        return;
      }
      case 'touch_intro_next': {
        this.touchIntroStep++;
        if (this.touchIntroStep >= 3) this.closeTouchIntro(); else this.renderTouchIntro();
        g.audio.click();
        return;
      }
      case 'touch_intro_skip': this.closeTouchIntro(); g.audio.click(); return;
      case 'log_clear': this.lootLog = []; this.renderPanel(); return;
      case 'pal_tab': this.palTab = arg as PalTab; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'build_cat': this.buildCat = arg; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'base_select': this.activeBaseId = arg; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'breed_btn': {
        const a = (document.getElementById('breed-a') as HTMLSelectElement | null)?.value;
        const b = (document.getElementById('breed-b') as HTMLSelectElement | null)?.value;
        if (a && b) g.onUiAction('breed', `${arg}|${a}|${b}`);
        return;
      }
      case 'breed_fac_btn': {
        const a = (document.getElementById('breed-a-' + arg) as HTMLSelectElement | null)?.value;
        const b = (document.getElementById('breed-b-' + arg) as HTMLSelectElement | null)?.value;
        if (a && b) g.onUiAction('breed_assign', `${arg}|${a}|${b}`);
        return;
      }
      case 'tech_cat': this.techCat = arg; this.resetScroll = true; this.audioClick(); this.renderPanel(); return;
      case 'menu_preset': {
        this.menuWorld = presetWorld(arg as WorldPresetKey, this.menuWorld);
        g.audio.click();
        document.querySelectorAll<HTMLElement>('.menu-world .wp-chip').forEach(c => c.classList.toggle('on', c.dataset.arg === this.menuWorld.preset));
        const lbl = document.getElementById('menu-world-desc'); if (lbl) lbl.textContent = WORLD_PRESET_BY_KEY[this.menuWorld.preset]?.desc || '';
        return;
      }
      case 'world_preset': {
        if (this.editingWorld()) g.onUiAction('world_preset', arg);
        else { this.menuWorld = presetWorld(arg as WorldPresetKey, this.menuWorld); g.audio.click(); this.renderPanel(); }
        return;
      }
      case 'world_back': {
        if (this.worldFrom === 'settings' && g.state && g.mode !== 'menu') this.openPanel('settings');
        else if (this.worldFrom === 'pause' && g.state && g.mode !== 'menu') this.openPanel('pause');
        else this.closePanel();
        return;
      }
      case 'rename_btn': {
        const uid = actEl.dataset.uid || '';
        const inp = document.getElementById('rename-' + uid) as HTMLInputElement | null;
        if (inp && inp.value.trim() !== '') g.onUiAction('rename_pal', `${uid}|${inp.value}`);
        else if (inp) g.onUiAction('rename_pal', `${uid}|`);
        return;
      }
      case 'settings_back': {
        if (this.settingsFrom === 'menu' || !g.state || g.mode === 'menu') this.closePanel();
        else this.openPanel(this.settingsFrom);
        return;
      }
      default:
        g.onUiAction(action, arg);
    }
  }

  /** True when the World Settings panel edits the running world instead of the new-world setup. */
  editingWorld(): boolean { return this.panel === 'world' && !!this.game.state && this.game.mode !== 'menu'; }
  setWorldSlider(key: WorldSettingKey, val: number): void {
    if (!key) return;
    const g = this.game, v = clamp(Math.round(val), 0, 100);
    if (this.editingWorld() && g.state) g.onUiAction('world_slider', `${key}|${v}`);
    else { this.menuWorld.values[key] = v; this.menuWorld.preset = 'custom'; }
    const out = document.getElementById('ws-val-' + key); if (out) out.textContent = String(v);
    const ws = this.editingWorld() && g.state ? g.state.settings.world : this.menuWorld;
    document.querySelectorAll<HTMLElement>('[data-wp-chip]').forEach(c => c.classList.toggle('on', c.dataset.wpChip === (ws?.preset || 'custom')));
  }

  private audioClick(): void { this.game.audio.click(); }

  /** Current value of the split quantity input in the bag detail card. */
  private readQty(): number {
    const inp = document.getElementById('split-qty') as HTMLInputElement | null;
    const sel = this.bagSel ? (this.game.state.inv[this.bagSel] || 1) : 1;
    const n = inp ? parseInt(inp.value, 10) : this.splitQty;
    return Math.max(1, Math.min(sel, Number.isFinite(n) ? n : 1));
  }

  /** Called after hotbar changes (auto-refill, quick-swap, drag assign, page open). */
  refreshHotbar(): void { this.hotbarSig = ''; if (this.game.state) this.updateHotbar(); }

  // -------------------------------------------------------------------------
  // Touch controls: look, joystick and hold buttons
  // -------------------------------------------------------------------------
  private bindTouch(): void {
    document.addEventListener('touchstart', (e) => {
      if (this.game.mode !== 'playing' || this.modalOpen) return;
      for (const t of Array.from(e.changedTouches)) {
        const el = t.target as HTMLElement | null;
        if (el && el.closest('button, a, input, select, .panel-wrap, .joy-zone, .touch-intro')) continue;
        // Optional edge-only look area: right half by default, left half in left-handed mode.
        if (this.controls.lookEdge) {
          const onEdge = this.controls.left ? t.clientX <= window.innerWidth * 0.5 : t.clientX >= window.innerWidth * 0.5;
          if (!onEdge) continue;
        }
        if (this.lookId === null) { this.lookId = t.identifier; this.lookLX = t.clientX; this.lookLY = t.clientY; this.game.setTouchLook(true); }
      }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (this.lookId === null || this.game.mode !== 'playing' || this.modalOpen) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== this.lookId) continue;
        const dx = t.clientX - this.lookLX, dy = t.clientY - this.lookLY;
        this.lookLX = t.clientX; this.lookLY = t.clientY;
        if (dx || dy) {
          const sens = this.controls.touchSens || 1;
          this.game.rotateCamera(dx * 1.3 * sens, dy * 1.15 * sens, true);
          if (e.cancelable) e.preventDefault();
        }
      }
    }, { passive: false });

    const endLook = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) if (t.identifier === this.lookId) { this.lookId = null; this.game.setTouchLook(false); }
    };
    document.addEventListener('touchend', endLook, { passive: true });
    document.addEventListener('touchcancel', endLook, { passive: true });

    this.root.addEventListener('pointerdown', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest('[data-touch]') as HTMLElement | null;
      if (!btn || this.game.mode !== 'playing' || this.modalOpen) return;
      e.preventDefault();
      this.game.audio.unlock();
      const action = btn.dataset.touch || '';
      // Capture every touch button so a finger sliding off the button still sends its release.
      try { btn.setPointerCapture(e.pointerId); } catch { /* keep button release as fallback */ }
      if (action === 'mine' || action === 'attack') {
        btn.classList.add('active');
        this.game.mobileAction(action);
      } else {
        this.game.mobileAction(action);
        if (action === 'sprint') $('tbtn-run').classList.toggle('active', this.game.keys.has('Sprint'));
        else if (action === 'jump' || action === 'dodge' || action === 'use' || action === 'place' || action === 'throw' || action === 'interact') {
          btn.classList.add('active'); window.setTimeout(() => btn.classList.remove('active'), 140);
        }
      }
    });
    const release = (e: PointerEvent) => {
      const btn = (e.target as HTMLElement | null)?.closest('[data-touch]') as HTMLElement | null;
      if (!btn) return;
      const action = btn.dataset.touch || '';
      if (action === 'mine') { btn.classList.remove('active'); this.game.mobileAction('mine_end'); }
      else if (action === 'attack') { btn.classList.remove('active'); this.game.mobileAction('attack_end'); }
      else if (action === 'jump') this.game.mobileAction('jump_end');
    };
    this.root.addEventListener('pointerup', release);
    this.root.addEventListener('pointercancel', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest('[data-touch]') as HTMLElement | null;
      if (!btn) return;
      const action = btn.dataset.touch || '';
      if (action === 'mine') { btn.classList.remove('active'); this.game.mobileAction('mine_end'); }
      else if (action === 'attack') { btn.classList.remove('active'); this.game.mobileAction('attack_end'); }
      else if (action === 'jump') this.game.mobileAction('jump_end');
    });
  }

  private bindJoystick(): void {
    const zone = $('joy-zone'), base = $('joy-base'), knob = $('joy-knob');
    const move = (cx: number, cy: number) => {
      let dx = cx - this.joyCX, dy = cy - this.joyCY;
      const len = Math.hypot(dx, dy), max = 42;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.game.joy.x = clamp(dx / max, -1, 1);
      this.game.joy.y = clamp(-dy / max, -1, 1);
      if (Math.hypot(dx, dy) < 8) { this.game.joy.x = 0; this.game.joy.y = 0; }
    };
    const reset = () => {
      this.joyId = null; this.game.joy.x = 0; this.game.joy.y = 0;
      knob.style.transform = ''; base.classList.remove('active');
    };
    zone.addEventListener('pointerdown', (e) => {
      if (this.game.mode !== 'playing' || this.modalOpen) return;
      e.preventDefault();
      this.joyId = e.pointerId;
      this.joyCX = e.clientX; this.joyCY = e.clientY;
      const rect = zone.getBoundingClientRect();
      base.style.left = `${e.clientX - rect.left}px`; base.style.top = `${e.clientY - rect.top}px`;
      base.classList.add('active');
      try { zone.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.game.audio.unlock();
      move(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (this.joyId !== e.pointerId) return;
      move(e.clientX, e.clientY);
    });
    zone.addEventListener('pointerup', (e) => { if (this.joyId === e.pointerId) reset(); });
    zone.addEventListener('pointercancel', (e) => { if (this.joyId === e.pointerId) reset(); });
  }

  // -------------------------------------------------------------------------
  // Loading, HUD visibility, menu
  // -------------------------------------------------------------------------
  showLoading(show: boolean, text?: string, progress?: number): void {
    this.loadingEl.classList.toggle('hidden', !show);
    if (text && text !== this.lastLoadingText) { this.lastLoadingText = text; this.loadText.textContent = text; }
    if (progress !== undefined) this.loadBar.style.width = `${Math.round(clamp(progress, 0, 1) * 100)}%`;
  }
  hideLoading(): void { this.showLoading(false); }

  showHud(show: boolean): void {
    this.hudEl.classList.toggle('hidden', !show);
    if (show) {
      this.hotbarSig = ''; this.objSig = ''; this.timeSig = ''; this.raidSig = ''; this.eventSig = ''; this.bossSig = ''; this.placingSig = '';
      this.touchUiSig = ''; this.quickSig = ''; this.tutorialSig = '';
      this.minimapT = 0;
      try { this.mapBase = this.game.world ? this.game.world.makeMapCanvas() : null; } catch { this.mapBase = null; }
      this.game.joy.x = 0; this.game.joy.y = 0;
      if (this.touch) this.maybeShowTouchIntro();
    }
  }

  // -------------------------------------------------------------------------
  // First-run phone guide (move, look, MINE): shown once per device.
  // -------------------------------------------------------------------------
  private maybeShowTouchIntro(): void {
    if (!this.touch || this.touchIntroShown) return;
    let done = false;
    try { done = localStorage.getItem('palbound_wildlands_touch_intro') === '1'; } catch { /* ignore */ }
    if (done) return;
    this.touchIntroShown = true;
    this.touchIntroStep = 0;
    this.renderTouchIntro();
    document.getElementById('touch-intro')?.classList.remove('hidden');
  }

  private renderTouchIntro(): void {
    const left = this.controls.left;
    const padSide = left ? 'right' : 'left';
    const lookSide = left ? 'left' : 'right';
    const steps = [
      { title: 'Move', text: `Drag the pad in the lower-${padSide} corner to walk. Use JUMP to hop and RUN to sprint.` },
      { title: 'Look around', text: this.controls.lookEdge ? `Swipe the ${lookSide} half of the screen to turn the camera.` : `Swipe the screen away from the pad and buttons to turn the camera. You can limit look to one side in Settings.` },
      { title: 'Mine and gather', text: 'Hold MINE near a tree or rock. It auto-aims at the nearest block you can mine. Hold HIT to strike enemies.' },
    ];
    const s = steps[Math.max(0, Math.min(2, this.touchIntroStep))];
    const setT = (id: string, text: string) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
    setT('touch-intro-step', `Phone controls ${this.touchIntroStep + 1}/3`);
    setT('touch-intro-title', s.title);
    setT('touch-intro-text', s.text);
    setT('touch-intro-next', this.touchIntroStep >= 2 ? 'Got it' : 'Next');
  }

  closeTouchIntro(): void {
    this.touchIntroShown = true;
    document.getElementById('touch-intro')?.classList.add('hidden');
    try { localStorage.setItem('palbound_wildlands_touch_intro', '1'); } catch { /* ignore */ }
  }

  hideMenu(): void {
    this.menuEl.classList.add('hidden');
    this.closePanel();
  }

  // -------------------------------------------------------------------------
  // Panels
  // -------------------------------------------------------------------------
  openPanel(name: string, opts: { tab?: string; baseId?: string; traderId?: string; mineId?: string; poiId?: string; lootSource?: 'cache' | 'bag'; lootId?: string; chestId?: string; farmId?: string; chargerId?: string; humanId?: string; stallId?: string; structId?: string; speciesId?: string; station?: string; cat?: string; focus?: string } = {}): void {
    const g = this.game;
    if (!g.state && name !== 'help' && name !== 'settings' && name !== 'world') return;
    if (name === 'world') this.worldFrom = this.panel && this.panel !== 'world' ? (this.panel === 'settings' ? 'settings' : 'pause') : ((g.mode === 'playing' || g.mode === 'paused') && g.state ? 'pause' : 'menu');
    if (name === 'farm') { this.activeFarmId = opts.farmId; this.activeBaseId = opts.baseId ?? this.activeBaseId; }
    if (name === 'trade') this.activeTraderId = opts.traderId;
    if (name === 'village') this.activeVillageId = opts.poiId;
    if (name === 'mine') this.activeMineId = opts.mineId;
    if (name === 'loot') { this.lootSource = opts.lootSource || 'cache'; this.activeLootId = opts.lootId; }
    if (name === 'chest') this.activeChestId = opts.chestId;
    if (name === 'charger') { this.activeChargerId = opts.chargerId; this.activeBaseId = opts.baseId ?? this.activeBaseId; }
    if (name === 'human_trade') this.activeHumanId = opts.humanId;
    if (name === 'market') this.activeStallId = opts.stallId;
    if (name === 'builder' && opts.structId !== undefined) this.activeStructId = opts.structId;
    if (name === 'paldex' && opts.speciesId !== undefined) {
      this.paldexSel = opts.speciesId || null; this.paldexScrollDetail = !!opts.speciesId;
      this.paldexPage = 0; this.paldexSearch = ''; this.paldexFilter = 'all'; this.paldexElement = 'all'; this.paldexRarity = 'all';
    }
    if (name === 'pals' || name === 'trade' || name === 'mine' || name === 'crew' || name === 'human_trade' || name === 'market' || name === 'builder' || name === 'charger') this.activeBaseId = opts.baseId ?? this.activeBaseId;
    if (name === 'settings') {
      this.settingsFrom = this.panel && this.panel !== 'settings' ? this.panel : ((g.mode === 'playing' || g.mode === 'paused') && g.state ? 'pause' : 'menu');
    }
    if (name === 'builder' && !opts.structId) { /* keep previous selection unless a base changes */ }
    if (name === 'crew' && !opts.baseId && this.activeBaseId && !g.state?.bases?.some(b => b.id === this.activeBaseId)) this.activeBaseId = undefined;
    this.panel = name;
    if (opts.tab) {
      if (name === 'pals') this.palTab = opts.tab as PalTab;
      else if (name === 'inventory') this.invTab = opts.tab as InvTab;
    }
    if (opts.baseId !== undefined) this.activeBaseId = opts.baseId;
    if (name === 'pals') {
      const bases = g.state?.bases || [];
      if (!bases.find(b => b.id === this.activeBaseId)) this.activeBaseId = bases[0]?.id;
      if (this.palTab === 'breed' && g.state) {
        const base = bases.find(b => b.id === this.activeBaseId) || bases[0];
        const hasFacility = base && g.state.structures.some(s => s.type === 'breeding_facility' && s.baseId === base.id);
        const hasInc = base && g.state.structures.some(s => s.type === 'incubator' && s.baseId === base.id);
        if (bases.length && (!hasFacility || !hasInc) && !opts.tab) { /* keep requested tab; requirements are shown there */ }
      }
    }
    if (name === 'build') { this.buildSearch = ''; if (opts.cat && BUILD_CATEGORIES.includes(opts.cat)) this.buildCat = opts.cat; }
    if (name === 'inventory') {
      if (opts.station) this.craftStation = opts.station;
      if (opts.focus) { this.invTab = 'craft'; this.bagSel = opts.focus; this.craftStation = opts.station || 'all'; this.focusSel = `[data-recipe="${opts.focus}"]`; }
    }
    if (name === 'help' && opts.focus) this.focusSel = opts.focus;
    // stop movement inputs so the explorer does not run while in a menu
    g.input.primary = false; g.input.mine = false; g.input.attack = false; g.joy.x = 0; g.joy.y = 0; g.jumpQueued = false; g.jumpBufferT = 0; g.keys.delete('TouchJump');
    this.lookId = null; this.game.setTouchLook(false);
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch { /* ignore */ } }
    document.body.classList.add('panel-open');
    this.resetScroll = true;
    this.audioClick();
    this.renderPanel();
  }

  closePanel(): void {
    if (!this.panel) return;
    this.panel = null;
    this.wrapEl.classList.remove('open');
    this.sheetEl.innerHTML = '';
    this.sheetEl.removeAttribute('data-panel');
    document.body.classList.remove('panel-open');
    this.lookId = null; this.game.setTouchLook(false);
    this.game.input.attack = false; this.game.input.mine = false; this.game.input.primary = false;
    this.audioClick();
    if (this.game.mode === 'playing' && !this.touch) { /* player clicks the world to re-capture the mouse */ }
  }

  refreshIfOpen(): void {
    if (this.panel && this.panel !== 'settings') {
      const keep = this.resetScroll; this.resetScroll = keep; this.renderPanel();
    }
  }

  focusPanelTarget(selector: string): void { this.focusSel = selector; }

  private renderPanel(): void {
    if (!this.panel) return;
    const { title, sub, body } = renderPanelContent(this);
    const prevBody = this.sheetEl.querySelector('.panel-body') as HTMLElement | null;
    const prevScroll = prevBody ? prevBody.scrollTop : 0;
    this.sheetEl.innerHTML = `
      <div class="panel-head">
        <div class="panel-heading"><h2>${esc(title)}</h2><small>${esc(sub)}</small></div>
        <button class="icon-close" type="button" data-ui-close aria-label="Close panel">✕</button>
      </div>
      <div class="panel-body">${body}</div>`;
    this.sheetEl.dataset.panel = this.panel;
    this.wrapEl.classList.add('open');
    const nb = this.sheetEl.querySelector('.panel-body') as HTMLElement | null;
    if (nb) {
      nb.scrollTop = this.resetScroll ? 0 : prevScroll;
      if (this.paldexScrollDetail && this.panel === 'paldex') {
        const det = nb.querySelector('.paldex-detail') as HTMLElement | null;
        if (det) nb.scrollTop = Math.max(0, det.getBoundingClientRect().top - nb.getBoundingClientRect().top + nb.scrollTop - 8);
      }
    }
    this.paldexScrollDetail = false;
    this.resetScroll = false;
    if (this.focusSel) {
      const sel = this.focusSel; this.focusSel = '';
      window.setTimeout(() => {
        const el = this.sheetEl.querySelector(sel) as HTMLElement | null;
        if (!el) return;
        el.classList.add('guide-focus');
        try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ }
        window.setTimeout(() => el.classList.remove('guide-focus'), 3800);
      }, 60);
    }
  }

  // -------------------------------------------------------------------------
  // Small HUD helpers
  // -------------------------------------------------------------------------
  toast(text: string, kind = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.toastsEl.appendChild(el);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstElementChild?.remove();
    window.setTimeout(() => { el.classList.add('out'); window.setTimeout(() => el.remove(), 320); }, 4400);
  }

  pickup(text: string, rarity = 0): void {
    if (!text) return;
    this.lootLog.push({ text, rarity, at: this.game.state?.worldTime || 0 });
    if (this.lootLog.length > 24) this.lootLog.splice(0, this.lootLog.length - 24);
    const el = document.createElement('div');
    el.className = `pickup r${Math.max(0, Math.min(4, rarity))}`;
    el.textContent = text;
    this.pickupsEl.appendChild(el);
    this.pickupCount++;
    while (this.pickupsEl.children.length > 7) this.pickupsEl.firstElementChild?.remove();
    window.setTimeout(() => { el.classList.add('out'); window.setTimeout(() => el.remove(), 360); }, 3000);
  }

  setPrompt(text: string | null): void {
    if (!text) { this.promptEl.classList.add('hidden'); return; }
    this.promptEl.classList.remove('hidden');
    if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
  }

  setTarget(text: string): void {
    if (!text) { this.targetEl.classList.add('hidden'); return; }
    this.targetEl.classList.remove('hidden');
    if (this.targetEl.textContent !== text) this.targetEl.textContent = text;
  }

  /** Mining progress ring around the crosshair; blocked shows red when no tool in the pack can mine the block. */
  setMiningRing(progress: number, visible: boolean, blocked = false): void {
    const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const pct = Math.round(p * 100);
    const sig = visible ? `${pct}|${blocked ? 1 : 0}` : 'off';
    if (sig === this.mineRingSig) return;
    this.mineRingSig = sig;
    if (!this.mineRingEl) {
      this.mineRingEl = document.getElementById('mine-ring');
      this.mineRingFill = this.mineRingEl?.querySelector('.mine-ring-fill') as SVGCircleElement | null;
    }
    const el = this.mineRingEl;
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    el.classList.toggle('blocked', blocked);
    el.dataset.pct = String(pct);
    if (this.mineRingFill) this.mineRingFill.style.strokeDashoffset = String(106.81 * (1 - p));
  }

  setBoss(b: BossInfo | null): void { this.boss = b; }

  hurtFlash(): void { this.hurtFlashV = 1; this.hurtEl.style.opacity = '1'; }

  // -------------------------------------------------------------------------
  // Per-frame HUD refresh
  // -------------------------------------------------------------------------
  updateHud(dt: number): void {
    if (this.hurtFlashV > 0) {
      this.hurtFlashV = Math.max(0, this.hurtFlashV - dt * 2.2);
      this.hurtEl.style.opacity = this.hurtFlashV.toFixed(3);
    }
    const g = this.game;
    if (!g.state || !g.world) return;
    // live crafting progress in the open crafting panel
    if (this.panel === 'inventory' && this.invTab === 'craft') {
      const ban = document.getElementById('craft-banner');
      if (ban) {
        const c = g.crafting;
        if (!c) ban.classList.add('hidden');
        else {
          ban.classList.remove('hidden');
          const pct = clamp((performance.now() - c.start) / Math.max(1, c.end - c.start), 0, 1) * 100;
          const fill = document.getElementById('craft-banner-bar'); if (fill) fill.style.width = `${pct.toFixed(1)}%`;
        }
      }
    }
    if (this.panel === 'tech' && g.state) {
      const r = g.state.research, barEl = document.getElementById('tech-research-bar'), txt = document.getElementById('tech-research-text');
      if (r && barEl) {
        const td = TECH_DEFS[r.techId]; const total = Math.max(1, td?.research || 1); const left = Math.max(0, r.endsAt - g.state.worldTime);
        barEl.style.width = `${clamp((1 - left / total) * 100, 0, 100).toFixed(1)}%`;
        if (txt) txt.textContent = `${td?.name || r.techId} · ${Math.ceil(left)}s left`;
      }
    }
    if (this.panel) return;

    const st = g.state, p = st.player;

    // ---- vitals ----
    const setW = (id: string, pct: number) => { const el = document.getElementById(id); if (el) el.style.width = `${clamp(pct, 0, 100).toFixed(1)}%`; };
    const setT = (id: string, text: string) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
    setT('bag-slot-label', String(bagSlotsFor(st.bagTier || 1)));
    setW('hud-hp', (p.hp / Math.max(1, p.maxHp)) * 100);
    setT('hud-hp-text', `${Math.ceil(p.hp)}/${p.maxHp}`);
    setW('hud-sta', p.stamina); setT('hud-sta-text', `${Math.round(p.stamina)}`);
    setW('hud-food', p.hunger); setT('hud-food-text', `${Math.round(p.hunger)}%`);
    setW('hud-thirst', p.thirst ?? 100); setT('hud-thirst-text', `${Math.round(p.thirst ?? 100)}%`);
    const packW = inventoryWeight(st.inv), capW = sCarryCap(st);
    setT('hud-weight', Number.isFinite(capW) ? `Pack ${packW.toFixed(1)} / ${Math.round(capW)} kg${packW > capW ? ' · OVERWEIGHT' : ''}` : `Pack ${packW.toFixed(1)} kg · unlimited carry`);
    document.getElementById('hud-weight')?.classList.toggle('over', Number.isFinite(capW) && packW > capW);
    setT('ride-btn-label', g.mount ? 'DISMOUNT' : 'RIDE');
    document.getElementById('ride-btn')?.classList.toggle('on', !!g.mount);
    const xpNeed = 60 + (p.level - 1) * 45;
    setW('hud-xp', (p.xp / Math.max(1, xpNeed)) * 100);
    setT('hud-lvl', String(p.level));
    setT('hud-xptext', `${Math.floor(p.xp)} / ${xpNeed} XP to Lv.${p.level + 1}`);
    setT('hud-gold', String(st.gold | 0));
    document.getElementById('hud-hp')?.classList.toggle('low', p.hp / p.maxHp < 0.28);

    // ---- objective ----
    const total = OBJECTIVES.length;
    const stage = Math.min(st.objectiveStage, total - 1);
    const doneAllObj = st.objectiveStage >= total;
    const objGo = doneAllObj ? undefined : OBJECTIVES[stage].go;
    const objSig = `${st.objectiveStage}|${total}|${objGo?.label || ''}`;
    if (objSig !== this.objSig) {
      this.objSig = objSig;
      const obj = OBJECTIVES[stage];
      setT('hud-obj-tag', doneAllObj ? 'All objectives complete' : `Objective ${st.objectiveStage + 1}/${total}`);
      setT('hud-obj-title', doneAllObj ? 'Wildlands Master' : obj.title);
      setT('hud-obj-hint', doneAllObj ? 'Roam, build and collect to your heart\'s content. Upgrade every base to level 8.' : obj.hint);
      const goEl = document.getElementById('hud-obj-go');
      if (goEl) { goEl.classList.toggle('hidden', !objGo); if (objGo) goEl.textContent = objGo.label; }
    }

    // ---- show advanced HUD buttons only when the player reaches them ----
    const reveal = {
      tech: st.objectiveStage >= 2 || st.bases.length > 0 || st.techPoints > 3,
      paldex: st.stats.captures > 0 || st.objectiveStage >= 4,
      crew: st.bases.length > 0 || st.humans.length > 0 || st.stats.trades > 0,
      ride: st.pals.some(x => x.location === 'companion') || !!g.mount,
    };
    const qsig = `${+reveal.tech}${+reveal.paldex}${+reveal.crew}${+reveal.ride}`;
    if (qsig !== this.quickSig) {
      this.quickSig = qsig;
      for (const k of ['tech', 'paldex', 'crew', 'ride'] as const) {
        document.querySelectorAll<HTMLElement>(`[data-quick="${k}"]`).forEach(el => el.classList.toggle('hidden', !reveal[k]));
      }
    }

    // ---- time, biome, weather ----
    const hourF = Math.floor(g.hour), minF = Math.floor((g.hour % 1) * 60 / 10) * 10;
    const timeStr = `${String(hourF).padStart(2, '0')}:${String(minF).padStart(2, '0')}`;
    const px = Math.floor(p.x), pz = Math.floor(p.z);
    const bio = g.world.columnBiome(px, pz);
    const depth = Math.max(0, Math.round(g.world.surfaceHeight(px, pz) - p.y));
    const biomeName = g.underground ? 'Underground Caverns' : bio.name;
    const weatherName = g.weatherKind === 'clear' ? '' : g.weatherKind === 'rain' ? '🌧 Rain · fire −15%, crops +25%' : g.weatherKind === 'snow' ? '❄ Snow' : '🌋 Ashfall';
    const season = seasonOf(st.worldTime);
    const sDay = seasonDayOf(st.worldTime);
    const depHere = g.underground ? null : g.world.depositAt(px, pz);
    const timeSig = `${g.dayNumber}|${timeStr}|${biomeName}|${weatherName}|${depth > 3 ? depth : 0}|${season.key}|${sDay}|${depHere ? depHere.kind + depHere.richness + ':' + depHere.depth : ''}`;
    if (timeSig !== this.timeSig) {
      this.timeSig = timeSig;
      setT('hud-time', `Day ${g.dayNumber} · ${timeStr} · ${season.name} ${sDay}/3${g.isNight ? ' · Night' : ''}`);
      setT('hud-biome', biomeName);
      setT('hud-weather', weatherName);
      const tt = document.getElementById('hud-time'); if (tt) tt.title = `${season.name}: ${season.desc}`;
      setT('hud-depth', depth > 3 ? `Depth ${depth}m` : '');
      setT('map-coords', `${px}, ${pz} · Y ${Math.round(p.y)}`);
      const depEl = document.getElementById('hud-prospect-chip');
      if (depEl) {
        depEl.classList.toggle('hidden', !depHere);
        if (depHere) {
          const names: Record<string, string> = { coal: 'Coal', copper: 'Copper', iron: 'Iron', silver: 'Silver', gold: 'Gold', crystal: 'Crystal', rare: 'Rare minerals' };
          setT('hud-prospect', `⛏ ${names[depHere.kind] || depHere.kind} deposit below · ${depHere.richness.toFixed(2)}× · ${depHere.depth} blocks down`);
          depEl.title = 'All ore is underground. Build a matching mine within 7 blocks of this spot, inside your Palbox territory.';
        }
      }
    }

    // ---- raid banner ----
    const raid = st.raid;
    let raidText = '', raidCls = '';
    const sie = siegeView(g);
    const dun = dungeonView(g);
    if (raid.active) {
      const left = g.zombies.filter(z => z.raid).length;
      const base = st.bases[0];
      raidText = `RAID · ${left + Math.max(0, g.raidToSpawn - g.raidSpawned)} raiders left · Defend ${base ? base.name : 'your base'}!`;
      raidCls = 'active';
    } else if (sie.active) {
      const sb = st.bases.find(b => b.id === g.siege?.baseId) || st.bases[0];
      raidText = `SIEGE · ${sie.left} attackers left · Defend ${sb ? sb.name : 'your base'}! Bandits and undead attack every 7th night.`;
      raidCls = 'active';
    } else if (dun) {
      raidText = `DUNGEON · ${dun.name} · Wave ${dun.wave}/${dun.totalWaves} · ${dun.left} enemies · ${dun.secs}s`;
      raidCls = 'active';
    } else if (raid.warned && raid.day === g.dayNumber) {
      raidText = `Raid scouts sighted · Zombies attack at 20:00 (now ${timeStr}). Prepare defenses!`;
      raidCls = 'warn';
    }
    const raidSig = `${raidText}|${raidCls}`;
    if (raidSig !== this.raidSig) {
      this.raidSig = raidSig;
      this.raidEl.textContent = raidText;
      this.raidEl.classList.toggle('hidden', !raidText);
      this.raidEl.className = `raid-banner ${raidCls} ${raidText ? '' : 'hidden'}`;
    }

    // ---- dynamic world event banner ----
    const ev = g.event;
    const evText = ev ? `EVENT · ${ev.title} · ${Math.max(0, Math.ceil(ev.endsAt - st.worldTime))}s · ${ev.desc}` : '';
    if (evText !== this.eventSig) {
      this.eventSig = evText;
      const el = document.getElementById('hud-event');
      if (el) { el.textContent = evText; el.classList.toggle('hidden', !evText); }
    }

    // ---- tutorial card ----
    const tv = tutorialView(g);
    const tSig = tv.show ? `${tv.step}|${tv.total}` : 'off';
    if (tSig !== this.tutorialSig) {
      this.tutorialSig = tSig;
      const tel = document.getElementById('hud-tutorial');
      if (tel) {
        tel.classList.toggle('hidden', !tv.show);
        if (tv.show) {
          setT('hud-tut-step', `Tutorial ${tv.step + 1}/${tv.total}`);
          setT('hud-tut-title', tv.title);
          setT('hud-tut-hint', tv.hint);
        }
      }
    }

    // ---- boss bar ----
    if (this.boss) {
      const b = this.boss;
      this.bossBar.classList.remove('hidden');
      const bsig = `${b.kind}|${b.name}|${b.level}|${b.maxHp}`;
      if (bsig !== this.bossSig) {
        this.bossSig = bsig;
        this.bossLabel.textContent = `${b.kind === 'wildpal' ? 'Alpha Pal' : 'Undead Boss'} · ${b.name} Lv.${b.level}`;
      }
      const pct = clamp(b.hp / Math.max(1, b.maxHp), 0, 1) * 100;
      this.bossFill.style.width = `${pct.toFixed(1)}%`;
      this.bossText.textContent = `${Math.ceil(b.hp)} / ${b.maxHp}`;
    } else if (this.bossSig !== '') {
      this.bossSig = ''; this.bossBar.classList.add('hidden');
    }

    // ---- placing bar ----
    if (g.placing) {
      const pl = g.placing;
      const afford = parseCost(pl.entry.cost, g.state.inv).ok;
      const sig = `${pl.entry.kind}:${pl.entry.id}|${pl.rot}|${pl.valid}|${afford}|${this.touch}`;
      if (sig !== this.placingSig) {
        this.placingSig = sig;
        this.placingBar.classList.remove('hidden');
        this.placingText.textContent = `${pl.entry.name}${!afford ? ' · Missing materials' : pl.valid ? ' · Ready to place' : ' · Cannot place here'}`;
        this.placingKeys.textContent = this.touch ? 'PLACE build · USE rotate · MENU cancel' : 'Left click: place · R: rotate · B / Esc: cancel';
        this.placingBar.classList.toggle('bad', !afford || !pl.valid);
      }
    } else if (this.placingSig !== '') {
      this.placingSig = ''; this.placingBar.classList.add('hidden');
    }

    // ---- phone touch buttons: only show buttons that can do something now ----
    const tc = g.touchUiState();
    const tsig = `${+tc.showInteract}|${tc.interactLabel}|${+tc.showUse}|${tc.useLabel}|${+tc.showPlace}|${+tc.showBall}|${+tc.showRide}|${tc.rideLabel}|${+tc.showDown}`;
    if (tsig !== this.touchUiSig) {
      this.touchUiSig = tsig;
      const setBtn = (id: string, show: boolean, label?: string) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle('hidden', !show);
        if (label && el.textContent !== label) el.textContent = label;
      };
      setBtn('tbtn-interact', tc.showInteract, tc.interactLabel);
      setBtn('tbtn-use', tc.showUse, tc.useLabel);
      setBtn('tbtn-place', tc.showPlace);
      setBtn('tbtn-ball', tc.showBall);
      setBtn('tbtn-mount', tc.showRide, tc.rideLabel);
      setBtn('tbtn-descend', tc.showDown);
    }

    // ---- hotbar ----
    this.updateHotbar();

    // ---- minimap ----
    this.minimapT -= dt;
    if (this.minimapT <= 0) { this.minimapT = 0.35; this.drawMinimap(); }
  }

  private updateHotbar(): void {
    const g = this.game, st = g.state;
    const hb = st.hotbar;
    const parts: string[] = [String(st.selectedSlot)];
    for (let i = 0; i < hb.length; i++) {
      const id = hb[i];
      if (id && (st.inv[id] || 0) > 0) {
        const d = ITEMS[id];
        const dur = d?.tool ? g.durabilityOf(id) : -1;
        parts.push(`${i}:${id}:${st.inv[id]}:${dur}`);
      } else parts.push(`${i}:-`);
    }
    const sig = parts.join('|');
    if (sig === this.hotbarSig) return;
    this.hotbarSig = sig;
    let html = '';
    for (let i = 0; i < 8; i++) {
      const id = hb[i];
      const has = !!(id && (st.inv[id] || 0) > 0);
      const def = has ? ITEMS[id!] : null;
      const sel = st.selectedSlot === i;
      let inner = '';
      if (has && def) {
        const dur = def.tool ? g.durabilityOf(id!) : 0;
        const durPct = def.tool ? clamp((dur / def.tool.durability) * 100, 0, 100) : 0;
        inner = `${icon(def.shape, def.c1, def.c2)}
          <span class="slot-count">${st.inv[id!]}</span>
          <span class="slot-name">${esc(def.name)}</span>
          ${def.tool ? `<i class="slot-dur"><b style="width:${durPct}%;${durPct < 25 ? 'background:#ff6b6b' : ''}"></b></i>` : ''}`;
      } else inner = `<span class="slot-empty">+</span>`;
      html += `<button class="slot ${sel ? 'sel' : ''} ${has ? '' : 'blank'}" data-action="hotbar" data-arg="${i}" data-hb="${i}" data-hb-item="${has && id ? id : ''}" draggable="${has ? 'true' : 'false'}" title="${has && def ? esc(def.name) : 'Empty slot'}">
        <span class="slot-key">${i + 1}</span>${inner}</button>`;
    }
    this.hotbarEl.innerHTML = html;
  }

  private drawMinimap(): void {
    const ctx = this.minimapCtx, cv = this.minimapCv, g = this.game;
    if (!ctx || !cv || !g.state || !g.world) return;
    const S = cv.width;
    const st = g.state, p = st.player;
    ctx.clearRect(0, 0, S, S);
    if (!this.mapBase) { try { this.mapBase = g.world.makeMapCanvas(); } catch { /* ignore */ } }
    // dim unexplored land
    ctx.fillStyle = '#0b1a26'; ctx.fillRect(0, 0, S, S);
    if (this.mapBase) {
      ctx.globalAlpha = 0.45; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.mapBase, 0, 0, S, S);
      // brighten explored chunks
      ctx.save();
      ctx.beginPath();
      for (const key of st.explored) {
        const [cx, cz] = key.split(',').map(Number);
        if (!Number.isFinite(cx) || !Number.isFinite(cz)) continue;
        ctx.rect((cx * 16 / WORLD_SIZE) * S, (cz * 16 / WORLD_SIZE) * S, (16 / WORLD_SIZE) * S + 0.6, (16 / WORLD_SIZE) * S + 0.6);
      }
      ctx.clip();
      ctx.globalAlpha = 1; ctx.drawImage(this.mapBase, 0, 0, S, S);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // base territory rings
    for (const b of st.bases) {
      const bx = (b.x / WORLD_SIZE) * S, bz = (b.z / WORLD_SIZE) * S;
      const rad = (baseLevelDef(b.level).radius / WORLD_SIZE) * S;
      if (rad < 1.2) continue;
      ctx.strokeStyle = 'rgba(98,231,255,0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(bx, bz, Math.min(rad, 16), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#62e7ff'; ctx.beginPath(); ctx.arc(bx, bz, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    // points of interest: living villages (gold), uncleared bandit camps (red), dungeons (violet)
    for (const poi of g.world.pois) {
      const mx = (poi.x / WORLD_SIZE) * S, mz = (poi.z / WORLD_SIZE) * S;
      if (poi.kind === 'village' && poi.live) {
        ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#3b2a08'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(mx, mz - 3); ctx.lineTo(mx + 3, mz); ctx.lineTo(mx, mz + 3); ctx.lineTo(mx - 3, mz); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (poi.kind === 'camp' && !st.clearedCamps.includes(poi.id)) {
        ctx.fillStyle = '#ff5c4d'; ctx.beginPath(); ctx.arc(mx, mz, 2, 0, Math.PI * 2); ctx.fill();
      } else if (poi.kind === 'dungeon') {
        ctx.fillStyle = '#b58cff'; ctx.beginPath(); ctx.arc(mx, mz, 1.7, 0, Math.PI * 2); ctx.fill();
      }
    }
    // death bags: pink marker so you can walk back to your dropped pack
    for (const lb of st.groundLoot) {
      if (!lb.death) continue;
      const mx = (lb.x / WORLD_SIZE) * S, mz = (lb.z / WORLD_SIZE) * S;
      ctx.fillStyle = '#ff6ad5'; ctx.strokeStyle = '#2a0b24'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(mx, mz, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // live event, siege and dungeon markers + edge arrow toward the nearest active marker
    const marks = expansionPois(g);
    for (const mk of marks) {
      const ex = (mk.x / WORLD_SIZE) * S, ez = (mk.z / WORLD_SIZE) * S;
      ctx.fillStyle = mk.color; ctx.strokeStyle = '#1a1208'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ex, ez - 4.2); ctx.lineTo(ex + 4.2, ez); ctx.lineTo(ex, ez + 4.2); ctx.lineTo(ex - 4.2, ez); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // player arrow + view cone
    const px = (p.x / WORLD_SIZE) * S, pz = (p.z / WORLD_SIZE) * S;
    const mk0 = marks[0];
    if (mk0) {
      const dxe = mk0.x - p.x, dze = mk0.z - p.z, dist = Math.hypot(dxe, dze);
      if (dist > 22) {
        const ax = px + (dxe / dist) * (S / 2 - 11), az = pz + (dze / dist) * (S / 2 - 11);
        ctx.save(); ctx.translate(ax, az); ctx.rotate(Math.atan2(dze, dxe));
        ctx.fillStyle = mk0.color; ctx.strokeStyle = '#0b1a26'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-4.5, 4.8); ctx.lineTo(-4.5, -4.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    const dirX = -Math.sin(p.camYaw), dirZ = -Math.cos(p.camYaw);
    const ang = Math.atan2(dirX, -dirZ);
    ctx.save();
    ctx.translate(px, pz); ctx.rotate(ang);
    const grad = ctx.createLinearGradient(0, 0, 0, -26);
    grad.addColorStop(0, 'rgba(255,255,255,0.34)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-13, -26); ctx.lineTo(13, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0b2636'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(4.4, 5); ctx.lineTo(0, 2.6); ctx.lineTo(-4.4, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // frame
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, S - 2, S - 2);
  }

  /** Public helper: icon for a structure icon shape (kept for the HUD). */
  static iconFor(shape: IconShape, c1: string, c2: string): string { return icon(shape, c1, c2); }
}

void STRUCTURE_DEFS;
