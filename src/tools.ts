// Hero tool viewmodels for Melt Antarctica, BUILD R6.
// Tool-only first-person props in the PowerWash / Digging A Hole tradition:
// no hands, the tool is the star and each tier swap is the progression.
// Every tier is fitted geometry (lathe profiles, rounded boxes, tubes,
// torus rings, faceted rock) dressed in the sourced CC0 PBR sets passed in
// from scene.ts, plus canvas-drawn brand plates, warning decals, gauges and
// screens. No sphere/capsule/cone blob construction anywhere.
//
// Local space: grip near origin, business end toward -Z, +Y up, the side
// facing the camera is +X. Scene poses the group lower-right, angled in.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import dryerModelUrl from "./assets/models/tool_hair_dryer.gltf";
import torchModelUrl from "./assets/models/tool_propane_torch.gltf";
import floodModelUrl from "./assets/models/tool_flood_lights.gltf";
import blowtorchModelUrl from "./assets/models/tool_brass_blowtorch.gltf";
import rockModelUrl from "./assets/models/tool_moon_rock.gltf";
import lightningModelUrl from "./assets/models/tool_lightning_gun.gltf";
import rayGunModelUrl from "./assets/models/tool_ray_gun.gltf";

export type PbrSet = { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture };

export interface ToolAnim {
  needle?: THREE.Object3D;
  fan?: THREE.Object3D;
  rings: THREE.Object3D[];
  core?: THREE.Object3D;
  dish?: THREE.Object3D;
  holo?: THREE.Object3D;
  cord?: THREE.Object3D;
  glow: THREE.Sprite;
  emissives: THREE.MeshStandardMaterial[];
  nozzle: THREE.Object3D; // beam / steam origin marker
}

export interface BuiltTool { group: THREE.Group; anim: ToolAnim }

interface Kit {
  painted: PbrSet;
  blue: PbrSet;
  corr: PbrSet;
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
}

const worn = (p: PbrSet) => ({
  ...(p.normalMap ? { normalMap: p.normalMap } : {}),
  ...(p.roughnessMap ? { roughnessMap: p.roughnessMap } : {}),
});

function plastic(kit: Kit, color: number, rough = 0.46): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    ...worn(kit.painted), color, roughness: rough, metalness: 0.12,
    envMapIntensity: 1.05, normalScale: new THREE.Vector2(0.35, 0.35),
  });
}
function rubber(kit: Kit, color = 0x232120): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    ...worn(kit.painted), color, roughness: 0.88, metalness: 0.02,
    envMapIntensity: 0.5, normalScale: new THREE.Vector2(0.6, 0.6),
  });
}
function metal(color: number, rough = 0.34, metalness = 0.88): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness, envMapIntensity: 1.25 });
}
function emissiveMat(color: number, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x1a0f08, emissive: new THREE.Color(color), emissiveIntensity: intensity,
    roughness: 0.5, metalness: 0,
  });
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}
const box = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, r);
const cylZ = (r1: number, r2: number, len: number, seg = 24) => {
  const g = new THREE.CylinderGeometry(r1, r2, len, seg);
  g.rotateX(Math.PI / 2);
  return g;
};
const cylY = (r1: number, r2: number, len: number, seg = 24) => new THREE.CylinderGeometry(r1, r2, len, seg);
function latheZ(profile: [number, number][], seg = 32): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(-Math.PI / 2); // profile +Y becomes -Z (toward nozzle)
  return g;
}
function tube(points: [number, number, number][], radius: number, mat: THREE.Material, seg = 24): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 9), mat);
}
function screw(kit: Kit, x: number, y: number, z: number, r = 0.011): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(mesh(cylZ(r, r, 0.008, 14), kit.steel));
  const slot = mesh(new THREE.BoxGeometry(r * 1.5, r * 0.34, 0.004), rubber(kit, 0x141210), 0, 0, -0.004);
  g.add(slot);
  const slot2 = slot.clone();
  slot2.rotation.z = Math.PI / 2;
  g.add(slot2);
  g.rotation.y = Math.PI / 2; // face +X (camera side)
  return g;
}
function vents(kit: Kit, x: number, y: number, z: number, n: number, len: number, dy = 0.024): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    g.add(mesh(box(0.012, 0.013, len, 0.005), rubber(kit, 0x1c1a18), x, y - i * dy, z, 0, 0, -0.18));
  }
  return g;
}
/** Frost creep: flat faceted shards clustered on cold edges near the nozzle. */
function frost(x: number, y: number, z: number, spread: number, n: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xeaf6ff, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.7,
  });
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const shard = mesh(new THREE.TetrahedronGeometry(0.012 + rand() * 0.02), mat,
      x + (rand() - 0.5) * spread, y + (rand() - 0.5) * spread * 0.8, z + (rand() - 0.5) * spread * 0.6,
      rand() * 3, rand() * 3, rand() * 3);
    shard.scale.y = 0.35;
    g.add(shard);
  }
  return g;
}
function labelTexture(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 512, h = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function brandPlate(title: string, sub: string, bg: string, fg: string, accent: string): THREE.Mesh {
  const tex = labelTexture((c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = accent; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = fg; c.textAlign = "center";
    c.font = "800 64px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText(title, w / 2, h / 2 - 2);
    c.fillStyle = accent;
    c.font = "700 40px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText(sub, w / 2, h / 2 + 58);
    // scuffs
    c.fillStyle = "rgba(255,255,255,0.14)";
    for (let i = 0; i < 22; i++) c.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 70, 2.5);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.105),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.8 }));
}
function warningPlate(text: string): THREE.Mesh {
  const tex = labelTexture((c, w, h) => {
    c.fillStyle = "#f5b921"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#191510"; c.lineWidth = 14; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = "#191510";
    c.beginPath();
    c.moveTo(86, 34); c.lineTo(150, 150); c.lineTo(22, 150); c.closePath(); c.fill();
    c.fillStyle = "#f5b921";
    c.font = "800 84px 'Barlow Condensed', system-ui, sans-serif"; c.textAlign = "center";
    c.fillText("!", 86, 138);
    c.fillStyle = "#191510"; c.textAlign = "left";
    c.font = "800 52px 'Barlow Condensed', system-ui, sans-serif";
    const words = text.split(" ");
    words.forEach((word, i) => c.fillText(word, 178, 78 + i * 56));
  }, 512, 192);
  return new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.064),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05 }));
}
/** Round pressure gauge with a live needle (rotated by the scene). */
function gauge(kit: Kit, r: number): { group: THREE.Group; needle: THREE.Object3D } {
  const g = new THREE.Group();
  const face = labelTexture((c, w, h) => {
    c.fillStyle = "#f2ead8"; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#2a241c"; c.lineWidth = 8;
    c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 10, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      c.strokeStyle = i > 7 ? "#c22e1c" : "#2a241c";
      c.lineWidth = i % 5 === 0 ? 9 : 5;
      c.beginPath();
      c.moveTo(w / 2 + Math.cos(a) * (w / 2 - 42), h / 2 + Math.sin(a) * (h / 2 - 42));
      c.lineTo(w / 2 + Math.cos(a) * (w / 2 - 22), h / 2 + Math.sin(a) * (h / 2 - 22));
      c.stroke();
    }
    c.fillStyle = "#2a241c"; c.textAlign = "center";
    c.font = "800 44px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText("HEAT", w / 2, h / 2 + 66);
  }, 256, 256);
  g.add(mesh(cylZ(r, r, 0.03, 28), metal(0xb08a3e, 0.3)));
  const faceMesh = mesh(new THREE.CircleGeometry(r * 0.88, 28),
    new THREE.MeshStandardMaterial({ map: face, roughness: 0.35, metalness: 0.05 }), 0, 0, -0.017, 0, Math.PI, 0);
  g.add(faceMesh);
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, -0.021);
  const needle = mesh(box(0.008, r * 0.72, 0.004, 0.002),
    new THREE.MeshStandardMaterial({ color: 0xc22e1c, roughness: 0.5 }), 0, r * 0.3, 0);
  needlePivot.add(needle);
  needlePivot.add(mesh(cylZ(0.011, 0.011, 0.008, 14), kit.darkSteel));
  g.add(needlePivot);
  const glass = mesh(new THREE.CircleGeometry(r * 0.9, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0,
      envMapIntensity: 1.6,
    }), 0, 0, -0.026, 0, Math.PI, 0);
  g.add(glass);
  return { group: g, needle: needlePivot };
}
function glowSprite(color: number, scale: number): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  const grad = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.4)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = grad; c.fillRect(0, 0, 64, 64);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    color, map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sp.scale.setScalar(scale);
  return sp;
}
function grip(kit: Kit, mat: THREE.Material, len = 0.34, r = 0.047): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(cylY(r * 0.9, r * 1.08, len, 20), mat, 0, -len / 2, 0.02, 0.34, 0, 0);
  g.add(body);
  for (let i = 0; i < 5; i++) {
    const ridge = mesh(new THREE.TorusGeometry(r * (0.98 + i * 0.02), 0.0055, 7, 20), rubber(kit),
      0, -0.07 - i * 0.052, 0.045 + i * 0.019, Math.PI / 2 - 0.34, 0, 0);
    g.add(ridge);
  }
  g.add(mesh(cylY(r * 1.16, r * 1.24, 0.045, 20), rubber(kit), 0, -len - 0.005, 0.02 + len * 0.33, 0.34, 0, 0));
  return g;
}
function cord(kit: Kit, from: [number, number, number], thick = 0.013, color = 0x1f1c1a): THREE.Mesh {
  const [x, y, z] = from;
  const c = tube([
    [x, y, z], [x + 0.05, y - 0.22, z + 0.09], [x - 0.02, y - 0.48, z + 0.17], [x + 0.09, y - 0.78, z + 0.26],
  ], thick, rubber(kit, color), 26);
  c.name = "toolCord";
  return c;
}
function nozzleMarker(x: number, y: number, z: number): THREE.Object3D {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.name = "nozzle";
  return o;
}
const baseAnim = (glow: THREE.Sprite, nozzle: THREE.Object3D): ToolAnim => ({
  rings: [], glow, emissives: [], nozzle,
});

/* ---------------- Tier 0: battered orange hair dryer ---------------- */
function buildHairDryer(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const orange = plastic(kit, 0xf06414, 0.42);
  const dark = plastic(kit, 0x35302c, 0.6);
  const barrel = mesh(latheZ([
    [0.001, 0.3], [0.07, 0.3], [0.1, 0.26], [0.117, 0.16], [0.124, 0.02],
    [0.118, -0.12], [0.1, -0.24], [0.082, -0.34], [0.066, -0.42],
  ]), orange, 0, 0.1, 0.02);
  g.add(barrel);
  // concentrator nozzle: flattened tapered snout
  const snout = mesh(cylZ(0.052, 0.066, 0.13, 24), dark, 0, 0.1, -0.45);
  snout.scale.x = 0.62;
  g.add(snout);
  const coilMat = emissiveMat(0xff7a1a, 1.1);
  for (let i = 0; i < 3; i++) {
    const coil = mesh(new THREE.TorusGeometry(0.036 - i * 0.004, 0.0045, 6, 22), coilMat, 0, 0.1, -0.475 - i * 0.016);
    coil.scale.x = 0.62;
    g.add(coil);
  }
  g.add(mesh(new THREE.CircleGeometry(0.05, 24),
    new THREE.MeshBasicMaterial({ color: 0x140b04 }), 0, 0.1, -0.468, 0, Math.PI, 0));
  // rear intake: grille rings, spokes, spinning fan behind
  const fan = new THREE.Group();
  fan.position.set(0, 0.1, 0.315);
  for (let i = 0; i < 7; i++) {
    const blade = mesh(box(0.026, 0.082, 0.005, 0.004), dark, 0, 0.045, 0, 0.5, 0, 0);
    const holder = new THREE.Group();
    holder.rotation.z = (i / 7) * Math.PI * 2;
    holder.add(blade);
    fan.add(holder);
  }
  g.add(fan);
  g.add(mesh(new THREE.CircleGeometry(0.098, 28),
    new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.9 }), 0, 0.1, 0.322));
  for (const r of [0.034, 0.06, 0.086]) {
    g.add(mesh(new THREE.TorusGeometry(r, 0.006, 6, 30), dark, 0, 0.1, 0.33));
  }
  for (let i = 0; i < 8; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.011, 0.19, 0.008), dark, 0, 0.1, 0.329, 0, 0, (i / 8) * Math.PI));
  }
  g.add(mesh(cylZ(0.028, 0.028, 0.024, 18), orange, 0, 0.1, 0.334));
  // seam, vents, screws, plates
  g.add(mesh(new THREE.TorusGeometry(0.122, 0.0065, 8, 32), dark, 0, 0.1, -0.02));
  g.add(vents(kit, 0.113, 0.165, 0.13, 5, 0.14));
  g.add(screw(kit, 0.12, 0.045, 0.2));
  g.add(screw(kit, 0.108, 0.16, -0.18));
  const plate = brandPlate("ANTARCTIC AIR", "2000 W · STATION ISSUE", "#f06414", "#fff6ea", "#7a2c05");
  plate.position.set(0.118, 0.1, -0.14);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.78);
  g.add(plate);
  const warn = warningPlate("HOT AIR");
  warn.position.set(0.086, 0.14, -0.3);
  warn.rotation.set(0, Math.PI / 2, -0.1);
  warn.scale.setScalar(0.52);
  g.add(warn);
  // grip + switch + cord with plug
  const gr = grip(kit, orange);
  gr.position.set(0, -0.01, 0.1);
  g.add(gr);
  g.add(mesh(box(0.022, 0.075, 0.04, 0.008), dark, 0.048, -0.045, 0.085, 0.34, 0, 0));
  g.add(mesh(box(0.024, 0.03, 0.042, 0.008), plastic(kit, 0xffd23e, 0.5), 0.05, -0.012, 0.072, 0.34, 0, 0));
  const cd = cord(kit, [0, -0.36, 0.24]);
  g.add(cd);
  g.add(frost(0.03, 0.155, -0.47, 0.09, 14, 12345));
  g.add(frost(-0.05, 0.05, -0.4, 0.08, 8, 777));
  const glow = glowSprite(0xffa63d, 0.22);
  glow.position.set(0, 0.1, -0.55);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.1, -0.53));
  anim.fan = fan; anim.cord = cd; anim.emissives = [coilMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 1: industrial heat gun ---------------- */
function buildHeatGun(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const yellow = plastic(kit, 0xf2b01e, 0.44);
  const black = plastic(kit, 0x26282c, 0.58);
  const body = mesh(latheZ([
    [0.001, 0.34], [0.085, 0.34], [0.115, 0.28], [0.128, 0.14], [0.126, -0.02],
    [0.112, -0.16], [0.088, -0.26],
  ]), yellow, 0, 0.1, 0.03);
  g.add(body);
  // black armour panels + ribs
  for (let i = 0; i < 4; i++) {
    g.add(mesh(new THREE.TorusGeometry(0.127 - i * 0.004, 0.009, 8, 32), black, 0, 0.1, 0.16 - i * 0.09));
  }
  g.add(mesh(box(0.05, 0.07, 0.3, 0.016), black, 0, 0.225, 0.02));
  // steel barrel + flared nozzle with heat shield holes
  g.add(mesh(cylZ(0.062, 0.072, 0.2, 26), kit.steel, 0, 0.1, -0.32));
  const flare = mesh(latheZ([[0.062, 0], [0.07, -0.05], [0.088, -0.11], [0.096, -0.15]]),
    metal(0x9fb2c4, 0.28), 0, 0.1, -0.42);
  g.add(flare);
  const coilMat = emissiveMat(0xff8a2a, 1.5);
  for (let i = 0; i < 3; i++) {
    g.add(mesh(new THREE.TorusGeometry(0.058, 0.005, 6, 26), coilMat, 0, 0.1, -0.47 - i * 0.028));
  }
  g.add(mesh(new THREE.CircleGeometry(0.062, 26),
    new THREE.MeshBasicMaterial({ color: 0x180c04 }), 0, 0.1, -0.462, 0, Math.PI, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.add(mesh(cylZ(0.008, 0.008, 0.01, 10), rubber(kit, 0x14161a),
      Math.cos(a) * 0.068, 0.1 + Math.sin(a) * 0.068, -0.38));
  }
  // intake slots + dial + LED display
  g.add(vents(kit, 0.118, 0.19, 0.24, 4, 0.1));
  const dial = mesh(cylZ(0.042, 0.042, 0.03, 24), black, 0.125, 0.1, 0.18, 0, 0, Math.PI / 2);
  dial.rotation.set(0, 0, 0);
  dial.geometry = cylY(0.042, 0.042, 0.03, 24);
  dial.rotation.z = Math.PI / 2;
  g.add(dial);
  g.add(mesh(box(0.012, 0.03, 0.012, 0.004), plastic(kit, 0xff5a2a, 0.5), 0.142, 0.132, 0.18));
  const screenTex = labelTexture((c, w, h) => {
    c.fillStyle = "#0a1418"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffb020"; c.textAlign = "center";
    c.font = "800 110px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText("650°", w / 2, h / 2 + 20);
    c.fillStyle = "#38e0d3"; c.font = "700 40px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText("MAX MELT", w / 2, h - 34);
  }, 320, 200);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.85, roughness: 0.3,
  });
  const screen = mesh(new THREE.PlaneGeometry(0.13, 0.082), screenMat, 0.122, 0.115, -0.06, 0, Math.PI / 2, 0);
  g.add(screen);
  g.add(mesh(box(0.016, 0.105, 0.155, 0.008), black, 0.114, 0.115, -0.06));
  const plate = brandPlate("MELTFORCE", "HG-650 INDUSTRIAL", "#26282c", "#f2b01e", "#f2b01e");
  plate.position.set(0.124, 0.02, 0.12);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.85);
  g.add(plate);
  g.add(screw(kit, 0.122, 0.19, -0.14));
  g.add(screw(kit, 0.118, 0.03, 0.26));
  // grip, trigger, cable
  const gr = grip(kit, black, 0.36, 0.05);
  gr.position.set(0, -0.01, 0.12);
  g.add(gr);
  g.add(mesh(box(0.03, 0.11, 0.035, 0.01), plastic(kit, 0xff5a2a, 0.45), 0, -0.06, 0.045, 0.5, 0, 0));
  const cd = cord(kit, [0, -0.38, 0.26], 0.016);
  g.add(cd);
  g.add(frost(0.04, 0.17, -0.52, 0.1, 12, 4242));
  const glow = glowSprite(0xff8a2a, 0.26);
  glow.position.set(0, 0.1, -0.62);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.1, -0.6));
  anim.cord = cd; anim.emissives = [coilMat, screenMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 2: industrial lamp rig ---------------- */
function buildLampRig(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const frame = metal(0x4a5560, 0.42, 0.8);
  const housing = plastic(kit, 0xd94f14, 0.5);
  const bulbMat = emissiveMat(0xffc46b, 2.4);
  // central spine + yoke
  g.add(mesh(box(0.07, 0.09, 0.42, 0.018), frame, 0, 0.02, 0.02));
  g.add(mesh(box(0.34, 0.055, 0.07, 0.014), frame, 0, 0.14, -0.2));
  const heads: [number, number, number][] = [[0, 0.2, -0.26], [-0.17, 0.1, -0.22], [0.17, 0.1, -0.22]];
  for (const [hx, hy, hz] of heads) {
    const head = new THREE.Group();
    head.position.set(hx, hy, hz);
    head.rotation.y = -hx * 0.55;
    head.rotation.x = (hy - 0.12) * 0.5;
    const dish = mesh(latheZ([[0.02, 0.1], [0.07, 0.07], [0.115, 0.01], [0.135, -0.06], [0.14, -0.1]]),
      housing, 0, 0, 0);
    head.add(dish);
    const reflector = mesh(latheZ([[0.03, 0.02], [0.09, -0.03], [0.128, -0.085]]),
      metal(0xd8e2ea, 0.16, 0.95), 0, 0, -0.012);
    head.add(reflector);
    head.add(mesh(cylZ(0.045, 0.055, 0.07, 20), kit.darkSteel, 0, 0, -0.02));
    head.add(mesh(new THREE.CircleGeometry(0.042, 22), bulbMat, 0, 0, -0.058, 0, Math.PI, 0));
    // protective cage bars
    for (let i = 0; i < 3; i++) {
      head.add(mesh(new THREE.BoxGeometry(0.008, 0.27, 0.008), frame, -0.07 + i * 0.07, 0, -0.115));
    }
    head.add(mesh(new THREE.TorusGeometry(0.138, 0.008, 8, 30), frame, 0, 0, -0.1));
    head.add(vents(kit, 0.1, 0.05, 0.05, 3, 0.07, 0.02));
    g.add(head);
    // cable from head to battery pack
    g.add(tube([[hx, hy + 0.06, hz + 0.1], [hx * 0.6, 0.02, 0.08], [0.05, -0.06, 0.2]], 0.011, rubber(kit)));
  }
  // battery pack with gauge + charge LEDs
  g.add(mesh(box(0.19, 0.24, 0.3, 0.024), plastic(kit, 0x2c343c, 0.55), 0, -0.1, 0.24));
  const { group: gg, needle } = gauge(kit, 0.055);
  gg.position.set(0.1, -0.04, 0.24);
  gg.rotation.y = Math.PI / 2;
  g.add(gg);
  const ledMat = emissiveMat(0x2dd4bf, 1.8);
  for (let i = 0; i < 4; i++) {
    g.add(mesh(box(0.01, 0.018, 0.03, 0.004), ledMat, 0.098, -0.17, 0.16 + i * 0.05));
  }
  const plate = brandPlate("SOLARIS RIG", "3× 2000 W HALOGEN", "#2c343c", "#ffc46b", "#d94f14");
  plate.position.set(0.098, -0.1, 0.24);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.8);
  g.add(plate);
  const warn = warningPlate("DO NOT STARE");
  warn.position.set(0, 0.31, -0.2);
  warn.rotation.x = -0.5;
  warn.scale.setScalar(0.8);
  g.add(warn);
  const gr = grip(kit, rubber(kit), 0.34, 0.05);
  gr.position.set(0, -0.04, 0.05);
  g.add(gr);
  const cd = cord(kit, [0, -0.4, 0.18], 0.015);
  g.add(cd);
  g.add(frost(0.14, 0.26, -0.34, 0.1, 10, 9090));
  const glow = glowSprite(0xffc46b, 0.55);
  glow.position.set(0, 0.14, -0.42);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.14, -0.4));
  anim.needle = needle; anim.cord = cd; anim.emissives = [bulbMat, ledMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 3: geothermal tap ---------------- */
function buildGeothermal(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const brass = metal(0xb08a3e, 0.3);
  const copper = metal(0xa85f38, 0.36);
  const iron = new THREE.MeshStandardMaterial({
    ...worn(kit.corr), color: 0x5a4a3c, roughness: 0.62, metalness: 0.65, envMapIntensity: 0.9,
  });
  // riveted boiler tank (lathe) along the barrel axis
  const tank = mesh(latheZ([
    [0.001, 0.36], [0.08, 0.35], [0.125, 0.28], [0.14, 0.14], [0.14, -0.06],
    [0.128, -0.18], [0.095, -0.26],
  ]), iron, 0, 0.1, 0.04);
  g.add(tank);
  for (const z of [0.24, 0.02, -0.18]) {
    g.add(mesh(new THREE.TorusGeometry(0.141, 0.011, 8, 34), brass, 0, 0.1, z));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.add(mesh(new THREE.TetrahedronGeometry(0.011), brass,
        Math.cos(a) * 0.143, 0.1 + Math.sin(a) * 0.143, z, a, 0, 0));
    }
  }
  // copper pipework to a flared steam nozzle
  g.add(tube([[0.06, 0.2, -0.12], [0.09, 0.16, -0.26], [0.05, 0.11, -0.4]], 0.026, copper));
  g.add(tube([[-0.06, 0.2, -0.12], [-0.09, 0.16, -0.26], [-0.05, 0.11, -0.4]], 0.026, copper));
  g.add(mesh(cylZ(0.05, 0.062, 0.16, 24), brass, 0, 0.1, -0.36));
  const flare = mesh(latheZ([[0.05, 0], [0.066, -0.07], [0.092, -0.14], [0.1, -0.18]]), copper, 0, 0.1, -0.44);
  g.add(flare);
  const coreMat = emissiveMat(0xff6a1a, 2.0);
  g.add(mesh(new THREE.CircleGeometry(0.07, 26), coreMat, 0, 0.1, -0.585, 0, Math.PI, 0));
  g.add(mesh(new THREE.TorusGeometry(0.098, 0.009, 8, 30), brass, 0, 0.1, -0.615));
  // big live pressure gauge on top
  g.add(mesh(cylY(0.016, 0.016, 0.09, 14), brass, 0.05, 0.27, 0.12));
  const { group: gg, needle } = gauge(kit, 0.075);
  gg.position.set(0.09, 0.35, 0.12);
  gg.rotation.set(-0.35, Math.PI / 2.6, 0);
  g.add(gg);
  // valve wheel on the side
  const wheel = new THREE.Group();
  wheel.position.set(0.155, 0.1, 0.16);
  wheel.rotation.y = Math.PI / 2;
  wheel.add(mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 28), plastic(kit, 0xb02a1c, 0.5)));
  for (let i = 0; i < 3; i++) {
    wheel.add(mesh(new THREE.BoxGeometry(0.014, 0.145, 0.012), plastic(kit, 0xb02a1c, 0.5), 0, 0, 0, 0, 0, (i / 3) * Math.PI));
  }
  wheel.add(mesh(cylZ(0.02, 0.02, 0.04, 14), brass));
  g.add(wheel);
  g.add(mesh(cylY(0.02, 0.02, 0.07, 14), brass, 0.135, 0.1, 0.16, 0, 0, Math.PI / 2));
  // sight glass with glowing water level
  g.add(mesh(cylY(0.02, 0.02, 0.2, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe9ff, transparent: true, opacity: 0.35, roughness: 0.1, envMapIntensity: 1.4,
    }), 0.145, 0.02, -0.08));
  const waterMat = emissiveMat(0xff8a2a, 1.2);
  g.add(mesh(cylY(0.015, 0.015, 0.13, 14), waterMat, 0.145, -0.015, -0.08));
  g.add(mesh(cylY(0.026, 0.026, 0.025, 14), brass, 0.145, 0.13, -0.08));
  g.add(mesh(cylY(0.026, 0.026, 0.025, 14), brass, 0.145, -0.09, -0.08));
  const plate = brandPlate("GEOTHERMAL TAP", "EARTH HEAT · 4 KM DOWN", "#3c2f22", "#f0d9a8", "#b08a3e");
  plate.position.set(0.142, 0.1, 0.02);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.9);
  g.add(plate);
  // wooden grip + braided hose
  const wood = new THREE.MeshStandardMaterial({
    ...worn(kit.painted), color: 0x7a5230, roughness: 0.78, metalness: 0.02,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
  const gr = grip(kit, wood, 0.34, 0.05);
  gr.position.set(0, -0.03, 0.1);
  g.add(gr);
  const hose = tube([[0, -0.37, 0.24], [0.07, -0.58, 0.34], [0.0, -0.86, 0.44], [0.1, -1.1, 0.52]],
    0.024, new THREE.MeshStandardMaterial({
      ...worn(kit.corr), color: 0x6a5138, roughness: 0.7, metalness: 0.4,
      normalScale: new THREE.Vector2(1.4, 1.4),
    }), 30);
  hose.name = "toolCord";
  g.add(hose);
  g.add(frost(0.05, 0.19, -0.58, 0.11, 12, 3131));
  const glow = glowSprite(0xff6a1a, 0.4);
  glow.position.set(0, 0.1, -0.68);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.1, -0.65));
  anim.needle = needle; anim.cord = hose; anim.emissives = [coreMat, waterMat];
  anim.rings = [wheel];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 4: volcano vent rig ---------------- */
function buildVolcano(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const basalt = new THREE.MeshStandardMaterial({
    ...worn(kit.corr), color: 0x35302e, roughness: 0.94, metalness: 0.08, flatShading: true,
    normalScale: new THREE.Vector2(1.2, 1.2),
  });
  const lavaMat = emissiveMat(0xff4d00, 2.6);
  // faceted rock housing: displaced lathe, flat shaded
  const profile: [number, number][] = [
    [0.001, 0.38], [0.1, 0.36], [0.15, 0.26], [0.165, 0.1], [0.155, -0.08], [0.125, -0.22], [0.09, -0.32],
  ];
  const rockGeo = latheZ(profile, 14);
  const pos = rockGeo.getAttribute("position") as THREE.BufferAttribute;
  let seed = 99;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const jitter = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = x.toFixed(3) + "," + y.toFixed(3) + "," + z.toFixed(3);
    let m = jitter.get(key);
    if (m === undefined) { m = 0.9 + rand() * 0.22; jitter.set(key, m); }
    pos.setXYZ(i, x * m, y * m, z);
  }
  const rockFlat = rockGeo.toNonIndexed();
  rockFlat.computeVertexNormals();
  g.add(mesh(rockFlat, basalt, 0, 0.1, 0.05));
  // glowing lava cracks across the housing
  const cracks: [number, number, number, number, number][] = [
    [0.15, 0.16, 0.18, 0.5, 0.16], [0.16, 0.02, 0.02, -0.4, 0.2], [0.13, 0.2, -0.12, 0.9, 0.13],
    [0.1, -0.02, -0.2, 0.2, 0.12], [-0.05, 0.26, 0.05, 1.2, 0.14], [0.06, 0.27, -0.05, -0.8, 0.11],
  ];
  for (const [x, y, z, rz, len] of cracks) {
    g.add(mesh(box(0.012, 0.014, len, 0.004), lavaMat, x, y, z, 0, 0, rz));
  }
  // obsidian nozzle rings + magma core
  for (let i = 0; i < 3; i++) {
    g.add(mesh(new THREE.TorusGeometry(0.085 - i * 0.012, 0.016, 7, 18),
      new THREE.MeshStandardMaterial({ color: 0x17141c, roughness: 0.22, metalness: 0.3, flatShading: true, envMapIntensity: 1.5 }),
      0, 0.1, -0.3 - i * 0.09));
  }
  g.add(mesh(cylZ(0.058, 0.075, 0.3, 16), basalt, 0, 0.1, -0.38));
  g.add(mesh(new THREE.CircleGeometry(0.056, 20), lavaMat, 0, 0.1, -0.535, 0, Math.PI, 0));
  // iron bands + chains
  for (const z of [0.26, -0.02]) {
    g.add(mesh(new THREE.TorusGeometry(0.162, 0.014, 8, 26), kit.darkSteel, 0, 0.1, z));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(new THREE.TetrahedronGeometry(0.014), kit.steel,
        Math.cos(a) * 0.165, 0.1 + Math.sin(a) * 0.165, z, a, 0, 0));
    }
  }
  const chain = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const link = mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 14), kit.darkSteel,
      0.13 + Math.sin(i * 0.7) * 0.02, -0.04 - i * 0.038, 0.3 + i * 0.012, i % 2 ? Math.PI / 2 : 0, 0, 0.3);
    chain.add(link);
  }
  chain.name = "toolCord";
  g.add(chain);
  const plate = brandPlate("VOLCANO VENT", "IT IS ANGRY · IT WORKS", "#241c18", "#ffb37a", "#ff4d00");
  plate.position.set(0.163, 0.1, 0.12);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.88);
  g.add(plate);
  const warn = warningPlate("MAGMA INSIDE");
  warn.position.set(0.145, 0.22, -0.16);
  warn.rotation.set(0, Math.PI / 2, 0.15);
  warn.scale.setScalar(0.75);
  g.add(warn);
  const gr = grip(kit, basalt, 0.36, 0.054);
  gr.position.set(0, -0.04, 0.1);
  g.add(gr);
  g.add(frost(0.06, 0.2, -0.5, 0.1, 10, 6060));
  const glow = glowSprite(0xff4d00, 0.5);
  glow.position.set(0, 0.1, -0.62);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.1, -0.58));
  anim.cord = chain; anim.emissives = [lavaMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 5: orbital mirror controller ---------------- */
function buildOrbital(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const white = plastic(kit, 0xe8edf2, 0.32);
  const blue = new THREE.MeshStandardMaterial({
    ...worn(kit.blue), color: 0x4d7fa8, roughness: 0.42, metalness: 0.45, envMapIntensity: 1.1,
  });
  const cyanMat = emissiveMat(0x38e0d3, 1.9);
  // sleek body
  g.add(mesh(latheZ([
    [0.001, 0.34], [0.07, 0.33], [0.105, 0.24], [0.115, 0.08], [0.105, -0.1], [0.08, -0.22], [0.055, -0.3],
  ]), white, 0, 0.08, 0.05));
  g.add(mesh(new THREE.TorusGeometry(0.114, 0.008, 8, 34), blue, 0, 0.08, 0.1));
  g.add(mesh(new THREE.TorusGeometry(0.1, 0.007, 8, 34), cyanMat, 0, 0.08, -0.08));
  // focusing lens stack at the nose
  g.add(mesh(cylZ(0.052, 0.062, 0.12, 26), kit.darkSteel, 0, 0.08, -0.3));
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe9a8, emissive: 0xffc46b, emissiveIntensity: 1.1, roughness: 0.08,
    metalness: 0, envMapIntensity: 1.8,
  });
  g.add(mesh(new THREE.CircleGeometry(0.048, 26), lensMat, 0, 0.08, -0.365, 0, Math.PI, 0));
  g.add(mesh(new THREE.TorusGeometry(0.055, 0.007, 8, 28), blue, 0, 0.08, -0.36));
  // gimballed comms dish on top (tracks slowly)
  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 0.24, 0.18);
  dishPivot.add(mesh(cylY(0.018, 0.024, 0.07, 14), kit.darkSteel, 0, -0.03, 0));
  const dish = mesh(latheZ([[0.012, 0], [0.06, 0.018], [0.11, 0.05], [0.135, 0.09]], 30),
    new THREE.MeshStandardMaterial({
      color: 0xf2f5f8, roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide, envMapIntensity: 1.3,
    }), 0, 0.03, 0, -0.9, 0, 0);
  dishPivot.add(dish);
  dishPivot.add(mesh(cylY(0.005, 0.005, 0.11, 8), kit.darkSteel, 0, 0.075, -0.045, 0.9, 0, 0));
  dishPivot.add(mesh(new THREE.TetrahedronGeometry(0.016), cyanMat, 0, 0.1, -0.085));
  g.add(dishPivot);
  // solar panel wings
  const panelTex = labelTexture((c, w, h) => {
    c.fillStyle = "#123a6e"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#7fc4e8"; c.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = "rgba(160,220,255,0.25)"; c.fillRect(0, 0, w, 40);
  }, 512, 256);
  const panelMat = new THREE.MeshStandardMaterial({
    map: panelTex, roughness: 0.22, metalness: 0.55, envMapIntensity: 1.5,
  });
  for (const side of [-1, 1]) {
    const wing = mesh(box(0.3, 0.012, 0.17, 0.005), panelMat, side * 0.26, 0.16, 0.22, 0, side * 0.25, side * 0.18);
    g.add(wing);
    g.add(mesh(cylY(0.011, 0.011, 0.16, 10), kit.steel, side * 0.13, 0.13, 0.2, 0, 0, Math.PI / 2 - side * 0.2));
  }
  // orbit screen
  const screenTex = labelTexture((c, w, h) => {
    c.fillStyle = "#04121e"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#38e0d3"; c.lineWidth = 4;
    c.beginPath(); c.ellipse(w / 2, h / 2, 150, 66, -0.35, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "rgba(56,224,211,0.4)";
    c.beginPath(); c.ellipse(w / 2, h / 2, 105, 44, -0.35, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#7fc4e8"; c.beginPath(); c.arc(w / 2, h / 2, 34, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#ffb020"; c.beginPath(); c.arc(w / 2 + 128, h / 2 - 52, 11, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#ffb020"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(w / 2 + 128, h / 2 - 52); c.lineTo(w / 2 + 8, h / 2 + 6); c.stroke();
    c.fillStyle = "#9fe8ff"; c.textAlign = "left";
    c.font = "800 34px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText("MIRROR ARRAY", 22, 44);
    c.fillStyle = "#38e0d3"; c.font = "700 30px 'Barlow Condensed', system-ui, sans-serif";
    c.fillText("LOCKED", 22, h - 24);
  }, 384, 256);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.9, roughness: 0.25,
  });
  g.add(mesh(box(0.018, 0.16, 0.24, 0.01), kit.darkSteel, 0.108, 0.06, 0.08));
  g.add(mesh(new THREE.PlaneGeometry(0.21, 0.14), screenMat, 0.119, 0.06, 0.08, 0, Math.PI / 2, 0));
  const plate = brandPlate("ORBITAL MIRRORS", "SUNLIGHT, ON CALL", "#e8edf2", "#123a6e", "#38b6d3");
  plate.position.set(0.1, -0.06, 0.16);
  plate.rotation.y = Math.PI / 2;
  plate.scale.setScalar(0.8);
  g.add(plate);
  g.add(screw(kit, 0.112, 0.16, -0.16));
  // holographic targeting ring around the nose
  const holo = mesh(new THREE.TorusGeometry(0.11, 0.004, 6, 40),
    new THREE.MeshBasicMaterial({
      color: 0x38e0d3, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }), 0, 0.08, -0.42);
  g.add(holo);
  const gr = grip(kit, blue, 0.34, 0.047);
  gr.position.set(0, -0.02, 0.1);
  g.add(gr);
  const cd = cord(kit, [0, -0.37, 0.24], 0.011, 0x2c343c);
  g.add(cd);
  g.add(frost(0.04, 0.15, -0.34, 0.08, 9, 5150));
  const glow = glowSprite(0xffe9a8, 0.42);
  glow.position.set(0, 0.08, -0.46);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.08, -0.44));
  anim.dish = dishPivot; anim.holo = holo; anim.cord = cd;
  anim.emissives = [cyanMat, lensMat, screenMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

/* ---------------- Tier 6: captured star ---------------- */
function buildCapturedStar(kit: Kit): BuiltTool {
  const g = new THREE.Group();
  const gunmetal = metal(0x3a3f4a, 0.32, 0.9);
  const brass = metal(0xb08a3e, 0.28);
  const starMat = emissiveMat(0xffd98a, 3.2);
  // containment jar: glass cylinder along the barrel axis
  const glass = mesh(cylZ(0.135, 0.135, 0.42, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe9ff, transparent: true, opacity: 0.18, roughness: 0.06, metalness: 0,
      envMapIntensity: 1.9, side: THREE.DoubleSide, depthWrite: false,
    }), 0, 0.1, -0.02);
  glass.renderOrder = 4;
  g.add(glass);
  // plasma core: noise-displaced faceted icosahedron, never a smooth ball
  const coreGeo = new THREE.IcosahedronGeometry(0.095, 3);
  const cp = coreGeo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < cp.count; i++) {
    v.set(cp.getX(i), cp.getY(i), cp.getZ(i));
    const n = 1 + Math.sin(v.x * 34 + v.y * 21) * 0.07 + Math.cos(v.z * 29 - v.x * 17) * 0.06;
    v.multiplyScalar(n);
    cp.setXYZ(i, v.x, v.y, v.z);
  }
  const coreFlat = coreGeo.toNonIndexed();
  coreFlat.computeVertexNormals();
  const core = mesh(coreFlat, starMat, 0, 0.1, -0.02);
  g.add(core);
  // orbiting containment rings
  const rings: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.155 - i * 0.018, 0.009, 8, 44),
      i === 0 ? brass : gunmetal, 0, 0.1, -0.02, i * 1.1, i * 0.7, 0);
    const holder = new THREE.Group();
    holder.position.set(0, 0.1, -0.02);
    ring.position.set(0, 0, 0);
    holder.add(ring);
    // ring emitter nodes
    for (let j = 0; j < 4; j++) {
      const a = (j / 4) * Math.PI * 2;
      const node = mesh(box(0.032, 0.032, 0.032, 0.008), gunmetal,
        Math.cos(a) * (0.155 - i * 0.018), Math.sin(a) * (0.155 - i * 0.018), 0);
      holder.add(node);
    }
    g.add(holder);
    rings.push(holder);
  }
  // end caps with bolts, focusing nozzle at the front cap
  for (const [z, flip] of [[0.24, 1], [-0.28, -1]] as const) {
    g.add(mesh(latheZ([[0.135, 0], [0.145, 0.05 * flip], [0.12, 0.11 * flip], [0.07, 0.15 * flip]]),
      gunmetal, 0, 0.1, z));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(new THREE.TetrahedronGeometry(0.013), brass,
        Math.cos(a) * 0.14, 0.1 + Math.sin(a) * 0.14, z + 0.02 * flip, a, 0, 0));
    }
  }
  g.add(mesh(cylZ(0.045, 0.06, 0.14, 24), brass, 0, 0.1, -0.46));
  g.add(mesh(new THREE.CircleGeometry(0.042, 24), starMat, 0, 0.1, -0.535, 0, Math.PI, 0));
  g.add(mesh(new THREE.TorusGeometry(0.058, 0.008, 8, 28), gunmetal, 0, 0.1, -0.52));
  // cooling fins + cables along the jar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    g.add(mesh(box(0.008, 0.05, 0.34, 0.003), gunmetal,
      Math.cos(a) * 0.15, 0.1 + Math.sin(a) * 0.15, -0.02, 0, 0, a + Math.PI / 2));
  }
  g.add(tube([[0.1, 0.22, 0.2], [0.16, 0.14, 0.0], [0.1, 0.2, -0.24]], 0.012, rubber(kit, 0x2c2c34)));
  g.add(tube([[-0.1, 0.22, 0.2], [-0.16, 0.14, 0.0], [-0.1, 0.2, -0.24]], 0.012, rubber(kit, 0x2c2c34)));
  const plate = brandPlate("CAPTURED STAR", "DO NOT SHAKE", "#26262e", "#ffd98a", "#b08a3e");
  plate.position.set(0, -0.075, 0.05);
  plate.rotation.set(0.5, 0, 0);
  plate.scale.setScalar(0.85);
  g.add(plate);
  const warn = warningPlate("SMALL SUN");
  warn.position.set(0.148, 0.02, 0.18);
  warn.rotation.set(0, Math.PI / 2, -0.12);
  warn.scale.setScalar(0.72);
  g.add(warn);
  const gr = grip(kit, gunmetal, 0.34, 0.05);
  gr.position.set(0, -0.06, 0.12);
  g.add(gr);
  const cd = cord(kit, [0, -0.41, 0.26], 0.014, 0x26262e);
  g.add(cd);
  g.add(frost(0.07, 0.2, -0.48, 0.09, 10, 8181));
  const glow = glowSprite(0xffd98a, 0.7);
  glow.position.set(0, 0.1, -0.1);
  g.add(glow);
  const anim = baseAnim(glow, nozzleMarker(0, 0.1, -0.58));
  anim.core = core; anim.rings = rings; anim.cord = cd; anim.emissives = [starMat];
  g.add(anim.nozzle);
  return { group: g, anim };
}

export function buildAllTools(kit: Kit): BuiltTool[] {
  const tools = [
    buildHairDryer(kit), buildHeatGun(kit), buildLampRig(kit), buildGeothermal(kit),
    buildVolcano(kit), buildOrbital(kit), buildCapturedStar(kit),
  ];
  // The viewmodel pose shows the tool's -X flank; mirror every decal plate
  // and screen to that side too so labels read from the player's view.
  for (const t of tools) {
    const plates: THREE.Mesh[] = [];
    t.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry &&
        o.material instanceof THREE.MeshStandardMaterial && o.material.map) plates.push(o);
    });
    for (const plate of plates) {
      if (Math.abs(plate.position.x) < 0.03) continue;
      const mirror = plate.clone();
      mirror.position.x = -plate.position.x;
      mirror.rotation.y = plate.rotation.y + Math.PI;
      mirror.rotation.z = -plate.rotation.z;
      t.group.add(mirror);
    }
  }
  return tools;
}

/* =====================================================================
 * BUILD R7: real external tool models (all CC0, see SOURCES.md).
 * The fitted-geometry props above now serve as the instant fallback while
 * these load (and if a load ever fails); once a model arrives it replaces
 * the custom body, keeping the glow, nozzle marker and cord, and gaining
 * fresh fitted dressing: frost at the nozzle, brand plate, emissive heat
 * ring, plus tier kit (gauge, grip, dish, solar wings, star jar).
 *
 * Tier sources:
 *  0 Hair Dryer       Poly Pizza, CreativeTrio, CC0
 *  1 Propane Torch    Poly Haven propane_torch, CC0 (photoscanned)
 *  2 Flood Lights     Poly Haven flood_lights twin unit, CC0
 *  3 Brass Blowtorch  Poly Haven brass_blowtorch, CC0
 *  4 Volcano Vent     Poly Haven moon_rock_01 core, CC0 + lava dressing
 *  5 Orbital Mirrors  Quaternius Lightning Gun via Poly Pizza, CC0
 *                     + fitted dish / solar wings / holo ring
 *  6 Captured Star    Quaternius Ray Gun via Poly Pizza, CC0
 *                     + fitted glass jar, star core and containment rings
 * ===================================================================== */

interface ExternalSpec {
  url: string;
  /** Longest dimension after normalisation, in viewmodel metres. */
  length: number;
  rotation: [number, number, number];
  offset: [number, number, number];
  /** Multiply material colours (grade to match the sunset scene). */
  tint?: number;
  roughness?: number;
}

const EXTERNAL: ExternalSpec[] = [
  { url: dryerModelUrl, length: 0.84, rotation: [0, Math.PI, 0], offset: [0.04, 0.0, -0.06], tint: 0xff8a3d, roughness: 0.42 },
  { url: torchModelUrl, length: 0.95, rotation: [-1.0, 0.12, 0], offset: [0, -0.02, -0.1] },
  { url: floodModelUrl, length: 0.85, rotation: [0, Math.PI, 0], offset: [0, 0.12, -0.12] },
  { url: blowtorchModelUrl, length: 0.95, rotation: [0, Math.PI, 0], offset: [0, 0.0, -0.08] },
  { url: rockModelUrl, length: 0.8, rotation: [0.4, 0.6, 0.15], offset: [0, 0.08, -0.12], tint: 0xb8a49a },
  { url: lightningModelUrl, length: 1.0, rotation: [0, 0, 0], offset: [0, 0.02, -0.1] },
  { url: rayGunModelUrl, length: 0.95, rotation: [0, 0, 0], offset: [0, 0.02, -0.08] },
];

/** Fitted dressing added over each external model, in tool-local space. */
const EXTERNAL_NOZZLE: [number, number, number][] = [
  [0.02, 0.22, -0.3], // dryer concentrator tip
  [0, 0.34, -0.34],     // propane burner head, tilted forward
  [0, 0.14, -0.34],     // between the twin floodlight heads
  [0, 0.1, -0.52],      // blowtorch nozzle
  [0, 0.1, -0.52],      // volcano obsidian nozzle
  [0, 0.08, -0.5],      // lightning gun muzzle
  [0, 0.1, -0.5],      // ray gun muzzle
];

function dressExternal(tier: number, tool: BuiltTool, kit: Kit): void {
  const g = tool.group;
  const anim = tool.anim;
  const np = EXTERNAL_NOZZLE[tier] ?? [0, 0.1, -0.5];
  anim.nozzle.position.set(np[0], np[1], np[2]);
  anim.glow.position.set(np[0], np[1], np[2] - 0.04);
  const nozzlePos = anim.nozzle.position;
  // frost creeping on the cold edges near the business end
  g.add(frost(nozzlePos.x + 0.04, nozzlePos.y + 0.06, nozzlePos.z + 0.06, 0.1, 12, 7000 + tier * 131));
  g.add(frost(nozzlePos.x - 0.05, nozzlePos.y - 0.04, nozzlePos.z + 0.1, 0.08, 8, 9100 + tier * 57));
  // emissive heat ring at the nozzle, pulsed by the scene while melting
  const ringMat = emissiveMat(tier >= 5 ? 0x38e0d3 : 0xff7a1a, 1.7);
  const ring = mesh(new THREE.TorusGeometry(0.055 + tier * 0.006, 0.007, 8, 28), ringMat,
    nozzlePos.x, nozzlePos.y, nozzlePos.z + 0.03);
  g.add(ring);
  anim.emissives.push(ringMat);

  if (tier === 0) {
    const plate = brandPlate("ANTARCTIC AIR", "2000 W · STATION ISSUE", "#f06414", "#fff6ea", "#7a2c05");
    plate.position.set(0.13, 0.08, -0.12); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.72);
    g.add(plate);
  }
  if (tier === 1) {
    const warn = warningPlate("PROPANE");
    warn.position.set(0.085, -0.08, -0.02); warn.rotation.y = Math.PI / 2; warn.scale.setScalar(0.62);
    g.add(warn);
    const plate = brandPlate("MELTFORCE", "PROPANE TORCH", "#26282c", "#f2b01e", "#f2b01e");
    plate.position.set(0.09, 0.1, -0.16); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.7);
    g.add(plate);
  }
  if (tier === 2) {
    // grip + battery pack under the twin floodlight bar, live gauge on the side
    const gr = grip(kit, rubber(kit), 0.34, 0.05);
    gr.position.set(0, -0.02, 0.02);
    g.add(gr);
    g.add(mesh(box(0.17, 0.2, 0.26, 0.022), plastic(kit, 0x2c343c, 0.55), 0, -0.08, 0.2));
    const { group: gg, needle } = gauge(kit, 0.052);
    gg.position.set(0.09, -0.02, 0.2); gg.rotation.y = Math.PI / 2;
    g.add(gg);
    anim.needle = needle;
    const ledMat = emissiveMat(0x2dd4bf, 1.8);
    for (let i = 0; i < 4; i++) g.add(mesh(box(0.01, 0.018, 0.03, 0.004), ledMat, 0.088, -0.15, 0.13 + i * 0.05));
    anim.emissives.push(ledMat);
    const warn = warningPlate("DO NOT STARE");
    warn.position.set(0, 0.34, -0.14); warn.rotation.x = -0.45; warn.scale.setScalar(0.8);
    g.add(warn);
  }
  if (tier === 3) {
    const { group: gg, needle } = gauge(kit, 0.07);
    gg.position.set(0.1, 0.3, 0.06); gg.rotation.set(-0.3, Math.PI / 2.6, 0);
    g.add(gg);
    anim.needle = needle;
    g.add(mesh(cylY(0.014, 0.014, 0.12, 12), metal(0xb08a3e, 0.3), 0.06, 0.22, 0.06));
    const plate = brandPlate("GEOTHERMAL TAP", "EARTH HEAT · 4 KM DOWN", "#3c2f22", "#f0d9a8", "#b08a3e");
    plate.position.set(0.14, 0.02, 0.02); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.85);
    g.add(plate);
  }
  if (tier === 4) {
    // lava cracks glowing through the real rock, iron bands, obsidian nozzle
    const lavaMat = emissiveMat(0xff4d00, 2.6);
    const cracks: [number, number, number, number, number][] = [
      [0.16, 0.16, -0.05, 0.5, 0.18], [0.17, 0.0, -0.16, -0.4, 0.2], [0.12, 0.24, -0.2, 0.9, 0.14],
      [0.05, 0.28, -0.02, 1.2, 0.15], [-0.08, 0.2, -0.18, -0.8, 0.12],
    ];
    for (const [x, y, z, rz, len] of cracks) {
      g.add(mesh(box(0.012, 0.015, len, 0.004), lavaMat, x, y, z, 0, 0, rz));
      g.add(mesh(box(0.012, 0.015, len, 0.004), lavaMat, -x, y, z, 0, 0, -rz));
    }
    anim.emissives.push(lavaMat);
    for (const z of [0.02, -0.24]) {
      g.add(mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 26), kit.darkSteel, 0, 0.08, z));
    }
    g.add(mesh(cylZ(0.055, 0.075, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0x17141c, roughness: 0.24, metalness: 0.3, flatShading: true, envMapIntensity: 1.5 }),
      0, 0.1, -0.42));
    const plate = brandPlate("VOLCANO VENT", "IT IS ANGRY · IT WORKS", "#241c18", "#ffb37a", "#ff4d00");
    plate.position.set(0.19, 0.06, 0.08); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.85);
    g.add(plate);
  }
  if (tier === 5) {
    // gimballed comms dish + solar wings + holo targeting ring
    const dishPivot = new THREE.Group();
    dishPivot.position.set(0, 0.26, 0.16);
    dishPivot.add(mesh(cylY(0.016, 0.022, 0.07, 14), kit.darkSteel, 0, -0.03, 0));
    const dish = mesh(latheZ([[0.012, 0], [0.06, 0.018], [0.11, 0.05], [0.135, 0.09]], 30),
      new THREE.MeshStandardMaterial({
        color: 0xf2f5f8, roughness: 0.28, metalness: 0.35, side: THREE.DoubleSide, envMapIntensity: 1.3,
      }), 0, 0.03, 0, -0.9, 0, 0);
    dishPivot.add(dish);
    dishPivot.add(mesh(cylY(0.005, 0.005, 0.11, 8), kit.darkSteel, 0, 0.075, -0.045, 0.9, 0, 0));
    const cyanMat = emissiveMat(0x38e0d3, 1.9);
    dishPivot.add(mesh(new THREE.TetrahedronGeometry(0.016), cyanMat, 0, 0.1, -0.085));
    g.add(dishPivot);
    anim.dish = dishPivot;
    anim.emissives.push(cyanMat);
    const panelTex = labelTexture((c, w, h) => {
      c.fillStyle = "#123a6e"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#7fc4e8"; c.lineWidth = 3;
      for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.fillStyle = "rgba(160,220,255,0.25)"; c.fillRect(0, 0, w, 40);
    }, 512, 256);
    const panelMat = new THREE.MeshStandardMaterial({
      map: panelTex, roughness: 0.22, metalness: 0.55, envMapIntensity: 1.5,
    });
    for (const side of [-1, 1]) {
      g.add(mesh(box(0.3, 0.012, 0.17, 0.005), panelMat, side * 0.27, 0.18, 0.2, 0, side * 0.25, side * 0.18));
      g.add(mesh(cylY(0.011, 0.011, 0.16, 10), kit.steel, side * 0.13, 0.15, 0.18, 0, 0, Math.PI / 2 - side * 0.2));
    }
    const holo = mesh(new THREE.TorusGeometry(0.11, 0.004, 6, 40),
      new THREE.MeshBasicMaterial({
        color: 0x38e0d3, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }), nozzlePos.x, nozzlePos.y, nozzlePos.z + 0.08);
    g.add(holo);
    anim.holo = holo;
    const plate = brandPlate("ORBITAL MIRRORS", "SUNLIGHT, ON CALL", "#e8edf2", "#123a6e", "#38b6d3");
    plate.position.set(0.12, -0.04, 0.14); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.78);
    g.add(plate);
  }
  if (tier === 6) {
    // glass containment jar over the ray-gun body, faceted star core inside,
    // orbiting brass/gunmetal rings (animated by the scene)
    const starMat = emissiveMat(0xffd98a, 3.2);
    const glass = mesh(cylZ(0.125, 0.125, 0.4, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0xcfe9ff, transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0,
        envMapIntensity: 1.9, side: THREE.DoubleSide, depthWrite: false,
      }), 0, 0.16, -0.1);
    glass.renderOrder = 4;
    g.add(glass);
    const coreGeo = new THREE.IcosahedronGeometry(0.085, 3);
    const cp = coreGeo.getAttribute("position") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < cp.count; i++) {
      v.set(cp.getX(i), cp.getY(i), cp.getZ(i));
      const n = 1 + Math.sin(v.x * 34 + v.y * 21) * 0.07 + Math.cos(v.z * 29 - v.x * 17) * 0.06;
      v.multiplyScalar(n);
      cp.setXYZ(i, v.x, v.y, v.z);
    }
    const coreFlat = coreGeo.toNonIndexed();
    coreFlat.computeVertexNormals();
    const core = mesh(coreFlat, starMat, 0, 0.16, -0.1);
    g.add(core);
    anim.core = core;
    anim.emissives.push(starMat);
    const rings: THREE.Object3D[] = [];
    for (let i = 0; i < 2; i++) {
      const holder = new THREE.Group();
      holder.position.set(0, 0.16, -0.1);
      const ringMesh = mesh(new THREE.TorusGeometry(0.145 - i * 0.016, 0.008, 8, 44),
        i === 0 ? metal(0xb08a3e, 0.28) : metal(0x3a3f4a, 0.32, 0.9), 0, 0, 0, i * 1.1, i * 0.7, 0);
      holder.add(ringMesh);
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2;
        holder.add(mesh(box(0.03, 0.03, 0.03, 0.008), metal(0x3a3f4a, 0.32, 0.9),
          Math.cos(a) * (0.145 - i * 0.016), Math.sin(a) * (0.145 - i * 0.016), 0));
      }
      g.add(holder);
      rings.push(holder);
    }
    anim.rings = rings;
    const plate = brandPlate("CAPTURED STAR", "DO NOT SHAKE", "#26262e", "#ffd98a", "#b08a3e");
    plate.position.set(0.13, -0.02, 0.12); plate.rotation.y = Math.PI / 2; plate.scale.setScalar(0.82);
    g.add(plate);
    const warn = warningPlate("SMALL SUN");
    warn.position.set(-0.13, 0.02, 0.05); warn.rotation.y = -Math.PI / 2; warn.scale.setScalar(0.7);
    g.add(warn);
  }
}

/**
 * Load the external CC0 model for every tier and swap it in over the
 * fitted-geometry fallback. Resolves with the tier indexes that loaded;
 * a failed tier simply keeps its custom prop.
 */
export async function attachExternalTools(tools: BuiltTool[], kit: Kit): Promise<number[]> {
  const loader = new GLTFLoader();
  const loaded: number[] = [];
  await Promise.all(EXTERNAL.map(async (spec, tier) => {
    const tool = tools[tier];
    if (!tool) return;
    try {
      const gltf = await loader.loadAsync(spec.url);
      const model = gltf.scene;
      // grade materials to the scene: env light, sane roughness, tint
      model.traverse((child) => {
        const m = child as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          if (std.isMeshStandardMaterial) {
            std.envMapIntensity = 1.1;
            if (spec.roughness !== undefined) std.roughness = spec.roughness;
            else std.roughness = Math.min(Math.max(std.roughness, 0.32), 0.85);
            if (spec.tint !== undefined) std.color.multiply(new THREE.Color(spec.tint));
          }
        }
      });
      // normalise: centre on origin, scale longest axis to spec.length
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const centre = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(centre);
      const scale = spec.length / Math.max(size.x, size.y, size.z, 0.0001);
      model.scale.setScalar(scale);
      model.position.set(-centre.x * scale, -centre.y * scale, -centre.z * scale);
      const wrap = new THREE.Group();
      wrap.name = "externalModel";
      wrap.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
      wrap.position.set(spec.offset[0], spec.offset[1], spec.offset[2]);
      wrap.add(model);
      // hide the custom body, keep glow / nozzle / cord, add model + dressing
      for (const child of [...tool.group.children]) {
        if (child === tool.anim.glow || child === tool.anim.nozzle || child === tool.anim.cord) continue;
        child.visible = false;
      }
      tool.group.add(wrap);
      dressExternal(tier, tool, kit);
      loaded.push(tier);
    } catch (err) {
      console.warn("[melt] external tool model failed for tier " + tier, err);
    }
  }));
  return loaded.sort();
}
