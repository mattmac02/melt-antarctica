# Build every Melt Antarctica Blender asset (BUILD R28 local preview).
# Usage: blender -b --python scripts/blender/build_all.py -- <outdir> [name ...]
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
import assets_yard, assets_yard2, assets_melter, assets_cavern, assets_sleeper
import assets_finds, assets_life

argv = sys.argv[sys.argv.index("--") + 1:]
out_dir = os.path.abspath(argv[0])
wanted = set(argv[1:])
os.makedirs(out_dir, exist_ok=True)
for mod in (assets_yard, assets_yard2, assets_melter, assets_cavern,
            assets_finds, assets_life, assets_sleeper):
    mod.OUT = out_dir

P = lib.palette()
JOBS = [
    ("station_module", assets_yard.station_module),
    ("terminal", assets_yard.terminal),
    ("water_tank", assets_yard.water_tank),
    ("work_light", assets_yard2.work_light),
    ("antenna_mast", assets_yard2.antenna_mast),
    ("string_pole", assets_yard2.string_pole),
    ("flag", assets_yard2.flag),
    ("fence_post", assets_yard2.fence_post),
    ("bulb", assets_yard2.bulb),
    ("crate_military", assets_yard2.crate_military),
    ("crate_wood", assets_yard2.crate_wood),
    ("barrel_red", lambda: assets_yard2.barrel("barrel_red", P["red"], P["dark"])),
    ("barrel_blue", lambda: assets_yard2.barrel("barrel_blue", P["blue"], P["steel"])),
    ("generator", assets_yard2.generator),
    ("jerrycan", assets_yard2.jerrycan),
    ("propane_bottle", assets_yard2.propane_bottle),
    ("toolbox", assets_yard2.toolbox),
    ("container", assets_yard2.container),
    ("hanging_lamp", assets_yard2.hanging_lamp),
    ("pallet", assets_yard2.pallet),
    ("pad", assets_yard2.pad),
    ("crate_lock", assets_yard2.crate_lock),
    ("lamp_rack", assets_yard2.lamp_rack),
    ("geo_pipe", assets_yard2.geo_pipe),
    ("volcano", assets_yard2.volcano),
    ("mirror_disc", assets_yard2.mirror_disc),
    ("star_orb", assets_yard2.star_orb),
    ("thermal_charge", assets_yard2.thermal_charge),
    ("signpost", assets_yard2.signpost),
    ("discharge_line", assets_yard2.discharge_line),
    ("hoses", assets_yard2.hoses),
    ("melter_base", assets_melter.melter_base),
    ("melter_wing", assets_melter.melter_wing),
    ("melter_t2", assets_melter.melter_t2),
    ("melter_t3", assets_melter.melter_t3),
    ("melter_t4", assets_melter.melter_t4),
    ("melter_t5", assets_melter.melter_t5),
    ("timber_beam", assets_cavern.timber_beam),
    ("timber_plank", assets_cavern.timber_plank),
    ("cavern_lamp", assets_cavern.cavern_lamp),
    ("crystal_cluster", lambda: assets_cavern.crystal_cluster(
        "crystal_cluster", P["crystal"], 401)),
    ("specimen_cluster", lambda: assets_cavern.crystal_cluster(
        "specimen_cluster", P["crystal"], 402, scale=0.72)),
    ("plinth", assets_cavern.plinth),
    ("statue_figure", assets_cavern.statue_figure),
    ("dead_tree", assets_cavern.dead_tree),
    ("iceplant", assets_cavern.iceplant),
    ("sleeper", assets_cavern.sleeper),
    ("iceberg", assets_cavern.iceberg),
    ("ice_slab", assets_cavern.ice_slab),
    ("rock_chunk", assets_cavern.rock_chunk),
    ("drift_ridge", lambda: assets_cavern.drift_ridge("drift_ridge", False)),
    ("sastrugi", lambda: assets_cavern.drift_ridge("sastrugi", True)),
    ("finds_atlas", assets_finds.finds_atlas),
    ("penguin", assets_life.penguin),
    ("seal", assets_life.seal),
    ("skua", assets_life.skua),
    ("whale", assets_life.whale),
    # BUILD R30: segmented hero Sleeper + cathedral chamber
    ("sleeper_hero", assets_sleeper.sleeper_hero),
    ("sleeper_chamber", assets_sleeper.sleeper_chamber),
]

results = []
for name, fn in JOBS:
    if wanted and name not in wanted:
        continue
    results.append(fn())
print("TOTAL", json.dumps({
    "assets": len(results),
    "tris": sum(r["tris"] for r in results),
    "kb": sum(r["kb"] for r in results),
    "over_budget": [r["name"] for r in results if r["tris"] > r["budget"]],
}))
with open(os.path.join(out_dir, "manifest.json"), "w") as f:
    json.dump(results, f, indent=1)
