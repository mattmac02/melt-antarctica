// Deterministic pacing simulation for Melt Antarctica (BUILD R18).
// 1. First-session checks (tank fill, rim throw, blast, save roundtrip,
//    cavern pickup floors) carried from R16/R17.
// 2. Full-run agent sim: a guided player melts a shaft at the red X with
//    the real IceField brush, returns to sell when the tank fills or the
//    battery runs low, buys upgrades in a sensible order, detours into
//    caverns (keys, caches, locked crate), and wakes the Sleeper.
//    Reports time to each tool tier and earnings/min by stage.
//    Drift Catchers earn only while the game is open; there is NO
//    offline accrual (R18), so the sim is active / idle-while-open only.
import * as THREE from "three";
import { IceField, HARD_POSITIONS } from "../client/src/icefield";
import {
  TOOLS, RADIUS_LEVELS, RADIUS_COSTS, TANK_LEVELS, TANK_COSTS,
  BATTERY_LEVELS, BATTERY_COSTS, INV_LEVELS, INV_COSTS, LIFT_COSTS,
  LAMP_COSTS, LAB_COSTS, SONAR_COST, PIPELINE_COST, CHARGE_COST,
  HEATER_BASE_COST, HEATER_GROWTH, heaterRate, LAB_MULT, PIPELINE_RATE,
  BLAST_WATER_FRAC, batteryDrain, CAVERNS, FINDS, CAVERN_BRANCHES,
  LAYERS, layerOf, cellCenter, makeContractOffer,
} from "../client/src/data";

function run(toolTier: number, radiusLvl: number, tankLvl: number, seconds: number, x = 9, z = 0) {
  const field = new IceField();
  const dps = TOOLS[toolTier]?.dps ?? 16;
  const radius = RADIUS_LEVELS[radiusLvl] ?? 0.85;
  const tankMax = TANK_LEVELS[tankLvl] ?? 40;
  const dt = 1 / 30;
  let litres = 0, value = 0, volume = 0, t = 0, fillT = -1;
  const normal = new THREE.Vector3(0, 1, 0);
  while (t < seconds) {
    const sy = field.surfaceY(x, z);
    const centre = new THREE.Vector3(x, sy, z);
    const r = field.brush(centre, radius, dps * 0.5 * dt, toolTier, dt, false, normal);
    const space = Math.max(0, tankMax - litres);
    const got = Math.min(space, r.litres);
    if (r.litres > 0) value += r.value * (got / r.litres);
    litres += got;
    volume += r.volume;
    t += dt;
    if (litres >= tankMax - 0.01 && fillT < 0) { fillT = t; break; }
  }
  return { tool: TOOLS[toolTier]?.name, dps, radius, tankMax, seconds: +t.toFixed(1), fillT: fillT < 0 ? null : +fillT.toFixed(1), litres: +litres.toFixed(1), value: +value.toFixed(1), volume: +volume.toFixed(2), depth: +(-field.surfaceY(x, z)).toFixed(2) };
}

console.log("battery0", BATTERY_LEVELS[0]);
console.log("new player, hair dryer, tank40:", run(0, 0, 0, 35));
console.log("propane, tank90:", run(1, 0, 1, 55));
console.log("propane+radius1, tank90:", run(1, 1, 1, 55));
console.log("lamps+radius2, tank180:", run(2, 2, 2, 85));

// Thrown charge from the pit rim: mirror engine physics (10.5 m/s along
// look, +1.6 up, gravity 16) from eye height at the south rim of a
// 7 m shaft, pitched down at the floor.
{
  const field = new IceField();
  for (let y = -0.5; y >= -7; y -= 0.7) {
    for (let n = 0; n < 6; n++) field.brush(new THREE.Vector3(9, y, 0), 2.6, 9000, 3, 0, true);
  }
  const pitch = -0.9;
  const look = new THREE.Vector3(0, Math.sin(pitch), -Math.cos(pitch));
  const pos = new THREE.Vector3(9.28, 1.62 - 0.14, 3.6).addScaledVector(look, 0.35);
  const vel = look.clone().multiplyScalar(10.5).add(new THREE.Vector3(0, 1.6, 0));
  let t = 0, impact: THREE.Vector3 | null = null;
  while (t < 4) {
    vel.y -= 16 / 240;
    pos.addScaledVector(vel, 1 / 240);
    t += 1 / 240;
    const inZone = pos.x > 1 && pos.x < 17 && pos.z > -8 && pos.z < 8;
    if (inZone ? field.sample(pos.x, pos.y, pos.z) > -0.04 : pos.y <= 0.1) { impact = pos.clone(); break; }
  }
  console.log("rim throw impact:", impact ? { x: +impact.x.toFixed(2), y: +impact.y.toFixed(2), z: +impact.z.toFixed(2), t: +t.toFixed(2) } : null);
  if (impact) {
    const r = field.brush(impact, 2.3, 9000, 0, 0, true);
    console.log("rim blast:", { volume: +r.volume.toFixed(2), litres: +r.litres.toFixed(0), value: +r.value.toFixed(0) });
  }
}

// Blast vs basalt inclusion: hair dryer cannot melt it, charge can.
{
  const field = new IceField();
  const hard = HARD_POSITIONS.find((p) => p.y < -6 && p.y > -12) ?? HARD_POSITIONS[0];
  if (hard) {
    const dry = field.brush(hard.clone(), 0.85, 16 * 0.5 * 5, 0, 5, false, new THREE.Vector3(0, 1, 0));
    const blast = field.brush(hard.clone(), 2.3, 9000, 0, 0, true);
    console.log("basalt at", { x: hard.x, y: hard.y, z: hard.z },
      "dryer5s hardHit:", dry.hardHit,
      "blast volume:", +blast.volume.toFixed(2), "blast value:", +blast.value.toFixed(0));
  }
}

// Save roundtrip: encode a melted field, decode into a fresh one.
{
  const a = new IceField();
  for (let y = -0.5; y >= -5; y -= 0.7) a.brush(new THREE.Vector3(9, y, 0), 2.2, 9000, 3, 0, true);
  const encoded = a.encode();
  const b = new IceField();
  const ok = b.decode(encoded);
  const probes: [number, number, number][] = [[9, -2, 0], [9, -5, 0], [5, -1, 3], [12, -8, -2]];
  const diffs = probes.map(([x, y, z]) => Math.abs(a.sample(x, y, z) - b.sample(x, y, z)));
  console.log("save roundtrip:", { ok, encodedKB: +(encoded.length / 1024).toFixed(1), maxSampleDiff: +Math.max(...diffs).toFixed(3) });
}

// Cavern pickups rest on the floor with air above (collect check).
{
  const field = new IceField();
  for (const cav of CAVERNS) {
    const c = cellCenter(cav.cx, cav.cy, cav.cz);
    const spots: [string, number, number][] = [["lore", 0, 0], ["cache", 1.2, 0.8], ["key", -1.2, -0.8]];
    const out = spots.map(([kind, dx, dz]) => {
      const y = field.floorY(c.x + dx, c.z + dz, c.y) + 0.04;
      return `${kind} y=${y.toFixed(1)} airAbove=${field.sample(c.x + dx, y + 0.18, c.z + dz).toFixed(2)}`;
    });
    console.log(cav.id, "centre y", c.y.toFixed(1), out.join(" · "));
  }
}

// ---------------------------------------------------------------------
// Full-run agent sim (R18 balance). Guided player, real brush, tank /
// battery trips, cavern detours, key + crate chain, seal, Sleeper.
// ---------------------------------------------------------------------
interface StageMark { label: string; t: number; earned: number; depth: number }
function fullRun() {
  const field = new IceField();
  const dt = 0.5; // coarse step; brush slump dt stays 0.1
  const normal = new THREE.Vector3(0, 1, 0);
  const s = {
    t: 0, funding: 0, earned: 0, tier: 0, radiusLvl: 0, tankLvl: 0,
    batteryLvl: 0, invLvl: 0, liftLvl: 0, lampLvl: 0, labLvl: 0,
    sonar: false, pipeline: false, heaters: 0, charges: 1, keys: 0,
    crateOpened: false, trips: 0, meltSec: 0, overheadSec: 0,
    volume: 0, depth: 0,
  };
  const labMult = () => Math.pow(LAB_MULT, s.labLvl);
  const tankMax = () => TANK_LEVELS[s.tankLvl] as number;
  const batteryMax = () => BATTERY_LEVELS[s.batteryLvl] as number;
  const invMax = () => INV_LEVELS[s.invLvl] as number;
  const marks: StageMark[] = [{ label: "Hair Dryer (start)", t: 0, earned: 0, depth: 0 }];
  const log: string[] = [];
  const cavernsDone = new Set<string>();
  const findsDone = new Set<string>();
  let pendingFindValue = 0;

  const advance = (sec: number, why: string) => {
    // idle-while-open Drift Catcher income during any elapsed time
    const gain = s.heaters * heaterRate(s.tier) * sec;
    s.funding += gain; s.earned += gain;
    s.t += sec; s.overheadSec += sec;
    void why;
  };

  // sensible purchase order for a guided player
  const plan = [
    "tank", "radius", "tool", "tank", "radius", "battery", "tool",
    "tank", "lamp", "radius", "tool", "lift", "heater", "tank",
    "battery", "lab", "tool", "radius", "inv", "heater", "sonar",
    "tank", "tool", "pipeline", "lab", "radius", "battery", "tool",
    "tank", "lab", "heater", "heater", "inv", "lift", "lamp",
    "heater", "heater", "heater", "heater",
  ];
  let planIdx = 0;
  const costOf = (id: string): number | null => {
    switch (id) {
      case "tool": return TOOLS[s.tier + 1]?.cost ?? null;
      case "radius": return RADIUS_COSTS[s.radiusLvl] ?? null;
      case "tank": return TANK_COSTS[s.tankLvl] ?? null;
      case "battery": return BATTERY_COSTS[s.batteryLvl] ?? null;
      case "inv": return INV_COSTS[s.invLvl] ?? null;
      case "lift": return LIFT_COSTS[s.liftLvl] ?? null;
      case "lamp": return LAMP_COSTS[s.lampLvl] ?? null;
      case "lab": return LAB_COSTS[s.labLvl] ?? null;
      case "sonar": return s.sonar ? null : SONAR_COST;
      case "pipeline": return s.pipeline ? null : PIPELINE_COST;
      case "heater": return Math.ceil(HEATER_BASE_COST * Math.pow(HEATER_GROWTH, s.heaters));
      default: return null;
    }
  };
  const applyBuy = (id: string) => {
    switch (id) {
      case "tool": s.tier++; marks.push({ label: TOOLS[s.tier]?.name ?? "tool", t: s.t, earned: s.earned, depth: s.depth }); break;
      case "radius": s.radiusLvl++; break;
      case "tank": s.tankLvl++; break;
      case "battery": s.batteryLvl++; break;
      case "inv": s.invLvl++; break;
      case "lift": s.liftLvl++; break;
      case "lamp": s.lampLvl++; break;
      case "lab": s.labLvl++; break;
      case "sonar": s.sonar = true; break;
      case "pipeline": s.pipeline = true; break;
      case "heater": s.heaters++; break;
    }
    log.push(`${(s.t / 60).toFixed(1)}m buy ${id} (tier ${s.tier} r${s.radiusLvl} tank${s.tankLvl} heat${s.heaters}) depth ${s.depth.toFixed(1)} $${Math.round(s.funding)}`);
  };
  const shop = () => {
    // restock a charge if out (blast tool for basalt / seal)
    if (s.charges < 1 && s.funding >= CHARGE_COST) { s.funding -= CHARGE_COST; s.charges++; }
    while (planIdx < plan.length) {
      const id = plan[planIdx] as string;
      const cost = costOf(id);
      if (cost === null) { planIdx++; continue; }
      if (s.funding < cost) break;
      s.funding -= cost;
      applyBuy(id);
      planIdx++;
    }
  };

  let ended = false;
  while (s.t < 3 * 3600 && !ended) {
    // --- dive: drop in, position, melt until tank full / battery low
    advance(6 + s.depth * 0.22, "descend/position");
    let tank = 0, tankValue = 0, battery = batteryMax();
    let specimenAcc = 0, specimenValue = 0, specimens = 0;
    let sealBlasted = false;
    let diveMelt = 0;
    while (true) {
      // player sweeps the aim around the shaft floor (avoids camping
      // on a basalt inclusion at the exact centre)
      const ang = s.t * 0.35;
      const ax = 9 + Math.cos(ang) * 0.9, az = Math.sin(ang) * 0.9;
      const sy = field.surfaceY(ax, az);
      s.depth = Math.max(-field.surfaceY(9, 0), -sy);
      if (diveMelt > 300) break; // even with a pipeline, come up sometimes
      if (s.depth >= 37.2) { ended = true; break; }
      if (tank >= tankMax() - 0.01 || battery <= 1.5) break;
      // thermal charge through the seal once it is exposed
      if (s.depth >= 33.4 && s.charges > 0 && !sealBlasted) { // R24 seal raised with bigger chamber
        sealBlasted = true;
        s.charges--;
        const hit = new THREE.Vector3(9, field.surfaceY(9, 0) + 0.1, 0);
        const r = field.brush(hit, 2.3, 9000, s.tier, 0, true);
        s.volume += r.volume;
        const got = Math.min(tankMax() - tank, r.litres * BLAST_WATER_FRAC); // blast steam loss
        if (r.litres > 0) tankValue += r.value * BLAST_WATER_FRAC * (got / (r.litres * BLAST_WATER_FRAC || 1));
        tank += got;
        advance(4, "throw charge at seal");
        log.push(`${(s.t / 60).toFixed(1)}m charge blast at seal depth ${s.depth.toFixed(1)} vol ${r.volume.toFixed(1)}`);
        continue;
      }
      const radius = RADIUS_LEVELS[s.radiusLvl] as number;
      const r = field.brush(new THREE.Vector3(ax, sy, az), radius,
        (TOOLS[s.tier]?.dps ?? 16) * 0.5 * dt, s.tier, 0.1, false, normal);
      s.t += dt; s.meltSec += dt; diveMelt += dt;
      battery -= dt * batteryDrain(s.tier);
      const heaterGain = s.heaters * heaterRate(s.tier) * dt;
      s.funding += heaterGain; s.earned += heaterGain;
      s.volume += r.volume;
      const got = Math.min(tankMax() - tank, r.litres);
      if (r.litres > 0) tankValue += r.value * (got / r.litres);
      tank += got;
      // specimens wash out; pouch caps what is carried per dive
      const layer = layerOf(Math.max(0, Math.min(41, Math.floor(s.depth))));
      specimenAcc += r.volume * layer.specimenChance;
      while (specimenAcc >= 1 && specimens < invMax()) {
        specimenAcc -= 1; specimens++;
        specimenValue += layer.specimen * 1.1; // mean of 0.7..1.5 roll
      }
      // pipeline auto-sells while melting (PIPELINE_RATE L/s, R18)
      if (s.pipeline && tank > 0) {
        const sell = Math.min(tank, PIPELINE_RATE * dt);
        const frac = sell / tank;
        const val = tankValue * frac * labMult();
        s.funding += val; s.earned += val;
        tankValue -= tankValue * frac; tank -= sell;
        battery = Math.min(batteryMax(), battery + 2.2 * dt);
      }
    }
    if (ended) break;
    // --- cavern detours + relics at the depth reached
    for (const cav of CAVERNS) {
      if (cav.id === "c8" || cavernsDone.has(cav.id)) continue;
      if (s.depth >= cav.cy - 2) {
        cavernsDone.add(cav.id);
        advance(70, "cavern detour " + cav.id);
        if (cav.key) { s.keys++; log.push(`${(s.t / 60).toFixed(1)}m brass key from ${cav.id} (${s.keys}/2)`); }
        if (cav.cache) {
          s.funding += cav.cache.funding; s.earned += cav.cache.funding;
          s.charges += cav.cache.charges;
          log.push(`${(s.t / 60).toFixed(1)}m cache ${cav.id} +$${cav.cache.funding}`);
        }
        if (cav.bonus) { // BUILD R24 guaranteed cavern relic, sold at terminal
          pendingFindValue += cav.bonus.value;
          log.push(`${(s.t / 60).toFixed(1)}m bonus ${cav.id} ${cav.bonus.name} $${cav.bonus.value}`);
        }
        // BUILD R26 branch tunnel: ~30 s walk to the alcove and back
        // for the payoff relic (c8's Dreaming Alcove is post-ending
        // optional and excluded with the rest of c8 in this sim)
        const branch = CAVERN_BRANCHES.find((b) => b.cavId === cav.id);
        if (branch) {
          advance(30, "branch detour " + branch.name);
          pendingFindValue += branch.payoff.value;
          log.push(`${(s.t / 60).toFixed(1)}m branch ${cav.id} ${branch.name} ${branch.payoff.name} $${branch.payoff.value}`);
        }
      }
    }
    for (const f of FINDS) {
      if (!findsDone.has(f.id) && s.depth >= f.y) {
        findsDone.add(f.id);
        pendingFindValue += f.value;
      }
    }
    // --- recall, sell, shop
    advance(13, "recall/walk/sell/shop");
    const sale = (tankValue + specimenValue + pendingFindValue) * labMult();
    s.funding += sale; s.earned += sale;
    pendingFindValue = 0;
    s.trips++;
    if (!s.crateOpened && s.keys >= 2) {
      s.crateOpened = true; s.keys -= 2;
      s.funding += 5000; s.earned += 5000; s.charges += 3;
      log.push(`${(s.t / 60).toFixed(1)}m locked crate opened +$5000 +3 charges`);
    }
    shop();
  }
  marks.push({ label: "Sleeper wakes (ending)", t: s.t, earned: s.earned, depth: s.depth });
  console.log("\n=== FULL RUN (guided player, no offline earnings) ===");
  console.log(log.join("\n"));
  console.log("\nstage table: tool | bought at | depth | earnings/min in stage | heater $/min at stage end");
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i] as StageMark;
    const prev = marks[i - 1];
    const rate = prev && m.t > prev.t ? ((m.earned - prev.earned) / ((m.t - prev.t) / 60)) : 0;
    console.log(`${m.label} | ${(m.t / 60).toFixed(1)} min | depth ${m.depth.toFixed(1)} m | ${prev ? "$" + Math.round(rate) + "/min" : "-"} | heaters $${Math.round(s.heaters * heaterRate(Math.min(i, 6)) * 60)}/min (final count)`);
  }
  console.log("totals:", {
    minutes: +(s.t / 60).toFixed(1), trips: s.trips,
    meltMin: +(s.meltSec / 60).toFixed(1), overheadMin: +(s.overheadSec / 60).toFixed(1),
    earned: Math.round(s.earned), fundingLeft: Math.round(s.funding),
    volumeM3: Math.round(s.volume), heaters: s.heaters,
    caverns: cavernsDone.size, relics: findsDone.size, crate: s.crateOpened,
  });
  // heater-only idle-while-open income by stage (one purchase, and a
  // plausible fleet) vs the active stage rates above
  console.log("\nheater $/min per purchase by tool tier:",
    TOOLS.map((t, i) => `${t.name} $${Math.round(heaterRate(i) * 60)}`).join(" · "));
  console.log("offline earnings: $0 (removed in R18; catchers earn only while open)");
  return s;
}
fullRun();

// --------------------------------------------------------------------
// BUILD R25 buyer-contract earnings model. Deterministic offers via
// the real makeContractOffer; a contracted player keeps 2 active,
// delivers the grade they are already melting, completes ~80% before
// the 12-min deadline (rest expire, no penalty). Reports bonus as a
// share of stage water income so contracts matter without dominating.
// --------------------------------------------------------------------
{
  let seed = 20261228;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const stages = [
    { label: "Hair Dryer", grade: 0, tank: 40, waterPerMin: 90 },
    { label: "Propane Torch", grade: 1, tank: 70, waterPerMin: 150 },
    { label: "Heat Lamps", grade: 2, tank: 120, waterPerMin: 420 },
    { label: "Geothermal Tap", grade: 3, tank: 210, waterPerMin: 850 },
    { label: "Volcano Vent", grade: 4, tank: 370, waterPerMin: 2400 },
    { label: "Orbital Mirrors", grade: 5, tank: 650, waterPerMin: 2600 },
    { label: "Captured Star", grade: 6, tank: 1150, waterPerMin: 3200 },
  ];
  console.log("\n=== CONTRACTS (R25 model) ===");
  for (const st of stages) {
    let bonus = 0, litres = 0, n = 0;
    for (let i = 0; i < 400; i++) {
      const c = makeContractOffer(i, st.grade, st.tank, 0, rand);
      // only grade-matched contracts get completed; stretch/dip offers
      // are skipped or expire, modelled as 55% completion overall
      if (rand() < 0.55) { bonus += c.bonus; litres += c.litres; n++; }
    }
    const avgBonus = bonus / 400, avgLitres = litres / 400;
    // one completion roughly every 6 min with 2 active slots
    const bonusPerMin = avgBonus / 6;
    console.log(`${st.label} grade ${st.grade} (${LAYERS[st.grade]?.name}) tank ${st.tank}L: ` +
      `avg completed bonus $${Math.round(avgBonus)} for ${Math.round(avgLitres)}L, ` +
      `~$${Math.round(bonusPerMin)}/min = ${Math.round((bonusPerMin / st.waterPerMin) * 100)}% uplift on water income`);
  }
}
