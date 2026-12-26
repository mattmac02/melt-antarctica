// Shared game data for Melt Antarctica (first-person edition).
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
export const LAYERS: Layer[] = [
  { name: "Surface Snow", from: 0, to: 4, hp: 10, units: 2, pricePerLitre: 1, tint: "#ffffff", specimen: 8, specimenChance: 0.05, banner: "Surface snow. One hair dryer against a continent." },
  { name: "Blue Ice", from: 5, to: 10, hp: 30, units: 5, pricePerLitre: 1.6, tint: "#cfeafb", specimen: 22, specimenChance: 0.06, banner: "Blue ice. Dense, old, and strangely warm in seams." },
  { name: "Ancient Ice", from: 11, to: 16, hp: 75, units: 12, pricePerLitre: 2.6, tint: "#a8d8f2", specimen: 55, specimenChance: 0.07, banner: "Ancient ice. Air from before there were people to breathe it." },
  { name: "Subglacial Lake", from: 17, to: 21, hp: 150, units: 25, pricePerLitre: 4.2, tint: "#7dbfe6", specimen: 130, specimenChance: 0.08, banner: "The subglacial lake layer. Liquid water, sealed away for millennia." },
  { name: "Frozen Forest", from: 22, to: 27, hp: 300, units: 50, pricePerLitre: 7, tint: "#5ea6d4", specimen: 300, specimenChance: 0.09, banner: "A frozen forest. Trees that grew under a warmer sky." },
  { name: "Buried Ruins", from: 28, to: 34, hp: 580, units: 100, pricePerLitre: 12, tint: "#4789bc", specimen: 700, specimenChance: 0.1, banner: "Buried ruins. Somebody built down here. Somebody left in a hurry." },
  { name: "Bedrock Chamber", from: 35, to: 41, hp: 1050, units: 200, pricePerLitre: 20, tint: "#356f9e", specimen: 1600, specimenChance: 0.12, banner: "Bedrock. And something breathing, very slowly." },
];
export function layerOf(y: number): Layer {
  for (const l of LAYERS) if (y >= l.from && y <= l.to) return l;
  return LAYERS[LAYERS.length - 1] as Layer;
}
export const depthMeters = (y: number) => Math.round(((y + 1) / NY) * TOTAL_DEPTH_M);

export const TOOLS = [
  { name: "Hair Dryer", dps: 16, cost: 0, desc: "Borrowed from the station bathroom. It believes in you." },
  { name: "Propane Torch", dps: 44, cost: 130, desc: "A proper propane torch. The ice notices." },
  { name: "Industrial Heat Lamps", dps: 115, cost: 650, desc: "A wall of lamps at the station, focused through your tool." },
  { name: "Geothermal Tap", dps: 290, cost: 2600, desc: "Earth's own heat, piped up. Melts basalt inclusions slowly." },
  { name: "Volcano Vent", dps: 740, cost: 10500, desc: "You drilled into something angry. It works great." },
  { name: "Orbital Mirrors", dps: 1900, cost: 38000, desc: "Sunlight, focused to a point, from space." },
  { name: "Captured Star", dps: 4800, cost: 90000, desc: "A small sun in a very sturdy jar. Do not shake." },
];

export const RADIUS_LEVELS = [0.85, 1.2, 1.6, 2.05, 2.55, 3.1];
export const RADIUS_COSTS = [45, 220, 700, 2000, 5500];
export const BATTERY_LEVELS = [35, 55, 85, 130, 200, 300];
export const BATTERY_COSTS = [40, 180, 550, 1500, 4000];
export const TANK_LEVELS = [40, 90, 200, 450, 1000, 2400, 6000];
export const TANK_COSTS = [35, 160, 500, 1400, 3800, 10000];
export const INV_LEVELS = [6, 10, 16, 24, 36, 54];
export const INV_COSTS = [50, 200, 600, 1700, 4500];
export const LIFT_LEVELS = [0, 3.6, 6.2]; // upward speed m/s, 0 = none
export const LIFT_COSTS = [900, 4200];
export const LAMP_LEVELS = [0, 8, 16, 28]; // point-light intensity (R17: 55 blew out cavern walls at close range)
export const LAMP_COSTS = [250, 1100, 3600];
export const LAB_COSTS = [350, 1400, 5000];
export const SONAR_COST = 600;
export const PIPELINE_COST = 3500;
export const CHARGE_COST = 80;
export const HEATER_BASE_COST = 250;
export const HEATER_GROWTH = 1.55;
export const heaterRate = (toolTier: number) => 2.2 + toolTier * 2.6; // $/s per purchase
// BUILD R15: the saved `heaters` count is still the total number of
// Drift Catcher purchases (so cost, rate, offline earnings and old
// saves are unchanged), but there are only four physical units.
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
  { id: "f1", name: "1930s Weather Log", x: 4, y: 3, z: 5, value: 60, text: "Every page says the same thing: cold. The last page just says: warmer below." },
  { id: "f2", name: "Blue Ice Core", x: 11, y: 8, z: 9, value: 120, text: "A perfect cylinder of blue ice. It hums faintly when the lamps are on." },
  { id: "f3", name: "Ancient Air Bubbles", x: 3, y: 13, z: 11, value: 250, text: "Air sealed away 800,000 years ago. The lab wants it. The lab pays well." },
  { id: "f4", name: "Mammoth Tusk Fragment", x: 12, y: 14, z: 4, value: 400, text: "Mammoths never lived in Antarctica. Nobody at the station will discuss this." },
  { id: "f5", name: "Lake Microbe Colony", x: 8, y: 19, z: 8, value: 700, text: "Alive, thriving, and completely unbothered by the last ice age." },
  { id: "f6", name: "Petrified Pine Cone", x: 5, y: 24, z: 6, value: 1000, text: "From a forest that grew where the pole is now. It is warm to the touch." },
  { id: "f7", name: "Forest Amber", x: 11, y: 25, z: 11, value: 1500, text: "Something small with too many legs is preserved inside. It looks asleep, not dead." },
  { id: "f8", name: "Carved Stone Tablet", x: 4, y: 30, z: 10, value: 2200, text: "The carving shows a sun, a tunnel, and an eye. In that order, repeatedly." },
  { id: "f9", name: "Bronze Astrolabe", x: 12, y: 31, z: 5, value: 3200, text: "It points down. Astrolabes are not supposed to point down." },
  { id: "f10", name: "Obsidian Idol", x: 8, y: 27, z: 12, value: 4500, text: "A squat figure with closed eyes. The eyes were carved closed on purpose." },
  { id: "f11", name: "Heartbeat Crystal", x: 5, y: 37, z: 7, value: 6500, text: "It pulses once every eleven seconds. So does something else down here." },
  { id: "f12", name: "The Sleeper's Scale", x: 11, y: 38, z: 9, value: 9000, text: "Shed long ago, still warm. Whatever it came off is very large." },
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
}
export const CAVERNS: Cavern[] = [
  { id: "c1", cx: 4, cy: 7, cz: 4, rx: 2.2, ry: 1.6, rz: 2.2, loreId: "l1" },
  { id: "c2", cx: 12, cy: 12, cz: 12, rx: 2.6, ry: 1.8, rz: 2.6, loreId: "l2", key: true },
  { id: "c3", cx: 7, cy: 19, cz: 5, rx: 3.2, ry: 2.0, rz: 3.0, loreId: "l3" },
  { id: "c4", cx: 12, cy: 20, cz: 11, rx: 2.4, ry: 1.7, rz: 2.4, loreId: "l4", cache: { funding: 800, charges: 1, label: "Supply cache: +$800 and +1 thermal charge." } },
  { id: "c5", cx: 5, cy: 25, cz: 11, rx: 3.0, ry: 2.0, rz: 2.8, loreId: "l5", key: true },
  { id: "c6", cx: 10, cy: 30, cz: 6, rx: 3.0, ry: 2.0, rz: 3.0, loreId: "l6" },
  { id: "c7", cx: 6, cy: 33, cz: 12, rx: 2.4, ry: 1.8, rz: 2.4, loreId: "l7", cache: { funding: 4000, charges: 2, label: "Sealed vault: +$4,000 and +2 thermal charges." } },
  { id: "c8", cx: 8, cy: 38, cz: 8, rx: 4.6, ry: 2.6, rz: 4.6, loreId: "l8" }, // Sleeper chamber
];
export const FINAL_CAVERN = CAVERNS[CAVERNS.length - 1] as Cavern;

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
  if (kind === "seal") return 2600;
  if (kind === "find") return base * 1.4;
  return base;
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
  };
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw) as Partial<Save>;
    return { ...freshSave(), ...parsed, v: 3 };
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
