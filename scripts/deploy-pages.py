#!/usr/bin/env python3
"""Package the Space client build into the GitHub Pages deploy tree.

Layout produced (committed to mattmac02/melt-antarctica main):
  index.html            single file: JS + CSS inlined, textures/fonts as
                        data URIs (loaded via <img>/CSS, never fetched)
  assets/*.gltf         models, loaded by short relative path
  src/                  TypeScript source mirror (incl. models)
  README.md, SOURCES.md, package.json, scripts/deploy-pages.py

Sounds, textures and fonts are binary and the GitHub connector only
pushes UTF-8 text, so they ship inlined as base64 data URIs in
index.html (models are text glTF and stay external). BUILD R7 fetched
the inlined wind data URI (~110k characters) and it was rejected with
HTTP 414 URI Too Long, so no sound loaded on Pages. BUILD R8 fixed
that in the engine; data URIs are base64-decoded locally to an
ArrayBuffer and never fetched. BUILD R10 removes the ghost layers over
the pit (apron interior sheet, ocean disc under the yard, shaft-box
ceiling, coarse terrain triangles crossing the shaft). BUILD R11
refined the yard props and gave every solid prop a collider. BUILD
R12 fixes the tank end caps (inverted lathe winding) and makes the
shack matte and less blocky. R13 replaces the barrel-stove auto-heater
with a skid-mounted Drift Catcher Melter (drift fence scoop, hopper,
auger, glowing burner, discharge line to the tank) in a labelled row
along the south edge of the melt zone. R14 rebuilds the shack as an
authentic Antarctic research module (Proposal A): tall stilts, matte
international-orange and cream insulated panels, rounded corners,
riveted seams, warm portholes, south walkway and east deck with
railings and stairs, roof vents and antenna, icicles and drifts,
STATION 01 signs; footprint, deck, steps and colliders preserved.
R15 caps the Drift Catcher Melters at four physical units and turns
later purchases into rotating visual upgrades (5 upgrades Unit 1 to
Tier 2, 6 upgrades Unit 2, and so on through Tier 3 insulated
housing, Tier 4 flagship wings/core window and Tier 5 overdrive),
makes every melter part static for frame rate (no spinning auger,
pile cycle, glow flicker or blinking lamps; shared steam only), and
adds hidden godmode (?god=1: fly/no-clip, cavern teleports 1-8,
Sleeper approach 9, cavern map on M, infinite session resources,
normal save never written). R16 is the gameplay-loop round:
thermal charges become holdable and throwable (hold Q for the
canister viewmodel and arc preview, release to throw with gravity,
sticks and fuses where it lands, usable from the pit rim and in
caverns; tap Q is a quick throw), the objective line follows the
melt-fill-sell-upgrade loop, selling suggests the next purchase,
and the terminal tracks the next goal with a progress bar.
R17 is the caverns and lore round: cavern pickups (expedition
logs, supply caches, brass keys) rest on the cavern floor as
readable fitted props with the real toolbox/crate models swapping
in on load, discovery toasts name the contents, warm seam glow
and crystal clusters landmark each cavern, depth lighting keeps
contrast, the Sleeper chamber is warmly lit with a faint dreaming
eye, and the objective tracks caverns and keys.
R18 is the balance and ending round: NO offline earnings (Drift
Catchers earn only while the game is open), compressed depth/tool/
tank curves with a guided ~55 minute fresh-start-to-Sleeper run in
scripts/pacing-sim.ts, and a staged wake-the-Sleeper reveal into an
ending screen with run stats and the +25%-per-expedition prestige
payoff. R19 is final polish and the ship checklist: credits screen
with CC0 sources, settings (volume/quality/fps readout with the
measured zone), journal Entries/Achievements tabs, save export
(download/copy) and validated import (file/paste), reset behind a
confirm, HUD declutter, README how-to-play/controls/ship checklist.
R20 is the Frosted Glass HUD/menu
overhaul (Matt's Proposal 1): translucent ice-glass panels, frost
corners, ice gauges, panel-only blur dropped on Low quality.
R21 removes the yellow/gold UI accent: pale ice cyan primary,
module orange only for warnings/objective, white on navy frost.
R22 overhauls the string lights: every strand anchored to module,
pole or tank with plates, bolts, arms and eye rings (floating
south-east diagonal and cable-less east bulb row removed), true
catenary tube cables, drop cords with ribbed sockets, lathe Edison
glass and filament coils, gust sway, snow light pools, 24 instanced
bulbs. R22 also replaces Archivo with Barlow Condensed (SIL OFL 1.1,
500/600/700/800 woff2 bundled) and adds a procedural canvas frost
crystal layer (corner branching, speckles, frozen edges) over the
Frosted Glass blur on every panel. No new assets in R18-R21; R22's
only new asset is the OFL typeface. R23 adds wildlife and weather
events (CC0 penguin model from Mint, seal, skuas, whale spout,
iceberg calving, blizzard whiteout, aurora night, godmode B/N/K
triggers), timbered cavern support frames with walkways, lamps,
rope guides and signs, and plinth/plaque/glint presentation for
cavern entities with distinct fitted silhouettes. R24 is Steam
readiness: controller support with menu/shop navigation and
device-aware prompts, display settings (fullscreen, resolution
scale, FOV), sensitivity/invert-Y, remappable keys, guided
60-second onboarding, subtitles, colourblind-safe markers, and
Steam achievement/cloud-save wrapper hooks (STEAM.md; browser
build fakes no Steam state). R25 adds buyer contracts: research
stations order meltwater by depth grade, bonus pay on delivery,
tank grade composition tracked through sales and the pipeline.
R26 fixes cavern platforms (walkway decks, foot blocks, side
beams and crossbeams are solid, swept landing against tunnelling)
and grows every chamber a signposted branch tunnel with a turn
and a payoff alcove (named relic, tableau, rope guide, return
signage), drawn on the godmode cavern map. R27 replaces all seven
tool viewmodels with own Blender-generated models (hair dryer,
propane torch, heat lamps, geothermal tap, volcano vent, orbital
mirrors, captured star), each under 15k triangles, packed as
single-file text glTF; dressing is frost, heat ring and
brand/warning plates only, since the models carry their own grips,
gauges, dishes, wings and star jar. R28 replaces every remaining
visible asset with own Blender models (station module, terminal,
tank, melters, props, cavern timber/entities, finds atlas,
wildlife, Sleeper; scripts/blender/), merged by material and
instanced where repeated: spawn draw calls 1933 -> 589, rendered
triangles 1.07M -> 408k, bundle 20MB -> 17MB. R27 is preserved on
the rollback-r27 branch (head c01ed562) for safe rollback. R29
renames the game to Thaw Point everywhere player-facing (title
screen, HUD stamp, menus, credits, page title, README); repo name,
Pages URL and localStorage save keys are unchanged so saves survive.
R30 rebuilds the finale: the bedrock chamber becomes an antechamber
with a timber gate tunnel east beyond the melt square into a
32x25 m Blender cathedral chamber (pillars, vault ribs, warm core,
causeway), and the Sleeper becomes a segmented 21 m Blender hero
rig swimming a slow circle around the core with breathing, fin
rowing, tail undulation, heartbeat seams and head tracking; the
wake sequence slows it and turns its head to the player before the
preserved ending. Chamber + Sleeper culled until deep. R31 scales
the cathedral to 44x35 m under a 23 m dome (roughly double the
R30 footprint, gate/tunnel/saves unchanged, longer causeway,
wider swim circle) and rebuilds the Sleeper as one smooth
continuous body (global taper profile, countershaded belly,
socketed eyes, teeth, barbels, tapered fins/fluke, mottled hide),
and fixes the aim ring drawing as a white line across the
chamber (rayfield open air deep outside the block).
This script refuses to package a
bundle whose audio loader lacks that guard.
"""
import base64
import json
import pathlib
import re
import shutil
import sys

ARTIFACT = pathlib.Path(__file__).resolve().parent.parent
DIST = ARTIFACT / "client" / "dist"
DEPLOY = pathlib.Path.home() / "workspace" / "melt-antarctica-deploy"


def main() -> int:
    if not (DIST / "index.html").exists():
        print("client/dist missing; build the client first", file=sys.stderr)
        return 1
    html = (DIST / "index.html").read_text()
    css_ref = re.search(r'href="\./(assets/[^"]+\.css)"', html)
    js_ref = re.search(r'src="\./(assets/[^"]+\.js)"', html)
    if not css_ref or not js_ref:
        print("could not find css/js refs in dist/index.html", file=sys.stderr)
        return 1
    css = (DIST / css_ref.group(1)).read_text()
    js = (DIST / js_ref.group(1)).read_text()

    (DEPLOY / "assets").mkdir(parents=True, exist_ok=True)

    def replace_asset(match: re.Match) -> str:
        ref = match.group(0)  # assets/<name>-<hash>.<ext>
        src = DIST / ref
        name = pathlib.Path(ref).name
        stem, _, ext = name.rpartition(".")
        base = stem.rsplit("-", 1)[0] if "-" in stem else stem
        if ext == "mp3":
            # Inlined; the engine decodes data URIs locally, never fetches.
            return "data:audio/mpeg;base64," + base64.b64encode(src.read_bytes()).decode()
        if ext == "gltf":
            shutil.copyfile(src, DEPLOY / "assets" / name)
            return ref
        if ext in ("jpg", "jpeg", "png", "webp"):
            mime = "image/jpeg" if ext in ("jpg", "jpeg") else f"image/{ext}"
            return f"data:{mime};base64," + base64.b64encode(src.read_bytes()).decode()
        return ref

    # Consume the bundler's "./" prefix too: leaving it in front of a
    # data URI ("./data:audio/...") makes the browser resolve it as a
    # giant relative path and fetch it, which is the HTTP 414 itself.
    js = re.sub(r"(?:\./)?assets/[A-Za-z0-9_.-]+\.(?:mp3|gltf|jpg|jpeg|png|webp)",
                replace_asset, js)
    if re.search(r'["\']\./data:(?:audio|image)', js):
        print("bundle still contains ./data: relative-path data URIs", file=sys.stderr)
        return 1
    if "data:audio" in js and "refusing to fetch" not in js:
        print("inlined audio without the no-fetch decode guard (HTTP 414 regression)",
              file=sys.stderr)
        return 1
    # A literal </script> inside the bundle would close the inline tag.
    js = js.replace("</script", "<\\/script")
    css = css.replace("</style", "<\\/style")

    html = html.replace(
        f'<link rel="stylesheet" crossorigin href="./{css_ref.group(1)}">',
        f"<style>{css}</style>",
    ).replace(
        f'<script type="module" crossorigin src="./{js_ref.group(1)}"></script>',
        f'<script type="module">{js}</script>',
    )
    (DEPLOY / "index.html").write_text(html)

    # Source mirror: TypeScript + models + provenance. (Sounds/textures/
    # fonts are binary, cannot be pushed as UTF-8, and ship inlined.)
    src_out = DEPLOY / "src"
    for f in (ARTIFACT / "client" / "src").glob("*"):
        if f.is_file():
            shutil.copyfile(f, src_out / f.name)
    for sub in ("models", "models/blender"):
        out = src_out / "assets" / sub
        out.mkdir(parents=True, exist_ok=True)
        for f in (ARTIFACT / "client" / "src" / "assets" / sub).glob("*"):
            if f.is_file():
                shutil.copyfile(f, out / f.name)
    blender_out = DEPLOY / "scripts" / "blender"
    blender_out.mkdir(parents=True, exist_ok=True)
    for f in (ARTIFACT / "scripts" / "blender").glob("*.py"):
        shutil.copyfile(f, blender_out / f.name)
    shutil.copyfile(
        ARTIFACT / "client" / "src" / "assets" / "SOURCES.md",
        src_out / "assets" / "SOURCES.md",
    )
    shutil.copyfile(ARTIFACT / "README.md", DEPLOY / "README.md")
    if (ARTIFACT / "STEAM.md").exists():
        shutil.copyfile(ARTIFACT / "STEAM.md", DEPLOY / "STEAM.md")
    shutil.copyfile(ARTIFACT / "SOURCES.md", DEPLOY / "SOURCES.md")
    (DEPLOY / "scripts").mkdir(exist_ok=True)
    shutil.copyfile(pathlib.Path(__file__), DEPLOY / "scripts" / "deploy-pages.py")

    pkg_path = DEPLOY / "package.json"
    if pkg_path.exists():
        pkg = json.loads(pkg_path.read_text())
        pkg["version"] = "0.31.0"
        pkg_path.write_text(json.dumps(pkg, indent=2) + "\n")

    print(f"index.html {len(html)} bytes, BUILD stamp present: {'BUILD R31' in html}")
    print(f"inlined sounds: {html.count('data:audio/mpeg;base64,')}, "
          f"no-fetch guard: {'refusing to fetch' in html}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
