// First-person Three.js scene for Melt Antarctica, BUILD R15: the
// Drift Catcher Melters are four physical units max along the south
// edge of the melt zone; purchases past the fourth upgrade the units
// in rotation (5 -> Unit 1 Tier 2, 6 -> Unit 2, ...), each tier a
// visibly bigger rebuild. Melter parts are static (no spinning auger,
// pile cycle or glow flicker) for frame rate; only the shared steam
// particle pool and occasional sizzle still move. R14 module, R12
// tank and the R10 ghost-layer fixes below are unchanged.
// Art direction: the approved concept shot — orange hair dryer lower right,
// steaming blue pit foreground, warm-lit station hut left, terminal and
// generator centre-left, horizontal meltwater tank, red flags, aurora over a
// polar sunset, jagged snow mountains and icebergs beyond.
//
// Real CC0 assets only (Poly Haven models/HDRI/PBR, ambientCG PBR) — see
// SOURCES.md. Procedural work is fitted geometry only (displaced terrain
// with sastrugi/pressure ridges/cracks, drift ridges banked to walls,
// faceted icebergs and slabs, hut shell, lathe tank ends, and the
// signed-distance ice mass in icefield.ts),
// dressed in sourced PBR materials. No sphere/blob primitive construction:
// drifts, bergs, rocks and the gloved hand are custom textured geometry.
// Per Matt's realism rules: HDRI environment lighting, ACES tone mapping,
// long sunset shadows, contact shadows, fog depth, blowing snow, steam,
// and a capped light count for laptop performance.
//
// R3 black-ground fix: (1) every PBR map starts as a bright placeholder
// texture that the real map swaps into on load, so an in-flight or failed
// texture can never multiply the snow diffuse to black; (2) the low-power
// detector no longer matches "ANGLE" (every Chrome laptop reports an ANGLE
// renderer), which had forced Matt's laptop into the software path with
// shadows and normal maps off and rendering capped to every third frame.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  NX, NZ, NY, OX, OZ, cellCenter, heaterUnitTier, CAVERNS, FINDS, LORE, type PickupSave,
  BRANCH_GEOMETRY, type BranchGeometry,
} from "./data";
import { IceField, HARD_POSITIONS } from "./icefield";
import { buildAllTools, attachExternalTools, type BuiltTool } from "./tools";
import { weatherAt } from "./weather";
import { buildWildlife, type Wildlife } from "./wildlife";

import skySunset from "./assets/textures/sky_sunset.jpg";
import snowColor from "./assets/textures/snow2_color.jpg";
import snowNormal from "./assets/textures/snow2_normal.jpg";
import snowRough from "./assets/textures/snow2_rough.jpg";
import iceColor from "./assets/textures/ice_color.jpg";
import iceNormal from "./assets/textures/ice_normal.jpg";
import iceRough from "./assets/textures/ice_rough.jpg";
import rockColor from "./assets/textures/rock_color.jpg";
import rockNormal from "./assets/textures/rock_normal.jpg";
import rockRough from "./assets/textures/rock_rough.jpg";
import corrColor from "./assets/textures/corr_color.jpg";
import corrNormal from "./assets/textures/corr_normal.jpg";
import corrRough from "./assets/textures/corr_rough.jpg";
import paintedColor from "./assets/textures/painted_color.jpg";
import paintedNormal from "./assets/textures/painted_normal.jpg";
import paintedRough from "./assets/textures/painted_rough.jpg";
import woodColor from "./assets/textures/wood_color.jpg";
import woodNormal from "./assets/textures/wood_normal.jpg";
import woodRough from "./assets/textures/wood_rough.jpg";
import blueColor from "./assets/textures/bluemetal_color.jpg";
import blueNormal from "./assets/textures/bluemetal_normal.jpg";
import blueRough from "./assets/textures/bluemetal_rough.jpg";

import crateUrl from "./assets/models/old_military_crate.gltf";
import woodCrateUrl from "./assets/models/wooden_crate_01.gltf";
import barrelUrl from "./assets/models/barrel_03.gltf";
import barrelRedUrl from "./assets/models/barrel_01.gltf";
import containerUrl from "./assets/models/industrial_pastic_container.gltf";
import lampUrl from "./assets/models/hanging_industrial_lamp.gltf";
import generatorUrl from "./assets/models/portable_generator.gltf";
import jerrycanUrl from "./assets/models/metal_jerrycan.gltf";
import propaneUrl from "./assets/models/propane_tank.gltf";
import trunkUrl from "./assets/models/dead_tree_trunk.gltf";
import statueUrl from "./assets/models/gothic_statue.gltf";
import whaleUrl from "./assets/models/bronze_whale_statue.gltf";
import iceplantUrl from "./assets/models/crystalline_iceplant.gltf";
import toolboxUrl from "./assets/models/metal_toolbox.gltf";

export interface FrameState {
  eye: THREE.Vector3;
  yaw: number;
  pitch: number;
  melting: boolean;
  hitPoint: THREE.Vector3 | null;
  hitNormal: THREE.Vector3 | null;
  radiusCells: number;
  toolTier: number;
  heaters: number;
  tankFrac: number;
  lampIntensity: number;
  sonar: boolean;
  sonarTargets: THREE.Vector3[];
  ended: boolean;
  wakeT: number; // R18 wake reveal 0..1, -1 idle
  time: number;
  depthY: number;
  sprinting: boolean;
  grounded: boolean;
  poolPoint: THREE.Vector3 | null;
  poolLevel: number;
  groundYAt: (x: number, z: number) => number;
  // BUILD R16 throwable thermal charges
  // BUILD R23 weather events, 0..1 intensity envelopes from engine
  blizzard: number;
  aurora: number;
  chargeAiming: boolean;
  chargeAimPoints: THREE.Vector3[];
  chargeImpact: THREE.Vector3 | null;
  thrownCharges: { pos: THREE.Vector3; spin: number; fuse: number }[];
}

/**
 * Drift Catcher Melters (BUILD R15): exactly four physical units in a
 * row along the south edge of the melt zone, fronts facing spawn so
 * the first unit bought is the first thing seen, running west from
 * the pit's south-west corner. The spawn-to-pit path (x 4-7) and the
 * terminal lane stay clear. Purchases past the fourth upgrade these
 * units in rotation instead of adding more (see heaterUnitTier).
 */
export const HEATER_POSITIONS: { x: number; z: number }[] =
  Array.from({ length: 4 }, (_, i) => ({ x: -0.6 - i * 2.1, z: 10.5 }));
export const TERMINAL_POS = new THREE.Vector3(-3.4, 1.1, 4.2);
export const CRATE_POS = new THREE.Vector3(-5.5, 0.6, 6.3);
export const SPAWN = new THREE.Vector3(6.4, 0, 12.2); // concept framing: hut left, tank centre, pit foreground right
/**
 * Static prop colliders (BUILD R11). Every solid yard prop gets one,
 * fitted to its visible footprint: axis-aligned boxes for the hut,
 * deck, steps and tank saddles; oriented boxes for rotated crates,
 * the generator, terminal and small kit; cylinders for barrels,
 * poles and masts; and a true horizontal cylinder for the tank shell
 * so its crown can be landed on. `stepUp` marks the hut steps/deck
 * (climbed by walking); everything else must be jumped/jetpacked
 * onto. `minTier`/`minHeaters` gate colliders for equipment that
 * only exists once bought, matching its visibility in render().
 */
export type PropCollider =
  | { kind: "box"; minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number; stepUp?: boolean; minTier?: number; minHeaters?: number }
  | { kind: "obb"; cx: number; cz: number; halfX: number; halfZ: number; rotY: number; bottom: number; top: number; stepUp?: boolean; minTier?: number; minHeaters?: number }
  | { kind: "cylinder"; cx: number; cz: number; radius: number; bottom: number; top: number; stepUp?: boolean; minTier?: number; minHeaters?: number }
  | { kind: "tank"; cx: number; cy: number; cz: number; radius: number; halfLength: number; bottom: number };

const box = (minX: number, maxX: number, minZ: number, maxZ: number, top: number, stepUp = false): PropCollider =>
  ({ kind: "box", minX, maxX, minZ, maxZ, bottom: 0, top, stepUp });
const obb = (cx: number, cz: number, halfX: number, halfZ: number, rotY: number, top: number,
  extra: Partial<Extract<PropCollider, { kind: "obb" }>> = {}): PropCollider =>
  ({ kind: "obb", cx, cz, halfX, halfZ, rotY, bottom: 0, top, ...extra });
const cyl = (cx: number, cz: number, radius: number, top: number,
  extra: Partial<Extract<PropCollider, { kind: "cylinder" }>> = {}): PropCollider =>
  ({ kind: "cylinder", cx, cz, radius, bottom: 0, top, ...extra });


/**
 * BUILD R23 cavern timbering layout, shared by the geometry builder
 * and the prop colliders so posts collide exactly where they stand.
 * Each cavern gets mine-style support frames along an east-west
 * walkway: vertical posts, crossbeam, diagonal braces, longitudinal
 * side beams, plank walkway, rope guide, hanging lamp and a warning
 * sign on the first frame. Layout/lore/keys/Sleeper untouched; the
 * frames sit inside the existing ellipsoid voids, posts embedded in
 * the ice walls, centre lane always clear.
 */
export interface CavernFrame {
  cavId: string; x: number; floorY: number; halfW: number; height: number;
  centreZ: number; first: boolean; last: boolean;
}
export function cavernFrames(): CavernFrame[] {
  const frames: CavernFrame[] = [];
  for (const cav of CAVERNS) {
    const c = cellCenter(cav.cx, cav.cy, cav.cz);
    const floorY = c.y - cav.ry * 0.84;
    const halfW = Math.min(cav.rz * 0.78, 2.9);
    const height = Math.min(cav.ry * 1.7, 3.6);
    const offsets = cav.id === "c8"
      ? [-0.72, -0.36, 0, 0.36, 0.72]
      : [-0.62, 0, 0.62];
    offsets.forEach((o, i) => {
      frames.push({
        cavId: cav.id, x: c.x + o * cav.rx, floorY, halfW, height,
        centreZ: c.z, first: i === 0, last: i === offsets.length - 1,
      });
    });
  }
  return frames;
}

/**
 * BUILD R26 cavern platform layout, shared by the plank geometry and
 * the colliders so the deck you see is the deck you stand on. R23/R24
 * built the walkways as visuals only (posts collided, planks did not),
 * so the player fell through every cavern platform to the ice below.
 * One continuous deck per cavern (not per plank): no gaps to snag on
 * between planks, one collider to test. Planks are 0.07 thick centred
 * at floorY + 0.07, so the walking surface is floorY + 0.105.
 */
export interface CavernWalkway {
  cavId: string; minX: number; maxX: number; centreZ: number;
  floorY: number; topY: number; halfW: number;
}
export const WALKWAY_HALF_WIDTH = 0.575; // planks span z centre ± 0.575
export function cavernWalkways(): CavernWalkway[] {
  const byCavern = new Map<string, CavernFrame[]>();
  for (const f of cavernFrames()) {
    const list = byCavern.get(f.cavId) ?? [];
    list.push(f);
    byCavern.set(f.cavId, list);
  }
  return [...byCavern.values()].map((list) => {
    const first = list[0] as CavernFrame;
    const last = list[list.length - 1] as CavernFrame;
    return {
      cavId: first.cavId,
      // plank centres run first.x - 0.7 .. last.x + 0.7, each 0.3 wide
      minX: first.x - 0.85, maxX: last.x + 0.85,
      centreZ: first.centreZ, floorY: first.floorY,
      topY: first.floorY + 0.105, halfW: first.halfW,
    };
  });
}

/**
 * BUILD R26: every solid timber surface in the caverns gets a
 * collider fitted to its visible box — walkway decks (step up from
 * the ice floor, land from above, walk the full length), post foot
 * blocks, the low longitudinal side beams, the upper side beams and
 * the crossbeams (jump/jetpack landings, head bump from below).
 * Diagonal braces stay visual: they are thin, sloped, and tucked
 * against the walls where the post colliders already block passage.
 * ~150 extra static colliders, kept free by the broadphase reject in
 * the engine's resolvePropCollider; no new meshes, lights or loops.
 */
/**
 * BUILD R26 branch tunnel support frames, shared by geometry and
 * colliders. Legs are axis-aligned by construction (data.ts), so a
 * frame is just a centre point plus the leg direction; posts sit
 * ±0.92 m perpendicular, inside the 1.05 m tunnel radius, crossbeam
 * at floorY + 2.02. Frames every ~2.1 m, capped at 3 per leg.
 */
export interface BranchFrame {
  g: BranchGeometry; x: number; z: number; dirX: number; dirZ: number;
}
export function branchFrames(): BranchFrame[] {
  const out: BranchFrame[] = [];
  for (const g of BRANCH_GEOMETRY) {
    const legs: [{ x: number; z: number }, { x: number; z: number }][] = [
      [g.start, g.corner], [g.corner, g.alcove],
    ];
    for (const [a, b] of legs) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const dirX = (b.x - a.x) / (len || 1), dirZ = (b.z - a.z) / (len || 1);
      const n = Math.min(3, Math.max(1, Math.round(len / 2.1)));
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * len;
        out.push({ g, x: a.x + dirX * t, z: a.z + dirZ * t, dirX, dirZ });
      }
    }
  }
  return out;
}

/**
 * BUILD R26 branch mouth gaps: a north/south branch leg crosses the
 * chamber's longitudinal side beams and the middle frame post on
 * that side. Playtest proved those bar the tunnel mouth (shin beam
 * + post in the path), so geometry and colliders both cut a gap
 * there: no post/foot/brace in the gap, side beams split around it,
 * rope guide flips to the far side. East/west branches run parallel
 * to the beams and need no gap.
 */
interface MouthGap { cavId: string; x: number; z: number; half: number }
const MOUTH_GAPS: MouthGap[] = BRANCH_GEOMETRY.flatMap((g) => {
  if (g.start.x !== g.corner.x) return []; // east/west leg
  const c = cellCenter(g.cav.cx, g.cav.cy, g.cav.cz);
  const halfW = Math.min(g.cav.rz * 0.78, 2.9);
  const side = Math.sign(g.corner.z - c.z);
  return [{ cavId: g.cav.id, x: g.corner.x, z: c.z + side * halfW, half: 1.05 }];
});
const mouthGapAt = (cavId: string, x: number, z: number) =>
  MOUTH_GAPS.find((g) => g.cavId === cavId &&
    Math.abs(z - g.z) < 0.01 && Math.abs(x - g.x) < g.half);

function cavernColliders(): PropCollider[] {
  const out: PropCollider[] = [];
  const slab = (minX: number, maxX: number, minZ: number, maxZ: number,
    bottom: number, top: number, stepUp = false): PropCollider =>
    ({ kind: "box", minX, maxX, minZ, maxZ, bottom, top, stepUp });
  for (const w of cavernWalkways()) {
    out.push(slab(w.minX, w.maxX,
      w.centreZ - WALKWAY_HALF_WIDTH, w.centreZ + WALKWAY_HALF_WIDTH,
      w.floorY + 0.035, w.topY, true));
  }
  const frames = cavernFrames();
  frames.forEach((f, fi) => {
    const topY = f.floorY + f.height;
    // crossbeam: 0.26 x 0.28 section spanning post to post
    out.push(slab(f.x - 0.13, f.x + 0.13,
      f.centreZ - f.halfW - 0.275, f.centreZ + f.halfW + 0.275,
      topY - 0.14, topY + 0.14));
    for (const side of [-1, 1]) {
      const pz = f.centreZ + side * f.halfW;
      // post foot block, stepped onto like the deck (cut at branch
      // mouths so it does not poke through the tunnel deck)
      if (!mouthGapAt(f.cavId, f.x, pz)) {
        out.push(slab(f.x - 0.26, f.x + 0.26, pz - 0.26, pz + 0.26,
          f.floorY, f.floorY + 0.18, true));
      }
      const next = frames[fi + 1];
      if (next && next.cavId === f.cavId) {
        const len = next.x - f.x;
        // Low side beam (shin height: blocks walking through it,
        // landable from a jump) and upper side beam by the
        // crossbeam, both split around a branch mouth gap.
        const gap = MOUTH_GAPS.find((g) => g.cavId === f.cavId &&
          Math.abs(pz - g.z) < 0.01 && g.x > f.x - 0.2 && g.x < f.x + len + 0.2);
        const spans: [number, number][] = gap
          ? [[f.x - 0.1, gap.x - gap.half], [gap.x + gap.half, f.x + len + 0.1]]
          : [[f.x - 0.1, f.x + len + 0.1]];
        for (const [x0, x1] of spans) {
          if (x1 - x0 < 0.15) continue;
          out.push(slab(x0, x1, pz - 0.065, pz + 0.065,
            f.floorY + 0.485, f.floorY + 0.615));
          out.push(slab(x0, x1, pz - 0.09, pz + 0.09,
            topY - 0.37, topY - 0.19));
        }
      }
    }
  });
  // BUILD R26 branch tunnels: plank deck along both legs (same top
  // as the chamber walkway, step-up at the mouth), an alcove deck
  // pad under the payoff, tunnel frame posts and crossbeams.
  for (const g of BRANCH_GEOMETRY) {
    const legs: [{ x: number; z: number }, { x: number; z: number }][] = [
      [g.start, g.corner], [g.corner, g.alcove],
    ];
    for (const [a, b] of legs) {
      out.push(slab(
        Math.min(a.x, b.x) - (a.x === b.x ? WALKWAY_HALF_WIDTH : 0.3),
        Math.max(a.x, b.x) + (a.x === b.x ? WALKWAY_HALF_WIDTH : 0.3),
        Math.min(a.z, b.z) - (a.z === b.z ? WALKWAY_HALF_WIDTH : 0.3),
        Math.max(a.z, b.z) + (a.z === b.z ? WALKWAY_HALF_WIDTH : 0.3),
        g.floorY + 0.035, g.topY, true));
    }
    out.push(slab(g.alcove.x - 0.85, g.alcove.x + 0.85,
      g.alcove.z - 0.85, g.alcove.z + 0.85,
      g.floorY + 0.035, g.topY, true));
  }
  for (const f of branchFrames()) {
    const px = -f.dirZ, pz = f.dirX; // perpendicular
    for (const side of [-1, 1]) {
      out.push(cyl(f.x + px * side * 0.92, f.z + pz * side * 0.92, 0.14,
        f.g.floorY + 2.12, { bottom: f.g.floorY - 0.1 }));
    }
    // Crossbeam slab across the tunnel. Bottom at floorY + 2.0:
    // head height on the deck is floorY + 1.905, and the first
    // playtest proved a lower beam side-blocks the whole tunnel.
    out.push(slab(
      f.x - Math.abs(px) * 1.05 - Math.abs(f.dirX) * 0.11,
      f.x + Math.abs(px) * 1.05 + Math.abs(f.dirX) * 0.11,
      f.z - Math.abs(pz) * 1.05 - Math.abs(f.dirZ) * 0.11,
      f.z + Math.abs(pz) * 1.05 + Math.abs(f.dirZ) * 0.11,
      f.g.floorY + 2.0, f.g.floorY + 2.24));
  }
  return out;
}

export const PROP_COLLIDERS: PropCollider[] = [
  // hut cabin (walls + roof), deck and the four entry steps
  box(-16.94, -7.66, -3.99, 5.29, 5.45), // R14 module roof height
  box(-16.72, -13.6, 5.14, 6.83, 3.4), // R12 south lean-to store
  // deck in three pieces: the stair lane's east lip is cut back so
  // the deck overhang cannot block the climb up the steps
  box(-7.88, -5.41, -4.1, 0.1, 1.51, true),
  box(-7.88, -5.41, 1.59, 5.4, 1.51, true),
  box(-7.88, -5.72, 0.1, 1.59, 1.51, true),
  box(-6.81, -5.7, 0.1, 1.59, 1.25, true),
  box(-6.33, -5.3, 0.1, 1.59, 0.9, true),
  box(-5.85, -4.9, 0.1, 1.59, 0.55, true),
  box(-5.36, -4.49, 0.1, 1.59, 0.2, true),
  // terminal, locked crate, generator and the small kit around them
  obb(TERMINAL_POS.x, TERMINAL_POS.z, 0.68, 0.46, Math.PI / 2 + 0.38, 1.86),
  obb(CRATE_POS.x, CRATE_POS.z, 0.82, 0.47, 0.2, 0.66),
  obb(-4.6, 5.6, 0.54, 0.38, Math.PI / 2 + 0.35, 0.78),
  obb(-3.85, 6.15, 0.19, 0.11, 0.6, 0.46), // jerrycan
  cyl(-5.35, 5.9, 0.19, 0.58), // propane bottle
  obb(-4.25, 5.15, 0.19, 0.11, -0.4, 0.46), // jerrycan
  // crate/barrel stack south-west of the terminal
  obb(-6.12, 7.33, 0.56, 0.32, 0.1, 1.02),
  cyl(-6.55, 8.05, 0.31, 0.98),
  cyl(-5.75, 8.1, 0.35, 1.06),
  // dressing crates, container, toolbox, barrels around the hut
  obb(-5.85, 1.35, 0.26, 0.19, -0.5, 0.46), // toolbox by the deck
  obb(-8.6, 3.1, 0.72, 0.42, 0.15, 0.62), // military crate stack
  obb(-8.4, -1.6, 0.38, 0.5, 0.4, 0.68), // plastic container
  cyl(-12.9, 3.6, 0.35, 1.06),
  obb(-13.6, 0.4, 0.55, 0.31, -0.3, 0.56),
  // east dressing stack
  obb(18.3, -6.5, 0.68, 0.4, 0.5, 0.62),
  cyl(17.6, -5.6, 0.31, 0.98),
  // meltwater tank: shell, saddles, sight gauge and valve
  { kind: "tank", cx: -2.6, cy: 1.863, cz: -6.6, radius: 1.21, halfLength: 2.5, bottom: 0.65 },
  box(-4.67, -4.09, -7.58, -5.62, 1.15),
  box(-1.11, -0.53, -7.58, -5.62, 1.15),
  cyl(0.41, -5.97, 0.16, 2.75), // sight gauge
  cyl(-0.1, -5.85, 0.22, 1.75), // outlet valve + hose coupling
  // work lights, string-light pole, antenna mast + base
  cyl(-1.2, -1.5, 0.46, 2.58),
  cyl(18.25, 5.95, 0.46, 2.58),
  cyl(-3.4, -2.6, 0.12, 3.7),
  cyl(-15, -6.1, 0.36, 9.5),
  // melt-zone marker flag poles
  ...([[0.5, -8.5], [17.5, -8.5], [17.5, 8.5], [17.5, 0], [9, -8.5], [12.5, 8.5]] as const)
    .map(([x, z]) => cyl(x, z, 0.09, 1.95)),
  // rope-fence posts, east and south edges
  ...Array.from({ length: 8 }, (_, i) => cyl(19.7, -12 + i * 3.4, 0.1, 1.25)),
  ...Array.from({ length: 11 }, (_, i) => cyl(-18 + i * 3.7, 12.9, 0.1, 1.25)),
  // bought tier equipment, collidable only once it exists
  ...Array.from({ length: 4 }, (_, i) =>
    cyl(-4.5 + i * 2.4, -10.4, 0.34, 4.25, { bottom: 2.55, minTier: 2 })),
  ...Array.from({ length: 4 }, (_, i) =>
    cyl(-14.6 + i * 1.7, -9.4, 0.42, 3.75, { minTier: 3 })),
  cyl(17.5, -11, 4.3, 5.8, { minTier: 4 }), // volcano vent cone
  // the four Drift Catcher units along the south edge of the melt
  // zone (upgrades rebuild in place, same footprint); collider centre
  // sits 0.2 north of the unit origin to cover the rear fuel tank
  // without walling off the front
  ...HEATER_POSITIONS.map((p, i) =>
    obb(p.x, p.z - 0.2, 0.86, 0.9, 0, 1.88, { minHeaters: i + 1 })),
  cyl(1.15, 11.2, 0.34, 1.32, { minHeaters: 1 }), // SNOW MELTERS sign
  // R23 cavern timber posts (absolute y, deep below the yard);
  // R26 cuts the post at a branch mouth so the tunnel is passable
  ...cavernFrames().flatMap((f) => [-1, 1]
    .filter((side) => !mouthGapAt(f.cavId, f.x, f.centreZ + side * f.halfW))
    .map((side) =>
      cyl(f.x, f.centreZ + side * f.halfW, 0.17, f.floorY + f.height,
        { bottom: f.floorY - 0.2 }))),
  // R26 cavern platforms: walkway decks, foot blocks, side beams,
  // crossbeams (the planks were visual-only and fell through)
  ...cavernColliders(),
];

const BLIZZARD_FOG = new THREE.Color(0xe8f2f8);
const TIER_GLOW = [0xffa63d, 0xff8a2a, 0xffc46b, 0xff6a1a, 0xff4d00, 0xffe9a8, 0xffd98a];

export class MeltScene {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  private scene = new THREE.Scene();
  private container: HTMLElement;
  private field: IceField;
  private hardRocks: THREE.InstancedMesh;
  private poolMesh: THREE.Mesh;
  private waterNormal: THREE.CanvasTexture | null = null;
  private meltXStrips: THREE.Mesh[] = [];
  // BUILD R24 display settings: render scale + colourblind markers
  private resolutionScale = 1;
  private markerMats: THREE.MeshStandardMaterial[] = [];
  private markerUnderlay: THREE.Mesh[] = [];
  private calving: { mesh: THREE.Mesh; vel: THREE.Vector3; spin: THREE.Vector3; life: number; scale: number }[] = [];
  private calvingCursor = 0;
  private drips: THREE.Points;
  private dripPos = new Float32Array(240 * 3);
  private dripVel = new Float32Array(240 * 3);
  private dripLife = new Float32Array(240);
  private dripCursor = 0;
  private iceTimer = 0;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private viewmodel = new THREE.Group();
  private tools: BuiltTool[] = [];
  private chargeViewmodel: THREE.Group | null = null;
  private chargeArc: THREE.Points | null = null;
  private chargeArcPos = new Float32Array(30 * 3);
  private chargeImpactRing: THREE.Mesh | null = null;
  private thrownChargeMeshes: THREE.Group[] = [];
  private chargeLight = new THREE.PointLight(0xffa63d, 0, 9, 1.8);
  private activeTier = -1;
  private equipT = 1; // 0..1 equip/swap animation
  private recoil = 0;
  private pitchSway = 0;
  private lastPitch = 0;
  private beam: THREE.Mesh;
  private beamCore: THREE.Mesh;
  private aimRing: THREE.Mesh;
  private splash: THREE.Mesh;
  private aimLight = new THREE.PointLight(0xffa63d, 0, 13, 1.7);
  private lampLight = new THREE.PointLight(0xcfe9ff, 0, 28, 1.5);
  private steam: THREE.Points;
  private steamPos: Float32Array;
  private steamVel: Float32Array;
  private steamLife: Float32Array;
  private steamMaxLife: Float32Array;
  private steamAlpha: Float32Array;
  private steamSize: Float32Array;
  private steamCursor = 0;
  private windStreaks: THREE.LineSegments;
  private windPos: Float32Array;
  private breath: THREE.Sprite;
  private ambientSteamAcc = 0;
  private snow: THREE.Points;
  private snowPos: Float32Array;
  private smoke: THREE.Points;
  private smokePos: Float32Array;
  private smokeLife: Float32Array;
  private smokeCursor = 0;
  private heatStreaks: THREE.Points;
  private heatPos = new Float32Array(70 * 3);
  private tankGauge: THREE.Mesh;
  // shared yard materials, reused by the async prop dressing (R11)
  private yardSnowMat: THREE.Material | null = null;
  private yardSteelMat: THREE.Material | null = null;
  private yardDarkSteelMat: THREE.Material | null = null;
  private yardWoodMat: THREE.Material | null = null;
  private tierGroups: THREE.Group[] = [];
  private heaterGroup = new THREE.Group();
  private heaterUnits: {
    group: THREE.Group;
    // one merged add-on snapshot per visual tier 2..5 (index tier-2);
    // exactly one is visible at a time, tiers past 5 reuse the last
    upgradeGroups: THREE.Group[];
    label: THREE.Mesh;
    pips: THREE.InstancedMesh;
    glowMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshStandardMaterial;
    statusMat: THREE.MeshStandardMaterial;
    glowSprite: THREE.Sprite;
    pile: THREE.Mesh;
    tier: number; // last synced visual tier, 0 = not deployed
  }[] = [];
  private heaterLine: THREE.Group | null = null;
  private heaterSign: THREE.Group | null = null;
  private heaterLight = new THREE.PointLight(0xff8a3d, 0, 11, 1.8);
  private heaterLightBase = 0;
  private heaterCount = -1; // last synced purchase count
  private heaterSteamAcc = 0;
  private heaterSteamCursor = 0;
  private specimenMat: THREE.Material | null = null;
  private iceMat: THREE.MeshStandardMaterial | null = null;
  private relicMat: THREE.Material | null = null;
  private toolboxTemplate: THREE.Object3D | null = null;
  private crateTemplate: THREE.Object3D | null = null;
  private pickupMeshes = new Map<string, THREE.Object3D>();
  private lastPickups: PickupSave[] = [];
  private sonarPoints: THREE.Points;
  private sonarPos = new Float32Array(24 * 3);
  private whaleEye: THREE.Mesh;
  private sleeperLight: THREE.PointLight | null = null;
  private sleeperGlow: THREE.Sprite | null = null;
  private starMesh: THREE.Mesh | null = null;
  private flags: THREE.Mesh[] = [];
  private auroraMats: THREE.MeshBasicMaterial[] = [];
  private bulbGlowMat: THREE.PointsMaterial;
  // BUILD R22 string lights: instanced bulb assemblies (drop cord,
  // socket, glass, filament) sharing one matrix per bulb, swaying on
  // their drops with the shared gust system in render().
  private stringBulbs: { anchor: THREE.Vector3; axis: THREE.Vector3; phase: number }[] = [];
  private bulbParts: THREE.InstancedMesh[] = [];
  private bulbGlowPos: Float32Array | null = null;
  private bulbGlowGeo: THREE.BufferGeometry | null = null;
  private wildlife: Wildlife;
  private cavernTimber: THREE.Group | null = null;
  private disposed = false;
  private dressingStarted = false;
  private bobPhase = 0;
  private lastYaw = 0;
  private sway = 0;
  private fovKick = 0;
  private baseFov = 70; // BUILD R24 display setting
  quality: "low" | "medium" | "high" = "medium";
  lowPower = false;
  private frameCount = 0;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private stationGlow: THREE.PointLight;
  private fogDay = new THREE.Color(0xd8b9c6);
  private fogDeep = new THREE.Color(0x0a1a2c);
  private bgDay = new THREE.Color(0x9db4d6);
  private bgDeep = new THREE.Color(0x081626);

  constructor(container: HTMLElement, field: IceField) {
    this.container = container;
    this.field = field;
    try {
      const probe = document.createElement("canvas").getContext("webgl2") as WebGL2RenderingContext | null;
      const ext = probe?.getExtension("WEBGL_debug_renderer_info");
      const name = probe && ext ? String(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      // Only true software rasterizers count. "ANGLE (...)" is how every
      // Chrome laptop reports its real GPU and must NOT trigger this path.
      this.lowPower = /swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(name);
    } catch { this.lowPower = false; }
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.lowPower, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";

    this.camera = new THREE.PerspectiveCamera(70, 1.6, 0.08, 700);
    this.camera.position.copy(SPAWN).y = 1.62;
    this.scene.add(this.camera);
    this.scene.fog = new THREE.Fog(this.fogDay.getHex(), 66, 340);
    this.scene.background = new THREE.Color(this.bgDay.getHex());

    // --- lighting: low warm sunset sun (long shadows), pink/blue sky fill,
    // HDRI environment for PBR reflections (loaded below) ---
    this.hemi = new THREE.HemisphereLight(0xbcd6f2, 0x6f8fb8, 0.78); // blue-tinted shadowed snow
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffa668, 3.15);
    this.sun.position.set(-58, 21, -42); // low polar sun, long shadows
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 160;
    this.sun.shadow.bias = -0.00015;
    this.sun.shadow.normalBias = 0.07;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.scene.add(this.aimLight);
    this.scene.add(this.lampLight);
    this.stationGlow = new THREE.PointLight(0xffb763, 30, 25, 1.8);
    this.stationGlow.position.set(-5.7, 4.1, 1.0);
    this.scene.add(this.stationGlow);
    const workSpot = new THREE.SpotLight(0xffd9a0, 68, 28, 0.62, 0.6, 1.6);
    workSpot.position.set(-1.2, 2.25, -1.5);
    workSpot.target.position.set(7, -0.5, 0.5);
    this.scene.add(workSpot);
    this.scene.add(workSpot.target);

    const texLoader = new THREE.TextureLoader();
    // Bright placeholder first, real map swapped in on load. An incomplete
    // WebGL texture samples black, so binding the loading texture directly
    // turned the whole snowfield black until (or unless) it arrived.
    const placeholderTex = (rgb: string, repeat: number, srgb: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 4;
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.fillStyle = rgb;
      ctx.fillRect(0, 0, 4, 4);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.anisotropy = 8;
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const loadInto = (slot: THREE.Texture, url: string) => {
      texLoader.load(url, (loaded) => {
        if (this.disposed) return;
        slot.image = loaded.image;
        slot.needsUpdate = true;
      }, undefined, () => { /* keep the bright placeholder */ });
      return slot;
    };
    const pbr = (color: string, normal: string, rough: string, repeat = 1, tint = "#eef4fa"): PbrSet => {
      const map = loadInto(placeholderTex(tint, repeat, true), color);
      if (this.lowPower) return { map };
      const normalMap = loadInto(placeholderTex("rgb(128,128,255)", repeat, false), normal);
      const roughnessMap = loadInto(placeholderTex("rgb(190,190,190)", repeat, false), rough);
      return { map, normalMap, roughnessMap };
    };
    const snowTex = pbr(snowColor, snowNormal, snowRough, 1, "#f4f9fd");
    const snowTexSmall = pbr(snowColor, snowNormal, snowRough, 2, "#f4f9fd");
    const iceTex = pbr(iceColor, iceNormal, iceRough, 1);
    const rockTex = pbr(rockColor, rockNormal, rockRough, 1);
    const rockTexBig = pbr(rockColor, rockNormal, rockRough, 10);
    const corrTex = pbr(corrColor, corrNormal, corrRough, 2);
    const paintedTex = pbr(paintedColor, paintedNormal, paintedRough, 1);
    // BUILD R24 real wood PBR (ambientCG Wood058, CC0): grain albedo +
    // normal + roughness. Timber previously wore the pale painted-metal
    // set with a near-white tint and read white (Matt). Dark weathered
    // tint over real grain now, strong contrast against the ice.
    const woodTex = pbr(woodColor, woodNormal, woodRough, 1, "#8a6a4a");
    const blueTex = pbr(blueColor, blueNormal, blueRough, 2);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x8fa3b5, roughness: 0.58, metalness: 0.6, envMapIntensity: 0.55 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x39485a, roughness: 0.7, metalness: 0.5, envMapIntensity: 0.45 });
    const paintedSurface = {
      ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
      ...(paintedTex.roughnessMap ? { roughnessMap: paintedTex.roughnessMap } : {}),
    };
    const blueMetal = new THREE.MeshStandardMaterial({
      ...(blueTex.normalMap ? { normalMap: blueTex.normalMap } : {}),
      color: 0x3f6d99, roughness: 0.92, metalness: 0.06, envMapIntensity: 0.25,
      normalScale: new THREE.Vector2(1.2, 1.2),
    });
    const orangePaint = new THREE.MeshStandardMaterial({
      ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
      color: 0xd95d18, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.3,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      ...(corrTex.normalMap ? { normalMap: corrTex.normalMap } : {}),
      color: 0x454c56, roughness: 0.95, metalness: 0.08, envMapIntensity: 0.2,
      normalScale: new THREE.Vector2(1.3, 1.3),
    });
    const snowMat = new THREE.MeshStandardMaterial({
      ...snowTexSmall, roughness: 0.74,
      normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 0.45,
    });
    // The sourced snow albedo averages mid-grey; lift it back to snow.
    snowMat.color.setRGB(1.1, 1.15, 1.23);
    this.yardSnowMat = snowMat;
    this.yardSteelMat = steelMat;
    this.yardDarkSteelMat = darkSteel;
    this.yardWoodMat = new THREE.MeshStandardMaterial({ ...woodTex, color: 0xa8845e, roughness: 0.92, normalScale: new THREE.Vector2(0.9, 0.9) });
    const blobTex = blobShadowTexture();
    const blob = (x: number, z: number, w: number, d: number, opacity = 0.42, y = 0.02) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.renderOrder = 1;
      this.scene.add(m);
      return m;
    };
    // warm light pool spilled on snow (window / lamp / work-light glow)
    const glowPool = (x: number, z: number, w: number, d: number, opacity = 0.2, color = 0xffb763) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color, map: softSprite(), transparent: true, opacity,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.035, z);
      m.renderOrder = 2;
      this.scene.add(m);
      return m;
    };

    const gx0 = OX, gx1 = OX + NX, gz0 = OZ, gz1 = OZ + NZ;

    // --- Antarctic landscape: detailed near terrain (undulating snowfield,
    // sastrugi shading, trampled paths, ice cracks, shoreline shelf) over a
    // far snow plain, faceted icebergs, pressure ridges, mountain ring ---
    const groundMat = new THREE.MeshStandardMaterial({
      ...snowTex, vertexColors: true, roughness: 0.74,
      normalScale: new THREE.Vector2(0.24, 0.24), envMapIntensity: 0.45,
    });
    groundMat.color.setRGB(1.12, 1.17, 1.26);
    const buildTerrain = (
      sizeX: number, sizeZ: number, segX: number, segZ: number,
      cx: number, cz: number, yOff: number, detailed: boolean,
    ) => {
      const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);
      const cSnow = new THREE.Color(0xf7fbff);
      const cShade = new THREE.Color(0xb9d0e9);
      const cWarm = new THREE.Color(0xffe0bd);
      const cPath = new THREE.Color(0xc9d9e8);
      const cCrack = new THREE.Color(0x1d5f96);
      const cShore = new THREE.Color(0xbfe2f4);
      const cRock = new THREE.Color(0x71859c);
      // trampled routes: hut deck -> terminal -> spawn, terminal -> melt
      // zone, terminal -> tank, spawn -> melt zone south edge
      const routes: [number, number, number, number][] = [
        [-5.2, 1.2, -4.55, 2.4], [-4.55, 2.4, 6.2, 11.8],
        [-4.55, 2.4, -0.6, -0.5], [-4.55, 2.4, -2.6, -4.6],
        [6.2, 11.8, 7.5, 8.6], [-4.55, 2.4, -5.5, 6.3],
      ];
      const routeDist = (x: number, z: number) => {
        let best = 1e9;
        for (const [x0, z0, x1, z1] of routes) {
          const dx = x1 - x0, dz = z1 - z0;
          const t = THREE.MathUtils.clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
          best = Math.min(best, Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)));
        }
        return best;
      };
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
        const h = terrainHeight(x, z);
        pos.setY(i, h + yOff);
        uv.setXY(i, x / 9.5, z / 9.5); // broad tile: no visible repeat in the yard
        const slope = Math.abs(terrainHeight(x + 0.8, z) - h) + Math.abs(terrainHeight(x, z + 0.8) - h);
        const dip = THREE.MathUtils.clamp(
          0.42 - h * 0.1 + noise2(x * 0.09, z * 0.09) * 0.34 +
          Math.sin(x * 0.5 + z * 1.65 + noise2(x * 0.14, z * 0.14) * 3.2) * 0.13, 0, 1);
        this.tmpColor.copy(cSnow).lerp(cShade, dip * 0.5);
        if (x < -4 && z < -2) this.tmpColor.lerp(cWarm, 0.1);
        if (z < -16) this.tmpColor.lerp(cShore, THREE.MathUtils.clamp((-z - 16) / 14, 0, 0.75));
        if (slope > 0.55) this.tmpColor.lerp(cRock, THREE.MathUtils.clamp((slope - 0.55) * 0.8, 0, 0.65));
        if (detailed) {
          const rd = routeDist(x, z);
          if (rd < 1.05 && h > -0.2) {
            const wear = (1 - rd / 1.05) * (0.8 + noise2(x * 2.1, z * 2.1) * 0.3);
            this.tmpColor.lerp(cPath, THREE.MathUtils.clamp(wear, 0, 0.62));
          }
          // wind-scoured blue-ice patches and hairline cracks off-yard
          const scour = noise2(x * 0.055 + 31, z * 0.055 - 7);
          if (scour > 0.42 && (Math.abs(x) > 21 || z < -13)) {
            this.tmpColor.lerp(cShore, Math.min(0.7, (scour - 0.42) * 1.7));
          }
          const crack = Math.abs(noise2(x * 0.075 + 12, z * 0.075 + 4));
          if (crack < 0.045 && z < -10 && h > -1.2) this.tmpColor.lerp(cCrack, 0.8);
          const crack2 = Math.abs(noise2(x * 0.06 - 20, z * 0.06 + 16));
          if (crack2 < 0.04 && x > 20 && h > -0.5) this.tmpColor.lerp(cCrack, 0.7);
        }
        colors[i * 3] = this.tmpColor.r; colors[i * 3 + 1] = this.tmpColor.g; colors[i * 3 + 2] = this.tmpColor.b;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      // R10: cut a true hole over the melt block. Dropping vertices below
      // the pit left coarse far-terrain triangles sloping across the shaft
      // as ghost layers partway down; instead remove every triangle whose
      // footprint touches the block, so no terrain face ever crosses the
      // melt volume. The apron ring covers the rim from above and the
      // shaft walls block the gap from inside.
      {
        const index = geo.getIndex() as THREE.BufferAttribute;
        const kept: number[] = [];
        for (let t = 0; t < index.count; t += 3) {
          let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
          for (let k = 0; k < 3; k++) {
            const vi = index.getX(t + k);
            const vx = pos.getX(vi) + cx, vz = pos.getZ(vi) + cz;
            minX = Math.min(minX, vx); maxX = Math.max(maxX, vx);
            minZ = Math.min(minZ, vz); maxZ = Math.max(maxZ, vz);
          }
          const touchesPit = maxX > OX && minX < OX + NX && maxZ > OZ && minZ < OZ + NZ;
          if (!touchesPit) kept.push(index.getX(t), index.getX(t + 1), index.getX(t + 2));
        }
        geo.setIndex(kept);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, groundMat);
      mesh.position.set(cx, 0, cz);
      mesh.receiveShadow = detailed;
      this.scene.add(mesh);
      return mesh;
    };
    // near field at 0.5 m resolution, far plain under it to the horizon
    buildTerrain(760, 760, this.lowPower ? 56 : 84, this.lowPower ? 56 : 84, 0, -40, -0.38, false);
    buildTerrain(104, 88, this.lowPower ? 104 : 208, this.lowPower ? 88 : 176, 0, -4, 0, true);

    // Melt sheet apron (R9): the ice mass feathers into the yard snow
    // through one displaced snow apron, white at the yard edge shading
    // to pale blue ice at the marked block. No frame strips, no slab
    // ring, no hard rectangular edge: sheet and snowfield are one
    // continuous wind-worked surface, with faint refrozen cracks
    // radiating from the corners.
    {
      const apronMat = new THREE.MeshStandardMaterial({
        ...snowTex, vertexColors: true, roughness: 0.6,
        normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 0.55,
      });
      apronMat.color.setRGB(1.08, 1.14, 1.24);
      const apron = new THREE.Mesh(meltApronGeometry(gx0, gx1, gz0, gz1), apronMat);
      apron.receiveShadow = true;
      this.scene.add(apron);
      const crackMat = new THREE.MeshBasicMaterial({
        color: 0x2a6ea6, transparent: true, opacity: 0.42, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1,
      });
      const crackRuns: [number, number][][] = [
        [[gx0 - 2.6, gz1 + 2.6], [gx0 - 4.6, gz1 + 4.2], [gx0 - 5.4, gz1 + 7.5], [gx0 - 7.8, gz1 + 9.6]],
        [[gx1 + 2.6, gz1 + 2.4], [gx1 + 5.2, gz1 + 3.4], [gx1 + 7.4, gz1 + 6.2]],
        [[gx1 + 2.8, gz0 - 2.6], [gx1 + 5.6, gz0 - 4.6], [gx1 + 6.8, gz0 - 8.4], [gx1 + 9.4, gz0 - 10.6]],
        [[gx0 - 2.8, gz0 - 2.4], [gx0 - 5.4, gz0 - 3.8], [gx0 - 7.2, gz0 - 6.8]],
      ];
      for (const run of crackRuns) {
        const ribbon = new THREE.Mesh(crackRibbonGeometry(run, 0.11), crackMat);
        ribbon.position.y = 0.04;
        ribbon.renderOrder = 1;
        this.scene.add(ribbon);
      }
    }

    // sastrugi wind ridges + pressure-ridge ice slabs outside the yard,
    // and drifts banked against hut, tank and crates (fitted ridge
    // geometry, snow/ice PBR, instanced)
    {
      const rand = mulberry(1234);
      const sastrugi = new THREE.InstancedMesh(sastrugiGeometry(), snowMat, 150);
      let placed = 0;
      while (placed < 150) {
        const x = -46 + rand() * 96, z = -34 + rand() * 68;
        if (Math.abs(x - 0.5) < 22.5 && Math.abs(z) < 15.5) continue; // keep yard clear
        if (z < -21 && rand() < 0.75) continue; // shoreline is slabs, not sastrugi
        const h = terrainHeight(x, z);
        if (h < -0.7) continue;
        this.dummy.position.set(x, h - 0.03, z);
        this.dummy.scale.set(1.6 + rand() * 3.2, 0.22 + rand() * 0.4, 0.55 + rand() * 0.8);
        this.dummy.rotation.set(0, -0.42 + (rand() - 0.5) * 0.35, 0); // wind-aligned
        this.dummy.updateMatrix();
        sastrugi.setMatrixAt(placed++, this.dummy.matrix);
      }
      sastrugi.receiveShadow = true;
      sastrugi.castShadow = true;
      this.scene.add(sastrugi);

      // low wind ridges inside the yard too (R9), kept off the melt
      // sheet, the hut/tank footprints and the trampled routes, so the
      // worked snow catches the low sun instead of reading as a slab
      const yardRidges = new THREE.InstancedMesh(sastrugiGeometry(), snowMat, 90);
      let yardPlaced = 0;
      let guard = 0;
      while (yardPlaced < 90 && guard++ < 4000) {
        const x = -19 + rand() * 39, z = -13 + rand() * 26;
        if (x > gx0 - 4.6 && x < gx1 + 4.6 && z > gz0 - 4.6 && z < gz1 + 4.6) continue;
        if (x > -18 && x < -4.5 && z > -5.5 && z < 6) continue; // hut + deck
        if (x > -7 && x < 1.5 && z > -9.5 && z < -4) continue; // tank
        if (Math.hypot(x - 6.4, z - 12.2) < 2.2) continue; // spawn
        if (Math.hypot(x + 3.4, z - 4.2) < 2.0) continue; // terminal
        this.dummy.position.set(x, -0.015, z);
        this.dummy.scale.set(1.1 + rand() * 2.0, 0.07 + rand() * 0.11, 0.4 + rand() * 0.5);
        this.dummy.rotation.set(0, -0.42 + (rand() - 0.5) * 0.3, 0);
        this.dummy.updateMatrix();
        yardRidges.setMatrixAt(yardPlaced++, this.dummy.matrix);
      }
      yardRidges.count = yardPlaced;
      yardRidges.receiveShadow = true;
      yardRidges.castShadow = true;
      this.scene.add(yardRidges);

      const slabMat = new THREE.MeshStandardMaterial({
        ...iceTex, roughness: 0.4, flatShading: true, envMapIntensity: 0.9,
      });
      slabMat.color.setRGB(1.28, 1.66, 2.08);
      const ridgeSpots: [number, number][] = [];
      for (let x = -44; x <= 46; x += 1.35) ridgeSpots.push([x + (rand() - 0.5), -21.5 - rand() * 5.5]);
      for (let x = -38; x <= 42; x += 1.8) ridgeSpots.push([x + (rand() - 0.5), -28.5 - rand() * 4]);
      for (let z = -14; z <= 16; z += 1.7) ridgeSpots.push([24.5 + rand() * 5, z + (rand() - 0.5)]);
      for (let z = -12; z <= 14; z += 2.1) ridgeSpots.push([-25.5 - rand() * 5, z + (rand() - 0.5)]);
      const ridges = new THREE.InstancedMesh(iceSlabGeometry(19), slabMat, ridgeSpots.length);
      ridgeSpots.forEach(([x, z], i) => {
        const h = Math.max(terrainHeight(x, z), -1.15);
        this.dummy.position.set(x, h - 0.02 + rand() * 0.12, z);
        this.dummy.scale.set(1.5 + rand() * 2.1, 0.42 + rand() * 0.65, 1.0 + rand() * 1.3);
        this.dummy.rotation.set((rand() - 0.5) * 0.45, rand() * Math.PI, (rand() - 0.5) * 0.45);
        this.dummy.updateMatrix();
        ridges.setMatrixAt(i, this.dummy.matrix);
      });
      ridges.receiveShadow = true;
      ridges.castShadow = true;
      this.scene.add(ridges);
    }

    // open water north + faceted icebergs (custom jagged geometry)
    {
      // R10: a north-only water plane. The old radius-320 disc ran under
      // the whole yard at y=-1.05, so it showed inside the pit as a flat
      // blue-grey layer partway down that the player fell straight through.
      // Gerstner-ish ripple normals: summed sine chop baked to a
      // tiling normal map, scrolled in render (no vertex cost)
      this.waterNormal = makeRippleNormalTexture();
      const water = new THREE.Mesh(new THREE.PlaneGeometry(680, 260),
        new THREE.MeshStandardMaterial({
          color: 0x3d6488, roughness: 0.07, metalness: 0.05,
          envMapIntensity: 1.9, transparent: true, opacity: 0.96,
          normalMap: this.waterNormal, normalScale: new THREE.Vector2(0.55, 0.55),
        }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, -1.05, -160); // z from -30 to the horizon
      this.scene.add(water);
      // low-sun glitter path across the water toward the station
      const glitter = new THREE.Mesh(new THREE.PlaneGeometry(95, 20),
        new THREE.MeshBasicMaterial({
          color: 0xffbe82, transparent: true, opacity: 0.16, map: softSprite(),
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
      glitter.rotation.x = -Math.PI / 2;
      glitter.rotation.z = 0.5;
      glitter.position.set(-30, -0.98, -64);
      glitter.renderOrder = 1;
      this.scene.add(glitter);
      const bergMat = new THREE.MeshStandardMaterial({
        ...iceTex, vertexColors: true, roughness: 0.38, flatShading: true, envMapIntensity: 0.9,
      });
      bergMat.color.setRGB(0.92, 1.04, 1.18);
      const rand = mulberry(99);
      const bergGeos = [icebergGeometry(3), icebergGeometry(11), icebergGeometry(23)];
      for (let i = 0; i < 18; i++) {
        const berg = new THREE.Mesh(bergGeos[i % 3] as THREE.BufferGeometry, bergMat);
        const north = i < 13;
        berg.position.set(
          north ? -78 + rand() * 165 : 46 + rand() * 55,
          -1.05,
          north ? -38 - rand() * 62 : -36 + rand() * 58,
        );
        berg.scale.set(3.5 + rand() * 9, 2.4 + rand() * 4.6, 3.5 + rand() * 7);
        berg.rotation.y = rand() * Math.PI * 2;
        this.scene.add(berg);
      }
      // grounded bergs / ice foot along the shoreline shelf
      for (let i = 0; i < 7; i++) {
        const berg = new THREE.Mesh(bergGeos[i % 3] as THREE.BufferGeometry, bergMat);
        berg.position.set(-40 + i * 13 + rand() * 5, -0.75, -27 - rand() * 6);
        berg.scale.set(3.2 + rand() * 4.2, 1.05 + rand() * 1.25, 3.0 + rand() * 3.4);
        berg.rotation.y = rand() * Math.PI * 2;
        berg.castShadow = true;
        this.scene.add(berg);
      }
    }
    // bedrock floor + pit shaft walls
    const floor = new THREE.Mesh(new THREE.BoxGeometry(NX + 2, 1, NZ + 2),
      new THREE.MeshStandardMaterial({ ...rockTex, color: 0x66798c, roughness: 1 }));
    floor.position.set(OX + NX / 2, -NY - 0.5, OZ + NZ / 2);
    this.scene.add(floor);
    const shaftMat = new THREE.MeshStandardMaterial({
      ...rockTexBig, color: 0x3f6d94, roughness: 0.85,
      emissive: 0x0a2438, emissiveIntensity: 0.35,
    });
    // R10: four inward-facing wall planes only. The old BackSide box also
    // rendered its top face from inside the pit: a flat ceiling at y=0
    // spanning the shaft that never melted away.
    {
      const cx = OX + NX / 2, cz = OZ + NZ / 2, hw = NX / 2 + 0.2, hd = NZ / 2 + 0.2;
      const walls: [number, number, number, number][] = [
        // width, x, z, rotationY (normal pointing into the shaft)
        [NX + 0.4, cx, cz - hd, 0],
        [NX + 0.4, cx, cz + hd, Math.PI],
        [NZ + 0.4, cx - hw, cz, Math.PI / 2],
        [NZ + 0.4, cx + hw, cz, -Math.PI / 2],
      ];
      for (const [w, x, z, ry] of walls) {
        const wallGeo = new THREE.PlaneGeometry(w, NY);
        const wuv = wallGeo.getAttribute("uv") as THREE.BufferAttribute;
        for (let i = 0; i < wuv.count; i++) wuv.setY(i, wuv.getY(i) * (NY / w));
        const wall = new THREE.Mesh(wallGeo, shaftMat);
        wall.position.set(x, -NY / 2, z);
        wall.rotation.y = ry;
        this.scene.add(wall);
      }
    }

    // --- mountain ring: displaced ridge terrain, rock on steeps, snow on
    // flats and summits, warm sunset faces to the north-west ---
    {
      const ANG = 300, RAD = 22;
      const positions: number[] = [];
      const colors: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const cRock = new THREE.Color(0x526a86);
      const cMid = new THREE.Color(0xaecbe6);
      const cSnow = new THREE.Color(0xf7f3ee);
      const cWarm = new THREE.Color(0xffd2a6);
      const heights: number[][] = [];
      for (let a = 0; a <= ANG; a++) {
        const theta = (a / ANG) * Math.PI * 2;
        const dirX = Math.cos(theta), dirZ = Math.sin(theta);
        const sector = 0.6 + 0.58 * Math.max(0, -dirZ * 0.72 - dirX * 0.45);
        const peak = (25 + fbm(Math.cos(theta) * 2.4 + 9, Math.sin(theta) * 2.4 + 9) * 31) * sector;
        heights.push([]);
        for (let r = 0; r <= RAD; r++) {
          const t = r / RAD;
          const radius = 98 + t * 165 + fbm(theta * 3.1, t * 2) * 12;
          const profile = Math.sin(Math.min(t * 1.3, 1) * Math.PI * 0.6);
          const jag = 1 + (fbm(theta * 15, t * 5.5) - 0.5) * 0.95;
          const h = Math.max(-2.5, peak * profile * jag - t * t * 16);
          (heights[a] as number[]).push(h);
          positions.push(dirX * radius, h, dirZ * radius);
          uvs.push(a * 0.6, t * 7);
          const prevH = r > 0 ? ((heights[a] as number[])[r - 1] as number) : h;
          const steep = THREE.MathUtils.clamp(Math.abs(h - prevH) / 7, 0, 1);
          const snowLine = THREE.MathUtils.clamp(
            (h - 5) / 20 + (fbm(theta * 22, t * 9) - 0.5) * 0.6 - steep * 0.55, 0, 1);
          this.tmpColor.copy(cRock).lerp(cMid, THREE.MathUtils.clamp(h / 24, 0, 1) * (1 - steep * 0.6))
            .lerp(cSnow, snowLine);
          if (dirX < -0.2 && dirZ < 0.25) this.tmpColor.lerp(cWarm, 0.2 * snowLine);
          colors.push(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
        }
      }
      for (let a = 0; a < ANG; a++) for (let r = 0; r < RAD; r++) {
        const i0 = a * (RAD + 1) + r, i1 = (a + 1) * (RAD + 1) + r;
        indices.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mountainMat = new THREE.MeshStandardMaterial({
        map: snowTex.map,
        ...(rockTexBig.normalMap ? { normalMap: rockTexBig.normalMap } : {}),
        ...(rockTexBig.roughnessMap ? { roughnessMap: rockTexBig.roughnessMap } : {}),
        vertexColors: true, roughness: 0.9,
        normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.5,
      });
      mountainMat.color.setRGB(1.14, 1.16, 1.22);
      const mountains = new THREE.Mesh(geo, mountainMat);
      this.scene.add(mountains);
    }

    // --- sky: sunset HDRI background + environment, aurora, stars, sun glow ---
    new THREE.TextureLoader().load(skySunset, (tex) => {
      if (this.disposed) return;
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      this.scene.background = tex;
      this.scene.backgroundIntensity = 1.05;
      this.scene.backgroundBlurriness = 0.04;
      // rotate the sunset to the north-west, behind hut and tank
      this.scene.backgroundRotation.set(0, 5.49, 0);
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const env = pmrem.fromEquirectangular(tex);
      this.scene.environment = env.texture;
      this.scene.environmentIntensity = 0.52;
      this.scene.environmentRotation.set(0, 5.49, 0);
      pmrem.dispose();
    });
    {
      const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xffbe82, transparent: true, opacity: 0.42,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
      }));
      sunGlow.scale.set(125, 82, 1);
      sunGlow.position.set(-118, 19, -108);
      sunGlow.renderOrder = -1;
      this.scene.add(sunGlow);
      // warm horizon band behind hut and tank, peach against blue ice
      const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xff9e66, transparent: true, opacity: 0.17,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
      }));
      horizonGlow.scale.set(205, 38, 1);
      horizonGlow.position.set(-72, 8, -158);
      horizonGlow.renderOrder = -1;
      this.scene.add(horizonGlow);
      // stars in the upper sky
      const starN = 700;
      const starPos = new Float32Array(starN * 3);
      const rand = mulberry(4242);
      for (let i = 0; i < starN; i++) {
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(1 - rand() * 0.72);
        const r = 280;
        starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        starPos[i * 3 + 1] = r * Math.cos(ph) + 8;
        starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        color: 0xdceeff, size: 1.3, sizeAttenuation: false, transparent: true,
        opacity: 0.55, map: softSprite(), depthWrite: false, fog: false,
      }));
      stars.name = "stars";
      this.scene.add(stars);
      // aurora ribbons, north-east sky like the concept
      const auroraTex = makeAuroraTexture();
      const ribbonSpecs: [number, number, number, number, number][] = [
        [62, 66, -168, 0.42, 0.95],
        [28, 86, -188, 0.24, 0.72],
        [-38, 78, -198, 0.05, 0.5],
      ];
      for (const [x, y, z, ry, op] of ribbonSpecs) {
        const geo = new THREE.PlaneGeometry(240, 40, 48, 1);
        const p = geo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const px = p.getX(i);
          p.setY(i, p.getY(i) + Math.sin(px / 42) * 7);
          p.setZ(i, Math.sin(px / 58) * 13);
        }
        geo.computeVertexNormals();
        const mat = new THREE.MeshBasicMaterial({
          map: auroraTex.clone(), transparent: true, opacity: op,
          blending: THREE.AdditiveBlending, depthWrite: false,
          side: THREE.DoubleSide, fog: false,
        });
        mat.map?.wrapS && (mat.map.wrapS = THREE.RepeatWrapping);
        this.auroraMats.push(mat);
        const ribbon = new THREE.Mesh(geo, mat);
        ribbon.position.set(x, y, z);
        ribbon.rotation.set(0.16, ry, 0.06);
        ribbon.name = "aurora";
        this.scene.add(ribbon);
      }
    }

    // --- yard boundary: wind-built drift ridge bank + rope fence, plus
    // drifts banked against hut walls, tank saddles and crate stacks ---
    {
      const rand = mulberry(17);
      // [x, z, rotationY, length, height, width]
      const spots: [number, number, number, number, number, number][] = [];
      for (let x = -19; x <= 20; x += 3.1) {
        spots.push([x, -14.1, 0, 4.4, 0.62, 3.3], [x, 14.1, 0, 4.4, 0.56, 3.1]);
      }
      for (let z = -11; z <= 12; z += 3.1) {
        spots.push([-20.1, z, Math.PI / 2, 4.4, 0.62, 3.3], [21.1, z, Math.PI / 2, 4.4, 0.58, 3.2]);
      }
      // banked against structures (fitted to each wall run)
      spots.push(
        [-11.5, 5.55, 0, 8.6, 0.85, 1.7],   // hut south wall
        [-11.5, -4.25, 0, 8.2, 1.0, 1.9],   // hut north wall
        [-16.9, 0.4, Math.PI / 2, 8.4, 0.95, 1.8], // hut west wall
        [-2.6, -5.05, 0, 6.4, 0.62, 1.5],   // tank south side
        [-2.6, -8.15, 0, 6.0, 0.78, 1.7],   // tank north side
        [-6.25, 8.75, 0, 2.6, 0.55, 1.3],   // crate/barrel stack
        [-5.5, 7.15, Math.PI / 2, 2.2, 0.5, 1.2], // locked crate
        [-3.4, 5.05, 0, 1.9, 0.34, 1.0],    // terminal base
        [-4.6, 6.35, 0, 1.8, 0.4, 1.1],     // generator
        [18.3, -6.5, 0, 2.4, 0.55, 1.4],    // east crate stack
      );
      const drifts = new THREE.InstancedMesh(driftRidgeGeometry(), snowMat, spots.length);
      spots.forEach(([x, z, ry, len, hgt, wid], i) => {
        this.dummy.position.set(x + (rand() - 0.5) * 0.35, -0.04, z + (rand() - 0.5) * 0.35);
        this.dummy.scale.set(len * (0.9 + rand() * 0.25), hgt * (0.82 + rand() * 0.4), wid * (0.9 + rand() * 0.25));
        this.dummy.rotation.set(0, ry + (rand() - 0.5) * 0.14, 0);
        this.dummy.updateMatrix();
        drifts.setMatrixAt(i, this.dummy.matrix);
      });
      drifts.receiveShadow = true;
      drifts.castShadow = true;
      this.scene.add(drifts);
      // weathered posts + sagging rope, east and south edges
      const postMat = new THREE.MeshStandardMaterial({ ...woodTex, color: 0x9a7a56, roughness: 0.9, normalScale: new THREE.Vector2(0.9, 0.9) });
      const ropeMat = new THREE.MeshStandardMaterial({ color: 0x4c4238, roughness: 1 });
      const fenceRun = (pts: [number, number][]) => {
        const tops: THREE.Vector3[] = [];
        for (const [x, z] of pts) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.25, 8), postMat);
          post.position.set(x, 0.58, z);
          post.rotation.z = (rand() - 0.5) * 0.09;
          post.castShadow = true;
          this.scene.add(post);
          tops.push(new THREE.Vector3(x, 1.14, z));
        }
        for (let i = 0; i < tops.length - 1; i++) {
          const a = tops[i] as THREE.Vector3, b = tops[i + 1] as THREE.Vector3;
          const mid = a.clone().lerp(b, 0.5); mid.y -= 0.17;
          const rope = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 10, 0.022, 6), ropeMat);
          this.scene.add(rope);
        }
      };
      const east: [number, number][] = [];
      for (let z = -12; z <= 12; z += 3.4) east.push([19.7, z]);
      fenceRun(east);
      const south: [number, number][] = [];
      for (let x = -18; x <= 19; x += 3.7) south.push([x, 12.9]);
      fenceRun(south);
    }

    // disturbed snow / footprints on the worked paths
    {
      const fpGeo = new THREE.PlaneGeometry(0.2, 0.32);
      const fpMat = new THREE.MeshBasicMaterial({
        map: blobTex, color: 0x8fb0cc, transparent: true, opacity: 0.2, depthWrite: false,
      });
      const paths: [number, number, number, number][] = [
        [6.2, 11.8, -4.55, 2.4], [-4.55, 2.4, -0.6, -0.5], [-4.55, 2.4, -2.6, -4.6],
        [6.2, 11.8, 7.5, 8.6], [-4.55, 2.4, -5.5, 6.3], [-5.2, 1.2, -4.55, 2.4],
      ];
      const pts: [number, number, number][] = [];
      const rand = mulberry(31);
      for (const [x0, z0, x1, z1] of paths) {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.floor(len / 0.62);
        for (let i = 0; i < steps; i++) {
          const t = i / steps;
          const side = i % 2 === 0 ? 0.17 : -0.17;
          const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
          pts.push([
            x0 + (x1 - x0) * t - dz * side + (rand() - 0.5) * 0.12,
            z0 + (z1 - z0) * t + dx * side + (rand() - 0.5) * 0.12,
            Math.atan2(dx, dz),
          ]);
        }
      }
      const prints = new THREE.InstancedMesh(fpGeo, fpMat, pts.length);
      pts.forEach(([x, z, a], i) => {
        this.dummy.position.set(x, 0.015, z);
        this.dummy.rotation.set(-Math.PI / 2, 0, a);
        this.dummy.scale.setScalar(0.9 + rand() * 0.35);
        this.dummy.updateMatrix();
        prints.setMatrixAt(i, this.dummy.matrix);
      });
      prints.renderOrder = 1;
      this.scene.add(prints);
      // snow sparkle
      const sparkN = 650;
      const sparkPos = new Float32Array(sparkN * 3);
      for (let i = 0; i < sparkN; i++) {
        // R10: keep sparkle off the melt block so nothing floats over the pit
        let sx = -18 + rand() * 38;
        let sz = -12 + rand() * 24;
        while (sx > gx0 - 0.3 && sx < gx1 + 0.3 && sz > gz0 - 0.3 && sz < gz1 + 0.3) {
          sx = -18 + rand() * 38;
          sz = -12 + rand() * 24;
        }
        sparkPos[i * 3] = sx;
        sparkPos[i * 3 + 1] = 0.04;
        sparkPos[i * 3 + 2] = sz;
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
      const sparkle = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
        color: 0xffffff, size: 0.045, transparent: true, opacity: 0.5,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sparkle.name = "sparkle";
      this.scene.add(sparkle);
    }

    // --- melt zone markers: snow lip, worn border, flags, red X ---
    {
      const lipSpots: [number, number, number][] = [];
      for (let x = gx0 + 0.6; x <= gx1 - 0.4; x += 2.3) {
        lipSpots.push([x, gz0 - 0.72, 0], [x, gz1 + 0.72, 0]);
      }
      for (let z = gz0 + 0.6; z <= gz1 - 0.4; z += 2.3) {
        lipSpots.push([gx0 - 0.72, z, Math.PI / 2], [gx1 + 0.72, z, Math.PI / 2]);
      }
      const lip = new THREE.InstancedMesh(driftRidgeGeometry(), snowMat, lipSpots.length);
      const rand = mulberry(53);
      lipSpots.forEach(([x, z, ry], i) => {
        this.dummy.position.set(x + (rand() - 0.5) * 0.25, -0.03, z + (rand() - 0.5) * 0.25);
        this.dummy.scale.set(2.6 + rand() * 0.6, 0.08 + rand() * 0.06, 1.05 + rand() * 0.35);
        this.dummy.rotation.set(0, ry + (rand() - 0.5) * 0.16, 0);
        this.dummy.updateMatrix();
        lip.setMatrixAt(i, this.dummy.matrix);
      });
      lip.receiveShadow = true;
      lip.castShadow = true;
      this.scene.add(lip);

      // painted marker line + red X: flat dye strips on the snow, crisp
      // edges, no raised slab geometry (R9)
      const borderMat = new THREE.MeshStandardMaterial({
        color: 0xc93324, roughness: 0.94, emissive: 0x5e0f06, emissiveIntensity: 0.22,
        transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -2,
      });
      this.markerMats.push(borderMat);
      const dashGeo = new THREE.PlaneGeometry(1.05, 0.17);
      const borderRun = (x0: number, z0: number, x1: number, z1: number) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const ang = Math.atan2(z1 - z0, x1 - x0);
        for (let t = 0.55; t < len; t += 1.45) {
          const m = new THREE.Mesh(dashGeo, borderMat);
          m.rotation.set(-Math.PI / 2, 0, -ang);
          m.position.set(x0 + Math.cos(ang) * t, 0.04, z0 + Math.sin(ang) * t);
          m.receiveShadow = true;
          m.renderOrder = 1;
          this.scene.add(m);
        }
      };
      borderRun(gx0 - 0.28, gz0 - 0.2, gx1 + 0.28, gz0 - 0.2);
      borderRun(gx0 - 0.28, gz1 + 0.2, gx1 + 0.28, gz1 + 0.2);
      borderRun(gx0 - 0.2, gz0 - 0.28, gx0 - 0.2, gz1 + 0.28);
      borderRun(gx1 + 0.2, gz0 - 0.28, gx1 + 0.2, gz1 + 0.28);
      const xMat = new THREE.MeshStandardMaterial({
        color: 0xd8261a, roughness: 0.94, emissive: 0x6e0f06, emissiveIntensity: 0.26,
        transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3,
      });
      this.markerMats.push(xMat);
      // BUILD R24 colourblind markers: a white underlay X (shape +
      // luminance cue, not hue alone) shown only in that mode, when
      // the dye switches to Okabe-Ito blue. See setColourblindMarkers.
      const underMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.95,
        polygonOffset: true, polygonOffsetFactor: -2,
      });
      for (const rot of [Math.PI / 4, -Math.PI / 4]) {
        const under = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 0.72), underMat);
        under.rotation.set(-Math.PI / 2, 0, rot);
        under.position.set(OX + NX / 2, 0.048, OZ + NZ / 2);
        under.renderOrder = 1;
        under.visible = false;
        this.markerUnderlay.push(under);
        this.scene.add(under);
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.44), xMat);
        strip.rotation.set(-Math.PI / 2, 0, rot);
        strip.position.set(OX + NX / 2, 0.055, OZ + NZ / 2);
        strip.name = "meltX";
        strip.renderOrder = 1;
        this.meltXStrips.push(strip);
        this.scene.add(strip);
      }
      // marker flags: thin pole, tapered cloth, flutter in render()
      const flagMat = new THREE.MeshStandardMaterial({
        map: makeFlagTexture(), roughness: 0.88, side: THREE.DoubleSide,
        emissive: 0x5e0a06, emissiveIntensity: 0.28,
      });
      const flagSpots: [number, number][] = [
        [gx0 - 0.5, gz0 - 0.5], [gx1 + 0.5, gz0 - 0.5],
        [gx1 + 0.5, gz1 + 0.5], [gx1 + 0.5, 0],
        [(gx0 + gx1) / 2, gz0 - 0.5], [(gx0 + gx1) / 2 + 3.5, gz1 + 0.5],
      ];
      for (const [fx, fz] of flagSpots) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 1.95, 8),
          new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.6, metalness: 0.3 }));
        pole.position.set(fx, 0.97, fz);
        pole.rotation.z = (rand() - 0.5) * 0.06;
        pole.castShadow = true;
        this.scene.add(pole);
        blob(fx, fz, 0.85, 0.85, 0.34, 0.03);
        const clothGeo = new THREE.PlaneGeometry(0.74, 0.46, 6, 1);
        const cp = clothGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < cp.count; i++) {
          const t = (cp.getX(i) + 0.37) / 0.74;
          cp.setY(i, cp.getY(i) * (1 - t * 0.72) - t * 0.05);
          cp.setZ(i, Math.sin(t * 4.2) * 0.045 * t);
        }
        clothGeo.computeVertexNormals();
        const flag = new THREE.Mesh(clothGeo, flagMat);
        flag.position.set(fx + 0.38, 1.72, fz);
        flag.castShadow = true;
        flag.userData.phase = rand() * 6.28;
        flag.userData.base = new Float32Array(cp.array as Float32Array);
        this.flags.push(flag);
        this.scene.add(flag);
      }
    }

    // --- station module (BUILD R14, Proposal A): authentic Antarctic
    // research module on tall stilts, matte international-orange and
    // cream insulated panels, rounded corners, riveted seams, round
    // portholes with warm glow, south walkway + east deck with
    // railings and stairs, roof vents and antenna, icicles, drifts,
    // STATION 01 signs. Same footprint, deck, steps, door lane and
    // chimney position as the R12 shack, so colliders, spawn
    // composition and chimney smoke are preserved. World coordinates:
    // body x -16.8..-7.8, z -3.7..3.5, floor y 1.55, roof y ~5.3;
    // south walkway z 3.5..5.2, east deck x -7.88..-5.41. ---
    {
      const hut = new THREE.Group();
      this.scene.add(hut);
      const add = (mesh: THREE.Mesh, x: number, y: number, z: number, shadow = true) => {
        mesh.position.set(x, y, z);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        hut.add(mesh);
        return mesh;
      };
      const skinLong = new THREE.MeshStandardMaterial({
        map: makeModuleSkinTexture("long"), roughness: 0.88, metalness: 0.05, envMapIntensity: 0.25,
        ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
      });
      const skinEnd = new THREE.MeshStandardMaterial({
        map: makeModuleSkinTexture("end"), roughness: 0.88, metalness: 0.05, envMapIntensity: 0.25,
        ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
      });
      const creamBody = new THREE.MeshStandardMaterial({
        color: 0xe8ddc8, roughness: 0.9, metalness: 0.04, envMapIntensity: 0.22,
        ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
      });
      const deckMat = new THREE.MeshStandardMaterial({ ...paintedTex, color: 0x6e5a44, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 });
      const padMat2 = new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x9aa7b2, roughness: 0.92, metalness: 0.08 });

      // tall stilts with foot pads and cross bracing (south + east faces)
      const stiltX = [-16.2, -13.8, -11.4, -9.0, -7.95];
      for (const lx of stiltX) for (const lz of [-3.2, -0.1, 3.2]) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 10), darkSteel), lx, 0.78, lz);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.13, 0.66), padMat2), lx, 0.04, lz, false);
        const collar = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), lx, -0.02, lz, false);
        collar.scale.set(1.3, 0.36, 1.1);
        collar.rotation.y = lx * 0.7 + lz;
      }
      const brace = (x0: number, z0: number, x1: number, z1: number) => {
        const len = Math.hypot(x1 - x0, 1.35, z1 - z0);
        const m = add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 7), steelMat),
          (x0 + x1) / 2, 0.82, (z0 + z1) / 2, false);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(x1 - x0, 1.35, z1 - z0).normalize());
        const m2 = add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 7), steelMat),
          (x0 + x1) / 2, 0.82, (z0 + z1) / 2, false);
        m2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(x1 - x0, -1.35, z1 - z0).normalize());
      };
      for (let i = 0; i < stiltX.length - 1; i++) {
        brace(stiltX[i] as number, 3.2, stiltX[i + 1] as number, 3.2);
        brace(stiltX[i] as number, -3.2, stiltX[i + 1] as number, -3.2);
      }
      brace(-7.95, -3.2, -7.95, -0.1);
      brace(-7.95, -0.1, -7.95, 3.2);
      // insulated service pipes slung under the floor, junction boxes
      const underPipe = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 8.4, 10), blueMetal), -12.3, 1.28, 2.6, false);
      underPipe.rotation.z = Math.PI / 2;
      const underPipe2 = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8.4, 9), darkSteel), -12.3, 1.12, 2.85, false);
      underPipe2.rotation.z = Math.PI / 2;
      for (const jx of [-15.2, -11.8, -8.8]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.24), darkSteel), jx, 1.05, 3.35, false);
      }

      // module body: rounded-corner shell + riveted panel skins
      add(new THREE.Mesh(new RoundedBoxGeometry(9, 3.3, 7.2, 3, 0.18), creamBody), -12.3, 3.2, -0.1);
      const skinS = add(new THREE.Mesh(new THREE.PlaneGeometry(8.66, 3.06), skinLong), -12.3, 3.2, 3.515, false);
      void skinS;
      const skinN = add(new THREE.Mesh(new THREE.PlaneGeometry(8.66, 3.06), skinLong), -12.3, 3.2, -3.715, false);
      skinN.rotation.y = Math.PI;
      const skinE = add(new THREE.Mesh(new THREE.PlaneGeometry(6.86, 3.06), skinEnd), -7.785, 3.2, -0.1, false);
      skinE.rotation.y = Math.PI / 2;
      const skinW = add(new THREE.Mesh(new THREE.PlaneGeometry(6.86, 3.06), skinEnd), -16.815, 3.2, -0.1, false);
      skinW.rotation.y = -Math.PI / 2;
      // rounded international-orange corner posts + lower band + top trim
      for (const [cx, cz] of [[-16.72, -3.62], [-16.72, 3.42], [-7.88, -3.62], [-7.88, 3.42]] as const) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 3.3, 14), orangePaint), cx, 3.2, cz);
      }
      add(new THREE.Mesh(new THREE.BoxGeometry(9.06, 0.52, 0.1), orangePaint), -12.3, 1.82, 3.52, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(9.06, 0.52, 0.1), orangePaint), -12.3, 1.82, -3.72, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 7.26), orangePaint), -7.79, 1.82, -0.1, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 7.26), orangePaint), -16.81, 1.82, -0.1, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.14, 7.3), darkSteel), -12.3, 4.82, -0.1, false);
      // floor slab edge under the body
      add(new THREE.Mesh(new THREE.BoxGeometry(9.15, 0.18, 7.35), darkSteel), -12.3, 1.5, -0.1);

      // shallow curved roof: two snow-loaded slabs to a centre ridge,
      // orange eave trim, gutter on the south edge
      for (const side of [-1, 1]) {
        const slab = add(new THREE.Mesh(new RoundedBoxGeometry(9.35, 0.16, 3.95, 2, 0.06), roofMat),
          -12.3, 5.08, -0.1 + side * 1.82);
        slab.rotation.x = side * 0.13;
        const cap = add(new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.12, 3.7), snowMat),
          -12.3, 5.2, -0.1 + side * 1.8, false);
        cap.rotation.x = side * 0.13;
        add(new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.16, 0.1), orangePaint),
          -12.3, 4.92, -0.1 + side * 3.72, false);
      }
      add(new THREE.Mesh(new THREE.BoxGeometry(9.35, 0.14, 0.3), darkSteel), -12.3, 5.32, -0.1, false);
      const gutter = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 9.2, 10, 1, true), darkSteel), -12.3, 4.78, 3.78, false);
      gutter.rotation.z = Math.PI / 2;
      const downspout = add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 4.5, 8), darkSteel), -8.05, 2.5, 3.78, false);
      void downspout;
      // roof vents: two louvred boxes + east vent stack with cap
      for (const vx of [-13.6, -10.4]) {
        add(new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.42, 0.8, 2, 0.06), darkSteel), vx, 5.42, -0.9);
        for (let i = 0; i < 3; i++) {
          const louvre = add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.06), steelMat), vx, 5.32 + i * 0.13, -0.48, false);
          louvre.rotation.x = 0.6;
        }
        const ventSnow = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), vx, 5.64, -0.9, false);
        ventSnow.scale.set(1.15, 0.16, 0.8);
      }
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.05, 12), steelMat), -8.6, 5.5, -2.6);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.26, 0.2, 14), darkSteel), -8.6, 6.12, -2.6);
      // chimney stack at its preserved position (smoke in render)
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.5, 0.4, 12), darkSteel), -14.4, 5.3, -1.45, false);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 3.1, 12), darkSteel), -14.4, 6.95, -1.45);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.34, 0.26, 14), steelMat), -14.4, 8.62, -1.45);
      // roof antenna mast with cross arms, dish and beacon
      add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), darkSteel), -8.3, 5.02, 2.9, false);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 2.9, 8), steelMat), -8.3, 6.5, 2.9, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.04, 0.04), steelMat), -8.3, 7.6, 2.9, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), steelMat), -8.3, 7.2, 2.9, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.035, 0.035), steelMat), -8.3, 6.85, 2.9, false);
      const dishProfile: THREE.Vector2[] = [];
      for (let i = 0; i <= 10; i++) {
        const r = (i / 10) * 0.42;
        dishProfile.push(new THREE.Vector2(Math.max(r, 0.001), r * r * 0.62));
      }
      const roofDish = add(new THREE.Mesh(new THREE.LatheGeometry(dishProfile, 22),
        new THREE.MeshStandardMaterial({ color: 0xdde6ee, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide })),
        -8.05, 6.3, 2.9, false);
      roofDish.rotation.set(0.9, 0, -1.15);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.14, 10),
        new THREE.MeshBasicMaterial({ color: 0xff5a4e })), -8.3, 8.03, 2.9, false);

      // round portholes: steel rim, warm lit glass, frost ring, bolts, glow
      const winTex = makeWindowTexture();
      const winMat = new THREE.MeshBasicMaterial({ map: winTex });
      winMat.color.setRGB(1.3, 1.16, 0.96); // warm interior glow
      const frostMat = new THREE.MeshStandardMaterial({ color: 0xe8f2f8, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 });
      const porthole = (x: number, y: number, z: number, ry: number, r = 0.34) => {
        const grp = new THREE.Group();
        grp.position.set(x, y, z);
        grp.rotation.y = ry;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 10, 26), darkSteel);
        rim.castShadow = true;
        grp.add(rim);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(r - 0.02, 26), winMat);
        glass.position.z = 0.015;
        grp.add(glass);
        const frost = new THREE.Mesh(new THREE.TorusGeometry(r - 0.07, 0.028, 8, 26), frostMat);
        frost.position.z = 0.03;
        grp.add(frost);
        const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.04, r * 2 - 0.06, 0.03), darkSteel);
        mullV.position.z = 0.035;
        grp.add(mullV);
        const mullH = new THREE.Mesh(new THREE.BoxGeometry(r * 2 - 0.06, 0.04, 0.03), darkSteel);
        mullH.position.z = 0.035;
        grp.add(mullH);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.26;
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 8), steelMat);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.045);
          grp.add(bolt);
        }
        const sill = new THREE.Mesh(driftRidgeGeometry(), snowMat);
        sill.scale.set(r * 2.1, 0.13, 0.3);
        sill.position.set(0, -r - 0.06, 0.08);
        grp.add(sill);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          color: 0xffb763, transparent: true, opacity: 0.44,
          map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        glow.scale.setScalar(r * 4.8);
        glow.position.z = 0.32;
        grp.add(glow);
        hut.add(grp);
      };
      for (const px of [-15.4, -13.2, -10.6, -8.7]) porthole(px, 3.55, 3.54, 0);
      for (const px of [-15.0, -12.3, -9.6]) porthole(px, 3.55, -3.74, Math.PI);
      for (const pz of [-1.8, 0.6]) porthole(-16.84, 3.55, pz, -Math.PI / 2);
      for (const pz of [-2.2, 2.6]) porthole(-7.76, 3.55, pz, Math.PI / 2);

      // STATION 01 signs, south face and over the east door
      const signS = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture("STATION 01", "RESEARCH MODULE") }));
      signS.position.set(-11.95, 4.38, 3.54);
      hut.add(signS);
      const signE = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.39),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture("STATION 01", "MELTWATER CREW") }));
      signE.position.set(-7.76, 4.38, 0.85);
      signE.rotation.y = Math.PI / 2;
      hut.add(signE);

      // orange east door with porthole, lever, hinges, kick plate
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.62, 1.24), darkSteel), -7.8, 2.86, 0.85, false);
      add(new THREE.Mesh(new RoundedBoxGeometry(0.13, 2.5, 1.1, 2, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xc24e12, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.3,
          ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}) })), -7.74, 2.82, 0.85);
      porthole(-7.66, 3.62, 0.85, Math.PI / 2, 0.21);
      const leverBase = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), steelMat), -7.65, 2.72, 0.42, false);
      leverBase.rotation.z = Math.PI / 2;
      const lever = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.34), steelMat), -7.6, 2.72, 0.57, false);
      lever.rotation.x = 0.1;
      for (const hy of [1.95, 2.85, 3.75]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.1), darkSteel), -7.66, hy, 1.42, false);
      }
      add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 1.02),
        new THREE.MeshStandardMaterial({ color: 0x6b7a88, roughness: 0.75, metalness: 0.35, envMapIntensity: 0.3 })),
        -7.66, 1.85, 0.85, false);
      // wall vent + conduit on the east face
      add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.9), darkSteel), -7.72, 2.2, -2.9, false);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.1, 8), darkSteel), -7.7, 3.2, 1.85, false);

      // south walkway terrace with railings (visual; inside the cabin
      // collider footprint, reached in fiction from the module door)
      add(new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.16, 1.72), deckMat), -12.3, 1.43, 4.36);
      for (let px = -16.6; px <= -8.0; px += 0.42) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 1.68), darkSteel), px, 1.52, 4.36, false);
      }
      for (const lx of stiltX) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 9), darkSteel), lx, 0.72, 5.05);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), padMat2), lx, 0.04, 5.05, false);
      }
      const railRun = (x0: number, z0: number, x1: number, z1: number, baseY = 1.51) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        for (const ry of [0.52, 0.98]) {
          const rail = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), steelMat),
            (x0 + x1) / 2, baseY + ry, (z0 + z1) / 2, false);
          rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(x1 - x0, 0, z1 - z0).normalize());
        }
        const posts = Math.max(2, Math.round(len / 1.15));
        for (let i = 0; i <= posts; i++) {
          const t = i / posts;
          add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.0, 8), steelMat),
            x0 + (x1 - x0) * t, baseY + 0.5, z0 + (z1 - z0) * t, false);
        }
      };
      railRun(-16.72, 5.16, -7.88, 5.16);
      railRun(-16.72, 3.55, -16.72, 5.16);
      const terraceSnow = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), -14.6, 1.52, 4.85, false);
      terraceSnow.scale.set(3.6, 0.2, 0.7);

      // east deck (preserved footprint) with plank grooves, posts,
      // railings with a gap at the steps, and the four entry steps
      add(new THREE.Mesh(new THREE.BoxGeometry(2.47, 0.16, 9.5), deckMat), -6.645, 1.43, 0.65);
      for (let pz = -3.9; pz <= 5.2; pz += 0.42) {
        add(new THREE.Mesh(new THREE.BoxGeometry(2.43, 0.025, 0.045), darkSteel), -6.645, 1.52, pz, false);
      }
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 9.55), darkSteel), -5.44, 1.4, 0.65, false);
      for (const lz of [-3.7, -1.2, 2.6, 5.0]) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 9), darkSteel), -5.62, 0.72, lz);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), padMat2), -5.62, 0.04, lz, false);
      }
      railRun(-5.5, -4.02, -5.5, 0.02);
      railRun(-5.5, 1.68, -5.5, 5.32);
      railRun(-7.8, -4.02, -5.5, -4.02);
      railRun(-5.5, 5.32, -7.8, 5.32);
      // steps down east, treads matching the step colliders
      const stepTops: [number, number][] = [[-6.25, 1.25], [-5.82, 0.9], [-5.38, 0.55], [-4.93, 0.2]];
      for (const [sx, top] of stepTops) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 1.49), deckMat), sx, top - 0.05, 0.845);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.08, top, 0.08), darkSteel), sx + 0.36, top / 2, 0.18, false);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.08, top, 0.08), darkSteel), sx + 0.36, top / 2, 1.51, false);
      }
      for (const rz of [0.14, 1.55]) {
        const rail = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), steelMat), -5.55, 1.75, rz, false);
        rail.rotation.z = 1.18;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), steelMat), -4.62, 0.72, rz, false);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), steelMat), -6.45, 1.95, rz, false);
      }
      const deckSnow = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), -6.3, 1.52, -2.6, false);
      deckSnow.scale.set(1.5, 0.2, 2.6);

      // store annex against the south walkway (R12 lean-to, restyled to
      // match the module; collider preserved)
      {
        const ltX = -15.16, ltZ = 5.98;
        add(new THREE.Mesh(new THREE.BoxGeometry(3.12, 2.5, 0.12), skinEnd), ltX, 1.25, 6.78);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 1.68), creamBody), -16.68, 1.25, ltZ);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 1.68), creamBody), -13.64, 1.25, ltZ);
        for (const cx of [-16.68, -13.64]) {
          add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.5, 12), orangePaint), cx, 1.25, 6.78, false);
        }
        const lid = add(new THREE.Mesh(new RoundedBoxGeometry(3.35, 0.12, 1.95, 2, 0.05), roofMat), ltX, 2.58, ltZ);
        lid.rotation.x = 0.1;
        const lidSnow = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), ltX, 2.66, ltZ - 0.08, false);
        lidSnow.scale.set(3.2, 0.3, 1.7);
        add(new THREE.Mesh(new RoundedBoxGeometry(1.05, 1.85, 0.08, 2, 0.04), orangePaint), ltX - 0.7, 1.05, 6.86, false);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), steelMat), ltX - 0.28, 1.1, 6.93, false);
        const logRand = mulberry(7);
        for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row === 2 ? 1 : 0); i++) {
          const log = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.95, 9), deckMat),
            ltX + 0.75 + i * 0.27 + (logRand() - 0.5) * 0.03, 0.17 + row * 0.24, 6.45, false);
          log.rotation.x = Math.PI / 2;
        }
      }

      // icicles along the south + east eaves and the walkway edge
      const icicleMat = new THREE.MeshPhysicalMaterial({
        color: 0xcfeafb, roughness: 0.18, transparent: true, opacity: 0.82,
        clearcoat: 0.7, envMapIntensity: 1.1,
      });
      const icicleRand = mulberry(97);
      const icicleRow = (x0: number, z0: number, x1: number, z1: number, y: number, n: number) => {
        for (let i = 0; i < n; i++) {
          const t = n === 1 ? 0 : i / (n - 1);
          const len = 0.22 + icicleRand() * 0.38;
          const icicle = add(new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.004, len, 7), icicleMat),
            x0 + (x1 - x0) * t + (icicleRand() - 0.5) * 0.16,
            y - len / 2,
            z0 + (z1 - z0) * t + (icicleRand() - 0.5) * 0.16, false);
          icicle.rotation.z = (icicleRand() - 0.5) * 0.08;
        }
      };
      icicleRow(-16.6, 3.8, -8.0, 3.8, 4.86, 17);
      icicleRow(-7.72, -3.5, -7.72, 3.3, 4.86, 13);
      icicleRow(-16.5, 5.24, -8.2, 5.24, 1.42, 13);
      // drifts banked under the module and against the walkway/deck
      const driftS = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), -12.6, 0.05, 4.6, false);
      driftS.scale.set(7.6, 0.85, 1.5);
      const driftE = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), -6.9, 0.05, 3.4, false);
      driftE.scale.set(1.2, 0.7, 3.6);
      const driftUnder = add(new THREE.Mesh(driftRidgeGeometry(), snowMat), -13.4, 0.02, 1.4, false);
      driftUnder.scale.set(5.4, 0.62, 3.4);
      blob(-12.3, 0.4, 13.5, 12.5, 0.5);
      blob(-6.2, 0.65, 4.4, 11.5, 0.4);
      glowPool(-5.3, 0.4, 7.5, 11.5, 0.12); // porthole spill east of the module
      glowPool(-11.5, 6.6, 10, 5.5, 0.15); // south porthole spill
    }

    // --- string lights (BUILD R22 overhaul) ---
    // Every strand is anchored at both ends to real structure with
    // visible mounting hardware (wall plates + bolts + standoff arms +
    // eye rings on the module, collars + eyes on the yard pole, a
    // bolted lug on the tank shell). The old south-east diagonal (both
    // ends in open air past the deck) and the east bulb-only row (no
    // cable at all, running past the module corner) are removed; the
    // pole-to-tank strand now lands on the tank instead of floating
    // 0.6 m above its crown. Cables are true catenary curves swept as
    // smooth tubes; bulbs hang on short drop cords with ribbed
    // sockets, lathe-profile Edison glass and a coiled filament, all
    // instanced (24 bulbs, capped) and swaying with the gust system.
    this.bulbGlowMat = new THREE.PointsMaterial({
      color: 0xffd98a, size: 0.5, transparent: true, opacity: 0.5,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    });
    {
      const cableMat = new THREE.MeshStandardMaterial({
        color: 0x211d19, roughness: 0.82, metalness: 0.08, envMapIntensity: 0.35,
      });
      const hardwareMat = steelMat;
      const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material,
        pos: THREE.Vector3, shadow = false) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(pos);
        m.castShadow = shadow;
        m.receiveShadow = true;
        this.scene.add(m);
        return m;
      };
      // cylinder stretched between two points (arms, turnbuckles)
      const strut = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
        const dir = b.clone().sub(a);
        const m = addMesh(new THREE.CylinderGeometry(r, r, dir.length(), 10), mat,
          a.clone().lerp(b, 0.5));
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        return m;
      };
      // eye ring at a cable end, its plane aligned with the run
      const eyeRing = (eye: THREE.Vector3, runDir: THREE.Vector3) => {
        const ring = addMesh(new THREE.TorusGeometry(0.045, 0.013, 10, 22), hardwareMat, eye);
        const normal = new THREE.Vector3(-runDir.z, 0, runDir.x).normalize();
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        return ring;
      };
      // wall/eave bracket: back plate flat on the structure, four
      // bolts, standoff arm out to the eye the cable ties to
      const wallBracket = (plate: THREE.Vector3, outward: THREE.Vector3,
        eye: THREE.Vector3, runDir: THREE.Vector3) => {
        const plateMesh = addMesh(new THREE.BoxGeometry(0.2, 0.26, 0.035), darkSteel, plate);
        plateMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1),
          outward.clone().normalize());
        const side = new THREE.Vector3(-outward.z, 0, outward.x).normalize();
        for (const sx of [-0.065, 0.065]) for (const sy of [-0.085, 0.085]) {
          const boltPos = plate.clone().addScaledVector(side, sx)
            .add(new THREE.Vector3(0, sy, 0)).addScaledVector(outward, 0.03);
          const bolt = addMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.035, 8),
            hardwareMat, boltPos);
          bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
            outward.clone().normalize());
        }
        strut(plate.clone().addScaledVector(outward, 0.02), eye, 0.02, darkSteel);
        eyeRing(eye, runDir);
      };

      // yard pole, dressed as a real light pole: concrete pad, base
      // flange, snow collar, cap, junction box, power conduit down
      // into the snow, collar with an eye for each strand
      const polePos = new THREE.Vector3(-3.4, 0, -2.6);
      const pad = addMesh(new THREE.BoxGeometry(0.58, 0.14, 0.58),
        new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x9aa7b2, roughness: 0.92, metalness: 0.08 }),
        new THREE.Vector3(polePos.x, 0.07, polePos.z), true);
      void pad;
      addMesh(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 18), darkSteel,
        new THREE.Vector3(polePos.x, 0.17, polePos.z), true);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        addMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), hardwareMat,
          new THREE.Vector3(polePos.x + Math.cos(a) * 0.13, 0.22, polePos.z + Math.sin(a) * 0.13));
      }
      const pole = addMesh(new THREE.CylinderGeometry(0.042, 0.062, 3.62, 14), darkSteel,
        new THREE.Vector3(polePos.x, 1.98, polePos.z), true);
      void pole;
      const poleSnow = addMesh(driftRidgeGeometry(), snowMat,
        new THREE.Vector3(polePos.x, -0.02, polePos.z));
      poleSnow.scale.set(1.15, 0.3, 1.0);
      poleSnow.rotation.y = 0.7;
      // cap finial + orange reflector band + junction box + conduit
      addMesh(new THREE.CylinderGeometry(0.012, 0.055, 0.11, 14), darkSteel,
        new THREE.Vector3(polePos.x, 3.85, polePos.z));
      addMesh(new THREE.CylinderGeometry(0.052, 0.055, 0.09, 14), orangePaint,
        new THREE.Vector3(polePos.x, 1.18, polePos.z));
      const junctionBox = addMesh(new RoundedBoxGeometry(0.2, 0.3, 0.11, 2, 0.03), darkSteel,
        new THREE.Vector3(polePos.x + 0.1, 1.62, polePos.z + 0.07), true);
      junctionBox.rotation.y = 0.7;
      const conduit = addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(polePos.x + 0.08, 1.48, polePos.z + 0.05),
        new THREE.Vector3(polePos.x + 0.07, 0.75, polePos.z + 0.04),
        new THREE.Vector3(polePos.x + 0.16, 0.14, polePos.z + 0.22),
        new THREE.Vector3(polePos.x - 0.55, 0.04, polePos.z + 0.75),
        new THREE.Vector3(polePos.x - 1.5, 0.03, polePos.z + 1.25),
      ]), 32, 0.024, 8), cableMat, new THREE.Vector3());
      conduit.castShadow = true;
      blob(polePos.x, polePos.z, 1.5, 1.5, 0.42);

      // strand endpoints, each on structure (see brackets below)
      const moduleEye = new THREE.Vector3(-7.56, 4.8, -3.32); // module NE corner bracket
      const poleEyeA = new THREE.Vector3(-3.5, 3.56, -2.5); // pole collar, module side
      const poleEyeB = new THREE.Vector3(-3.46, 3.56, -2.74); // pole collar, tank side
      const tankEye = new THREE.Vector3(-3.55, 3.32, -5.96); // lug on the tank shell
      const eaveEyes = [-16.5, -13.6, -10.7, -7.95]
        .map((x) => new THREE.Vector3(x, 4.86, 3.97)); // south eave brackets

      const dirTo = (a: THREE.Vector3, b: THREE.Vector3) =>
        b.clone().sub(a).setY(0).normalize();
      // module NE bracket on the east wall by the corner post, with a
      // junction box and conduit dropping to the deck (the feed)
      wallBracket(new THREE.Vector3(-7.77, 4.66, -3.32), new THREE.Vector3(1, 0, 0),
        moduleEye, dirTo(moduleEye, poleEyeA));
      const feedBox = addMesh(new RoundedBoxGeometry(0.1, 0.34, 0.24, 2, 0.03), darkSteel,
        new THREE.Vector3(-7.74, 4.28, -3.32), true);
      void feedBox;
      const feedConduit = addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-7.72, 4.12, -3.32),
        new THREE.Vector3(-7.7, 3.0, -3.3),
        new THREE.Vector3(-7.7, 1.72, -3.28),
        new THREE.Vector3(-7.55, 1.54, -3.2),
      ]), 24, 0.026, 8), cableMat, new THREE.Vector3());
      void feedConduit;
      // pole collar + eyes
      addMesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 16), darkSteel,
        new THREE.Vector3(polePos.x, 3.56, polePos.z), true);
      strut(new THREE.Vector3(polePos.x, 3.56, polePos.z), poleEyeA, 0.018, darkSteel);
      strut(new THREE.Vector3(polePos.x, 3.56, polePos.z), poleEyeB, 0.018, darkSteel);
      eyeRing(poleEyeA, dirTo(poleEyeA, moduleEye));
      eyeRing(poleEyeB, dirTo(poleEyeB, tankEye));
      // tank lug: base plate tangent to the shell shoulder, fin and
      // eye rising clear of the snow on the crown. Shell centre
      // (-2.6, 1.863, -6.6), radius 1.21: at z -5.96 the shell
      // surface sits at y 2.93.
      const lugBase = new THREE.Vector3(-3.55, 2.9, -5.98);
      const lugPlate = addMesh(new THREE.BoxGeometry(0.34, 0.045, 0.3), darkSteel, lugBase, true);
      lugPlate.rotation.x = -0.55; // tangent to the shell shoulder
      for (const bx of [-0.11, 0.11]) {
        const bolt = addMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), hardwareMat,
          new THREE.Vector3(-3.55 + bx, 2.96, -5.94));
        bolt.rotation.x = -0.55;
      }
      const lugFin = addMesh(new THREE.BoxGeometry(0.045, 0.42, 0.16), darkSteel,
        new THREE.Vector3(-3.55, 3.12, -5.97), true);
      lugFin.rotation.x = -0.12;
      eyeRing(tankEye, dirTo(tankEye, poleEyeB));
      // south eave brackets on the orange eave trim, arms clearing
      // the gutter (centre y 4.78, z 3.78) out to each eye
      for (const eye of eaveEyes) {
        wallBracket(new THREE.Vector3(eye.x, 4.9, 3.68), new THREE.Vector3(0, 0, 1),
          eye, new THREE.Vector3(1, 0, 0));
      }

      // one catenary strand between two anchored eyes. Bulbs are
      // spaced evenly by parameter (~0.55 m apart on every run).
      const stringRun = (a: THREE.Vector3, b: THREE.Vector3, sag: number, bulbs: number) => {
        const k = 1.55;
        const coshK = Math.cosh(k);
        const pointAt = (t: number) => {
          const p = a.clone().lerp(b, t);
          p.y -= sag * (Math.cosh(k * (2 * t - 1)) - coshK) / (1 - coshK);
          return p;
        };
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 32; i++) pts.push(pointAt(i / 32));
        const curve = new THREE.CatmullRomCurve3(pts);
        const cable = addMesh(
          new THREE.TubeGeometry(curve, 72, 0.016, 8), cableMat, new THREE.Vector3());
        cable.castShadow = true;
        // turnbuckle barrels where the cable meets each eye
        for (const t of [0, 1]) {
          const end = pointAt(t);
          const inward = pointAt(t === 0 ? 0.045 : 0.955);
          strut(end, inward, 0.024, hardwareMat);
        }
        const axis = dirTo(a, b);
        for (let i = 1; i <= bulbs; i++) {
          const t = i / (bulbs + 1);
          this.stringBulbs.push({
            anchor: pointAt(t), axis,
            phase: this.stringBulbs.length * 1.37,
          });
        }
      };
      stringRun(moduleEye, poleEyeA, 0.34, 7);
      stringRun(poleEyeB, tankEye, 0.26, 5);
      for (let i = 0; i < eaveEyes.length - 1; i++) {
        stringRun(eaveEyes[i] as THREE.Vector3, eaveEyes[i + 1] as THREE.Vector3, 0.17, 4);
      }

      // bulb assemblies, geometry built hanging below the cable
      // anchor: drop cord, ribbed socket, Edison glass, filament coil
      const count = this.stringBulbs.length; // 24, capped by design
      const dropGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.15, 7);
      dropGeo.translate(0, -0.075, 0);
      const socketProfile = [
        [0.001, -0.145], [0.027, -0.15], [0.033, -0.168], [0.028, -0.186],
        [0.034, -0.202], [0.03, -0.22], [0.025, -0.236], [0.001, -0.242],
      ].map(([r, y]) => new THREE.Vector2(r as number, y as number));
      const socketGeo = new THREE.LatheGeometry(socketProfile, 18);
      const glassProfile = [
        [0.001, -0.452], [0.02, -0.446], [0.042, -0.425], [0.056, -0.39],
        [0.059, -0.345], [0.052, -0.3], [0.037, -0.264], [0.023, -0.24],
        [0.02, -0.232],
      ].map(([r, y]) => new THREE.Vector2(r as number, y as number));
      const glassGeo = new THREE.LatheGeometry(glassProfile, 24);
      const filamentPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72;
        const a = t * Math.PI * 9;
        filamentPts.push(new THREE.Vector3(
          Math.cos(a) * 0.016, -0.292 - t * 0.082, Math.sin(a) * 0.016));
      }
      const filamentGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(filamentPts), 96, 0.0034, 5);
      const socketMat = new THREE.MeshStandardMaterial({
        color: 0x3a2f26, roughness: 0.55, metalness: 0.65, envMapIntensity: 0.6,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffc98a, transparent: true, opacity: 0.36, roughness: 0.12,
        metalness: 0, clearcoat: 0.7, envMapIntensity: 1.0,
        emissive: 0xff9a3d, emissiveIntensity: 0.5, depthWrite: false,
      });
      const filamentMat = new THREE.MeshBasicMaterial({ color: 0xffe9b8 });
      filamentMat.color.setRGB(1.9, 1.45, 0.85); // hot core, tone-mapped warm
      this.bulbParts = [
        new THREE.InstancedMesh(dropGeo, cableMat, count),
        new THREE.InstancedMesh(socketGeo, socketMat, count),
        new THREE.InstancedMesh(filamentGeo, filamentMat, count),
        new THREE.InstancedMesh(glassGeo, glassMat, count),
      ];
      for (const part of this.bulbParts) {
        part.frustumCulled = false;
        part.castShadow = false;
        this.scene.add(part);
      }
      (this.bulbParts[3] as THREE.InstancedMesh).renderOrder = 4;
      // soft glow sprites, positions follow the sway in render()
      this.bulbGlowPos = new Float32Array(count * 3);
      this.stringBulbs.forEach((bulb, i) => {
        this.bulbGlowPos?.set(
          [bulb.anchor.x, bulb.anchor.y - 0.35, bulb.anchor.z], i * 3);
      });
      this.bulbGlowGeo = new THREE.BufferGeometry();
      this.bulbGlowGeo.setAttribute("position",
        new THREE.BufferAttribute(this.bulbGlowPos, 3));
      const glow = new THREE.Points(this.bulbGlowGeo, this.bulbGlowMat);
      glow.frustumCulled = false;
      glow.renderOrder = 5;
      this.scene.add(glow);
      // warm pools spilled on the snow under the key strands
      const poolA = glowPool(-5.5, -2.95, 4.8, 2.3, 0.13);
      poolA.rotation.z = 0.2;
      glowPool(-3.5, -4.3, 2.1, 3.7, 0.12);
      glowPool(-12.2, 5.85, 9.4, 2.5, 0.1);
    }

    // --- terminal console: angled screen with live-looking graph ---
    {
      const term = new THREE.Group();
      term.position.set(TERMINAL_POS.x, 0, TERMINAL_POS.z);
      term.rotation.y = Math.PI / 2 + 0.38;
      this.scene.add(term);
      const bodyMat = new THREE.MeshStandardMaterial({ ...blueTex, color: 0x7e97ad, roughness: 0.5, metalness: 0.55 });
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.02, 0.5), bodyMat);
      pedestal.position.y = 0.51;
      pedestal.castShadow = true;
      term.add(pedestal);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.8), darkSteel);
      foot.position.y = 0.05;
      term.add(foot);
      const console_ = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.16), bodyMat);
      console_.position.set(0, 1.32, 0.02);
      console_.rotation.x = -0.32;
      console_.castShadow = true;
      term.add(console_);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.64),
        new THREE.MeshBasicMaterial({ map: makeTerminalTexture() }));
      screen.position.set(0, 1.345, 0.115);
      screen.rotation.x = -0.32;
      term.add(screen);
      const screenGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0x38e0d3, transparent: true, opacity: 0.18,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      screenGlow.scale.set(1.7, 1.2, 1);
      screenGlow.position.set(0, 1.4, 0.35);
      term.add(screenGlow);
      for (let i = 0; i < 5; i++) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10),
          new THREE.MeshBasicMaterial({ color: [0xffb020, 0x38e0d3, 0xe2483a, 0x9fe870, 0xffb020][i] as number }));
        btn.rotation.x = Math.PI / 2 - 0.32;
        btn.position.set(-0.38 + i * 0.19, 1.02, 0.24);
        term.add(btn);
      }
      const visor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.06, 0.46), darkSteel);
      visor.position.set(0, 1.8, 0.2);
      visor.rotation.x = -0.32;
      visor.castShadow = true;
      term.add(visor);
      for (const hx of [-0.66, 0.66]) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 8), steelMat);
        handle.position.set(hx, 1.25, 0.05);
        term.add(handle);
      }
      // R11 dressing: concrete pad, side vents, warning stripe, snow
      // on the visor, conduit down the back
      const termPad = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.09, 1.05),
        new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x9aa7b2, roughness: 0.92, metalness: 0.08 }));
      termPad.position.y = 0.045;
      termPad.receiveShadow = true;
      term.add(termPad);
      for (let i = 0; i < 4; i++) {
        const ventSlot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.34), darkSteel);
        ventSlot.position.set(0.325, 0.42 + i * 0.13, 0);
        term.add(ventSlot);
      }
      const warnStripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xf06a12, roughness: 0.55, metalness: 0.2 }));
      warnStripe.position.set(0, 0.22, 0.26);
      term.add(warnStripe);
      const visorSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      visorSnow.scale.set(1.35, 0.16, 0.55);
      visorSnow.position.set(0, 1.86, 0.18);
      visorSnow.rotation.x = -0.32;
      visorSnow.receiveShadow = true;
      term.add(visorSnow);
      const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 8), darkSteel);
      conduit.position.set(-0.24, 0.62, -0.29);
      term.add(conduit);
      const termSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      termSnow.scale.set(1.5, 0.26, 0.8);
      termSnow.position.set(0.25, -0.02, -0.42);
      termSnow.receiveShadow = true;
      term.add(termSnow);
      blob(TERMINAL_POS.x, TERMINAL_POS.z, 2.2, 2.2, 0.45);
      glowPool(TERMINAL_POS.x + 0.7, TERMINAL_POS.z + 0.5, 3.4, 3.4, 0.13, 0x38e0d3);
      // cable from terminal to generator
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.75, 0.5, 4.55),
        new THREE.Vector3(-4.15, 0.08, 5.15),
        new THREE.Vector3(-4.5, 0.1, 5.55),
      ]), 16, 0.032, 7), new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.85 }));
      cable.castShadow = true;
      this.scene.add(cable);
    }

    // --- horizontal meltwater tank on saddles, orange stripe, hose ---
    {
      const tank = new THREE.Group();
      tank.position.set(-2.6, 0, -6.6);
      tank.scale.setScalar(1.15);
      this.scene.add(tank);
      const tankSkin = makeTankSkinTextures();
      const tankMat = new THREE.MeshStandardMaterial({
        ...(paintedTex.normalMap ? { normalMap: paintedTex.normalMap } : {}),
        map: tankSkin.map, roughnessMap: tankSkin.roughnessMap,
        roughness: 0.52, metalness: 0.32, envMapIntensity: 0.9,
        side: THREE.DoubleSide, // belt and braces: never see through the vessel
      });
      // pressure-vessel shell: straight cylinder + lathe dished ends
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.5, 30, 1, false), tankMat);
      shell.rotation.z = Math.PI / 2;
      shell.position.y = 1.62;
      shell.castShadow = true;
      shell.receiveShadow = true;
      tank.add(shell);
      for (const endSide of [-1, 1]) {
        // rim -> crown so lathe normals face outward (R11 ran crown ->
        // rim, inverting the winding and culling both ends from outside)
        const capProfile = [
          new THREE.Vector2(1.05, 0.0), new THREE.Vector2(0.98, 0.14),
          new THREE.Vector2(0.78, 0.3), new THREE.Vector2(0.42, 0.4),
          new THREE.Vector2(0.001, 0.42),
        ];
        const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 30), tankMat);
        cap.rotation.z = endSide > 0 ? -Math.PI / 2 : Math.PI / 2;
        cap.position.set(endSide * 1.75, 1.62, 0);
        cap.castShadow = true;
        cap.receiveShadow = true;
        tank.add(cap);
        const weld = new THREE.Mesh(new THREE.TorusGeometry(1.055, 0.028, 8, 34), darkSteel);
        weld.rotation.y = Math.PI / 2;
        weld.position.set(endSide * 1.75, 1.62, 0);
        tank.add(weld);
      }
      // R12 end dressing: bolted manway on the west cap, data plate east
      {
        const manRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 9, 26), darkSteel);
        manRing.rotation.y = Math.PI / 2;
        manRing.position.set(-2.14, 1.62, 0);
        manRing.castShadow = true;
        tank.add(manRing);
        const manLid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.09, 26), tankMat);
        manLid.rotation.z = Math.PI / 2;
        manLid.position.set(-2.17, 1.62, 0);
        manLid.castShadow = true;
        tank.add(manLid);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6), steelMat);
          bolt.rotation.z = Math.PI / 2;
          bolt.position.set(-2.2, 1.62 + Math.cos(a) * 0.34, Math.sin(a) * 0.34);
          tank.add(bolt);
        }
        const manWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 22), orangePaint);
        manWheel.rotation.y = Math.PI / 2;
        manWheel.position.set(-2.3, 1.62, 0);
        tank.add(manWheel);
        for (let i = 0; i < 3; i++) {
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), orangePaint);
          spoke.rotation.x = (i / 3) * Math.PI;
          spoke.position.set(-2.3, 1.62, 0);
          tank.add(spoke);
        }
        const endPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34),
          new THREE.MeshBasicMaterial({ map: makeLabelTexture("TANK 01", "MELTWATER 4000 L") }));
        endPlate.position.set(2.19, 1.95, 0);
        endPlate.rotation.y = Math.PI / 2;
        tank.add(endPlate);
        const endPlateBack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.7), darkSteel);
        endPlateBack.position.set(2.15, 1.95, 0);
        tank.add(endPlateBack);
      }
      // orange stripe low on the south side, under the label
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(1.062, 1.062, 3.5, 26, 1, true, -0.98, 0.6),
        new THREE.MeshStandardMaterial({
          ...paintedSurface,
          color: 0xf06a12, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide,
        }));
      stripe.rotation.z = Math.PI / 2;
      stripe.position.y = 1.62;
      tank.add(stripe);
      // circumferential seam rings + rivet rows around every seam
      const rivetSpots: [number, number][] = [];
      for (const sx of [-1.75, -1.15, 0, 1.15, 1.75]) {
        if (Math.abs(sx) < 1.7) {
          const seam = new THREE.Mesh(new THREE.TorusGeometry(1.058, 0.02, 8, 40), steelMat);
          seam.rotation.y = Math.PI / 2;
          seam.position.set(sx, 1.62, 0);
          tank.add(seam);
        }
        for (let i = 0; i < 28; i++) rivetSpots.push([sx + 0.055, (i / 28) * Math.PI * 2]);
      }
      const rivets = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.021, 0.026, 0.03, 8), darkSteel, rivetSpots.length);
      rivetSpots.forEach(([rx, a], i) => {
        this.dummy.position.set(rx, 1.62 + Math.cos(a) * 1.06, Math.sin(a) * 1.06);
        this.dummy.rotation.set(a, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        rivets.setMatrixAt(i, this.dummy.matrix);
      });
      tank.add(rivets);
      // longitudinal weld seam along the south shoulder
      const weldSeam = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.5, 7), steelMat);
      weldSeam.rotation.z = Math.PI / 2;
      weldSeam.position.set(0, 2.36, 0.75);
      tank.add(weldSeam);
      // saddles: cradle plates, webs, foot pads, anchor bolts, tie bars
      const padMat = new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x9aa7b2, roughness: 0.9, metalness: 0.1 });
      for (const sx of [-1.55, 1.55]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.13, 2.1), padMat);
        pad.position.set(sx, 0.065, 0);
        pad.castShadow = true;
        pad.receiveShadow = true;
        tank.add(pad);
        const web = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 1.15), darkSteel);
        web.position.set(sx, 0.58, 0);
        web.castShadow = true;
        tank.add(web);
        for (const side of [-1, 1]) {
          const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.95), darkSteel);
          cradle.position.set(sx, 0.92, side * 0.62);
          cradle.rotation.x = side * 0.62;
          cradle.castShadow = true;
          tank.add(cradle);
          const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.5), steelMat);
          gusset.position.set(sx, 0.48, side * 0.72);
          gusset.rotation.x = side * 0.35;
          tank.add(gusset);
          for (const bx of [-0.28, 0.28]) {
            const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 8), steelMat);
            bolt.position.set(sx + bx, 0.16, side * 0.92);
            tank.add(bolt);
          }
        }
        const band = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.045, 8, 36), darkSteel);
        band.rotation.y = Math.PI / 2;
        band.position.set(sx, 1.62, 0);
        band.castShadow = true;
        tank.add(band);
        // snow drifted against each saddle foot
        const footSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
        footSnow.scale.set(1.15, 0.3, 2.3);
        footSnow.position.set(sx, -0.02, 0.55);
        footSnow.receiveShadow = true;
        tank.add(footSnow);
      }
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.1, 8), steelMat);
        tie.rotation.z = Math.PI / 2;
        tie.position.set(0, 0.34, side * 0.8);
        tank.add(tie);
      }
      // top hatch: flange, lid, hinges, spoked hand wheel
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.3, 20), steelMat);
      hatch.position.set(-0.9, 2.72, 0);
      hatch.castShadow = true;
      tank.add(hatch);
      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.035, 8, 24), darkSteel);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(-0.9, 2.86, 0);
      tank.add(flange);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 20), darkSteel);
      lid.position.set(-0.9, 2.9, 0);
      lid.castShadow = true;
      tank.add(lid);
      for (const hx of [-1.18, -0.62]) {
        const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.07), steelMat);
        hinge.position.set(hx, 2.84, -0.34);
        tank.add(hinge);
      }
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.55, metalness: 0.4 });
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 24), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-0.9, 3.08, 0);
      wheel.castShadow = true;
      tank.add(wheel);
      for (let i = 0; i < 3; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.045), wheelMat);
        spoke.rotation.y = (i / 3) * Math.PI;
        spoke.position.set(-0.9, 3.08, 0);
        tank.add(spoke);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10), steelMat);
      hub.position.set(-0.9, 3.0, 0);
      tank.add(hub);
      // gooseneck vent with cap and snow
      const vent = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.15, 2.55, 0),
        new THREE.Vector3(1.15, 3.05, 0),
        new THREE.Vector3(1.32, 3.22, 0),
        new THREE.Vector3(1.48, 3.08, 0),
      ]), 14, 0.065, 10), steelMat);
      vent.castShadow = true;
      tank.add(vent);
      const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 12), darkSteel);
      ventCap.position.set(1.48, 3.02, 0);
      tank.add(ventCap);
      const ventSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      ventSnow.scale.set(0.5, 0.12, 0.42);
      ventSnow.position.set(1.3, 3.2, 0);
      tank.add(ventSnow);
      // label on the south face, on a steel backing plate
      const labelBack = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.74, 0.035), darkSteel);
      labelBack.position.set(-0.25, 2.0, 0.985);
      labelBack.rotation.x = -0.27;
      tank.add(labelBack);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.66),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture("MELTWATER", "FOR SALE · BY THE LITRE") }));
      label.position.set(-0.25, 2.005, 1.01);
      label.rotation.x = -0.27;
      tank.add(label);
      // data plate on the east cap
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.22),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture("TANK 01", "CAP 4000 L") }));
      plate.position.set(2.19, 1.85, 0);
      plate.rotation.y = Math.PI / 2;
      tank.add(plate);
      // sight gauge on the east end: glass tube, blue fill = carried tank
      const gaugeGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.7, 12, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xbfe3f5, transparent: true, opacity: 0.3, roughness: 0.12,
          side: THREE.DoubleSide, depthWrite: false,
        }));
      gaugeGlass.position.set(2.62, 1.5, 0.55);
      tank.add(gaugeGlass);
      this.tankGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 1, 10),
        new THREE.MeshStandardMaterial({
          color: 0x1d9fd8, transparent: true, opacity: 0.92, roughness: 0.15,
          emissive: 0x0a5d8a, emissiveIntensity: 0.9,
        }));
      this.tankGauge.position.set(2.62, 0.68, 0.55);
      this.tankGauge.scale.y = 0.02;
      tank.add(this.tankGauge);
      for (const gy of [0.68, 2.32]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 8), steelMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(2.32, gy, 0.55);
        tank.add(arm);
        const gaugeValve = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 7, 16), wheelMat);
        gaugeValve.position.set(2.62, gy, 0.72);
        tank.add(gaugeValve);
      }
      // gauge backing plate + protective cage rods
      const gaugePlate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.9, 0.035),
        new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x2c4a63, roughness: 0.55, metalness: 0.45 }));
      gaugePlate.position.set(2.62, 1.5, 0.44);
      tank.add(gaugePlate);
      for (const gx of [2.48, 2.76]) {
        const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.78, 6), steelMat);
        cage.position.set(gx, 1.5, 0.68);
        tank.add(cage);
      }
      // snow settled along the tank crown, in two wind-packed ridges
      const tankSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      tankSnow.scale.set(4.5, 0.42, 1.5);
      tankSnow.position.set(-0.15, 2.58, -0.08);
      tankSnow.receiveShadow = true;
      tankSnow.castShadow = true;
      tank.add(tankSnow);
      const tankSnow2 = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      tankSnow2.scale.set(2.6, 0.3, 1.05);
      tankSnow2.position.set(0.85, 2.66, 0.22);
      tankSnow2.rotation.y = 0.16;
      tankSnow2.receiveShadow = true;
      tank.add(tankSnow2);
      // icicles under the south rim
      const icicleMat = new THREE.MeshPhysicalMaterial({
        color: 0xcfeafb, roughness: 0.18, transparent: true, opacity: 0.85,
        clearcoat: 0.7, envMapIntensity: 1.1,
      });
      const icicleRand = mulberry(61);
      for (let ix = -1.7; ix <= 1.75; ix += 0.34) {
        const len = 0.16 + icicleRand() * 0.3;
        const icicle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.003, len, 7), icicleMat);
        icicle.position.set(ix + (icicleRand() - 0.5) * 0.12, 0.78 - len / 2, 0.88);
        tank.add(icicle);
      }
      // access ladder up the south-east end, grab rails over the crown,
      // safety hoops, foot pads and snow-dusted rungs
      for (const lx of [1.86, 2.28]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.85, 8), steelMat);
        rail.position.set(lx, 1.42, 1.04);
        rail.castShadow = true;
        tank.add(rail);
        const grab = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          new THREE.Vector3(lx, 2.82, 1.04),
          new THREE.Vector3(lx, 3.02, 0.82),
          new THREE.Vector3(lx, 2.94, 0.48),
        ]), 10, 0.026, 7), steelMat);
        tank.add(grab);
        const footPad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.2), darkSteel);
        footPad.position.set(lx, 0.035, 1.04);
        tank.add(footPad);
      }
      for (let ry = 0.38; ry <= 2.45; ry += 0.345) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 7), steelMat);
        rung.rotation.z = Math.PI / 2;
        rung.position.set(2.07, ry, 1.04);
        tank.add(rung);
        if (ry > 0.7 && ry < 2.2) {
          const rungSnow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.055), snowMat);
          rungSnow.position.set(2.07, ry + 0.028, 1.04);
          tank.add(rungSnow);
        }
      }
      for (const hy of [1.25, 1.75, 2.25]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 7, 20, Math.PI), steelMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.rotation.z = Math.PI;
        hoop.position.set(2.07, hy, 1.04);
        tank.add(hoop);
      }
      // sight-gauge tick marks
      for (let ty = 0.82; ty <= 2.24; ty += 0.235) {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xeef7fb }));
        tick.position.set(2.76, ty, 0.55);
        tank.add(tick);
      }
      // R10: keep both decals west of the melt block (x < OX); they used
      // to overlap the pit corner/edge and float over the melted shaft.
      blob(-2.8, -6.6, 7.4, 3.9, 0.48);
      glowPool(-2.4, -2.2, 6.6, 7.5, 0.17); // work-light pool toward the pit
      // hose from tank valve down to the pit's north-west corner
      const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.15, 1.3, -6.0),
        new THREE.Vector3(0.35, 0.4, -5.2),
        new THREE.Vector3(0.6, 0.09, -3.4),
        new THREE.Vector3(0.85, 0.1, -1.4),
        new THREE.Vector3(1.35, 0.12, 0.4),
      ]), 36, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x2c343c, roughness: 0.82 }));
      hose.castShadow = true;
      this.scene.add(hose);
      // insulated sales line from the tank valve, west of the melt zone,
      // to the back of the terminal console
      const salesLine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.12, 1.18, -5.82),
        new THREE.Vector3(-0.72, 0.34, -4.72),
        new THREE.Vector3(-1.45, 0.13, -2.7),
        new THREE.Vector3(-2.15, 0.13, 0.1),
        new THREE.Vector3(-2.85, 0.15, 2.55),
        new THREE.Vector3(-3.58, 0.58, 3.98),
      ]), 48, 0.055, 10), new THREE.MeshStandardMaterial({
        ...paintedSurface, color: 0x37506b, roughness: 0.62, metalness: 0.25,
      }));
      salesLine.castShadow = true;
      salesLine.receiveShadow = true;
      this.scene.add(salesLine);
      for (const [cx2, cy2, cz2] of [[-1.45, 0.15, -2.7], [-2.15, 0.15, 0.1], [-2.85, 0.17, 2.55]] as const) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.026, 8, 16),
          new THREE.MeshStandardMaterial({ color: 0xf06a12, roughness: 0.5, metalness: 0.35 }));
        ring.position.set(cx2, cy2, cz2);
        ring.rotation.x = Math.PI / 2.25;
        this.scene.add(ring);
        const lineSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
        lineSnow.scale.set(0.85, 0.16, 0.55);
        lineSnow.position.set(cx2 + 0.18, -0.02, cz2 + 0.1);
        lineSnow.receiveShadow = true;
        this.scene.add(lineSnow);
      }
      const valve = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.55, metalness: 0.4 }));
      valve.position.set(-0.1, 1.55, -5.85);
      valve.rotation.y = 0.7;
      valve.castShadow = true;
      this.scene.add(valve);
      for (let i = 0; i < 3; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.04), valve.material);
        spoke.position.copy(valve.position);
        spoke.rotation.set(0, 0.7, (i / 3) * Math.PI);
        this.scene.add(spoke);
      }
      const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 9), steelMat);
      valveStem.position.set(-0.16, 1.32, -5.98);
      valveStem.rotation.x = 0.5;
      this.scene.add(valveStem);
      for (const [cx2, cy2, cz2] of [[-0.05, 1.05, -5.75], [1.32, 0.16, 0.32]] as const) {
        const coupling = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.028, 8, 16), steelMat);
        coupling.position.set(cx2, cy2, cz2);
        coupling.rotation.x = Math.PI / 2.4;
        this.scene.add(coupling);
      }
    }

    // work-light tripods (one real spotlight, west; emissive only, east)
    const workLight = (x: number, z: number, ry: number) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.rotation.y = ry;
      this.scene.add(grp);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.9, 8),
          new THREE.MeshStandardMaterial({ color: 0xd8a812, roughness: 0.5, metalness: 0.6 }));
        leg.position.set(Math.cos(a) * 0.34, 0.85, Math.sin(a) * 0.34);
        leg.rotation.z = Math.cos(a) * 0.37;
        leg.rotation.x = -Math.sin(a) * 0.37;
        leg.castShadow = true;
        grp.add(leg);
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), darkSteel);
      pole.position.y = 1.85;
      grp.add(pole);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.06), darkSteel);
      bar.position.y = 2.42;
      grp.add(bar);
      for (const hx of [-0.24, 0.24]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.14), darkSteel);
        head.position.set(hx, 2.42, 0.05);
        head.rotation.x = 0.38;
        head.castShadow = true;
        grp.add(head);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2),
          new THREE.MeshBasicMaterial({ color: 0xffe9bb }));
        face.position.set(hx, 2.375, 0.128);
        face.rotation.x = 0.38;
        grp.add(face);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          color: 0xffd9a0, transparent: true, opacity: 0.44,
          map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        glow.scale.setScalar(0.95);
        glow.position.set(hx, 2.4, 0.3);
        grp.add(glow);
        const headSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
        headSnow.scale.set(0.42, 0.1, 0.24);
        headSnow.position.set(hx, 2.58, 0.02);
        grp.add(headSnow);
      }
      // power cable coiled down the pole to the snow, ice-block feet
      const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 2.3, -0.06),
        new THREE.Vector3(0.14, 1.55, -0.14),
        new THREE.Vector3(-0.1, 0.8, -0.2),
        new THREE.Vector3(0.34, 0.08, -0.42),
        new THREE.Vector3(0.85, 0.05, -0.7),
      ]), 24, 0.026, 7), new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.85 }));
      cable.castShadow = true;
      grp.add(cable);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const footSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
        footSnow.scale.set(0.55, 0.18, 0.45);
        footSnow.position.set(Math.cos(a) * 0.62, -0.02, Math.sin(a) * 0.62);
        footSnow.receiveShadow = true;
        grp.add(footSnow);
      }
      blob(x, z, 1.9, 1.9, 0.4);
    };
    workLight(-1.2, -1.5, Math.PI / 2 - 0.25);
    workLight(18.25, 5.95, -Math.PI / 2 + 0.4);
    glowPool(16.4, 5.9, 7.5, 6.5, 0.14);

    // antenna mast with cross arms, guy wires, beacon
    {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 9.5, 8), steelMat);
      mast.position.set(-15, 4.75, -6.1);
      mast.castShadow = true;
      this.scene.add(mast);
      // R11: concrete base block, junction box, snow collar
      const mastBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.85),
        new THREE.MeshStandardMaterial({ ...paintedSurface, color: 0x9aa7b2, roughness: 0.92, metalness: 0.08 }));
      mastBase.position.set(-15, 0.27, -6.1);
      mastBase.castShadow = true;
      mastBase.receiveShadow = true;
      this.scene.add(mastBase);
      const junction = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.16), darkSteel);
      junction.position.set(-14.82, 1.05, -5.82);
      junction.rotation.y = 0.6;
      junction.castShadow = true;
      this.scene.add(junction);
      const mastSnow = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      mastSnow.scale.set(1.6, 0.34, 1.45);
      mastSnow.position.set(-15, -0.02, -5.75);
      mastSnow.receiveShadow = true;
      this.scene.add(mastSnow);
      blob(-15, -6.1, 2.4, 2.4, 0.42);
      for (const [ay, alen] of [[7.6, 1.7], [8.5, 1.25], [9.2, 0.8]] as const) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, alen, 6), steelMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-15, ay, -6.1);
        this.scene.add(arm);
        for (const s of [-1, 1]) {
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 5), steelMat);
          tip.position.set(-15 + s * alen / 2, ay + 0.24, -6.1);
          this.scene.add(tip);
        }
      }
      const dishProfile: THREE.Vector2[] = [];
      for (let i = 0; i <= 10; i++) {
        const r = (i / 10) * 0.62;
        dishProfile.push(new THREE.Vector2(Math.max(r, 0.001), r * r * 0.62));
      }
      const dish = new THREE.Mesh(new THREE.LatheGeometry(dishProfile, 26),
        new THREE.MeshStandardMaterial({ color: 0xdde6ee, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }));
      dish.position.set(-14.55, 5.6, -6.1);
      dish.rotation.set(0.9, 0, -1.15);
      dish.castShadow = true;
      this.scene.add(dish);
      const wireMat = new THREE.LineBasicMaterial({ color: 0x3a4552, transparent: true, opacity: 0.75 });
      for (const [gx, gz] of [[-17.6, -8.6], [-12.4, -8.8], [-15.2, -3.2]] as const) {
        const wireGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-15, 8.9, -6.1), new THREE.Vector3(gx, 0.05, gz),
        ]);
        this.scene.add(new THREE.Line(wireGeo, wireMat));
      }
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 14),
        new THREE.MeshBasicMaterial({ color: 0xff5a4e }));
      beacon.position.set(-15, 9.62, -6.1);
      beacon.name = "beacon";
      this.scene.add(beacon);
      const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xff5a4e, transparent: true, opacity: 0.6,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      beaconGlow.scale.setScalar(0.85);
      beaconGlow.position.copy(beacon.position);
      beaconGlow.name = "beaconGlow";
      this.scene.add(beaconGlow);
    }

    // --- the ice mass: one smooth signed-distance surface, strata vertex
    // colours, ice PBR, clearcoat wet sheen; wet vertices go glossy slush
    // via the aWet attribute driving roughness in the shader ---
    const iceSurface = {
      map: iceTex.map,
      ...(iceTex.normalMap ? { normalMap: iceTex.normalMap } : {}),
      ...(iceTex.roughnessMap ? { roughnessMap: iceTex.roughnessMap } : {}),
    };
    const iceMat = this.lowPower
      ? new THREE.MeshStandardMaterial({
          ...iceSurface, vertexColors: true, roughness: 0.52, metalness: 0.02,
          normalScale: new THREE.Vector2(0.18, 0.18), envMapIntensity: 0.6,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          ...iceSurface, vertexColors: true, roughness: 0.45, metalness: 0.02,
          normalScale: new THREE.Vector2(0.12, 0.12),
          // dry snow/ice stays matte; wet sheen comes from aWet below
          clearcoat: 0.32, clearcoatRoughness: 0.42, envMapIntensity: 0.75,
          // subsurface-feel: cyan sheen at glancing angles + faint inner glow
          sheen: 0.5, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x7fd4ff),
          emissive: new THREE.Color(0x0a2e4a), emissiveIntensity: 0.24,
          side: THREE.DoubleSide,
        });
    iceMat.color.setRGB(1.12, 1.26, 1.44); // lift the dark ice PBR albedo to bright blue ice
    this.iceMat = iceMat as THREE.MeshStandardMaterial;
    iceMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aWet;\nvarying float vWet;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWet = aWet;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vWet;")
        .replace("#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.06, clamp(vWet, 0.0, 1.0));")
        .replace("#include <map_fragment>",
          "#ifdef USE_MAP\n vec4 sampledDiffuseColor = texture2D( map, vMapUv );\n diffuseColor *= mix( vec4( 1.0 ), sampledDiffuseColor, 0.38 );\n#endif")
        .replace("#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.8, clamp(vWet, 0.0, 1.0));");
    };
    this.scene.add(this.field.createMeshes(iceMat));
    // exposed-find bodies: faceted crystal clusters in the same sourced
    // ice PBR, warm-tinted for relics. Static, grounded, no idle spin.
    this.specimenMat = new THREE.MeshPhysicalMaterial({
      ...iceSurface, color: 0xbfe9fa, roughness: 0.22, flatShading: true,
      clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 1.0,
      emissive: 0x1a5d7a, emissiveIntensity: 0.35,
    });
    this.relicMat = new THREE.MeshPhysicalMaterial({
      ...iceSurface, color: 0xf2d9a0, roughness: 0.3, flatShading: true,
      clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.95,
      emissive: 0x7a4d0a, emissiveIntensity: 0.32,
    });

    // basalt inclusions: faceted rock chunks embedded in the ice, emerging
    // as the surface recedes around them (scale driven by the field)
    const hardMat = new THREE.MeshStandardMaterial({
      ...rockTex, color: 0xcbb59a, roughness: 0.95, flatShading: true,
      emissive: 0x2a1400, emissiveIntensity: 0.3,
    });
    this.hardRocks = new THREE.InstancedMesh(rockChunkGeometry(5), hardMat, HARD_POSITIONS.length);
    this.hardRocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.hardRocks.receiveShadow = true;
    this.hardRocks.frustumCulled = false;
    this.scene.add(this.hardRocks);
    this.updateHardRocks();

    // meltwater pool that gathers in the pit bottom
    const poolGeo = new THREE.CircleGeometry(1, 36);
    {
      // Beer-law depth tint baked radially: absorption deepens the
      // centre to teal, the shallow rim stays pale cyan
      const pp = poolGeo.getAttribute("position") as THREE.BufferAttribute;
      const cols: number[] = [];
      const cDeep = new THREE.Color(0x0b5e8c), cRim = new THREE.Color(0x9fe4f7), tc = new THREE.Color();
      for (let i = 0; i < pp.count; i++) {
        const r = Math.min(1, Math.hypot(pp.getX(i), pp.getY(i)));
        tc.copy(cDeep).lerp(cRim, Math.pow(r, 1.6));
        cols.push(tc.r, tc.g, tc.b);
      }
      poolGeo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    }
    this.poolMesh = new THREE.Mesh(poolGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.05, metalness: 0.05,
        transparent: true, opacity: 0, envMapIntensity: 1.7,
        emissive: 0x0a5d8a, emissiveIntensity: 0.45, depthWrite: false,
      }));
    this.poolMesh.rotation.x = -Math.PI / 2;
    this.poolMesh.visible = false;
    this.poolMesh.renderOrder = 2;
    this.scene.add(this.poolMesh);

    // calving chunks: faceted ice pieces that slide off and dissolve
    const calvingMat = new THREE.MeshPhysicalMaterial({
      ...iceSurface, color: 0xbfe6fa, roughness: 0.28, flatShading: true,
      clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 1.0,
    });
    const calvingGeo = rockChunkGeometry(11);
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(calvingGeo, calvingMat);
      mesh.visible = false;
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.calving.push({
        mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, scale: 0.3,
      });
    }

    // meltwater drips running off the melting face
    for (let i = 0; i < 240; i++) this.dripPos[i * 3 + 1] = -200;
    const dripGeo = new THREE.BufferGeometry();
    dripGeo.setAttribute("position", new THREE.BufferAttribute(this.dripPos, 3));
    this.drips = new THREE.Points(dripGeo, new THREE.PointsMaterial({
      color: 0x9fe0ff, size: 0.075, transparent: true, opacity: 0.9,
      map: softSprite(), depthWrite: false,
    }));
    this.drips.frustumCulled = false;
    this.scene.add(this.drips);

    // aim ring, heat beam (outer shimmer cone + bright core), splash pool
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    this.aimRing.visible = false;
    this.scene.add(this.aimRing);
    const beamMat = (opacity: number) => new THREE.MeshBasicMaterial({
      color: 0xffa63d, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.14, 1, 24, 1, true), beamMat(0.2));
    this.beam.visible = false;
    this.beam.frustumCulled = false;
    this.scene.add(this.beam);
    this.beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.06, 1, 18, 1, true), beamMat(0.4));
    this.beamCore.visible = false;
    this.beamCore.frustumCulled = false;
    this.scene.add(this.beamCore);
    this.splash = new THREE.Mesh(new THREE.CircleGeometry(1, 28),
      new THREE.MeshStandardMaterial({
        color: 0x2fb9e8, roughness: 0.08, metalness: 0.05,
        transparent: true, opacity: 0.82, envMapIntensity: 1.6,
        emissive: 0x0a4d73, emissiveIntensity: 0.7, depthWrite: false,
      }));
    this.splash.visible = false;
    this.splash.renderOrder = 2;
    this.scene.add(this.splash);

    // steam pool: soft puffs that grow and fade over their life, warm-lit
    // on the sun side, drifting with the wind (per-particle size + alpha)
    const SN = 460;
    this.steamPos = new Float32Array(SN * 3);
    this.steamVel = new Float32Array(SN * 3);
    this.steamLife = new Float32Array(SN);
    this.steamMaxLife = new Float32Array(SN).fill(1);
    this.steamAlpha = new Float32Array(SN);
    this.steamSize = new Float32Array(SN);
    for (let i = 0; i < SN; i++) this.steamPos[i * 3 + 1] = -200;
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute("position", new THREE.BufferAttribute(this.steamPos, 3));
    steamGeo.setAttribute("aAlpha", new THREE.BufferAttribute(this.steamAlpha, 1));
    steamGeo.setAttribute("aSize", new THREE.BufferAttribute(this.steamSize, 1));
    this.steam = new THREE.Points(steamGeo, new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: softSprite() },
        uColor: { value: new THREE.Color(0xfdf0e2) },
      },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * 330.0 / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(uColor, tex.a * vAlpha);
          if (gl_FragColor.a < 0.003) discard;
        }`,
      transparent: true, depthWrite: false,
    }));
    this.steam.frustumCulled = false;
    this.steam.renderOrder = 6;
    this.scene.add(this.steam);

    // chimney smoke
    const MN = 90;
    this.smokePos = new Float32Array(MN * 3);
    this.smokeLife = new Float32Array(MN);
    for (let i = 0; i < MN; i++) this.smokePos[i * 3 + 1] = -200;
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute("position", new THREE.BufferAttribute(this.smokePos, 3));
    this.smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({
      color: 0xcbb8c4, size: 1.05, transparent: true, opacity: 0.24,
      map: softSprite(), depthWrite: false,
    }));
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);

    // wind-blown snow
    const WN = 950;
    this.snowPos = new Float32Array(WN * 3);
    for (let i = 0; i < WN; i++) {
      this.snowPos[i * 3] = (Math.random() - 0.5) * 76;
      this.snowPos[i * 3 + 1] = Math.random() * 22;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(this.snowPos, 3));
    this.snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.11, transparent: true, opacity: 0.78,
      map: softSprite(), depthWrite: false,
    }));
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);

    // ground-blizzard streaks: short wind lines skimming the snow surface
    const STN = 130;
    this.windPos = new Float32Array(STN * 6);
    for (let i = 0; i < STN; i++) {
      const x = (Math.random() - 0.5) * 52;
      const y = 0.12 + Math.random() * 1.9;
      const z = (Math.random() - 0.5) * 34;
      this.windPos[i * 6] = x; this.windPos[i * 6 + 1] = y; this.windPos[i * 6 + 2] = z;
      this.windPos[i * 6 + 3] = x + 0.55; this.windPos[i * 6 + 4] = y; this.windPos[i * 6 + 5] = z + 0.14;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute("position", new THREE.BufferAttribute(this.windPos, 3));
    this.windStreaks = new THREE.LineSegments(windGeo, new THREE.LineBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.windStreaks.frustumCulled = false;
    this.scene.add(this.windStreaks);

    // heat streaks between nozzle and melt point
    const heatGeo = new THREE.BufferGeometry();
    heatGeo.setAttribute("position", new THREE.BufferAttribute(this.heatPos, 3));
    this.heatStreaks = new THREE.Points(heatGeo, new THREE.PointsMaterial({
      color: 0xffc46b, size: 0.09, transparent: true, opacity: 0.9,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.heatStreaks.frustumCulled = false;
    this.heatStreaks.visible = false;
    this.scene.add(this.heatStreaks);

    // sonar markers
    const sonarGeo = new THREE.BufferGeometry();
    sonarGeo.setAttribute("position", new THREE.BufferAttribute(this.sonarPos, 3));
    this.sonarPoints = new THREE.Points(sonarGeo, new THREE.PointsMaterial({
      color: 0xffd98a, size: 0.5, transparent: true, opacity: 0.95,
      map: softSprite(), depthWrite: false, depthTest: false,
    }));
    this.sonarPoints.frustumCulled = false;
    this.sonarPoints.renderOrder = 10;
    this.sonarPoints.visible = false;
    this.scene.add(this.sonarPoints);

    // Sleeper eye
    this.whaleEye = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    const fc = cellCenter(5, 38, 8);
    this.whaleEye.position.set(fc.x, fc.y + 0.4, fc.z);
    this.scene.add(this.whaleEye);

    // BUILD R17 cavern readability: each hidden cavern carries a warm
    // seam glow and a crystal cluster on its floor, so breaking in
    // reads as entering a place, not a blue void. Sprites are depth
    // tested, so nothing shows through solid ice. The Sleeper chamber
    // gets a low warm light so the whale reads on approach.
    const cavernCrystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x7fb8d4, roughness: 0.18, metalness: 0, flatShading: true,
      emissive: 0x1d4e66, emissiveIntensity: 0.3,
    });
    for (const cav of CAVERNS) {
      const c = cellCenter(cav.cx, cav.cy, cav.cz);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xffc98a, transparent: true, opacity: 0.16,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.position.set(c.x, c.y - cav.ry * 0.35, c.z);
      glow.scale.set(Math.min(cav.rx * 2.6, 9), Math.min(cav.ry * 2.2, 5.5), 1); // R24 cap: enlarged chambers, glow must not swallow entities
      this.scene.add(glow);
      if (cav.id === "c8") this.sleeperGlow = glow;
      const floorY = this.field.floorY(c.x + cav.rx * 0.55, c.z - cav.rz * 0.4, c.y);
      const cluster = specimenCluster(cav.cx * 31 + cav.cy, cavernCrystalMat, 1.7);
      cluster.position.set(c.x + cav.rx * 0.55, floorY, c.z - cav.rz * 0.4);
      this.scene.add(cluster);
      const cluster2 = specimenCluster(cav.cz * 17 + cav.cy, cavernCrystalMat, 1.15);
      const floorY2 = this.field.floorY(c.x - cav.rx * 0.6, c.z + cav.rz * 0.45, c.y);
      cluster2.position.set(c.x - cav.rx * 0.6, floorY2, c.z + cav.rz * 0.45);
      this.scene.add(cluster2);
    }

    // BUILD R23 cavern timbering: mine-style support frames so a
    // cavern reads as a supported tunnel, not an open hole. Real
    // wood PBR (ambientCG Wood058 grain, dark weathered tint; R24
    // replaced the pale painted-metal set that read white), instanced
    // planks, snow dust on crossbeams, hanging work lamps, rope
    // guides and warning signs. Previous crew's work, in fiction.
    {
      const timberGroup = new THREE.Group();
      timberGroup.name = "cavernTimber";
      this.cavernTimber = timberGroup;
      this.scene.add(timberGroup);
      const woodMat = new THREE.MeshStandardMaterial({
        ...woodTex, color: 0x9a7a56, roughness: 0.92, metalness: 0,
        envMapIntensity: 0.18, normalScale: new THREE.Vector2(1.1, 1.1),
      });
      const woodDark = new THREE.MeshStandardMaterial({
        ...woodTex, color: 0x7d6244, roughness: 0.95, metalness: 0,
        envMapIntensity: 0.15, normalScale: new THREE.Vector2(1.1, 1.1),
      });
      const frames = cavernFrames();
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      const beams: { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler }[] = [];
      const planks: { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler }[] = [];
      const beam = (x: number, y: number, z: number, sx: number, sy: number, sz: number,
        rx = 0, ry = 0, rz = 0) => beams.push({
        pos: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(sx, sy, sz),
        rot: new THREE.Euler(rx, ry, rz),
      });
      const lampGlowMat = new THREE.SpriteMaterial({
        color: 0xffc98a, transparent: true, opacity: 0.32,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
      const ropeMat = new THREE.MeshStandardMaterial({
        color: 0xb09a72, roughness: 0.95, metalness: 0,
      });
      const signMat = new THREE.MeshBasicMaterial({
        map: makeLabelTexture("CAVERN", "TIMBERED - KEEP TO WALKWAY"),
      });
      const byCavern = new Map<string, CavernFrame[]>();
      for (const f of frames) {
        const list = byCavern.get(f.cavId) ?? [];
        list.push(f);
        byCavern.set(f.cavId, list);
      }
      for (const list of byCavern.values()) {
        list.forEach((f, fi) => {
          const topY = f.floorY + f.height;
          for (const side of [-1, 1]) {
            const pz = f.centreZ + side * f.halfW;
            // Vertical post, foot block, diagonal brace to crossbeam.
            // BUILD R26: cut at a branch mouth (see MOUTH_GAPS).
            if (!mouthGapAt(f.cavId, f.x, pz)) {
              beam(f.x, f.floorY + f.height / 2, pz, 0.24, f.height + 0.3, 0.24);
              beam(f.x, f.floorY + 0.09, pz, 0.52, 0.18, 0.52);
              const braceLen = Math.hypot(f.halfW * 0.52, f.height * 0.42);
              beam(f.x, f.floorY + f.height * 0.78, pz - side * f.halfW * 0.26,
                0.15, braceLen, 0.15, -side * Math.atan2(f.halfW * 0.52, f.height * 0.42));
            }
            // longitudinal side beams to the next frame, split
            // around a branch mouth gap
            const next = list[fi + 1];
            if (next) {
              const len = next.x - f.x;
              const gap = MOUTH_GAPS.find((g) => g.cavId === f.cavId &&
                Math.abs(pz - g.z) < 0.01 && g.x > f.x - 0.2 && g.x < f.x + len + 0.2);
              const spans: [number, number][] = gap
                ? [[f.x - 0.12, gap.x - gap.half], [gap.x + gap.half, f.x + len + 0.12]]
                : [[f.x - 0.12, f.x + len + 0.12]];
              for (const [x0, x1] of spans) {
                if (x1 - x0 < 0.15) continue;
                beam((x0 + x1) / 2, topY - 0.28, pz, x1 - x0, 0.18, 0.18);
                beam((x0 + x1) / 2, f.floorY + 0.55, pz, x1 - x0, 0.13, 0.13);
              }
            }
          }
          // crossbeam + snow dust cap + wedges
          beam(f.x, topY, f.centreZ, 0.26, 0.28, f.halfW * 2 + 0.55);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, f.halfW * 1.7),
            new THREE.MeshStandardMaterial({ color: 0xeaf6fd, roughness: 0.9 }));
          cap.position.set(f.x, topY + 0.17, f.centreZ);
          cap.receiveShadow = true;
          timberGroup.add(cap);
          // hanging work lamp from the crossbeam centre
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), darkSteel);
          cord.position.set(f.x, topY - 0.35, f.centreZ);
          timberGroup.add(cord);
          const shade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.17, 0.16, 14, 1, true), darkSteel);
          shade.position.set(f.x, topY - 0.6, f.centreZ);
          timberGroup.add(shade);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), lampBulbMat);
          bulb.position.set(f.x, topY - 0.68, f.centreZ);
          timberGroup.add(bulb);
          const lampGlow = new THREE.Sprite(lampGlowMat);
          lampGlow.scale.setScalar(0.85);
          lampGlow.position.copy(bulb.position);
          timberGroup.add(lampGlow);
          // warning sign on the first frame's south post, facing the
          // walkway approach
          if (f.first) {
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.2), signMat);
            sign.position.set(f.x - 0.14, f.floorY + 1.55, f.centreZ + f.halfW);
            sign.rotation.y = -Math.PI / 2;
            timberGroup.add(sign);
            const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.86), woodDark);
            signBack.position.set(f.x - 0.11, f.floorY + 1.55, f.centreZ + f.halfW);
            timberGroup.add(signBack);
          }
        });
        // plank walkway along the cavern floor + rope guide one side.
        // BUILD R26: bounds come from cavernWalkways(), the same
        // layout the deck collider uses, so geometry and collision
        // cannot drift apart again.
        const first = list[0] as CavernFrame;
        const walk = cavernWalkways().find((w) => w.cavId === first.cavId) as CavernWalkway;
        for (let x = walk.minX + 0.15; x <= walk.maxX - 0.15; x += 0.34) {
          planks.push({
            pos: new THREE.Vector3(x, walk.topY - 0.035, walk.centreZ),
            scale: new THREE.Vector3(0.3, 0.07, WALKWAY_HALF_WIDTH * 2),
            rot: new THREE.Euler(0, (Math.sin(x * 12.9) * 0.02), 0),
          });
        }
        for (const side of [-1, 1]) {
          beam((walk.minX + walk.maxX) / 2, walk.floorY + 0.03, walk.centreZ + side * 0.5,
            walk.maxX - walk.minX, 0.09, 0.14);
        }
        // rope guide on the side away from a north branch mouth
        const ropeSide = MOUTH_GAPS.some((g) => g.cavId === first.cavId &&
          g.z < first.centreZ) ? 1 : -1;
        const ropeZ = first.centreZ + ropeSide * (first.halfW - 0.16);
        const ropePts: THREE.Vector3[] = [];
        list.forEach((f, fi) => {
          ropePts.push(new THREE.Vector3(f.x, f.floorY + 1.02, ropeZ));
          const next = list[fi + 1];
          if (next) {
            ropePts.push(new THREE.Vector3(
              (f.x + next.x) / 2, f.floorY + 0.88, ropeZ));
          }
        });
        const rope = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 40, 0.022, 6),
          ropeMat);
        timberGroup.add(rope);
      }
      // BUILD R26 branch tunnels: same instanced wood timber as the
      // chambers (posts, foot blocks, crossbeams, side beams, plank
      // deck with stringers), a rope guide along one wall, named
      // signage at mouth / turn / alcove, and a crystal + lamp
      // landmark at the turn so the way back is always readable.
      // All inside timberGroup: culled at the surface, no new lights,
      // instanced beams/planks, capped signs/ropes/sprites per branch.
      const addSign = (x: number, y: number, z: number,
        faceX: number, faceZ: number, title: string, sub: string) => {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.21),
          new THREE.MeshBasicMaterial({ map: makeLabelTexture(title, sub) }));
        sign.position.set(x, y, z);
        sign.rotation.y = Math.atan2(faceX, faceZ);
        timberGroup.add(sign);
        beam(x - faceX * 0.035, y, z - faceZ * 0.035, 0.9, 0.27, 0.04,
          0, Math.atan2(faceX, faceZ), 0);
      };
      for (const f of branchFrames()) {
        const px = -f.dirZ, pz = f.dirX;
        for (const side of [-1, 1]) {
          const x = f.x + px * side * 0.92, z = f.z + pz * side * 0.92;
          beam(x, f.g.floorY + 1.06, z, 0.2, 2.24, 0.2);
          beam(x, f.g.floorY + 0.08, z, 0.42, 0.16, 0.42);
        }
        // crossbeam bottom floorY + 2.0 clears head height on deck
        if (f.dirX !== 0) beam(f.x, f.g.floorY + 2.12, f.z, 0.22, 0.24, 2.1);
        else beam(f.x, f.g.floorY + 2.12, f.z, 2.1, 0.24, 0.22);
      }
      for (const g of BRANCH_GEOMETRY) {
        const centre = {
          x: g.start.x - Math.sign(g.corner.x - g.start.x) * (g.corner.x !== g.start.x ? 0.5 : 0),
          z: g.start.z - Math.sign(g.corner.z - g.start.z) * (g.corner.z !== g.start.z ? 0.5 : 0),
        };
        const legs: [{ x: number; z: number }, { x: number; z: number }][] = [
          [centre, g.corner], [g.corner, g.alcove],
        ];
        const dirs = legs.map(([a, b]) => {
          const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          return { x: (b.x - a.x) / len, z: (b.z - a.z) / len, len };
        });
        legs.forEach(([a, b], li) => {
          const d = dirs[li] as { x: number; z: number; len: number };
          const px = -d.z, pz = d.x;
          // plank deck + stringers, continuous with the chamber deck
          for (let t = 0.17; t < d.len + 0.2; t += 0.34) {
            planks.push({
              pos: new THREE.Vector3(a.x + d.x * t, g.topY - 0.035, a.z + d.z * t),
              scale: d.x !== 0
                ? new THREE.Vector3(0.3, 0.07, WALKWAY_HALF_WIDTH * 2)
                : new THREE.Vector3(WALKWAY_HALF_WIDTH * 2, 0.07, 0.3),
              rot: new THREE.Euler(0, Math.sin((a.x + a.z + t) * 12.9) * 0.02, 0),
            });
          }
          for (const side of [-1, 1]) {
            const mx = (a.x + b.x) / 2 + px * side * 0.5;
            const mz = (a.z + b.z) / 2 + pz * side * 0.5;
            if (d.x !== 0) beam(mx, g.floorY + 0.03, mz, d.len + 0.4, 0.09, 0.14);
            else beam(mx, g.floorY + 0.03, mz, 0.14, 0.09, d.len + 0.4);
            // longitudinal side beams tying the frames together
            const sx = (a.x + b.x) / 2 + px * side * 0.92;
            const sz = (a.z + b.z) / 2 + pz * side * 0.92;
            if (d.x !== 0) {
              beam(sx, g.floorY + 1.82, sz, d.len, 0.12, 0.12);
              beam(sx, g.floorY + 0.5, sz, d.len, 0.11, 0.11);
            } else {
              beam(sx, g.floorY + 1.82, sz, 0.12, 0.12, d.len);
              beam(sx, g.floorY + 0.5, sz, 0.11, 0.11, d.len);
            }
          }
        });
        // alcove deck pad planks under the payoff
        for (let o = -0.68; o <= 0.68; o += 0.34) {
          planks.push({
            pos: new THREE.Vector3(g.alcove.x, g.topY - 0.035, g.alcove.z + o),
            scale: new THREE.Vector3(1.7, 0.07, 0.3),
            rot: new THREE.Euler(0, Math.sin((g.alcove.x + o) * 12.9) * 0.02, 0),
          });
        }
        const d1 = dirs[0] as { x: number; z: number; len: number };
        const d2 = dirs[1] as { x: number; z: number; len: number };
        const p1 = { x: -d1.z, z: d1.x };
        // rope guide along one wall, chamber to alcove
        const ropePts = [
          new THREE.Vector3(centre.x + d1.x * 1.2 + p1.x * 0.8, g.floorY + 1.0,
            centre.z + d1.z * 1.2 + p1.z * 0.8),
          new THREE.Vector3(g.corner.x - d1.x * 0.3 + p1.x * 0.8, g.floorY + 0.94,
            g.corner.z - d1.z * 0.3 + p1.z * 0.8),
          new THREE.Vector3(g.corner.x + d2.x * 0.5 - d2.z * 0.8, g.floorY + 1.0,
            g.corner.z + d2.z * 0.5 + d2.x * 0.8),
          new THREE.Vector3(g.alcove.x - d2.z * 0.8, g.floorY + 1.0,
            g.alcove.z + d2.x * 0.8),
        ];
        const rope = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 36, 0.022, 6),
          ropeMat);
        timberGroup.add(rope);
        // signage: mouth names the branch, turn sign arrows to the
        // alcove, alcove sign points back. Nobody gets lost.
        const mouthR = (d1.x !== 0 ? g.cav.rx : g.cav.rz) * 0.8;
        addSign(centre.x + d1.x * mouthR + p1.x * 0.95, g.floorY + 1.5,
          centre.z + d1.z * mouthR + p1.z * 0.95, -d1.x, -d1.z,
          g.branch.name.toUpperCase(), "SIDE TUNNEL - ALCOVE AHEAD");
        const right = { x: -d1.z, z: d1.x };
        const turnRight = d2.x * right.x + d2.z * right.z > 0;
        addSign(g.corner.x - d1.x * 0.45 + p1.x * 0.85, g.floorY + 1.5,
          g.corner.z - d1.z * 0.45 + p1.z * 0.85, -d1.x, -d1.z,
          g.branch.name.toUpperCase(), turnRight ? "ALCOVE ->" : "<- ALCOVE");
        addSign(g.alcove.x + d2.x * 1.18, g.floorY + 1.5,
          g.alcove.z + d2.z * 1.18, -d2.x, -d2.z,
          g.branch.name.toUpperCase(), "DEAD END - TUNNEL BACK");
        // turn landmark: crystal cluster + hanging lamp at the corner
        const cluster = specimenCluster(g.cav.cx * 13 + g.cav.cy, cavernCrystalMat, 1.05);
        cluster.position.set(g.corner.x - p1.x * 0.72, g.topY, g.corner.z - p1.z * 0.72);
        timberGroup.add(cluster);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), darkSteel);
        cord.position.set(g.corner.x, g.floorY + 1.95, g.corner.z);
        timberGroup.add(cord);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), lampBulbMat);
        bulb.position.set(g.corner.x, g.floorY + 1.76, g.corner.z);
        timberGroup.add(bulb);
        const lampGlow = new THREE.Sprite(lampGlowMat);
        lampGlow.scale.setScalar(0.9);
        lampGlow.position.copy(bulb.position);
        timberGroup.add(lampGlow);
        const alcoveGlow = new THREE.Sprite(lampGlowMat);
        alcoveGlow.scale.setScalar(1.25);
        alcoveGlow.position.set(g.alcove.x, g.floorY + 1.55, g.alcove.z);
        timberGroup.add(alcoveGlow);
      }
      const fill = (
        items: { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler }[],
        mat: THREE.Material,
      ) => {
        const inst = new THREE.InstancedMesh(unitBox, mat, items.length);
        items.forEach((it, i) => {
          this.dummy.position.copy(it.pos);
          this.dummy.scale.copy(it.scale);
          this.dummy.rotation.copy(it.rot);
          this.dummy.updateMatrix();
          inst.setMatrixAt(i, this.dummy.matrix);
        });
        inst.castShadow = true;
        inst.receiveShadow = true;
        timberGroup.add(inst);
      };
      fill(beams, woodMat);
      fill(planks, woodDark);
    }
    const sleeperLight = new THREE.PointLight(0xffb37a, 42, 18, 1.7);
    const sc = cellCenter(8, 38, 8);
    sleeperLight.position.set(sc.x + 1.5, sc.y + 0.6, sc.z + 2.2);
    this.scene.add(sleeperLight);
    this.sleeperLight = sleeperLight;

    // --- hero tool viewmodels (R6): tool-only, no hands, one distinct
    // prop per tier, lower right angled toward the crosshair ---
    const toolKit = { painted: paintedTex, blue: blueTex, corr: corrTex, steel: steelMat, darkSteel };
    this.tools = buildAllTools(toolKit);
    // R7: swap in the real external CC0 tool models over the fitted
    // fallbacks as soon as they load (usually before first click).
    void attachExternalTools(this.tools, toolKit).then((tiers) => {
      console.info("[melt] external tool models loaded for tiers", tiers.join(","));
    });
    for (const t of this.tools) {
      t.group.visible = false;
      this.viewmodel.add(t.group);
    }
    // BUILD R16: thermal charge canister, held while Q is held and
    // thrown on release. Fitted geometry in station orange/cream with
    // a glowing core band, safety pin ring and tail fins.
    const chargeGlowMat = new THREE.MeshStandardMaterial({
      color: 0x2a1404, emissive: 0xff8a1a, emissiveIntensity: 2.4, roughness: 0.5,
    });
    const chargeCream = new THREE.MeshStandardMaterial({ color: 0xf2e8d8, roughness: 0.62, metalness: 0.08 });
    const buildCanister = () => {
      const g = new THREE.Group();
      const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, rz = 0) => {
        m.position.set(x, y, z); m.rotation.x = rx; m.rotation.z = rz; g.add(m); return m;
      };
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.26, 24), orangePaint), 0, 0, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.035, 24), darkSteel), 0, 0.145, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.035, 24), darkSteel), 0, -0.145, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.055, 24), chargeGlowMat), 0, 0.02, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 24), chargeCream), 0, -0.075, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.07, 16), steelMat), 0, 0.195, 0);
      const pin = add(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 20), steelMat), 0.07, 0.21, 0);
      pin.rotation.y = Math.PI / 2.4;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const fin = add(new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.11, 0.075, 2, 0.005), darkSteel),
          Math.cos(a) * 0.1, -0.16, Math.sin(a) * 0.1);
        fin.rotation.y = -a;
      }
      return g;
    };
    this.chargeViewmodel = buildCanister();
    this.chargeViewmodel.scale.setScalar(1.35);
    this.chargeViewmodel.position.set(-0.02, 0.1, -0.08);
    this.chargeViewmodel.rotation.set(-0.5, 0.35, 0.22);
    this.chargeViewmodel.visible = false;
    this.viewmodel.add(this.chargeViewmodel);
    for (let i = 0; i < 6; i++) {
      const m = buildCanister();
      m.visible = false;
      this.thrownChargeMeshes.push(m);
      this.scene.add(m);
    }
    // aim arc dots + impact ring (depth-test off so the arc reads
    // over the pit rim and inside caverns)
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute("position", new THREE.BufferAttribute(this.chargeArcPos, 3));
    this.chargeArc = new THREE.Points(arcGeo, new THREE.PointsMaterial({
      color: 0xffb020, size: 0.11, transparent: true, opacity: 0.95,
      map: softSprite(), depthWrite: false, depthTest: false,
    }));
    this.chargeArc.frustumCulled = false;
    this.chargeArc.renderOrder = 16;
    this.chargeArc.visible = false;
    this.scene.add(this.chargeArc);
    this.chargeImpactRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.035, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.chargeImpactRing.rotation.x = Math.PI / 2;
    this.chargeImpactRing.renderOrder = 16;
    this.chargeImpactRing.visible = false;
    this.scene.add(this.chargeImpactRing);
    this.scene.add(this.chargeLight);
    this.viewmodel.position.set(0.45, -0.41, -0.98);
    this.viewmodel.rotation.set(0.03, 0.4, 0.07);
    this.viewmodel.scale.setScalar(0.84);
    this.camera.add(this.viewmodel);
    // warm sunset key + cool rim so the tool catches the light like a hero
    // prop; both ride the camera so the viewmodel never goes flat/black
    const toolKey = new THREE.PointLight(0xffc9a0, 2.6, 4.5, 1.6);
    toolKey.position.set(-0.7, 0.55, -0.4);
    this.camera.add(toolKey);
    const toolRim = new THREE.PointLight(0x9fd4ff, 1.5, 4.5, 1.6);
    toolRim.position.set(0.85, 0.25, -1.5);
    this.camera.add(toolRim);
    // cold-air breath fog, a faint puff low in frame every few seconds
    this.breath = new THREE.Sprite(new THREE.SpriteMaterial({
      color: 0xeaf4fb, transparent: true, opacity: 0,
      map: softSprite(), depthWrite: false, depthTest: false,
    }));
    this.breath.position.set(-0.07, -0.3, -0.78);
    this.breath.scale.set(0.5, 0.34, 1);
    this.breath.renderOrder = 20;
    this.camera.add(this.breath);

    for (let t = 0; t < 7; t++) {
      const grp = new THREE.Group();
      grp.visible = false;
      this.tierGroups.push(grp);
      this.scene.add(grp);
    }
    this.scene.add(this.heaterGroup);
    // Drift Catcher Melters are fitted geometry built synchronously here,
    // never an async model: a bought heater is visible the same frame
    // it is deployed (the old barrel stove loaded last in the prop
    // queue and could earn while invisible).
    this.buildSnowMelters({ orangePaint, blueMetal, darkSteel, steelMat, snowMat });
    this.scene.add(this.heaterLight);

    // BUILD R23 wildlife layer (penguins/seal/skuas/whale/calving)
    this.wildlife = buildWildlife(this.scene, terrainHeight, softSprite);

    this.setQuality("medium");
    this.resize();
  }

  /** BUILD R23: iceberg calving event, returns berg position. */
  triggerBergCalving(): THREE.Vector3 {
    return this.wildlife.triggerCalving();
  }

  setQuality(q: "low" | "medium" | "high") {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    const baseRatio = this.lowPower ? 0.75 : q === "low" ? 1 : q === "medium" ? Math.min(dpr, 1.25) : Math.min(dpr, 1.75);
    this.renderer.setPixelRatio(baseRatio * this.resolutionScale);
    this.renderer.shadowMap.enabled = q !== "low" && !this.lowPower;
    this.sun.castShadow = q !== "low" && !this.lowPower;
    const size = q === "low" ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.snow.visible = q !== "low";
    if (this.windStreaks) this.windStreaks.visible = q !== "low";
    this.field.setCastShadow(q !== "low" && !this.lowPower);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** BUILD R24 display settings. All static setters: no per-frame
   *  cost, no new lights/meshes (frame-bloat guard). */
  setFov(fov: number) {
    this.baseFov = Math.max(60, Math.min(100, fov));
    this.camera.fov = this.baseFov + this.fovKick;
    this.camera.updateProjectionMatrix();
  }
  setResolutionScale(scale: number) {
    this.resolutionScale = Math.min(1.25, Math.max(0.5, scale));
    this.setQuality(this.quality);
  }
  setColourblindMarkers(on: boolean) {
    // Okabe-Ito blue dye on a white underlay: distinguishable by
    // luminance and shape for red-green and blue-yellow deficiency.
    for (const m of this.markerMats) {
      m.color.setHex(on ? 0x0072b2 : 0xc93324);
      m.emissive.setHex(on ? 0x003a5c : 0x5e0f06);
    }
    for (const u of this.markerUnderlay) u.visible = on;
    const sonarMat = this.sonarPoints.material as THREE.PointsMaterial;
    sonarMat.color.setHex(on ? 0x56b4e9 : 0xffd98a);
  }

  /** Full ice remesh (load / reset / new expedition). */
  refreshIce() {
    this.field.updateMeshes(10000, null);
    this.updateHardRocks();
    this.updateMeltX();
  }

  /** Per-frame upkeep: remesh a few dirty chunks near the action (never
   *  the whole mass), refresh embedded rock and the red X a few times a
   *  second. Budget scales with the quality preset. */
  updateIce(focus: THREE.Vector3) {
    const budget = this.lowPower || this.quality === "low" ? 2 : this.quality === "medium" ? 3 : 5;
    this.field.updateMeshes(budget, focus);
    // R10: the red X must vanish as soon as the centre melts, not only on
    // a full refresh, or it floats over the open shaft as a ghost decal.
    this.updateMeltX();
  }

  private updateMeltX() {
    const centre = this.field.sample(OX + NX / 2, -0.1, OZ + NZ / 2);
    for (const strip of this.meltXStrips) strip.visible = centre > -0.25;
  }

  /** Embedded basalt: scale by how far the ice surface has receded. */
  updateHardRocks() {
    HARD_POSITIONS.forEach((pos, i) => {
      const v = this.field.sample(pos.x, pos.y, pos.z);
      const emerge = THREE.MathUtils.clamp((0.5 - v) / 0.9, 0, 1);
      const gone = THREE.MathUtils.clamp(1 - (-v - 0.75) / 0.55, 0, 1);
      const scale = 0.92 * emerge * gone;
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(Math.max(scale, 0.0001));
      const h = Math.sin(i * 12.9898) * 43758.5453;
      const frac = h - Math.floor(h);
      this.dummy.rotation.set(frac * 2.4, frac * 5.1, frac * 1.7);
      this.dummy.updateMatrix();
      this.hardRocks.setMatrixAt(i, this.dummy.matrix);
    });
    this.hardRocks.instanceMatrix.needsUpdate = true;
  }

  /** Small ice chunks calving off the melting face. */
  spawnCalving(at: THREE.Vector3, normal: THREE.Vector3, n: number) {
    for (let k = 0; k < n; k++) {
      const chunk = this.calving[this.calvingCursor] as (typeof this.calving)[number];
      this.calvingCursor = (this.calvingCursor + 1) % this.calving.length;
      chunk.scale = 0.14 + Math.random() * 0.3;
      chunk.life = 2.6 + Math.random() * 1.6;
      chunk.mesh.visible = true;
      chunk.mesh.position.copy(at).addScaledVector(normal, 0.25);
      chunk.mesh.position.x += (Math.random() - 0.5) * 0.7;
      chunk.mesh.position.z += (Math.random() - 0.5) * 0.7;
      chunk.mesh.scale.setScalar(chunk.scale);
      chunk.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      chunk.vel.copy(normal).multiplyScalar(0.5 + Math.random() * 0.9);
      chunk.vel.y += 0.4 + Math.random() * 0.7;
      chunk.vel.x += (Math.random() - 0.5) * 0.8;
      chunk.vel.z += (Math.random() - 0.5) * 0.8;
      chunk.spin.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
    }
  }

  burst(x: number, y: number, z: number, n: number, spread = 3) {
    for (let k = 0; k < n; k++) {
      const i = this.steamCursor;
      this.steamCursor = (this.steamCursor + 1) % this.steamLife.length;
      this.steamLife[i] = this.steamMaxLife[i] = 1.1 + Math.random() * 1.1;
      this.steamPos[i * 3] = x + (Math.random() - 0.5) * 0.5;
      this.steamPos[i * 3 + 1] = y + Math.random() * 0.3;
      this.steamPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      this.steamVel[i * 3] = (Math.random() - 0.5) * spread * 0.55;
      this.steamVel[i * 3 + 1] = 0.7 + Math.random() * spread * 0.42;
      this.steamVel[i * 3 + 2] = (Math.random() - 0.5) * spread * 0.55;
    }
  }

  syncPickups(pickups: PickupSave[]) {
    this.lastPickups = pickups;
    const seen = new Set<string>();
    for (const p of pickups) {
      const key = p.kind + ":" + p.id + ":" + p.x.toFixed(1) + "," + p.y.toFixed(1) + "," + p.z.toFixed(1);
      seen.add(key);
      if (this.pickupMeshes.has(key)) continue;
      const obj = this.makePickupMesh(p);
      obj.position.set(p.x, p.y, p.z);
      // fixed resting orientation from the pickup id: finds lie where
      // they melted out and never rotate or bob (R9)
      let seed = 0;
      for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
      obj.rotation.y = (seed % 628) / 100;
      obj.userData.seed = seed;
      this.scene.add(obj);
      this.pickupMeshes.set(key, obj);
    }
    for (const [key, obj] of this.pickupMeshes) {
      if (!seen.has(key)) {
        this.scene.remove(obj);
        this.pickupMeshes.delete(key);
      }
    }
  }


  /**
   * BUILD R23 distinct find silhouettes: each named find gets a
   * fitted body (tusk, amber, tablet, astrolabe, idol, scale...)
   * instead of a generic crystal cluster. Static, grounded.
   */
  private findBody(id: string, seed: number, mat: THREE.Material, scale: number): THREE.Group {
    const g = new THREE.Group();
    const std = (color: number, rough = 0.6, metal = 0.1, emissive = 0) =>
      new THREE.MeshStandardMaterial({
        color, roughness: rough, metalness: metal, envMapIntensity: 0.7,
        ...(emissive ? { emissive, emissiveIntensity: 0.5 } : {}),
      });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material,
      x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };
    const lathe = (pts: [number, number][], seg = 18) =>
      new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    switch (id) {
      case "f1": // weather log: bound book with strap
        add(new RoundedBoxGeometry(0.44, 0.1, 0.33, 2, 0.02), std(0x5a4030, 0.8), 0, 0.06, 0);
        add(new RoundedBoxGeometry(0.4, 0.06, 0.29, 2, 0.012), std(0xf2e8d8, 0.92, 0), 0.014, 0.085, 0);
        add(new THREE.BoxGeometry(0.06, 0.115, 0.34), std(0x2e3d4d, 0.6), 0.1, 0.06, 0);
        break;
      case "f2": // blue ice core: drilled cylinder with banding
        add(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 20), mat, 0, 0.32, 0, 0, 0, 0.12);
        for (let i = 0; i < 4; i++) {
          add(new THREE.TorusGeometry(0.132, 0.008, 6, 24), std(0xeaf7ff, 0.3),
            -0.075 + i * 0.05, 0.14 + i * 0.14, 0, Math.PI / 2, 0, 0.12);
        }
        break;
      case "f3": // ancient air bubbles: glassy cluster in ice
        add(lathe([[0.001, 0], [0.3, 0.02], [0.34, 0.2], [0.26, 0.42], [0.001, 0.5]], 9), mat, 0, 0, 0);
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4;
          add(new THREE.SphereGeometry(0.035 + (i % 3) * 0.014, 10, 8),
            std(0xffffff, 0.1, 0, 0x9fd8f2),
            Math.cos(a) * 0.14, 0.14 + (i % 4) * 0.09, Math.sin(a) * 0.14);
        }
        break;
      case "f4": { // mammoth tusk: curved tapered segments
        let x = -0.42, y = 0.05, ang = 0.25;
        for (let i = 0; i < 7; i++) {
          const r = 0.085 - i * 0.01;
          add(new THREE.CylinderGeometry(r * 0.82, r, 0.24, 12),
            std(0xe8dcc2, 0.55), x, y, 0, 0, 0, Math.PI / 2 - ang);
          x += Math.cos(ang) * 0.2; y += Math.sin(ang) * 0.2; ang += 0.16;
        }
        break;
      }
      case "f5": // lake microbes: glowing colony discs on rock
        add(new THREE.IcosahedronGeometry(0.3, 0), std(0x4c5a66, 0.95), 0, 0.1, 0).scale.y = 0.55;
        for (let i = 0; i < 9; i++) {
          const a = i * 2.7;
          add(new THREE.CylinderGeometry(0.05 + (i % 3) * 0.02, 0.06 + (i % 3) * 0.02, 0.03, 12),
            std(0x2dd4bf, 0.35, 0, 0x0d7a6a),
            Math.cos(a) * 0.17, 0.24 + (i % 3) * 0.03, Math.sin(a) * 0.17);
        }
        break;
      case "f6": // fossil pine cone: stacked scales
        for (let row = 0; row < 6; row++) {
          const n = 7 - Math.floor(row / 2);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + row * 0.5;
            const r = 0.16 - row * 0.018;
            add(new THREE.ConeGeometry(0.055, 0.13, 6), std(0x6e4f30, 0.9),
              Math.cos(a) * r, 0.08 + row * 0.085, Math.sin(a) * r,
              Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
          }
        }
        break;
      case "f7": // forest amber: droplet with dark inclusion
        add(lathe([[0.001, 0], [0.2, 0.04], [0.26, 0.22], [0.18, 0.44], [0.001, 0.56]], 20),
          new THREE.MeshPhysicalMaterial({
            color: 0xd98a1e, roughness: 0.15, clearcoat: 0.8,
            transparent: true, opacity: 0.88, emissive: 0x6e3c05, emissiveIntensity: 0.45,
          }), 0, 0, 0);
        add(new THREE.IcosahedronGeometry(0.07, 0), std(0x2c1c0c, 0.7), 0.02, 0.24, 0);
        break;
      case "f8": // carved tablet: slab with sun/tunnel/eye rings
        add(new RoundedBoxGeometry(0.52, 0.68, 0.1, 2, 0.02), std(0x7a8894, 0.9), 0, 0.36, 0, -0.14);
        for (let i = 0; i < 3; i++) {
          add(new THREE.TorusGeometry(0.09 - i * 0.018, 0.012, 6, 24),
            std(0x2e3d4d, 0.7), 0, 0.56 - i * 0.2, 0.06 - i * 0.028);
        }
        break;
      case "f9": // bronze astrolabe: nested rings on a stand
        add(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 16), std(0x8a6428, 0.4, 0.85), 0, 0.04, 0);
        add(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), std(0x8a6428, 0.4, 0.85), 0, 0.16, 0);
        add(new THREE.TorusGeometry(0.24, 0.022, 10, 36), std(0xc9973f, 0.3, 0.9), 0, 0.46, 0);
        add(new THREE.TorusGeometry(0.19, 0.016, 8, 32), std(0xc9973f, 0.3, 0.9), 0, 0.46, 0, 0.7, 0.4);
        add(new THREE.TorusGeometry(0.13, 0.013, 8, 28), std(0xe0b45c, 0.28, 0.9), 0, 0.46, 0, -0.5, 1.1);
        add(new THREE.SphereGeometry(0.045, 12, 10), std(0x7dd3fc, 0.2, 0.2, 0x1a5d7a), 0, 0.46, 0);
        break;
      case "f10": // obsidian idol: squat lathe figure, closed-eye band
        add(lathe([[0.001, 0], [0.26, 0.02], [0.3, 0.2], [0.22, 0.42], [0.2, 0.58], [0.001, 0.66]], 14),
          new THREE.MeshPhysicalMaterial({
            color: 0x1c2129, roughness: 0.22, clearcoat: 0.7, envMapIntensity: 1.0,
          }), 0, 0, 0);
        add(new THREE.TorusGeometry(0.2, 0.018, 8, 28), std(0xc9973f, 0.35, 0.85), 0, 0.52, 0, Math.PI / 2);
        break;
      case "f11": // heartbeat crystal: tall warm cluster
        g.add(specimenCluster(seed, new THREE.MeshPhysicalMaterial({
          color: 0xffb37a, roughness: 0.18, flatShading: true, clearcoat: 0.7,
          emissive: 0xa64d08, emissiveIntensity: 0.85, envMapIntensity: 1.0,
        }), 1.35));
        break;
      case "f12": // Sleeper's scale: curved overlapping plates
        for (let i = 0; i < 5; i++) {
          const plate = add(new THREE.CylinderGeometry(0.34 - i * 0.03, 0.34 - i * 0.03, 0.05, 18, 1, false, 0, Math.PI),
            new THREE.MeshPhysicalMaterial({
              color: 0x3d6b7a, roughness: 0.3, clearcoat: 0.6,
              emissive: 0x123a44, emissiveIntensity: 0.5, side: THREE.DoubleSide,
            }), (i - 2) * 0.13, 0.16 + Math.abs(i - 2) * -0.03, 0, 0.5, 0, 0.25);
          plate.scale.z = 1.25;
        }
        break;
      default:
        g.add(specimenCluster(seed, mat, 1));
        break;
    }
    g.scale.setScalar(scale);
    return g;
  }

  private makePickupMesh(p: PickupSave): THREE.Object3D {
    const grp = new THREE.Group();
    const glowColor = p.kind === "relic" ? 0xffd98a : p.kind === "key" ? 0xffb020
      : p.kind === "lore" ? 0x7dd3fc : p.kind === "cache" ? 0xff9a3d : 0xa5f3fc;
    let body: THREE.Object3D | null = null;
    if (p.kind === "specimen" || p.kind === "relic") {
      let seed = 7;
      for (const ch of p.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
      const mat = (p.kind === "relic" ? this.relicMat : this.specimenMat) ??
        new THREE.MeshStandardMaterial({ color: glowColor, roughness: 0.3, flatShading: true });
      body = this.findBody(p.id, seed, mat, p.kind === "relic" ? 1.25 : 0.9);
    } else if (p.kind === "lore" && this.toolboxTemplate) {
      body = this.toolboxTemplate.clone();
    } else if (p.kind === "cache" && this.crateTemplate) {
      body = this.crateTemplate.clone();
      body.scale.multiplyScalar(0.8);
    }
    if (!body) {
      // BUILD R17 fitted fallbacks, readable before the async toolbox /
      // crate models land: expedition logbook, supply crate, brass key
      const g = new THREE.Group();
      const mat = (color: number, rough = 0.7, metal = 0.1) =>
        new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      const add = (geo: THREE.BufferGeometry, m: THREE.Material,
        x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, rz);
        mesh.castShadow = true;
        g.add(mesh);
        return mesh;
      };
      if (p.kind === "lore") {
        // logbook: dark cover, cream page block, orange spine band
        add(new RoundedBoxGeometry(0.42, 0.09, 0.32, 2, 0.02), mat(0x2e3d4d, 0.62), 0, 0.05, 0);
        add(new RoundedBoxGeometry(0.38, 0.055, 0.28, 2, 0.012), mat(0xf2e8d8, 0.9, 0), 0.012, 0.075, 0);
        add(new THREE.BoxGeometry(0.05, 0.1, 0.33), mat(0xe86a1c, 0.55), -0.19, 0.05, 0);
        add(new THREE.BoxGeometry(0.2, 0.012, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x1a2a38, emissive: 0x7dd3fc, emissiveIntensity: 0.9 }),
          0.03, 0.108, 0);
        g.rotation.z = 0.06;
      } else if (p.kind === "cache") {
        // supply crate: wood slats, steel corner bands, orange stencil band
        add(new RoundedBoxGeometry(0.72, 0.44, 0.52, 2, 0.02), mat(0x8a6f50, 0.92, 0), 0, 0.22, 0);
        for (const sx of [-0.33, 0.33]) {
          add(new THREE.BoxGeometry(0.05, 0.46, 0.54), mat(0x39485a, 0.55, 0.6), sx, 0.22, 0);
        }
        add(new THREE.BoxGeometry(0.74, 0.09, 0.54), mat(0xe86a1c, 0.6), 0, 0.36, 0);
        add(new THREE.BoxGeometry(0.74, 0.05, 0.54), mat(0x6e5638, 0.92, 0), 0, 0.12, 0);
      } else if (p.kind === "key") {
        // brass key: ring bow, shaft, two teeth, lying on the floor
        const brass = mat(0xc9973f, 0.32, 0.9);
        add(new THREE.TorusGeometry(0.11, 0.028, 10, 24), brass, -0.2, 0.05, 0, Math.PI / 2);
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), brass, 0.08, 0.05, 0, 0, 0, Math.PI / 2);
        add(new THREE.BoxGeometry(0.05, 0.04, 0.13), brass, 0.24, 0.04, 0.07);
        add(new THREE.BoxGeometry(0.05, 0.04, 0.09), brass, 0.14, 0.04, 0.05);
      } else {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.26),
          new THREE.MeshStandardMaterial({
            color: glowColor, roughness: 0.25, metalness: 0.1,
            emissive: glowColor, emissiveIntensity: 0.55, flatShading: true,
          }));
        m.position.y = 0.1;
        g.add(m);
      }
      body = g;
    }
    // BUILD R23 entity presentation: ice plinth, glow rim, frost
    // dust, name plaque and a gentle glint. Static, grounded,
    // consistent scale; nothing spins or bobs.
    {
      const plinthMat = new THREE.MeshPhysicalMaterial({
        color: 0x9fd4ec, roughness: 0.28, flatShading: true,
        clearcoat: 0.5, envMapIntensity: 0.9,
        emissive: 0x14384c, emissiveIntensity: 0.35,
      });
      const plinthProfile = [
        [0.001, 0], [0.52, 0], [0.58, 0.07], [0.5, 0.16], [0.42, 0.2], [0.001, 0.21],
      ].map(([r, y]) => new THREE.Vector2(r as number, y as number));
      const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthProfile, 9), plinthMat);
      plinth.position.y = -0.04;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      grp.add(plinth);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.016, 8, 40),
        new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.75 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.035;
      grp.add(rim);
      grp.userData.rim = rim;
      const dust = new THREE.Mesh(driftRidgeGeometry(),
        this.yardSnowMat ?? new THREE.MeshStandardMaterial({ color: 0xeaf6fd, roughness: 0.9 }));
      dust.scale.set(0.42, 0.1, 0.42);
      dust.position.y = -0.03;
      dust.receiveShadow = true;
      grp.add(dust);
      body.position.y += 0.17;
      const find = FINDS.find((f) => f.id === p.id);
      const title = find?.name ??
        CAVERNS.find((c) => c.id + "-bonus" === p.id)?.bonus?.name ??
        BRANCH_GEOMETRY.find((g) => g.cav.id + "-branch" === p.id)?.branch.payoff.name ??
        (p.kind === "key" ? "Brass Key"
        : p.kind === "cache" ? "Supply Cache"
        : p.kind === "lore" ? (LORE[p.id]?.title ?? "Expedition Log")
        : p.kind === "relic" ? "Relic" : "Specimen");
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.155),
        new THREE.MeshBasicMaterial({
          map: makeLabelTexture(title.toUpperCase(), "WALK OVER TO COLLECT"),
        }));
      plaque.position.set(0, 0.13, 0.56);
      plaque.rotation.x = -0.42;
      grp.add(plaque);
      const glint = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xffffff, transparent: true, opacity: 0.5,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glint.scale.setScalar(0.34);
      glint.position.set(0.16, 0.62, 0.1);
      grp.add(glint);
      grp.userData.glint = glint;
    }
    grp.add(body);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      color: glowColor, transparent: true, opacity: 0.32,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.setScalar(0.95);
    glow.position.y = 0.45;
    grp.add(glow);
    grp.userData.glow = glow;
    return grp;
  }

  startDressing() {
    if (this.dressingStarted || this.disposed) return;
    this.dressingStarted = true;
    window.setTimeout(() => { void this.loadProps(); }, 350);
  }

  /**
   * Drift Catcher Melters (R13 base, R15 visual progression). A
   * slatted drift-fence wing and flared capture panels face the
   * prevailing north-west drift wind and funnel blowing snow into an
   * open hopper; a static auger screw sits in its trough over the
   * burner, and meltwater leaves through an insulated discharge hose
   * and manifold line to the meltwater tank. Exactly four units;
   * purchases past the fourth upgrade them in rotation, each tier a
   * merged add-on snapshot (Tier 2 bigger scoops + extra stack,
   * Tier 3 insulated cream housing + twin stacks + auger housing +
   * gauge/light cluster, Tier 4 flagship capture wings + enclosed
   * canopy + glowing core window + beacon, Tier 5 overdrive trim).
   * All melter parts are static for frame rate: no spinning auger,
   * pile cycle, glow flicker or blinking lamps; only the shared
   * steam pool spawns, faster in gusts and at higher tiers. Fitted
   * geometry over the sourced PBR materials, parts merged per
   * material, built synchronously so a bought unit is never
   * invisible. Local frame: front faces +z/south toward spawn; the
   * capture scoop opens to the north-west behind the hopper.
   */
  private buildSnowMelters(kit: {
    orangePaint: THREE.Material; blueMetal: THREE.Material;
    darkSteel: THREE.Material; steelMat: THREE.Material; snowMat: THREE.Material;
  }) {
    const hopperMat = (kit.orangePaint as THREE.MeshStandardMaterial).clone();
    hopperMat.side = THREE.DoubleSide;
    hopperMat.map = makeMelterSkinTexture("side");
    hopperMat.color = new THREE.Color(0xf2c9a8);
    const mats: Record<string, THREE.Material> = {
      orange: kit.orangePaint,
      hopper: hopperMat,
      dark: kit.darkSteel,
      steel: kit.steelMat,
      blue: kit.blueMetal,
      snow: kit.snowMat,
      // R15 upgrade trim: module-matching cream panels, polished
      // orange fascia, dark core glass (few materials, merged)
      cream: new THREE.MeshStandardMaterial({ color: 0xf0e2c8, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.45 }),
      polished: new THREE.MeshStandardMaterial({ color: 0xe86a1c, roughness: 0.38, metalness: 0.18, envMapIntensity: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x14242f, roughness: 0.22, metalness: 0.4, envMapIntensity: 0.9 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.92, metalness: 0.05 }),
      red: new THREE.MeshStandardMaterial({ color: 0xb23a24, roughness: 0.62, metalness: 0.35, envMapIntensity: 0.4 }),
      skinFront: new THREE.MeshStandardMaterial({ map: makeMelterSkinTexture("front"), roughness: 0.82, metalness: 0.08, envMapIntensity: 0.3 }),
      skinSide: new THREE.MeshStandardMaterial({ map: makeMelterSkinTexture("side"), roughness: 0.82, metalness: 0.08, envMapIntensity: 0.3 }),
      control: new THREE.MeshStandardMaterial({ map: makeMelterControlTexture(), roughness: 0.55, metalness: 0.2, envMapIntensity: 0.4 }),
    };
    type Parts = Map<string, THREE.BufferGeometry[]>;
    const collector = () => {
      const parts: Parts = new Map();
      const add = (
        key: string, geo: THREE.BufferGeometry,
        x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1,
      ) => {
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(sx, sy, sz),
        );
        // RoundedBoxGeometry is non-indexed, the rest indexed;
        // mergeGeometries needs one or the other throughout
        const flat = geo.index ? geo.toNonIndexed() : geo;
        flat.applyMatrix4(m);
        geo = flat;
        const list = parts.get(key) ?? [];
        list.push(geo);
        parts.set(key, list);
      };
      const build = (parent: THREE.Object3D) => {
        for (const [key, geos] of parts) {
          const merged = geos.length === 1 ? (geos[0] as THREE.BufferGeometry) : mergeGeometries(geos);
          // merge failure must never make a bought unit invisible:
          // fall back to the individual parts
          for (const geo of merged ? [merged] : geos) {
            const mesh = new THREE.Mesh(geo, mats[key] as THREE.Material);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
          }
        }
      };
      return { add, build, parts };
    };
    type Collector = ReturnType<typeof collector>;
    // R15: one merged snapshot per visual tier. Tier N's group holds
    // every add-on up to N merged per material, so only one snapshot
    // is ever visible and an upgraded unit costs no more draw calls
    // than its materials, however many tiers it has stacked.
    const buildSnapshot = (parent: THREE.Object3D, layers: Collector[]) => {
      const byMat = new Map<string, THREE.BufferGeometry[]>();
      for (const layer of layers) {
        for (const [key, geos] of layer.parts) {
          const list = byMat.get(key) ?? [];
          list.push(...geos);
          byMat.set(key, list);
        }
      }
      for (const [key, geos] of byMat) {
        const merged = geos.length === 1 ? (geos[0] as THREE.BufferGeometry) : mergeGeometries(geos);
        for (const geo of merged ? [merged] : geos) {
          const mesh = new THREE.Mesh(geo, mats[key] as THREE.Material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
        }
      }
    };
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const cyl = (r0: number, r1: number, h: number, seg = 14) => new THREE.CylinderGeometry(r0, r1, h, seg);
    const tube = (pts: [number, number, number][], r: number, seg = 28) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, 8);

    // shared auger screw: shaft + helical flighting, static in place
    // (R15 performance: barely visible, so it no longer spins)
    const helixPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const a = t * Math.PI * 2 * 6;
      helixPts.push(new THREE.Vector3(-0.5 + t, Math.cos(a) * 0.072, Math.sin(a) * 0.072));
    }
    const augerGeo = mergeGeometries([
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 180, 0.02, 6),
      cyl(0.032, 0.032, 1.12, 10).applyMatrix4(
        new THREE.Matrix4().makeRotationZ(Math.PI / 2)),
    ]) as THREE.BufferGeometry;
    const pileGeo = driftRidgeGeometry();
    // shared R15 special materials (static emissives, no animation)
    const pipMat = new THREE.MeshStandardMaterial({
      color: 0x3a2403, emissive: 0xffb020, emissiveIntensity: 2.2, roughness: 0.4,
    });
    const overdriveMat = new THREE.MeshStandardMaterial({
      color: 0x062a33, emissive: 0x38e0d3, emissiveIntensity: 2.6, roughness: 0.35,
    });
    const plumeMat = new THREE.SpriteMaterial({
      color: 0xeaf4fb, transparent: true, opacity: 0.16,
      map: softSprite(), depthWrite: false,
    });
    const beaconGlowMat = new THREE.SpriteMaterial({
      color: 0xffb020, transparent: true, opacity: 0.38,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    });

    HEATER_POSITIONS.forEach((pos, idx) => {
      const { add, build } = collector();
      // --- skid frame: towable steel skids, crossmembers, tow eye ---
      for (const sx of [-0.6, 0.6]) {
        add("dark", box(0.16, 0.18, 1.5), sx, 0.09, 0);
        add("dark", box(0.16, 0.16, 0.36), sx, 0.14, 0.84, -0.48); // bevelled skid tip
        add("dark", box(0.16, 0.16, 0.3), sx, 0.13, -0.82, 0.42);
      }
      for (const cz of [-0.55, 0.55]) add("dark", box(1.36, 0.1, 0.14), 0, 0.2, cz);
      add("steel", new THREE.TorusGeometry(0.07, 0.02, 8, 16), 0, 0.2, 0.98);
      // --- insulated burner housing with canvas skins (seams, rivets,
      // rust streaks, frost) and angle-iron corner trim ---
      add("dark", box(1.5, 0.14, 1.14), 0, 0.3, 0); // plinth
      add("orange", new RoundedBoxGeometry(1.56, 0.92, 1.08, 3, 0.045), 0, 0.83, 0);
      add("skinFront", new THREE.PlaneGeometry(1.5, 0.86), 0, 0.83, 0.545);
      add("skinSide", new THREE.PlaneGeometry(1.02, 0.86), 0.785, 0.83, 0, 0, Math.PI / 2);
      add("skinSide", new THREE.PlaneGeometry(1.02, 0.86), -0.785, 0.83, 0, 0, -Math.PI / 2);
      for (const cx of [-0.76, 0.76]) for (const cz of [-0.52, 0.52])
        add("dark", box(0.07, 0.92, 0.07), cx, 0.83, cz);
      add("dark", box(1.62, 0.06, 0.08), 0, 1.3, 0.54);
      add("dark", box(1.62, 0.06, 0.08), 0, 1.3, -0.54);
      add("dark", box(0.08, 0.06, 1.14), -0.79, 1.3, 0);
      add("dark", box(0.08, 0.06, 1.14), 0.79, 1.3, 0);
      for (const lx of [-0.7, 0.7]) for (const lz of [-0.45, 0.45])
        add("steel", new THREE.TorusGeometry(0.05, 0.014, 7, 14), lx, 1.34, lz); // lifting eyes
      // rear louvres
      for (let i = 0; i < 5; i++) add("dark", box(0.7, 0.045, 0.03), 0.15, 0.62 + i * 0.13, -0.55, 0.5);
      // --- burner door: glowing grate behind bars, hinges, hand wheel ---
      add("dark", new RoundedBoxGeometry(0.62, 0.62, 0.07, 2, 0.03), -0.38, 0.8, 0.56);
      for (let i = 0; i < 5; i++) add("dark", box(0.035, 0.48, 0.03), -0.56 + i * 0.09, 0.8, 0.615);
      for (const gy of [0.66, 0.94]) add("dark", box(0.48, 0.035, 0.03), -0.38, gy, 0.615);
      for (const hy of [0.58, 1.02]) add("steel", cyl(0.028, 0.028, 0.12, 9), -0.71, hy, 0.58);
      add("red", new THREE.TorusGeometry(0.09, 0.018, 8, 18), -0.02, 0.52, 0.63);
      add("red", box(0.17, 0.028, 0.028), -0.02, 0.52, 0.63);
      add("red", box(0.028, 0.17, 0.028), -0.02, 0.52, 0.63);
      add("steel", cyl(0.03, 0.03, 0.09, 9), -0.02, 0.52, 0.58, Math.PI / 2);
      // --- control panel: canvas face with gauge, needle, buttons ---
      add("blue", new RoundedBoxGeometry(0.44, 0.58, 0.09, 2, 0.03), 0.47, 0.88, 0.57);
      add("control", new THREE.PlaneGeometry(0.38, 0.52), 0.47, 0.88, 0.62);
      add("steel", new THREE.TorusGeometry(0.085, 0.016, 8, 20), 0.47, 0.965, 0.625);
      add("dark", box(0.012, 0.07, 0.01), 0.485, 0.98, 0.63, 0, 0, -0.8); // gauge needle
      add("red", cyl(0.028, 0.028, 0.035, 12), 0.54, 0.72, 0.625, Math.PI / 2); // stop button
      add("dark", cyl(0.045, 0.05, 0.05, 12), 0.68, 1.33, 0.45); // beacon base
      // --- open hopper: tapered bin, rim, grate bars, dark interior ---
      add("hopper", cyl(0.5, 0.38, 0.56, 4), 0.12, 1.58, -0.08, 0, Math.PI / 4, 0, 1.9, 1, 1.22);
      add("dark", box(1.42, 0.06, 0.09), 0.12, 1.87, 0.37);
      add("dark", box(1.42, 0.06, 0.09), 0.12, 1.87, -0.53);
      add("dark", box(0.09, 0.06, 0.96), -0.57, 1.87, -0.08);
      add("dark", box(0.09, 0.06, 0.96), 0.81, 1.87, -0.08);
      add("dark", box(1.1, 0.04, 0.68), 0.12, 1.42, -0.08); // interior floor
      for (let i = 0; i < 6; i++) add("dark", box(0.04, 0.035, 0.82), -0.43 + i * 0.22, 1.8, -0.08);
      for (const fx of [-0.3, 0.12, 0.54]) add("dark", box(0.05, 0.52, 0.04), fx, 1.58, 0.33, 0.18); // stiffeners
      // flared capture cheek panels on the windward (north + west) rims
      add("hopper", box(1.42, 0.34, 0.035), 0.12, 2.0, -0.62, -0.5);
      add("hopper", box(0.035, 0.34, 0.96), -0.66, 2.0, -0.08, 0, 0, 0.5);
      add("snow", driftRidgeGeometry(), 0.12, 2.15, -0.72, 0, 0, 0, 1.35, 0.12, 0.28);
      add("snow", driftRidgeGeometry(), -0.78, 2.15, -0.08, 0, Math.PI / 2, 0, 0.9, 0.12, 0.28);
      // --- drift fence wing: slatted snow fence angled to the NW wind,
      // scoop chute funnelling trapped snow down into the hopper ---
      const wing = new THREE.Group();
      wing.position.set(-0.55, 0, -0.8);
      wing.rotation.y = 0.72 + Math.PI; // slatted face to the NW drift wind
      const wingParts = collector();
      for (let i = 0; i < 6; i++)
        wingParts.add("orange", box(1.45, 0.14, 0.035), 0, 1.42 + i * 0.22, 0, -0.16);
      for (const px of [-0.65, 0, 0.65]) wingParts.add("dark", box(0.07, 1.75, 0.07), px, 1.85, -0.06);
      wingParts.add("snow", driftRidgeGeometry(), 0, 2.66, -0.1, 0, 0, 0, 1.45, 0.16, 0.34);
      wingParts.add("snow", driftRidgeGeometry(), 0, 0.02, 0.34, 0, 0, 0, 1.55, 0.4, 0.8); // drift banked at fence foot
      wingParts.build(wing);
      // scoop chute sheet from wing foot to hopper west rim
      add("hopper", box(0.85, 0.03, 0.8), -0.55, 1.62, -0.42, 0.1, 0.5, -0.42);
      add("snow", driftRidgeGeometry(), -0.58, 1.66, -0.46, 0, 0.5, 0, 0.7, 0.16, 0.55);
      // wing support struts down to the skid
      add("dark", tube([[-1.0, 2.2, -0.45], [-0.85, 1.2, -0.55], [-0.62, 0.22, -0.6]], 0.03, 10));
      add("dark", tube([[-0.15, 2.3, -1.15], [-0.18, 1.2, -0.95], [-0.2, 0.22, -0.66]], 0.03, 10));
      // --- auger trough across the hopper front + drive motor ---
      add("dark", box(1.24, 0.05, 0.24), 0.12, 1.33, 0.5);
      add("dark", box(1.24, 0.16, 0.035), 0.12, 1.42, 0.61);
      for (const ex of [-0.52, 0.76]) add("dark", box(0.04, 0.2, 0.26), ex, 1.43, 0.5);
      add("blue", new RoundedBoxGeometry(0.24, 0.26, 0.28, 2, 0.04), 0.92, 1.44, 0.5); // drive motor
      add("dark", cyl(0.07, 0.07, 0.06, 12), 0.92, 1.44, 0.66, Math.PI / 2); // motor fan cowl
      add("snow", driftRidgeGeometry(), 0.12, 1.36, 0.5, 0, 0, 0, 1.05, 0.13, 0.2); // snow in trough
      // --- exhaust stack with flange, heat bands, rain cap ---
      add("dark", cyl(0.14, 0.16, 0.07, 14), -0.66, 1.33, -0.4);
      add("dark", cyl(0.085, 0.09, 1.06, 14), -0.66, 1.86, -0.4);
      add("steel", new THREE.TorusGeometry(0.09, 0.018, 8, 16), -0.66, 1.58, -0.4, Math.PI / 2);
      add("steel", new THREE.TorusGeometry(0.09, 0.018, 8, 16), -0.66, 2.1, -0.4, Math.PI / 2);
      add("dark", cyl(0.02, 0.17, 0.13, 14), -0.66, 2.56, -0.4); // rain cap
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add("steel", box(0.02, 0.14, 0.02), -0.66 + Math.cos(a) * 0.1, 2.44, -0.4 + Math.sin(a) * 0.1);
      }
      // --- rear fuel tank: saddle cylinder, straps, filler, fuel line ---
      add("blue", cyl(0.27, 0.27, 1.15, 18), 0, 0.52, -0.78, 0, 0, Math.PI / 2);
      for (const ex of [-0.58, 0.58])
        add("steel", new THREE.TorusGeometry(0.27, 0.02, 8, 22), ex, 0.52, -0.78, 0, Math.PI / 2);
      for (const sx of [-0.35, 0.35]) {
        add("dark", new THREE.TorusGeometry(0.285, 0.022, 8, 22), sx, 0.52, -0.78, 0, Math.PI / 2);
        add("dark", box(0.12, 0.3, 0.3), sx, 0.2, -0.78); // saddle
      }
      add("steel", cyl(0.06, 0.07, 0.09, 12), 0.35, 0.83, -0.78); // filler cap
      add("rubber", tube([[-0.4, 0.42, -0.62], [-0.44, 0.5, -0.52], [-0.42, 0.62, -0.46]], 0.028, 12));
      add("snow", driftRidgeGeometry(), 0, 0.78, -0.78, 0, 0, 0, 0.95, 0.15, 0.42);
      // --- discharge: outlet valve, hose down to the rear manifold ---
      add("steel", cyl(0.07, 0.07, 0.16, 12), -0.58, 0.42, 0.58, Math.PI / 2);
      add("red", new THREE.TorusGeometry(0.065, 0.016, 8, 16), -0.58, 0.58, 0.56);
      add("steel", cyl(0.02, 0.02, 0.12, 8), -0.58, 0.5, 0.56);
      add("rubber", tube([
        [-0.58, 0.42, 0.64], [-0.74, 0.2, 0.88], [-0.98, 0.1, 0.5],
        [-1.04, 0.13, -0.25], [-0.94, 0.17, -1.05], [-0.88, 0.17, -1.18],
      ], 0.055));
      add("steel", new THREE.TorusGeometry(0.062, 0.018, 8, 14), -0.6, 0.4, 0.66, 0.4);
      // insulated manifold segment behind the row (forms one line)
      add("blue", cyl(0.075, 0.075, 2.1, 12), 0, 0.17, -1.18, 0, 0, Math.PI / 2);
      for (const bx of [-0.7, 0, 0.7])
        add("steel", new THREE.TorusGeometry(0.082, 0.016, 8, 14), bx, 0.17, -1.18, 0, Math.PI / 2);
      add("steel", cyl(0.082, 0.082, 0.04, 12), -1.06, 0.17, -1.18, 0, 0, Math.PI / 2); // west end cap
      for (const sx of [-0.8, 0.8]) add("dark", box(0.24, 0.09, 0.3), sx, 0.045, -1.18); // sleepers
      // --- snow dressing: caps, base drifts, icicles ---
      add("snow", driftRidgeGeometry(), 0, 1.3, 0.4, 0, 0, 0, 1.35, 0.13, 0.3);
      add("snow", driftRidgeGeometry(), 0, -0.02, 0.78, 0, 0, 0, 1.75, 0.24, 0.6);
      add("snow", driftRidgeGeometry(), -0.95, -0.02, 0.1, 0, Math.PI / 2, 0, 1.3, 0.26, 0.55);
      add("snow", driftRidgeGeometry(), 0.95, -0.02, -0.3, 0, Math.PI / 2, 0, 1.1, 0.22, 0.5);
      for (let i = 0; i < 5; i++)
        add("snow", cyl(0.004, 0.016, 0.12 + (i % 3) * 0.045, 7), -0.55 + i * 0.27, 1.2, 0.57, Math.PI);

      // --- R15 Tier 2: bigger scoop panels, reinforced frame,
      // brighter burner frame, extra exhaust stack ---
      const t2 = collector();
      t2.add("hopper", box(1.72, 0.52, 0.04), 0.05, 2.18, -0.72, -0.55);
      t2.add("hopper", box(0.04, 0.52, 1.18), -0.82, 2.18, -0.08, 0, 0, 0.55);
      t2.add("hopper", box(0.04, 0.46, 1.06), 0.92, 2.1, -0.08, 0, 0, -0.45);
      t2.add("cream", box(1.76, 0.07, 0.07), 0.05, 2.42, -0.87, -0.55);
      t2.add("cream", box(0.07, 0.07, 1.22), -0.97, 2.42, -0.08, 0, 0, 0.55);
      t2.add("cream", box(0.07, 0.07, 1.1), 1.03, 2.3, -0.08, 0, 0, -0.45);
      t2.add("snow", driftRidgeGeometry(), 0.05, 2.46, -0.9, 0, 0, 0, 1.6, 0.13, 0.3);
      for (const cx of [-0.84, 0.84]) for (const cz of [-0.58, 0.58])
        t2.add("dark", box(0.1, 1.08, 0.1), cx, 0.86, cz);
      for (const cx of [-0.85, 0.85]) for (const ry of [0.4, 1.28])
        t2.add("steel", box(0.07, 0.07, 1.24), cx, ry, 0);
      t2.add("steel", box(1.74, 0.07, 0.07), 0, 0.36, 0.6);
      for (const cx of [-0.87, 0.87])
        t2.add("dark", tube([[cx, 0.42, -0.55], [cx, 0.86, 0], [cx, 1.26, 0.55]], 0.028, 8));
      // extra stack on the east flank
      t2.add("dark", cyl(0.11, 0.13, 0.07, 12), 0.88, 1.32, -0.42);
      t2.add("dark", cyl(0.07, 0.075, 1.0, 12), 0.88, 1.85, -0.42);
      for (const by of [1.6, 2.05])
        t2.add("steel", new THREE.TorusGeometry(0.075, 0.016, 8, 14), 0.88, by, -0.42, Math.PI / 2);
      t2.add("dark", cyl(0.02, 0.14, 0.12, 12), 0.88, 2.46, -0.42);
      t2.add("dark", tube([[0.88, 1.7, -0.42], [0.8, 1.45, -0.42], [0.78, 1.3, -0.42]], 0.024, 8));
      // brighter burner: bigger framed grate (glow plane is a special)
      t2.add("dark", new RoundedBoxGeometry(0.74, 0.74, 0.05, 2, 0.03), -0.38, 0.8, 0.585);
      t2.add("steel", new THREE.TorusGeometry(0.3, 0.025, 8, 24), -0.38, 0.8, 0.62);
      for (let i = 0; i < 5; i++) t2.add("dark", box(0.035, 0.56, 0.03), -0.6 + i * 0.11, 0.8, 0.635);
      for (const gy of [0.62, 0.98]) t2.add("dark", box(0.56, 0.035, 0.03), -0.38, gy, 0.635);

      // --- R15 Tier 3: insulated cream housing, twin stacks,
      // enclosed auger housing, gauge + light cluster ---
      const t3 = collector();
      for (const cx of [-0.86, 0.86])
        t3.add("cream", new RoundedBoxGeometry(0.09, 0.98, 1.16, 2, 0.03), cx, 0.85, 0);
      t3.add("cream", new RoundedBoxGeometry(1.78, 0.15, 1.22, 2, 0.04), 0, 1.36, 0);
      t3.add("polished", box(1.8, 0.07, 0.06), 0, 1.36, 0.62);
      for (const cx of [-0.8, 0.8]) t3.add("cream", box(0.15, 0.98, 0.08), cx, 0.85, 0.57);
      t3.add("polished", box(1.72, 0.12, 0.07), 0, 0.36, 0.58);
      // twin stacks: shrouds + extensions on both pipes
      t3.add("dark", cyl(0.13, 0.14, 0.78, 14), -0.66, 2.02, -0.4);
      t3.add("polished", new THREE.TorusGeometry(0.135, 0.022, 8, 16), -0.66, 2.28, -0.4, Math.PI / 2);
      t3.add("dark", cyl(0.075, 0.08, 0.42, 12), -0.66, 2.58, -0.4);
      t3.add("dark", cyl(0.02, 0.16, 0.13, 12), -0.66, 2.88, -0.4);
      t3.add("dark", cyl(0.115, 0.125, 0.7, 14), 0.88, 2.0, -0.42);
      t3.add("polished", new THREE.TorusGeometry(0.12, 0.02, 8, 16), 0.88, 2.24, -0.42, Math.PI / 2);
      t3.add("dark", cyl(0.068, 0.072, 0.38, 12), 0.88, 2.5, -0.42);
      t3.add("dark", cyl(0.02, 0.145, 0.12, 12), 0.88, 2.78, -0.42);
      // enclosed auger housing with inspection window + motor shroud
      t3.add("cream", new RoundedBoxGeometry(1.36, 0.26, 0.36, 2, 0.05), 0.12, 1.54, 0.5);
      t3.add("polished", box(1.38, 0.06, 0.38), 0.12, 1.69, 0.5);
      t3.add("glass", box(0.78, 0.1, 0.03), 0.12, 1.54, 0.69);
      t3.add("polished", new RoundedBoxGeometry(0.36, 0.42, 0.44, 2, 0.05), 0.94, 1.5, 0.5);
      for (let i = 0; i < 3; i++) t3.add("dark", box(0.22, 0.035, 0.03), 0.94, 1.4 + i * 0.1, 0.73);
      // insulated hopper collar
      t3.add("cream", box(1.5, 0.09, 0.1), 0.12, 1.93, 0.4);
      t3.add("cream", box(1.5, 0.09, 0.1), 0.12, 1.93, -0.56);
      t3.add("cream", box(0.1, 0.09, 1.04), -0.6, 1.93, -0.08);
      t3.add("cream", box(0.1, 0.09, 1.04), 0.84, 1.93, -0.08);
      // gauge cluster over the control panel
      t3.add("dark", box(0.54, 0.24, 0.05), 0.47, 1.2, 0.6);
      for (const gx of [0.32, 0.47, 0.62]) {
        t3.add("glass", cyl(0.045, 0.045, 0.015, 14), gx, 1.2, 0.63, Math.PI / 2);
        t3.add("steel", new THREE.TorusGeometry(0.055, 0.012, 8, 18), gx, 1.2, 0.635);
        t3.add("dark", box(0.01, 0.04, 0.01), gx + 0.012, 1.21, 0.64, 0, 0, -0.7);
      }
      // work-light bar over the auger housing (lenses are specials)
      t3.add("dark", box(0.92, 0.1, 0.09), 0.12, 1.82, 0.58);
      for (const lx of [-0.18, 0.12, 0.42])
        t3.add("dark", cyl(0.065, 0.07, 0.09, 12), lx, 1.82, 0.64, Math.PI / 2);
      for (const sx of [-0.28, 0.52])
        t3.add("dark", tube([[sx, 1.8, 0.55], [sx, 1.62, 0.5], [sx, 1.5, 0.46]], 0.022, 8));

      // --- R15 Tier 4 flagship: large capture wings, enclosed
      // canopy, glowing core window, beacon, module colours ---
      const t4 = collector();
      t4.add("polished", box(1.92, 0.88, 0.05), -0.18, 2.62, -0.94, -0.42, 0.16);
      t4.add("cream", box(1.96, 0.09, 0.08), -0.18, 3.02, -1.12, -0.42, 0.16);
      for (let i = 0; i < 3; i++)
        t4.add("dark", box(1.8, 0.06, 0.03), -0.18, 2.38 + i * 0.24, -0.84 - i * 0.1, -0.42, 0.16);
      t4.add("snow", driftRidgeGeometry(), -0.18, 3.08, -1.14, 0, 0.16, 0, 1.8, 0.14, 0.32);
      t4.add("polished", box(0.05, 0.82, 1.42), -0.88, 2.52, -0.22, 0, 0, 0.36);
      t4.add("cream", box(0.08, 0.09, 1.46), -1.0, 2.9, -0.22, 0, 0, 0.36);
      t4.add("polished", box(0.05, 0.74, 1.28), 0.9, 2.44, -0.2, 0, 0, -0.36);
      t4.add("cream", box(0.08, 0.09, 1.32), 1.02, 2.78, -0.2, 0, 0, -0.36);
      // enclosed melter canopy over the hopper
      t4.add("cream", new RoundedBoxGeometry(1.78, 0.18, 1.3, 2, 0.05), 0.08, 2.12, -0.08);
      t4.add("polished", box(1.82, 0.18, 0.08), 0.08, 2.04, 0.58);
      for (const cx of [-0.9, 0.9]) t4.add("cream", box(0.09, 0.58, 1.2), cx, 1.82, -0.08);
      t4.add("polished", box(1.7, 0.5, 0.06), 0.08, 1.86, -0.66);
      t4.add("snow", driftRidgeGeometry(), 0.08, 2.22, -0.2, 0, 0, 0, 1.55, 0.13, 0.7);
      // glowing core window (disc is a special) + module-colour front
      t4.add("dark", cyl(0.36, 0.36, 0.07, 24), -0.38, 0.82, 0.63, Math.PI / 2);
      t4.add("steel", new THREE.TorusGeometry(0.32, 0.035, 10, 28), -0.38, 0.82, 0.68);
      t4.add("dark", box(0.05, 0.58, 0.03), -0.38, 0.82, 0.7);
      t4.add("dark", box(0.58, 0.05, 0.03), -0.38, 0.82, 0.7);
      for (const cx of [-0.82, 0.82]) t4.add("cream", box(0.18, 1.0, 0.09), cx, 0.86, 0.6);
      t4.add("polished", box(1.78, 0.1, 0.08), 0, 0.34, 0.6);
      // beacon mast on the canopy (beacon lamp is a special)
      t4.add("steel", cyl(0.07, 0.08, 0.06, 12), 0.68, 2.22, 0.38);
      t4.add("dark", cyl(0.025, 0.025, 0.58, 9), 0.68, 2.48, 0.38);

      // --- R15 Tier 5 overdrive: crown fins, antenna, polished
      // stack tips, steel side rails (cyan core ring is a special).
      // Tiers past 5 keep this body and gain tier pips + brighter
      // static glow/steam in syncHeaters. ---
      const t5 = collector();
      for (const cx of [-0.72, 0.72]) {
        t5.add("polished", box(0.06, 0.62, 0.9), cx, 3.05, -0.55, 0, 0, cx < 0 ? 0.28 : -0.28);
        t5.add("cream", box(0.08, 0.09, 0.94), cx + (cx < 0 ? -0.09 : 0.09), 3.34, -0.55, 0, 0, cx < 0 ? 0.28 : -0.28);
      }
      t5.add("polished", box(0.9, 0.5, 0.06), 0, 3.12, -1.05, -0.35);
      t5.add("dark", cyl(0.018, 0.018, 0.8, 8), -0.68, 2.85, 0.38);
      t5.add("steel", cyl(0.035, 0.035, 0.07, 10), -0.68, 3.28, 0.38);
      t5.add("polished", cyl(0.03, 0.13, 0.14, 12), -0.66, 3.02, -0.4);
      t5.add("polished", cyl(0.03, 0.12, 0.13, 12), 0.88, 2.92, -0.42);
      for (const cx of [-0.93, 0.93]) t5.add("steel", box(0.05, 0.08, 1.24), cx, 0.86, 0);
      const tierLayers = [t2, t3, t4, t5];

      const group = new THREE.Group();
      group.position.set(pos.x, 0, pos.z);
      build(group);
      group.add(wing);
      // numbered label plate; syncHeaters rewrites the tier line
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.23),
        new THREE.MeshBasicMaterial({
          map: makeLabelTexture("DRIFT CATCHER " + String(idx + 1).padStart(2, "0"),
            "SNOW MELTER · TIER 1"),
        }));
      label.position.set(-0.26, 1.17, 0.552);
      group.add(label);
      // glowing burner grate (static intensity set per tier)
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x571f02, emissive: 0xff7a1a, emissiveIntensity: 3.4, roughness: 0.9,
      });
      const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), glowMat);
      glowMesh.position.set(-0.38, 0.8, 0.6);
      group.add(glowMesh);
      const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        color: 0xff8a3d, transparent: true, opacity: 0.4,
        map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glowSprite.scale.setScalar(0.95);
      glowSprite.position.set(-0.38, 0.8, 0.8);
      group.add(glowSprite);
      // status lamp + amber beacon
      const statusMat = new THREE.MeshStandardMaterial({
        color: 0x0d2b16, emissive: 0x2ee66b, emissiveIntensity: 1.8, roughness: 0.4,
      });
      const status = new THREE.Mesh(cyl(0.028, 0.028, 0.035, 12), statusMat);
      status.rotation.x = Math.PI / 2;
      status.position.set(0.40, 0.72, 0.625);
      group.add(status);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x3a2403, emissive: 0xffb020, emissiveIntensity: 1.6, roughness: 0.4,
      });
      const beacon = new THREE.Mesh(cyl(0.035, 0.042, 0.08, 12), beaconMat);
      beacon.position.set(0.68, 1.39, 0.45);
      group.add(beacon);
      // snow pile in the hopper (static; sized per tier in sync)
      const pile = new THREE.Mesh(pileGeo, kit.snowMat);
      pile.position.set(0.12, 1.4, -0.08);
      pile.scale.set(1.15, 0.2, 0.72);
      pile.castShadow = true;
      pile.receiveShadow = true;
      group.add(pile);
      // auger screw, static in its trough (R15: no spin)
      const auger = new THREE.Mesh(augerGeo, kit.steelMat);
      auger.position.set(0.12, 1.44, 0.5);
      auger.rotation.x = idx * 0.7;
      auger.castShadow = true;
      group.add(auger);
      // tier pips: one lit pip per visual tier (instanced, count set
      // in syncHeaters; keeps changing past the Tier 5 body)
      const pipGeo = cyl(0.032, 0.032, 0.025, 10);
      pipGeo.rotateX(Math.PI / 2);
      const pips = new THREE.InstancedMesh(pipGeo, pipMat, 12);
      {
        const m = new THREE.Matrix4();
        for (let i = 0; i < 12; i++) {
          m.makeTranslation(-0.66 + i * 0.105, 0.34, 0.64);
          pips.setMatrixAt(i, m);
        }
      }
      pips.count = 0;
      group.add(pips);
      // merged upgrade snapshots, Tier 2..5; exactly one visible
      const upgradeGroups: THREE.Group[] = [];
      for (let tier = 2; tier <= 5; tier++) {
        const snap = new THREE.Group();
        buildSnapshot(snap, tierLayers.slice(0, tier - 1));
        if (tier >= 2) { // brighter burner glow plane
          const g2 = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58), glowMat);
          g2.position.set(-0.38, 0.8, 0.615);
          snap.add(g2);
        }
        if (tier >= 3) { // work-light lenses
          for (const lx of [-0.18, 0.12, 0.42]) {
            const lens = new THREE.Mesh(cyl(0.05, 0.05, 0.02, 12), statusMat);
            lens.rotation.x = Math.PI / 2;
            lens.position.set(lx, 1.82, 0.69);
            snap.add(lens);
          }
        }
        if (tier >= 4) { // core window, beacon, static steam plumes
          const core = new THREE.Mesh(cyl(0.28, 0.28, 0.03, 24), glowMat);
          core.rotation.x = Math.PI / 2;
          core.position.set(-0.38, 0.82, 0.675);
          snap.add(core);
          const beaconLamp = new THREE.Mesh(cyl(0.055, 0.065, 0.11, 12), beaconMat);
          beaconLamp.position.set(0.68, 2.82, 0.38);
          snap.add(beaconLamp);
          const beaconGlow = new THREE.Sprite(beaconGlowMat);
          beaconGlow.scale.setScalar(0.72);
          beaconGlow.position.set(0.68, 2.82, 0.42);
          snap.add(beaconGlow);
          for (const [px, py, pz, ps] of [
            [-0.66, 3.18, -0.4, 1.15], [0.88, 3.06, -0.42, 0.95], [0.1, 2.5, -0.1, 1.3],
          ] as const) {
            const plume = new THREE.Sprite(plumeMat);
            plume.scale.set(ps, ps * 1.45, 1);
            plume.position.set(px, py, pz);
            snap.add(plume);
          }
        }
        if (tier >= 5) { // overdrive cyan core ring
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.022, 10, 32), overdriveMat);
          ring.position.set(-0.38, 0.82, 0.7);
          snap.add(ring);
        }
        snap.visible = false;
        group.add(snap);
        upgradeGroups.push(snap);
      }
      // contact shadow + warm light spill on the snow in front
      const blobMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.9),
        new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity: 0.46, depthWrite: false }));
      blobMesh.rotation.x = -Math.PI / 2;
      blobMesh.position.set(0, 0.02, -0.1);
      blobMesh.renderOrder = 1;
      group.add(blobMesh);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.7),
        new THREE.MeshBasicMaterial({
          color: 0xff9a4d, map: softSprite(), transparent: true, opacity: 0.15,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(-0.2, 0.035, 0.95);
      pool.renderOrder = 2;
      group.add(pool);
      group.visible = false;
      this.heaterGroup.add(group);
      this.heaterUnits.push({
        group, upgradeGroups, label, pips,
        glowMat, beaconMat, statusMat, glowSprite, pile, tier: 0,
      });
    });

    // shared discharge line: manifold east end -> north along the
    // pit's west edge -> west into the meltwater tank outlet valve
    const line = collector();
    line.add("blue", cyl(0.075, 0.075, 15.2, 12), 0.45, 0.17, 1.72, Math.PI / 2);
    line.add("steel", cyl(0.1, 0.1, 0.22, 12), 0.45, 0.17, 9.32); // elbow joint
    line.add("blue", cyl(0.075, 0.075, 0.55, 12), 0.2, 0.17, -5.85, 0, 0, Math.PI / 2);
    line.add("steel", cyl(0.1, 0.1, 0.22, 12), 0.45, 0.17, -5.85);
    line.add("blue", cyl(0.07, 0.07, 0.95, 12), -0.05, 0.62, -5.85); // riser to tank valve
    for (let i = 0; i < 7; i++) {
      const z = 8.2 - i * 2.2;
      line.add("steel", new THREE.TorusGeometry(0.082, 0.016, 8, 14), 0.45, 0.17, z);
      line.add("dark", box(0.3, 0.09, 0.24), 0.45, 0.045, z);
      line.add("snow", driftRidgeGeometry(), 0.62, -0.02, z + 0.5, 0, Math.PI / 2, 0, 0.8, 0.16, 0.4);
    }
    this.heaterLine = new THREE.Group();
    line.build(this.heaterLine);
    this.heaterLine.visible = false;
    this.heaterGroup.add(this.heaterLine);

    // signpost at the east end of the row, facing spawn
    const signParts = collector();
    for (const px of [-0.42, 0.42]) signParts.add("dark", cyl(0.035, 0.045, 1.25, 9), px, 0.62, 0);
    signParts.add("dark", new RoundedBoxGeometry(1.2, 0.46, 0.05, 2, 0.02), 0, 1.08, 0);
    signParts.add("snow", driftRidgeGeometry(), 0, 1.32, 0, 0, 0, 0, 1.15, 0.12, 0.24);
    signParts.add("snow", driftRidgeGeometry(), 0, -0.02, 0.18, 0, 0, 0, 1.3, 0.2, 0.5);
    this.heaterSign = new THREE.Group();
    signParts.build(this.heaterSign);
    const signLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.28),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture("DRIFT CATCHERS", "4 UNITS · UPGRADES CYCLE") }));
    signLabel.position.set(0, 1.08, 0.03);
    this.heaterSign.add(signLabel);
    this.heaterSign.position.set(1.15, 0, 11.2);
    this.heaterSign.rotation.y = 0.55;
    this.heaterSign.visible = false;
    this.heaterGroup.add(this.heaterSign);
  }

  /**
   * R15: apply the purchase count to the four units, only when it
   * changes. Each unit shows its tier snapshot, tier pips, label and
   * static glow/pile sizing; nothing here runs per frame.
   */
  private syncHeaters(heaters: number) {
    this.heaterCount = heaters;
    const owned = Math.min(heaters, HEATER_POSITIONS.length);
    if (this.heaterLine) this.heaterLine.visible = owned > 0;
    if (this.heaterSign) this.heaterSign.visible = owned > 0;
    let maxTier = 0;
    let centreX = 0;
    this.heaterUnits.forEach((unit, i) => {
      const tier = heaterUnitTier(heaters, i);
      unit.group.visible = tier > 0;
      if (tier <= 0) { unit.tier = 0; return; }
      maxTier = Math.max(maxTier, tier);
      centreX += (HEATER_POSITIONS[i] as { x: number; z: number }).x;
      const snap = Math.min(tier, 5);
      unit.upgradeGroups.forEach((grp, g) => { grp.visible = snap === g + 2; });
      unit.pips.count = Math.min(tier, 12);
      const glowTier = Math.min(tier, 7);
      unit.glowMat.emissiveIntensity = 2.9 + glowTier * 0.55;
      unit.beaconMat.emissiveIntensity = 1.4 + glowTier * 0.35;
      unit.statusMat.emissiveIntensity = 1.5 + glowTier * 0.25;
      (unit.glowSprite.material as THREE.SpriteMaterial).opacity =
        Math.min(0.72, 0.36 + glowTier * 0.055);
      unit.glowSprite.scale.setScalar(0.88 + glowTier * 0.09);
      unit.pile.scale.set(
        1.08 + Math.min(tier, 4) * 0.05,
        0.16 + Math.min(tier, 4) * 0.055,
        0.68 + Math.min(tier, 4) * 0.035,
      );
      if (unit.tier !== tier) {
        unit.tier = tier;
        const mat = unit.label.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.map = makeLabelTexture(
          "DRIFT CATCHER " + String(i + 1).padStart(2, "0"),
          "SNOW MELTER · TIER " + tier);
        mat.needsUpdate = true;
      }
    });
    // one static warm light over the row, brighter as tiers climb
    if (owned > 0) {
      this.heaterLight.position.set(centreX / owned - 0.2, 1.15, 11.55);
      this.heaterLightBase = 4.5 + maxTier * 1.3;
    } else {
      this.heaterLightBase = 0;
    }
  }

  private templateCache = new Map<string, Promise<{ scene: THREE.Group; size: THREE.Vector3; center: THREE.Vector3 }>>();
  private loadTemplate(url: string): Promise<{ scene: THREE.Group; size: THREE.Vector3; center: THREE.Vector3 }> {
    let pending = this.templateCache.get(url);
    if (!pending) {
      const loader = new GLTFLoader();
      pending = new Promise((resolve, reject) => {
        loader.load(url, (gltf) => {
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          gltf.scene.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
          });
          resolve({ scene: gltf.scene, size, center });
        }, undefined, reject);
      });
      this.templateCache.set(url, pending);
    }
    return pending;
  }

  /**
   * Load a model fitted to a target height and, when given, a maximum
   * horizontal footprint, centred on its own bounds. BUILD R11: the
   * old height-only scaling made the long, low military crate model
   * (1.8 x 0.3 x 1.0) into a 7 m slab at "1.2 m tall", most of it
   * outside its collider, which is why Matt could run through crates.
   */
  private async loadModel(url: string, targetHeight: number, maxFootprint = Infinity): Promise<THREE.Group> {
    const template = await this.loadTemplate(url);
    const obj = template.scene.clone(true);
    const scale = Math.min(
      targetHeight / Math.max(template.size.y, 0.001),
      maxFootprint / Math.max(template.size.x, template.size.z, 0.001),
    );
    obj.scale.setScalar(scale);
    obj.position.set(
      -template.center.x * scale,
      -(template.center.y - template.size.y / 2) * scale,
      -template.center.z * scale,
    );
    const wrap = new THREE.Group();
    wrap.add(obj);
    return wrap;
  }

  private async loadProps() {
    const place = async (
      url: string, height: number, x: number, y: number, z: number,
      rotY = 0, parent: THREE.Object3D = this.scene, tint?: number,
      maxFootprint = Infinity,
    ) => {
      try {
        const model = await this.loadModel(url, height, maxFootprint);
        model.position.set(x, y, z);
        model.rotation.y = rotY;
        if (tint !== undefined) {
          model.traverse((c) => {
            const mesh = c as THREE.Mesh;
            if (mesh.isMesh) {
              const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
              mat.color = new THREE.Color(tint);
              mesh.material = mat;
            }
          });
        }
        if (!this.disposed) parent.add(model);
        return model;
      } catch {
        return null;
      }
    };
    const blobAt = (x: number, z: number, w: number, opacity = 0.42) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
        new THREE.MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, opacity, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.02, z);
      m.renderOrder = 1;
      this.scene.add(m);
    };

    // The Sleeper loads first (R17): the bedrock chamber must never
    // read empty because the whale was last in the dressing queue.
    void place(whaleUrl, 2.9, OX + 8, -41.15, OZ + 8, Math.PI / 2 + 0.12, this.scene, 0xc7a06a)
      .then((whale) => {
        if (!whale) return;
        whale.scale.x = 2.4;
        whale.traverse((c) => {
          const mesh = c as THREE.Mesh;
          if (mesh.isMesh) {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            mat.metalness = 0.35;
            mat.roughness = 0.52;
            mat.envMapIntensity = 0.85;
            mat.emissive = new THREE.Color(0x2a1a08);
            mat.emissiveIntensity = 0.55;
          }
        });
      });

    // R11 prop dressing: pallets/pads ground every prop, snow caps and
    // stencils tie the sourced models into the yard. All fitted
    // geometry over the CC0 models, matching PROP_COLLIDERS footprints.
    const snowMat = this.yardSnowMat ?? new THREE.MeshStandardMaterial({ color: 0xf4f9fd, roughness: 0.8 });
    const woodMat = this.yardWoodMat ?? new THREE.MeshStandardMaterial({ color: 0x8a6f50, roughness: 0.92 });
    const darkSteel = this.yardDarkSteelMat ?? new THREE.MeshStandardMaterial({ color: 0x39485a, roughness: 0.55, metalness: 0.75 });
    const steelMat = this.yardSteelMat ?? new THREE.MeshStandardMaterial({ color: 0x8fa3b5, roughness: 0.42, metalness: 0.8 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x9aa7b2, roughness: 0.92, metalness: 0.08 });
    const snowCap = (x: number, y: number, z: number, w: number, d: number, rotY = 0) => {
      const cap = new THREE.Mesh(driftRidgeGeometry(), snowMat);
      cap.scale.set(w, 0.16, d);
      cap.position.set(x, y, z);
      cap.rotation.y = rotY;
      cap.receiveShadow = true;
      cap.castShadow = true;
      this.scene.add(cap);
    };
    const pallet = (x: number, z: number, w: number, d: number, rotY: number) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.rotation.y = rotY;
      for (let i = 0; i < 5; i++) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d / 6.2), woodMat);
        board.position.set(0, 0.075, -d / 2 + (i + 0.5) * (d / 5));
        board.castShadow = true;
        board.receiveShadow = true;
        grp.add(board);
      }
      for (const sx of [-w / 2 + 0.09, 0, w / 2 - 0.09]) {
        const skid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, d), woodMat);
        skid.position.set(sx, 0.03, 0);
        skid.castShadow = true;
        grp.add(skid);
      }
      this.scene.add(grp);
    };
    const pad = (x: number, z: number, w: number, d: number, rotY: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), padMat);
      m.position.set(x, 0.035, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      m.castShadow = true;
      this.scene.add(m);
    };
    const stencil = (title: string, sub: string, x: number, y: number, z: number, w: number, rotY: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture(title, sub) }));
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      this.scene.add(m);
    };
    // two stacked crates on a pallet, strapped, snow-capped, stencilled
    const crateStack = async (
      url: string, footprint: number, crateH: number, x: number, z: number,
      rotY: number, title: string, sub: string, locked = false,
    ) => {
      const depth = footprint * 0.54;
      pallet(x, z, footprint + 0.12, depth + 0.14, rotY);
      await place(url, crateH + 0.05, x, 0.09, z, rotY, this.scene, undefined, footprint);
      await place(url, crateH + 0.05, x, 0.09 + crateH, z, rotY + 0.045, this.scene, undefined, footprint * 0.97);
      const top = 0.09 + crateH * 2;
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.rotation.y = rotY;
      for (const sx of [-footprint * 0.3, footprint * 0.3]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, top - 0.06, depth + 0.045), darkSteel);
        strap.position.set(sx, (top + 0.06) / 2, 0);
        grp.add(strap);
      }
      if (locked) {
        const lid = new THREE.Mesh(new THREE.BoxGeometry(footprint * 0.99, 0.045, depth + 0.03), woodMat);
        lid.position.y = top + 0.02;
        lid.castShadow = true;
        grp.add(lid);
        const hasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.035), steelMat);
        hasp.position.set(0, top - 0.1, depth / 2 + 0.03);
        grp.add(hasp);
        const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.055),
          new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.4, metalness: 0.8 }));
        lockBody.position.set(0, top - 0.27, depth / 2 + 0.055);
        lockBody.castShadow = true;
        grp.add(lockBody);
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 7, 14, Math.PI), steelMat);
        shackle.position.set(0, top - 0.19, depth / 2 + 0.055);
        grp.add(shackle);
      }
      this.scene.add(grp);
      snowCap(x, top + (locked ? 0.03 : -0.02), z, footprint * 0.92, depth * 0.95, rotY);
      const fx = x + Math.sin(rotY) * (depth / 2 + 0.015);
      const fz = z + Math.cos(rotY) * (depth / 2 + 0.015);
      stencil(title, sub, fx, 0.09 + crateH * 0.52, fz, Math.min(0.92, footprint * 0.62), rotY);
    };
    const barrel = async (url: string, x: number, z: number, title: string) => {
      pad(x, z, 0.82, 0.82, 0.2);
      await place(url, 0.98, x, 0.06, z, 0.4, this.scene, undefined, 0.68);
      snowCap(x, 1.02, z, 0.58, 0.58);
      stencil(title, "STATION FUEL", x, 0.58, z + 0.345, 0.44, 0);
    };

    // hero props first, staggered so parsing never blocks play. Every
    // solid yard prop loads on every quality tier now: colliders must
    // never block an invisible prop on low-power machines (R11).
    const queue: (() => Promise<unknown>)[] = [
      async () => {
        pad(-4.6, 5.6, 1.3, 1.0, Math.PI / 2 + 0.35);
        await place(generatorUrl, 0.72, -4.6, 0.07, 5.6, Math.PI / 2 + 0.35, this.scene, undefined, 1.08);
        snowCap(-4.6, 0.78, 5.6, 0.85, 0.6, Math.PI / 2 + 0.35);
        stencil("GEN 01", "DIESEL", -4.24, 0.42, 5.47, 0.5, Math.PI / 2 + 0.35);
      },
      () => crateStack(crateUrl, 1.6, 0.265, CRATE_POS.x, CRATE_POS.z, 0.2, "LOCKED", "PREVIOUS CREW", true),
      async () => {
        await place(jerrycanUrl, 0.46, -3.85, 0, 6.15, 0.6, this.scene, undefined, 0.38);
        snowCap(-3.85, 0.44, 6.15, 0.34, 0.2, 0.6);
      },
      async () => {
        pad(-5.35, 5.9, 0.52, 0.52, 0.3);
        await place(propaneUrl, 0.58, -5.35, 0.05, 5.9, 0.4, this.scene, undefined, 0.38);
        snowCap(-5.35, 0.62, 5.9, 0.3, 0.3);
      },
      () => crateStack(woodCrateUrl, 1.08, 0.458, -6.12, 7.33, 0.1, "SUPPLIES", "STATION 01"),
      () => barrel(barrelRedUrl, -6.55, 8.05, "FUEL"),
      () => place(lampUrl, 0.95, -6.95, 3.55, -0.2, 0),
      () => barrel(barrelUrl, -5.75, 8.1, "DIESEL"),
      async () => {
        await place(jerrycanUrl, 0.46, -4.25, 0, 5.15, -0.4, this.scene, undefined, 0.38);
        snowCap(-4.25, 0.44, 5.15, 0.34, 0.2, -0.4);
      },
      async () => {
        await place(toolboxUrl, 0.42, -5.85, 0.02, 1.35, -0.5, this.scene, undefined, 0.52);
        snowCap(-5.85, 0.43, 1.35, 0.44, 0.32, -0.5);
      },
      () => crateStack(crateUrl, 1.42, 0.235, -8.6, 3.1, 0.15, "RATIONS", "STATION 01"),
      async () => {
        pad(-8.4, -1.6, 0.95, 1.15, 0.4);
        await place(containerUrl, 0.62, -8.4, 0.06, -1.6, 0.4, this.scene, undefined, 0.95);
        snowCap(-8.4, 0.67, -1.6, 0.66, 0.85, 0.4);
        stencil("KIT", "SPARES", -8.21, 0.36, -1.16, 0.46, 0.4);
      },
      () => barrel(barrelUrl, -12.9, 3.6, "DIESEL"),
      async () => {
        pallet(-13.6, 0.4, 1.17, 0.72, -0.3);
        await place(woodCrateUrl, 0.5, -13.6, 0.09, 0.4, -0.3, this.scene, undefined, 1.05);
        snowCap(-13.6, 0.54, 0.4, 0.95, 0.55, -0.3);
        stencil("SUPPLIES", "STATION 01", -13.44, 0.32, 0.72, 0.62, -0.3);
      },
      () => crateStack(crateUrl, 1.34, 0.222, 18.3, -6.5, 0.5, "RATIONS", "EAST CACHE"),
      () => barrel(barrelRedUrl, 17.6, -5.6, "FUEL"),
    ];
    blobAt(-4.6, 5.6, 2.2, 0.5);
    blobAt(CRATE_POS.x, CRATE_POS.z, 2.0, 0.48);
    blobAt(-6.2, 7.7, 2.6, 0.45);
    blobAt(-3.85, 6.15, 1.0, 0.45);
    blobAt(-5.35, 5.9, 1.1, 0.45);
    blobAt(-8.6, 3.1, 1.9, 0.45);
    blobAt(-8.4, -1.6, 1.6, 0.45);
    blobAt(-12.9, 3.6, 1.8, 0.45);
    blobAt(18.3, -6.5, 1.9, 0.45);
    blobAt(17.6, -5.6, 1.6, 0.45);
    for (const job of queue) {
      await job();
      await new Promise((r) => setTimeout(r, 180));
      if (this.disposed) return;
    }

    try { this.toolboxTemplate = await this.loadModel(toolboxUrl, 0.5, 0.58); } catch { this.toolboxTemplate = null; }
    try { this.crateTemplate = await this.loadModel(crateUrl, 0.4, 1.15); } catch { this.crateTemplate = null; }
    // swap fitted fallbacks for the real toolbox/crate models (R17:
    // previously the meshes were cleared and never rebuilt until the
    // next pickup change, so logs could stay fallback crystals)
    for (const [, obj] of this.pickupMeshes) this.scene.remove(obj);
    this.pickupMeshes.clear();
    this.syncPickups(this.lastPickups);

    // tier equipment at the station
    const lamps = this.tierGroups[2] as THREE.Group;
    for (let i = 0; i < 4; i++) void place(lampUrl, 1.5, -4.5 + i * 2.4, 2.7, -10.4, 0, lamps);
    const geo = this.tierGroups[3] as THREE.Group;
    for (let i = 0; i < 4; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 3.6, 14),
        new THREE.MeshStandardMaterial({ color: 0x6b4a35, roughness: 0.55, metalness: 0.75 }));
      pipe.position.set(-14.6 + i * 1.7, 1.8, -9.4);
      pipe.castShadow = true;
      geo.add(pipe);
      const glowTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14),
        new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
      glowTop.position.set(-14.6 + i * 1.7, 3.65, -9.4);
      geo.add(glowTop);
    }
    const volcano = this.tierGroups[4] as THREE.Group;
    const cone = new THREE.Mesh(volcanoGeometry(7),
      new THREE.MeshStandardMaterial({ color: 0x6b5a4e, roughness: 1, flatShading: true }));
    cone.scale.set(4.6, 5.8, 4.6);
    cone.position.set(17.5, 0, -11);
    cone.castShadow = true;
    volcano.add(cone);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.3, 0.4, 20),
      new THREE.MeshBasicMaterial({ color: 0xff6a00 }));
    lava.position.set(17.5, 4.55, -11);
    volcano.add(lava);
    const mirrors = this.tierGroups[5] as THREE.Group;
    for (let i = 0; i < 3; i++) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(2.0, 28),
        new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.12, metalness: 0.95, side: THREE.DoubleSide }));
      disc.position.set(-8 + i * 11, 17 + (i % 2) * 2, -6);
      disc.rotation.x = 0.85;
      mirrors.add(disc);
    }
    const star = this.tierGroups[6] as THREE.Group;
    this.starMesh = new THREE.Mesh(plasmaGeometry(1.15, 5),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    this.starMesh.position.set(-11, 8.6, 1);
    star.add(this.starMesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      color: 0xffb020, transparent: true, opacity: 0.5,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.setScalar(5.2);
    halo.position.copy(this.starMesh.position);
    star.add(halo);
    const starLight = new THREE.PointLight(0xffc46b, 170, 58, 1.6);
    starLight.position.copy(this.starMesh.position);
    star.add(starLight);

    // BUILD R24 cavern tableaux: each chamber carries a frozen scene
    // from the previous crew (sled crates, barrels, jerrycans) beside
    // its guaranteed log/cache/relic, so no cavern reads empty.
    // Two capped props per cavern, static, existing CC0 models.
    if (!this.lowPower) {
      for (const cav of CAVERNS) {
        if (cav.id === "c8") continue; // Sleeper is the tableau
        const c = cellCenter(cav.cx, cav.cy, cav.cz);
        const fx = c.x - cav.rx * 0.52, fz = c.z + cav.rz * 0.42;
        const fy = this.field.floorY(fx, fz, c.y);
        void place(crateUrl, 0.62, fx, fy, fz, cav.cx * 0.7, this.scene, undefined, 1.1);
        void place(barrelUrl, 0.72, fx + 0.85, this.field.floorY(fx + 0.85, fz + 0.3, c.y), fz + 0.3,
          cav.cy * 0.5, this.scene, undefined, 0.62);
        void place(jerrycanUrl, 0.44, fx + 0.45, this.field.floorY(fx + 0.45, fz - 0.55, c.y), fz - 0.55,
          cav.cz * 0.9, this.scene, undefined, 0.38);
      }
      // BUILD R26 branch alcove tableaux: one capped previous-crew
      // prop per alcove beside the payoff relic, on the deck pad.
      BRANCH_GEOMETRY.forEach((g, i) => {
        const urls = [crateUrl, barrelUrl, jerrycanUrl] as const;
        const url = urls[i % urls.length] as string;
        const size = i % 3 === 2 ? 0.44 : 0.66;
        void place(url, size, g.alcove.x + 0.72, g.topY, g.alcove.z - 0.55,
          g.cav.cx * 0.6, this.scene, undefined, size * 0.9);
      });
    }

    // deep dressing: frozen forest + ruins + the Sleeper
    if (!this.lowPower) {
      await new Promise((r) => setTimeout(r, 900));
      void place(trunkUrl, 4.2, OX + 4.5, -27.4, OZ + 11.5, 0.7, this.scene, 0xa9c6d6);
      void place(trunkUrl, 3.6, OX + 11.5, -27.4, OZ + 5.5, 2.1, this.scene, 0xa9c6d6);
      void place(iceplantUrl, 1.8, OX + 6.5, -21.4, OZ + 5.5, 1.2, this.scene, 0xcfe9f5);
      await new Promise((r) => setTimeout(r, 900));
      void place(statueUrl, 3.1, OX + 4.5, -34.4, OZ + 11.5, 0.4, this.scene, 0x8fa5b5);
      void place(statueUrl, 3.1, OX + 11.5, -34.4, OZ + 4.5, -0.4, this.scene, 0x8fa5b5);
    }
  }

  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private upAxis = new THREE.Vector3(0, -1, 0);
  private smokeAcc = 0;

  render(s: FrameState, dt: number, moving: boolean) {
    if (this.disposed) return;
    const wx = weatherAt(s.time); // one gust system drives everything below
    const windX = Math.cos(wx.dir);
    const windZ = Math.sin(wx.dir);
    this.frameCount++;
    if (this.lowPower && this.frameCount % 3 !== 0) return;
    // camera + head bob + sprint FOV
    if (moving && s.grounded) this.bobPhase += dt * (s.sprinting ? 11.5 : 8.6);
    const bobAmp = moving && s.grounded ? 1 : 0;
    this.camera.position.copy(s.eye);
    this.camera.position.y += Math.sin(this.bobPhase * 2) * 0.028 * bobAmp;
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = s.yaw;
    this.camera.rotation.x = s.pitch;
    this.camera.rotation.z = Math.sin(this.bobPhase) * 0.006 * bobAmp;
    const targetKick = s.sprinting && moving ? 5 : 0;
    this.fovKick += (targetKick - this.fovKick) * Math.min(1, dt * 6);
    if (Math.abs(this.camera.fov - (this.baseFov + this.fovKick)) > 0.05) {
      this.camera.fov = this.baseFov + this.fovKick;
      this.camera.updateProjectionMatrix();
    }
    // viewmodel: idle sway, walk bob, sprint dip, look lag, melt
    // vibration + recoil (scaling with tier), equip swap animation
    let yawDelta = s.yaw - this.lastYaw;
    if (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.lastYaw = s.yaw;
    this.sway += (THREE.MathUtils.clamp(yawDelta * 2.4, -0.16, 0.16) - this.sway) * Math.min(1, dt * 9);
    const pitchDelta = s.pitch - this.lastPitch;
    this.lastPitch = s.pitch;
    this.pitchSway += (THREE.MathUtils.clamp(pitchDelta * 1.8, -0.1, 0.1) - this.pitchSway) * Math.min(1, dt * 8);
    if (s.toolTier !== this.activeTier) {
      this.activeTier = s.toolTier;
      this.equipT = 0;
    }
    // holding Q swaps the tool for the thermal charge canister
    this.tools.forEach((t, i) => { t.group.visible = i === s.toolTier && !s.chargeAiming; });
    if (this.chargeViewmodel) {
      this.chargeViewmodel.visible = s.chargeAiming;
      if (s.chargeAiming) {
        // raised, ready to throw, slight windup sway
        this.chargeViewmodel.position.set(-0.02, 0.1 + Math.sin(s.time * 3.1) * 0.012, -0.08);
        this.chargeViewmodel.rotation.set(-0.5 + Math.sin(s.time * 2.3) * 0.04, 0.35, 0.22);
      }
    }
    if (this.chargeArc) {
      const pts = s.chargeAiming ? s.chargeAimPoints : [];
      this.chargeArc.visible = pts.length > 1;
      for (let i = 0; i < 30; i++) {
        const p = pts[Math.min(i, Math.max(0, pts.length - 1))];
        this.chargeArcPos[i * 3] = p?.x ?? 0;
        this.chargeArcPos[i * 3 + 1] = p?.y ?? -100;
        this.chargeArcPos[i * 3 + 2] = p?.z ?? 0;
      }
      (this.chargeArc.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      this.chargeArc.geometry.setDrawRange(0, Math.min(30, pts.length));
    }
    if (this.chargeImpactRing) {
      const show = s.chargeAiming && s.chargeImpact !== null;
      this.chargeImpactRing.visible = show;
      if (show && s.chargeImpact) {
        this.chargeImpactRing.position.copy(s.chargeImpact).y += 0.06;
        const pulse = 1 + Math.sin(s.time * 7) * 0.14;
        this.chargeImpactRing.scale.setScalar(pulse);
      }
    }
    this.thrownChargeMeshes.forEach((m, i) => {
      const c = s.thrownCharges[i];
      m.visible = c !== undefined;
      if (c) {
        m.position.copy(c.pos);
        m.rotation.set(c.spin, c.spin * 0.7, c.spin * 0.4);
        // fuse blink: swell slightly as detonation nears
        m.scale.setScalar(c.fuse >= 0 ? 1 + Math.sin(s.time * 26) * 0.06 : 1);
      }
    });
    const fuseCharge = s.thrownCharges.find((c) => c.fuse >= 0);
    if (fuseCharge) {
      this.chargeLight.position.copy(fuseCharge.pos).y += 0.3;
      this.chargeLight.intensity = 14 + Math.sin(s.time * 26) * 8;
    } else if (s.chargeAiming && s.chargeImpact) {
      this.chargeLight.position.copy(s.chargeImpact).y += 0.4;
      this.chargeLight.intensity = 3;
    } else {
      this.chargeLight.intensity = 0;
    }
    this.equipT = Math.min(1, this.equipT + dt / 0.5);
    const equip = 1 - Math.pow(1 - this.equipT, 3); // ease-out cubic
    const equipDip = (1 - equip) * 0.42;
    const recoilTarget = s.melting ? 0.012 + s.toolTier * 0.006 : 0;
    this.recoil += (recoilTarget - this.recoil) * Math.min(1, dt * (s.melting ? 14 : 7));
    const vib = s.melting ? (0.0028 + s.toolTier * 0.0009) : 0;
    const bobY = Math.sin(this.bobPhase * 2) * 0.014 * bobAmp;
    const bobX = Math.cos(this.bobPhase) * 0.01 * bobAmp;
    const sprintDip = s.sprinting && moving ? 0.055 : 0;
    this.viewmodel.position.set(
      0.45 + bobX + this.sway * 0.35,
      -0.41 + bobY - equipDip - sprintDip +
        (s.melting ? Math.sin(s.time * 47) * vib : Math.sin(s.time * 1.7) * 0.004),
      -0.98 + this.recoil + (1 - equip) * 0.1,
    );
    this.viewmodel.rotation.set(
      0.03 + (s.melting ? 0.028 + s.toolTier * 0.004 : 0) + this.pitchSway - (1 - equip) * 0.55,
      0.4 + this.sway,
      0.1 + Math.sin(this.bobPhase) * 0.014 * bobAmp + (s.melting ? Math.sin(s.time * 39) * vib * 1.6 : 0),
    );
    // active tool's moving parts: gauge needle, fan, rings, core, dish,
    // holo ring, cord/hose lag, emissive heat + nozzle glow
    const tool = this.tools[s.toolTier] as BuiltTool;
    const anim = tool.anim;
    if (anim.needle) {
      const target = s.melting ? 1.95 : 0.55 + Math.sin(s.time * 2.1) * 0.08;
      anim.needle.rotation.z += ((-target + 2.35) - anim.needle.rotation.z) * Math.min(1, dt * 5);
    }
    if (anim.fan) anim.fan.rotation.z -= dt * (s.melting ? 42 : 7);
    anim.rings.forEach((ring, i) => {
      ring.rotation.x += dt * (0.7 + i * 0.45) * (s.melting ? 1.7 : 1);
      ring.rotation.y += dt * (0.5 + i * 0.3);
    });
    if (anim.core) {
      anim.core.rotation.y += dt * (s.melting ? 1.6 : 0.7);
      anim.core.rotation.x += dt * 0.35;
      const pulse = 1 + Math.sin(s.time * (s.melting ? 9 : 4)) * 0.045;
      anim.core.scale.setScalar(pulse);
    }
    if (anim.dish) anim.dish.rotation.y = Math.sin(s.time * 0.45) * 0.7;
    if (anim.holo) {
      anim.holo.rotation.z += dt * (s.melting ? 3.2 : 1.1);
      const hs = 1 + Math.sin(s.time * 3.4) * 0.06;
      anim.holo.scale.set(hs, hs, 1);
    }
    if (anim.cord) {
      anim.cord.rotation.x = Math.sin(s.time * 1.9) * (0.03 + wx.gust * 0.06) - this.pitchSway * 1.4 +
        (s.melting ? Math.sin(s.time * 23) * 0.014 : 0);
      anim.cord.rotation.z = -this.sway * 0.9 + Math.sin(s.time * 1.3) * (0.02 + wx.gust * 0.05);
    }
    for (const m of anim.emissives) {
      const base = (m.userData.baseIntensity as number | undefined) ?? m.emissiveIntensity;
      m.userData.baseIntensity = base;
      m.emissiveIntensity = base * (s.melting ? 1.65 + Math.sin(s.time * 31) * 0.18 : 0.82 + Math.sin(s.time * 2.6) * 0.1);
    }
    const glowMat = anim.glow.material as THREE.SpriteMaterial;
    glowMat.opacity = s.melting ? 0.92 : 0.36 + Math.sin(s.time * 2.6) * 0.05;
    const glowBase = s.toolTier >= 6 ? 0.72 : s.toolTier >= 2 ? 0.5 : 0.26;
    anim.glow.scale.setScalar(glowBase * (s.melting ? 1.5 + Math.random() * 0.35 : 1));
    // breath fog: brief exhale every ~4.6 s at the surface
    const breathPhase = s.time % 4.6;
    const breathMat = this.breath.material as THREE.SpriteMaterial;
    if (s.depthY < 10 && breathPhase < 1.15) {
      const bt = breathPhase / 1.15;
      breathMat.opacity = Math.sin(bt * Math.PI) * 0.12;
      this.breath.scale.set(0.42 + bt * 0.5, 0.28 + bt * 0.3, 1);
      this.breath.position.y = -0.3 - bt * 0.05;
      this.breath.position.x = -0.07 + bt * wx.gust * 0.22;
    } else {
      breathMat.opacity = 0;
    }

    // depth atmosphere: sunset fades as you descend
    const depthFrac = THREE.MathUtils.clamp(s.depthY / 30, 0, 1);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.fogDay).lerp(this.fogDeep, depthFrac);
    // R23 blizzard whiteout: fog closes in and whitens (readability
    // floor kept: near plane never below 9 m at the surface)
    if (s.blizzard > 0 && depthFrac < 0.5) {
      fog.color.lerp(BLIZZARD_FOG, s.blizzard * 0.75);
    }
    fog.near = THREE.MathUtils.lerp(
      66 - wx.flurry * 30 - s.blizzard * 46, 4, depthFrac);
    fog.far = THREE.MathUtils.lerp(
      340 - wx.flurry * 150 - s.blizzard * 235, 46, depthFrac);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.bgDay).lerp(this.bgDeep, depthFrac);
    }
    // R23 aurora night: sky and sun dim, station glow takes over
    const night = s.aurora * (1 - depthFrac);
    this.scene.backgroundIntensity = THREE.MathUtils.lerp(1.05, 0.05, depthFrac) * (1 - night * 0.62);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.52, 0.07, depthFrac) * (1 - night * 0.5);
    this.hemi.intensity = THREE.MathUtils.lerp(0.78, 0.19, depthFrac) * (1 - night * 0.45);
    this.sun.intensity = THREE.MathUtils.lerp(3.15, 0.07, depthFrac) * (1 - night * 0.78);
    this.stationGlow.intensity = THREE.MathUtils.lerp(30, 4, depthFrac) * (1 + night * 0.9);
    this.lampLight.position.copy(s.eye);
    this.lampLight.intensity = s.lampIntensity + depthFrac * 5;
    // cavern contrast (R17): the bright surface albedo lift and inner
    // glow fade with depth so interiors keep shadow and landmarking
    if (this.iceMat) {
      this.iceMat.color.setRGB(
        THREE.MathUtils.lerp(1.12, 0.52, depthFrac),
        THREE.MathUtils.lerp(1.26, 0.66, depthFrac),
        THREE.MathUtils.lerp(1.44, 0.86, depthFrac));
      this.iceMat.emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.08, depthFrac);
    }
    this.bulbGlowMat.opacity = 0.48 + Math.sin(s.time * 7.3) * 0.04;
    // BUILD R22: bulbs pendulum on their drop cords with the shared
    // gust system (24 instanced assemblies, one matrix each)
    if (this.bulbParts.length > 0 && this.bulbGlowPos && this.bulbGlowGeo) {
      const amp = 0.02 + wx.gust * 0.07;
      const lean = wx.gust * 0.045;
      this.stringBulbs.forEach((bulb, i) => {
        const angle = Math.sin(s.time * 1.65 + bulb.phase) * amp + lean;
        this.dummy.position.copy(bulb.anchor);
        this.dummy.quaternion.setFromAxisAngle(bulb.axis, angle);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        for (const part of this.bulbParts) part.setMatrixAt(i, this.dummy.matrix);
        this.tmpV.set(0, -0.35, 0).applyQuaternion(this.dummy.quaternion).add(bulb.anchor);
        this.bulbGlowPos?.set([this.tmpV.x, this.tmpV.y, this.tmpV.z], i * 3);
      });
      for (const part of this.bulbParts) part.instanceMatrix.needsUpdate = true;
      (this.bulbGlowGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }

    // flags flutter, aurora drift
    for (const flag of this.flags) {
      const ph = flag.userData.phase as number;
      flag.rotation.y = -wx.dir + Math.sin(s.time * (2 + wx.gust * 3.4) + ph) * (0.12 + wx.gust * 0.3);
      flag.rotation.z = Math.sin(s.time * (3 + wx.gust * 4) + ph * 1.7) * (0.03 + wx.gust * 0.09);
      // cloth wave running from hoist to fly end
      const attr = flag.geometry.getAttribute("position") as THREE.BufferAttribute;
      const base = flag.userData.base as Float32Array;
      for (let vi = 0; vi < attr.count; vi++) {
        const bx = base[vi * 3] as number;
        const t01 = (bx + 0.37) / 0.74;
        attr.setZ(vi, (base[vi * 3 + 2] as number) +
          Math.sin(s.time * (5 + wx.gust * 8) + ph + t01 * 6.5) * (0.02 + wx.gust * 0.06) * t01);
        attr.setY(vi, (base[vi * 3 + 1] as number) +
          Math.sin(s.time * (4 + wx.gust * 5) + ph + t01 * 4.5) * (0.008 + wx.gust * 0.022) * t01);
      }
      attr.needsUpdate = true;
    }
    this.auroraMats.forEach((mat, i) => {
      mat.opacity = Math.min(0.92, (0.32 - i * 0.08) * (1 + s.aurora * 2.6)) *
        (0.8 + 0.2 * Math.sin(s.time * (0.35 + wx.gust * 0.5) + i * 2)) *
        (1 - depthFrac) * (1 - wx.flurry * 0.5) * (1 - s.blizzard * 0.85);
    });

    // R23 wildlife rides the same gust system
    this.wildlife.update(s.time, dt, wx, s.depthY);
    // R23 performance: cavern timber only exists underground; cull
    // the whole group at the surface (hidden by ice there anyway)
    if (this.cavernTimber) this.cavernTimber.visible = s.depthY > 2.5;

    // aim ring + splash pool + beam
    const showAim = s.hitPoint !== null;
    this.aimRing.visible = showAim;
    this.splash.visible = s.melting && s.hitPoint !== null;
    if (showAim && s.hitPoint && s.hitNormal) {
      this.aimRing.position.copy(s.hitPoint).addScaledVector(s.hitNormal, 0.05);
      this.tmpQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.hitNormal);
      this.aimRing.quaternion.copy(this.tmpQ);
      this.aimRing.scale.setScalar(Math.max(s.radiusCells, 0.55));
      (this.aimRing.material as THREE.MeshBasicMaterial).color.set(s.melting ? 0xffb020 : 0xffffff);
      if (this.splash.visible) {
        this.splash.position.copy(s.hitPoint).addScaledVector(s.hitNormal, 0.03);
        this.splash.quaternion.copy(this.tmpQ);
        const pulse = Math.max(s.radiusCells, 0.55) * (0.92 + Math.sin(s.time * 9) * 0.08);
        this.splash.scale.setScalar(pulse);
      }
    }
    this.beam.visible = s.melting && s.hitPoint !== null;
    this.beamCore.visible = this.beam.visible;
    this.heatStreaks.visible = this.beam.visible;
    if (this.beam.visible && s.hitPoint) {
      (this.tools[s.toolTier] as BuiltTool).anim.nozzle.getWorldPosition(this.tmpV);
      this.tmpV2.copy(s.hitPoint).sub(this.tmpV);
      const len = this.tmpV2.length();
      for (const [mesh, scaleMul] of [[this.beam, 0.8], [this.beamCore, 0.8]] as const) {
        mesh.position.copy(this.tmpV).addScaledVector(this.tmpV2, 0.5);
        mesh.scale.set(s.radiusCells * scaleMul, len, s.radiusCells * scaleMul);
        this.tmpQ.setFromUnitVectors(this.upAxis, this.tmpV2.clone().normalize());
        mesh.quaternion.copy(this.tmpQ);
        (mesh.material as THREE.MeshBasicMaterial).color.set(TIER_GLOW[s.toolTier] ?? 0xffa63d);
      }
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.09 + Math.random() * 0.05;
      (this.beamCore.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.random() * 0.1;
      for (let i = 0; i < 70; i++) {
        const t = Math.random();
        const jitter = 0.16 * t * s.radiusCells;
        this.heatPos[i * 3] = this.tmpV.x + this.tmpV2.x * t + (Math.random() - 0.5) * jitter;
        this.heatPos[i * 3 + 1] = this.tmpV.y + this.tmpV2.y * t + (Math.random() - 0.5) * jitter;
        this.heatPos[i * 3 + 2] = this.tmpV.z + this.tmpV2.z * t + (Math.random() - 0.5) * jitter;
      }
      (this.heatStreaks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      this.aimLight.position.copy(s.hitPoint);
      this.aimLight.intensity = 36 + Math.random() * 18;
      this.aimLight.color.set(TIER_GLOW[s.toolTier] ?? 0xffa63d);
      if (Math.random() < 0.85) {
        this.burst(s.hitPoint.x, s.hitPoint.y, s.hitPoint.z, 3, 1.5);
      }
      if (s.hitNormal) {
        for (let k = 0; k < 3; k++) {
          const i = this.dripCursor;
          this.dripCursor = (this.dripCursor + 1) % this.dripLife.length;
          this.dripLife[i] = 0.85;
          const spread = s.radiusCells * 0.8;
          this.dripPos[i * 3] = s.hitPoint.x + (Math.random() - 0.5) * spread;
          this.dripPos[i * 3 + 1] = s.hitPoint.y + (Math.random() - 0.5) * spread * 0.5;
          this.dripPos[i * 3 + 2] = s.hitPoint.z + (Math.random() - 0.5) * spread;
          // downhill tangent of the surface, plus a little outward push
          const n = s.hitNormal;
          const gDotN = -9.8 * n.y;
          this.dripVel[i * 3] = (-n.x * gDotN) * 0.16 + n.x * 0.25;
          this.dripVel[i * 3 + 1] = (-9.8 - n.y * gDotN) * 0.16 + n.y * 0.25;
          this.dripVel[i * 3 + 2] = (-n.z * gDotN) * 0.16 + n.z * 0.25;
        }
      }
    } else {
      this.aimLight.intensity = Math.max(0, this.aimLight.intensity - dt * 170);
    }

    // tank sight gauge fill
    const fill = Math.max(s.tankFrac, 0.012);
    this.tankGauge.scale.y = fill * 1.62;
    this.tankGauge.position.y = 0.68 + (fill * 1.62) / 2;

    // tier equipment + heaters
    this.tierGroups.forEach((grp, t) => { grp.visible = s.toolTier >= t && t >= 2; });
    if (this.starMesh) this.starMesh.rotation.y += dt * 0.4;
    // R15 Drift Catcher Melters: static units, synced only when the
    // purchase count changes (tier snapshot, pips, label, glow). The
    // only per-frame melter work left is spawning into the shared
    // steam/smoke pools, rate following gusts and unit tier.
    if (s.heaters !== this.heaterCount) this.syncHeaters(s.heaters);
    const ownedHeaters = Math.min(s.heaters, HEATER_POSITIONS.length);
    this.heaterLight.intensity = s.depthY < 10 ? this.heaterLightBase : 0;
    if (ownedHeaters > 0 && s.depthY < 8) {
      this.heaterSteamAcc += dt * (0.45 + wx.gust * 1.15);
      if (this.heaterSteamAcc > 0.42) {
        this.heaterSteamAcc = 0;
        const i = this.heaterSteamCursor % ownedHeaters;
        this.heaterSteamCursor++;
        const pos = HEATER_POSITIONS[i] as { x: number; z: number };
        const tier = heaterUnitTier(s.heaters, i);
        const puffs = 2 + (wx.gust > 0.6 ? 1 : 0) + (tier >= 4 ? 2 : tier >= 3 ? 1 : 0);
        this.burst(pos.x + 0.12, tier >= 4 ? 2.3 : 1.98, pos.z - 0.08, puffs, 0.55);
        // exhaust wisp from a stack, into the chimney smoke pool;
        // Tier 2+ alternates to the extra east stack
        const eastStack = tier >= 2 && this.heaterSteamCursor % 2 === 0;
        const si = this.smokeCursor;
        this.smokeCursor = (this.smokeCursor + 1) % this.smokeLife.length;
        this.smokeLife[si] = 3.4;
        this.smokePos[si * 3] = pos.x + (eastStack ? 0.88 : -0.66);
        this.smokePos[si * 3 + 1] = tier >= 3 ? 2.95 : 2.62;
        this.smokePos[si * 3 + 2] = pos.z - 0.4;
      }
    }
    // sonar
    this.sonarPoints.visible = s.sonar && s.sonarTargets.length > 0;
    if (this.sonarPoints.visible) {
      const n = Math.min(s.sonarTargets.length, 24);
      for (let i = 0; i < n; i++) {
        const t = s.sonarTargets[i] as THREE.Vector3;
        this.sonarPos[i * 3] = t.x; this.sonarPos[i * 3 + 1] = t.y; this.sonarPos[i * 3 + 2] = t.z;
      }
      const attr = this.sonarPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
      attr.needsUpdate = true;
      this.sonarPoints.geometry.setDrawRange(0, n);
      (this.sonarPoints.material as THREE.PointsMaterial).opacity = 0.55 + 0.4 * Math.sin(s.time * 4);
    }

    // Finds are static. A pickup still inside the ice (legacy saves,
    // slush slumped back over it) stays hidden until melting properly
    // exposes it; exposed finds only glint gently. Nothing embedded
    // spins, bobs or shows through the snow (R9 root fix).
    for (const [, obj] of this.pickupMeshes) {
      const embedded = this.field.sample(obj.position.x, obj.position.y + 0.18, obj.position.z);
      obj.visible = embedded < 0.1;
      if (!obj.visible) continue;
      const glow = obj.userData.glow as THREE.Sprite | undefined;
      const ph = ((obj.userData.seed as number) % 628) / 100;
      if (glow) {
        (glow.material as THREE.SpriteMaterial).opacity =
          0.2 + 0.16 * (0.5 + 0.5 * Math.sin(s.time * 1.7 + ph));
      }
      const glint = obj.userData.glint as THREE.Sprite | undefined;
      if (glint) {
        const tw = Math.max(0, Math.sin(s.time * 2.3 + ph * 2));
        (glint.material as THREE.SpriteMaterial).opacity = tw * tw * tw * 0.85;
      }
      const rim = obj.userData.rim as THREE.Mesh | undefined;
      if (rim) {
        (rim.material as THREE.MeshBasicMaterial).opacity =
          0.55 + 0.3 * (0.5 + 0.5 * Math.sin(s.time * 1.7 + ph));
      }
    }

    const beacon = this.scene.getObjectByName("beacon") as THREE.Mesh | undefined;
    const beaconOn = Math.sin(s.time * 3) > 0;
    if (beacon) (beacon.material as THREE.MeshBasicMaterial).color.set(beaconOn ? 0xff5a4e : 0x5e201b);
    const beaconGlow = this.scene.getObjectByName("beaconGlow") as THREE.Sprite | undefined;
    if (beaconGlow) (beaconGlow.material as THREE.SpriteMaterial).opacity = beaconOn ? 0.65 : 0.08;
    const eyeMat = this.whaleEye.material as THREE.MeshBasicMaterial;
    // R18 wake reveal: eye opens and grows, chamber light warms from
    // a dreaming ember to a sunrise, glow swells, faint tremor.
    const wake = s.wakeT >= 0 ? s.wakeT : s.ended ? 1 : 0;
    eyeMat.opacity = s.ended ? 0.75 + 0.25 * Math.sin(s.time * 2.2)
      : s.wakeT >= 0 ? 0.2 + wake * 0.8
      : s.depthY > 30 ? 0.16 + 0.07 * Math.sin(s.time * 0.9) // faint dreaming eye on approach
        : Math.max(0, eyeMat.opacity - dt);
    const eyeScale = 1 + wake * 1.6 + (s.ended ? 0.08 * Math.sin(s.time * 2.2) : 0);
    this.whaleEye.scale.set(eyeScale, eyeScale * (0.35 + wake * 0.65), 1);
    this.whaleEye.lookAt(s.eye);
    if (this.sleeperLight) {
      this.sleeperLight.intensity = 42 + wake * 150 + (s.ended ? 18 * Math.sin(s.time * 1.4) : 0);
      this.sleeperLight.distance = 18 + wake * 14;
    }
    if (this.sleeperGlow) {
      const gm = this.sleeperGlow.material as THREE.SpriteMaterial;
      gm.opacity = 0.16 + wake * 0.2;
      const gs = 1 + wake * 0.35;
      this.sleeperGlow.scale.set(4.6 * 2.6 * gs, 2.6 * 2.2 * gs, 1);
    }
    if (s.wakeT >= 0) {
      this.camera.position.y += Math.sin(s.time * 26) * 0.012 * s.wakeT;
      this.camera.rotation.z += Math.sin(s.time * 19) * 0.004 * s.wakeT;
    }
    const sparkle = this.scene.getObjectByName("sparkle") as THREE.Points | undefined;
    if (sparkle) (sparkle.material as THREE.PointsMaterial).opacity = 0.22 + 0.3 * Math.abs(Math.sin(s.time * 2.1));
    if (this.waterNormal) {
      this.waterNormal.offset.set((s.time * 0.008) % 1, (s.time * 0.005) % 1);
    }

    // steam: rises, drifts with the wind, puffs grow and fade over life
    if (s.poolPoint && !s.melting && s.depthY < 12) {
      this.ambientSteamAcc += dt;
      if (this.ambientSteamAcc > 0.45) {
        this.ambientSteamAcc = 0;
        this.burst(s.poolPoint.x, s.poolPoint.y + 0.25, s.poolPoint.z, 2, 0.7);
      }
    }
    for (let i = 0; i < this.steamLife.length; i++) {
      if ((this.steamLife[i] as number) <= 0) { this.steamAlpha[i] = 0; continue; }
      this.steamLife[i] = (this.steamLife[i] as number) - dt;
      const frac = 1 - Math.max(0, this.steamLife[i] as number) / (this.steamMaxLife[i] as number);
      this.steamAlpha[i] = Math.sin(Math.min(frac * 1.12, 1) * Math.PI) * 0.3;
      this.steamSize[i] = 0.5 + frac * 2.1;
      const drag = 1 - frac * 0.55;
      const curl = Math.sin(s.time * 1.9 + i * 2.39) * 0.4 * frac;
      this.steamPos[i * 3] = (this.steamPos[i * 3] as number) + ((this.steamVel[i * 3] as number) * drag + windX * (0.25 + wx.gust * 1.5) + curl) * dt;
      this.steamPos[i * 3 + 1] = (this.steamPos[i * 3 + 1] as number) + ((this.steamVel[i * 3 + 1] as number) * drag + 0.8) * dt;
      this.steamPos[i * 3 + 2] = (this.steamPos[i * 3 + 2] as number) + ((this.steamVel[i * 3 + 2] as number) * drag + windZ * (0.25 + wx.gust * 1.5) + Math.cos(s.time * 1.6 + i * 1.71) * 0.4 * frac) * dt;
      if ((this.steamLife[i] as number) <= 0) { this.steamPos[i * 3 + 1] = -200; this.steamAlpha[i] = 0; }
    }
    (this.steam.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.steam.geometry.getAttribute("aAlpha") as THREE.BufferAttribute).needsUpdate = true;
    (this.steam.geometry.getAttribute("aSize") as THREE.BufferAttribute).needsUpdate = true;

    // chimney smoke
    this.smokeAcc += dt;
    if (this.smokeAcc > 0.11 && s.depthY < 8) {
      this.smokeAcc = 0;
      const i = this.smokeCursor;
      this.smokeCursor = (this.smokeCursor + 1) % this.smokeLife.length;
      this.smokeLife[i] = 3.4;
      this.smokePos[i * 3] = -14.4;
      this.smokePos[i * 3 + 1] = 9.3;
      this.smokePos[i * 3 + 2] = -1.45;
    }
    for (let i = 0; i < this.smokeLife.length; i++) {
      if ((this.smokeLife[i] as number) <= 0) continue;
      this.smokeLife[i] = (this.smokeLife[i] as number) - dt;
      const smokeAge = 1 - Math.max(0, this.smokeLife[i] as number) / 3.4;
      this.smokePos[i * 3] = (this.smokePos[i * 3] as number) + dt * (windX * (0.5 + wx.gust * 2.6) + Math.sin(s.time * 1.4 + i * 2.1) * 0.35 * smokeAge);
      this.smokePos[i * 3 + 1] = (this.smokePos[i * 3 + 1] as number) + dt * (0.85 - wx.gust * 0.35);
      this.smokePos[i * 3 + 2] = (this.smokePos[i * 3 + 2] as number) + dt * (windZ * (0.5 + wx.gust * 2.6) + Math.cos(s.time * 1.2 + i * 1.3) * 0.35 * smokeAge);
      if ((this.smokeLife[i] as number) <= 0) this.smokePos[i * 3 + 1] = -200;
    }
    (this.smoke.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

    // wind-blown snow at the surface: density, speed and direction all
    // ride the same gust system as the flags, steam and wind audio
    if (this.snow.visible && s.depthY < 6) {
      const total = this.snowPos.length / 3;
      const active = Math.floor(total * Math.min(1, 0.3 + wx.gust * 0.7 + s.blizzard * 0.5));
      this.snow.geometry.setDrawRange(0, active);
      (this.snow.material as THREE.PointsMaterial).opacity =
        Math.min(1, 0.5 + wx.gust * 0.4 + s.blizzard * 0.35);
      const drift = 0.6 + wx.gust * 5.2;
      for (let i = 0; i < active; i++) {
        this.snowPos[i * 3 + 1] = (this.snowPos[i * 3 + 1] as number) - dt * (0.8 + (i % 5) * 0.2 + wx.flurry * 0.7);
        this.snowPos[i * 3] = (this.snowPos[i * 3] as number) + dt * windX * drift * (0.7 + (i % 3) * 0.25);
        this.snowPos[i * 3 + 2] = (this.snowPos[i * 3 + 2] as number) +
          dt * (windZ * drift * 0.8 + Math.sin(s.time * 0.9 + i) * 0.4);
        if ((this.snowPos[i * 3 + 1] as number) < 0) this.snowPos[i * 3 + 1] = 22;
        if ((this.snowPos[i * 3] as number) > 40) this.snowPos[i * 3] = -40;
        if ((this.snowPos[i * 3] as number) < -40) this.snowPos[i * 3] = 40;
        if ((this.snowPos[i * 3 + 2] as number) > 30) this.snowPos[i * 3 + 2] = -30;
        if ((this.snowPos[i * 3 + 2] as number) < -30) this.snowPos[i * 3 + 2] = 30;
      }
      (this.snow.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      if (this.windStreaks.visible) {
        (this.windStreaks.material as THREE.LineBasicMaterial).opacity =
          0.05 + wx.gust * 0.2 + s.blizzard * 0.3;
        const speed = 2.5 + wx.gust * 9;
        const len = 0.35 + wx.gust * 0.85;
        for (let i = 0; i < this.windPos.length / 6; i++) {
          let x = (this.windPos[i * 6] as number) + dt * windX * speed * (0.75 + (i % 4) * 0.14);
          let z = (this.windPos[i * 6 + 2] as number) + dt * windZ * speed * (0.75 + (i % 4) * 0.14);
          if (x > 27) { x = -27; z = (Math.random() - 0.5) * 34; }
          if (x < -27) x = 27;
          if (z > 18) z = -18;
          if (z < -18) z = 18;
          const y = 0.12 + ((i * 37) % 19) / 10 + Math.sin(s.time * 2.2 + i) * 0.06;
          this.windPos[i * 6] = x; this.windPos[i * 6 + 1] = y; this.windPos[i * 6 + 2] = z;
          this.windPos[i * 6 + 3] = x + windX * len; this.windPos[i * 6 + 4] = y;
          this.windPos[i * 6 + 5] = z + windZ * len;
        }
        (this.windStreaks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // meltwater pool in the depression: grows while melting, ripples,
    // and drains away to the tank afterwards
    if (s.poolPoint) {
      this.poolMesh.visible = true;
      const r = (0.9 + s.poolLevel * 2.1) * (1 + Math.sin(s.time * 3.2) * 0.03);
      this.poolMesh.scale.set(r, r, 1);
      this.poolMesh.position.set(s.poolPoint.x, s.poolPoint.y + 0.06 + s.poolLevel * 0.12, s.poolPoint.z);
      (this.poolMesh.material as THREE.MeshStandardMaterial).opacity =
        Math.min(0.86, s.poolLevel * 1.4);
    } else {
      this.poolMesh.visible = false;
    }

    // calving chunks: fall, bounce on the ice surface, dissolve
    for (const chunk of this.calving) {
      if (chunk.life <= 0) continue;
      chunk.life -= dt;
      if (chunk.life <= 0) { chunk.mesh.visible = false; continue; }
      chunk.vel.y -= 13 * dt;
      chunk.mesh.position.addScaledVector(chunk.vel, dt);
      chunk.mesh.rotation.x += chunk.spin.x * dt;
      chunk.mesh.rotation.y += chunk.spin.y * dt;
      chunk.mesh.rotation.z += chunk.spin.z * dt;
      const floorY = s.groundYAt(chunk.mesh.position.x, chunk.mesh.position.z) + chunk.scale * 0.45;
      if (chunk.mesh.position.y < floorY) {
        chunk.mesh.position.y = floorY;
        chunk.vel.y = Math.abs(chunk.vel.y) * 0.28;
        chunk.vel.x *= 0.62;
        chunk.vel.z *= 0.62;
        chunk.spin.multiplyScalar(0.6);
      }
      const dissolve = Math.min(1, chunk.life / 0.9);
      chunk.mesh.scale.setScalar(chunk.scale * dissolve);
    }

    // drips fall and vanish at the surface
    for (let i = 0; i < this.dripLife.length; i++) {
      if ((this.dripLife[i] as number) <= 0) continue;
      this.dripLife[i] = (this.dripLife[i] as number) - dt;
      this.dripVel[i * 3 + 1] = (this.dripVel[i * 3 + 1] as number) - 7.5 * dt;
      this.dripPos[i * 3] = (this.dripPos[i * 3] as number) + (this.dripVel[i * 3] as number) * dt;
      this.dripPos[i * 3 + 1] = (this.dripPos[i * 3 + 1] as number) + (this.dripVel[i * 3 + 1] as number) * dt;
      this.dripPos[i * 3 + 2] = (this.dripPos[i * 3 + 2] as number) + (this.dripVel[i * 3 + 2] as number) * dt;
      const gy = s.groundYAt(this.dripPos[i * 3] as number, this.dripPos[i * 3 + 2] as number);
      if ((this.dripLife[i] as number) <= 0 || (this.dripPos[i * 3 + 1] as number) < gy + 0.02) {
        this.dripLife[i] = 0;
        this.dripPos[i * 3 + 1] = -200;
      }
    }
    (this.drips.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

    // embedded rock + red X track the receding surface, a few times a second
    this.iceTimer += dt;
    if (this.iceTimer > 0.3) {
      this.iceTimer = 0;
      this.updateHardRocks();
      this.updateMeltX();
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(0);
    this.field.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

// ---------- helpers ----------

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Deterministic value noise, -1..1ish. */
/** Tiling ripple normal map from summed sine chop (water surface). */
function makeRippleNormalTexture(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const img = ctx.createImageData(S, S);
  const waves: [number, number, number][] = [
    [3, 1, 0.5], [-2, 4, 0.35], [6, -3, 0.22], [9, 7, 0.12], [-11, 5, 0.08],
  ];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, amp] of waves) {
      const ph = ((x * kx + y * ky) / S) * Math.PI * 2;
      dx += Math.cos(ph) * kx * amp;
      dy += Math.cos(ph) * ky * amp;
    }
    const inv = 1 / Math.hypot(dx * 0.14, dy * 0.14, 1);
    const o = (y * S + x) * 4;
    img.data[o] = ((-dx * 0.14 * inv) * 0.5 + 0.5) * 255;
    img.data[o + 1] = ((-dy * 0.14 * inv) * 0.5 + 0.5) * 255;
    img.data[o + 2] = (inv * 0.5 + 0.5) * 255;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(46, 18);
  return tex;
}

function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const hash = (a: number, b: number) => {
    let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    h = h - Math.floor(h);
    return h * 2 - 1;
  };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v) +
    hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
}
function fbm(x: number, y: number): number {
  return 0.55 + noise2(x, y) * 0.28 + noise2(x * 2.3, y * 2.3) * 0.15 + noise2(x * 5.1, y * 5.1) * 0.07;
}

/**
 * Ground height: dead-flat station yard (collision assumes y=0 there),
 * undulating snowfield with sastrugi relief beyond the drift bank,
 * foothills rising east/west/south, and a shoreline shelf falling to
 * open water in the north.
 */
export function terrainHeight(x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x - 0.5) - 21.5);
  const dz = Math.max(0, Math.abs(z) - 14.5);
  const out = Math.hypot(dx, dz);
  const rise = THREE.MathUtils.smoothstep(out, 0, 44);
  let h = rise * (1.7 + fbm(x * 0.042, z * 0.042) * 7.2);
  // sastrugi-scale relief once clear of the yard
  const relief = THREE.MathUtils.smoothstep(out, 1.5, 12);
  h += relief * (
    Math.sin(x * 0.5 + z * 1.65 + noise2(x * 0.14, z * 0.14) * 3.2) * 0.14 +
    noise2(x * 0.32, z * 0.32) * 0.3
  );
  // shoreline: shelf edge around z=-20, falling under the water by z=-34
  const shore = THREE.MathUtils.smoothstep(-z, 19, 34) *
    (1 - THREE.MathUtils.smoothstep(Math.abs(x), 52, 96));
  h = THREE.MathUtils.lerp(h, -2.7, Math.min(1, shore * 1.2));
  // melt-zone sheet sits in a shallow inset that feathers out into the
  // yard over several metres, so there is no rectangular step edge
  const mdx = Math.max(OX - x, 0, x - (OX + NX));
  const mdz = Math.max(OZ - z, 0, z - (OZ + NZ));
  const mDist = Math.hypot(mdx, mdz);
  if (mDist < 5.4) {
    h = THREE.MathUtils.lerp(-0.15, h, THREE.MathUtils.smoothstep(mDist, 2.6, 5.4));
  }
  if (out === 0) h = Math.min(h, 0);
  return h;
}

/**
 * Snow apron feathering the melt block into the yard: a displaced grid
 * ring around the marked rectangle, low wind ridges in the yard sastrugi
 * direction, vertex colour shading from yard white to pale blue ice at
 * the block edge, outer rim sinking to meet the depressed terrain.
 * No geometry exists over the block itself (R10 ghost-layer fix).
 */
function meltApronGeometry(gx0: number, gx1: number, gz0: number, gz1: number): THREE.BufferGeometry {
  // R10: a true ring. R9 displaced a full plane and parked the vertices
  // over the block at y=-0.09 "hidden" under the ice surface, but once
  // the pit melted below that the parked interior showed as a flat
  // ghost sheet spanning the shaft. Here grid lines land exactly on the
  // block boundary and interior cells emit no triangles at all, so the
  // apron never crosses the melt volume at any depth.
  const pad = 3.7;
  const axis = (lo: number, hi: number): number[] => {
    const coords: number[] = [];
    const step = 0.31;
    for (let v = lo - pad; v < lo - 0.001; v += step) coords.push(v);
    coords.push(lo);
    for (let v = lo + step; v < hi - 0.001; v += step) coords.push(v);
    coords.push(hi);
    for (let v = hi + step; v < hi + pad - 0.001; v += step) coords.push(v);
    coords.push(hi + pad);
    return coords;
  };
  const xs = axis(gx0, gx1);
  const zs = axis(gz0, gz1);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cSnow = new THREE.Color(0xf7fbff);
  const cIce = new THREE.Color(0x9fd0ee);
  const cShade = new THREE.Color(0xb9d0e9);
  const tmp = new THREE.Color();
  for (const z of zs) {
    for (const x of xs) {
      const dx = Math.max(gx0 - x, 0, x - gx1);
      const dz = Math.max(gz0 - z, 0, z - gz1);
      const dist = Math.hypot(dx, dz);
      const ridge = Math.sin(x * 0.5 + z * 1.65 + noise2(x * 0.14, z * 0.14) * 3.2) * 0.022;
      const lump = noise2(x * 0.55 + 4, z * 0.55) * 0.035 + noise2(x * 1.6, z * 1.6 + 9) * 0.012;
      // rise gently away from the block, then sink at the outer rim to
      // meet the feathered terrain inset
      const lift = THREE.MathUtils.smoothstep(dist, 0, 1.6) * 0.05;
      const rim = THREE.MathUtils.smoothstep(dist, 2.9, pad) * -0.13;
      positions.push(x, -0.012 + ridge + lump + lift + rim, z);
      uvs.push(x / 8.5, z / 8.5);
      const iceT = 1 - THREE.MathUtils.smoothstep(dist, 0.15, 2.4);
      tmp.copy(cSnow).lerp(cIce, iceT * 0.85);
      const dip = THREE.MathUtils.clamp(0.35 + noise2(x * 0.11, z * 0.11) * 0.4, 0, 1);
      tmp.lerp(cShade, dip * 0.32);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const x0 = xs[i] as number, x1 = xs[i + 1] as number;
      const z0 = zs[j] as number, z1 = zs[j + 1] as number;
      // interior cell: wholly over the melt block, emit nothing
      if (x0 >= gx0 && x1 <= gx1 && z0 >= gz0 && z1 <= gz1) continue;
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exposed specimen/relic body: a small cluster of tapered hexagonal
 * crystal prisms leaning at fixed angles, flat-shaded. Static by
 * design (R9): finds sit in the ice where they melted out, they never
 * spin or bob. Replaces the crystalline ice-plant model, which read
 * as a spinning flower under the snow.
 */
function specimenCluster(seed: number, mat: THREE.Material, scale: number): THREE.Group {
  const grp = new THREE.Group();
  const rand = mulberry(seed);
  const shards: [number, number, number, number, number][] = [
    // x, z, height, radius, lean
    [0, 0, 0.52, 0.13, 0.1],
    [0.16, 0.07, 0.36, 0.1, 0.42],
    [-0.15, 0.1, 0.3, 0.09, -0.38],
    [0.05, -0.16, 0.26, 0.08, 0.3],
    [-0.1, -0.12, 0.2, 0.07, -0.5],
  ];
  for (const [x, z, h, r, lean] of shards) {
    const shard = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r, h, 6), mat);
    shard.position.set(x, h / 2 - 0.03, z);
    shard.rotation.set(lean * (0.6 + rand() * 0.5), rand() * Math.PI, lean);
    shard.castShadow = true;
    grp.add(shard);
  }
  grp.scale.setScalar(scale);
  return grp;
}

/** Elongated wind drift: displaced ridge strip, crest offset downwind,
 *  feathered ends. Unit size; scale per instance. Not a sphere. */
function driftRidgeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 18, 10);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const endTaper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x * 2), 2.6)), 0.62);
    const crest = Math.exp(-Math.pow((z + 0.09) / 0.3, 2));
    const tail = Math.exp(-Math.pow((z - 0.34) / 0.24, 2)) * 0.34;
    const n = 1 + noise2(x * 7 + 3, z * 7) * 0.13;
    pos.setY(i, Math.max(0, (crest + tail) * endTaper * n - 0.02));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sharp-crested sastrugi ridge, asymmetric with a wind tail. */
function sastrugiGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 20, 10);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const endTaper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x * 2), 3.2)), 0.5);
    const crest = Math.exp(-Math.pow((z + 0.16) / 0.13, 2));
    const tail = Math.exp(-Math.pow((z - 0.22) / 0.3, 2)) * 0.3;
    const n = 1 + noise2(x * 9 - 5, z * 9) * 0.16;
    pos.setY(i, Math.max(0, (crest + tail) * endTaper * n - 0.015));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Faceted pressure-ridge ice slab: displaced box, flat-shaded. */
function iceSlabGeometry(seed: number): THREE.BufferGeometry {
  const base = new THREE.BoxGeometry(1, 0.34, 0.72, 3, 1, 2);
  const geo = base.toNonIndexed();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise2(x * 3.1 + seed, z * 3.1 + y * 2);
    pos.setXYZ(i, x + n * 0.05, y + n * 0.045, z + noise2(z * 3.4 - seed, x * 2.6) * 0.05);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Jagged iceberg: stacked irregular rings tapering to a broken summit,
 *  vertex-coloured deep blue at the waterline to snow on top. */
function icebergGeometry(seed: number): THREE.BufferGeometry {
  const rand = mulberry(seed * 977 + 13);
  const SEG = 11;
  const rings: { y: number; r: number; off: number }[] = [
    { y: -0.55, r: 1.0, off: 0 },
    { y: -0.08, r: 0.94, off: 0.03 },
    { y: 0.34, r: 0.72, off: 0.1 },
    { y: 0.68, r: 0.46, off: 0.16 },
    { y: 0.94, r: 0.2, off: 0.2 },
  ];
  const jag: number[] = [];
  for (let i = 0; i < SEG; i++) jag.push(0.72 + rand() * 0.55);
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cDeep = new THREE.Color(0x2e7fb8);
  const cMid = new THREE.Color(0x9fd4ef);
  const cTop = new THREE.Color(0xffffff);
  const tmp = new THREE.Color();
  rings.forEach((ring, ri) => {
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const r = ring.r * (jag[i % SEG] as number) * (1 + noise2(Math.cos(a) * 2 + seed, ri * 1.7) * 0.14);
      positions.push(Math.cos(a) * r + ring.off, ring.y, Math.sin(a) * r);
      uvs.push(i / SEG * 3, ri * 0.55);
      tmp.copy(cDeep).lerp(cMid, THREE.MathUtils.clamp((ring.y + 0.55) / 0.8, 0, 1))
        .lerp(cTop, THREE.MathUtils.clamp((ring.y - 0.25) / 0.7, 0, 1));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  });
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let i = 0; i < SEG; i++) {
      const a0 = ri * (SEG + 1) + i, a1 = a0 + SEG + 1;
      indices.push(a0, a1, a0 + 1, a1, a1 + 1, a0 + 1);
    }
  }
  const apex = positions.length / 3;
  positions.push(0.22, 1.12, 0.05);
  colors.push(1, 1, 1);
  uvs.push(1.5, 2.6);
  const topStart = (rings.length - 1) * (SEG + 1);
  for (let i = 0; i < SEG; i++) indices.push(topStart + i, apex, topStart + i + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Flat jagged crack ribbon following a polyline on the ground. */
function crackRibbonGeometry(points: [number, number][], width: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const rand = mulberry(points.length * 31 + 7);
  points.forEach(([x, z], i) => {
    const prev = points[Math.max(0, i - 1)] as [number, number];
    const next = points[Math.min(points.length - 1, i + 1)] as [number, number];
    const dx = next[0] - prev[0], dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    const w = width * (0.55 + rand() * 0.8) * (i === 0 || i === points.length - 1 ? 0.35 : 1);
    positions.push(x - (dz / len) * w, 0, z + (dx / len) * w);
    positions.push(x + (dz / len) * w, 0, z - (dx / len) * w);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Radial volcano cone with gullied flanks and a crater rim. */
function volcanoGeometry(seed: number): THREE.BufferGeometry {
  const SEG = 42, RAD = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r <= RAD; r++) {
    const t = r / RAD; // 0 rim -> 1 base
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const gully = 1 + noise2(Math.cos(a) * 3.4 + seed, Math.sin(a) * 3.4) * 0.16 * t;
      const radius = (0.16 + t * 0.84) * gully;
      const y = Math.pow(1 - t, 1.35) * 0.92 + (r === 0 ? 0.05 : 0);
      positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
      uvs.push(i / SEG * 6, t * 3);
    }
  }
  for (let r = 0; r < RAD; r++) for (let i = 0; i < SEG; i++) {
    const a0 = r * (SEG + 1) + i, a1 = a0 + SEG + 1;
    indices.push(a0, a0 + 1, a1, a1, a0 + 1, a1 + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Captured star: noise-displaced plasma ball, faceted, never a smooth sphere. */
function plasmaGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const n = 1 + noise2(v.x * 1.9 + seed, v.y * 1.9 + v.z * 1.4) * 0.13;
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Faceted rock/ice chunk: displaced icosahedron, flat-shaded. Fitted
 *  geometry for basalt inclusions and calving pieces, never a blob. */
function rockChunkGeometry(seed: number): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(0.62, 1);
  const geo = base.toNonIndexed();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const rand = mulberry(seed * 131 + 7);
  const jitter = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = x.toFixed(3) + "," + y.toFixed(3) + "," + z.toFixed(3);
    let m = jitter.get(key);
    if (m === undefined) { m = 0.72 + rand() * 0.55; jitter.set(key, m); }
    pos.setXYZ(i, x * m, y * m * 0.82, z * m);
  }
  geo.computeVertexNormals();
  return geo;
}

type PbrSet = { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture };

function makeLabelTexture(title: string, sub: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = "#0b2239";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#38b6d3";
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.fillStyle = "#f06a12";
  ctx.fillRect(12, 196, 1000, 10);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 104px 'Barlow Condensed', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, 512, 122);
  ctx.fillStyle = "#ffb020";
  ctx.font = "800 52px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText(sub, 512, 184);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painted-metal skin for the Drift Catcher Melter housing (R13):
 * panel seams with rivet rows, rust weeping from fittings, frost
 * bloom creeping up from the base, scratches, hazard stripe on the
 * front, louvres and a hot-surface warning on the sides.
 */
function makeMelterSkinTexture(variant: "front" | "side"): THREE.CanvasTexture {
  const W = 1024, H = 576;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const rand = mulberry(variant === "front" ? 1313 : 1717);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#e0681e");
  grad.addColorStop(0.55, "#d95d18");
  grad.addColorStop(1, "#b84a12");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // paint speckle and sun-fade patches
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,190,130,0.05)" : "rgba(90,35,5,0.06)";
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 2 + rand() * 3);
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = "rgba(255,214,170,0.05)";
    ctx.beginPath();
    ctx.ellipse(rand() * W, rand() * H * 0.7, 40 + rand() * 130, 18 + rand() * 46, rand() * 3, 0, 7);
    ctx.fill();
  }
  // panel seams + rivets
  const seam = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = "rgba(70,26,4,0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = "rgba(255,205,160,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 3, y0 + 3); ctx.lineTo(x1 + 3, y1 + 3); ctx.stroke();
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.floor(len / 64);
    for (let i = 0; i <= n; i++) {
      const t = n === 0 ? 0 : i / n;
      const rx = x0 + (x1 - x0) * t + 14, ry = y0 + (y1 - y0) * t + 14;
      ctx.fillStyle = "rgba(60,30,12,0.8)";
      ctx.beginPath(); ctx.arc(rx, ry, 5, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,220,190,0.75)";
      ctx.beginPath(); ctx.arc(rx - 1.5, ry - 1.5, 2, 0, 7); ctx.fill();
    }
  };
  seam(W * 0.34, 0, W * 0.34, H);
  seam(W * 0.68, 0, W * 0.68, H);
  seam(0, H * 0.16, W, H * 0.16);
  seam(0, H * 0.88, W, H * 0.88);
  // rust streaks weeping down from seams and fittings
  for (let i = 0; i < 34; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.5;
    const len = 60 + rand() * 240;
    const rg = ctx.createLinearGradient(0, y, 0, y + len);
    rg.addColorStop(0, "rgba(105,48,18,0.5)");
    rg.addColorStop(1, "rgba(105,48,18,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(x, y, 3 + rand() * 9, len);
  }
  // scratches down to bare metal
  ctx.strokeStyle = "rgba(220,228,235,0.4)";
  for (let i = 0; i < 22; i++) {
    ctx.lineWidth = 1 + rand() * 1.6;
    const x = rand() * W, y = rand() * H;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 150, y + (rand() - 0.5) * 40); ctx.stroke();
  }
  if (variant === "side") {
    // vent louvres
    for (let i = 0; i < 6; i++) {
      const y = H * 0.3 + i * 34;
      ctx.fillStyle = "rgba(40,18,6,0.85)";
      ctx.fillRect(W * 0.12, y, W * 0.3, 15);
      ctx.fillStyle = "rgba(255,205,160,0.4)";
      ctx.fillRect(W * 0.12, y + 15, W * 0.3, 4);
    }
    // hot-surface warning triangle + stencil
    ctx.fillStyle = "#f5c518";
    ctx.strokeStyle = "#1c1c1c";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(W * 0.72, H * 0.3); ctx.lineTo(W * 0.83, H * 0.52); ctx.lineTo(W * 0.61, H * 0.52);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#1c1c1c";
    ctx.font = "800 74px 'Barlow Condensed', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", W * 0.72, H * 0.5);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "800 44px 'Barlow Condensed', system-ui, sans-serif";
    ctx.fillText("HOT SURFACE", W * 0.72, H * 0.63);
    ctx.font = "800 32px 'Barlow Condensed', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,220,180,0.85)";
    ctx.fillText("KEEP CLEAR · DRIFT INTAKE", W * 0.72, H * 0.71);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "800 40px 'Barlow Condensed', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("MELT-01 INDUSTRIAL", 34, H * 0.12);
    // hazard stripe along the base
    ctx.save();
    ctx.beginPath(); ctx.rect(0, H - 44, W, 44); ctx.clip();
    for (let x = -60; x < W + 60; x += 72) {
      ctx.fillStyle = "#f5c518";
      ctx.beginPath();
      ctx.moveTo(x, H); ctx.lineTo(x + 36, H - 44); ctx.lineTo(x + 72, H - 44); ctx.lineTo(x + 36, H);
      ctx.fill();
      ctx.fillStyle = "#1c1c1c";
      ctx.beginPath();
      ctx.moveTo(x + 36, H); ctx.lineTo(x + 72, H - 44); ctx.lineTo(x + 108, H - 44); ctx.lineTo(x + 72, H);
      ctx.fill();
    }
    ctx.restore();
  }
  // frost bloom creeping up from the base and corners
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = H - Math.pow(rand(), 1.8) * H * 0.42;
    const r = 16 + rand() * 64;
    const fg = ctx.createRadialGradient(x, y, 0, x, y, r);
    fg.addColorStop(0, "rgba(240,248,255,0.34)");
    fg.addColorStop(1, "rgba(240,248,255,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Insulated-panel skin for the station module (R14, Proposal A):
 * matte cream panels with riveted vertical seams, international-orange
 * lower band, frost creeping up from the base, rust weeping from
 * fittings and sun-fade variation. "end" walls get a wider orange
 * corner field. Portholes, signs and corner posts are 3D over this.
 */
function makeModuleSkinTexture(variant: "long" | "end"): THREE.CanvasTexture {
  const W = 1536, H = 544;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const rand = mulberry(variant === "long" ? 1414 : 1515);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#efe6d2");
  grad.addColorStop(0.6, "#e6dbc4");
  grad.addColorStop(1, "#d8c9a8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // per-panel tone variation
  const panels = variant === "long" ? 8 : 6;
  const pw = W / panels;
  for (let i = 0; i < panels; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,250,238,0.10)" : "rgba(150,128,92,0.08)";
    ctx.fillRect(i * pw, 0, pw, H);
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,250,0.05)" : "rgba(110,92,64,0.05)";
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 2 + rand() * 3);
  }
  // orange corner field on end walls
  if (variant === "end") {
    ctx.fillStyle = "#d95d18";
    ctx.fillRect(0, 0, pw * 0.72, H);
    ctx.fillRect(W - pw * 0.72, 0, pw * 0.72, H);
  }
  // riveted vertical seams
  for (let i = 0; i <= panels; i++) {
    const x = i * pw;
    ctx.strokeStyle = "rgba(96,78,54,0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    ctx.strokeStyle = "rgba(255,252,244,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 3, 0); ctx.lineTo(x + 3, H); ctx.stroke();
    for (let y = 26; y < H - 70; y += 52) {
      for (const rx of [x - 13, x + 13]) {
        if (rx < 8 || rx > W - 8) continue;
        ctx.fillStyle = "rgba(84,66,44,0.85)";
        ctx.beginPath(); ctx.arc(rx, y, 4.5, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath(); ctx.arc(rx - 1.4, y - 1.4, 1.8, 0, 7); ctx.fill();
      }
    }
  }
  // horizontal seam + rivets under the eave
  ctx.strokeStyle = "rgba(96,78,54,0.5)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(W, 54); ctx.stroke();
  // rust weeping from seams and fittings
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(rand() * (panels + 1)) * pw + (rand() - 0.5) * 26;
    const y = rand() * H * 0.45;
    const len = 50 + rand() * 200;
    const rg = ctx.createLinearGradient(0, y, 0, y + len);
    rg.addColorStop(0, "rgba(122,66,28,0.42)");
    rg.addColorStop(1, "rgba(122,66,28,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(x, y, 3 + rand() * 8, len);
  }
  // scratches
  ctx.strokeStyle = "rgba(120,104,80,0.35)";
  for (let i = 0; i < 18; i++) {
    ctx.lineWidth = 1 + rand() * 1.5;
    const x = rand() * W, y = rand() * H * 0.8;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 130, y + (rand() - 0.5) * 34); ctx.stroke();
  }
  // international-orange lower band with a dark pinstripe
  ctx.fillStyle = "#d95d18";
  ctx.fillRect(0, H - 92, W, 92);
  const bandGrad = ctx.createLinearGradient(0, H - 92, 0, H);
  bandGrad.addColorStop(0, "rgba(255,190,130,0.25)");
  bandGrad.addColorStop(1, "rgba(90,35,5,0.28)");
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, H - 92, W, 92);
  ctx.fillStyle = "#22384e";
  ctx.fillRect(0, H - 100, W, 8);
  for (let x = 26; x < W; x += 52) {
    ctx.fillStyle = "rgba(70,28,6,0.8)";
    ctx.beginPath(); ctx.arc(x, H - 46, 4.5, 0, 7); ctx.fill();
  }
  // frost bloom creeping up from the base over band and panels
  for (let i = 0; i < 110; i++) {
    const x = rand() * W;
    const y = H - Math.pow(rand(), 1.7) * H * 0.4;
    const r = 18 + rand() * 72;
    const fg = ctx.createRadialGradient(x, y, 0, x, y, r);
    fg.addColorStop(0, "rgba(242,249,255,0.36)");
    fg.addColorStop(1, "rgba(242,249,255,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Control-panel face for the melter: gauge dial, status screen, labels. */
function makeMelterControlTexture(): THREE.CanvasTexture {
  const W = 512, H = 704;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = "#22384e";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#38b6d3";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px 'Barlow Condensed', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BURNER CONTROL", W / 2, 74);
  // gauge dial (needle is a 3D part over this)
  const gx = W / 2, gy = 238, gr = 118;
  ctx.fillStyle = "#f2ede0";
  ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill();
  ctx.strokeStyle = "#1c1c1c";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? gr - 34 : gr - 22;
    ctx.strokeStyle = i >= 8 ? "#c23b2a" : "#1c1c1c";
    ctx.lineWidth = i % 5 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * inner, gy + Math.sin(a) * inner);
    ctx.lineTo(gx + Math.cos(a) * (gr - 8), gy + Math.sin(a) * (gr - 8));
    ctx.stroke();
  }
  ctx.fillStyle = "#1c1c1c";
  ctx.font = "800 30px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("kPa", gx, gy + 62);
  ctx.font = "700 24px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("MELT RATE", gx, gy - 48);
  // status screen
  ctx.fillStyle = "#062a33";
  ctx.fillRect(56, 402, W - 112, 92);
  ctx.strokeStyle = "#2dd4bf";
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 402, W - 112, 92);
  ctx.fillStyle = "#2dd4bf";
  ctx.font = "800 46px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("MELTING", W / 2, 462);
  ctx.font = "800 30px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillStyle = "#9fd4ff";
  ctx.fillText("DRIFT INTAKE · AUTO", W / 2, 540);
  ctx.fillStyle = "#ffb020";
  ctx.font = "800 28px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("RUN          STOP", W / 2, 652);
  // corner screws
  for (const [sx, sy] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]] as const) {
    ctx.fillStyle = "#8fa3b5";
    ctx.beginPath(); ctx.arc(sx, sy, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = "#22384e";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painted-metal skin for the meltwater tank (R11): panel seams and
 * rivet rows, rust weeping from the seams, frost bloom and scratches,
 * with a matching roughness map. Canvas x runs around the shell
 * circumference, canvas y along its length, so gravity streaks on the
 * south face run horizontally in texture space.
 */
function makeTankSkinTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const W = 1024, H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const rough = document.createElement("canvas");
  rough.width = W; rough.height = H;
  const rctx = rough.getContext("2d") as CanvasRenderingContext2D;
  const rand = mulberry(2026);
  ctx.fillStyle = "#e9e1cf";
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = "#7d7d7d";
  rctx.fillRect(0, 0, W, H);
  // panel tint variation between the circumferential seams
  const seams = [0, 128, 256, 384, 512];
  for (let i = 0; i < seams.length - 1; i++) {
    const y0 = seams[i] as number, y1 = seams[i + 1] as number;
    ctx.fillStyle = `rgba(${150 + rand() * 60},${140 + rand() * 50},${110 + rand() * 40},${0.05 + rand() * 0.08})`;
    ctx.fillRect(0, y0, W, y1 - y0);
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, "rgba(90,80,60,0.16)");
    grad.addColorStop(0.18, "rgba(90,80,60,0)");
    grad.addColorStop(0.85, "rgba(255,255,250,0)");
    grad.addColorStop(1, "rgba(120,105,80,0.13)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, W, y1 - y0);
  }
  // frost bloom and wind-polished patches
  for (let i = 0; i < 260; i++) {
    const x = rand() * W, y = rand() * H, r = 12 + rand() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const frosty = rand() > 0.42;
    g.addColorStop(0, frosty ? `rgba(225,242,252,${0.05 + rand() * 0.16})` : `rgba(120,105,82,${0.04 + rand() * 0.09})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (frosty) {
      const rg = rctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, "rgba(235,235,235,0.5)");
      rg.addColorStop(1, "rgba(235,235,235,0)");
      rctx.fillStyle = rg;
      rctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // rust weeping around the circumference from seams and fittings
  for (let i = 0; i < 90; i++) {
    const seamY = seams[Math.floor(rand() * seams.length)] as number;
    const x = rand() * W;
    const len = 26 + rand() * 150;
    const wdt = 2 + rand() * 9;
    const dir = rand() > 0.5 ? 1 : -1;
    const g = ctx.createLinearGradient(x, 0, x + dir * len, 0);
    g.addColorStop(0, `rgba(122,62,28,${0.24 + rand() * 0.3})`);
    g.addColorStop(0.55, `rgba(154,84,36,${0.1 + rand() * 0.14})`);
    g.addColorStop(1, "rgba(154,84,36,0)");
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x, x + dir * len), seamY + (rand() - 0.5) * 14, len, wdt);
    rctx.fillStyle = "rgba(240,240,240,0.55)";
    rctx.fillRect(Math.min(x, x + dir * len), seamY + (rand() - 0.5) * 14, len, wdt);
  }
  // scratches through the paint
  for (let i = 0; i < 70; i++) {
    const x = rand() * W, y = rand() * H, len = 14 + rand() * 90, a = (rand() - 0.5) * 0.7;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(105,112,118,0.5)" : "rgba(255,252,244,0.55)";
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // seams, highlight lines and rivet rows
  for (const y of seams) {
    ctx.fillStyle = "rgba(70,62,50,0.75)";
    ctx.fillRect(0, y - 2, W, 4);
    ctx.fillStyle = "rgba(255,255,248,0.5)";
    ctx.fillRect(0, y + 2, W, 2);
    rctx.fillStyle = "rgba(210,210,210,0.8)";
    rctx.fillRect(0, y - 3, W, 6);
    for (let x = 18; x < W; x += 37) {
      ctx.fillStyle = "rgba(74,66,54,0.9)";
      ctx.beginPath(); ctx.arc(x, y + 13, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,250,0.65)";
      ctx.beginPath(); ctx.arc(x - 1.4, y + 11.6, 1.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // longitudinal seam
  ctx.fillStyle = "rgba(70,62,50,0.55)";
  ctx.fillRect(768, 0, 4, H);
  ctx.fillStyle = "rgba(255,255,248,0.4)";
  ctx.fillRect(772, 0, 2, H);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;
  return { map, roughnessMap };
}

/** Warm hut interior seen through glass: lamp, shelves, hanging gear. */
function makeWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const grad = ctx.createRadialGradient(128, 105, 18, 128, 128, 190);
  grad.addColorStop(0, "#ffe9bb");
  grad.addColorStop(0.45, "#ffb763");
  grad.addColorStop(1, "#8a4d1c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "rgba(90,45,16,0.85)";
  ctx.fillRect(18, 150, 220, 10); // shelf
  ctx.fillRect(18, 196, 220, 10);
  for (const [x, y, w, h] of [[34, 118, 20, 32], [62, 108, 26, 42], [168, 116, 22, 34], [198, 104, 28, 46], [44, 168, 30, 28], [150, 164, 38, 32]] as const) {
    ctx.fillRect(x, y, w, h);
  }
  // hanging lamp
  ctx.strokeStyle = "rgba(70,35,10,0.9)";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 52); ctx.stroke();
  ctx.fillStyle = "#fff3d0";
  ctx.beginPath(); ctx.arc(128, 66, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(70,35,10,0.9)";
  ctx.beginPath(); ctx.moveTo(104, 58); ctx.lineTo(152, 58); ctx.lineTo(140, 40); ctx.lineTo(116, 40); ctx.closePath(); ctx.fill();
  // frost corners
  const frost = ctx.createRadialGradient(128, 128, 90, 128, 128, 185);
  frost.addColorStop(0, "rgba(220,240,255,0)");
  frost.addColorStop(1, "rgba(220,240,255,0.5)");
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Terminal screen: meltwater graph, gauges, readouts. */
function makeTerminalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 320;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = "#06222e";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "rgba(56,224,211,0.25)";
  ctx.lineWidth = 1;
  for (let x = 24; x < 340; x += 32) { ctx.beginPath(); ctx.moveTo(x, 56); ctx.lineTo(x, 252); ctx.stroke(); }
  for (let y = 56; y < 260; y += 32) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(336, y); ctx.stroke(); }
  ctx.fillStyle = "#9fe8ff";
  ctx.font = "800 30px 'Barlow Condensed', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("MELTWATER", 24, 40);
  ctx.fillStyle = "#ffb020";
  ctx.font = "700 20px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("SELL · UPGRADE", 24, 292);
  // bar graph
  const bars = [38, 62, 50, 88, 72, 118, 96, 142, 124, 168];
  bars.forEach((h, i) => {
    ctx.fillStyle = i % 3 === 2 ? "#ffb020" : "#38e0d3";
    ctx.fillRect(34 + i * 30, 252 - h, 20, h);
  });
  // gauges
  for (const [cx, cy, frac] of [[412, 104, 0.72], [412, 218, 0.45]] as const) {
    ctx.strokeStyle = "rgba(159,232,255,0.4)";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#38e0d3";
    ctx.beginPath(); ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#eef7fb";
    ctx.font = "800 26px 'Barlow Condensed', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(Math.round(frac * 100) + "%", cx, cy + 9);
  }
  ctx.fillStyle = "#9fe8ff";
  ctx.font = "700 17px 'Barlow Condensed', system-ui, sans-serif";
  ctx.fillText("TANK", 412, 164);
  ctx.fillText("BATTERY", 412, 278);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let spriteTex: THREE.Texture | null = null;
function softSprite(): THREE.Texture {
  if (spriteTex) return spriteTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  spriteTex = new THREE.CanvasTexture(canvas);
  return spriteTex;
}

let blobTex: THREE.Texture | null = null;
function blobShadowTexture(): THREE.Texture {
  if (blobTex) return blobTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(10,24,42,0.85)");
  grad.addColorStop(0.62, "rgba(10,24,42,0.45)");
  grad.addColorStop(1, "rgba(10,24,42,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  blobTex = new THREE.CanvasTexture(canvas);
  return blobTex;
}

function makeAuroraTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  for (let x = 0; x < 512; x += 3) {
    const wave = Math.sin(x / 52) * 18 + Math.sin(x / 19) * 7;
    const alpha = (0.36 + 0.4 * (0.5 + 0.5 * Math.sin(x / 34 + 1.2))) * Math.sin(Math.PI * x / 512);
    const grad = ctx.createLinearGradient(0, 12 + wave, 0, 150);
    grad.addColorStop(0, "rgba(150,110,255,0)");
    grad.addColorStop(0.3, `rgba(150,110,255,${alpha * 0.8})`);
    grad.addColorStop(0.6, `rgba(64,255,178,${alpha})`);
    grad.addColorStop(1, "rgba(70,255,190,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 8 + wave, 3, 146);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Worn red marker-flag cloth: white hoist band, sun-faded patches. */
function makeFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 160;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = "#d8261a";
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = "rgba(255,244,230,0.92)";
  ctx.fillRect(0, 0, 30, 160);
  const rand = mulberry(123);
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = `rgba(255,190,170,${0.05 + rand() * 0.13})`;
    ctx.fillRect(rand() * 256, rand() * 160, 8 + rand() * 42, 3 + rand() * 10);
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(90,10,6,${0.05 + rand() * 0.12})`;
    ctx.fillRect(rand() * 256, rand() * 160, 6 + rand() * 30, 2 + rand() * 7);
  }
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let y = 8; y < 160; y += 18) ctx.fillRect(36, y, 3, 9); // stitching
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
