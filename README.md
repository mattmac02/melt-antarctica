# Melt Antarctica

First-person incremental game: melt Antarctica with a hair dryer, sell the
meltwater by the litre, buy stronger heat tools, wake the Sleeper.
Three.js + TypeScript. Live: https://mattmac02.github.io/melt-antarctica/

## Repo layout

- `index.html` + `assets/` — the built game GitHub Pages serves from root.
  Do not edit by hand; it is the compiled bundle.
- `src/` — the TypeScript source the bundle is built from:
  - `src/App.tsx` — HUD, start/pause panel, terminal shop, journal
  - `src/engine.ts` — game loop, input, economy, save (localStorage)
  - `src/scene.ts` — Three.js scene, station yard, viewmodel animation
  - `src/icefield.ts` — continuous signed-distance ice mass and melting
  - `src/tools.ts` — tool viewmodels: external CC0 models + fitted dressing
  - `src/audio.ts` — Web Audio engine (CC0 recordings, see SOURCES.md)
  - `src/data.ts` — tools, layers, finds, lore, save shape
  - `src/weather.ts`, `src/theme.css`, `src/main.tsx`, `src/api.ts`
  - `src/assets/models/` — single-file glTF models (incl. `tool_*.gltf`).
    PBR textures, sounds and fonts are binary; they ship inlined as data
    URIs inside the built `index.html` rather than as separate repo files.
- `SOURCES.md` — asset provenance and licences (everything CC0)
- `package.json` — build config (see below)

## Building

The source is a Muse web artifact (React + Three.js, bundled with Bun).
In the artifact workspace: `bun run build:client` produces `client/dist/`,
whose `index.html` and `assets/` are what gets committed to the repo root
for GitHub Pages. `?tier=0` … `?tier=6` on the URL previews each tool tier.
Sound diagnostics: pause panel "Test sound" button, or
`__meltAudio.state()` in the console.
