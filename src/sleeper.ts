// BUILD R30: the Sleeper as a living final-boss presence.
// BUILD R31: chamber roughly double the footprint, swim circle
// widened to match; hero model rebuilt smoother (see
// scripts/blender/assets_sleeper.py).
// The Blender hero asset (scripts/blender/assets_sleeper.py) exports
// named segment groups; this rig parents each segment under a pivot
// and swims the 21 m body around the cathedral chamber's warm core
// on a slow circle: spine undulation travelling to the tail, fin
// rowing, fluke flex, breathing on the eleven-second heartbeat from
// the lore, glowing flank seams, and a head that turns to track the
// player. Waking it slows the circle, lowers the body and brings
// the head around to face you; afterwards it resumes its circle
// with eyes open. Presence, not combat: nothing here can hurt you,
// it is simply very large and now awake.
// The chamber asset (shell, pillars, vault ribs, timber gate,
// causeway, warm pool) loads with it. Both are culled entirely
// until the player is deep, so spawn frame cost is unchanged.
import * as THREE from "three";
import { BLENDER, loadTemplate } from "./blenderAssets";
import { SLEEPER_CHAMBER } from "./data";

const SEGMENTS: { name: string; length: number }[] = [
  { name: "head", length: 3.4 },
  { name: "neck", length: 2.6 },
  { name: "body1", length: 3.0 },
  { name: "body2", length: 3.0 },
  { name: "body3", length: 3.0 },
  { name: "rear", length: 2.6 },
  { name: "tail", length: 2.4 },
  { name: "fluke", length: 1.6 },
];
const TOTAL_LENGTH = SEGMENTS.reduce((a, s) => a + s.length, 0);

interface SegmentRig {
  name: string;
  length: number;
  centreS: number;
  pivot: THREE.Group;
  fins: { obj: THREE.Object3D; side: number; baseZ: number; baseX: number }[];
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export class SleeperBoss {
  readonly group = new THREE.Group();
  /** World position of the head centre, for wake gaze + prompts. */
  readonly headPos = new THREE.Vector3(
    SLEEPER_CHAMBER.cx - SLEEPER_CHAMBER.swimR,
    SLEEPER_CHAMBER.swimY, SLEEPER_CHAMBER.cz);
  loaded = false;
  private segments: SegmentRig[] = [];
  private eyes: THREE.Mesh[] = [];
  private eyeMats: THREE.MeshStandardMaterial[] = [];
  private poolMat: THREE.MeshStandardMaterial | null = null;
  private coreLight: THREE.PointLight;
  private headLight: THREE.PointLight;
  private mist: THREE.Sprite[] = [];
  private angle = 2.45; // head starts west-north, visible from the gate
  private headYawExtra = 0;
  private headPitchExtra = 0;
  private wakeBlend = 0;
  private disposed = false;
  private loadStarted = false;

  constructor(parent: THREE.Object3D) {
    this.group.name = "sleeperBoss";
    this.group.visible = false;
    parent.add(this.group);
    const ch = SLEEPER_CHAMBER;
    // warm core light + a soft light that rides with the head;
    // both live inside the culled group, so they cost nothing at
    // the surface
    this.coreLight = new THREE.PointLight(0xff9a4d, 420, 64, 1.65);
    this.coreLight.position.set(ch.cx, ch.floorY + 4.6, ch.cz);
    this.group.add(this.coreLight);
    this.headLight = new THREE.PointLight(0xffb37a, 120, 36, 1.7);
    this.headLight.position.copy(this.headPos);
    this.group.add(this.headLight);
    // mist rolling off the warm pool, capped sprite count
    const mistMat = new THREE.SpriteMaterial({
      color: 0xffd9b0, transparent: true, opacity: 0.1,
      depthWrite: false,
    });
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(mistMat.clone());
      sp.userData.seed = i * 2.399;
      this.mist.push(sp);
      this.group.add(sp);
    }
    // assets load lazily on first descent (update), so spawn load
    // and frame cost are untouched by the cathedral models
  }

  private async load() {
    const ch = SLEEPER_CHAMBER;
    try {
      const chamber = (await loadTemplate(BLENDER.sleeperChamber)).clone(true);
      if (this.disposed) return;
      chamber.position.set(ch.cx, ch.floorY, ch.cz);
      chamber.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        if (mesh.name === "pool") {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mesh.material = mat;
          this.poolMat = mat;
        }
      });
      this.group.add(chamber);
    } catch (err) {
      console.warn("[melt] sleeper chamber failed", err);
    }
    try {
      const hero = (await loadTemplate(BLENDER.sleeperHero)).clone(true);
      if (this.disposed) return;
      let s = 0;
      for (const seg of SEGMENTS) {
        const pivot = new THREE.Group();
        pivot.rotation.order = "YXZ";
        this.group.add(pivot);
        const rig: SegmentRig = {
          name: seg.name, length: seg.length,
          centreS: s + seg.length / 2, pivot, fins: [],
        };
        s += seg.length;
        this.segments.push(rig);
      }
      const parts: THREE.Mesh[] = [];
      hero.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) parts.push(mesh);
      });
      for (const mesh of parts) {
        const segName = mesh.name.split("__")[0]?.replace("seg_", "");
        const rig = this.segments.find((r) => r.name === segName);
        if (!rig) continue;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        rig.pivot.attach(mesh);
        if (/__(fin|fluke)_[lr]/.test(mesh.name)) {
          rig.fins.push({
            obj: mesh, side: mesh.name.includes("_l") ? -1 : 1,
            baseZ: mesh.rotation.z, baseX: mesh.rotation.x,
          });
        }
        if (/__eye_[lr]/.test(mesh.name)) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mesh.material = mat;
          this.eyes.push(mesh);
          this.eyeMats.push(mat);
        }
      }
      this.loaded = true;
    } catch (err) {
      console.warn("[melt] sleeper hero failed", err);
    }
  }

  dispose() {
    this.disposed = true;
  }

  /**
   * Advance the swim. wake is the R18 reveal progress (0 idle,
   * 0..1 waking); ended keeps the eyes open and the head curious.
   */
  update(dt: number, time: number, eye: THREE.Vector3,
         wake: number, ended: boolean, depthY: number) {
    const ch = SLEEPER_CHAMBER;
    // performance cap: the whole cathedral + Sleeper exists only
    // once the player is deep enough to reach it
    this.group.visible = depthY > 16;
    if (depthY > 10 && !this.loadStarted) {
      this.loadStarted = true;
      void this.load();
    }
    if (!this.group.visible) return;

    const wakeTarget = wake > 0 ? wake : ended ? 0.55 : 0;
    this.wakeBlend += (wakeTarget - this.wakeBlend) * Math.min(1, dt * 1.4);
    const wb = this.wakeBlend;

    // eleven-second heartbeat from the lore (Heartbeat Crystal)
    const beatPhase = (time % 11) / 11;
    const heartbeat = Math.exp(-beatPhase * 14) +
      0.55 * Math.exp(-Math.max(0, beatPhase - 0.09) * 18);
    const breath = Math.sin(time * (Math.PI * 2 / 11));

    // swim circle: slow dreaming circuit, near-stop while waking,
    // a touch brisker and higher once awake
    const speed = (ended ? 0.04 : 0.048) * (1 - wb * 0.82);
    this.angle += speed * dt;
    const radius = ch.swimR - wb * 2.2 + breath * 0.22;
    const baseY = ch.swimY - wb * 1.35 + (ended ? 0.5 : 0);

    for (const rig of this.segments) {
      const sFrac = rig.centreS / TOTAL_LENGTH;
      const a = this.angle - rig.centreS / radius;
      // travelling undulation, growing toward the tail
      const und = Math.sin(time * 1.15 - rig.centreS * 0.5) *
        0.3 * sFrac * (1 - wb * 0.5);
      const bob = Math.sin(time * 0.57 - rig.centreS * 0.42) * 0.38 +
        breath * 0.12;
      const r = radius + und;
      const px = ch.cx + Math.cos(a) * r;
      const pz = ch.cz + Math.sin(a) * r;
      const py = baseY + bob - (rig.name === "head" ? wb * 0.7 : 0);
      rig.pivot.position.set(px, py, pz);
      let yaw = -a + Math.cos(time * 1.15 - rig.centreS * 0.5) *
        0.09 * sFrac;
      let pitch = Math.cos(time * 0.57 - rig.centreS * 0.42) * 0.07;
      if (rig.name === "head") {
        // eye tracking: the head turns toward the player, gently
        // while dreaming, fully while waking / awake
        const dist = Math.hypot(eye.x - px, eye.z - pz);
        const interest = clamp(
          (ended || wake > 0 ? 1 : 0.45) * clamp(1.25 - dist / 50, 0, 1) +
          wb * 0.6, 0, 1);
        const wantYaw = wrapAngle(
          Math.atan2(eye.x - px, eye.z - pz) - yaw);
        const wantPitch = clamp(
          Math.atan2(eye.y - py, Math.max(dist, 0.001)), -0.5, 0.5);
        this.headYawExtra += (clamp(wantYaw, -0.62, 0.62) * interest -
          this.headYawExtra) * Math.min(1, dt * 1.8);
        this.headPitchExtra += (wantPitch * interest -
          this.headPitchExtra) * Math.min(1, dt * 1.8);
        yaw += this.headYawExtra;
        pitch += this.headPitchExtra;
        this.headPos.set(px, py, pz);
        this.headLight.position.set(px, py + 0.6, pz);
      }
      rig.pivot.rotation.y = yaw;
      rig.pivot.rotation.x = -pitch;
      rig.pivot.rotation.z = 0.16 + Math.sin(time * 0.57 -
        rig.centreS * 0.42) * 0.045; // banked into the circle
      // breathing swell, travelling down the body
      const swell = 1 + 0.02 * Math.sin(
        time * (Math.PI * 2 / 11) - rig.centreS * 0.08) +
        heartbeat * 0.006;
      rig.pivot.scale.set(swell, swell, 1);
      // fin rowing + fluke flex
      for (const fin of rig.fins) {
        const flap = Math.sin(time * 1.35 - rig.centreS * 0.5) *
          (0.3 + wb * 0.18);
        fin.obj.rotation.z = fin.baseZ + fin.side * flap;
        fin.obj.rotation.x = fin.baseX + flap * 0.35;
      }
    }

    // eyes: dreaming slits, opening with the wake, heartbeat glow
    const open = clamp(wb * 1.6, 0, 1);
    for (const eyeMesh of this.eyes) {
      eyeMesh.scale.y = 0.32 + open * 0.68;
    }
    for (const mat of this.eyeMats) {
      mat.emissiveIntensity = 0.5 + heartbeat * 0.9 + wb * 2.6;
    }
    if (this.poolMat) {
      this.poolMat.emissiveIntensity = 1.05 + heartbeat * 0.55 + wb * 0.8;
    }
    this.coreLight.intensity = 400 + heartbeat * 140 + wb * 480;
    this.headLight.intensity = 95 + heartbeat * 45 + wb * 200;

    // mist off the warm pool
    for (const sp of this.mist) {
      const seed = sp.userData.seed as number;
      const cycle = ((time * 0.07 + seed) % 1 + 1) % 1;
      const a = seed * 7.3 + time * 0.05;
      const r = 1.6 + (seed % 1) * 4.6;
      sp.position.set(
        ch.cx + Math.cos(a) * r,
        ch.floorY + 0.5 + cycle * 6.2,
        ch.cz + Math.sin(a) * r);
      const sc = 3.0 + cycle * 6.0;
      sp.scale.set(sc, sc * 0.55, 1);
      (sp.material as THREE.SpriteMaterial).opacity =
        Math.sin(cycle * Math.PI) * (0.07 + wb * 0.06);
    }
  }
}
