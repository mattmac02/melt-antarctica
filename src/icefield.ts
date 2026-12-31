// Smooth ice mass for Thaw Point, BUILD R5 visual dial-in.
//
// The melt zone is ONE continuous signed-distance field (positive = solid
// ice, negative = air, magnitude ~ metres to the surface), sampled on a
// 1/3 m grid over the 16 x 16 x 42 m block. The hair dryer subtracts a
// soft-falloff brush from the field, so the surface lowers, rounds and
// slumps continuously: no cubes, no grid, no stepped terraces. The visible
// surface is extracted with surface nets (smooth vertex normals from the
// field gradient, strata colours by depth, wetness darkening) and only
// chunks near the brush are remeshed, a few per frame, so a laptop never
// pays for a full rebuild. Caverns are ellipsoid voids already in the
// field, so breakthroughs open as smooth melted arches. Basalt inclusions
// resist the brush and emerge as embedded rock as ice recedes around them.
import * as THREE from "three";
import { bytesToBase64 } from "@hatch/space-sdk/client";
import {
  NX, NZ, NY, OX, OZ, LAYOUT, CAVERNS, FINDS, SEAL_HP, layerOf, cellCenter,
  cellX, cellY, cellZ, type CellKind,
  BRANCH_GEOMETRY, TUNNEL_RADIUS, ALCOVE_RADIUS, SLEEPER_CHAMBER,
} from "./data";

export const CELL = 1 / 3;
const GX = 48, GZ = 48, GY = 129; // cells; y spans +1 m (air) to -42 m
const SX = GX + 1, SY = GY + 1, SZ = GZ + 1;
const CHX = 16, CHY = 21, CHZ = 16; // chunk size in cells
const NCX = Math.ceil(GX / CHX), NCY = Math.ceil(GY / CHY), NCZ = Math.ceil(GZ / CHZ);
const CELL_VOL = CELL * CELL * CELL;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Deterministic value noise, -1..1ish. */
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

export interface BrushResult {
  volume: number; // m3 of ice removed
  litres: number;
  value: number; // pre-multiplier sale value of the water
  hardHit: boolean;
  sealHit: boolean; // brush core is on the dense Sleeper seal
  deepestY: number; // deepest voxel row touched with real removal
}

export interface RayHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  dist: number;
  inZone: boolean;
}

/** World centres of basalt inclusions (embedded rock). */
export const HARD_POSITIONS: THREE.Vector3[] = [];
for (let i = 0; i < LAYOUT.length; i++) {
  if ((LAYOUT[i] as { kind: CellKind }).kind === "hard") {
    const c = cellCenter(cellX(i), cellY(i), cellZ(i));
    HARD_POSITIONS.push(new THREE.Vector3(c.x, c.y, c.z));
  }
}

const CELL_EDGES: [number, number, number, number, number, number][] = [
  [0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1],
  [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1],
];

interface ChunkBuffers {
  mesh: THREE.Mesh;
  pos: Float32Array; nor: Float32Array; col: Float32Array;
  uv: Float32Array; wet: Float32Array; idx: Uint32Array;
  capV: number; capI: number;
}

export class IceField {
  private f = new Float32Array(SX * SY * SZ);
  private baseF = new Float32Array(SX * SY * SZ);
  private wet = new Float32Array(SX * SY * SZ);
  private dirty = new Set<number>();
  private group: THREE.Group | null = null;
  private chunks: (ChunkBuffers | null)[] = new Array(NCX * NCY * NCZ).fill(null);
  private material: THREE.Material | null = null;
  private castShadow = true;
  private scratch = new Float32Array(32768);
  private brushCount = 0;

  constructor() {
    this.reset();
  }

  reset() {
    const cavernWorld = CAVERNS.map((c) => {
      const centre = cellCenter(c.cx, c.cy, c.cz);
      return { ...c, wx: centre.x, wy: centre.y, wz: centre.z };
    });
    for (let j = 0; j < SY; j++) {
      const y = 1 - j * CELL;
      for (let k = 0; k < SZ; k++) {
        const z = OZ + k * CELL;
        for (let i = 0; i < SX; i++) {
          const x = OX + i * CELL;
          // gently undulating snow/ice surface, never a flat slab; the
          // low wind ridges share the yard sastrugi direction so the melt
          // sheet and the snowfield read as one wind-worked surface
          const surf = noise2(x * 0.42, z * 0.42) * 0.065 +
            Math.sin(x * 0.5 + z * 1.65 + noise2(x * 0.14, z * 0.14) * 3.2) * 0.035 +
            noise2(x * 1.35 + 7, z * 1.35) * 0.014 - 0.015;
          let v = clamp(surf - y, -1, 1);
          for (const c of cavernWorld) {
            const q = Math.sqrt(
              ((x - c.wx) / c.rx) ** 2 + ((y - c.wy) / c.ry) ** 2 + ((z - c.wz) / c.rz) ** 2,
            );
            if (q < 1.6) {
              const d = (q - 1) * Math.cbrt(c.rx * c.ry * c.rz);
              if (d < 0.4 && d < v) v = clamp(d, -1, 1);
            }
          }
          // BUILD R26 branch tunnels: capsule SDF per leg (chamber to
          // turn, turn to alcove) plus the alcove ellipsoid. Y-range
          // reject first, so the 312k-point reset stays cheap; the
          // carve is in baseF, so existing saves gain the branches.
          for (const g of BRANCH_GEOMETRY) {
            if (Math.abs(y - g.centreY) > ALCOVE_RADIUS + 0.5) continue;
            const seg = (a: { x: number; z: number }, b: { x: number; z: number }) => {
              const vx = b.x - a.x, vz = b.z - a.z;
              const t = Math.max(0, Math.min(1,
                ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1)));
              const dx = x - (a.x + vx * t), dz = z - (a.z + vz * t);
              const dy = y - g.centreY;
              return Math.sqrt(dx * dx + dy * dy + dz * dz) - TUNNEL_RADIUS;
            };
            let d = Math.min(seg(g.start, g.corner), seg(g.corner, g.alcove));
            const q = Math.sqrt(
              ((x - g.alcove.x) / ALCOVE_RADIUS) ** 2 +
              ((y - g.centreY) / 1.5) ** 2 +
              ((z - g.alcove.z) / ALCOVE_RADIUS) ** 2,
            );
            if (q < 1.6) d = Math.min(d, (q - 1) * ALCOVE_RADIUS);
            if (d < 0.4 && d < v) v = clamp(d, -1, 1);
          }
          // BUILD R30 gate tunnel: capsule carve east from the c8
          // antechamber through the square's east wall into the
          // Sleeper cathedral beyond the block. In baseF, so
          // existing saves gain the tunnel; the seal over c8 still
          // gates the whole route.
          if (x > 8.5 && Math.abs(y - SLEEPER_CHAMBER.tunnelCentreY) <
              SLEEPER_CHAMBER.tunnelRadius + 0.5 &&
              Math.abs(z - SLEEPER_CHAMBER.cz) <
              SLEEPER_CHAMBER.tunnelRadius + 0.5) {
            const dy = y - SLEEPER_CHAMBER.tunnelCentreY;
            const dz = z - SLEEPER_CHAMBER.cz;
            const d = Math.sqrt(dy * dy + dz * dz) -
              SLEEPER_CHAMBER.tunnelRadius;
            if (d < 0.4 && d < v) v = clamp(d, -1, 1);
          }
          this.f[this.index(i, j, k)] = v;
        }
      }
    }
    this.wet.fill(0);
    this.baseF.set(this.f);
    this.markAllDirty();
  }

  private index(i: number, j: number, k: number) {
    return (j * SZ + k) * SX + i;
  }
  private chunkId(cx: number, cy: number, cz: number) {
    return (cy * NCZ + cz) * NCX + cx;
  }
  private markAllDirty() {
    for (let cy = 0; cy < NCY; cy++)
      for (let cz = 0; cz < NCZ; cz++)
        for (let cx = 0; cx < NCX; cx++) this.dirty.add(this.chunkId(cx, cy, cz));
  }
  private markDirtyBox(i0: number, i1: number, j0: number, j1: number, k0: number, k1: number) {
    const cx0 = clamp(Math.floor((i0 - 1) / CHX), 0, NCX - 1);
    const cx1 = clamp(Math.floor((i1 + 1) / CHX), 0, NCX - 1);
    const cy0 = clamp(Math.floor((j0 - 1) / CHY), 0, NCY - 1);
    const cy1 = clamp(Math.floor((j1 + 1) / CHY), 0, NCY - 1);
    const cz0 = clamp(Math.floor((k0 - 1) / CHZ), 0, NCZ - 1);
    const cz1 = clamp(Math.floor((k1 + 1) / CHZ), 0, NCZ - 1);
    for (let cy = cy0; cy <= cy1; cy++)
      for (let cz = cz0; cz <= cz1; cz++)
        for (let cx = cx0; cx <= cx1; cx++) this.dirty.add(this.chunkId(cx, cy, cz));
  }

  /** Trilinear field sample. Coordinates clamp to the block, so the rim
   *  wall reads as solid from inside the pit. */
  sample(x: number, y: number, z: number): number {
    const gx = clamp((x - OX) / CELL, 0, GX - 0.001);
    const gy = clamp((1 - y) / CELL, 0, GY - 0.001);
    const gz = clamp((z - OZ) / CELL, 0, GZ - 0.001);
    const i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz);
    const fx = gx - i, fy = gy - j, fz = gz - k;
    const f = this.f;
    const c000 = f[this.index(i, j, k)] as number;
    const c100 = f[this.index(i + 1, j, k)] as number;
    const c010 = f[this.index(i, j + 1, k)] as number;
    const c110 = f[this.index(i + 1, j + 1, k)] as number;
    const c001 = f[this.index(i, j, k + 1)] as number;
    const c101 = f[this.index(i + 1, j, k + 1)] as number;
    const c011 = f[this.index(i, j + 1, k + 1)] as number;
    const c111 = f[this.index(i + 1, j + 1, k + 1)] as number;
    const x00 = c000 + (c100 - c000) * fx;
    const x10 = c010 + (c110 - c010) * fx;
    const x01 = c001 + (c101 - c001) * fx;
    const x11 = c011 + (c111 - c011) * fx;
    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  /** Field gradient (points into the ice). */
  gradient(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 0.18;
    out.set(
      this.sample(x + e, y, z) - this.sample(x - e, y, z),
      this.sample(x, y + e, z) - this.sample(x, y - e, z),
      this.sample(x, y, z + e) - this.sample(x, y, z - e),
    );
    return out;
  }

  /** Outward surface normal at a point on/near the surface. */
  normalAt(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    this.gradient(x, y, z, out);
    out.multiplyScalar(-1);
    if (out.lengthSq() < 1e-8) out.set(0, 1, 0);
    return out.normalize();
  }

  private rayField(x: number, y: number, z: number): number {
    if (x < OX || x > OX + NX || z < OZ || z > OZ + NZ) {
      // Snowfield ground plane outside the block, near the surface
      // only. Deep outside the block is the Sleeper cathedral
      // (BUILD R30/R31): open air, no ice to aim at. Returning the
      // ground-plane value down there read as solid everywhere, so
      // the aim ray "hit" at the eye and the aim ring drew as a
      // thin white line across the chamber.
      if (y < -2) return -1;
      return clamp(-y, -1, 1);
    }
    return this.sample(x, y, z);
  }

  /** Sphere-traced aim ray against the smooth surface. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): RayHit | null {
    let t = 0;
    let prevT = 0;
    const p = new THREE.Vector3();
    for (let iter = 0; iter < 160; iter++) {
      p.copy(origin).addScaledVector(dir, t);
      const v = this.rayField(p.x, p.y, p.z);
      if (v >= -0.015 && t > 0.04) {
        // bisect between prevT (air) and t (surface) for a clean hit point
        let lo = prevT, hi = t;
        for (let b = 0; b < 6; b++) {
          const mid = (lo + hi) / 2;
          p.copy(origin).addScaledVector(dir, mid);
          if (this.rayField(p.x, p.y, p.z) >= -0.015) hi = mid; else lo = mid;
        }
        t = hi;
        p.copy(origin).addScaledVector(dir, t);
        const inZone = p.x >= OX - 0.01 && p.x <= OX + NX + 0.01 &&
          p.z >= OZ - 0.01 && p.z <= OZ + NZ + 0.01 && p.y < 0.35;
        const normal = inZone
          ? this.normalAt(p.x, p.y, p.z, new THREE.Vector3())
          : new THREE.Vector3(0, 1, 0);
        return { point: p.clone(), normal, dist: t, inZone };
      }
      prevT = t;
      t += clamp(-v * 0.92, 0.035, 0.85);
      if (t > maxDist) return null;
    }
    return null;
  }

  /**
   * Subtract a soft heat brush from the field.
   * power = tool dps * melt-rate constant * dt (hp-metres); each sample
   * recedes by power * falloff / hardness(depth, kind), so the surface at
   * the aim point sinks continuously and the rim sags under a wider,
   * shallower slump skirt. Returns the ice volume actually removed.
   */
  brush(
    centre: THREE.Vector3, radius: number, power: number,
    toolTier: number, dt: number, blast = false,
    normal: THREE.Vector3 | null = null,
  ): BrushResult {
    // Heat cone: a disc across the surface, widening back toward the
    // dryer, so holding still carves a widening bowl with slumping walls
    // rather than drilling a narrow shaft. Blasts stay spherical.
    const tangR = blast ? radius : radius * 1.3;
    const normR = blast ? radius : radius * 0.82;
    const coneLen = blast ? radius * 1.45 : Math.min(2.6, radius * 2.0);
    const tangWide = tangR * 1.22;
    const n = normal && !blast ? normal : null;
    // oriented bounding box of the cone/disc
    const shift = n ? (coneLen - normR * 1.45) / 2 : 0;
    const bcx = centre.x + (n ? n.x * shift : 0);
    const bcy = centre.y + (n ? n.y * shift : 0);
    const bcz = centre.z + (n ? n.z * shift : 0);
    const normExtent = (coneLen + normR * 1.45) / 2;
    const hx = n ? tangWide * Math.sqrt(Math.max(0, 1 - n.x * n.x)) + normExtent * Math.abs(n.x) : tangWide;
    const hy = n ? tangWide * Math.sqrt(Math.max(0, 1 - n.y * n.y)) + normExtent * Math.abs(n.y) : tangWide;
    const hz = n ? tangWide * Math.sqrt(Math.max(0, 1 - n.z * n.z)) + normExtent * Math.abs(n.z) : tangWide;
    const i0 = clamp(Math.floor((bcx - hx - OX) / CELL), 0, GX);
    const i1 = clamp(Math.ceil((bcx + hx - OX) / CELL), 0, GX);
    const j0 = clamp(Math.floor((1 - (bcy + hy)) / CELL), 0, GY);
    const j1 = clamp(Math.ceil((1 - (bcy - hy)) / CELL), 0, GY);
    const k0 = clamp(Math.floor((bcz - hz - OZ) / CELL), 0, GZ);
    const k1 = clamp(Math.ceil((bcz + hz - OZ) / CELL), 0, GZ);
    const tangR2 = tangR * tangR, normR2 = normR * normR;
    let volume = 0, litres = 0, value = 0, hardHit = false, sealHit = false, deepestY = -1;
    for (let j = j0; j <= j1; j++) {
      const y = 1 - j * CELL;
      if (y < -41.25) continue; // bedrock floor never melts
      const cellRow = clamp(Math.floor(-y), 0, NY - 1);
      const layer = layerOf(cellRow);
      const rowBase = cellRow * NZ * NX;
      for (let k = k0; k <= k1; k++) {
        const z = OZ + k * CELL;
        const cz = clamp(Math.floor(z - OZ), 0, NZ - 1);
        const edgeZ = Math.min(z - OZ, OZ + NZ - z);
        for (let i = i0; i <= i1; i++) {
          const x = OX + i * CELL;
          const dx = x - centre.x, dy = y - centre.y, dz = z - centre.z;
          let t2: number;
          if (n) {
            const dn = dx * n.x + dy * n.y + dz * n.z;
            if (dn > coneLen) continue;
            const tang2 = Math.max(0, dx * dx + dy * dy + dz * dz - dn * dn);
            if (dn >= 0) {
              const tangEff = tangR * (1 + dn * 0.42);
              t2 = tang2 / (tangEff * tangEff) + (dn * dn) / (normR2 * 10.2) * 0.35;
            } else {
              t2 = tang2 / tangR2 + (dn * dn) / normR2;
            }
          } else {
            t2 = (dx * dx + dy * dy + dz * dz) / (radius * radius);
          }
          if (t2 > 1.5) continue;
          const core = t2 >= 1 ? 0 : (1 - t2) * Math.sqrt(1 - t2);
          const tw2 = t2 / 1.5;
          const skirt = 0.16 * (1 - tw2) * (1 - tw2);
          const fall = (core + skirt) / 1.16;
          if (fall <= 0.001) continue;
          const id = this.index(i, j, k);
          // wet slush spreads a little beyond the melting core
          const wetAdd = fall * (blast ? 1.2 : dt * 2.6);
          this.wet[id] = Math.min(1, (this.wet[id] as number) + wetAdd);
          // the rim of the marked block stays standing
          const border = Math.min(x - OX, OX + NX - x, edgeZ);
          const edge = smoothstep(blast ? 0 : 0.04, blast ? 0.55 : 0.9, border);
          if (edge <= 0) continue;
          const cx = clamp(Math.floor(x - OX), 0, NX - 1);
          const kind = (LAYOUT[rowBase + cz * NX + cx] as { kind: CellKind }).kind;
          let hpEff = layer.hp;
          let factor = 1;
          if (kind === "hard") {
            if (toolTier < 3 && !blast) {
              if (core > 0.25) hardHit = true;
              continue;
            }
            hpEff = blast ? layer.hp : layer.hp * 6;
            factor = blast ? 1 : 0.25;
          } else if (kind === "seal") {
            hpEff = SEAL_HP;
            if (core > 0.25 && !blast) sealHit = true;
          } else if (kind === "find") {
            hpEff = layer.hp * 1.4;
          }
          const before = this.f[id] as number;
          if (before <= -0.99) continue;
          const delta = (power * fall * edge * factor) / hpEff;
          const after = Math.max(-1, before - delta);
          this.f[id] = after;
          const occBefore = clamp(0.5 + before / CELL, 0, 1);
          const occAfter = clamp(0.5 + after / CELL, 0, 1);
          const removed = (occBefore - occAfter) * CELL_VOL;
          if (removed > 0) {
            volume += removed;
            const l = removed * layer.units;
            litres += l;
            value += l * layer.pricePerLitre;
            if (cellRow > deepestY && removed > CELL_VOL * 0.02) deepestY = cellRow;
          }
        }
      }
    }
    // Slump: wet near-surface ice relaxes toward its neighbours, so sharp
    // lips round off and walls sag like real snow under heat.
    if (!blast && dt > 0) {
      // slumping is gated on big brushes so late-game radii stay in budget
      this.brushCount++;
      const shrinkI = Math.floor((i1 - i0) * 0.16), shrinkK = Math.floor((k1 - k0) * 0.16);
      if (radius <= 1.8 || this.brushCount % 2 === 0) {
        this.slump(i0 + shrinkI, i1 - shrinkI, j0, j1, k0 + shrinkK, k1 - shrinkK,
          Math.min(0.22, dt * 3.2 * (radius > 1.8 ? 2 : 1)));
      }
      if (radius <= 1.8 || this.brushCount % 3 === 0) {
        this.columnSlump(
          Math.max(0, i0 - 6), Math.min(GX, i1 + 6), j0, j1,
          Math.max(0, k0 - 6), Math.min(GZ, k1 + 6),
          dt * (radius > 1.8 ? 3 : 1),
        );
      }
    }
    this.markDirtyBox(i0, i1, j0, j1, k0, k1);
    return { volume, litres, value, hardHit, sealHit, deepestY };
  }

  private slump(i0: number, i1: number, j0: number, j1: number, k0: number, k1: number, alpha: number) {
    const w = i1 - i0 + 1, h = j1 - j0 + 1, d = k1 - k0 + 1;
    const need = w * h * d;
    if (need > this.scratch.length) this.scratch = new Float32Array(need);
    const s = this.scratch;
    const f = this.f;
    const changed: number[] = [];
    const rowStride = SX * SZ;
    for (let j = Math.max(j0, 1); j <= Math.min(j1, GY - 1); j++) {
      const y = 1 - j * CELL;
      if (y < -41.25) continue;
      const row = clamp(Math.floor(-y), 0, NY - 1);
      for (let k = Math.max(k0, 1); k <= Math.min(k1, GZ - 1); k++) {
        const cz = clamp(Math.floor(OZ + k * CELL - OZ), 0, NZ - 1);
        for (let i = Math.max(i0, 1); i <= Math.min(i1, GX - 1); i++) {
          const id = this.index(i, j, k);
          const v = f[id] as number;
          const si = ((j - j0) * d + (k - k0)) * w + (i - i0);
          s[si] = v;
          if (Math.abs(v) > 0.82 || (this.wet[id] as number) < 0.12) continue;
          const cellX = clamp(Math.floor(i * CELL), 0, NX - 1);
          if ((LAYOUT[(row * NZ + cz) * NX + cellX] as { kind: CellKind }).kind === "hard") continue;
          const avg = ((f[id - 1] as number) + (f[id + 1] as number) +
            (f[id - rowStride] as number) + (f[id + rowStride] as number) +
            (f[id - SX] as number) + (f[id + SX] as number)) / 6;
          const nv = clamp(v + (avg - v) * alpha, -1, 1);
          if (nv !== v) { s[si] = nv; changed.push(id, si); }
        }
      }
    }
    for (let c = 0; c < changed.length; c += 2) {
      f[changed[c] as number] = s[changed[c + 1] as number] as number;
    }
  }

  /**
   * Angle-of-repose slumping: where the surface slope is steeper than wet
   * snow can hold, material slides downhill (rim lowers, bowl floor rises
   * a little). This is what turns a drilled hole into a sculpted bowl.
   * Deeper, colder ice holds steeper walls.
   */
  private columnSlump(i0: number, i1: number, _j0: number, j1: number, k0: number, k1: number, dt: number) {
    const w = i1 - i0 + 1, d = k1 - k0 + 1;
    if (w < 3 || d < 3) return;
    const heights = new Float32Array(w * d).fill(NaN);
    const jEnd = Math.min(GY, j1 + 12);
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        let prev = this.f[this.index(i, 0, k)] as number;
        for (let j = 1; j <= jEnd; j++) {
          const v = this.f[this.index(i, j, k)] as number;
          if (prev < 0 && v >= 0) {
            const t = -prev / (v - prev || 1);
            heights[(k - k0) * w + (i - i0)] = 1 - (j - 1 + t) * CELL;
            break;
          }
          prev = v;
        }
      }
    }
    const deltas = new Float32Array(w * d);
    const rate = Math.min(0.65, dt * 11);
    for (let k = 0; k < d; k++) {
      for (let i = 0; i < w; i++) {
        const h = heights[k * w + i] as number;
        if (Number.isNaN(h)) continue;
        const repose = (0.75 + clamp(-h / 18, 0, 1) * 1.25) * CELL;
        const pairs: [number, number][] = [[i + 1, k], [i, k + 1]];
        for (const [ni, nk] of pairs) {
          if (ni >= w || nk >= d) continue;
          const nh = heights[nk * w + ni] as number;
          if (Number.isNaN(nh)) continue;
          const diff = h - nh;
          if (Math.abs(diff) <= repose) continue;
          const move = (Math.abs(diff) - repose) * 0.5 * rate * Math.sign(diff);
          deltas[k * w + i] = (deltas[k * w + i] as number) - move;
          deltas[nk * w + ni] = (deltas[nk * w + ni] as number) + move * 0.72;
        }
      }
    }
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const ci = (k - k0) * w + (i - i0);
        const delta = deltas[ci] as number;
        const h = heights[ci] as number;
        if (Math.abs(delta) < 0.004 || Number.isNaN(h)) continue;
        const jTop = clamp(Math.floor((1 - (h + 0.95)) / CELL), 0, GY);
        const jBot = clamp(Math.ceil((1 - (h - 0.95)) / CELL), 0, GY);
        for (let j = jTop; j <= jBot; j++) {
          const y = 1 - j * CELL;
          const fall = 1 / (1 + ((y - h) / 0.55) ** 2);
          const id = this.index(i, j, k);
          this.f[id] = clamp((this.f[id] as number) + delta * fall, -1, 1);
          if (Math.abs(delta) > 0.02) this.wet[id] = Math.max(this.wet[id] as number, 0.55);
        }
      }
    }
  }

  /** Slow drying: wet slush refreezes pale over a couple of minutes. */
  decayWet(factor: number) {
    const wet = this.wet;
    const dirtyChunks = new Set<number>();
    for (let id = 0; id < wet.length; id++) {
      const w = wet[id] as number;
      if (w <= 0.01) continue;
      const nw = w * factor;
      wet[id] = nw;
      if (w > 0.15 && ((w > 0.8 && nw <= 0.8) || (w > 0.55 && nw <= 0.55) ||
        (w > 0.32 && nw <= 0.32) || (w > 0.15 && nw <= 0.15))) {
        const i = id % SX;
        const k = Math.floor(id / SX) % SZ;
        const j = Math.floor(id / (SX * SZ));
        dirtyChunks.add(this.chunkId(
          clamp(Math.floor(i / CHX), 0, NCX - 1),
          clamp(Math.floor(j / CHY), 0, NCY - 1),
          clamp(Math.floor(k / CHZ), 0, NCZ - 1),
        ));
      }
    }
    for (const id of dirtyChunks) this.dirty.add(id);
  }

  /** Height of the ice surface in a column (topmost crossing). */
  surfaceY(x: number, z: number): number {
    if (x < OX || x > OX + NX || z < OZ || z > OZ + NZ) return 0;
    const i = clamp(Math.round((x - OX) / CELL), 0, GX);
    const k = clamp(Math.round((z - OZ) / CELL), 0, GZ);
    let prev = this.f[this.index(i, 0, k)] as number;
    for (let j = 1; j < SY; j++) {
      const v = this.f[this.index(i, j, k)] as number;
      if (prev < 0 && v >= 0) {
        const t = -prev / (v - prev || 1);
        return 1 - (j - 1 + t) * CELL;
      }
      prev = v;
    }
    return -NY;
  }

  /** Floor of the void containing (x, fromY, z): scan down from fromY
   *  for the first air-to-solid crossing. Used to rest cavern pickups
   *  on the cavern floor instead of floating mid-void (BUILD R17). */
  floorY(x: number, z: number, fromY: number): number {
    let prevY = fromY;
    let prev = this.sample(x, fromY, z);
    for (let y = fromY - CELL / 2; y >= -NY; y -= CELL / 2) {
      const v = this.sample(x, y, z);
      if (prev < 0 && v >= 0) {
        const t = -prev / (v - prev || 1);
        return prevY + (y - prevY) * t;
      }
      prevY = y;
      prev = v;
    }
    return -NY;
  }

  /** Lowest surface point in the block (where meltwater pools). */
  lowestPoint(): THREE.Vector3 {
    let best = new THREE.Vector3(OX + NX / 2, 0, OZ + NZ / 2);
    let bestY = Infinity;
    for (let k = 2; k < GZ; k += 2) {
      for (let i = 2; i < GX; i += 2) {
        const x = OX + i * CELL, z = OZ + k * CELL;
        const y = this.surfaceY(x, z);
        if (y < bestY) { bestY = y; best.set(x, y, z); }
      }
    }
    return best;
  }

  // ---------- persistence ----------
  /** Quantized + run-length + base64. The smooth field compresses well;
   *  a worked pit is tens of KB, safe for localStorage. */
  encode(): string {
    const bytes: number[] = [];
    let runVal = -1, runLen = 0;
    const flush = () => {
      while (runLen > 0) {
        const n = Math.min(runLen, 255);
        bytes.push(n, runVal);
        runLen -= n;
      }
    };
    for (let n = 0; n < this.f.length; n++) {
      const diff = (this.f[n] as number) - (this.baseF[n] as number);
      const q = diff === 0 ? 25 : Math.round(clamp(diff, -2, 2) * 12.5) + 25;
      if (q === runVal) runLen++;
      else { flush(); runVal = q; runLen = 1; }
    }
    flush();
    return bytesToBase64(new Uint8Array(bytes));
  }

  decode(data: string): boolean {
    try {
      this.reset();
      const bin = atob(data);
      let pos = 0;
      for (let n = 0; n + 1 < bin.length; n += 2) {
        const count = bin.charCodeAt(n);
        const q = bin.charCodeAt(n + 1);
        const diff = (q - 25) / 12.5;
        for (let c = 0; c < count && pos < this.f.length; c++) {
          const v = clamp((this.baseF[pos] as number) + diff, -1, 1);
          this.f[pos++] = v;
          // a reloaded pit reads damp near its surface
          this.wet[pos - 1] = Math.abs(v) < 0.3 ? 0.3 : 0;
        }
      }
      if (pos < this.f.length * 0.9) { this.reset(); return false; }
      this.markAllDirty();
      return true;
    } catch {
      this.reset();
      return false;
    }
  }

  /** Legacy R3 save migration: melted voxel cells become a smoothed pit. */
  fromMeltedCells(cells: number[]) {
    this.reset();
    for (const cell of cells) {
      const cx = cellX(cell), cy = cellY(cell), cz = cellZ(cell);
      const i0 = cx * 3, j0 = 3 + cy * 3, k0 = cz * 3;
      for (let j = j0; j <= j0 + 3; j++)
        for (let k = k0; k <= k0 + 3; k++)
          for (let i = i0; i <= i0 + 3; i++) {
            if (i > GX || j > GY || k > GZ) continue;
            const id = this.index(i, j, k);
            this.f[id] = Math.min(this.f[id] as number, -0.55);
          }
    }
    // blur the steps away: the old square pit reloads as sculpted ice
    for (let pass = 0; pass < 7; pass++) {
      this.wet.fill(1);
      this.slump(0, GX, 0, GY, 0, GZ, 0.16);
    }
    for (let pass = 0; pass < 6; pass++) {
      this.columnSlump(0, GX, 0, GY, 0, GZ, 0.14);
    }
    this.wet.fill(0.25);
    this.markAllDirty();
  }

  // ---------- meshing (surface nets, chunked) ----------
  createMeshes(material: THREE.Material): THREE.Group {
    this.material = material;
    this.group = new THREE.Group();
    this.group.name = "iceMass";
    this.updateMeshes(10000, null);
    return this.group;
  }

  setCastShadow(on: boolean) {
    this.castShadow = on;
    for (const c of this.chunks) if (c) c.mesh.castShadow = on && (c.mesh.userData.topY as number) > -16;
  }

  /** Remesh up to `budget` dirty chunks, nearest to focus first. */
  updateMeshes(budget: number, focus: THREE.Vector3 | null) {
    if (!this.group || !this.material || this.dirty.size === 0) return;
    let ids = [...this.dirty];
    if (focus && ids.length > budget) {
      const centreOf = (id: number) => {
        const cx = id % NCX;
        const cz = Math.floor(id / NCX) % NCZ;
        const cy = Math.floor(id / (NCX * NCZ));
        return {
          x: OX + (cx * CHX + CHX / 2) * CELL,
          y: 1 - (cy * CHY + CHY / 2) * CELL,
          z: OZ + (cz * CHZ + CHZ / 2) * CELL,
        };
      };
      ids.sort((a, b) => {
        const ca = centreOf(a), cb = centreOf(b);
        const da = (ca.x - focus.x) ** 2 + (ca.y - focus.y) ** 2 + (ca.z - focus.z) ** 2;
        const db = (cb.x - focus.x) ** 2 + (cb.y - focus.y) ** 2 + (cb.z - focus.z) ** 2;
        return da - db;
      });
    }
    ids = ids.slice(0, budget);
    for (const id of ids) {
      this.dirty.delete(id);
      this.buildChunk(id);
    }
  }

  private ensureChunk(id: number): ChunkBuffers {
    let chunk = this.chunks[id] ?? null;
    if (chunk) return chunk;
    const capV = 1024, capI = 6144;
    chunk = {
      mesh: null as unknown as THREE.Mesh,
      pos: new Float32Array(capV * 3), nor: new Float32Array(capV * 3),
      col: new Float32Array(capV * 3), uv: new Float32Array(capV * 2),
      wet: new Float32Array(capV), idx: new Uint32Array(capI),
      capV, capI,
    };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(chunk.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("normal", new THREE.BufferAttribute(chunk.nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("color", new THREE.BufferAttribute(chunk.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("uv", new THREE.BufferAttribute(chunk.uv, 2).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aWet", new THREE.BufferAttribute(chunk.wet, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(chunk.idx, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, this.material as THREE.Material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const cy = Math.floor(id / (NCX * NCZ));
    mesh.userData.topY = 1 - cy * CHY * CELL;
    mesh.castShadow = this.castShadow && (mesh.userData.topY as number) > -16;
    chunk.mesh = mesh;
    this.chunks[id] = chunk;
    (this.group as THREE.Group).add(mesh);
    return chunk;
  }

  private growChunk(chunk: ChunkBuffers, needV: number, needI: number) {
    if (needV > chunk.capV) {
      let cap = chunk.capV;
      while (cap < needV) cap *= 2;
      const grow = (old: Float32Array, item: number) => {
        const next = new Float32Array(cap * item);
        next.set(old);
        return next;
      };
      chunk.pos = grow(chunk.pos, 3);
      chunk.nor = grow(chunk.nor, 3);
      chunk.col = grow(chunk.col, 3);
      chunk.uv = grow(chunk.uv, 2);
      chunk.wet = grow(chunk.wet, 1);
      chunk.capV = cap;
      const geo = chunk.mesh.geometry;
      geo.setAttribute("position", new THREE.BufferAttribute(chunk.pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("normal", new THREE.BufferAttribute(chunk.nor, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("color", new THREE.BufferAttribute(chunk.col, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("uv", new THREE.BufferAttribute(chunk.uv, 2).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("aWet", new THREE.BufferAttribute(chunk.wet, 1).setUsage(THREE.DynamicDrawUsage));
    }
    if (needI > chunk.capI) {
      let cap = chunk.capI;
      while (cap < needI) cap *= 2;
      const next = new Uint32Array(cap);
      next.set(chunk.idx);
      chunk.idx = next;
      chunk.capI = cap;
      chunk.mesh.geometry.setIndex(new THREE.BufferAttribute(chunk.idx, 1).setUsage(THREE.DynamicDrawUsage));
    }
  }

  private buildChunk(id: number) {
    const cx = id % NCX;
    const cz = Math.floor(id / NCX) % NCZ;
    const cy = Math.floor(id / (NCX * NCZ));
    const i0 = cx * CHX, i1 = Math.min(i0 + CHX, GX);
    const j0 = cy * CHY, j1 = Math.min(j0 + CHY, GY);
    const k0 = cz * CHZ, k1 = Math.min(k0 + CHZ, GZ);
    const chunk = this.ensureChunk(id);
    // uniform chunk (all solid or all air): no surface to extract
    let mn = Infinity, mx = -Infinity;
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const v = this.f[this.index(i, j, k)] as number;
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
    if (mn >= 0 || mx < 0) {
      chunk.mesh.geometry.setDrawRange(0, 0);
      chunk.mesh.visible = false;
      return;
    }
    const vertexCache = new Map<number, number>();
    let vCount = 0;
    let iCount = 0;
    const tmpN = new THREE.Vector3();
    const tmpC = new THREE.Color();

    const cellVertex = (i: number, j: number, k: number): number => {
      if (i < 0 || j < 0 || k < 0 || i >= GX || j >= GY || k >= GZ) return -1;
      const key = (j * GZ + k) * GX + i;
      const cached = vertexCache.get(key);
      if (cached !== undefined) return cached;
      // average the edge crossings of this cell
      let px = 0, py = 0, pz = 0, crossings = 0, wetSum = 0;
      let sign = 0;
      const cornerVals: number[] = [];
      for (let dj = 0; dj <= 1; dj++)
        for (let dk = 0; dk <= 1; dk++)
          for (let di = 0; di <= 1; di++) {
            const v = this.f[this.index(i + di, j + dj, k + dk)] as number;
            cornerVals.push(v);
            sign += v >= 0 ? 1 : -1;
            wetSum += this.wet[this.index(i + di, j + dj, k + dk)] as number;
          }
      if (sign === 8 || sign === -8) {
        vertexCache.set(key, -1);
        return -1;
      }
      const corner = (di: number, dj: number, dk: number) =>
        cornerVals[(dj * 2 + dk) * 2 + di] as number;
      for (const [ai, aj, ak, bi, bj, bk] of CELL_EDGES) {
        const va = corner(ai, aj, ak);
        const vb = corner(bi, bj, bk);
        if ((va >= 0) === (vb >= 0)) continue;
        const t = va / (va - vb);
        px += OX + (i + ai + (bi - ai) * t) * CELL;
        py += 1 - (j + aj + (bj - aj) * t) * CELL;
        pz += OZ + (k + ak + (bk - ak) * t) * CELL;
        crossings++;
      }
      if (crossings === 0) {
        vertexCache.set(key, -1);
        return -1;
      }
      px /= crossings; py /= crossings; pz /= crossings;
      const wetAvg = clamp(wetSum / 8, 0, 1);
      // normal from grid neighbours of the cell (cheap, smooth enough)
      const gi = clamp(i, 1, GX - 1), gj = clamp(j, 1, GY - 1), gk = clamp(k, 1, GZ - 1);
      tmpN.set(
        (this.f[this.index(gi - 1, gj, gk)] as number) - (this.f[this.index(gi + 1, gj, gk)] as number),
        (this.f[this.index(gi, gj + 1, gk)] as number) - (this.f[this.index(gi, gj - 1, gk)] as number),
        (this.f[this.index(gi, gj, gk - 1)] as number) - (this.f[this.index(gi, gj, gk + 1)] as number),
      );
      if (tmpN.lengthSq() < 1e-8) tmpN.set(0, 1, 0);
      tmpN.normalize();
      strataColor(px, py, pz, wetAvg, tmpC);
      this.growChunk(chunk, vCount + 1, iCount);
      const vi = vCount++;
      chunk.pos[vi * 3] = px; chunk.pos[vi * 3 + 1] = py; chunk.pos[vi * 3 + 2] = pz;
      chunk.nor[vi * 3] = tmpN.x; chunk.nor[vi * 3 + 1] = tmpN.y; chunk.nor[vi * 3 + 2] = tmpN.z;
      chunk.col[vi * 3] = tmpC.r; chunk.col[vi * 3 + 1] = tmpC.g; chunk.col[vi * 3 + 2] = tmpC.b;
      // dominant-axis UV so the ice PBR never stretches down a wall
      const ax = Math.abs(tmpN.x), ay = Math.abs(tmpN.y), az = Math.abs(tmpN.z);
      if (ay >= ax && ay >= az) { chunk.uv[vi * 2] = px * 0.15; chunk.uv[vi * 2 + 1] = pz * 0.15; }
      else if (ax >= az) { chunk.uv[vi * 2] = pz * 0.15; chunk.uv[vi * 2 + 1] = py * 0.15; }
      else { chunk.uv[vi * 2] = px * 0.15; chunk.uv[vi * 2 + 1] = py * 0.15; }
      chunk.wet[vi] = wetAvg;
      vertexCache.set(key, vi);
      return vi;
    };

    const quad = (a: number, b: number, c: number, d: number) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      this.growChunk(chunk, vCount, iCount + 6);
      chunk.idx[iCount++] = a; chunk.idx[iCount++] = b; chunk.idx[iCount++] = c;
      chunk.idx[iCount++] = a; chunk.idx[iCount++] = c; chunk.idx[iCount++] = d;
    };

    for (let j = j0; j < j1; j++) {
      for (let k = k0; k < k1; k++) {
        for (let i = i0; i < i1; i++) {
          const v0 = this.f[this.index(i, j, k)] as number;
          // x edge
          const vx = this.f[this.index(i + 1, j, k)] as number;
          if ((v0 >= 0) !== (vx >= 0)) {
            const a = cellVertex(i, j, k), b = cellVertex(i, j - 1, k);
            const c = cellVertex(i, j - 1, k - 1), d = cellVertex(i, j, k - 1);
            if (v0 < 0) quad(a, b, c, d); else quad(a, d, c, b);
          }
          // y edge (sample rows run downward)
          const vy = this.f[this.index(i, j + 1, k)] as number;
          if ((v0 >= 0) !== (vy >= 0)) {
            const a = cellVertex(i, j, k), b = cellVertex(i, j, k - 1);
            const c = cellVertex(i - 1, j, k - 1), d = cellVertex(i - 1, j, k);
            if (v0 < 0) quad(a, b, c, d); else quad(a, d, c, b);
          }
          // z edge
          const vz = this.f[this.index(i, j, k + 1)] as number;
          if ((v0 >= 0) !== (vz >= 0)) {
            const a = cellVertex(i, j, k), b = cellVertex(i - 1, j, k);
            const c = cellVertex(i - 1, j - 1, k), d = cellVertex(i, j - 1, k);
            if (v0 < 0) quad(a, b, c, d); else quad(a, d, c, b);
          }
        }
      }
    }

    const geo = chunk.mesh.geometry;
    geo.setDrawRange(0, iCount);
    chunk.mesh.visible = iCount > 0;
    for (const name of ["position", "normal", "color", "uv", "aWet"]) {
      const attr = geo.getAttribute(name) as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
    if (geo.index) geo.index.needsUpdate = true;
  }

  dispose() {
    for (const c of this.chunks) {
      if (c) c.mesh.geometry.dispose();
    }
    this.chunks = [];
    this.group?.clear();
  }
}

// Strata palette: white snow at the surface deepening through blue ice to
// near-black bedrock blue, with banding seams, trapped-bubble noise, wet
// slush saturation, a warm hint around buried finds, and the dark seal
// over the Sleeper chamber.
const STRATA: [number, THREE.Color][] = [
  [0, new THREE.Color(0xbfdff2)], // wind-packed snow over blue ice
  [0.45, new THREE.Color(0x9fd0ee)],
  [1.4, new THREE.Color(0x7fbde6)],
  [2.5, new THREE.Color(0x9fd8f7)],
  [5, new THREE.Color(0x74c2f0)],
  [11, new THREE.Color(0x4aa6e2)],
  [17, new THREE.Color(0x338ccd)],
  [22, new THREE.Color(0x2876b0)],
  [28, new THREE.Color(0x1f6396)],
  [35, new THREE.Color(0x184f7c)],
  [42, new THREE.Color(0x123a5c)],
];
const SLUSH = new THREE.Color(0x1488c8);
const SHEET_BLUE = new THREE.Color(0x63b4e4);
const FIND_GLOW = new THREE.Color(0xd9a94e);
const SEAL = new THREE.Color(0x10334d);

function strataColor(x: number, y: number, z: number, wet: number, out: THREE.Color): THREE.Color {
  const depth = clamp(-y, 0, 42);
  let lo = STRATA[0] as [number, THREE.Color];
  let hi = STRATA[STRATA.length - 1] as [number, THREE.Color];
  for (let s = 0; s < STRATA.length - 1; s++) {
    const a = STRATA[s] as [number, THREE.Color];
    const b = STRATA[s + 1] as [number, THREE.Color];
    if (depth >= a[0] && depth <= b[0]) { lo = a; hi = b; break; }
  }
  const t = hi[0] > lo[0] ? (depth - lo[0]) / (hi[0] - lo[0]) : 0;
  out.copy(lo[1]).lerp(hi[1], t);
  // strata banding + thin darker seams, warped by noise so they undulate
  const warp = noise2(x * 0.55 + 3, z * 0.55) * 0.35;
  // banding/seams/grain fade out in the top snow so the unmelted sheet
  // stays clean snow, not a checkered tile; they return in the blue ice
  const detail = smoothstep(0.08, 1.25, depth);
  const band = Math.sin((depth + warp) * 2.4) * 0.045 * detail;
  const seamPhase = Math.abs(((depth + warp) / 1.45) % 1 - 0.5);
  const seam = smoothstep(0.42, 0.5, seamPhase) * 0.2 * detail;
  // trapped bubbles / crystal grain, plus broad soft tonal drift on top
  const grain = noise2(x * 3.1 + depth * 1.7, z * 3.1 - depth) * 0.075 * detail +
    noise2(x * 0.23 + 11, z * 0.23 - 5) * 0.028;
  out.multiplyScalar(1 + band - seam + grain);
  // unmelted sheet detail: wind-ridge shading in the yard sastrugi
  // direction and soft blue-ice patches showing through thin snow, so
  // the surface reads as worked ice, never a flat white rectangle
  if (depth < 0.9) {
    const sheetT = 1 - depth / 0.9;
    const ridge = Math.sin(x * 0.5 + z * 1.65 + noise2(x * 0.14, z * 0.14) * 3.2);
    out.multiplyScalar(1 + ridge * 0.085 * sheetT);
    const patch = noise2(x * 0.19 + 23, z * 0.19 - 14);
    if (patch > 0.05) out.lerp(SHEET_BLUE, Math.min(0.62, (patch - 0.05) * 1.15) * sheetT);
    const bubble = noise2(x * 2.3 - 6, z * 2.3 + depth * 2);
    out.multiplyScalar(1 + bubble * 0.03 * sheetT);
  }
  // wet slush: saturated, darker, bluer where heat has been
  if (wet > 0.02) {
    out.lerp(SLUSH, wet * (depth < 2 ? 0.42 : 0.55));
    out.multiplyScalar(1 - wet * 0.14);
  }
  // warm mineral hint as a find nears exposure
  for (const fd of FINDS) {
    const c = cellCenter(fd.x, fd.y, fd.z);
    if (Math.abs(y - c.y) > 0.85 || Math.abs(x - c.x) > 0.85 || Math.abs(z - c.z) > 0.85) continue;
    const d = Math.hypot(x - c.x, y - c.y, z - c.z);
    if (d < 0.85) out.lerp(FIND_GLOW, (1 - d / 0.85) * 0.38);
  }
  // dense seal over the Sleeper chamber roof
  const sealY = -34.2; // BUILD R24 enlarged Sleeper chamber
  if (Math.abs(y - sealY) < 1.1) {
    const c = cellCenter(8, 38, 8);
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 4.4) out.lerp(SEAL, 0.55 * (1 - Math.abs(y - sealY) / 1.1));
  }
  return out;
}
