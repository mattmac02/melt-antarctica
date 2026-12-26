# Melt Antarctica

First-person incremental game: melt Antarctica with a hair dryer, sell the
meltwater by the litre, buy stronger heat tools, wake the Sleeper.
Three.js + TypeScript. Live: https://mattmac02.github.io/melt-antarctica/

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
  - `src/tools.ts` — tool viewmodels: external CC0 models + fitted dressing
  - `src/audio.ts` — Web Audio engine (CC0 recordings, see SOURCES.md)
  - `src/data.ts` — tools, layers, finds, lore, save shape
  - `src/weather.ts`, `src/theme.css`, `src/main.tsx`, `src/api.ts`
  - `src/assets/models/` — single-file glTF models (incl. `tool_*.gltf`)
  - Sounds, PBR textures and fonts are binary; they ship inlined as
    data URIs inside the built `index.html` rather than as separate
    repo files.
- `SOURCES.md` — asset provenance and licences (everything CC0)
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
