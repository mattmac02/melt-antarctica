// First-person game engine for Thaw Point, BUILD R19 (final
// polish and ship checklist; R18 balance/ending below): movement on the
// smooth signed-distance ice mass (icefield.ts), continuous brush melting,
// economy, pickups, caverns, save. Rendering lives in scene.ts;
// React UI lives in App.tsx and talks to this class through callbacks.
import * as THREE from "three";
import {
  NX, NZ, NY, OX, OZ, TOTAL_CELLS, FINDS, LORE, CAVERNS, FINAL_CAVERN,
  TOOLS, RADIUS_LEVELS, RADIUS_COSTS, BATTERY_LEVELS, BATTERY_COSTS,
  TANK_LEVELS, TANK_COSTS, INV_LEVELS, INV_COSTS, LIFT_LEVELS, LIFT_COSTS,
  LAMP_LEVELS, LAMP_COSTS, LAB_COSTS, LAB_MULT, SONAR_COST, PIPELINE_COST,
  PIPELINE_RATE, CHARGE_COST, BLAST_WATER_FRAC, batteryDrain, prestigeMultFor,
  HEATER_BASE_COST, HEATER_GROWTH, heaterRate, HEATER_UNITS,
  heaterNextUnit, heaterNextTier, layerOf, depthMeters,
  cellCenter, fmt, money,
  freshSave, loadSave, SAVE_KEY, type Save, type PickupSave,
  sanitizeSettings, keyLabel, DEFAULT_BINDINGS,
  LAYERS, makeContractOffer, sanitizeContracts, emptyContracts,
  CONTRACT_MAX_ACTIVE, CONTRACT_OFFER_COUNT, CONTRACT_REFRESH_SEC,
  CONTRACT_DEADLINE_SEC, BRANCH_GEOMETRY, CAVERN_BRANCHES,
  SLEEPER_CHAMBER, chamberNorm, inSleeperChamber, inGateTunnel,
  type BindAction, type GameSettings,
} from "./data";
import { steam } from "./steam";
import { MeltScene, TERMINAL_POS, CRATE_POS, SPAWN, PROP_COLLIDERS, HEATER_POSITIONS, type FrameState, type PropCollider } from "./scene";
import { IceField, type BrushResult } from "./icefield";
import { audio } from "./audio";
import { weatherAt } from "./weather";

export type Overlay = "start" | "playing" | "paused" | "shop" | "journal" | "ending" | "credits" | "settings";
export interface Toast { id: number; title: string; body: string }
export interface Hud {
  funding: number; battery: number; batteryMax: number;
  tankLitres: number; tankMax: number; tankValue: number; tankPricePerLitre: number;
  invCount: number; invMax: number; invValue: number;
  charges: number; keys: number; toolName: string; toolDps: number;
  chargeAiming: boolean;
  depthM: number; layerName: string; meltedPct: number;
  prompt: string | null; objective: string; frameMs: number; fps: number; perfZone: string;
  tankFull: boolean; batteryLow: boolean; expedition: number; prestigeMult: number;
  liftLvl: number; lifting: boolean;
  // godmode (?god=1) session state for the help panel + cavern map
  godMode: boolean; godFly: boolean; godMapOpen: boolean; godHelpOpen: boolean;
  godX: number; godY: number; godZ: number; godYaw: number;
  godTunnelPoints: [number, number, number][];
  // BUILD R24: active input device drives prompt labels; onboarding
  // is the guided first-minute card (null when done/skipped).
  inputMode: "keyboard" | "gamepad" | "touch";
  padConnected: boolean;
  onboarding: { step: number; total: number; title: string; body: string; secondsLeft: number } | null;
  playSec: number; // BUILD R25 contract deadlines
}

interface Callbacks {
  onHud: (h: Hud) => void;
  onToast: (t: Toast) => void;
  onBanner: (text: string) => void;
  onOverlay: (o: Overlay) => void;
  /** BUILD R24 subtitles: lore lines + audio cues as captions. */
  onSubtitle: (text: string) => void;
}

const EYE = 1.62;
const HALF = 0.34;
const HEIGHT = 1.8;
const GRAVITY = 22;
const WALK = 5.2;
const SPRINT = 8.2;
const REACH = 8;

let toastSeq = 1;

export class Game {
  save: Save;
  overlay: Overlay = "start";
  private scene: MeltScene;
  private cb: Callbacks;
  /** The one continuous ice mass. All melting/collision/aim reads it. */
  field = new IceField();
  private pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
  private vel = new THREE.Vector3();
  private yaw = 0.4; // spawn: hut left, terminal centre-left, tank centre, pit foreground right
  private pitch = -0.09;
  private grounded = true;
  private lifting = false;
  private keys = new Set<string>();
  private melting = false;
  private pointerLocked = false;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private touchMove = { x: 0, y: 0 };
  touchMode = false;
  // BUILD R24 input: remappable actions + gamepad (standard mapping).
  // `keys` keeps raw keys for godmode/debug; gameplay reads actions.
  private actionsHeld = new Set<BindAction>();
  inputMode: Hud["inputMode"] = "keyboard";
  private padConnected = false;
  private padPrevButtons: boolean[] = [];
  private padMove = { x: 0, y: 0 };
  private padMelt = false;
  private padNavCooldown = 0;
  private onboardingEndsAt = -1; // playSec deadline, -1 not running
  private onboardingLookStart: { yaw: number; pitch: number } | null = null;
  private heartbeatSubtitled = false;
  private cloudSaveAt = 0;
  private raf = 0;
  private last = performance.now();
  private hudAcc = 0;
  private saveAcc = 0;
  private dripAcc = 0;
  private hardHintAt = 0;
  private recallAt = 0;
  private frameMsAvg = 16;
  private hitPoint: THREE.Vector3 | null = null;
  private hitNormal: THREE.Vector3 | null = null;
  private hitInZone = false;
  private groundNormal = new THREE.Vector3(0, 1, 0);
  private specimenAcc = 0;
  private poolLevel = 0;
  private poolPoint: THREE.Vector3 | null = null;
  private poolAcc = 0;
  private wetAcc = 0;
  private prompt: string | null = null;
  private sonarTargets: THREE.Vector3[] = [];
  private sonarAcc = 0;
  private stepAcc = 0;
  private calvingAt = 25 + Math.random() * 40;
  // BUILD R23 weather events: blizzard whiteout / aurora night on an
  // intensity envelope, tied to the gust system, ambient only
  private eventKind: "blizzard" | "aurora" | null = null;
  private eventT = 0;
  private eventDur = 0;
  private nextEventAt = 70 + Math.random() * 50;
  private eventFrozen = 0; // harness: hold intensity at this value
  private blizzardNow = 0;
  private settleAt = 8 + Math.random() * 14;
  private flapAcc = 0;
  private melterSizzleAt = 2 + Math.random() * 3;
  private disposed = false;
  private started = false;
  private debugTier = false;
  private harnessFreeze = false; // ?pit=/?yard= screenshot presets hold position
  // Godmode (?god=1): hidden inspection session. The normal save is
  // loaded read-only into memory and persist() is a no-op, so nothing
  // done here (flying, melting, buying, resetting) can overwrite it.
  readonly godMode: boolean;
  private godFly = true;
  private godMapOpen = false;
  private godHelpOpen = true;
  private godTunnelPoints: [number, number, number][] = [];
  private godMapAcc = 0;
  // BUILD R16 throwable thermal charges: hold Q to equip and preview
  // the arc, release to throw (a tap is a quick throw). The canister
  // flies with gravity, sticks where it lands, fuses briefly, then
  // detonates with the same blast the old instant Q used.
  private chargeAiming = false;
  // BUILD R18 wake-the-Sleeper sequence: -1 idle, 0..1 reveal progress
  private wakeT = -1;
  private wakeStage = 0;
  private sealHintAt = 0;
  /** Screenshot harnesses (?ending=1, ?crate=1) never write the save. */
  private harnessNoSave = false;
  private menuReturn: Overlay = "start"; // credits/settings return here
  private thrownCharges: {
    pos: THREE.Vector3; vel: THREE.Vector3; spin: number; fuse: number; // fuse <0 flying, >=0 seconds to detonation
  }[] = [];

  constructor(host: HTMLElement, cb: Callbacks) {
    this.cb = cb;
    this.save = loadSave();
    const params = new URLSearchParams(window.location.search);
    this.godMode = params.get("god") === "1" || params.get("god") === "true";
    const tierParam = params.get("tier");
    this.debugTier = this.godMode || tierParam !== null || params.has("debug");
    if (tierParam !== null) {
      const t = Number(tierParam);
      if (Number.isInteger(t) && t >= 0 && t < TOOLS.length) this.save.toolTier = t;
    }
    if (this.godMode) this.applyGodBoosts(tierParam === null);
    if (this.save.fieldB64) this.field.decode(this.save.fieldB64);
    else if (this.save.melted.length > 0) this.field.fromMeltedCells(this.save.melted);
    this.scene = new MeltScene(host, this.field);
    this.scene.setQuality(this.save.quality);
    this.applyDisplaySettings();
    audio.setVolume(this.save.volume);
    audio.setMuted(!this.save.sound);
    this.rebuildWorld();
    // Regression harness (like ?tier=N): ?pit=bowl|rim|across|up melts a
    // bowl or deep shaft at the block centre with the game's own brush
    // and places the camera for screenshot proof that no ghost layer
    // spans the pit (BUILD R10). Not reachable in normal play.
    const pitParam = params.get("pit");
    if (pitParam) {
      this.debugTier = true;
      this.harnessFreeze = true;
      if (pitParam === "bowl") {
        for (let n = 0; n < 10; n++) {
          this.field.brush(new THREE.Vector3(9, -0.2, 0), 2.2, 2600, 3, 0, true);
        }
        this.pos.set(9, 0, 6.2); this.yaw = 0; this.pitch = -0.5;
      } else {
        for (let y = -0.5; y >= -9; y -= 0.7) {
          for (let n = 0; n < 6; n++) {
            this.field.brush(new THREE.Vector3(9, y, 0), 2.6, 9000, 3, 0, true);
          }
        }
        if (pitParam === "rim") {
          this.pos.set(9, 0, 5.5); this.yaw = 0; this.pitch = -0.55;
        } else {
          const floorY = this.field.surfaceY(9, 3.0);
          this.pos.set(9, floorY + 0.05, 3.0);
          this.yaw = pitParam === "up" ? 0.2 : 0.6;
          this.pitch = pitParam === "up" ? 1.05 : 0.05;
        }
      }
      this.scene.refreshIce();
    }
    // Yard-prop screenshot harness (BUILD R11): ?yard=tank|crates|
    // terminal|yard frames the refined props for visual proof.
    const yardParam = params.get("yard");
    if (yardParam) {
      this.debugTier = true;
      this.harnessFreeze = true;
      if (yardParam === "tank") { this.pos.set(2.8, 0, -2.4); this.yaw = 0.93; this.pitch = -0.04; }
      else if (yardParam === "tankwest") { this.pos.set(-10.2, 0, -6.6); this.yaw = -Math.PI / 2; this.pitch = 0.02; }
      else if (yardParam === "tankeast") { this.pos.set(5.0, 0, -6.6); this.yaw = Math.PI / 2; this.pitch = 0.02; }
      else if (yardParam === "shack") { this.pos.set(-0.6, 0, 8.2); this.yaw = 0.82; this.pitch = 0.06; }
      // R22 string-light close-up: module bracket, pole collar and
      // tank lug anchors in one frame
      else if (yardParam === "lights") { this.pos.set(-0.9, 0, 2.2); this.yaw = 0.72; this.pitch = 0.16; }
      else if (yardParam === "spawn") { this.pos.set(SPAWN.x, 0, SPAWN.z); this.yaw = 0.4; this.pitch = -0.09; }
      else if (yardParam === "crates") { this.pos.set(-2.1, 0, 9.7); this.yaw = 0.95; this.pitch = -0.16; }
      else if (yardParam === "terminal") { this.pos.set(-0.5, 0, 7.5); this.yaw = 0.72; this.pitch = -0.14; }
      else if (yardParam === "heater") {
        // Drift Catcher Melter close-up: three units in the row
        this.save.heaters = Math.max(this.save.heaters, 3);
        this.pos.set(1.9, 0, 13.9); this.yaw = 0.62; this.pitch = -0.1;
      } else if (yardParam === "heaters" || yardParam === "heaters6" ||
        yardParam === "heaters12" || yardParam === "heaters16") {
        // R15 visual-progression proof: 6 purchases = Units 1-2 at
        // Tier 2 beside Units 3-4 at Tier 1; 12 = all Tier 3;
        // 16 = all Tier 4 flagship. Row framed from the south-east.
        const purchases = yardParam === "heaters12" ? 12
          : yardParam === "heaters16" ? 16 : 6;
        this.save.heaters = Math.max(this.save.heaters, purchases);
        this.pos.set(-3.85, 0, 17.9); this.yaw = 0.03; this.pitch = -0.06;
      } else { this.pos.set(7.5, 0, 11.2); this.yaw = 0.46; this.pitch = -0.08; }
      // screenshot harness: straight into the world, no start panel
      // and no pointer-lock request (drag-look still works)
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
    }
    // R16 harnesses: ?charge=aim frames the held canister and arc from
    // the pit rim; ?charge=blast shows the crater a thrown charge left
    // in the pit floor; ?shop=1 opens the terminal after a first sale.
    const chargeParam = params.get("charge");
    if (chargeParam) {
      this.debugTier = true;
      this.harnessFreeze = true;
      for (let y = -0.5; y >= -7; y -= 0.7) {
        for (let n = 0; n < 6; n++) {
          this.field.brush(new THREE.Vector3(9, y, 0), 2.6, 9000, 3, 0, true);
        }
      }
      if (chargeParam === "blast") {
        const hit = new THREE.Vector3(9, this.field.surfaceY(9, 0) + 0.1, 0);
        this.field.brush(hit, 2.3, 9000, 0, 0, true);
        this.pos.set(9, 0, 6.4); this.yaw = 0; this.pitch = -0.62;
      } else {
        this.pos.set(9, 0, 3.6); this.yaw = 0; this.pitch = -0.9;
        this.save.charges = Math.max(this.save.charges, 3);
        this.chargeAiming = true;
      }
      this.scene.refreshIce();
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
    }
    // R23 event harnesses: ?event=blizzard|aurora|penguins|calving
    // frame the event at peak intensity for screenshot proof
    const eventParam = params.get("event");
    if (eventParam) {
      this.harnessFreeze = true;
      this.harnessNoSave = true;
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
      if (eventParam === "blizzard") {
        this.eventKind = "blizzard"; this.eventFrozen = 1;
        this.pos.set(SPAWN.x, 0, SPAWN.z); this.yaw = 0.4; this.pitch = -0.04;
      } else if (eventParam === "aurora") {
        this.eventKind = "aurora"; this.eventFrozen = 1;
        this.pos.set(SPAWN.x, 0, SPAWN.z); this.yaw = 0.25; this.pitch = 0.34;
      } else if (eventParam === "penguins") {
        this.pos.set(2.5, 0, -13.5); this.yaw = 0.12; this.pitch = -0.1;
      } else if (eventParam === "calving") {
        this.pos.set(4, 0, -12); this.yaw = 0.35; this.pitch = 0.02;
        window.setTimeout(() => this.scene.triggerBergCalving(), 900);
      } else if (eventParam === "cavern") {
        // inside cavern 1 looking along the timbered walkway
        const c = cellCenter(CAVERNS[0]!.cx, CAVERNS[0]!.cy, CAVERNS[0]!.cz);
        this.pos.set(c.x - 1.55, c.y - CAVERNS[0]!.ry * 0.84 + 0.05, c.z + 0.55);
        this.yaw = -Math.PI / 2 + 0.22; this.pitch = -0.04;
        this.debugTier = true;
      }
    }
    if (params.get("contracts") === "1") {
      // R25 harness: terminal contracts tab with seeded offers/active
      this.harnessFreeze = true;
      this.harnessNoSave = true;
      const s = this.save;
      s.funding = Math.max(s.funding, 2400);
      s.deposits = Math.max(s.deposits, 3);
      s.cellsMelted = Math.max(s.cellsMelted, 120);
      s.layersSeen = [0, 1, 2];
      s.tankLvl = Math.max(s.tankLvl, 1);
      s.contracts = emptyContracts();
      s.contracts.seq = 7;
      this.refillOffers();
      const first = s.contracts.offers[0];
      if (first) {
        s.contracts.offers.splice(0, 1);
        first.delivered = Math.round(first.litres * 0.45);
        first.expiresAt = s.playSec + 540;
        s.contracts.active.push(first);
        this.refillOffers();
      }
      s.contracts.completed = 2;
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("shop");
    }
    if (params.get("shop") === "1") {
      this.harnessFreeze = true;
      this.harnessNoSave = true;
      this.save.funding = Math.max(this.save.funding, 40);
      this.save.deposits = Math.max(this.save.deposits, 1);
      this.save.cellsMelted = Math.max(this.save.cellsMelted, 20);
      this.save.heaters = Math.max(this.save.heaters, 4);
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("shop");
    }
    // R18 harnesses: ?ending=1 frames the wake ending screen with a
    // plausible finished run; ?crate=1 stands at the locked crate
    // holding both brass keys so E opens it in live play. Neither
    // writes the normal save.
    if (params.get("ending") === "1") {
      this.debugTier = true;
      this.harnessFreeze = true;
      this.harnessNoSave = true;
      const s = this.save;
      s.ended = true;
      s.playSec = Math.max(s.playSec, 64 * 60 + 18);
      s.cellsMelted = Math.max(s.cellsMelted, 4120);
      s.earned = Math.max(s.earned, 286400);
      s.funding = Math.max(s.funding, 18450);
      s.deepestY = 41;
      s.deposits = Math.max(s.deposits, 74);
      s.chargesUsed = Math.max(s.chargesUsed, 9);
      s.cavernsFound = CAVERNS.map((c) => c.id);
      s.journal = [...FINDS.slice(0, 10).map((f) => f.id),
        ...Object.keys(LORE).slice(0, 7)];
      s.crateOpened = true;
      const c = cellCenter(FINAL_CAVERN.cx, FINAL_CAVERN.cy, FINAL_CAVERN.cz);
      this.pos.set(c.x + 2.7, c.y - 1.4, c.z + 3.1);
      this.godLookAt(new THREE.Vector3(c.x - 0.5, c.y - 1.8, c.z - 0.5));
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("ending");
    }
    if (params.get("crate") === "1") {
      this.debugTier = true;
      this.harnessNoSave = true;
      this.save.keys = Math.max(this.save.keys, 2);
      this.save.crateOpened = false;
      this.pos.set(CRATE_POS.x + 1.7, 0, CRATE_POS.z + 1.1);
      this.yaw = 1.0; this.pitch = -0.28;
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
    }
    // R19 harnesses: ?credits=1 / ?settings=1 / ?journal=1 open those
    // panels straight away for screenshot proof; never write the save.
    const panelParam = params.get("credits") === "1" ? "credits"
      : params.get("settings") === "1" ? "settings"
      : params.get("journal") === "1" ? "journal" : null;
    if (panelParam && !this.godMode) {
      this.harnessNoSave = true;
      this.menuReturn = "start";
      this.started = true;
      this.scene.startDressing();
      this.setOverlay(panelParam);
    }
    // R24 harnesses: ?pad=1 previews controller prompts; ?onboarding=1
    // restarts the guided first minute in memory. Neither writes save.
    if (params.get("pad") === "1") {
      this.harnessNoSave = true;
      this.inputMode = "gamepad";
      this.padConnected = true;
    }
    if (params.get("onboarding") === "1") {
      this.harnessNoSave = true;
      this.save.onboardingStep = 0;
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
      this.beginOnboarding();
    }
    if (this.godMode) {
      // straight into the world, fly/no-clip on, no pointer-lock
      // request (drag-look works; click canvas to lock)
      this.started = true;
      this.scene.startDressing();
      this.setOverlay("playing");
      const caveParam = Number(params.get("cave"));
      const viewParam = params.get("view");
      if (Number.isInteger(caveParam) && caveParam >= 1 && caveParam <= CAVERNS.length) {
        this.godTeleport(caveParam);
      } else if (viewParam === "arch") this.godTeleportArch();
      else if (viewParam === "sleeper") this.godTeleport(9);
      else if (viewParam === "chamber") this.godTeleportChamber("wide");
      else if (viewParam === "sleeperclose") this.godTeleportChamber("close");
      if (params.get("map") === "1" || viewParam === "map") {
        this.godMapOpen = true;
        this.godHelpOpen = false;
        this.refreshGodMap();
      }
      window.setTimeout(() => this.toast("Godmode session",
        "Normal save untouched. WASD + Space/C fly, Shift fast, V walk/fly, 1-8 caverns, 9 Sleeper approach, 0 surface, M cavern map, T cycle tool, H help."), 600);
    } else if (!this.harnessNoSave) {
      this.returnGreeting();
    }
    this.bindInput();
    const ro = new ResizeObserver(() => this.scene.resize());
    ro.observe(host);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    this.emitHud();
    // playtest hook (also handy for debugging in the console)
    (window as unknown as { __meltGame?: Game }).__meltGame = this;
  }

  // ---------- world state ----------
  private rebuildWorld() {
    this.scene.refreshIce();
    this.scene.syncPickups(this.save.pickups);
  }

  /** BUILD R18: NO offline earnings. Drift Catchers earn only while
   *  the game is open and playing; time away grants nothing and there
   *  is no return payout. lastSeen is diagnostics only. */
  private returnGreeting() {
    if (this.save.cellsMelted === 0) {
      window.setTimeout(() => this.toast("Thaw Point",
        "Walk to the red X and hold the mouse to melt. Fill your tank, sell the water at the terminal."), 800);
    } else if (this.save.heaters > 0) {
      window.setTimeout(() => this.toast("Back at the station",
        "Your Drift Catcher Melters only earn while you are here. They are trapping snow and selling water now, at " +
        money(this.save.heaters * heaterRate(this.save.toolTier) * 60) + "/min."), 800);
    }
    this.persist();
  }

  prestigeMult() { return prestigeMultFor(this.save.expedition); }
  purificationMult() { return Math.pow(LAB_MULT, this.save.labLvl); }
  tankMax() { return TANK_LEVELS[this.save.tankLvl] as number; }
  batteryMax() { return BATTERY_LEVELS[this.save.batteryLvl] as number; }
  invMax() { return INV_LEVELS[this.save.invLvl] as number; }
  radius() { return RADIUS_LEVELS[this.save.radiusLvl] as number; }
  tool() { return TOOLS[this.save.toolTier] as (typeof TOOLS)[number]; }
  heaterCost() { return Math.ceil(HEATER_BASE_COST * Math.pow(HEATER_GROWTH, this.save.heaters)); }

  private persist() {
    if (this.godMode || this.harnessNoSave) return; // godmode/harnesses never write the normal save
    this.save.lastSeen = Date.now();
    this.save.fieldB64 = this.field.encode();
    this.save.melted = []; // legacy voxel list superseded by the field
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* blocked */ }
    // BUILD R24: Steam Cloud/stats via wrapper bridge only (no-op in
    // browser), throttled so persist() stays cheap.
    const now = Date.now();
    if (steam.connected && now - this.cloudSaveAt > 30000) {
      this.cloudSaveAt = now;
      steam.cloudSaveWrite(this.exportSave());
      steam.setStat("STAT_CELLS_MELTED", this.save.cellsMelted);
      steam.setStat("STAT_DEPOSITS", this.save.deposits);
      steam.setStat("STAT_CAVERNS_FOUND", this.save.cavernsFound.length);
    }
  }

  private toast(title: string, body: string) {
    this.cb.onToast({ id: toastSeq++, title, body });
  }

  private setOverlay(o: Overlay) {
    this.overlay = o;
    this.cb.onOverlay(o);
    if (o !== "playing") {
      this.melting = false;
      this.chargeAiming = false;
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  // ---------- public controls (UI) ----------
  startPlaying() {
    audio.unlock();
    this.scene.startDressing();
    this.started = true;
    this.setOverlay("playing");
    if (this.save.onboardingStep >= 0 && this.onboardingEndsAt < 0 &&
      this.save.cellsMelted === 0 && this.save.deposits === 0) {
      this.beginOnboarding();
    }
    this.requestLock();
  }
  resume() { this.startPlaying(); }
  pause() { if (this.overlay === "playing") this.setOverlay("paused"); }
  openShop() { this.setOverlay("shop"); }
  openJournal() { this.setOverlay("journal"); }
  closeToGame() { this.startPlaying(); }
  openCredits() { this.menuReturn = this.overlay === "paused" ? "paused" : "start"; this.setOverlay("credits"); }
  openSettings() { this.menuReturn = this.overlay === "paused" ? "paused" : "start"; this.setOverlay("settings"); }
  backToMenu() { this.setOverlay(this.menuReturn); this.emitHud(); }

  /** BUILD R19 save export: a self-describing JSON wrapper the player
   *  can download or copy, and importSave() reads back. */
  exportSave(): string {
    this.persist();
    return JSON.stringify({
      game: "melt-antarctica", build: "R29", exportedAt: new Date().toISOString(),
      save: { ...this.save, fieldB64: this.field.encode() },
    }, null, 2);
  }

  /** BUILD R19 save import: accepts the export wrapper or a raw save
   *  object. Validates shape, clamps numbers to sane ranges, and only
   *  replaces the live save once the new one parses cleanly. */
  importSave(text: string): { ok: boolean; error?: string } {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { return { ok: false, error: "That is not valid JSON. Paste the whole exported save." }; }
    const root = parsed as { game?: string; save?: unknown };
    const raw = (root && typeof root === "object" && "save" in root ? root.save : parsed) as Partial<Save> | null;
    if (!raw || typeof raw !== "object" || typeof raw.funding !== "number" || typeof raw.cellsMelted !== "number") {
      return { ok: false, error: "That does not look like a Thaw Point save (missing funding / melted fields)." };
    }
    const num = (v: unknown, lo: number, hi: number, fallback: number) =>
      typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
    const int = (v: unknown, lo: number, hi: number, fallback: number) => Math.floor(num(v, lo, hi, fallback));
    const strs = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
    const base = freshSave();
    const next: Save = {
      ...base, ...raw, v: 3,
      funding: num(raw.funding, 0, 1e12, 0),
      tankUnits: num(raw.tankUnits, 0, 1e6, 0), tankValue: num(raw.tankValue, 0, 1e12, 0),
      battery: num(raw.battery, 0, 1e5, base.battery),
      charges: int(raw.charges, 0, 999, 1), keys: int(raw.keys, 0, 2, 0),
      toolTier: int(raw.toolTier, 0, TOOLS.length - 1, 0),
      radiusLvl: int(raw.radiusLvl, 0, RADIUS_COSTS.length, 0),
      batteryLvl: int(raw.batteryLvl, 0, BATTERY_COSTS.length, 0),
      tankLvl: int(raw.tankLvl, 0, TANK_COSTS.length, 0),
      invLvl: int(raw.invLvl, 0, INV_COSTS.length, 0),
      liftLvl: int(raw.liftLvl, 0, LIFT_COSTS.length, 0),
      lampLvl: int(raw.lampLvl, 0, LAMP_COSTS.length, 0),
      labLvl: int(raw.labLvl, 0, LAB_COSTS.length, 0),
      heaters: int(raw.heaters, 0, 200, 0),
      cellsMelted: num(raw.cellsMelted, 0, TOTAL_CELLS, 0),
      deposits: int(raw.deposits, 0, 1e9, 0), earned: num(raw.earned, 0, 1e13, 0),
      chargesUsed: int(raw.chargesUsed, 0, 1e9, 0), playSec: num(raw.playSec, 0, 1e9, 0),
      expedition: int(raw.expedition, 0, 999, 0),
      volume: num(raw.volume, 0, 1, 0.9),
      quality: raw.quality === "low" || raw.quality === "high" ? raw.quality : "medium",
      journal: strs(raw.journal), achievements: strs(raw.achievements),
      cavernsFound: strs(raw.cavernsFound),
      inventory: Array.isArray(raw.inventory)
        ? raw.inventory.filter((i) => i && typeof i.name === "string" && typeof i.value === "number").slice(0, 500)
        : [],
      pickups: Array.isArray(raw.pickups)
        ? raw.pickups.filter((i) => i && typeof i.id === "string" && typeof i.x === "number").slice(0, 500)
        : [],
      melted: Array.isArray(raw.melted) ? raw.melted.filter((n) => typeof n === "number").slice(0, TOTAL_CELLS) : [],
      layersSeen: Array.isArray(raw.layersSeen) ? raw.layersSeen.filter((n) => typeof n === "number") : [0],
      settings: sanitizeSettings(raw.settings),
      onboardingStep: typeof raw.onboardingStep === "number" && isFinite(raw.onboardingStep)
        ? Math.max(-1, Math.min(5, Math.floor(raw.onboardingStep))) : -1,
      tankGrades: LAYERS.map((_, i) => {
        const v = Array.isArray(raw.tankGrades) ? Number(raw.tankGrades[i]) : 0;
        return isFinite(v) && v > 0 ? v : 0;
      }),
      contracts: sanitizeContracts(raw.contracts),
    };
    this.save = next;
    this.field.reset();
    if (next.fieldB64) this.field.decode(next.fieldB64);
    else if (next.melted.length > 0) this.field.fromMeltedCells(next.melted);
    this.poolLevel = 0;
    this.pos.set(SPAWN.x, 0, SPAWN.z);
    this.vel.set(0, 0, 0);
    this.scene.setQuality(next.quality);
    this.applyDisplaySettings();
    audio.setVolume(next.volume);
    audio.setMuted(!next.sound);
    this.rebuildWorld();
    this.harnessNoSave = false;
    this.persist();
    this.toast("Save imported", "Expedition restored: " + money(next.funding) + " funding, " +
      fmt(next.cellsMelted) + " m³ melted, journal " + next.journal.length + " entries.");
    this.emitHud();
    return { ok: true };
  }

  private requestLock() {
    if (this.touchMode) return;
    const el = this.scene.renderer.domElement;
    try {
      const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === "function") p.catch(() => { /* drag-look fallback */ });
    } catch { /* drag-look fallback */ }
  }

  setQuality(q: Save["quality"]) {
    this.save.quality = q;
    this.scene.setQuality(q);
    this.persist();
    this.emitHud();
  }
  setVolume(v: number) {
    this.save.volume = v;
    if (v > 0 && !this.save.sound) this.save.sound = true;
    audio.setMuted(!this.save.sound);
    audio.setVolume(v);
    this.persist();
    this.emitHud();
  }
  toggleSound() {
    this.save.sound = !this.save.sound;
    audio.setMuted(!this.save.sound);
    this.persist();
    this.emitHud();
    // Turning sound on must prove itself immediately: unlock/resume the
    // context inside this click and play a clear confirmation chime.
    if (this.save.sound) void audio.test();
  }
  /** Sound test button: unlock + chime, resolves with diagnostics once
   *  the wind loop has actually started (or failed, with the error). */
  async testSound() {
    if (!this.save.sound) {
      this.save.sound = true;
      audio.setMuted(false);
      this.persist();
      this.emitHud();
    }
    return audio.test();
  }
  audioState() { return audio.state(); }

  // ---------- BUILD R24 settings / accessibility ----------
  private applyDisplaySettings() {
    const st = this.save.settings;
    this.scene.setFov(st.fov);
    this.scene.setResolutionScale(st.resolutionScale);
    this.scene.setColourblindMarkers(st.colourblindMarkers);
  }
  updateSettings(patch: Partial<GameSettings>) {
    this.save.settings = sanitizeSettings({ ...this.save.settings, ...patch });
    this.applyDisplaySettings();
    this.persist();
    this.emitHud();
  }
  setBinding(action: BindAction, key: string) {
    const bindings = { ...this.save.settings.bindings };
    const k = key.toLowerCase();
    // swap on conflict so no action is ever left unbound
    for (const other of Object.keys(bindings) as BindAction[]) {
      if (other !== action && bindings[other] === k) bindings[other] = bindings[action];
    }
    bindings[action] = k;
    this.updateSettings({ bindings });
    this.toast("Key bound", action + " is now " + keyLabel(k) + ".");
  }
  resetBindings() {
    this.updateSettings({ bindings: { ...DEFAULT_BINDINGS } });
    this.toast("Bindings reset", "WASD, Space, Shift, F, E, Q, R, J, P, M restored.");
  }
  toggleFullscreen() {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
    } catch { /* wrapper/iframe may refuse; windowed play continues */ }
  }
  /** Caption for lore + audio cues (App renders it when enabled). */
  private subtitle(text: string) {
    if (this.save.settings.subtitles) this.cb.onSubtitle(text);
  }

  // ---------- BUILD R24 guided onboarding (first 60 seconds) ----------
  private beginOnboarding() {
    if (this.save.onboardingStep < 0) return;
    this.onboardingEndsAt = this.save.playSec + 60;
    this.onboardingLookStart = { yaw: this.yaw, pitch: this.pitch };
  }
  skipOnboarding() {
    this.save.onboardingStep = -1;
    this.onboardingEndsAt = -1;
    this.persist();
    this.emitHud();
  }
  replayOnboarding() {
    this.save.onboardingStep = 0;
    this.beginOnboarding();
    this.persist();
    this.emitHud();
  }
  private onboardingHud(): Hud["onboarding"] {
    const step = this.save.onboardingStep;
    if (step < 0 || this.onboardingEndsAt < 0 || this.godMode) return null;
    const pad = this.inputMode === "gamepad";
    const b = this.save.settings.bindings;
    const steps = [
      { title: "Look around", body: pad ? "Right stick looks. Left stick walks." : "Mouse looks. " + keyLabel(b.forward) + keyLabel(b.left) + keyLabel(b.back) + keyLabel(b.right) + " walks." },
      { title: "Walk to the marked ice", body: "Head for the " + (this.save.settings.colourblindMarkers ? "blue" : "red") + " X in the melt zone." },
      { title: "Melt ice", body: pad ? "Aim at the ice and hold RT. Meltwater fills your tank." : "Aim at the ice and hold click (or " + keyLabel(b.melt) + "). Meltwater fills your tank." },
      { title: "Return to the terminal", body: "The station terminal behind you buys water and recharges your battery." },
      { title: "Sell your water", body: pad ? "Press X at the terminal, then Sell water & finds." : "Press " + keyLabel(b.interact) + " at the terminal, then Sell water & finds." },
      { title: "Buy your first upgrade", body: "Open the Upgrades tab. A bigger tank or wider melt radius pays for itself." },
    ];
    const cur = steps[Math.min(step, steps.length - 1)] as (typeof steps)[number];
    return {
      step, total: steps.length, title: cur.title, body: cur.body,
      secondsLeft: Math.max(0, Math.ceil(this.onboardingEndsAt - this.save.playSec)),
    };
  }
  private updateOnboarding() {
    const s = this.save;
    if (s.onboardingStep < 0 || this.onboardingEndsAt < 0 || this.godMode) return;
    if (s.playSec >= this.onboardingEndsAt) {
      s.onboardingStep = -1;
      this.onboardingEndsAt = -1;
      this.toast("Expedition underway", "Guidance off. The objective line at the top always shows the next goal.");
      this.persist();
      return;
    }
    const step = s.onboardingStep;
    const done =
      step === 0 ? this.onboardingLookStart !== null &&
        (Math.abs(this.yaw - this.onboardingLookStart.yaw) > 0.35 ||
          Math.abs(this.pitch - this.onboardingLookStart.pitch) > 0.25)
      : step === 1 ? Math.hypot(this.pos.x - 9, this.pos.z - 0) < 4.5 && this.pos.y > -2
      : step === 2 ? s.tankUnits >= 8 || s.cellsMelted > 0.5
      : step === 3 ? this.nearTerminal()
      : step === 4 ? s.deposits >= 1
      : s.toolTier > 0 || s.tankLvl > 0 || s.radiusLvl > 0 || s.batteryLvl > 0 ||
        s.invLvl > 0 || s.liftLvl > 0 || s.lampLvl > 0 || s.labLvl > 0 || s.heaters > 0;
    if (done) {
      s.onboardingStep = step + 1 >= 6 ? -1 : step + 1;
      if (s.onboardingStep < 0) {
        this.onboardingEndsAt = -1;
        this.toast("Expedition underway", "Melt deeper, sell dearer, wake the Sleeper.");
      }
      this.persist();
      this.emitHud();
    }
  }

  recall() {
    const now = performance.now();
    if (now - this.recallAt < 4000) {
      this.toast("Recall charging", "The station winch needs a few seconds.");
      return;
    }
    this.recallAt = now;
    this.pos.set(SPAWN.x, 0, SPAWN.z);
    this.vel.set(0, 0, 0);
    this.yaw = 0.4;
    this.pitch = -0.09;
    audio.play("chime", 0.4);
    this.toast("Recalled to station", "The winch hauled you out. Sell water, recharge, go again.");
  }

  // ---------- godmode (?god=1, hidden; normal save untouched) ----------
  private applyGodBoosts(maxTool: boolean) {
    const s = this.save;
    s.funding = Math.max(s.funding, 999_999);
    s.radiusLvl = RADIUS_LEVELS.length - 1;
    s.batteryLvl = BATTERY_LEVELS.length - 1;
    s.battery = this.batteryMax();
    s.tankLvl = TANK_LEVELS.length - 1;
    s.invLvl = INV_LEVELS.length - 1;
    s.liftLvl = LIFT_LEVELS.length - 1;
    s.lampLvl = LAMP_LEVELS.length - 1;
    s.labLvl = LAB_COSTS.length;
    s.sonar = true;
    s.charges = Math.max(s.charges, 99);
    s.keys = Math.max(s.keys, 2);
    s.ended = false;
    if (maxTool) s.toolTier = TOOLS.length - 1;
  }

  private godLookAt(target: THREE.Vector3) {
    const eye = this.eyePos();
    const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }

  /** Teleport presets: 0 surface, 1-8 caverns, 9 Sleeper approach. */
  /** BUILD R23: start a weather event now (godmode B/N, scheduler). */
  triggerEvent(kind: "blizzard" | "aurora") {
    this.eventKind = kind;
    this.eventT = 0;
    this.eventDur = kind === "blizzard" ? 42 : 60;
    this.eventFrozen = 0;
    if (kind === "blizzard") {
      this.toast("Blizzard", "A whiteout is rolling in off the water. The station lights will guide you; nothing to do but wait it out or keep melting.");
      this.subtitle("[wind rising — blizzard whiteout rolling in]");
    } else {
      this.toast("Aurora", "The sky is clearing into a polar night. Aurora over the north water.");
      this.subtitle("[sky clearing — aurora over the north water]");
      audio.play("chime", 0.16, 0.05, 0, 3200);
    }
  }

  /** BUILD R23: iceberg calving with spatial rumble/splash. */
  triggerCalvingEvent() {
    const at = this.scene.triggerBergCalving();
    const dx = at.x - this.pos.x, dz = at.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const pan = Math.max(-1, Math.min(1,
      Math.sin(Math.atan2(dx, dz) - this.yaw) * -1));
    const gain = Math.max(0.08, 0.55 - dist * 0.008);
    audio.play("rumble", gain, 0.15, pan, 380);
    audio.play("crack", gain * 0.55, 0.25, pan, 650);
    window.setTimeout(() => audio.play("splash", gain * 0.8, 0.2, pan, 900), 650);
    if (this.pos.y > -4) {
      this.toast("Iceberg calving", "A grounded berg on the shoreline shelf just shed a face into the water.");
      this.subtitle("[deep crack and rumble — an iceberg is calving]");
    }
  }

  /** Current event intensities for the frame, envelope in/out. */
  private eventIntensities(dt: number, playing: boolean): { blizzard: number; aurora: number } {
    if (this.eventFrozen > 0 && this.eventKind) {
      return {
        blizzard: this.eventKind === "blizzard" ? this.eventFrozen : 0,
        aurora: this.eventKind === "aurora" ? this.eventFrozen : 0,
      };
    }
    if (playing && this.pos.y > -6) {
      if (this.eventKind) {
        this.eventT += dt;
        if (this.eventT >= this.eventDur) {
          this.eventKind = null;
          this.nextEventAt = 110 + Math.random() * 130;
        }
      } else {
        this.nextEventAt -= dt;
        if (this.nextEventAt <= 0) {
          const wx = weatherAt(performance.now() / 1000);
          // tied to the gust system: blizzards ride gust peaks,
          // aurora needs a calm clear spell
          if (wx.gust > 0.52 || wx.flurry > 0.25) this.triggerEvent("blizzard");
          else if (wx.gust < 0.46) this.triggerEvent("aurora");
          else this.nextEventAt = 25;
        }
      }
    }
    if (!this.eventKind) return { blizzard: 0, aurora: 0 };
    const inT = Math.min(1, this.eventT / 7);
    const outT = Math.min(1, Math.max(0, (this.eventDur - this.eventT) / 9));
    const env = Math.min(inT, outT);
    const smooth = env * env * (3 - 2 * env);
    return {
      blizzard: this.eventKind === "blizzard" ? smooth : 0,
      aurora: this.eventKind === "aurora" ? smooth : 0,
    };
  }

  godTeleport(preset: number) {
    if (!this.godMode) return;
    this.vel.set(0, 0, 0);
    this.grounded = false;
    if (preset === 0) {
      this.pos.set(SPAWN.x, 0, SPAWN.z);
      this.yaw = 0.4; this.pitch = -0.09;
    } else if (preset === 9) {
      // BUILD R30: Sleeper approach is the cathedral causeway
      this.discoverCavern(FINAL_CAVERN.id);
      this.pos.set(21.5, SLEEPER_CHAMBER.deckY + 0.05, SLEEPER_CHAMBER.cz);
      this.godLookAt(new THREE.Vector3(
        SLEEPER_CHAMBER.cx, SLEEPER_CHAMBER.swimY + 1.2, SLEEPER_CHAMBER.cz));
    } else {
      const cav = CAVERNS[preset - 1];
      if (!cav) return;
      this.discoverCavern(cav.id);
      const c = cellCenter(cav.cx, cav.cy, cav.cz);
      this.pos.set(c.x + cav.rx * 0.42, c.y - 1.2, c.z + cav.rz * 0.52);
      this.godLookAt(new THREE.Vector3(c.x - cav.rx * 0.25, c.y - 0.55, c.z - cav.rz * 0.25));
    }
    if (this.godMapOpen) this.refreshGodMap();
    this.emitHud();
  }

  /** Tunnel-arch viewpoint: inside the Buried Ruins cavern, looking
   *  across the void so the ice arch frames the far wall. */
  godTeleportArch() {
    if (!this.godMode) return;
    const cav = CAVERNS[5] as (typeof CAVERNS)[number];
    this.discoverCavern(cav.id);
    const c = cellCenter(cav.cx, cav.cy, cav.cz);
    this.vel.set(0, 0, 0);
    this.grounded = false;
    this.pos.set(c.x + 0.4, c.y - 1.25, c.z + cav.rz * 0.6);
    this.godLookAt(new THREE.Vector3(c.x - 0.6, c.y - 0.2, c.z - cav.rz * 0.7));
    this.emitHud();
  }

  /** BUILD R30 capture viewpoints: cathedral wide + Sleeper close. */
  godTeleportChamber(kind: "wide" | "close") {
    if (!this.godMode) return;
    this.discoverCavern(FINAL_CAVERN.id);
    this.vel.set(0, 0, 0);
    this.grounded = false;
    if (kind === "wide") {
      this.pos.set(SLEEPER_CHAMBER.cx + 13,
        SLEEPER_CHAMBER.floorY + 13, -8);
      this.godLookAt(new THREE.Vector3(
        SLEEPER_CHAMBER.cx - 5, SLEEPER_CHAMBER.swimY - 1,
        SLEEPER_CHAMBER.cz + 1));
    } else {
      this.pos.set(SLEEPER_CHAMBER.cx - 13,
        SLEEPER_CHAMBER.swimY - 2, 13);
      this.godLookAt(this.scene.sleeperHeadPos().clone());
    }
    this.emitHud();
  }

  toggleGodMap() {
    if (!this.godMode) return;
    this.godMapOpen = !this.godMapOpen;
    if (this.godMapOpen) this.refreshGodMap();
    this.emitHud();
  }
  toggleGodFly() {
    if (!this.godMode) return;
    this.godFly = !this.godFly;
    this.vel.set(0, 0, 0);
    this.toast("Godmode", this.godFly
      ? "Fly / no-clip on. Space up, C down, Shift fast."
      : "Walk physics on. V to fly again.");
    this.emitHud();
  }
  toggleGodHelp() {
    if (!this.godMode) return;
    this.godHelpOpen = !this.godHelpOpen;
    this.emitHud();
  }

  /** Sample the ice field for voids (caverns + melted tunnels) so the
   *  cavern map shows the real tunnel network, not just markers. */
  private refreshGodMap() {
    const pts: [number, number, number][] = [];
    for (let y = -1.5; y >= -41.5; y -= 1) {
      for (let z = OZ + 0.5; z < OZ + NZ; z += 1) {
        for (let x = OX + 0.5; x < OX + NX; x += 1) {
          if (this.field.sample(x, y, z) < -0.25) pts.push([x, y, z]);
        }
      }
    }
    this.godTunnelPoints = pts;
  }

  // ---------- BUILD R25 buyer contracts ----------
  private contractAcc = 0;
  private deepestGrade() {
    return Math.max(0, Math.min(LAYERS.length - 1, Math.max(...this.save.layersSeen, 0)));
  }
  private refillOffers() {
    const s = this.save;
    while (s.contracts.offers.length < CONTRACT_OFFER_COUNT) {
      s.contracts.seq++;
      s.contracts.offers.push(makeContractOffer(
        s.contracts.seq, this.deepestGrade(), this.tankMax(), s.playSec));
    }
  }
  private updateContracts(dt: number) {
    const s = this.save;
    this.contractAcc += dt;
    if (this.contractAcc < 1) return;
    this.contractAcc = 0;
    if (s.contracts.offers.length === 0 && s.contracts.active.length === 0) {
      this.refillOffers();
      s.contracts.nextRefreshAt = s.playSec + CONTRACT_REFRESH_SEC;
      return;
    }
    let changed = false;
    // expired active contracts: no penalty beyond the lost bonus
    for (let i = s.contracts.active.length - 1; i >= 0; i--) {
      const c = s.contracts.active[i] as (typeof s.contracts.active)[number];
      if (s.playSec > c.expiresAt) {
        s.contracts.active.splice(i, 1);
        changed = true;
        this.toast("Contract expired", c.station + " withdrew the " +
          (LAYERS[c.grade]?.name ?? "") + " order. New offers are on the terminal.");
        this.subtitle("[radio crackle — contract expired]");
      }
    }
    if (s.playSec >= s.contracts.nextRefreshAt) {
      s.contracts.offers = [];
      this.refillOffers();
      s.contracts.nextRefreshAt = s.playSec + CONTRACT_REFRESH_SEC;
      changed = true;
      if (s.deposits > 0) {
        this.toast("New buyer contracts", "Research stations posted fresh meltwater orders on the terminal.");
        this.subtitle("[radio chime — new buyer contracts]");
      }
    }
    if (changed) { this.persist(); this.emitHud(); }
  }
  acceptContract(id: string) {
    const s = this.save;
    if (s.contracts.active.length >= CONTRACT_MAX_ACTIVE) {
      this.toast("Contracts full", "Finish or abandon an active contract first (max " + CONTRACT_MAX_ACTIVE + ").");
      return;
    }
    const i = s.contracts.offers.findIndex((c) => c.id === id);
    if (i < 0) return;
    const c = s.contracts.offers.splice(i, 1)[0] as (typeof s.contracts.offers)[number];
    c.delivered = 0;
    c.expiresAt = s.playSec + CONTRACT_DEADLINE_SEC;
    s.contracts.active.push(c);
    this.refillOffers();
    audio.play("chime", 0.45);
    this.toast("Contract accepted", c.station + ": " + fmt(c.litres) + " L of " +
      (LAYERS[c.grade]?.name ?? "water") + " in " + Math.round(CONTRACT_DEADLINE_SEC / 60) +
      " min for a +" + money(c.bonus) + " bonus. Sell that grade at the terminal to deliver.");
    this.persist();
    this.emitHud();
  }
  abandonContract(id: string) {
    const s = this.save;
    const i = s.contracts.active.findIndex((c) => c.id === id);
    if (i < 0) return;
    const c = s.contracts.active.splice(i, 1)[0] as (typeof s.contracts.active)[number];
    this.toast("Contract abandoned", c.station + " order dropped. No penalty.");
    this.persist();
    this.emitHud();
  }
  private deliverContracts(gradesSold: number[]) {
    const s = this.save;
    if (s.contracts.active.length === 0) return;
    let changed = false;
    for (let i = s.contracts.active.length - 1; i >= 0; i--) {
      const c = s.contracts.active[i] as (typeof s.contracts.active)[number];
      const got = gradesSold[c.grade] ?? 0;
      if (got <= 0) continue;
      c.delivered += got;
      changed = true;
      if (c.delivered >= c.litres) {
        s.contracts.active.splice(i, 1);
        s.contracts.completed++;
        s.funding += c.bonus;
        s.earned += c.bonus;
        audio.play("coin", 0.6);
        this.toast("Contract complete: +" + money(c.bonus), c.station + " paid the bonus for " +
          fmt(c.litres) + " L of " + (LAYERS[c.grade]?.name ?? "water") + ".");
        this.subtitle("[radio chime — contract complete, +" + money(c.bonus) + "]");
      }
    }
    if (changed) this.emitHud();
  }

  // ---------- economy ----------
  sellAll() {
    const s = this.save;
    const mult = this.prestigeMult() * this.purificationMult();
    const waterValue = s.tankValue * mult;
    const invValue = s.inventory.reduce((a, i) => a + i.value, 0) * mult;
    const total = waterValue + invValue;
    if (total <= 0 && s.battery >= this.batteryMax()) {
      this.toast("Terminal", "Tank and inventory are empty. Go melt something first.");
      return;
    }
    const litres = Math.floor(s.tankUnits);
    const finds = s.inventory.length;
    const gradesSold = [...s.tankGrades];
    s.funding += total;
    s.earned += total;
    s.deposits++;
    s.tankUnits = 0;
    s.tankValue = 0;
    s.tankGrades = s.tankGrades.map(() => 0);
    s.inventory = [];
    s.battery = this.batteryMax();
    audio.play("coin", 0.55);
    // point at the next meaningful purchase so the loop keeps pulling
    const nextTool = TOOLS[s.toolTier + 1];
    const suggestion =
      s.tankLvl === 0 && s.funding >= (TANK_COSTS[0] as number)
        ? " A bigger tank (" + money(TANK_COSTS[0] as number) + ") means fewer trips."
        : s.radiusLvl === 0 && s.funding >= (RADIUS_COSTS[0] as number)
          ? " Melt Radius (" + money(RADIUS_COSTS[0] as number) + ") widens your heat cone."
          : nextTool && s.funding < nextTool.cost
            ? " " + money(nextTool.cost - s.funding) + " to go for the " + nextTool.name + "."
            : nextTool ? " The " + nextTool.name + " is affordable now."
              : "";
    this.toast("Sold at terminal",
      "+" + money(total) + " — " + litres + " L of meltwater" +
      (finds ? " and " + finds + " find" + (finds > 1 ? "s" : "") : "") +
      ". Battery recharged." + suggestion);
    this.deliverContracts(gradesSold);
    this.checkAchievements();
    this.persist();
    this.emitHud();
  }

  buy(id: string) {
    const s = this.save;
    const spend = (cost: number, apply: () => void, label: string) => {
      if (s.funding < cost) { audio.play("click", 0.4); return; }
      s.funding -= cost;
      apply();
      audio.play("chime", 0.45);
      this.toast("Purchased", label);
      this.checkAchievements();
      this.persist();
      this.emitHud();
    };
    switch (id) {
      case "tool": {
        const next = TOOLS[s.toolTier + 1];
        if (next) spend(next.cost, () => { s.toolTier++; }, next.name + " online.");
        break;
      }
      case "radius": {
        const c = RADIUS_COSTS[s.radiusLvl];
        if (c !== undefined) spend(c, () => { s.radiusLvl++; }, "Melt radius increased.");
        break;
      }
      case "battery": {
        const c = BATTERY_COSTS[s.batteryLvl];
        if (c !== undefined) spend(c, () => { s.batteryLvl++; s.battery = this.batteryMax(); }, "Battery upgraded and charged.");
        break;
      }
      case "tank": {
        const c = TANK_COSTS[s.tankLvl];
        if (c !== undefined) spend(c, () => { s.tankLvl++; }, "Tank upgraded to " + fmt(this.tankMax()) + " L.");
        break;
      }
      case "inventory": {
        const c = INV_COSTS[s.invLvl];
        if (c !== undefined) spend(c, () => { s.invLvl++; }, "Finds pouch upgraded.");
        break;
      }
      case "lift": {
        const c = LIFT_COSTS[s.liftLvl];
        if (c !== undefined) spend(c, () => { s.liftLvl++; }, s.liftLvl === 0 ? "Thermal Lift jetpack fitted. Jump, then hold Space to rise out of the pit." : "Thermal Lift jetpack Mk II. Hold Space to fly out.");
        break;
      }
      case "lamp": {
        const c = LAMP_COSTS[s.lampLvl];
        if (c !== undefined) spend(c, () => { s.lampLvl++; }, "Helmet lamp upgraded.");
        break;
      }
      case "heaters": {
        const unit = heaterNextUnit(s.heaters) + 1;
        const tier = heaterNextTier(s.heaters);
        spend(this.heaterCost(), () => { s.heaters++; },
          s.heaters < HEATER_UNITS
            ? "Drift Catcher Unit " + unit + " deployed at Tier 1 in the row along the south edge of the melt zone, scoop facing the drift wind. It traps blowing snow, melts it and sells the water while you play. No offline earnings."
            : "Drift Catcher Unit " + unit + " upgraded to Tier " + tier + " on the south edge: bigger capture scoop, brighter burner, rebuilt housing. It keeps trapping blowing snow and selling the water while you play. No offline earnings.");
        break;
      }
      case "lab": {
        const c = LAB_COSTS[s.labLvl];
        if (c !== undefined) spend(c, () => { s.labLvl++; }, "Purification lab upgraded. Water and finds sell for x" + this.purificationMult().toFixed(2) + ".");
        break;
      }
      case "charge":
        spend(CHARGE_COST, () => { s.charges++; }, "Thermal charge added. Hold Q to aim the arc, release to throw it, even from the pit rim.");
        break;
      case "sonar":
        if (!s.sonar) spend(SONAR_COST, () => { s.sonar = true; }, "Sonar online. Gold pings mark finds and caverns through the ice.");
        break;
      case "pipeline":
        if (!s.pipeline) spend(PIPELINE_COST, () => { s.pipeline = true; }, "Meltwater pipeline connected. Your tank auto-sells at " + PIPELINE_RATE + " L/s as it fills.");
        break;
    }
  }

  newExpedition() {
    const keep = {
      journal: this.save.journal, achievements: this.save.achievements,
      expedition: this.save.expedition + 1, sound: this.save.sound,
      volume: this.save.volume, quality: this.save.quality,
      settings: this.save.settings, onboardingStep: -1,
    };
    this.save = { ...freshSave(), ...keep, charges: 2 };
    if (this.godMode) this.applyGodBoosts(true);
    this.field.reset();
    this.poolLevel = 0;
    this.pos.set(SPAWN.x, 0, SPAWN.z);
    this.vel.set(0, 0, 0);
    this.rebuildWorld();
    this.toast("New expedition", "The ice has refrozen. All sales are now x" + this.prestigeMult().toFixed(2) + " (+25% per expedition). Journal and achievements kept; tools, tank and Drift Catchers reset.");
    this.persist();
    this.setOverlay("playing");
    this.requestLock();
    this.emitHud();
  }

  hardReset() {
    // godmode reset only clears the session; the stored save stays
    if (!this.godMode) {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    }
    const q = this.save.quality;
    const settings = this.save.settings;
    this.save = freshSave();
    this.save.quality = q;
    this.save.settings = settings;
    if (this.godMode) this.applyGodBoosts(true);
    this.field.reset();
    this.poolLevel = 0;
    this.pos.set(SPAWN.x, 0, SPAWN.z);
    this.vel.set(0, 0, 0);
    this.rebuildWorld();
    this.toast("Fresh start", "A new hair dryer. A whole continent. Good luck.");
    this.persist();
    this.setOverlay("start");
    this.emitHud();
  }

  keepMelting() {
    this.setOverlay("playing");
    this.requestLock();
  }

  /** BUILD R18 ending: a staged wake reveal instead of an instant
   *  panel. Heartbeat swells, the chamber warms and brightens, the
   *  eye opens (scene wakeT), mist rolls off the Sleeper, then the
   *  ending screen lands with the run stats and prestige payoff. */
  private beginWake() {
    if (this.wakeT >= 0 || this.save.ended) return;
    this.wakeT = 0;
    this.wakeStage = 0;
    this.melting = false;
    this.chargeAiming = false;
    this.vel.set(0, 0, 0);
    audio.play("rumble", 0.65, 0.55);
    this.cb.onBanner("The heartbeat slows. Then, for the first time in a million years, it changes.");
    this.emitHud();
  }
  private updateWake(dt: number) {
    if (this.wakeT < 0) return;
    this.wakeT = Math.min(1, this.wakeT + dt / 5.2);
    // BUILD R30: the gaze settles on the Sleeper's head as the
    // circle slows and it turns to face you (scene rig tracks it)
    const eye = this.scene.sleeperHeadPos();
    const targetYaw = Math.atan2(-(eye.x - this.pos.x), -(eye.z - this.pos.z));
    let dyaw = targetYaw - this.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.yaw += dyaw * Math.min(1, dt * 1.6);
    const eyeDy = eye.y - (this.pos.y + EYE);
    const targetPitch = Math.atan2(eyeDy, Math.hypot(eye.x - this.pos.x, eye.z - this.pos.z));
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 1.6);
    const stage = Math.floor(this.wakeT * 4);
    if (stage > this.wakeStage) {
      this.wakeStage = stage;
      this.scene.burst(eye.x, eye.y - 1.2, eye.z, 46, 2.6);
      this.scene.burst(SLEEPER_CHAMBER.cx, SLEEPER_CHAMBER.floorY + 1.2,
        SLEEPER_CHAMBER.cz, 40, 3.2);
      audio.play(stage >= 3 ? "chime" : "crack", stage >= 3 ? 0.5 : 0.3, 0.6);
      if (stage === 1) this.cb.onBanner("The circling slows. Twenty metres of ancient patience turns toward you.");
      if (stage === 2) this.cb.onBanner("Warm air rolls out of the dark. A vast, gentle eye opens.");
    }
    if (this.wakeT >= 1) {
      this.wakeT = -1;
      this.save.ended = true;
      audio.play("rumble", 0.5, 0.8);
      this.checkAchievements();
      this.persist();
      this.setOverlay("ending");
      this.emitHud();
    }
  }

  // ---------- input ----------
  private actionForKey(k: string): BindAction | null {
    const b = this.save.settings.bindings;
    for (const a of Object.keys(b) as BindAction[]) if (b[a] === k) return a;
    return null;
  }
  private act(a: BindAction): boolean { return this.actionsHeld.has(a); }
  /** Prompt label for an action on the active input device. */
  private actionLabel(a: BindAction): string {
    if (this.inputMode === "gamepad") {
      const pad: Partial<Record<BindAction, string>> = {
        interact: "X", charge: "LB", recall: "RB", journal: "Y",
        jump: "A", sprint: "LT", melt: "RT", pause: "Start",
      };
      return pad[a] ?? keyLabel(this.save.settings.bindings[a]);
    }
    return keyLabel(this.save.settings.bindings[a]);
  }

  private bindInput() {
    const canvas = this.scene.renderer.domElement;
    // Every gesture resumes the audio context (autoplay-policy recovery).
    window.addEventListener("pointerdown", () => audio.unlock());
    window.addEventListener("touchstart", () => audio.unlock(), { passive: true });
    canvas.addEventListener("pointerdown", (e) => {
      audio.unlock();
      this.scene.startDressing();
      if (e.pointerType === "touch") { this.touchMode = true; this.inputMode = "touch"; }
      else if (this.inputMode !== "gamepad") this.inputMode = "keyboard";
      if (this.overlay !== "playing") return;
      if (e.button === 2 && this.chargeAiming) {
        this.chargeAiming = false; // right-click cancels the throw
        this.emitHud();
        return;
      }
      if (e.button === 0) {
        if (!this.pointerLocked && !this.touchMode) this.requestLock();
        this.melting = true;
        this.dragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener("pointerup", () => { this.melting = false; this.dragging = false; });
    window.addEventListener("pointermove", (e) => {
      if (this.overlay !== "playing") return;
      const st = this.save.settings;
      const inv = st.invertY ? -1 : 1;
      if (this.pointerLocked) {
        this.yaw -= e.movementX * 0.0022 * st.mouseSens;
        this.pitch = clamp(this.pitch - inv * e.movementY * 0.0022 * st.mouseSens, -1.45, 1.45);
      } else if (this.dragging && e.pointerType !== "touch") {
        // drag-look fallback (also lets the audit probe look around)
        this.yaw -= (e.clientX - this.lastPointer.x) * 0.005 * st.mouseSens;
        this.pitch = clamp(this.pitch - inv * (e.clientY - this.lastPointer.y) * 0.005 * st.mouseSens, -1.45, 1.45);
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      if (!this.pointerLocked && this.overlay === "playing" && this.started && !this.touchMode) {
        // Esc pressed: pause (only if we had lock before)
        if (this.wasLocked) this.setOverlay("paused");
      }
      this.wasLocked = this.pointerLocked;
    });
    window.addEventListener("keydown", (e) => {
      audio.unlock();
      this.scene.startDressing();
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown"].includes(k)) e.preventDefault();
      this.keys.add(k);
      const action = this.actionForKey(k);
      if (action) this.actionsHeld.add(action);
      if (this.inputMode !== "touch") this.inputMode = "keyboard";
      if (e.repeat) return;
      if (this.overlay === "playing") {
        if (this.godMode && k === "m") this.toggleGodMap();
        else if (this.godMode && k === "h") this.toggleGodHelp();
        else if (this.godMode && k === "v") this.toggleGodFly();
        else if (this.godMode && k === "b") this.triggerEvent("blizzard");
        else if (this.godMode && k === "n") this.triggerEvent("aurora");
        else if (this.godMode && k === "k") this.triggerCalvingEvent();
        else if (this.godMode && /^[0-9]$/.test(k)) this.godTeleport(Number(k));
        else if (action === "interact") this.interact();
        else if (action === "charge") this.beginChargeAim();
        else if (action === "recall") this.recall();
        else if (action === "journal") this.openJournal();
        else if (action === "pause") this.pause();
        else if (action === "mute") this.toggleSound();
        else if (k === "t" && this.debugTier) {
          // Preview only (?tier=N, ?debug or ?god=1): cycle tool
          // tiers for screenshots; Shift+T cycles back.
          const dir = e.shiftKey ? -1 : 1;
          this.save.toolTier = (this.save.toolTier + dir + TOOLS.length) % TOOLS.length;
          this.toast("Tool preview", this.tool().name);
          this.emitHud();
        }
      } else if (action === "journal" && this.overlay === "journal") {
        this.closeToGame();
      }
    });
    window.addEventListener("keyup", (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      const action = this.actionForKey(k);
      if (action) this.actionsHeld.delete(action);
      // releasing the charge key throws (tap = quick throw)
      if (action === "charge" && this.chargeAiming && this.overlay === "playing") this.throwCharge();
    });
    window.addEventListener("gamepadconnected", () => {
      this.padConnected = true;
      this.inputMode = "gamepad";
      this.toast("Controller connected", "Left stick walks, right stick looks, RT melts, X interacts, Start pauses.");
      this.emitHud();
    });
    window.addEventListener("gamepaddisconnected", () => {
      this.padConnected = false;
      this.padMove = { x: 0, y: 0 };
      this.padMelt = false;
      if (this.inputMode === "gamepad") this.inputMode = "keyboard";
      this.emitHud();
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.persist(); });
  }

  /** BUILD R24 gamepad: standard mapping, polled once per frame in
   *  step() (no interval, no allocations beyond the pad snapshot the
   *  browser already made). Left stick move, right stick look,
   *  RT melt, LT sprint, A jump, X interact, B back/pause,
   *  Y journal, LB charge (hold/release), RB recall, Start pause.
   *  In menus: D-pad / left stick moves focus, A activates, B backs
   *  out — shop tabs, buy rows, settings and journal included. */
  private pollGamepad(dt: number) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    const wasConnected = this.padConnected;
    this.padConnected = pad !== null || this.padConnected && this.harnessPadPreview();
    if (!pad) { this.padMove = { x: 0, y: 0 }; this.padMelt = false; return; }
    if (!wasConnected) this.inputMode = "gamepad";
    const btn = (i: number) => pad.buttons[i]?.pressed === true;
    const edge = (i: number) => btn(i) && !this.padPrevButtons[i];
    const axis = (i: number) => {
      const v = pad.axes[i] ?? 0;
      return Math.abs(v) < 0.18 ? 0 : v;
    };
    const lx = axis(0), ly = axis(1), rx = axis(2), ry = axis(3);
    if (lx || ly || rx || ry || pad.buttons.some((b) => b.pressed)) {
      if (this.inputMode !== "gamepad") { this.inputMode = "gamepad"; this.emitHud(); }
    }
    this.padNavCooldown = Math.max(0, this.padNavCooldown - dt);
    if (this.overlay === "playing") {
      this.padMove = { x: lx, y: ly };
      const st = this.save.settings;
      const lookRate = 2.7 * st.padSens;
      this.yaw -= rx * lookRate * dt;
      this.pitch = clamp(this.pitch - (st.invertY ? -1 : 1) * ry * lookRate * 0.78 * dt, -1.45, 1.45);
      this.padMelt = btn(7) || (pad.buttons[7]?.value ?? 0) > 0.35;
      if (btn(6)) this.actionsHeld.add("sprint"); else if (!this.keys.has(this.save.settings.bindings.sprint)) this.actionsHeld.delete("sprint");
      if (btn(0)) this.actionsHeld.add("jump"); else if (!this.keys.has(this.save.settings.bindings.jump)) this.actionsHeld.delete("jump");
      if (edge(2)) this.interact();
      if (edge(3)) this.openJournal();
      if (edge(5)) this.recall();
      if (edge(4)) this.beginChargeAim();
      if (!btn(4) && this.padPrevButtons[4] && this.chargeAiming) this.throwCharge();
      if (edge(9) || edge(1)) this.pause();
    } else {
      this.padMove = { x: 0, y: 0 };
      this.padMelt = false;
      const navY = (edge(13) ? 1 : 0) - (edge(12) ? 1 : 0);
      const navX = (edge(15) ? 1 : 0) - (edge(14) ? 1 : 0);
      let stickNav = 0;
      if (this.padNavCooldown <= 0 && Math.abs(ly) > 0.65) {
        stickNav = ly > 0 ? 1 : -1;
        this.padNavCooldown = 0.24;
      }
      const nav = navY || navX || stickNav;
      if (nav !== 0) this.padFocusMove(nav);
      if (edge(0)) {
        const el = document.activeElement as HTMLElement | null;
        if (el && el !== document.body && typeof el.click === "function") el.click();
        else this.padFocusMove(1);
      }
      if (edge(1) || edge(9)) {
        if (this.overlay === "shop" || this.overlay === "journal") this.closeToGame();
        else if (this.overlay === "settings" || this.overlay === "credits") this.backToMenu();
        else if (this.overlay === "paused") this.resume();
      }
    }
    this.padPrevButtons = pad.buttons.map((b) => b.pressed);
  }
  private harnessPadPreview(): boolean {
    return new URLSearchParams(window.location.search).get("pad") === "1";
  }
  private padFocusMove(dir: number) {
    const els = Array.from(document.querySelectorAll<HTMLElement>(
      "button:not([disabled]), select, input:not([type='hidden']), textarea, [tabindex]",
    )).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (els.length === 0) return;
    const idx = els.indexOf(document.activeElement as HTMLElement);
    const next = els[(idx + dir + els.length) % els.length] as HTMLElement;
    next.focus();
    next.scrollIntoView({ block: "nearest" });
  }
  private wasLocked = false;

  setTouchMove(x: number, y: number) { this.touchMove = { x, y }; }
  touchLook(dx: number, dy: number) {
    const st = this.save.settings;
    this.yaw -= dx * 0.006 * st.mouseSens;
    this.pitch = clamp(this.pitch - (st.invertY ? -1 : 1) * dy * 0.006 * st.mouseSens, -1.45, 1.45);
  }
  setTouchMelt(on: boolean) { this.melting = on; }
  touchJump() { this.actionsHeld.add("jump"); window.setTimeout(() => this.actionsHeld.delete("jump"), 180); }
  touchInteract() { if (this.overlay === "playing") this.interact(); }

  // ---------- interaction ----------
  private nearTerminal() {
    return this.pos.distanceTo(new THREE.Vector3(TERMINAL_POS.x, 0, TERMINAL_POS.z)) < 3.2;
  }
  private nearCrate() {
    return this.pos.distanceTo(new THREE.Vector3(CRATE_POS.x, 0, CRATE_POS.z)) < 3.0;
  }
  private nearSleeper() {
    // BUILD R30: the Sleeper circles the cathedral core; waking it
    // is offered anywhere in the chamber or on the gate causeway
    return this.pos.x > 16.5 &&
      (inSleeperChamber(this.pos.x, this.pos.y, this.pos.z) ||
        inGateTunnel(this.pos.x, this.pos.y, this.pos.z));
  }

  private interact() {
    const s = this.save;
    if (this.nearSleeper() && s.cavernsFound.includes(FINAL_CAVERN.id) && !s.ended) {
      this.beginWake();
      return;
    }
    if (this.nearCrate() && !s.crateOpened) {
      if (s.keys >= 2) {
        s.crateOpened = true;
        s.keys -= 2;
        s.funding += 5000;
        s.earned += 5000;
        s.charges += 3;
        audio.play("coin", 0.6);
        this.toast("Locked crate opened", "+$5,000 of expedition funds and +3 thermal charges. The previous crew left in a hurry.");
        this.checkAchievements();
        this.persist();
        this.emitHud();
      } else {
        this.toast("Locked crate", "It needs two brass keys. The previous expedition hid them in the caverns below. You have " + s.keys + ".");
      }
      return;
    }
    if (this.nearTerminal()) {
      audio.play("click", 0.4);
      this.openShop();
    }
  }

  // ---------- throwable thermal charges (BUILD R16) ----------
  private chargeThrowOrigin() {
    const look = this.lookDir();
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return this.eyePos().addScaledVector(right, 0.28).addScaledVector(look, 0.35)
      .add(new THREE.Vector3(0, -0.14, 0));
  }
  private chargeThrowVelocity() {
    return this.lookDir().multiplyScalar(10.5)
      .add(new THREE.Vector3(0, 1.6, 0))
      .addScaledVector(this.vel, 0.45);
  }
  /** True when a flying canister at p has hit ice, ground or bedrock. */
  private chargeCollides(p: THREE.Vector3): boolean {
    // BUILD R30 cathedral floor + shell
    if (inSleeperChamber(p.x, p.y, p.z)) {
      return p.y <= SLEEPER_CHAMBER.floorY + 0.05 ||
        chamberNorm(p.x, p.z) > 0.99;
    }
    if (p.y <= -41.15) return true; // bedrock floor
    const inZone = p.x > OX && p.x < OX + NX && p.z > OZ && p.z < OZ + NZ;
    if (inZone) return this.field.sample(p.x, p.y, p.z) > -0.04;
    return p.y <= 0.1; // station yard snow
  }
  /** Simulated arc for the aim preview, ending at the impact point. */
  private chargeAimPath(): { points: THREE.Vector3[]; impact: THREE.Vector3 | null } {
    const points: THREE.Vector3[] = [];
    const pos = this.chargeThrowOrigin();
    const vel = this.chargeThrowVelocity();
    const dt = 0.055;
    let impact: THREE.Vector3 | null = null;
    for (let i = 0; i < 30; i++) {
      points.push(pos.clone());
      vel.y -= 16 * dt;
      pos.addScaledVector(vel, dt);
      if (this.chargeCollides(pos)) { impact = pos.clone(); points.push(impact.clone()); break; }
    }
    return { points, impact };
  }
  beginChargeAim() {
    if (this.overlay !== "playing" || this.chargeAiming) return;
    if (this.save.charges <= 0) {
      this.toast("No thermal charges", "Buy one at the terminal for " + money(CHARGE_COST) + ". Hold Q to aim a throw, release to lob it.");
      return;
    }
    this.chargeAiming = true;
    this.melting = false;
    audio.play("click", 0.35);
    this.emitHud();
  }
  cancelChargeAim() {
    if (!this.chargeAiming) return;
    this.chargeAiming = false;
    this.emitHud();
  }
  throwCharge() {
    const s = this.save;
    this.chargeAiming = false;
    if (s.charges <= 0) { this.emitHud(); return; }
    s.charges--;
    s.chargesUsed++;
    this.thrownCharges.push({
      pos: this.chargeThrowOrigin(),
      vel: this.chargeThrowVelocity(),
      spin: 0,
      fuse: -1,
    });
    audio.play("click", 0.5, 0.7);
    this.persist();
    this.emitHud();
  }
  private detonateCharge(at: THREE.Vector3) {
    const s = this.save;
    const normal = this.field.normalAt(at.x, at.y + 0.15, at.z, new THREE.Vector3());
    this.scene.burst(at.x, at.y, at.z, 90, 7.5);
    this.scene.spawnCalving(at, normal, 14);
    audio.play("rumble", 0.85);
    audio.play("steamBurst", 0.6, 0.8);
    const tankWasFull = s.tankUnits >= this.tankMax();
    const raw = this.field.brush(at, 2.3, 9000, s.toolTier, 0, true);
    // R18: most blast water flashes to steam; only a fraction reaches
    // the tank, so charges crack ice instead of printing money.
    const result = { ...raw, litres: raw.litres * BLAST_WATER_FRAC, value: raw.value * BLAST_WATER_FRAC };
    this.creditMelt(result, at);
    this.poolLevel = Math.min(1, this.poolLevel + 0.5);
    if (tankWasFull && raw.litres > 1) {
      this.toast("Thermal charge detonated", "The blast melted " + fmt(raw.litres) +
        " L, but your tank was full, so the water ran off into the pit. Sell first, then blast.");
    }
    this.persist();
    this.emitHud();
  }
  private updateThrownCharges(dt: number) {
    for (let i = this.thrownCharges.length - 1; i >= 0; i--) {
      const c = this.thrownCharges[i] as (typeof this.thrownCharges)[number];
      if (c.fuse >= 0) {
        c.fuse -= dt;
        if (c.fuse <= 0) {
          this.thrownCharges.splice(i, 1);
          this.detonateCharge(c.pos);
        }
        continue;
      }
      // substep so a fast canister never tunnels through a wall
      const steps = Math.max(1, Math.ceil((c.vel.length() * dt) / 0.09));
      let stuck = false;
      for (let n = 0; n < steps; n++) {
        c.vel.y -= 16 * (dt / steps);
        c.pos.addScaledVector(c.vel, dt / steps);
        c.spin += (dt / steps) * 9;
        if (this.chargeCollides(c.pos)) { stuck = true; break; }
      }
      if (stuck) {
        c.fuse = 0.42; // sticks, blinks, then goes
        audio.play("click", 0.55, 1.6);
        window.setTimeout(() => audio.play("click", 0.55, 1.9), 180);
      } else if (c.pos.y < -44 || Math.abs(c.pos.x) > 60 || Math.abs(c.pos.z) > 60) {
        this.thrownCharges.splice(i, 1); // lost over the horizon
      }
    }
  }

  // ---------- aim raycast (sphere-traced against the smooth field) ----------
  private raycastIce(): void {
    const hit = this.field.raycast(this.eyePos(), this.lookDir(), REACH);
    this.hitPoint = hit?.point ?? null;
    this.hitNormal = hit?.normal ?? null;
    this.hitInZone = hit?.inZone ?? false;
  }

  private eyePos() {
    return new THREE.Vector3(this.pos.x, this.pos.y + EYE, this.pos.z);
  }
  private lookDir() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(
      -Math.sin(this.yaw) * cp,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cp,
    );
  }

  // ---------- melting ----------
  /** Convert removed ice volume into tank litres, finds and discoveries. */
  private creditMelt(result: BrushResult, at: THREE.Vector3) {
    const s = this.save;
    if (result.volume <= 0) return;
    s.cellsMelted += result.volume; // cubic metres
    const depthRow = Math.max(0, Math.min(NY - 1, Math.floor(-at.y)));
    if (result.deepestY > s.deepestY) s.deepestY = result.deepestY;
    const layer = layerOf(depthRow);
    const layerIndex = [0, 5, 11, 17, 22, 28, 35].findIndex((from, k, arr) =>
      depthRow >= from && (k === arr.length - 1 || depthRow < (arr[k + 1] as number)));
    if (!s.layersSeen.includes(layerIndex)) {
      s.layersSeen.push(layerIndex);
      this.cb.onBanner(layer.name + " — " + layer.banner);
      audio.play("chime", 0.45);
    }
    // meltwater into the carried tank, priced by the depth it came from
    const space = Math.max(0, this.tankMax() - s.tankUnits);
    const litres = Math.min(space, result.litres);
    if (result.litres > 0) {
      s.tankUnits += litres;
      s.tankValue += result.value * (litres / result.litres);
      if (layerIndex >= 0) s.tankGrades[layerIndex] = (s.tankGrades[layerIndex] ?? 0) + litres;
    }
    // specimens wash out of the slush, roughly one roll per cubic metre
    this.specimenAcc += result.volume * layer.specimenChance;
    if (this.specimenAcc >= 1) {
      this.specimenAcc -= 1;
      const value = Math.round(layer.specimen * (0.7 + Math.random() * 0.8));
      s.pickups.push({
        kind: "specimen", id: "sp" + Math.floor(s.cellsMelted * 10) + "-" + s.pickups.length,
        name: layer.name + " specimen", value,
        x: at.x, y: this.field.surfaceY(at.x, at.z) + 0.02, z: at.z,
      });
      this.scene.syncPickups(s.pickups);
    }
    this.checkFindExposure();
    // cavern breakthrough: the brush has eaten into the ellipsoid void
    for (const cav of CAVERNS) {
      if (s.cavernsFound.includes(cav.id)) continue;
      const c = cellCenter(cav.cx, cav.cy, cav.cz);
      const q = Math.hypot((at.x - c.x) / cav.rx, (at.y - c.y) / cav.ry, (at.z - c.z) / cav.rz);
      if (q < 1.5) this.discoverCavern(cav.id);
    }
    this.checkAchievements();
  }

  /** Relics appear only once melting has properly exposed them: air at
   *  the find and above it, not merely a thinned field nearby. Until
   *  then nothing shows, spins or can be collected through the ice. */
  private checkFindExposure() {
    const s = this.save;
    for (const f of FINDS) {
      if (s.journal.includes(f.id)) continue;
      if (s.pickups.some((pk) => pk.id === f.id)) continue;
      if (s.inventory.some((inv) => inv.relicId === f.id)) continue;
      const c = cellCenter(f.x, f.y, f.z);
      if (this.field.sample(c.x, c.y, c.z) < -0.02 && this.field.sample(c.x, c.y + 0.42, c.z) < 0.1) {
        s.pickups.push({
          kind: "relic", id: f.id, name: f.name, value: f.value,
          x: c.x, y: c.y, z: c.z,
        });
        this.scene.syncPickups(s.pickups);
        this.toast("Relic exposed: " + f.name, "It has melted out of the ice. Walk over it to collect. " + f.text);
        this.subtitle("[faint chime — " + f.name + " exposed in the ice]");
        audio.play("chime", 0.55);
      }
    }
  }

  private discoverCavern(id: string) {
    const s = this.save;
    if (s.cavernsFound.includes(id)) return;
    s.cavernsFound.push(id);
    const cav = CAVERNS.find((c) => c.id === id);
    if (!cav) return;
    const c = cellCenter(cav.cx, cav.cy, cav.cz);
    // pickups rest on the cavern floor (BUILD R17), spread around the
    // centre so log, cache and key read as separate finds
    const onFloor = (dx: number, dz: number) => ({
      x: c.x + dx,
      y: this.field.floorY(c.x + dx, c.z + dz, c.y) + 0.04,
      z: c.z + dz,
    });
    const contents: string[] = [];
    if (cav.loreId && !s.journal.includes(cav.loreId)) {
      const lore = LORE[cav.loreId];
      if (lore) {
        s.pickups.push({ kind: "lore", id: lore.id, name: lore.title, value: 0, ...onFloor(0, 0) });
        contents.push("an expedition log on the floor");
      }
    }
    if (cav.cache) {
      s.pickups.push({
        kind: "cache", id: cav.id + "-cache", name: "Supply cache",
        value: cav.cache.funding, ...onFloor(1.2, 0.8),
      });
      contents.push("a supply cache");
    }
    if (cav.key) {
      s.pickups.push({
        kind: "key", id: cav.id + "-key", name: "Brass key", value: 0,
        ...onFloor(-1.2, -0.8),
      });
      contents.push("a brass key glinting");
    }
    if (cav.bonus) {
      s.pickups.push({
        kind: "relic", id: cav.id + "-bonus", name: cav.bonus.name,
        value: cav.bonus.value, ...onFloor(1.5, -1.0),
      });
      contents.push("a " + cav.bonus.name.toLowerCase() + " on a plinth");
    }
    // BUILD R26 branch payoff: a named relic on the alcove deck at
    // the end of the signposted side tunnel
    const branch = BRANCH_GEOMETRY.find((g) => g.cav.id === cav.id);
    if (branch && !s.journal.includes(cav.id + "-branch")) {
      s.pickups.push({
        kind: "relic", id: cav.id + "-branch", name: branch.branch.payoff.name,
        value: branch.branch.payoff.value,
        x: branch.alcove.x, y: branch.topY + 0.04, z: branch.alcove.z,
      });
      contents.push("a signposted side tunnel (" + branch.branch.name + ")");
    }
    this.scene.syncPickups(s.pickups);
    audio.play("rumble", 0.55);
    this.subtitle(id === FINAL_CAVERN.id
      ? "[warm air, slow breathing — the Sleeper's chamber]"
      : "[ice groans — a hidden cavern opens]");
    this.toast(id === FINAL_CAVERN.id ? "The Sleeper's chamber" : "Hidden cavern " + s.cavernsFound.length + "/" + CAVERNS.length,
      id === FINAL_CAVERN.id
        ? "Warm air rolls out of the dark. East, a timber gate opens into a chamber far bigger than the ice above it. Something vast is circling in there." +
          (contents.length ? " On the floor: " + contents.join(", ") + "." : "")
        : "Warm air rolls out of the ice. This space was already here." +
          (contents.length ? " Inside: " + contents.join(", ") + ". Walk over finds to collect them." : ""));
    this.checkAchievements();
  }

  private collectPickups() {
    const s = this.save;
    let changed = false;
    for (let n = s.pickups.length - 1; n >= 0; n--) {
      const p = s.pickups[n] as PickupSave;
      const d = Math.hypot(p.x - this.pos.x, p.y - (this.pos.y + 0.9), p.z - this.pos.z);
      if (d > 1.5) continue;
      if (this.field.sample(p.x, p.y + 0.18, p.z) > 0.1) continue; // still embedded
      if (p.kind === "specimen" || p.kind === "relic") {
        if (s.inventory.length >= this.invMax()) {
          if (Math.random() < 0.02) this.toast("Pouch full", "Your finds pouch is full. Sell at the terminal or upgrade it.");
          continue;
        }
        s.inventory.push({ name: p.name, value: p.value, relicId: p.kind === "relic" ? p.id : undefined });
        if (p.kind === "relic") {
          if (!s.journal.includes(p.id)) s.journal.push(p.id);
          const bonus = CAVERNS.find((c) => c.id + "-bonus" === p.id)?.bonus ??
            CAVERN_BRANCHES.find((b) => b.cavId + "-branch" === p.id)?.payoff;
          this.toast("Collected: " + p.name,
            (bonus ? bonus.text + " " : "") + "Worth " + money(p.value) + " at the terminal.");
          if (bonus) this.subtitle("[chime — " + p.name + " collected]");
          audio.play("chime", 0.55);
        } else {
          audio.play("coin", 0.3);
        }
      } else if (p.kind === "lore") {
        if (!s.journal.includes(p.id)) s.journal.push(p.id);
        const lore = LORE[p.id];
        if (lore) { this.toast(lore.title, lore.text); this.subtitle(lore.title + ": " + lore.text); }
        audio.play("chime", 0.45);
      } else if (p.kind === "cache") {
        const cav = CAVERNS.find((c) => c.id + "-cache" === p.id);
        s.funding += p.value;
        s.earned += p.value;
        if (cav?.cache) s.charges += cav.cache.charges;
        this.toast("Cache found", cav?.cache?.label ?? ("+" + money(p.value)));
        audio.play("coin", 0.55);
      } else if (p.kind === "key") {
        s.keys++;
        this.toast("Brass key", s.keys >= 2 && !s.crateOpened
          ? "Both brass keys. Return to the station and open the locked crate by the terminal (E): +$5,000 and +3 thermal charges."
          : "One of two keys for the locked crate at the station. The other is hidden in a deeper cavern.");
        audio.play("chime", 0.55);
      }
      s.pickups.splice(n, 1);
      changed = true;
    }
    if (changed) {
      this.scene.syncPickups(s.pickups);
      this.checkAchievements();
      this.persist();
      this.emitHud();
    }
  }

  private checkAchievements() {
    if (this.godMode) return; // no fake unlocks in a god session
    const s = this.save;
    const pct = s.cellsMelted / TOTAL_CELLS;
    const tests: Record<string, boolean> = {
      a_deposit: s.deposits >= 1,
      a_100: s.cellsMelted >= 100,
      a_cavern: s.cavernsFound.length >= 1,
      a_cavern_all: s.cavernsFound.length >= CAVERNS.length,
      a_relic: s.journal.some((j) => j.startsWith("f")),
      a_relic10: s.journal.filter((j) => j.startsWith("f")).length >= 10,
      a_crate: s.crateOpened,
      a_deep: s.deepestY >= 22,
      a_heaters: s.heaters >= 10,
      a_orbital: s.toolTier >= 5,
      a_wake: s.ended,
      a_25: pct >= 0.25,
    };
    for (const [id, ok] of Object.entries(tests)) {
      if (ok && !s.achievements.includes(id)) {
        s.achievements.push(id);
        steam.unlockAchievement(id);
        this.toast("Achievement unlocked", id.replace("a_", "").replace(/_/g, " "));
        audio.play("chime", 0.5);
      }
    }
  }

  // ---------- collision: capsule against props and the smooth field ----------
  /**
   * One prop collider vs the player circle (BUILD R11). Returns true
   * when the player is standing on it. Side contact pushes out along
   * the surface normal and cancels only the into-surface velocity, so
   * the player slides around crates/tank/terminal instead of sticking
   * or tunnelling. Landing (feet were above the top last substep)
   * sets the player on top; hut steps/deck also step up by walking.
   */
  private resolvePropCollider(c: PropCollider, prevY: number): boolean {
    const p = this.pos;
    if (c.kind !== "tank") {
      if (c.minTier !== undefined && this.save.toolTier < c.minTier) return false;
      if (c.minHeaters !== undefined && this.save.heaters < c.minHeaters) return false;
    }
    // BUILD R26 broadphase: ~150 cavern platform colliders joined the
    // list, so reject anything the capsule cannot touch this substep
    // before the exact solve. Feet above the top (+ margin) can only
    // interact by landing, which needs p.y <= top + 0.02; a body fully
    // below the bottom can only interact via a swept landing from
    // above (prevY >= top - 0.32) or a head bump (prevY + HEIGHT
    // near bottom), so keep those two cases.
    {
      const top = c.kind === "tank" ? c.cy + c.radius : c.top;
      if (p.y > top + 0.05) return false;
      if (p.y + HEIGHT <= c.bottom && prevY < top - 0.32 &&
        prevY + HEIGHT > c.bottom + 0.06) return false;
      if (c.kind === "box") {
        if (p.x < c.minX - HALF || p.x > c.maxX + HALF ||
          p.z < c.minZ - HALF || p.z > c.maxZ + HALF) return false;
      } else if (c.kind === "obb") {
        const reach = Math.hypot(c.halfX, c.halfZ) + HALF;
        if (Math.abs(p.x - c.cx) > reach || Math.abs(p.z - c.cz) > reach) return false;
      } else if (c.kind === "tank") {
        if (Math.abs(p.x - c.cx) > c.halfLength + HALF ||
          Math.abs(p.z - c.cz) > c.radius + HALF) return false;
      }
    }
    // horizontal overlap, penetration depth and outward normal
    let pen = 0, nx = 0, nz = 0, top = 0, bottom = 0;
    if (c.kind === "cylinder") {
      const dx = p.x - c.cx, dz = p.z - c.cz;
      const dist = Math.hypot(dx, dz);
      const reach = c.radius + HALF;
      if (dist >= reach) return false;
      pen = reach - dist;
      nx = dist > 0.0001 ? dx / dist : 1;
      nz = dist > 0.0001 ? dz / dist : 0;
      top = c.top; bottom = c.bottom;
    } else {
      // box / obb / tank footprint, solved in the collider's local frame
      let cx = 0, cz = 0, halfX = 0, halfZ = 0, rotY = 0;
      if (c.kind === "box") {
        cx = (c.minX + c.maxX) / 2; cz = (c.minZ + c.maxZ) / 2;
        halfX = (c.maxX - c.minX) / 2; halfZ = (c.maxZ - c.minZ) / 2;
        top = c.top; bottom = c.bottom;
      } else if (c.kind === "obb") {
        cx = c.cx; cz = c.cz; halfX = c.halfX; halfZ = c.halfZ; rotY = c.rotY;
        top = c.top; bottom = c.bottom;
      } else {
        cx = c.cx; cz = c.cz; halfX = c.halfLength; halfZ = c.radius;
        const dzc = Math.min(Math.abs(p.z - c.cz), c.radius);
        top = c.cy + Math.sqrt(Math.max(c.radius * c.radius - dzc * dzc, 0));
        bottom = c.bottom;
      }
      const cos = Math.cos(rotY), sin = Math.sin(rotY);
      const dx = p.x - cx, dz = p.z - cz;
      const lx = cos * dx - sin * dz;
      const lz = sin * dx + cos * dz;
      const qx = clamp(lx, -halfX, halfX);
      const qz = clamp(lz, -halfZ, halfZ);
      let nlx = 0, nlz = 0;
      if (qx === lx && qz === lz) {
        // centre inside the footprint: exit through the nearest face
        const px = halfX - Math.abs(lx) + HALF;
        const pz = halfZ - Math.abs(lz) + HALF;
        if (px < pz) { pen = px; nlx = lx >= 0 ? 1 : -1; }
        else { pen = pz; nlz = lz >= 0 ? 1 : -1; }
      } else {
        const ddx = lx - qx, ddz = lz - qz;
        const dist = Math.hypot(ddx, ddz);
        if (dist >= HALF) return false;
        pen = HALF - dist;
        nlx = ddx / dist; nlz = ddz / dist;
      }
      nx = cos * nlx + sin * nlz;
      nz = -sin * nlx + cos * nlz;
    }
    const stepUp = c.kind !== "tank" && c.stepUp === true;
    // Landing on top (jump / jetpack / walking off a higher surface).
    // BUILD R26 swept top: feet that crossed the top plane this
    // substep (prevY >= top, now at/below it) land no matter how far
    // below they travelled, so a terminal-velocity fall can never
    // tunnel through a thin platform (cavern planks are 0.07 thick)
    // even if a long frame eats the substep budget. The shallower
    // window still catches stepping off a higher adjacent surface
    // with feet already slightly below the top.
    if (this.vel.y <= 0.6 && prevY >= top - 0.32 && p.y <= top + 0.02 &&
      (p.y > top - 0.85 || prevY >= top)) {
      p.y = top;
      if (this.vel.y < 0) this.vel.y = 0;
      if (c.kind === "tank") {
        const dzc = clamp(p.z - c.cz, -c.radius, c.radius);
        this.groundNormal.set(0, Math.sqrt(Math.max(c.radius * c.radius - dzc * dzc, 0)) / c.radius, dzc / c.radius);
      } else {
        this.groundNormal.set(0, 1, 0);
      }
      return true;
    }
    // Walking up the hut steps / onto the deck / onto a cavern
    // walkway from the ice beside it. BUILD R26: 0.75 (was 0.46) —
    // measured in playtest, the Sleeper chamber deck sits 0.66 above
    // where the capsule settles on the ellipsoid ice beside it, so
    // anything less leaves an invisible shin wall there; hut steps
    // rise 0.35 each and the deck is 1.51 from the yard, unaffected.
    if (stepUp && this.vel.y <= 1.2 && top - p.y <= 0.75 && top >= p.y - 0.05) {
      p.y = top;
      if (this.vel.y < 0) this.vel.y = 0;
      this.groundNormal.set(0, 1, 0);
      return true;
    }
    // head bump under a deck / bought lamp
    if (this.vel.y > 0 && prevY + HEIGHT <= bottom + 0.06 && p.y + HEIGHT > bottom) {
      p.y = bottom - HEIGHT;
      this.vel.y = 0;
      return false;
    }
    // side contact: only while the body vertically overlaps the prop
    if (p.y >= top - 0.08 || p.y + HEIGHT <= bottom) return false;
    p.x += nx * pen;
    p.z += nz * pen;
    const vn = this.vel.x * nx + this.vel.z * nz;
    if (vn < 0) {
      this.vel.x -= vn * nx;
      this.vel.z -= vn * nz;
    }
    return false;
  }

  /** Push the player capsule out of the ice, props and ground. Walking
   *  into a sloped wall lifts you up it; steep ice sheds you downhill. */
  private resolveCollisions(prevY: number) {
    const p = this.pos;
    // BUILD R30: deep east of the square is the Sleeper cathedral,
    // outside every yard bound; it gets analytic floor + shell
    // collision instead (pillars/gate/decks are prop colliders)
    const inChamber = p.y < -28 && p.x > 13.5;
    if (!inChamber) {
      // yard bounds
      p.x = clamp(p.x, -18.4, 19.4);
      p.z = clamp(p.z, -12.4, 12.4);
    }
    if (p.y < -NY + 0.15) { p.y = -NY + 0.15; this.vel.y = Math.max(this.vel.y, 0); }
    let contactGround = false;
    if (inChamber) {
      const ch = SLEEPER_CHAMBER;
      // floor (the shell floor disc; decks sit 0.2 above it)
      if (p.y < ch.floorY) {
        p.y = ch.floorY;
        if (this.vel.y < 0) this.vel.y = 0;
        contactGround = true;
        this.groundNormal.set(0, 1, 0);
      }
      // shell wall: keep the capsule inside the ellipse, except in
      // the gate tunnel corridor where the way back west stays open
      const norm = chamberNorm(p.x, p.z);
      const inCorridor = Math.abs(p.z - ch.cz) < 1.45 && p.x < ch.cx - 15;
      if (norm > 0.965 && !inCorridor && p.x > 16.8) {
        const scale = 0.965 / norm;
        p.x = ch.cx + (p.x - ch.cx) * scale;
        p.z = ch.cz + (p.z - ch.cz) * scale;
      }
      // dome ceiling (jetpack): shell height over the ellipse
      const ceilY = ch.floorY + 22.4 * Math.sqrt(Math.max(0, 1 - norm * norm)) - 0.4;
      if (p.y + HEIGHT > ceilY && norm < 1) {
        p.y = Math.max(ch.floorY, ceilY - HEIGHT);
        if (this.vel.y > 0) this.vel.y = 0;
      }
    }
    for (let iter = 0; iter < 3; iter++) {
      // station props: every solid yard object (BUILD R11)
      for (const c of PROP_COLLIDERS) {
        if (this.resolvePropCollider(c, prevY)) contactGround = true;
      }
      // snowfield ground outside the melt block
      const inZone = p.x > OX - 0.05 && p.x < OX + NX + 0.05 && p.z > OZ - 0.05 && p.z < OZ + NZ + 0.05;
      if (!inZone && !inChamber && p.y < 0) {
        p.y = 0;
        contactGround = true;
        this.groundNormal.set(0, 1, 0);
      }
      // ice capsule: three spheres up the body, pushed along the
      // field gradient (outward normal) by the penetration depth
      if (p.x > OX - 1 && p.x < OX + NX + 1 && p.z > OZ - 1 && p.z < OZ + NZ + 1 && p.y < 1.2) {
        const spheres: [number, number][] = [[0.34, 0.34], [0.92, 0.36], [1.46, 0.33]];
        for (const [h, r] of spheres) {
          const v = this.field.sample(p.x, p.y + h, p.z);
          const pen = v + r;
          if (pen <= 0) continue;
          const n = this.field.normalAt(p.x, p.y + h, p.z, new THREE.Vector3());
          // step assist: a low lip of ice underfoot is climbed, not a wall
          if (h < 0.5 && n.y < 0.42 && this.grounded && pen < 0.42) {
            p.y += pen * 0.85;
            contactGround = true;
            continue;
          }
          const push = Math.min(pen, 0.55);
          p.addScaledVector(n, push * 0.92);
          const vn = this.vel.dot(n);
          if (vn < 0) this.vel.addScaledVector(n, -vn);
          if (n.y > 0.42) {
            contactGround = true;
            this.groundNormal.copy(n);
          }
        }
      }
    }
    // grounded: contact this resolve, or ice/ground just underfoot
    const under = this.field.sample(p.x, p.y + 0.12, p.z);
    const inZone = p.x > OX - 0.05 && p.x < OX + NX + 0.05 && p.z > OZ - 0.05 && p.z < OZ + NZ + 0.05;
    this.grounded = contactGround ||
      (inChamber ? p.y <= SLEEPER_CHAMBER.deckY + 0.03
        : under > -0.2 || (!inZone && p.y <= 0.001));
    if (this.grounded && under > -0.2 && inZone && !inChamber) {
      this.field.normalAt(p.x, p.y + 0.12, p.z, this.groundNormal);
    }
    if (this.grounded && this.vel.y < 0) this.vel.y = 0;
  }

  // ---------- main loop ----------
  private loop(now: number) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const frameStart = performance.now();
    try {
      this.step(now);
    } catch (err) {
      console.error(err);
    }
    const ms = performance.now() - frameStart;
    this.frameMsAvg = this.frameMsAvg * 0.95 + ms * 0.05;
  }

  private step(now: number) {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.pollGamepad(dt);
    const s = this.save;
    const playing = this.overlay === "playing";

    if (playing) {
      s.playSec += dt;
      if (this.godMode) {
        // infinite battery / funding / charges; tank empties itself
        // before it can ever read full
        s.battery = this.batteryMax();
        s.funding = Math.max(s.funding, 999_999);
        s.charges = Math.max(s.charges, 99);
        if (s.tankUnits > this.tankMax() * 0.9) { s.tankUnits = 0; s.tankValue = 0; s.tankGrades = s.tankGrades.map(() => 0); }
        if (this.godMapOpen) {
          this.godMapAcc += dt;
          if (this.godMapAcc > 2) { this.godMapAcc = 0; this.refreshGodMap(); }
        }
      }
      if (this.wakeT >= 0) this.updateWake(dt);
      else this.updateMovement(dt);
      this.updateOnboarding();
      this.updateContracts(dt);
      this.raycastIce();
      this.updateThrownCharges(dt);
      if (this.wakeT < 0) this.updateMelting(dt, now);
      this.collectPickups();
      // cavern discovery by entering (chamber ellipsoid, or BUILD
      // R26 branch tunnel/alcove if the player melts in that way)
      for (const cav of CAVERNS) {
        if (s.cavernsFound.includes(cav.id)) continue;
        const c = cellCenter(cav.cx, cav.cy, cav.cz);
        const d = ((this.pos.x - c.x) / cav.rx) ** 2 +
          ((this.pos.y + 0.9 - c.y) / cav.ry) ** 2 + ((this.pos.z - c.z) / cav.rz) ** 2;
        if (d <= 1.35) { this.discoverCavern(cav.id); continue; }
        const g = BRANCH_GEOMETRY.find((b) => b.cav.id === cav.id);
        if (g && Math.abs(this.pos.y + 0.9 - g.centreY) < 1.6) {
          const seg = (a: { x: number; z: number }, b: { x: number; z: number }) => {
            const vx = b.x - a.x, vz = b.z - a.z;
            const t = Math.max(0, Math.min(1,
              ((this.pos.x - a.x) * vx + (this.pos.z - a.z) * vz) / (vx * vx + vz * vz || 1)));
            return Math.hypot(this.pos.x - (a.x + vx * t), this.pos.z - (a.z + vz * t));
          };
          if (seg(g.start, g.corner) < 1.5 || seg(g.corner, g.alcove) < 1.5 ||
            Math.hypot(this.pos.x - g.alcove.x, this.pos.z - g.alcove.z) < 1.8) {
            this.discoverCavern(cav.id);
          }
        }
      }
      // BUILD R30: reaching the cathedral discovers the final
      // cavern even if the antechamber check was skirted
      if (!s.cavernsFound.includes(FINAL_CAVERN.id) &&
          inSleeperChamber(this.pos.x, this.pos.y, this.pos.z)) {
        this.discoverCavern(FINAL_CAVERN.id);
      }
      // passive income + pipeline auto-sell
      if (s.heaters > 0) {
        const gain = s.heaters * heaterRate(s.toolTier) * dt * this.prestigeMult();
        s.funding += gain;
        s.earned += gain;
      }
      if (s.pipeline && s.tankUnits > 0) {
        const sellLitres = Math.min(s.tankUnits, dt * PIPELINE_RATE);
        const frac = sellLitres / s.tankUnits;
        const value = s.tankValue * frac * this.prestigeMult() * this.purificationMult();
        s.funding += value;
        s.earned += value;
        s.tankValue -= s.tankValue * frac;
        s.tankUnits -= sellLitres;
        const gradesSold = s.tankGrades.map((g) => g * frac);
        s.tankGrades = s.tankGrades.map((g) => g * (1 - frac));
        this.deliverContracts(gradesSold);
        s.battery = Math.min(this.batteryMax(), s.battery + dt * 2.2);
      }
      // prompt
      const nearFind = s.pickups.find((pk) =>
        Math.hypot(pk.x - this.pos.x, pk.y - (this.pos.y + 0.9), pk.z - this.pos.z) < 3.4 &&
        this.field.sample(pk.x, pk.y + 0.18, pk.z) < 0.1);
      this.prompt =
        this.wakeT >= 0 ? "The Sleeper is waking..."
        : this.chargeAiming
          ? "Release " + this.actionLabel("charge") + " to throw" +
            (this.inputMode === "gamepad" ? "" : " · right-click to lower the charge")
          : this.nearSleeper() && s.cavernsFound.includes(FINAL_CAVERN.id) && !s.ended
          ? this.actionLabel("interact") + " — Wake the Sleeper"
          : this.nearCrate() && !s.crateOpened
            ? this.actionLabel("interact") + " — Locked crate (" + s.keys + "/2 keys)"
            : this.nearTerminal()
              ? this.actionLabel("interact") + " — Terminal: sell water & finds, upgrade"
              : nearFind
                ? "Walk over the " + nearFind.name + " to collect it"
                : null;
      // sonar targets refresh (cheap, 2x/sec)
      this.sonarAcc += dt;
      if (s.sonar && this.sonarAcc > 0.5) {
        this.sonarAcc = 0;
        this.sonarTargets = [];
        for (const f of FINDS) {
          if (s.journal.includes(f.id)) continue;
          const c = cellCenter(f.x, f.y, f.z);
          if (this.field.sample(c.x, c.y, c.z) < -0.02) continue;
          this.sonarTargets.push(new THREE.Vector3(c.x, c.y, c.z));
        }
        for (const cav of CAVERNS) {
          if (s.cavernsFound.includes(cav.id)) continue;
          const c = cellCenter(cav.cx, cav.cy, cav.cz);
          this.sonarTargets.push(new THREE.Vector3(c.x, c.y, c.z));
        }
      }
      // audio: one gust system drives wind, flags, steam and snow alike
      const wx = weatherAt(now / 1000);
      const depthFrac = Math.min(1, Math.max(0, -this.pos.y / 26));
      audio.setLoop("wind", true,
        (0.34 + wx.gust * 0.62 + this.blizzardNow * 0.55) * (1 - depthFrac * 0.82),
        0.82 + wx.gust * 0.45 + this.blizzardNow * 0.3);
      const canMelt = (this.melting || this.padMelt || this.act("melt")) && this.hitInZone && s.battery > 0 && s.tankUnits < this.tankMax();
      // tool voice: steam hiss + generator-loop hum pitched per tier
      audio.setLoop("steam", canMelt, 0.85, 0.75 + s.toolTier * 0.16);
      audio.setLoop("toolhum", canMelt, 0.34 + s.toolTier * 0.03, 0.7 + s.toolTier * 0.22);
      const heartNear = clamp((-this.pos.y - 24) / 14, 0, 1);
      if (heartNear > 0.25 && !this.heartbeatSubtitled && !s.ended) {
        this.heartbeatSubtitled = true;
        this.subtitle("[a slow heartbeat through the bedrock]");
      }
      if (this.pos.y > -10) this.heartbeatSubtitled = false;
      audio.setLoop("heartbeat", (this.pos.y < -24 && !s.ended) || this.wakeT >= 0,
        this.wakeT >= 0 ? 0.55 + this.wakeT * 0.4 : 0.22 + heartNear * 0.5,
        this.wakeT >= 0 ? 1.15 + this.wakeT * 0.55 : 0.85 + heartNear * 0.35);
      // station generator hum, fading with distance from the yard unit
      const genDist = Math.hypot(this.pos.x + 4.6, this.pos.z - 5.6);
      audio.setLoop("generator", genDist < 26 && this.pos.y > -6,
        Math.max(0, 0.42 * (1 - genDist / 26)), 1);
      // Drift Catcher Melters at work: occasional drip/sizzle from the
      // nearest unit, panned and faded with distance, busier in gusts
      this.melterSizzleAt -= dt * (0.6 + wx.gust);
      if (this.melterSizzleAt <= 0) {
        this.melterSizzleAt = 2.4 + Math.random() * 3.6;
        if (s.heaters > 0 && this.pos.y > -4) {
          let best: { x: number; z: number } | null = null;
          let bestDist = Infinity;
          for (let i = 0; i < Math.min(s.heaters, HEATER_POSITIONS.length); i++) {
            const p = HEATER_POSITIONS[i] as { x: number; z: number };
            const d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
            if (d < bestDist) { bestDist = d; best = p; }
          }
          if (best && bestDist < 22) {
            const dx = (best.x - this.pos.x) / Math.max(bestDist, 0.001);
            const dz = (best.z - this.pos.z) / Math.max(bestDist, 0.001);
            const pan = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
            const gain = 0.34 * Math.max(0, 1 - bestDist / 22);
            if (Math.random() < 0.45) audio.play("steamBurst", gain * 0.8, 0.25, pan, 3200);
            else audio.play("drip", gain, 0.3, pan, 3800);
          }
        }
      }
      // snow-crunch footsteps tied to ground speed
      const groundSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && groundSpeed > 0.8) {
        this.stepAcc += groundSpeed * dt;
        const stride = this.act("sprint") ? 2.6 : 2.05;
        if (this.stepAcc > stride) {
          this.stepAcc = 0;
          audio.play("step", this.pos.y < -2 ? 0.55 : 0.95, 0.14,
            (Math.random() - 0.5) * 0.24, this.pos.y < -2 ? 900 : 0);
        }
      } else {
        this.stepAcc = Math.min(this.stepAcc, 1.4);
      }
      // flag cloth flap when a gust hits near the melt-zone flags
      this.flapAcc += dt;
      if (wx.gust > 0.62 && this.flapAcc > 0.34 && this.pos.y > -4) {
        this.flapAcc = 0;
        if (Math.random() < wx.gust) {
          audio.play("click", 0.05 + wx.gust * 0.09, 0.5, (Math.random() - 0.5) * 1.2, 2400);
        }
      }
      // R23 iceberg calving: visual chunks + splash, spatial sound
      this.calvingAt -= dt;
      if (this.calvingAt <= 0) {
        this.calvingAt = 45 + Math.random() * 80;
        this.triggerCalvingEvent();
      }
      // ice settling and cracking around you, surface and deep
      this.settleAt -= dt;
      if (this.settleAt <= 0) {
        this.settleAt = 9 + Math.random() * 20;
        audio.play("crack", 0.1 + Math.random() * 0.14, 0.35,
          Math.random() * 1.4 - 0.7, this.pos.y < -8 ? 1600 : 0);
      }
      // meltwater pool in the pit bottom: fills while melting, drains
      // to the tank when you stop
      this.poolAcc += dt;
      if (this.poolAcc > 0.5) {
        this.poolAcc = 0;
        this.poolPoint = this.field.lowestPoint();
      }
      if (!canMelt) this.poolLevel = Math.max(0, this.poolLevel - dt * 0.05);
      this.wetAcc += dt;
      if (this.wetAcc > 4) {
        this.wetAcc = 0;
        this.field.decayWet(0.7);
      }
      this.hudAcc += dt;
      if (this.hudAcc > 0.12) { this.hudAcc = 0; this.emitHud(); }
      this.saveAcc += dt;
      if (this.saveAcc > 5) { this.saveAcc = 0; this.persist(); }
    } else {
      audio.setLoop("steam", false, 0);
      audio.setLoop("toolhum", false, 0);
      audio.setLoop("heartbeat", false, 0);
      const wxIdle = weatherAt(now / 1000);
      audio.setLoop("wind", true, 0.34 + wxIdle.gust * 0.5, 0.82 + wxIdle.gust * 0.45);
    }

    const events = this.eventIntensities(dt, playing);
    this.blizzardNow = events.blizzard;
    const eye = this.eyePos();
    const aim = this.chargeAiming ? this.chargeAimPath() : { points: [], impact: null };
    const frame: FrameState = {
      eye,
      yaw: this.yaw,
      pitch: this.pitch,
      melting: playing && (this.melting || this.padMelt || this.act("melt")) && this.hitInZone && s.battery > 0 && s.tankUnits < this.tankMax(),
      hitPoint: playing ? this.hitPoint : null,
      hitNormal: playing ? this.hitNormal : null,
      radiusCells: this.radius(),
      toolTier: s.toolTier,
      heaters: s.heaters,
      tankFrac: s.tankUnits / this.tankMax(),
      lampIntensity: LAMP_LEVELS[s.lampLvl] as number,
      sonar: s.sonar,
      sonarTargets: this.sonarTargets,
      ended: s.ended,
      wakeT: this.wakeT,
      time: now / 1000,
      depthY: Math.max(0, -this.pos.y),
      sprinting: this.act("sprint"),
      grounded: this.grounded,
      poolPoint: this.poolPoint && this.poolPoint.y < -0.9 && this.poolLevel > 0.03
        ? this.poolPoint : null,
      poolLevel: this.poolLevel,
      groundYAt: (x: number, z: number) => this.field.surfaceY(x, z),
      blizzard: events.blizzard,
      aurora: events.aurora,
      chargeAiming: this.chargeAiming,
      chargeAimPoints: aim.points,
      chargeImpact: aim.impact,
      thrownCharges: this.thrownCharges.map((c) => ({ pos: c.pos, spin: c.spin, fuse: c.fuse })),
    };
    const moving = playing && (this.act("forward") || this.act("left") || this.act("back") || this.act("right") ||
      Math.abs(this.touchMove.x) > 0.1 || Math.abs(this.touchMove.y) > 0.1 ||
      Math.abs(this.padMove.x) > 0.1 || Math.abs(this.padMove.y) > 0.1);
    this.scene.updateIce(this.hitPoint ?? eye);
    this.scene.render(frame, dt, moving && this.grounded);
  }

  private updateMovement(dt: number) {
    const s = this.save;
    if (this.harnessFreeze) {
      this.vel.set(0, 0, 0);
      this.grounded = true;
      this.lifting = false;
      return;
    }
    if (this.godMode && this.godFly) {
      // fly / no-clip: W follows the look direction, Space/C vertical
      const speed = this.act("sprint") || this.keys.has("shift") ? 26 : 10;
      let fwd = 0, strafe = 0, up = 0;
      if (this.act("forward") || this.keys.has("arrowup")) fwd += 1;
      if (this.act("back") || this.keys.has("arrowdown")) fwd -= 1;
      if (this.act("left") || this.keys.has("arrowleft")) strafe -= 1;
      if (this.act("right") || this.keys.has("arrowright")) strafe += 1;
      if (this.act("jump") || this.keys.has("pageup")) up += 1;
      if (this.keys.has("c") || this.keys.has("control") || this.keys.has("pagedown")) up -= 1;
      fwd += -this.touchMove.y - this.padMove.y;
      strafe += this.touchMove.x + this.padMove.x;
      const look = this.lookDir();
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const desired = new THREE.Vector3(
        (look.x * fwd + cos * strafe) * speed,
        (look.y * fwd + up) * speed,
        (look.z * fwd - sin * strafe) * speed,
      );
      const blend = 1 - Math.exp(-8 * dt);
      this.vel.lerp(desired, blend);
      this.pos.addScaledVector(this.vel, dt);
      this.pos.x = clamp(this.pos.x, -32, 62); // R31 cathedral east wall
      this.pos.y = clamp(this.pos.y, -44, 32);
      this.pos.z = clamp(this.pos.z, -36, 36);
      this.grounded = false;
      this.lifting = up > 0;
      return;
    }
    const sprint = this.act("sprint") || this.keys.has("shift");
    const speed = sprint ? SPRINT : WALK;
    let fwd = 0, strafe = 0;
    if (this.act("forward") || this.keys.has("arrowup")) fwd += 1;
    if (this.act("back") || this.keys.has("arrowdown")) fwd -= 1;
    if (this.act("left") || this.keys.has("arrowleft")) strafe -= 1;
    if (this.act("right") || this.keys.has("arrowright")) strafe += 1;
    fwd += -this.touchMove.y - this.padMove.y;
    strafe += this.touchMove.x + this.padMove.x;
    const len = Math.hypot(fwd, strafe);
    if (len > 1) { fwd /= len; strafe /= len; }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const targetVx = (-sin * fwd + cos * strafe) * speed;
    const targetVz = (-cos * fwd - sin * strafe) * speed;
    // acceleration + friction: weighty starts, snow-slide stops, air drift;
    // steep wet ice gives almost no grip, so you slide into the bowl
    const steep = this.grounded && this.groundNormal.y < 0.62;
    const grip = this.grounded ? (steep ? 1.6 : len > 0.05 ? 9.5 : 7.5) : 2.2;
    const blend = 1 - Math.exp(-grip * dt);
    this.vel.x += (targetVx - this.vel.x) * blend;
    this.vel.z += (targetVz - this.vel.z) * blend;
    if (steep) {
      // gravity component along the slope
      const n = this.groundNormal;
      const gDotN = -GRAVITY * n.y;
      this.vel.x += (0 - n.x * gDotN) * dt * 0.5;
      this.vel.z += (0 - n.z * gDotN) * dt * 0.5;
    }
    // vertical: gravity, jump, thermal lift
    const liftSpeed = LIFT_LEVELS[s.liftLvl] as number;
    this.lifting = false;
    if (this.act("jump")) {
      if (this.grounded) {
        this.vel.y = 7.6;
        this.grounded = false;
      } else if (liftSpeed > 0 && s.battery > 0) {
        this.lifting = true;
        this.vel.y = Math.min(this.vel.y + 30 * dt, liftSpeed);
        s.battery = Math.max(0, s.battery - dt * (s.liftLvl >= 2 ? 1.2 : 2));
      }
    }
    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -26) this.vel.y = -26;
    const wasGrounded = this.grounded;
    const fallSpeed = this.vel.y;
    // substep so fast falls / sprints never tunnel through a prop:
    // at most ~7 cm of travel per collision resolve
    const travel = Math.hypot(this.vel.x, this.vel.y, this.vel.z) * dt;
    const steps = Math.min(10, Math.max(2, Math.ceil(travel / 0.07)));
    for (let step = 0; step < steps; step++) {
      const prevY = this.pos.y;
      this.pos.addScaledVector(this.vel, dt / steps);
      this.resolveCollisions(prevY);
    }
    if (!wasGrounded && this.grounded && fallSpeed < -9) audio.play("crack", 0.25);
  }

  private updateMelting(dt: number, now: number) {
    const s = this.save;
    const tankFull = s.tankUnits >= this.tankMax();
    const canMelt = (this.melting || this.padMelt || this.act("melt")) && this.hitInZone &&
      this.hitPoint !== null && s.battery > 0 && !tankFull && !this.chargeAiming;
    if (!canMelt) {
      if (!this.melting) {
        s.battery = Math.min(this.batteryMax(), s.battery + dt * (s.pipeline ? 2.2 : 0.5));
      }
      return;
    }
    s.battery = Math.max(0, s.battery - dt * batteryDrain(s.toolTier));
    const hit = this.hitPoint as THREE.Vector3;
    // Continuous brush: surface recession at the aim point is
    // dps * 0.5 / layer hardness metres per second, soft falloff across
    // a heat disc wider than the melt radius, slump skirt beyond.
    // Volume removed becomes litres.
    const power = this.tool().dps * 0.5 * dt;
    const result = this.field.brush(hit, this.radius(), power, s.toolTier, dt, false, this.hitNormal);
    this.creditMelt(result, hit);
    this.poolLevel = Math.min(1, this.poolLevel + dt * 0.22);
    if (result.sealHit && now - this.sealHintAt > 9000) {
      this.sealHintAt = now;
      this.toast("The seal", "Dense, ancient ice sealing the chamber below. Your tool will get through slowly. A thermal charge (hold Q, release to throw) cracks it far faster.");
      audio.play("click", 0.4, 0.7);
    }
    if (result.hardHit && now - this.hardHintAt > 6000) {
      this.hardHintAt = now;
      this.toast("Basalt inclusion", "Rock embedded in the ice. Your tool cannot melt basalt. Hold Q to aim a thermal charge, release to throw it at the rock, or upgrade to the Geothermal Tap.");
      audio.play("click", 0.4);
    }
    // occasional small calving chunk slides off the melting face
    if (this.hitNormal && Math.random() < dt * 0.5) {
      this.scene.spawnCalving(hit, this.hitNormal, 1);
    }
    if (Math.random() < dt * 2.2) audio.play("drip", 0.14);
    if (Math.random() < dt * 0.8) audio.play("crack", 0.2);
    this.dripAcc += dt;
    if (this.dripAcc > 0.45) {
      this.dripAcc = 0;
      if (Math.random() < 0.5) audio.play("drip", 0.16);
    }
  }

  private emitHud() {
    const s = this.save;
    const depthY = Math.max(0, Math.floor(-this.pos.y));
    const nextTool = TOOLS[s.toolTier + 1];
    const objective = this.godMode
      ? "GODMODE · session only, normal save untouched · M map · 1-8 caverns"
      : this.wakeT >= 0 ? "The Sleeper is waking"
      : s.ended ? "The Sleeper is awake. Finish the continent, or start a new expedition"
      : this.chargeAiming ? "Thermal charge ready. Release " + this.actionLabel("charge") + " to throw it"
        : s.cellsMelted === 0 ? "Melt the ice at the " + (s.settings.colourblindMarkers ? "blue" : "red") + " X (" +
            (this.inputMode === "gamepad" ? "hold RT" : "hold click") + ")"
          : s.tankUnits >= this.tankMax() ? "Tank full. Sell at the terminal (" + this.actionLabel("interact") + "), then upgrade"
            : s.deposits === 0 ? "Fill your tank, then sell at the terminal (" + this.actionLabel("interact") + ")"
              : s.toolTier === 0 && nextTool ? "Save " + money(nextTool.cost) + " for the " + nextTool.name + " · deeper water pays more"
                : s.cavernsFound.length === 0 ? "Go deeper. Warm seams hide caverns"
                  : s.cavernsFound.includes(FINAL_CAVERN.id) && !s.ended
                    ? "Through the timber gate east of the bedrock chamber. Wake the Sleeper (" + this.actionLabel("interact") + ")"
                  : !s.crateOpened && s.keys >= 2 ? "Both brass keys found. Open the locked crate at the station (" + this.actionLabel("interact") + ")"
                  : s.contracts.active.length > 0 ? (() => {
                      const c = s.contracts.active[0] as (typeof s.contracts.active)[number];
                      return "Contract: " + Math.ceil(c.litres - c.delivered) + " L of " +
                        (LAYERS[c.grade]?.name ?? "water") + " for " + c.station +
                        " (+" + money(c.bonus) + " bonus)";
                    })()
                  : !s.ended ? "Reach the bedrock chamber · caverns " + s.cavernsFound.length + "/" + CAVERNS.length +
                    (s.crateOpened ? "" : " · brass keys " + s.keys + "/2")
                    : "The Sleeper is awake. Finish the continent, or start a new expedition";
    this.cb.onHud({
      chargeAiming: this.chargeAiming,
      funding: s.funding,
      battery: s.battery, batteryMax: this.batteryMax(),
      tankLitres: s.tankUnits, tankMax: this.tankMax(),
      tankValue: s.tankValue * this.prestigeMult() * this.purificationMult(),
      tankPricePerLitre: s.tankUnits > 0.5
        ? (s.tankValue / s.tankUnits) * this.prestigeMult() * this.purificationMult() : 0,
      invCount: s.inventory.length, invMax: this.invMax(),
      invValue: s.inventory.reduce((a, i) => a + i.value, 0) * this.prestigeMult() * this.purificationMult(),
      charges: s.charges, keys: s.keys,
      toolName: this.tool().name, toolDps: this.tool().dps,
      depthM: this.pos.y < -0.5 ? depthMeters(Math.min(depthY, NY - 1)) : 0,
      layerName: this.pos.y < -0.5 ? layerOf(Math.min(depthY, NY - 1)).name : "Surface",
      meltedPct: Math.min(1, s.cellsMelted / TOTAL_CELLS),
      prompt: this.prompt,
      objective,
      frameMs: this.frameMsAvg,
      fps: this.frameMsAvg > 0 ? 1000 / this.frameMsAvg : 0,
      perfZone: this.perfZone(),
      tankFull: s.tankUnits >= this.tankMax(),
      batteryLow: s.battery < this.batteryMax() * 0.2,
      expedition: s.expedition,
      prestigeMult: this.prestigeMult(),
      liftLvl: s.liftLvl,
      lifting: this.lifting,
      godMode: this.godMode,
      godFly: this.godFly,
      godMapOpen: this.godMapOpen,
      godHelpOpen: this.godHelpOpen,
      godX: this.pos.x, godY: this.pos.y, godZ: this.pos.z,
      godYaw: this.yaw,
      godTunnelPoints: this.godMapOpen ? this.godTunnelPoints : [],
      inputMode: this.inputMode,
      padConnected: this.padConnected,
      onboarding: this.onboardingHud(),
      playSec: s.playSec,
    });
  }

  /** BUILD R19 performance readout zone: where the frame time in
   *  Settings was measured (spawn/surface, melting, pit, cavern). */
  private perfZone(): string {
    if (this.melting && this.hitPoint) return "melting";
    if (inSleeperChamber(this.pos.x, this.pos.y, this.pos.z)) return "sleeper chamber";
    for (const c of CAVERNS) {
      const cc = cellCenter(c.cx, c.cy, c.cz);
      if (this.pos.distanceTo(new THREE.Vector3(cc.x, cc.y, cc.z)) < Math.max(c.rx, c.rz) + 1.5) return "cavern";
    }
    if (this.pos.y < -6) return "deep pit";
    if (this.pos.y < -0.5) return "pit";
    return "spawn / surface";
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.persist();
    this.scene.dispose();
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
