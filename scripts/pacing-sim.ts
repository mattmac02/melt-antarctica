// Deterministic pacing simulation for BUILD R16.
// Simulates a new player holding the Hair Dryer on the surface at the
// red X, following the surface down, until the 40 L tank fills or the
// 35 s battery runs out. Then repeats for later tools/radii.
import * as THREE from "three";
import { IceField, HARD_POSITIONS } from "../client/src/icefield";
import { TOOLS, RADIUS_LEVELS, TANK_LEVELS, BATTERY_LEVELS, heaterRate, CAVERNS, cellCenter } from "../client/src/data";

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
console.log("new player 60s (battery ignored):", run(0, 0, 0, 60));
console.log("propane, tank90:", run(1, 0, 1, 55));
console.log("propane+radius1, tank90:", run(1, 1, 1, 55));
console.log("lamps+radius2, tank200:", run(2, 2, 2, 85));

// Thrown charge from the pit rim: mirror engine physics (12.5 m/s along
// look, +2.1 up, gravity 16) from eye height at the south rim of a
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
    const before = field.sample(9, -7.4, 0);
    const r = field.brush(impact, 2.3, 9000, 0, 0, true);
    console.log("rim blast:", { volume: +r.volume.toFixed(2), litres: +r.litres.toFixed(0), value: +r.value.toFixed(0), floorSampleBefore: +before.toFixed(2), floorSampleAfter: +field.sample(9, -7.4, 0).toFixed(2) });
  }
}

// Blast vs basalt inclusion: hair dryer cannot melt it, charge can.
{
  const field = new IceField();
  const hard = HARD_POSITIONS.find((p) => p.y < -6 && p.y > -12) ?? HARD_POSITIONS[0];
  if (hard) {
    const dry = field.brush(hard.clone(), 0.85, 16 * 0.5 * 5, 0, 5, false, new THREE.Vector3(0, 1, 0));
    const sampleAfterDryer = field.sample(hard.x, hard.y, hard.z);
    const blast = field.brush(hard.clone(), 2.3, 9000, 0, 0, true);
    console.log("basalt at", { x: hard.x, y: hard.y, z: hard.z },
      "dryer5s hardHit:", dry.hardHit, "sample:", +sampleAfterDryer.toFixed(2),
      "blast volume:", +blast.volume.toFixed(2), "sampleAfterBlast:", +field.sample(hard.x, hard.y, hard.z).toFixed(2));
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

// Offline Drift Catcher earnings: half rate, 8 h cap.
for (const [heaters, tier, hours] of [[1, 0, 8], [4, 1, 8], [8, 3, 2]] as const) {
  const gain = heaters * heaterRate(tier) * Math.min(hours * 3600, 8 * 3600) * 0.5;
  console.log(`offline ${heaters} purchases tier${tier} ${hours}h: $${gain.toFixed(0)}`);
}
