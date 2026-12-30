// BUILD R28: every visible asset in the
// game is an own Blender model (scripts/blender/build_all.py),
// stylized-clean PBR with procedural painted textures packed into
// single-file glTF, merged by material per asset. This module is the
// loader: templates are cached, clones share geometry/materials, and
// instanced parts (timber, planks, bulbs, lamps, landscape units)
// extract baked geometry + material from the template nodes.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import stationModuleUrl from "./assets/models/blender/station_module.gltf";
import terminalUrl from "./assets/models/blender/terminal.gltf";
import waterTankUrl from "./assets/models/blender/water_tank.gltf";
import workLightUrl from "./assets/models/blender/work_light.gltf";
import antennaMastUrl from "./assets/models/blender/antenna_mast.gltf";
import stringPoleUrl from "./assets/models/blender/string_pole.gltf";
import flagUrl from "./assets/models/blender/flag.gltf";
import fencePostUrl from "./assets/models/blender/fence_post.gltf";
import bulbUrl from "./assets/models/blender/bulb.gltf";
import crateMilitaryUrl from "./assets/models/blender/crate_military.gltf";
import crateWoodUrl from "./assets/models/blender/crate_wood.gltf";
import barrelRedUrl from "./assets/models/blender/barrel_red.gltf";
import barrelBlueUrl from "./assets/models/blender/barrel_blue.gltf";
import generatorUrl from "./assets/models/blender/generator.gltf";
import jerrycanUrl from "./assets/models/blender/jerrycan.gltf";
import propaneBottleUrl from "./assets/models/blender/propane_bottle.gltf";
import toolboxUrl from "./assets/models/blender/toolbox.gltf";
import containerUrl from "./assets/models/blender/container.gltf";
import hangingLampUrl from "./assets/models/blender/hanging_lamp.gltf";
import palletUrl from "./assets/models/blender/pallet.gltf";
import padUrl from "./assets/models/blender/pad.gltf";
import crateLockUrl from "./assets/models/blender/crate_lock.gltf";
import lampRackUrl from "./assets/models/blender/lamp_rack.gltf";
import geoPipeUrl from "./assets/models/blender/geo_pipe.gltf";
import volcanoUrl from "./assets/models/blender/volcano.gltf";
import mirrorDiscUrl from "./assets/models/blender/mirror_disc.gltf";
import starOrbUrl from "./assets/models/blender/star_orb.gltf";
import thermalChargeUrl from "./assets/models/blender/thermal_charge.gltf";
import signpostUrl from "./assets/models/blender/signpost.gltf";
import dischargeLineUrl from "./assets/models/blender/discharge_line.gltf";
import hosesUrl from "./assets/models/blender/hoses.gltf";
import melterBaseUrl from "./assets/models/blender/melter_base.gltf";
import melterWingUrl from "./assets/models/blender/melter_wing.gltf";
import melterT2Url from "./assets/models/blender/melter_t2.gltf";
import melterT3Url from "./assets/models/blender/melter_t3.gltf";
import melterT4Url from "./assets/models/blender/melter_t4.gltf";
import melterT5Url from "./assets/models/blender/melter_t5.gltf";
import timberBeamUrl from "./assets/models/blender/timber_beam.gltf";
import timberPlankUrl from "./assets/models/blender/timber_plank.gltf";
import cavernLampUrl from "./assets/models/blender/cavern_lamp.gltf";
import crystalClusterUrl from "./assets/models/blender/crystal_cluster.gltf";
import specimenClusterUrl from "./assets/models/blender/specimen_cluster.gltf";
import plinthUrl from "./assets/models/blender/plinth.gltf";
import statueFigureUrl from "./assets/models/blender/statue_figure.gltf";
import deadTreeUrl from "./assets/models/blender/dead_tree.gltf";
import iceplantUrl from "./assets/models/blender/iceplant.gltf";
// R30: static sleeper.gltf retired, hero rig below replaces it
import icebergUrl from "./assets/models/blender/iceberg.gltf";
import iceSlabUrl from "./assets/models/blender/ice_slab.gltf";
import rockChunkUrl from "./assets/models/blender/rock_chunk.gltf";
import driftRidgeUrl from "./assets/models/blender/drift_ridge.gltf";
import sastrugiUrl from "./assets/models/blender/sastrugi.gltf";
import findsAtlasUrl from "./assets/models/blender/finds_atlas.gltf";
import penguinUrl from "./assets/models/blender/penguin.gltf";
import sealUrl from "./assets/models/blender/seal.gltf";
import skuaUrl from "./assets/models/blender/skua.gltf";
import whaleUrl from "./assets/models/blender/whale.gltf";
import sleeperHeroUrl from "./assets/models/blender/sleeper_hero.gltf";
import sleeperChamberUrl from "./assets/models/blender/sleeper_chamber.gltf";

export const BLENDER = {
  stationModule: stationModuleUrl,
  terminal: terminalUrl,
  waterTank: waterTankUrl,
  workLight: workLightUrl,
  antennaMast: antennaMastUrl,
  stringPole: stringPoleUrl,
  flag: flagUrl,
  fencePost: fencePostUrl,
  bulb: bulbUrl,
  crateMilitary: crateMilitaryUrl,
  crateWood: crateWoodUrl,
  barrelRed: barrelRedUrl,
  barrelBlue: barrelBlueUrl,
  generator: generatorUrl,
  jerrycan: jerrycanUrl,
  propaneBottle: propaneBottleUrl,
  toolbox: toolboxUrl,
  container: containerUrl,
  hangingLamp: hangingLampUrl,
  pallet: palletUrl,
  pad: padUrl,
  crateLock: crateLockUrl,
  lampRack: lampRackUrl,
  geoPipe: geoPipeUrl,
  volcano: volcanoUrl,
  mirrorDisc: mirrorDiscUrl,
  starOrb: starOrbUrl,
  thermalCharge: thermalChargeUrl,
  signpost: signpostUrl,
  dischargeLine: dischargeLineUrl,
  hoses: hosesUrl,
  melterBase: melterBaseUrl,
  melterWing: melterWingUrl,
  melterT2: melterT2Url,
  melterT3: melterT3Url,
  melterT4: melterT4Url,
  melterT5: melterT5Url,
  timberBeam: timberBeamUrl,
  timberPlank: timberPlankUrl,
  cavernLamp: cavernLampUrl,
  crystalCluster: crystalClusterUrl,
  specimenCluster: specimenClusterUrl,
  plinth: plinthUrl,
  statueFigure: statueFigureUrl,
  deadTree: deadTreeUrl,
  iceplant: iceplantUrl,
  iceberg: icebergUrl,
  iceSlab: iceSlabUrl,
  rockChunk: rockChunkUrl,
  driftRidge: driftRidgeUrl,
  sastrugi: sastrugiUrl,
  findsAtlas: findsAtlasUrl,
  penguin: penguinUrl,
  seal: sealUrl,
  skua: skuaUrl,
  whale: whaleUrl,
  sleeperHero: sleeperHeroUrl,
  sleeperChamber: sleeperChamberUrl,
} as const;

const loader = new GLTFLoader();
const templates = new Map<string, Promise<THREE.Group>>();

export function loadTemplate(url: string): Promise<THREE.Group> {
  let pending = templates.get(url);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      loader.load(url, (gltf) => {
        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat && "envMapIntensity" in mat) mat.envMapIntensity = 0.55;
          }
        });
        resolve(gltf.scene);
      }, undefined, reject);
    });
    templates.set(url, pending);
  }
  return pending;
}

export interface PlaceOpts {
  x?: number; y?: number; z?: number;
  ry?: number; rx?: number; rz?: number;
  scale?: number;
  scaleXYZ?: [number, number, number];
  shadow?: boolean;
}

/** Clone a Blender asset into a parent at a game-space transform.
 *  Resolves with the placed group (null if the load failed; the game
 *  keeps running, colliders are independent of the visuals). */
export async function placeBlender(
  parent: THREE.Object3D, url: string, opts: PlaceOpts = {},
): Promise<THREE.Group | null> {
  try {
    const template = await loadTemplate(url);
    const obj = template.clone(true);
    obj.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
    obj.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
    if (opts.scaleXYZ) obj.scale.set(...opts.scaleXYZ);
    else if (opts.scale !== undefined) obj.scale.setScalar(opts.scale);
    if (opts.shadow === false) {
      obj.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (mesh.isMesh) mesh.castShadow = false;
      });
    }
    parent.add(obj);
    return obj;
  } catch (err) {
    console.warn("[melt] blender asset failed", url, err);
    return null;
  }
}

/** Baked geometry + material of one named node (or the first mesh),
 *  for InstancedMesh parts. Node transform is baked into geometry. */
export async function instancedPart(
  url: string, nodeName?: string,
): Promise<{ geometry: THREE.BufferGeometry; material: THREE.Material } | null> {
  try {
    const template = await loadTemplate(url);
    let found: THREE.Mesh | null = null;
    template.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (nodeName ? mesh.name === nodeName : !found) found = mesh;
    });
    if (!found) return null;
    const mesh = found as THREE.Mesh;
    mesh.updateWorldMatrix(true, false);
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    return { geometry, material: mesh.material as THREE.Material };
  } catch (err) {
    console.warn("[melt] blender instanced part failed", url, err);
    return null;
  }
}

/** Clone the named node group of an atlas (finds: "<id>__<material>"). */
export async function cloneAtlasGroup(
  url: string, prefix: string,
): Promise<THREE.Group | null> {
  try {
    const template = await loadTemplate(url);
    const grp = new THREE.Group();
    template.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh.name.startsWith(prefix + "__")) {
        const clone = mesh.clone();
        clone.position.copy(mesh.position);
        clone.rotation.copy(mesh.rotation);
        clone.scale.copy(mesh.scale);
        grp.add(clone);
      }
    });
    return grp.children.length ? grp : null;
  } catch (err) {
    console.warn("[melt] blender atlas group failed", url, prefix, err);
    return null;
  }
}

/** Synchronous atlas clone once the template is warm (pickups). */
export function cloneAtlasGroupSync(
  template: THREE.Group, prefix: string,
): THREE.Group | null {
  const grp = new THREE.Group();
  template.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.name.startsWith(prefix + "__")) {
      const clone = mesh.clone();
      clone.position.copy(mesh.position);
      clone.rotation.copy(mesh.rotation);
      clone.scale.copy(mesh.scale);
      grp.add(clone);
    }
  });
  return grp.children.length ? grp : null;
}
