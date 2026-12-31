# Asset provenance

All assets are CC0 (public domain dedication), safe to redistribute in this
public repository. Downloaded 2026-12-25. Models/textures were resized and
packed as single-file glTF for static hosting; sounds converted to MP3.
BUILD R2 added the generator/jerrycan/propane/crate/barrel models, the
Belfast sunset sky, and the corrugated/painted/blue-metal/snow PBR sets.

## BUILD R31 - bigger cathedral, rebuilt Sleeper (own Blender work)

sleeper_hero.gltf rebuilt as one smooth continuous body (global
taper profile slices, countershaded belly, socketed eyes, teeth,
barbels, tapered fins/fluke, new mottled "sleeper" hide texture
family in scripts/blender/lib.py) and sleeper_chamber.gltf
scaled to 44 x 35 m under a 23 m dome. Own work from
scripts/blender/assets_sleeper.py; no external asset added.

## BUILD R30 - Sleeper cathedral (own Blender work)

sleeper_hero.gltf (segmented 21 m Sleeper rig: head/neck/body/tail
segments, fins, fluke, glowing eyes and flank seams) and
sleeper_chamber.gltf (cathedral shell, pillar ring, vault ribs,
timber gate, causeway, warm core pool) are own work from
scripts/blender/assets_sleeper.py, same procedural texture families
as R28. No external asset added.

## BUILD R28 - own Blender models

All visible models in BUILD R28 are own work, generated
headless in Blender 4.2.9 from scripts/blender/ (build_all.py):
station module, terminal, tank, melters and tier layers, props,
tier kit, cavern timber/entities, finds atlas, wildlife, Sleeper,
landscape units. Textures are procedural (numpy-painted panel,
metal, wood, snow, ice, rock, hide, feather, fabric) packed into
each glTF; no external asset is used. The CC0 models listed below
are unimported in the preview and kept only for revert. Sky, PBR
terrain textures, sounds and type remain as credited below.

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

## Penguin model: Mint (CC0 1.0) https://mint.gg/free-3d-models/low-poly-penguin
- Low Poly Penguin, CC0 1.0 Universal, downloaded 2026-12-26 as GLB
  and converted losslessly to single-file glTF (embedded buffer) for
  static hosting. BUILD R23 shoreline wildlife.

## PBR textures: ambientCG (CC0) https://ambientcg.com/license
- Ice001 (ice), Rock035 (rock)
  (https://ambientcg.com/view?id=<id>)
- Wood058 (wood grain albedo/normal/roughness, 1K resized 512,
  downloaded 2026-12-28; BUILD R24 cavern timber + yard wood,
  replacing the pale painted-metal set that read white on beams)
  (https://ambientcg.com/view?id=Wood058)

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

BUILD R7 (external tool models) replaced the custom-built tool bodies with
real CC0 models from external asset systems, dressed with fitted detail
(frost, brand plates, gauges, cords, glow). Downloaded 2026-12-25, packed
as single-file glTF like the models above (textures resized to 512-768px).
Every licence was verified on the model's own page before download.
- Tier 0 Hair Dryer: "Hair Dryer" by CreativeTrio via Poly Pizza,
  Public Domain (CC0), https://poly.pizza/m/B5nWfdzHzO
  (tool_hair_dryer.gltf). No CC0 hair dryer exists on Poly Haven,
  Sketchfab (CC0 + downloadable) or OpenGameArt; checked 2026-12-25.
- Tier 1 Propane Torch: Poly Haven propane_torch (CC0),
  https://polyhaven.com/a/propane_torch (tool_propane_torch.gltf)
- Tier 2 Industrial Heat Lamps: Poly Haven flood_lights (CC0),
  https://polyhaven.com/a/flood_lights — pruned to the twin-head floor
  unit only (tool_flood_lights.gltf)
- Tier 3 Geothermal Tap: Poly Haven brass_blowtorch (CC0),
  https://polyhaven.com/a/brass_blowtorch (tool_brass_blowtorch.gltf)
- Tier 4 Volcano Vent: Poly Haven moon_rock_01 (CC0),
  https://polyhaven.com/a/moon_rock_01 — LOD1 only, with fitted lava
  cracks, iron bands and obsidian nozzle (tool_moon_rock.gltf)
- Tier 5 Orbital Mirrors: "Lightning Gun" by Quaternius via Poly Pizza,
  Public Domain (CC0), https://poly.pizza/m/Nl8qWErOw2
  (tool_lightning_gun.gltf), plus fitted dish, solar wings, holo ring.
- Tier 6 Captured Star: "Ray Gun" by Quaternius via Poly Pizza,
  Public Domain (CC0), https://poly.pizza/m/DIcib0mihf
  (tool_ray_gun.gltf), plus fitted glass jar, faceted star core and
  containment rings. No CC0 glass-jar/containment model was found
  (Poly Pizza jar candidates were CC BY), so the jar stays fitted
  geometry over the external ray-gun body.
Kenney (Blaster Kit, CC0) and KayKit were checked; Kenney's download is
behind a donation dialog with no direct file URL, and KayKit has no
tool/gun pack, so Quaternius via Poly Pizza covers the sci-fi tiers.
The R6 fitted-geometry tools remain in src as the instant fallback while
models load. No CC BY or CC BY-NC material is used anywhere.

BUILD R8 (sound fetch fix) added no new assets. Root cause of the live
"fetch wind HTTP 414" error: the Pages bundle inlined every .mp3 as a
base64 data URI and the audio engine passed that ~110k-character URI to
fetch() (the packaging left the bundler's "./" prefix in front of
the data URI, so it resolved as a giant relative path; inlined
textures were broken the same way), which was rejected as URI Too
Long. Packaging now strips that prefix. Sounds stay inlined
(binary files cannot be pushed through the UTF-8-only GitHub
connector), and the engine now base64-decodes data URIs locally to an
ArrayBuffer instead of fetching them, so inlined audio can never hit
a URL length limit again. Test sound also waits for the wind loop to
actually start before reporting engine state.

BUILD R10 (ghost-layer fix) added no new assets: the melt apron is now a
true ring with no geometry over the block, the ocean is a north-only
plane that no longer runs under the pit, the shaft is four wall planes
with no ceiling face, and terrain triangles touching the melt block are
removed instead of sloping across the shaft.

BUILD R11 (yard props + collision) added no new assets. The meltwater
tank stays fitted pressure-vessel geometry (lathe dished ends) over a
canvas-drawn painted-metal skin (seams, rivets, rust, frost) with the
sourced painted-metal normal map; crates/barrels/generator/jerrycans
are the Poly Haven CC0 models above, now fitted by footprint as well
as height and dressed with fitted pallets, pads, straps, stencils and
snow caps. Every solid yard prop has a matching collider.

BUILD R12 (shack refinement + tank end caps) added no new assets. The
tank's see-through ends were inverted lathe winding (crown-to-rim
profile) backface-culling both dished caps; the profile now runs
rim-to-crown with a closed shell and double-sided skin, plus a bolted
manway west and data plate east. The shack's shine was roughness maps
multiplying the scalar (blue band effective roughness ~0.16); hut
paint is now matte (roughness 0.85-0.95, near-zero metalness, low env
reflection, corrugation normal relief kept) with code-built battens,
fascia/barge trim, gutter and downspout, deck planks, door
ironmongery, chimney flashing, louvred vent, roof antenna, a south
lean-to store with latched hatch and firewood, frost-edged windows,
and drifts banked against the walls.

BUILD R13 (Drift Catcher Melter) added no new assets. The barrel-stove
auto-heater model is retired; each auto-heater is now a skid-mounted
industrial snow melter built from fitted geometry over the sourced PBR
materials above (painted-metal normal relief, snow), with canvas-drawn
housing skins (seams, rivets, rust, frost, warnings) and control-panel
face, like the R11 tank skin. A slatted drift-fence wing and flared
capture panels face the prevailing drift wind and funnel blowing snow
into the hopper; the pile, auger, burner glow and steam follow the
existing gust system, and the sizzle reuses the recorded CC0 drip and
steam clips. Units are built synchronously with the scene, so a bought
melter is never invisible while a model loads.

BUILD R14 (station research module, Proposal A) added no new assets.
The shack is rebuilt as an Antarctic research module from fitted
geometry over the sourced PBR materials above (painted-metal normal
relief, snow), with canvas-drawn insulated-panel skins (riveted seams,
international-orange band and corner fields, frost, rust) like the
R11 tank and R13 melter skins. Porthole glass reuses the warm interior
window texture. Footprint, east deck, entry steps, door lane, chimney
position and colliders are preserved from the R12 shack.

BUILD R17 (caverns and lore) added no new assets. Logbook, supply
crate and brass key pickups are fitted geometry over the sourced
materials above (real toolbox/crate models swap in when loaded);
cavern seam glow, crystal clusters and Sleeper lighting are code.

BUILD R16 (gameplay loop + throwable thermal charges) added no new
assets. The charge canister is fitted geometry (station orange/cream,
glowing core band, pin ring, fins) over the sourced materials above;
arc preview, projectile physics and objective/goal guidance are code.

BUILD R15 (Drift Catcher visual tiers + godmode) added no new assets.
The four melter units gain merged fitted-geometry upgrade snapshots
over the sourced PBR materials above (bigger capture scoops, cream
insulated housing matching the R14 module, twin stacks, auger
housing, gauge/light cluster, flagship capture wings, glowing core
window, beacon, overdrive trim) with canvas label plates. Melter
parts are static; only the shared steam pool still spawns. Godmode
(?god=1) is code only: fly/no-clip, cavern teleports and an SVG
cavern map sampled from the ice field.

BUILD R18 (balance and ending) added no new assets: offline earnings
removed, economy curves retuned, staged Sleeper wake reveal and
ending stats are code over the assets above.

BUILD R19 (final polish and ship checklist) added no new assets:
credits screen, settings with fps readout, journal tabs, and save
export/import are code. The bundled Barlow Condensed typeface (500/600/700/800
woff2, inlined, from Google Fonts) is licensed under the SIL Open Font License 1.1;
it is the only non-CC0 asset and is redistributable under the OFL.

BUILD R27 (own Blender tool models) replaces all seven R7 external CC0
tool models with models generated for this game in Blender (headless,
stylized-clean PBR, bevels, smart UVs), exported as single-file text
glTF with the buffer embedded as base64. No external licence applies
to the tools any more. Each model is under 15k triangles:
- Tier 0 Hair Dryer: tool_hair_dryer.gltf, 11,724 triangles
- Tier 1 Propane Torch: tool_propane_torch.gltf, 13,536 triangles
- Tier 2 Industrial Heat Lamps: tool_heat_lamps.gltf, 11,784 triangles
- Tier 3 Geothermal Tap: tool_geothermal_tap.gltf, 13,340 triangles
- Tier 4 Volcano Vent: tool_volcano_vent.gltf, 7,368 triangles
- Tier 5 Orbital Mirrors: tool_orbital_mirrors.gltf, 14,204 triangles
- Tier 6 Captured Star: tool_captured_star.gltf, 13,480 triangles
Dressing is now frost, an emissive heat ring and brand/warning plates
only; grips, gauges, dish, solar wings, star jar and cords are part of
the models. The R6 fitted-geometry tools remain the load fallback.
