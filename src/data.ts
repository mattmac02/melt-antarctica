// Shared game data for Thaw Point (first-person edition).
// Economy, layers, relics and lore carried over from the v1 cross-section
// build; the world is one continuous signed-distance ice mass (icefield.ts)
// under a station yard. Layer rows are depth bands in metres.

export const NX = 16; // melt-zone width  (x)
export const NZ = 16; // melt-zone depth  (z)
export const NY = 42; // melt-zone depth  (y, downward)
export const OX = 1; // world x of voxel column 0
export const OZ = -8; // world z of voxel row 0
export const TOTAL_CELLS = NX * NZ * NY;
export const SAVE_KEY = "melt-antarctica-fp-v2";
export const TOTAL_KM3 = 26_500_000;
export const TOTAL_DEPTH_M = 2160;

export const idx = (x: number, y: number, z: number) => (y * NZ + z) * NX + x;
export const cellX = (i: number) => i % NX;
export const cellZ = (i: number) => Math.floor(i / NX) % NZ;
export const cellY = (i: number) => Math.floor(i / (NX * NZ));
/** World-space centre of a voxel. Surface ice top is y=0. */
export const cellCenter = (x: number, y: number, z: number) => ({
  x: OX + x + 0.5,
  y: -y - 0.5,
  z: OZ + z + 0.5,
});

export interface Layer {
  name: string; from: number; to: number; hp: number;
  /** litres of meltwater per cubic metre melted */
  units: number;
  /** sale price per litre; deeper, older water is worth more */
  pricePerLitre: number;
  tint: string; banner: string; specimen: number; specimenChance: number;
}
// BUILD R18 balance: depth premium is meaningful but compressed.
// $/m3 by layer runs 2 / 5 / 11 / 24 / 51 / 103 / 202 (was up to
// 4000), hardness rises much faster than value so descent is gated
// by tool tier, and tool dps / melt radius / tank grow gently, so
// earnings/min climbs roughly x2-3 per stage instead of exploding.
// Verified by scripts/pacing-sim.ts full-run agent (guided player,
// real brush, tank/battery trips, cavern detours, key+crate chain):
// Sleeper at ~55 min, tools at 2/9/16/27/38 min, stage earnings
// $126/$211/$822/$1,649/$5,033/$5,364 per min, no grind walls.
export const LAYERS: Layer[] = [
  { name: "Surface Snow", from: 0, to: 4, hp: 10, units: 2, pricePerLitre: 1, tint: "#ffffff", specimen: 8, specimenChance: 0.05, banner: "Surface snow. One hair dryer against a continent." },
  { name: "Blue Ice", from: 5, to: 10, hp: 48, units: 3.5, pricePerLitre: 1.3, tint: "#cfeafb", specimen: 18, specimenChance: 0.06, banner: "Blue ice. Dense, old, and strangely warm in seams." },
  { name: "Ancient Ice", from: 11, to: 16, hp: 150, units: 6, pricePerLitre: 1.8, tint: "#a8d8f2", specimen: 40, specimenChance: 0.07, banner: "Ancient ice. Air from before there were people to breathe it." },
  { name: "Subglacial Lake", from: 17, to: 21, hp: 420, units: 10, pricePerLitre: 2.4, tint: "#7dbfe6", specimen: 75, specimenChance: 0.08, banner: "The subglacial lake layer. Liquid water, sealed away for millennia." },
  { name: "Frozen Forest", from: 22, to: 27, hp: 1100, units: 16, pricePerLitre: 3.2, tint: "#5ea6d4", specimen: 140, specimenChance: 0.09, banner: "A frozen forest. Trees that grew under a warmer sky." },
  { name: "Buried Ruins", from: 28, to: 34, hp: 2800, units: 24, pricePerLitre: 4.3, tint: "#4789bc", specimen: 260, specimenChance: 0.1, banner: "Buried ruins. Somebody built down here. Somebody left in a hurry." },
  { name: "Bedrock Chamber", from: 35, to: 41, hp: 6500, units: 36, pricePerLitre: 5.6, tint: "#356f9e", specimen: 480, specimenChance: 0.12, banner: "Bedrock. And something breathing, very slowly." },
];
/** Dense seal ice over the Sleeper chamber: a thermal charge cracks
 *  it; even the Captured Star needs a sustained melt. */
export const SEAL_HP = 7000;
export function layerOf(y: number): Layer {
  for (const l of LAYERS) if (y >= l.from && y <= l.to) return l;
  return LAYERS[LAYERS.length - 1] as Layer;
}
export const depthMeters = (y: number) => Math.round(((y + 1) / NY) * TOTAL_DEPTH_M);

export const TOOLS = [
  { name: "Hair Dryer", dps: 16, cost: 0, desc: "Borrowed from the station bathroom. It believes in you." },
  { name: "Propane Torch", dps: 36, cost: 150, desc: "A proper propane torch. The ice notices." },
  { name: "Industrial Heat Lamps", dps: 80, cost: 800, desc: "A wall of lamps at the station, focused through your tool." },
  { name: "Geothermal Tap", dps: 170, cost: 3200, desc: "Earth's own heat, piped up. Melts basalt inclusions slowly." },
  { name: "Volcano Vent", dps: 360, cost: 12000, desc: "You drilled into something angry. It works great." },
  { name: "Orbital Mirrors", dps: 750, cost: 42000, desc: "Sunlight, focused to a point, from space." },
  { name: "Captured Star", dps: 1500, cost: 110000, desc: "A small sun in a very sturdy jar. Do not shake." },
];

export const RADIUS_LEVELS = [0.85, 1.15, 1.45, 1.8, 2.15, 2.55];
export const RADIUS_COSTS = [60, 400, 1400, 5000, 14000];
export const BATTERY_LEVELS = [35, 55, 85, 130, 200, 300];
export const BATTERY_COSTS = [50, 250, 800, 2200, 6000];
/** Battery drain per second of melting rises with tool tier, so a
 *  bigger tool does not silently multiply your dive length. */
export const batteryDrain = (toolTier: number) => 0.75 + toolTier * 0.15;
export const TANK_LEVELS = [40, 70, 120, 210, 370, 650, 1150];
export const TANK_COSTS = [40, 200, 700, 2400, 7500, 21000];
export const INV_LEVELS = [6, 10, 16, 24, 36, 54];
export const INV_COSTS = [60, 300, 900, 2600, 7000];
export const LIFT_LEVELS = [0, 3.6, 6.2]; // upward speed m/s, 0 = none
export const LIFT_COSTS = [1200, 6000];
export const LAMP_LEVELS = [0, 8, 16, 28]; // point-light intensity (R17: 55 blew out cavern walls at close range)
export const LAMP_COSTS = [300, 1500, 5000];
export const LAB_COSTS = [1000, 5500, 20000];
/** Purification lab sale multiplier per level (R18: was x1.6, a
 *  blowout at max x4.1 for trivial cost; now max x1.95). */
export const LAB_MULT = 1.25;
export const SONAR_COST = 900;
export const PIPELINE_COST = 7000;
/** Pipeline auto-sell rate, litres per second. */
export const PIPELINE_RATE = 12;
export const CHARGE_COST = 200;
/** Fraction of blast-melted water that reaches the tank; the rest
 *  flashes to steam, so charges stay a tool, not a money printer. */
export const BLAST_WATER_FRAC = 0.1;
export const HEATER_BASE_COST = 300;
export const HEATER_GROWTH = 1.6;
// Drift Catchers earn ONLY while the game is open and playing (R18:
// offline accrual removed entirely). Rate per purchase is tuned so a
// plausible fleet is roughly a fifth of active income, never dominant:
// $21/min per purchase with the Hair Dryer, $183/min with the Star.
export const heaterRate = (toolTier: number) => 0.35 + toolTier * 0.45; // $/s per purchase
/** Prestige: +25% sale value per completed expedition (was +50%). */
export const prestigeMultFor = (expedition: number) => 1 + 0.25 * expedition;
// BUILD R15: the saved `heaters` count is still the total number of
// Drift Catcher purchases (so cost, rate and old saves are unchanged), but there are only four physical units.
// Purchases 1-4 deploy Units 1-4 at Tier 1; purchase 5 upgrades
// Unit 1 to Tier 2, 6 upgrades Unit 2, and so on in rotation.
export const HEATER_UNITS = 4;
export const heaterUnitTier = (heaters: number, unit: number) =>
  heaters <= unit ? 0 : 1 + Math.floor((heaters - 1 - unit) / HEATER_UNITS);
export const heaterNextUnit = (heaters: number) => heaters % HEATER_UNITS; // 0-based
export const heaterNextTier = (heaters: number) =>
  1 + Math.floor(heaters / HEATER_UNITS);

export interface FindDef { id: string; name: string; x: number; y: number; z: number; value: number; text: string }
export const FINDS: FindDef[] = [
  { id: "f1", name: "1930s Weather Log", x: 4, y: 3, z: 5, value: 50, text: "Every page says the same thing: cold. The last page just says: warmer below." },
  { id: "f2", name: "Blue Ice Core", x: 11, y: 8, z: 9, value: 100, text: "A perfect cylinder of blue ice. It hums faintly when the lamps are on." },
  { id: "f3", name: "Ancient Air Bubbles", x: 3, y: 13, z: 11, value: 200, text: "Air sealed away 800,000 years ago. The lab wants it. The lab pays well." },
  { id: "f4", name: "Mammoth Tusk Fragment", x: 12, y: 14, z: 4, value: 320, text: "Mammoths never lived in Antarctica. Nobody at the station will discuss this." },
  { id: "f5", name: "Lake Microbe Colony", x: 8, y: 18, z: 9, value: 550, text: "Alive, thriving, and completely unbothered by the last ice age." },
  { id: "f6", name: "Petrified Pine Cone", x: 5, y: 24, z: 6, value: 800, text: "From a forest that grew where the pole is now. It is warm to the touch." },
  { id: "f7", name: "Forest Amber", x: 11, y: 25, z: 11, value: 1200, text: "Something small with too many legs is preserved inside. It looks asleep, not dead." },
  { id: "f8", name: "Carved Stone Tablet", x: 4, y: 30, z: 10, value: 1800, text: "The carving shows a sun, a tunnel, and an eye. In that order, repeatedly." },
  { id: "f9", name: "Bronze Astrolabe", x: 13, y: 32, z: 4, value: 2600, text: "It points down. Astrolabes are not supposed to point down." },
  { id: "f10", name: "Obsidian Idol", x: 8, y: 27, z: 12, value: 3600, text: "A squat figure with closed eyes. The eyes were carved closed on purpose." },
  { id: "f11", name: "Heartbeat Crystal", x: 3, y: 36, z: 6, value: 5200, text: "It pulses once every eleven seconds. So does something else down here." },
  { id: "f12", name: "The Sleeper's Scale", x: 14, y: 38, z: 10, value: 7200, text: "Shed long ago, still warm. Whatever it came off is very large." },
];

export interface LoreDef { id: string; title: string; text: string }
export const LORE: Record<string, LoreDef> = {
  l1: { id: "l1", title: "Expedition Log 1", text: "Day 12. Found a warm seam in the ice. Melted into a tunnel. It was already here." },
  l2: { id: "l2", title: "Expedition Log 2", text: "Day 19. The caverns branch like roots. Or veins. We follow the warm ones down." },
  l3: { id: "l3", title: "Expedition Log 3", text: "Day 27. Lake water is warm. Something below is heating this whole system." },
  l4: { id: "l4", title: "Expedition Log 4", text: "Day 31. The lake branch ends at a cache we did not leave. Supplies, old. Very old." },
  l5: { id: "l5", title: "Expedition Log 5", text: "Day 38. Forest branch. Trees bent away from the centre, like grass around a sleeper." },
  l6: { id: "l6", title: "Expedition Log 6", text: "Day 44. Ruins. The builders dug toward the warmth, then sealed the vault and ran." },
  l7: { id: "l7", title: "Expedition Log 7", text: "Day 45. Sealed vault opened. Their warning, translated twice: it dreams the tunnels." },
  l8: { id: "l8", title: "Final Log", text: "Day 46. We can hear it breathing through the bedrock. We are going home. Melt gently." },
};

// Hidden caverns carved inside the ice (ellipsoids in voxel coords).
export interface Cavern {
  id: string; cx: number; cy: number; cz: number; rx: number; ry: number; rz: number;
  loreId?: string; cache?: { funding: number; charges: number; label: string };
  key?: boolean;
  // BUILD R24: every cavern guarantees meaningful content beyond the
  // log — a named bonus relic on the floor (sold at the terminal).
  bonus?: { name: string; value: number; text: string };
}
// BUILD R24 cavern enlargement (Matt: bigger chambers, real headroom):
// radii up ~35-50% over R23, timber frames widened to match. Contents
// audit — c1 log+sled cache, c2 log+key+compass, c3 log+cache+sample,
// c4 log+cache+marker, c5 log+key+cache, c6 log+cache+sun disc,
// c7 log+vault+tablet, c8 final log+scale+Sleeper.
export const CAVERNS: Cavern[] = [
  { id: "c1", cx: 4, cy: 7, cz: 4, rx: 3.0, ry: 2.0, rz: 3.0, loreId: "l1",
    cache: { funding: 150, charges: 1, label: "Abandoned sled cache: +$150 and +1 thermal charge." } },
  { id: "c2", cx: 12, cy: 12, cz: 12, rx: 3.4, ry: 2.2, rz: 3.4, loreId: "l2", key: true,
    bonus: { name: "Frozen Compass", value: 300, text: "The needle points down, and has for a very long time." } },
  { id: "c3", cx: 7, cy: 19, cz: 5, rx: 4.2, ry: 2.5, rz: 3.9, loreId: "l3",
    cache: { funding: 400, charges: 2, label: "Lake-shore supplies: +$400 and +2 thermal charges." },
    bonus: { name: "Warm Lake Sample", value: 450, text: "Sealed by the previous crew. Still warm. Still moving." } },
  { id: "c4", cx: 12, cy: 20, cz: 11, rx: 3.1, ry: 2.1, rz: 3.1, loreId: "l4",
    cache: { funding: 800, charges: 1, label: "Supply cache: +$800 and +1 thermal charge." },
    bonus: { name: "Old Survey Marker", value: 600, text: "Brass, stamped with a station number that never existed." } },
  { id: "c5", cx: 5, cy: 25, cz: 11, rx: 3.9, ry: 2.5, rz: 3.6, loreId: "l5", key: true,
    cache: { funding: 800, charges: 1, label: "Forest-branch cache: +$800 and +1 thermal charge." } },
  { id: "c6", cx: 10, cy: 30, cz: 6, rx: 3.9, ry: 2.5, rz: 3.9, loreId: "l6",
    cache: { funding: 1000, charges: 1, label: "Ruins offering cache: +$1,000 and +1 thermal charge." },
    bonus: { name: "Ruins Sun Disc", value: 1600, text: "Gold over bronze. The eye in the centre is closed." } },
  { id: "c7", cx: 6, cy: 33, cz: 12, rx: 3.2, ry: 2.2, rz: 3.2, loreId: "l7",
    cache: { funding: 4000, charges: 2, label: "Sealed vault: +$4,000 and +2 thermal charges." },
    bonus: { name: "Vault Warning Tablet", value: 2200, text: "Three symbols, repeated: sun, tunnel, eye. Then a fourth, scratched out." } },
  { id: "c8", cx: 8, cy: 38, cz: 8, rx: 5.6, ry: 3.1, rz: 5.6, loreId: "l8",
    bonus: { name: "Warm Shed Scale", value: 2500, text: "Shed beside the walkway. It is still warm, and it is not small." } }, // Sleeper chamber
];
export const FINAL_CAVERN = CAVERNS[CAVERNS.length - 1] as Cavern;

/**
 * BUILD R30 Sleeper cathedral, BUILD R31 scaled up again: the final
 * chamber expands far beyond the 16x16 melt square. c8 is the
 * antechamber; a timber gate tunnel runs east from it (carved in
 * the ice SDF inside the square, open air beyond it) into a
 * 44 x 35 m cathedral chamber centred at x=37.5, well outside the
 * block (which ends at x=17), under a 23 m ice dome. That is
 * roughly double the R30 footprint (32 x 25 m, 16 m dome). The
 * gate stays at x=15.5 so existing saves and the tunnel carve are
 * untouched; the causeway simply runs longer to the core ring.
 * The chamber shell, pillars, vault ribs, gate and causeway are
 * one Blender asset (scripts/blender/assets_sleeper.py); collision
 * is analytic here so geometry and solidity share one layout. The
 * Sleeper is a segmented Blender rig swimming a slow circle
 * around the warm core.
 */
export const SLEEPER_CHAMBER = {
  cx: 37.5, cz: 0.5, rx: 22, rz: 17.5,
  floorY: -41.12, // matches the c8 walkway floor
  deckY: -40.92, // causeway / ring platform top (planks at floorY+0.2)
  gateX: 15.5, // timber gate frame (world x)
  tunnelCentreY: -39.37, tunnelRadius: 1.7,
  coreR: 5.2, swimR: 11.8, swimY: -31.8,
};
/** Pillar ring, shared by the Blender asset layout and colliders. */
export const CHAMBER_PILLARS: { x: number; z: number }[] =
  Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2 + Math.PI / 12;
    return {
      x: SLEEPER_CHAMBER.cx + Math.cos(a) * 18.6,
      z: SLEEPER_CHAMBER.cz + Math.sin(a) * 14.6,
    };
  });
/** Normalised ellipse distance: <=1 inside the cathedral shell. */
export function chamberNorm(x: number, z: number): number {
  const dx = (x - SLEEPER_CHAMBER.cx) / SLEEPER_CHAMBER.rx;
  const dz = (z - SLEEPER_CHAMBER.cz) / SLEEPER_CHAMBER.rz;
  return Math.hypot(dx, dz);
}
export const inSleeperChamber = (x: number, y: number, z: number) =>
  y < -30 && x > 13.5 && chamberNorm(x, z) <= 1.08;
/** Gate tunnel corridor from the antechamber into the cathedral. */
export const inGateTunnel = (x: number, y: number, z: number) =>
  y < -35 && x > 11.5 && x < 19 && Math.abs(z - SLEEPER_CHAMBER.cz) < 2.1;

/**
 * BUILD R26 cavern branch network (Matt: caverns a little bigger,
 * with turns and something in them). Every chamber gains one
 * timbered side tunnel: a first leg out of the chamber, a 90-degree
 * turn, and a second leg ending in a side alcove holding a named
 * payoff relic and a previous-crew tableau. Offsets are world metres
 * from the cavern centre (corner, then alcove); routes were checked
 * against the block bounds and neighbouring chambers so no branch
 * breaks into another cavern or out of the ice. The tunnel floor
 * matches the chamber walkway top (floorY + 0.105), so the plank
 * deck runs unbroken from chamber to alcove. Signage at the mouth,
 * the turn and the alcove names the branch and points back, so the
 * network reads as a place, not a maze.
 */
export interface CavernBranch {
  cavId: string; name: string;
  corner: [number, number]; alcove: [number, number];
  payoff: { name: string; value: number; text: string };
}
export const CAVERN_BRANCHES: CavernBranch[] = [
  { cavId: "c1", name: "Sled Run", corner: [4.6, 0], alcove: [4.6, 3.2],
    payoff: { name: "Cracked Sled Runner", value: 140, text: "Snapped clean through. Whatever they were hauling away from here was heavy." } },
  { cavId: "c2", name: "Compass Drift", corner: [-4.8, 0], alcove: [-4.8, -3.4],
    payoff: { name: "Brass Plumb Bob", value: 260, text: "It does not hang straight. It leans, patiently, toward the centre of the ice." } },
  { cavId: "c3", name: "Lake Shore", corner: [-5.6, 0], alcove: [-5.6, 3.2],
    payoff: { name: "Warm Lake Pearl", value: 450, text: "Grown in water that has not seen the sky in a million years. It is still warm." } },
  { cavId: "c4", name: "Survey Cut", corner: [0, 3.0], alcove: [-3.4, 3.0],
    payoff: { name: "Survey Chain", value: 650, text: "Every link stamped with a depth. The last stamp is deeper than the bedrock." } },
  { cavId: "c5", name: "Forest Bend", corner: [0, -5.0], alcove: [-3.4, -5.0],
    payoff: { name: "Amber Beetle", value: 900, text: "Perfectly preserved, mid-stride, walking away from the centre of the forest." } },
  { cavId: "c6", name: "Ruins Gallery", corner: [-5.2, 0], alcove: [-5.2, -3.2],
    payoff: { name: "Carved Eye Bead", value: 1300, text: "The eye is carved closed. On the back, a smaller eye, carved open." } },
  { cavId: "c7", name: "Vault Antechamber", corner: [4.6, 0], alcove: [4.6, -3.4],
    payoff: { name: "Uncut Key Blank", value: 1900, text: "They were cutting a key for something. They stopped before the teeth." } },
  { cavId: "c8", name: "Dreaming Alcove", corner: [0, -6.4], alcove: [-3.6, -6.4],
    payoff: { name: "Warm Heartstone", value: 2600, text: "It pulses once every eleven seconds. So does something else down here." } },
];
export const TUNNEL_RADIUS = 1.12;
export const ALCOVE_RADIUS = 1.45;
export interface BranchGeometry {
  branch: CavernBranch; cav: Cavern;
  floorY: number; topY: number; centreY: number;
  start: { x: number; z: number }; corner: { x: number; z: number };
  alcove: { x: number; z: number };
}
/** World-space branch layout, shared by the ice carve, timber
 *  geometry, colliders, signage, godmode map and pacing sim. */
export function branchGeometry(branch: CavernBranch): BranchGeometry {
  const cav = CAVERNS.find((c) => c.id === branch.cavId) as Cavern;
  const c = cellCenter(cav.cx, cav.cy, cav.cz);
  const floorY = c.y - cav.ry * 0.84;
  const corner = { x: c.x + branch.corner[0], z: c.z + branch.corner[1] };
  const alcove = { x: c.x + branch.alcove[0], z: c.z + branch.alcove[1] };
  // first leg starts inside the chamber so the carve merges cleanly
  const dx = corner.x - c.x, dz = corner.z - c.z;
  const len = Math.hypot(dx, dz) || 1;
  return {
    branch, cav, floorY, topY: floorY + 0.105,
    // tunnel axis 1.155 above floorY: with radius 1.12 the ice floor
    // tangent sits 0.07 below the deck top, so the capsule rests on
    // the planks instead of floating on the tunnel floor curve
    centreY: floorY + 1.155,
    start: { x: c.x + (dx / len) * 0.5, z: c.z + (dz / len) * 0.5 },
    corner, alcove,
  };
}
export const BRANCH_GEOMETRY: BranchGeometry[] = CAVERN_BRANCHES.map(branchGeometry);

export type CellKind = "ice" | "hard" | "find" | "cavern" | "seal";
export interface CellInfo { kind: CellKind; findId?: string }

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildLayout(): CellInfo[] {
  const cells: CellInfo[] = Array.from({ length: TOTAL_CELLS }, () => ({ kind: "ice" as CellKind }));
  // caverns (pre-carved voids)
  for (const c of CAVERNS) {
    for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const d = ((x - c.cx) / c.rx) ** 2 + ((y - c.cy) / c.ry) ** 2 + ((z - c.cz) / c.rz) ** 2;
      if (d <= 1) cells[idx(x, y, z)] = { kind: "cavern" };
    }
  }
  // BUILD R26 branch tunnels + alcoves (pre-carved like the chambers,
  // so no basalt spawns in a tunnel and the brush treats them as void)
  const segDist = (px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }) => {
    const vx = b.x - a.x, vz = b.z - a.z;
    const t = Math.max(0, Math.min(1,
      ((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
  };
  for (const g of BRANCH_GEOMETRY) {
    for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const w = cellCenter(x, y, z);
      if (Math.abs(w.y - g.centreY) > ALCOVE_RADIUS + 0.6) continue;
      const inTunnel = Math.abs(w.y - g.centreY) < TUNNEL_RADIUS + 0.4 &&
        (segDist(w.x, w.z, g.start, g.corner) < TUNNEL_RADIUS + 0.4 ||
          segDist(w.x, w.z, g.corner, g.alcove) < TUNNEL_RADIUS + 0.4);
      const inAlcove = ((w.x - g.alcove.x) / ALCOVE_RADIUS) ** 2 +
        ((w.y - g.centreY) / 1.5) ** 2 +
        ((w.z - g.alcove.z) / ALCOVE_RADIUS) ** 2 <= 1.2;
      if (inTunnel || inAlcove) cells[idx(x, y, z)] = { kind: "cavern" };
    }
  }
  // seal of dense ice over the Sleeper chamber roof
  const f = FINAL_CAVERN;
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const d = ((x - f.cx) / (f.rx * 0.8)) ** 2 + ((z - f.cz) / (f.rz * 0.8)) ** 2;
    if (d <= 1) {
      const y = Math.floor(f.cy - f.ry) - 1;
      if (cells[idx(x, y, z)]?.kind === "ice") cells[idx(x, y, z)] = { kind: "seal" };
    }
  }
  for (const fd of FINDS) cells[idx(fd.x, fd.y, fd.z)] = { kind: "find", findId: fd.id };
  // basalt inclusions, seeded, denser with depth; never in the top 4 layers
  const rand = seededRand(20261225);
  const hardChance = [0, 0.015, 0.03, 0.04, 0.055, 0.07, 0.09];
  for (let y = 0; y < NY; y++) {
    const li = LAYERS.findIndex((l) => y >= l.from && y <= l.to);
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const i = idx(x, y, z);
      if ((cells[i] as CellInfo).kind === "ice" && rand() < (hardChance[li] ?? 0)) {
        cells[i] = { kind: "hard" };
      }
    }
  }
  return cells;
}
export const LAYOUT = buildLayout();
export const CAVERN_CELLS = LAYOUT.filter((c) => c.kind === "cavern").length;

export function cellMaxHp(i: number): number {
  const base = layerOf(cellY(i)).hp;
  const kind = (LAYOUT[i] as CellInfo).kind;
  if (kind === "hard") return base * 6;
  if (kind === "seal") return SEAL_HP;
  if (kind === "find") return base * 1.4;
  return base;
}

// BUILD R24 Steam readiness: display / control / accessibility
// settings, persisted in the save so a Steam wrapper (or the browser)
// restores them with the expedition. Key bindings are remappable;
// gamepad uses the standard mapping (see engine.ts pollGamepad).
export type BindAction =
  | "forward" | "back" | "left" | "right" | "jump" | "sprint"
  | "melt" | "interact" | "charge" | "recall" | "journal"
  | "pause" | "mute";
export const BIND_ACTIONS: { id: BindAction; label: string }[] = [
  { id: "forward", label: "Move forward" },
  { id: "back", label: "Move back" },
  { id: "left", label: "Move left" },
  { id: "right", label: "Move right" },
  { id: "jump", label: "Jump / jetpack" },
  { id: "sprint", label: "Sprint" },
  { id: "melt", label: "Melt (hold)" },
  { id: "interact", label: "Interact (terminal / crate / Sleeper)" },
  { id: "charge", label: "Thermal charge (hold, release to throw)" },
  { id: "recall", label: "Recall to station" },
  { id: "journal", label: "Journal" },
  { id: "pause", label: "Pause" },
  { id: "mute", label: "Mute" },
];
export const DEFAULT_BINDINGS: Record<BindAction, string> = {
  forward: "w", back: "s", left: "a", right: "d", jump: " ",
  sprint: "shift", melt: "f", interact: "e", charge: "q",
  recall: "r", journal: "j", pause: "p", mute: "m",
};
export interface GameSettings {
  fov: number; // 60..100, default 70
  mouseSens: number; // 0.3..2.5 multiplier
  padSens: number; // 0.3..2.5 multiplier
  invertY: boolean;
  resolutionScale: number; // 0.5 | 0.75 | 1 | 1.25 render scale
  subtitles: boolean; // lore + audio-cue captions
  colourblindMarkers: boolean; // Okabe-Ito blue/orange markers + shape cue
  bindings: Record<BindAction, string>;
}
export function defaultSettings(): GameSettings {
  return {
    fov: 70, mouseSens: 1, padSens: 1, invertY: false,
    resolutionScale: 1, subtitles: true, colourblindMarkers: false,
    bindings: { ...DEFAULT_BINDINGS },
  };
}
export function sanitizeSettings(raw: unknown): GameSettings {
  const base = defaultSettings();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<GameSettings>;
  const num = (v: unknown, lo: number, hi: number, fb: number) =>
    typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb;
  const bindings = { ...DEFAULT_BINDINGS };
  if (r.bindings && typeof r.bindings === "object") {
    for (const { id } of BIND_ACTIONS) {
      const v = (r.bindings as Record<string, unknown>)[id];
      if (typeof v === "string" && v.length >= 1 && v.length <= 12) {
        bindings[id] = v.toLowerCase();
      }
    }
  }
  const scales = [0.5, 0.75, 1, 1.25];
  return {
    fov: num(r.fov, 60, 100, base.fov),
    mouseSens: num(r.mouseSens, 0.3, 2.5, 1),
    padSens: num(r.padSens, 0.3, 2.5, 1),
    invertY: r.invertY === true,
    resolutionScale: scales.includes(r.resolutionScale as number)
      ? (r.resolutionScale as number) : 1,
    subtitles: r.subtitles !== false,
    colourblindMarkers: r.colourblindMarkers === true,
    bindings,
  };
}
export function keyLabel(key: string): string {
  if (key === " ") return "Space";
  if (key === "shift") return "Shift";
  if (key === "control") return "Ctrl";
  if (key === "alt") return "Alt";
  return key.length === 1 ? key.toUpperCase() : key;
}

// BUILD R25 buyer contracts: research stations order meltwater by
// depth grade (layer index). Accept up to 2, deliver by selling that
// grade before the deadline, earn a bonus on completion. Offers
// rotate on play time; nothing accrues offline. Balance: bonus pays
// 45-75% of the grade price per litre on top of the normal sale,
// target 1.0-2.4 tankfuls, so a contracted grade earns roughly
// +20-30% overall while active (scripts/pacing-sim.ts contract model)
// without replacing depth progression as the main income lever.
export interface Contract {
  id: string; station: string; grade: number; // LAYERS index
  litres: number; delivered: number; bonus: number;
  expiresAt: number; // save.playSec deadline
}
export interface ContractState {
  offers: Contract[]; active: Contract[];
  nextRefreshAt: number; seq: number; completed: number;
}
export const CONTRACT_STATIONS = [
  "Rothera Research Station", "Halley VI", "Concordia Station",
  "Syowa Station", "Vostok Station", "McMurdo Station",
];
export const CONTRACT_MAX_ACTIVE = 2;
export const CONTRACT_OFFER_COUNT = 3;
export const CONTRACT_REFRESH_SEC = 240;
export const CONTRACT_DEADLINE_SEC = 720;
export function emptyContracts(): ContractState {
  return { offers: [], active: [], nextRefreshAt: 0, seq: 0, completed: 0 };
}
export function makeContractOffer(
  seq: number, deepestGrade: number, tankMax: number, playSec: number,
  rand: () => number = Math.random,
): Contract {
  const stretch = rand() < 0.3 && deepestGrade < LAYERS.length - 1 ? 1 : 0;
  const dip = rand() < 0.25 && deepestGrade > 0 ? -1 : 0;
  const grade = Math.max(0, Math.min(LAYERS.length - 1, deepestGrade + stretch + dip));
  const litres = Math.max(30, Math.round((tankMax * (1 + rand() * 1.4)) / 10) * 10);
  const price = (LAYERS[grade] as Layer).pricePerLitre;
  const bonus = Math.round(litres * price * (0.45 + rand() * 0.3));
  return {
    id: "ct" + seq,
    station: CONTRACT_STATIONS[seq % CONTRACT_STATIONS.length] as string,
    grade, litres, delivered: 0, bonus,
    expiresAt: playSec + CONTRACT_DEADLINE_SEC,
  };
}
export function sanitizeContracts(raw: unknown): ContractState {
  const base = emptyContracts();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const clean = (v: unknown): Contract[] => {
    if (!Array.isArray(v)) return [];
    const out: Contract[] = [];
    for (const item of v.slice(0, 6)) {
      if (!item || typeof item !== "object") continue;
      const c = item as Record<string, unknown>;
      const grade = Math.floor(Number(c.grade));
      const litres = Number(c.litres);
      if (!(grade >= 0 && grade < LAYERS.length) || !(litres > 0)) continue;
      out.push({
        id: typeof c.id === "string" ? c.id.slice(0, 24) : "ct?",
        station: typeof c.station === "string" ? c.station.slice(0, 48) : "Research station",
        grade, litres: Math.min(litres, 1e6),
        delivered: Math.max(0, Math.min(Number(c.delivered) || 0, litres)),
        bonus: Math.max(0, Math.min(Number(c.bonus) || 0, 1e9)),
        expiresAt: Math.max(0, Number(c.expiresAt) || 0),
      });
    }
    return out;
  };
  return {
    offers: clean(r.offers).slice(0, CONTRACT_OFFER_COUNT),
    active: clean(r.active).slice(0, CONTRACT_MAX_ACTIVE),
    nextRefreshAt: Math.max(0, Number(r.nextRefreshAt) || 0),
    seq: Math.max(0, Math.floor(Number(r.seq) || 0)),
    completed: Math.max(0, Math.floor(Number(r.completed) || 0)),
  };
}

export interface PickupSave {
  kind: "specimen" | "relic" | "lore" | "cache" | "key";
  id: string; name: string; value: number;
  x: number; y: number; z: number;
}

export interface Save {
  v: 3;
  /** R4 smooth-field state (quantized RLE base64, see icefield.ts).
   *  Legacy R3 saves carry `melted` voxel cells instead and migrate. */
  fieldB64?: string;
  funding: number;
  tankUnits: number;
  tankValue: number;
  battery: number;
  charges: number;
  keys: number;
  crateOpened: boolean;
  toolTier: number;
  radiusLvl: number;
  batteryLvl: number;
  tankLvl: number;
  invLvl: number;
  liftLvl: number;
  lampLvl: number;
  labLvl: number;
  sonar: boolean;
  pipeline: boolean;
  heaters: number;
  melted: number[];
  inventory: { name: string; value: number; relicId?: string }[];
  pickups: PickupSave[];
  journal: string[];
  achievements: string[];
  cavernsFound: string[];
  cellsMelted: number; // cubic metres melted (legacy saves: block count = m3)
  deposits: number;
  earned: number;
  chargesUsed: number;
  playSec: number;
  expedition: number;
  ended: boolean;
  sound: boolean;
  volume: number;
  quality: "low" | "medium" | "high";
  deepestY: number;
  layersSeen: number[];
  lastSeen: number;
  /** BUILD R24 display/control/accessibility settings. */
  settings: GameSettings;
  /** BUILD R24 guided onboarding: -1 done/skipped, 0..5 current step. */
  onboardingStep: number;
  /** BUILD R25 tank composition: litres per depth grade (LAYERS). */
  tankGrades: number[];
  /** BUILD R25 buyer contracts. */
  contracts: ContractState;
}

export function freshSave(): Save {
  return {
    v: 3, funding: 0, tankUnits: 0, tankValue: 0,
    battery: BATTERY_LEVELS[0] as number, charges: 1, keys: 0, crateOpened: false,
    toolTier: 0, radiusLvl: 0, batteryLvl: 0, tankLvl: 0, invLvl: 0,
    liftLvl: 0, lampLvl: 0, labLvl: 0, sonar: false, pipeline: false, heaters: 0,
    melted: [], inventory: [], pickups: [], journal: [], achievements: [],
    cavernsFound: [], cellsMelted: 0, deposits: 0, earned: 0, chargesUsed: 0,
    playSec: 0, expedition: 0, ended: false, sound: true, volume: 0.9,
    quality: "medium", deepestY: -1, layersSeen: [0], lastSeen: Date.now(),
    settings: defaultSettings(), onboardingStep: 0,
    tankGrades: [0, 0, 0, 0, 0, 0, 0], contracts: emptyContracts(),
  };
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw) as Partial<Save>;
    const save = { ...freshSave(), ...parsed, v: 3 as const };
    save.settings = sanitizeSettings(parsed.settings);
    if (typeof save.onboardingStep !== "number" || !isFinite(save.onboardingStep)) {
      save.onboardingStep = save.cellsMelted > 0 || save.deposits > 0 ? -1 : 0;
    }
    save.onboardingStep = Math.max(-1, Math.min(5, Math.floor(save.onboardingStep)));
    // R18 balance lowered tank capacities; clamp carried water (and
    // its value, proportionally) and battery to the new level caps so
    // pre-R18 saves load cleanly. Funding and progress are untouched.
    // lastSeen is kept for diagnostics only: it grants nothing, there
    // are no offline earnings.
    const tankCap = TANK_LEVELS[Math.min(save.tankLvl, TANK_LEVELS.length - 1)] as number;
    if (save.tankUnits > tankCap) {
      save.tankValue *= tankCap / save.tankUnits;
      save.tankUnits = tankCap;
    }
    const batteryCap = BATTERY_LEVELS[Math.min(save.batteryLvl, BATTERY_LEVELS.length - 1)] as number;
    if (save.battery > batteryCap) save.battery = batteryCap;
    // BUILD R25: tank grade composition + contracts. Older saves have
    // no composition; assign carried water to the deepest layer seen
    // so contract delivery still counts it honestly.
    save.contracts = sanitizeContracts(parsed.contracts);
    const grades = Array.isArray(parsed.tankGrades) ? parsed.tankGrades : [];
    save.tankGrades = LAYERS.map((_, i) => {
      const v = Number(grades[i]);
      return isFinite(v) && v > 0 ? v : 0;
    });
    const gradeSum = save.tankGrades.reduce((a, b) => a + b, 0);
    if (save.tankUnits > 0 && gradeSum <= 0) {
      const deepest = Math.max(0, Math.min(LAYERS.length - 1,
        Math.max(...save.layersSeen, 0)));
      save.tankGrades[deepest] = save.tankUnits;
    } else if (gradeSum > 0 && Math.abs(gradeSum - save.tankUnits) > 0.01) {
      const k = save.tankUnits / gradeSum;
      save.tankGrades = save.tankGrades.map((v) => v * k);
    }
    return save;
  } catch {
    return freshSave();
  }
}

const SUFFIXES = ["", "K", "M", "B", "T"];
export function fmt(n: number): string {
  if (!isFinite(n)) return "0";
  const sign = n < 0 ? "-" : "";
  let v = Math.abs(n);
  let s = 0;
  while (v >= 10000 && s < SUFFIXES.length - 1) { v /= 1000; s++; }
  if (s === 0) return sign + Math.floor(v).toLocaleString("en-US");
  return sign + v.toFixed(v >= 100 ? 0 : 1) + (SUFFIXES[s] ?? "");
}
export const money = (n: number) => "$" + fmt(n);

export interface AchDef { id: string; name: string; desc: string }
export const ACHIEVEMENTS: AchDef[] = [
  { id: "a_deposit", name: "First Deposit", desc: "Sell meltwater or finds at the terminal." },
  { id: "a_100", name: "Getting Warm", desc: "Melt 100 cubic metres of ice." },
  { id: "a_cavern", name: "It Was Already Here", desc: "Break into a hidden cavern." },
  { id: "a_cavern_all", name: "Tunnel Rat", desc: "Find every hidden cavern." },
  { id: "a_relic", name: "Finders Keepers", desc: "Recover your first relic." },
  { id: "a_relic10", name: "Curator", desc: "Recover 10 relics." },
  { id: "a_crate", name: "Locked Crate", desc: "Open the station's locked crate with two keys." },
  { id: "a_deep", name: "Halfway Down", desc: "Reach the frozen forest layer." },
  { id: "a_heaters", name: "Heater Fleet", desc: "Buy 10 Drift Catcher deployments and upgrades." },
  { id: "a_orbital", name: "Death Ray (Friendly)", desc: "Buy the Orbital Mirrors." },
  { id: "a_wake", name: "Good Morning", desc: "Wake the Sleeper." },
  { id: "a_25", name: "Quarter Thawed", desc: "Melt 25% of the marked ice mass." },
];
