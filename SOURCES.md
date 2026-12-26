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

BUILD R5 (visual dial-in) added no new assets: grade, steam shader, light pools, flag cloth, icicles and dressing detail are code over the CC0 assets above.

BUILD R6 (hero tool viewmodels) added no new assets: the seven tool props
are fitted geometry (lathe profiles, rounded boxes, tubes, torus rings,
faceted rock/plasma) dressed in the CC0 PBR sets above, with canvas-drawn
brand plates, warning decals, gauge faces and screens. Tool-only
viewmodels, no hands.
- BUILD R6 weather/sound: snow-crunch footsteps from "42 Snow and Gravel
  Footsteps" by Corsica_S via OpenGameArt (CC0),
  https://opengameart.org/content/42-snow-and-gravel-footsteps — five
  snow-and-ice steps converted to MP3 (step1-5.mp3). Generator/tool hum
  from "Steam boiler sound loop" by bart via OpenGameArt (CC0),
  https://opengameart.org/content/steam-boiler-sound-loop — trimmed and
  faded to a 9 s loop (generator.mp3), pitch-shifted per tool tier.
  Wind, crack, drip, splash, steam, rumble, click, coin, chime and
  heartbeat are the earlier OpenGameArt CC0 files above, now panned and
  lowpassed for distance/depth. No Sonniss/BOOM/Soundly raw files, no
  synthesized stand-ins; a dedicated flag-flap and hair-dryer recording
  under a clear CC0 license was not found, so flag flap reuses the CC0
  click at low gain in gusts and tool voice layers the CC0 steam hiss
  with the pitched generator hum.
