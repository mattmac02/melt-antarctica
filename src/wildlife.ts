// BUILD R23 wildlife, BUILD R28 Blender bodies: penguins wandering
// the shoreline, a seal surfacing in the north water, skuas
// circling on the gust system, a distant whale spout, and iceberg
// calving chunks with a splash ring. Counts are capped (7 penguins,
// 5 skuas, 1 seal, 1 whale) and everything is ambient: no gameplay
// effect, no penalty. Penguin flippers and skua wings are pivoted
// nodes in the Blender models and animate in update().
import * as THREE from "three";
import { BLENDER, loadTemplate, instancedPart } from "./blenderAssets";
import type { Weather } from "./weather";

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Wildlife {
  update: (time: number, dt: number, wx: Weather, depthY: number) => void;
  /** Iceberg calving: chunks + splash at a grounded berg. Returns
   *  the world position so the engine can pan the rumble. */
  triggerCalving: () => THREE.Vector3;
  calvingPoint: THREE.Vector3;
}

export function buildWildlife(
  scene: THREE.Scene,
  terrainHeight: (x: number, z: number) => number,
  softSprite: () => THREE.Texture,
): Wildlife {
  const rand = mulberry(2307);
  const group = new THREE.Group();
  scene.add(group);

  // ---------- penguins: shoreline wander, waddle roll + bob ----------
  interface Penguin {
    obj: THREE.Group; flipperL: THREE.Object3D | null;
    flipperR: THREE.Object3D | null;
    x: number; z: number; tx: number; tz: number;
    speed: number; phase: number; pause: number; heading: number;
  }
  const penguins: Penguin[] = [];
  const penguinHomes: [number, number][] = [
    [-13, -19.5], [-9.5, -20.5], [-6, -19], [3, -20], [7.5, -19.2],
    [12, -20.8], [16.5, -19.6],
  ];
  void loadTemplate(BLENDER.penguin).then((template) => {
    for (let i = 0; i < penguinHomes.length; i++) {
      const obj = new THREE.Group();
      const body = template.clone(true); // 0.78 m gentoo, feet at origin
      obj.add(body);
      const [hx, hz] = penguinHomes[i] as [number, number];
      obj.position.set(hx, terrainHeight(hx, hz), hz);
      group.add(obj);
      penguins.push({
        obj,
        flipperL: body.getObjectByName("FlipperL") ?? null,
        flipperR: body.getObjectByName("FlipperR") ?? null,
        x: hx, z: hz, tx: hx, tz: hz,
        speed: 0.32 + rand() * 0.22, phase: rand() * Math.PI * 2,
        pause: rand() * 6, heading: rand() * Math.PI * 2,
      });
    }
  }).catch((err) => console.warn("[melt] penguin model failed", err));

  // ---------- seal: Blender seal surfacing in the north water ----------
  const seal = new THREE.Group();
  void loadTemplate(BLENDER.seal).then((template) => {
    const body = template.clone(true);
    body.scale.setScalar(0.85);
    body.position.y = -0.12;
    seal.add(body);
  }).catch(() => undefined);
  seal.position.set(13, -1.25, -37);
  group.add(seal);
  // ripple rings where the seal surfaces
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xdff4ff, transparent: true, opacity: 0.35,
    map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), rippleMat.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(13, -0.98, -37);
    group.add(ring);
    ripples.push(ring);
  }

  // ---------- skuas: circling, flap-glide, ride the gusts ----------
  interface Skua {
    obj: THREE.Group; wingL: THREE.Group; wingR: THREE.Group;
    radius: number; height: number; speed: number; phase: number;
    cx: number; cz: number;
  }
  const skuas: Skua[] = [];
  void loadTemplate(BLENDER.skua).then((template) => {
    for (let i = 0; i < 5; i++) {
      const obj = new THREE.Group();
      const body = template.clone(true);
      obj.add(body);
      // reparent each wing + its white flash under a shoulder pivot
      const pivot = (wingName: string, flashName: string): THREE.Group => {
        const wing = body.getObjectByName(wingName) as THREE.Mesh | undefined;
        const grp = new THREE.Group();
        if (wing) {
          grp.position.copy(wing.position);
          body.remove(wing);
          wing.position.set(0, 0, 0);
          grp.add(wing);
          const flash = body.getObjectByName(flashName) as THREE.Mesh | undefined;
          if (flash) {
            const rel = flash.position.clone().sub(grp.position);
            body.remove(flash);
            flash.position.copy(rel);
            grp.add(flash);
          }
        }
        obj.add(grp);
        return grp;
      };
      const wingR = pivot("WingR", "WingR_flash");
      const wingL = pivot("WingL", "WingL_flash");
      group.add(obj);
      skuas.push({
        obj, wingL, wingR,
        radius: 13 + rand() * 14, height: 11 + rand() * 9,
        speed: 0.14 + rand() * 0.09, phase: rand() * Math.PI * 2,
        cx: -4 + rand() * 14, cz: -20 + rand() * 10,
      });
    }
  }).catch(() => undefined);

  // ---------- distant whale: back arc + spout, far north water ----------
  const whale = new THREE.Group();
  const whalePos = new THREE.Vector3(-36, -1.05, -78);
  void loadTemplate(BLENDER.whale).then((template) => {
    const body = template.clone(true);
    body.scale.setScalar(0.8);
    body.position.y = -0.55;
    whale.add(body);
  }).catch(() => undefined);
  whale.position.copy(whalePos);
  whale.rotation.y = 0.7;
  group.add(whale);
  // spout: soft particle cone, recycled
  const SPOUT_N = 90;
  const spoutPos = new Float32Array(SPOUT_N * 3);
  const spoutVel = new Float32Array(SPOUT_N * 3);
  const spoutLife = new Float32Array(SPOUT_N);
  const spoutGeo = new THREE.BufferGeometry();
  spoutGeo.setAttribute("position", new THREE.BufferAttribute(spoutPos, 3));
  const spout = new THREE.Points(spoutGeo, new THREE.PointsMaterial({
    color: 0xeaf7ff, size: 0.85, transparent: true, opacity: 0.5,
    map: softSprite(), depthWrite: false,
  }));
  spout.frustumCulled = false;
  group.add(spout);
  let spoutCursor = 0;

  // ---------- iceberg calving: chunks + splash ring at a berg ----------
  const calvingPoint = new THREE.Vector3(-14, 0.4, -28);
  const chunkMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe2f4, roughness: 0.3, flatShading: true,
    transparent: true, opacity: 0.95, envMapIntensity: 0.9,
  });
  const chunkGeo = new THREE.IcosahedronGeometry(0.55, 0);
  void instancedPart(BLENDER.rockChunk).then((part) => {
    if (part) chunkGeo.copy(part.geometry);
  });
  const chunks: { mesh: THREE.Mesh; vel: THREE.Vector3; spin: THREE.Vector3; life: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const mesh = new THREE.Mesh(chunkGeo, chunkMat);
    mesh.visible = false;
    mesh.castShadow = true;
    group.add(mesh);
    chunks.push({ mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
  }
  const splashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xeaf7ff, transparent: true, opacity: 0,
      map: softSprite(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(calvingPoint.x, -0.92, calvingPoint.z - 2);
  group.add(splashRing);
  let splashT = 99;

  const triggerCalving = (): THREE.Vector3 => {
    // pick a grounded berg along the shoreline shelf
    calvingPoint.set(-26 + rand() * 52, 0.6 + rand() * 1.4, -26 - rand() * 5);
    for (const chunk of chunks) {
      chunk.mesh.visible = true;
      chunk.mesh.position.copy(calvingPoint).add(new THREE.Vector3(
        (rand() - 0.5) * 2.4, rand() * 1.6, (rand() - 0.5) * 1.4));
      chunk.mesh.scale.setScalar(0.5 + rand() * 1.5);
      chunk.vel.set((rand() - 0.5) * 1.6, -0.4 - rand(), -0.8 - rand() * 1.6);
      chunk.spin.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      chunk.life = 2.6 + rand();
    }
    splashRing.position.set(calvingPoint.x, -0.92, calvingPoint.z - 2.2);
    splashT = 0;
    return calvingPoint;
  };

  const update = (time: number, dt: number, wx: Weather, depthY: number) => {
    const surface = depthY < 8;
    group.visible = surface;
    if (!surface) return;

    // penguins: waypoint wander along the shoreline, waddle while
    // moving, stand and look around while paused; huddle in blizzards
    for (const p of penguins) {
      const dx = p.tx - p.x, dz = p.tz - p.z;
      const dist = Math.hypot(dx, dz);
      let moving = false;
      if (p.pause > 0) {
        p.pause -= dt;
      } else if (dist < 0.25) {
        p.pause = 2.5 + rand() * 7;
        p.tx = THREE.MathUtils.clamp(p.x + (rand() - 0.5) * 17, -19, 20);
        p.tz = -18.6 - rand() * 3.6;
      } else {
        moving = true;
        const targetHeading = Math.atan2(dx, dz);
        let dh = targetHeading - p.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        p.heading += THREE.MathUtils.clamp(dh, -dt * 1.6, dt * 1.6);
        const sp = p.speed * (1 - wx.flurry * 0.55);
        p.x += Math.sin(p.heading) * sp * dt;
        p.z += Math.cos(p.heading) * sp * dt;
      }
      const waddle = moving ? Math.sin(time * 7.5 + p.phase) : 0;
      if (p.flipperL) p.flipperL.rotation.x = waddle * 0.55;
      if (p.flipperR) p.flipperR.rotation.x = -waddle * 0.55;
      p.obj.position.set(p.x, terrainHeight(p.x, p.z) + Math.abs(waddle) * 0.035, p.z);
      p.obj.rotation.set(
        moving ? 0.1 : Math.sin(time * 0.7 + p.phase) * 0.04,
        p.heading,
        waddle * 0.16,
      );
    }

    // seal: 20 s cycle, surfaces, looks around, rolls and dives
    {
      const cycle = (time % 20) / 20;
      const surf = Math.sin(Math.min(cycle / 0.55, 1) * Math.PI);
      const drift = Math.sin(time * 0.05) * 6;
      seal.position.set(13 + drift, -1.5 + surf * 0.62 + Math.sin(time * 1.1) * 0.05, -37);
      seal.rotation.set(
        Math.sin(time * 0.6) * 0.08 - (cycle > 0.55 ? (cycle - 0.55) * 1.4 : 0),
        0.6 + Math.sin(time * 0.11) * 0.7,
        Math.sin(time * 0.45) * 0.12,
      );
      ripples.forEach((ring, i) => {
        const rt = ((time * 0.32 + i / 3) % 1);
        ring.position.x = seal.position.x;
        ring.position.z = seal.position.z;
        const s = 0.7 + rt * 3.4;
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - rt) * 0.3 * surf;
      });
    }

    // skuas: circle, bank into the turn, flap in bursts then glide;
    // gusts push them faster and higher
    for (const sk of skuas) {
      const a = sk.phase + time * sk.speed * (1 + wx.gust * 0.45);
      const x = sk.cx + Math.cos(a) * sk.radius;
      const z = sk.cz + Math.sin(a) * sk.radius;
      const y = sk.height + Math.sin(time * 0.5 + sk.phase * 3) * 1.6 + wx.gust * 2.2;
      sk.obj.position.set(x, y, z);
      sk.obj.rotation.set(0, -a, 0.42 + wx.gust * 0.18);
      const flapBurst = Math.max(0, Math.sin(time * 0.55 + sk.phase * 5));
      const flap = Math.sin(time * 9 + sk.phase * 7) * 0.75 * flapBurst * flapBurst;
      sk.wingR.rotation.z = flap + 0.08;
      sk.wingL.rotation.z = -flap - 0.08;
    }

    // whale: slow surfacing arc every ~46 s, spout at the crest
    {
      const cycle = (time % 46) / 46;
      const surf = Math.sin(Math.min(cycle / 0.4, 1) * Math.PI);
      whale.position.y = whalePos.y - 1.5 + surf * 1.45;
      whale.position.x = whalePos.x + Math.sin(time * 0.02) * 9;
      whale.rotation.z = Math.sin(time * 0.3) * 0.03;
      if (cycle > 0.1 && cycle < 0.24) {
        for (let n = 0; n < 3; n++) {
          const i = spoutCursor;
          spoutCursor = (spoutCursor + 1) % SPOUT_N;
          spoutPos[i * 3] = whale.position.x + 2.6 + (rand() - 0.5) * 0.7;
          spoutPos[i * 3 + 1] = whale.position.y + 1.25;
          spoutPos[i * 3 + 2] = whale.position.z - 1.8 + (rand() - 0.5) * 0.7;
          spoutVel[i * 3] = (rand() - 0.5) * 1.1 + wx.gust * 1.4;
          spoutVel[i * 3 + 1] = 3.4 + rand() * 1.8;
          spoutVel[i * 3 + 2] = (rand() - 0.5) * 1.1;
          spoutLife[i] = 1.5 + rand() * 0.7;
        }
      }
      for (let i = 0; i < SPOUT_N; i++) {
        if ((spoutLife[i] as number) <= 0) { spoutPos[i * 3 + 1] = -50; continue; }
        spoutLife[i] = (spoutLife[i] as number) - dt;
        spoutVel[i * 3 + 1] = (spoutVel[i * 3 + 1] as number) - dt * 4.6;
        spoutPos[i * 3] = (spoutPos[i * 3] as number) + (spoutVel[i * 3] as number) * dt;
        spoutPos[i * 3 + 1] = (spoutPos[i * 3 + 1] as number) + (spoutVel[i * 3 + 1] as number) * dt;
        spoutPos[i * 3 + 2] = (spoutPos[i * 3 + 2] as number) + (spoutVel[i * 3 + 2] as number) * dt;
      }
      (spoutGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }

    // calving chunks fall, splash ring expands and fades
    for (const chunk of chunks) {
      if (chunk.life <= 0) { chunk.mesh.visible = false; continue; }
      chunk.life -= dt;
      chunk.vel.y -= dt * 5.5;
      chunk.mesh.position.addScaledVector(chunk.vel, dt);
      if (chunk.mesh.position.y < -1.1) {
        chunk.mesh.position.y = -1.1;
        chunk.vel.set(0, 0, 0);
        chunk.life = Math.min(chunk.life, 0.7);
      }
      chunk.mesh.rotation.x += chunk.spin.x * dt;
      chunk.mesh.rotation.y += chunk.spin.y * dt;
      chunk.mesh.rotation.z += chunk.spin.z * dt;
    }
    if (splashT < 3) {
      splashT += dt;
      const s = 1 + splashT * 6.5;
      splashRing.scale.set(s, s, 1);
      (splashRing.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 0.5 * (1 - splashT / 3));
    }
  };

  return { update, triggerCalving, calvingPoint };
}
