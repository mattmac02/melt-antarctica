# Asset provenance

All assets are CC0 (public domain dedication), safe to redistribute in this
public repository. Downloaded 2026-12-25. Models/textures were resized and
packed as single-file glTF for static hosting; sounds converted to MP3.
BUILD R2 added the generator/jerrycan/propane/crate/barrel models, the
Belfast sunset sky, and the corrugated/painted/blue-metal/snow PBR sets.

## Models, sky and PBR textures: Poly Haven (CC0) https://polyhaven.com/license
- old_military_crate, wooden_crate_01, barrel_03, Barrel_01,
  industrial_pastic_container, hanging_industrial_lamp, barrel_stove,
  portable_generator, metal_jerrycan, propane_tank,
  dead_tree_trunk, gothic_statue, bronze_whale_statue,
  crystalline_iceplant, metal_toolbox
  (https://polyhaven.com/a/<name>)
- belfast_sunset_puresky HDRI, tonemapped JPG resized to 2048x1024,
  used as background and PMREM environment lighting
  (https://polyhaven.com/a/belfast_sunset_puresky)
- PBR textures (1k, resized 512): corrugated_iron_02, rusty_painted_metal,
  blue_metal_plate, snow_02 (https://polyhaven.com/a/<name>)

## PBR textures: ambientCG (CC0) https://ambientcg.com/license
- Ice001 (ice), Rock035 (rock)
  (https://ambientcg.com/view?id=<id>)

## Recorded sounds: OpenGameArt (CC0) https://opengameart.org
- wind: /content/wind-whoosh-loop
- crack: /content/75-cc0-breaking-falling-hit-sfx
- drip, splash: /content/dripping-water-loop
- steam: /content/steam-release-sounds
- click: /content/51-ui-sound-effects-buttons-switches-and-clicks
- coin: /content/rpg-sound-pack
- rumble: /content/cave-in
- heartbeat: /content/heartbeat-sounds
- chime: /content/magic-words-healing-sound-effect

Procedural work is limited to fitted structure and terrain dressed in the
sourced PBR materials above: displaced snowfield/shoreline/mountain
terrain with sastrugi, pressure ridges and cracks, drift-ridge geometry
banked to walls, faceted iceberg/slab geometry, hut shell, lathe tank
ends, markers and particles. BUILD R3 removed all
sphere/capsule/cone primitive construction from the scene. BUILD R4
replaced the voxel ice with one continuous signed-distance ice mass
(surface-nets meshing, strata vertex colours) dressed in the ambientCG
ice PBR above. No new assets were added in R3 or R4; the R3 black-ground
fix was code-only (bright placeholder
textures swapped for the real PBR maps on load, and a corrected
software-renderer detector). No Sonniss/BOOM/Soundly files are committed
(not redistributable in a public repo). No CC BY-NC material is used.
