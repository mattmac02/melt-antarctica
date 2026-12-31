# Thaw Point

First-person incremental game: melt Antarctica with a hair dryer, sell the
meltwater by the litre, buy stronger heat tools, wake the Sleeper.
Three.js + TypeScript. Live: https://mattmac02.github.io/melt-antarctica/

## BUILD R31 - even bigger cavern, better Sleeper

Matt asked for an even bigger final cavern and a less hacky
Sleeper. The cathedral is now 44 x 35 m under a 23 m dome
(R30: 32 x 25 m, 16 m), roughly double the footprint, centred at
x=37.5 with the timber gate and tunnel unchanged at x=15.5, so
existing saves walk a longer causeway into a much larger space:
12 pillars, arches, vault ribs and a ring beam, a wider warm
core pool and ring platform, and the Sleeper swimming an 11.8 m
radius circle higher under the vault. Collision, godmode views
and the cavern map follow the new layout; chamber and Sleeper
stay culled until deep, so surface frame cost is unchanged.

The Sleeper hero is rebuilt as one smooth continuous body: every
segment shell is a slice of a single global taper profile with
surface-identical overlap, so the beaded segmentation is gone.
Countershaded belly, socketed eyes with lids and brow shelves,
conical teeth, barbels, custom tapered fins and fluke, dorsal
finlets, and a mottled wet-look hide texture with no scale-row
stripes. The swim rig (undulation, fin rowing, breathing,
heartbeat seams, head tracking, wake sequence) is preserved.

Also fixed: the thin white line across chamber screenshots was
the aim ring. Outside the melt block the aim rayfield returned
the snowfield ground plane at any depth, so deep in the
cathedral the ray "hit" at the eye and the horizontal ring drew
across the screen. The rayfield is open air deep outside the
block now, and the ring never draws at the eye.

## BUILD R30 - the Sleeper cathedral

The final boss chamber is now huge and the Sleeper moves. The old
bedrock chamber (c8) is an antechamber: a timber gate tunnel runs
east through the wall of the 16x16 melt square into a 32 x 25 m
cathedral chamber centred well beyond the block, with a 16 m ice
dome, pillar ring, vault ribs, stalactites, a warm core pool, a
plank causeway and ring platform. The Sleeper is a new segmented
Blender hero model, about 21 m long, swimming a slow circle around
the core: spine undulation, fin rowing, fluke flex, breathing on
the eleven-second heartbeat, glowing flank seams, and a head that
turns to track you. Waking it slows the circle, lowers the body
and brings its head around to face you before the ending; after
the ending it keeps circling with eyes open. Presence, not combat.
Chamber and Sleeper are culled until you are deep, so surface
frame cost is unchanged. Existing saves gain the gate tunnel
automatically; rollback-r27 is untouched.

## BUILD R29 - renamed Thaw Point

The game is now called Thaw Point (was Melt Antarctica): title screen,
HUD build stamp, menus, credits, page title and this README. The repo
name, Pages URL and localStorage save keys are deliberately unchanged,
so existing saves and links keep working. No gameplay changes.

## BUILD R28 - Blender all-assets

Shipped 2026-12-29 after Matt approved the local preview: every
visible asset in the game remade in Blender, replacing the R27
look on GitHub Pages.

### Rollback to R27

R27 (head c01ed562020e2cf33179d47c7257b0b907b2ad08) is preserved
as the `rollback-r27` branch. The GitHub connector cannot create
tags or releases, so the branch plus the recorded SHA is the
rollback point; a full zip of the R27 deploy tree is kept locally
as melt-antarctica-r27-rollback.zip.

To roll back Pages to R27: point the Pages source at the
`rollback-r27` branch (repo Settings, Pages), or restore that
branch's tree onto `main` and push. Verify the live page stamp
reads BUILD R27. Player saves are localStorage and unaffected.

What is Blender now (57 models, scripts/blender/build_all.py,
headless Blender 4.2.9 on the VM, stylized-clean PBR with painted
procedural textures packed into single-file glTF, merged by
material per asset, instanced where repeated):

- Station module (world coordinates), terminal, water tank, hoses
  and sales line, work lights, antenna mast, string-light pole and
  bulbs, flags with fluttering cloth, fence posts
- Drift Catcher Melter base, drift-fence wing, Tier 2-5 layers,
  discharge line, signpost, thermal charge
- Crates, wood crate, barrels, generator, jerrycan, propane bottle,
  toolbox, container, hanging lamp, pallets, pads, crate lock
- Tier kit: lamp rack, geothermal pipe, volcano, mirror discs,
  captured star orb
- Cavern timber beams/planks (instanced), hanging lamps, crystal
  clusters, plinths, statue, dead tree, iceplant, the Sleeper
- Finds atlas: all 12 finds, logbook, cache, brass key, and every
  cavern bonus / branch payoff relic as named groups
- Penguins (flipper swing), seal, skuas (wing flap), distant whale
- Landscape units: drift ridges, sastrugi, ice slabs, icebergs,
  rock chunks (same instance transforms as R27)

Still code, by design: terrain, ice mass, mountains, water, sky,
particles, HUD, canvas labels/screens/plaques, glow sprites, rope
and cable tubes, colliders, economy and save. Old CC0 model files
remain in the repo unimported so reverting is easy.

Budgets: 140,775 triangles across the whole 57-model library,
10.2 MB of glTF. Hero budgets: module 26,936 tris / 14 draws,
tank 12,374 / 11, melter base 12,888 / 11, Sleeper 7,008 / 7.
Preview renders: preview-renders/ (module, tank-terminal, melters,
props, cavern-timber, finds-relics, wildlife, sleeper-deep,
tier-kit). In-game captures: preview-renders/game/.

Performance, same capture script and views, headless software GL
(fps there is a floor, not laptop fps; draw calls and triangles
are the comparable numbers):

| view | draws R27 -> R28 | rendered tris R27 -> R28 |
| --- | --- | --- |
| spawn | 1933 -> 589 | 1,069,194 -> 408,025 |
| module | 2040 -> 494 | 1,183,588 -> 395,399 |
| tank | 625 -> 314 | 408,969 -> 363,253 |

Bundle: client/dist 20 MB -> 17 MB. Matt's laptop fps verdict
still governs and is unverified.

## Repo layout

- `index.html` + `assets/` — the built game GitHub Pages serves from root.
  Do not edit by hand; it is the compiled bundle. Models live in
  `assets/*.gltf`, loaded by short relative path. Sounds, textures and
  fonts are binary and ship inlined as data URIs; the audio engine
  decodes those locally and never fetches them (BUILD R7 fetched the
  ~110k-character wind data URI and it was rejected with HTTP 414).
- `src/` — the TypeScript source the bundle is built from:
  - `src/App.tsx` — HUD, start/pause panel, terminal shop, journal
  - `src/engine.ts` — game loop, input, economy, save (localStorage)
  - `src/scene.ts` — Three.js scene, station yard, viewmodel animation
  - `src/icefield.ts` — continuous signed-distance ice mass and melting
  - `src/tools.ts` — tool viewmodels: own Blender models (BUILD R27) + light dressing
  - `src/audio.ts` — Web Audio engine (CC0 recordings, see SOURCES.md)
  - `src/data.ts` — tools, layers, finds, lore, save shape
  - `src/weather.ts`, `src/theme.css`, `src/main.tsx`, `src/api.ts`
  - `src/assets/models/` — single-file glTF models (incl. `tool_*.gltf`)
  - Sounds, PBR textures and fonts are binary; they ship inlined as
    data URIs inside the built `index.html` rather than as separate
    repo files.
- `SOURCES.md` — asset provenance and licences (CC0 plus own Blender tools)
- `package.json` — build config (see below)

## Building

The source is a Muse web artifact (React + Three.js, bundled with Bun).
In the artifact workspace: `bun run build:client` produces `client/dist/`,
then `python3 scripts/deploy-pages.py` packages it into the deploy tree
(single-file `index.html`, external `assets/*.gltf`, mirrored `src/`) that gets committed to the repo
root for GitHub Pages. `?tier=0` … `?tier=6` on the URL previews each tool tier.
`?yard=heaters6|heaters12|heaters16` frames the four Drift Catcher
Melters at mixed Tier 2/1, all Tier 3, and all Tier 4.
Thermal charges are throwable (BUILD R16): hold Q to equip the
canister and preview the arc, release to throw it (a tap is a quick
throw, right-click lowers it), usable from the pit rim and inside
caverns; it sticks where it lands, fuses, then detonates. The
terminal sell tab tracks the next goal (tank, radius, next tool)
and the objective line follows the loop. `?charge=aim|blast` and
`?shop=1` are screenshot harnesses; `scripts/pacing-sim.ts` prints
deterministic first-session pacing, rim-throw, blast, save-roundtrip
and the full-run balance table (no offline earnings).
Hidden godmode: add `?god=1` for a session-only inspection mode that
never writes the normal save — fly/no-clip (WASD, Space/C, Shift
fast, V toggles walk physics), teleport keys 1-8 to the caverns,
9 to the Sleeper approach, 0 to the surface, M for the cavern map
(tunnel voids, relics, keys, caches, Sleeper chamber), T/Shift+T to
cycle all tools, H for help. `?god=1&cave=3`, `?god=1&view=arch`,
`?god=1&view=sleeper` and `?god=1&map=1` open straight on those views.
Balance and ending (BUILD R18): NO offline earnings at all — Drift
Catcher Melters earn only while the game is open and playing, at a
rate tuned to support active melting, never dominate it (about
$21/min per purchase with the Hair Dryer to $183/min with the
Captured Star; a small fleet is roughly a fifth of active income).
Depth premium, tool dps, melt radius and tank growth are compressed
and late costs raised so earnings/min climbs smoothly (sim stage
table: $126 → $211 → $822 → $1,649 → $5,033 → $5,364/min) with a
guided fresh-start-to-Sleeper run of about 55 minutes in
`scripts/pacing-sim.ts` (tools at 2/9/16/27/38 min, key + locked
crate chain included, no grind walls). Purification lab is x1.25 per
level (max x1.95), prestige is +25% sale value per expedition,
pipeline auto-sells at 12 L/s, and blast water mostly flashes to
steam so thermal charges crack ice instead of printing money. The
Sleeper seal is dense (a charge cracks it; the shop/objective say
so), heartbeat swells on approach, and waking the Sleeper is a
staged reveal (eye opens, chamber warms, mist, banners) into an
ending screen with run stats (time, depth, relics, caverns, earned,
funding) and the new-expedition payoff spelled out. Pre-R18 saves
load with tank/battery clamped to the new caps; funding and progress
are untouched. `?ending=1` and `?crate=1` are screenshot harnesses
(ending screen; standing at the crate with both keys) that never
write the normal save.
Caverns (BUILD R17): breaking into a hidden cavern names its
contents, expedition logs / supply caches / brass keys rest on the
cavern floor as readable fitted props (logbook, crate, brass key)
with warm seam glow and crystal clusters for landmarking, depth
lighting keeps contrast instead of washing blue, and the Sleeper
chamber is warmly lit with a faint dreaming eye on approach. The
objective line tracks caverns found and brass keys.
Sound diagnostics: pause panel "Test sound" button, or
`__meltAudio.state()` in the console.
Frosted Glass (BUILD R20, Matt's HUD Proposal 1): translucent
ice-glass panels with soft white edges, pale cyan text and
frost-crystal corners across HUD (funding, objective pill with orange X,
tank/battery ice gauges, tool card), start/pause, shop, journal,
settings, credits, ending, toasts and touch controls. Backdrop blur
is panel-only and modest (9px HUD, 14px menus); Low quality and
prefers-reduced-transparency drop blur for opaque ice panels. No
gameplay or economy changes, no new assets. BUILD R21 drops the
yellow/gold accent everywhere in the UI: pale ice cyan is the
primary (funding, buttons, bars, highlights, toasts, achievements,
tool icons), warm module orange is reserved for warnings and the
objective, white text on deep navy-tinted frost panels.
String lights (BUILD R22): every strand is anchored to the module,
yard pole or meltwater tank with wall plates, bolts, standoff arms
and eye rings; the floating south-east diagonal and the cable-less
east bulb row are gone. Cables are true catenary tubes, bulbs hang
on drop cords with ribbed sockets, lathe-profile Edison glass and
filament coils, sway with the gust system, and spill warm pools on
the snow. 24 bulbs, fully instanced. R22 also swaps Archivo for
Barlow Condensed (SIL OFL 1.1, 500/600/700/800 bundled locally) and
adds a real frost layer to the Frosted Glass panels: a procedural
canvas crystal texture creeping from panel corners and edges with
branching frost, icy speckles and a frozen edge highlight over the
blur, clear in the centre for readability, across HUD, shop,
journal, settings, credits, start, pause and toasts.
Wildlife and weather (BUILD R23): penguins wander the shoreline
(real CC0 model, waddle paths), a seal surfaces in the north water,
skuas circle on the gust system, a distant whale spouts, and
icebergs calve with chunks, splash and spatial rumble. Blizzard
whiteout and aurora night events ride the gust system with subtle
toasts and no gameplay penalty; godmode B/N/K triggers them, and
?event=blizzard|aurora|penguins|calving|cavern frames each for
screenshots. Caverns are timbered like mine workings: support
frames with posts, crossbeams, diagonal braces, side beams, plank
walkways, rope guides, hanging work lamps, warning signs and snow
dust, instanced and depth-culled, post colliders fitted. Cavern
entities sit on ice plinths with glow rims, name plaques, frost
dust and a gentle glint; each named find has its own fitted
silhouette (tusk, amber, tablet, astrolabe, idol, scale...).
Counts capped (7 penguins, 5 skuas), static where possible.
Final polish (BUILD R19): credits screen with the CC0 sources,
settings panel (volume, quality, live fps readout with measured zone,
controls, save export by download/copy and validated import by file or
paste, reset behind a confirm), journal Entries/Achievements tabs,
HUD declutter (persistent controls line removed), and `?credits=1`,
`?settings=1`, `?journal=1` screenshot harnesses that never write the
normal save. No new assets.

Cavern round (BUILD R24, Matt feedback): timber beams/posts/planks
now wear real wood PBR (ambientCG Wood058 grain albedo/normal/
roughness, dark weathered tint) instead of the pale painted-metal set
that read white. Chambers enlarged ~35-50% with wider, taller timber
frames, and every cavern guarantees content: log plus cache, key or
named bonus relic (sled cache, frozen compass, lake sample, survey
marker, sun disc, warning tablet, shed scale), with a frozen
previous-crew tableau (crates, barrel, jerrycan) in each chamber.
Steam readiness (BUILD R24): controller support (standard mapping —
left/right sticks, RT melt, LT sprint, A jump, X interact, LB charge,
RB recall, Y journal, Start pause; menus and the shop navigate with
D-pad + A, B backs out; prompts follow the active device), display
settings (fullscreen, resolution scale 50-125%, FOV 60-100), mouse and
controller sensitivity, invert Y, remappable keys (conflicts swap,
persisted in the save), a guided 60-second onboarding (look, walk to
the X, melt, return, sell, upgrade; skippable and replayable),
subtitles for lore and audio cues, and colourblind-safe objective
markers (Okabe-Ito blue X with white outline, ◆ objective). Steam
achievements/cloud saves are wrapper hooks only (`src/steam.ts`,
STEAM.md): the browser build reports not-connected and fakes nothing.
Harnesses: `?pad=1` previews controller prompts, `?onboarding=1`
restarts the guide in memory.

Blender tool models (BUILD R27): all seven tool viewmodels are now
own Blender-generated models (hair dryer through Captured Star,
each under 15k triangles, single-file text glTF), replacing the R7
external CC0 tools. Dressing is frost, heat ring and brand/warning
plates only; grips, gauges, dish, solar wings, star jar and cords
are part of the models. Gameplay and economy unchanged.

Cavern platforms + branch network (BUILD R26, Matt feedback): the
timber plank walkways were visual only and the player fell through
them; now every cavern platform is solid — walkway decks (step up
from the ice, land from a jump or a terminal-velocity fall, walk
the full length, fall off the edge), post foot blocks, low and
upper side beams and crossbeams, with a swept landing check so
fast falls cannot tunnel through thin planks. Each of the eight
chambers also gains a signposted side tunnel: a timbered first
leg, a 90-degree turn with a crystal-and-lamp landmark, and a
second leg ending in an alcove with a named payoff relic (Sled
Run, Compass Drift, Lake Shore, Survey Cut, Forest Bend, Ruins
Gallery, Vault Antechamber, Dreaming Alcove), a previous-crew
tableau prop, rope guide and return signage at mouth, turn and
alcove. Branch decks run at walkway height with the same solid
collision; the godmode cavern map draws every branch route and
alcove. Pacing sim with branch detours: Sleeper at ~41 min guided,
tools at 2/8/14/24/37 min, no grind walls. No new assets, lights
or per-frame loops; branch timber is instanced and culled with the
rest of the cavern timber at the surface.

Buyer contracts (BUILD R25): research stations (Rothera, Halley VI,
Concordia, Syowa, Vostok, McMurdo) order meltwater by depth grade on
the terminal Contracts tab. Accept up to 2, deliver by selling that
grade within 12 minutes, bonus pays 45-75% of grade price per litre
on top of the normal sale. Offers rotate every 4 minutes of play,
targets run 1.0-2.4 tankfuls, expired contracts cost nothing. Tank
composition by grade is tracked through melting, terminal sales and
the pipeline. Sim model (scripts/pacing-sim.ts): roughly 4-18%
uplift on water income by stage, meaningful without dominating.
Harness: `?contracts=1`. Note the enlarged R24 caverns shorten the
guided sim run to about 38 minutes (was ~55); casual runs run longer.

## How to play

You are the lone researcher at Station 01 with a hair dryer and a marked
melt zone. Melt into the ice at the red X, collect the meltwater in your
tank, and sell it by the litre at the station terminal, and fill buyer contracts from research stations for bonus pay. Deeper, older
water pays more per litre, but the ice fights back harder and your
battery runs down. Spend funding on stronger heat tools (hair dryer to
Captured Star), a bigger tank and battery, a jetpack, Drift Catcher
Melters that trap blowing snow and sell water while you play (no offline
earnings), and a purification lab. Specimens and relics pop out of the
ice; hidden caverns hold expedition logs, supply caches and two brass
keys for the locked crate. At bedrock, something is sleeping. A guided
run to waking it takes about 55 minutes; casual runs run longer. Waking
it starts a new expedition at +25% sale value, journal and achievements
kept.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Walk / look |
| Hold click or F | Melt ice |
| Shift | Sprint |
| Space | Jump; hold in the air to jetpack (once bought) |
| E | Terminal, locked crate, Sleeper |
| Hold Q, release | Aim a thermal charge, throw it (tap = quick throw, right-click cancels) |
| R | Recall to the station |
| J | Journal (entries + achievements) |
| M | Mute |
| P / Esc | Pause |

Controller (BUILD R24): left stick walk, right stick look, RT melt,
LT sprint, A jump/jetpack, X interact, hold LB charge (release to
throw), RB recall, Y journal, Start/B pause; menus and shop use
D-pad + A, B backs out. Keys are remappable in Settings.

Touch controls (joystick, look pad, MELT/JUMP/USE/CHARGE) appear on
touch devices. Settings (from the start or pause panel) has display
(fullscreen, resolution scale, FOV), controls (sensitivity, invert Y,
key rebinding), accessibility (subtitles, colourblind markers,
onboarding replay), volume, quality, a live fps readout naming where
it was measured, and save export/import. Credits lists every CC0
source. Steam wrapper contract: STEAM.md.

## Screenshots

Screenshot harnesses (never write your save): `?yard=spawn` (start
composition), `?journal=1`, `?credits=1`, `?settings=1`, `?shop=1`,
`?charge=aim`, `?ending=1`, `?god=1&map=1` (cavern map), `?tier=0` to
`?tier=6` (tool viewmodels). Binary screenshots are not committed (the
repo ships text only); capture from the live page.

## Performance (BUILD R19/R20 report)

- Settings shows live fps + ms/frame + measured zone (spawn/surface,
  melting, pit, deep pit, cavern). Audit capture at spawn: 63 fps,
  16.0 ms/frame in the software-rendered audit browser; a real laptop
  GPU should do better. Matt's laptop verdict is still the open item.
- Quality presets: Low = no shadows, no blowing snow, pixel ratio 1;
  Medium (default) = shadows 2048, pixel ratio up to 1.25; High = pixel
  ratio up to 1.75. Melter parts are static (R15); particles are pooled.
- Bundle: client build about 17 MB total, of which models are about
  15 MB of glTF loaded by relative path; the JS bundle is about 1.1 MB
  (about 314 KB gzipped) with sounds/textures/fonts inlined. Cold audit
  launch to interactive was about 2.3 s locally.

## Ship checklist (BUILD R19/R20)

| Item | State |
| --- | --- |
| Core loop melt/fill/sell/upgrade, caverns, keys/crate, Sleeper ending, prestige | Done (R16-R18, pacing sim 54.9 min) |
| No offline earnings | Done (R18) |
| Achievements + journal polish (tabs, counts) | Done (R19) |
| Credits screen with CC0 sources | Done (R19) |
| Controls/help final (start, pause, settings) | Done (R19) |
| Settings: volume, quality, fps readout + zone | Done (R19) |
| Pause menu (resume, journal, settings, credits, reset confirm) | Done (R19) |
| Save export (download/copy) + validated import (file/paste) | Done (R19) |
| HUD declutter, start screen final | Done (R19) |
| README how-to-play/controls/build, SOURCES complete | Done (R19) |
| Bundle/load report | Done (above) |
| Laptop fps verdict (Matt's MacBook) | Blocked on playtest |
| GitHub Pages serving BUILD R19 | Done (head 537b6ad1, Pages BUILD R19, 21/21 assets 200) |
| Frosted Glass HUD/menu overhaul | Done (BUILD R20, below) |
