# Finds + relics atlas: one glTF, named node groups per find
# (f1..f12, logbook, cache, key, bonus/branch relics, specimen).
# scene.ts clones the nodes whose name starts with "<id>__".
import math, os, random
from lib import *

P = palette()

def _tag(prefix, before):
    for obj in bpy.context.scene.objects:
        if obj not in before and obj.type == "MESH":
            obj.name = prefix + "__" + obj.name

def finds_atlas():
    reset()
    def begin():
        return set(bpy.context.scene.objects)
    # f1 weather log: bound book with strap
    b = begin()
    box("cover", 0, 0.05, 0, 0.44, 0.1, 0.33, P["leather"], bevel=0.02, uv_scale=1.6)
    box("pages", 0.015, 0.075, 0, 0.4, 0.06, 0.29, P["paper"], bevel=0.012, uv_scale=1.6)
    box("spine", -0.2, 0.05, 0, 0.05, 0.11, 0.34, P["orange_plain"], bevel=0.012)
    box("strap", 0.08, 0.105, 0, 0.05, 0.015, 0.34, P["dark"], bevel=0.005)
    box("plate", 0.02, 0.108, 0, 0.2, 0.01, 0.12, P["brass"], bevel=0.004)
    _tag("f1", b)
    # f2 blue ice core: drilled cylinder with banding + end caps
    b = begin()
    cyl("core", 0, 0.16, 0, 0.13, 0.52, P["ice_deep"], rz=math.pi / 2, verts=22, uv_scale=1.4)
    for sx in [-0.18, -0.05, 0.08, 0.2]:
        torus("band", sx, 0.16, 0, 0.132, 0.012, P["ice"], rz=math.pi / 2)
    for sx in [-0.27, 0.27]:
        cyl("cap", sx, 0.16, 0, 0.14, 0.03, P["steel"], rz=math.pi / 2, verts=22)
    _tag("f2", b)
    # f3 ancient air bubbles: glassy cluster in an ice block
    b = begin()
    blob("block", 0, 0.14, 0, 0.3, 0.2, 0.26, P["ice"], seed=501, detail=3, rough=0.2)
    rng = random.Random(502)
    for i in range(9):
        blob("bubble", (rng.random() - 0.5) * 0.36, 0.1 + rng.random() * 0.22,
             (rng.random() - 0.5) * 0.3, 0.045, 0.045, 0.045, P["crystal"],
             seed=510 + i, detail=2, rough=0.1)
    _tag("f3", b)
    # f4 mammoth tusk: curved tapered segments with ring grooves
    b = begin()
    pts = [(-0.42, 0.1, 0), (-0.2, 0.13, 0.02), (0.05, 0.2, 0.03),
           (0.28, 0.32, 0.02), (0.44, 0.48, 0)]
    radii = [0.085, 0.075, 0.06, 0.042, 0.018]
    for i in range(len(pts) - 1):
        strut("tusk", pts[i], pts[i + 1], (radii[i] + radii[i + 1]) / 2, P["bone"], 14)
    for i, (x, y, z) in enumerate(pts[1:-1]):
        torus("groove", x, y, z, radii[i + 1] + 0.004, 0.008, P["leather"],
              rz=math.pi / 2 - 0.35)
    _tag("f4", b)
    # f5 lake microbe colony: glowing discs on rock
    b = begin()
    blob("rock", 0, 0.08, 0, 0.36, 0.16, 0.3, P["rock"], seed=521, detail=3, rough=0.35)
    rng = random.Random(522)
    for i in range(12):
        a = rng.random() * math.tau
        r = rng.random() * 0.24
        cyl("colony", math.cos(a) * r, 0.2 + rng.random() * 0.05, math.sin(a) * r,
            0.035 + rng.random() * 0.04, 0.025, P["cyan_glow"], verts=12)
    _tag("f5", b)
    # f6 petrified pine cone: stacked scales
    b = begin()
    lathe("core", [(0.02, 0), (0.11, 0.06), (0.14, 0.18), (0.11, 0.34),
                   (0.05, 0.46), (0.001, 0.5)],
          P["leather"], segments=16, uv_scale=1.4)
    for row in range(6):
        y = 0.06 + row * 0.07
        r = 0.13 - abs(row - 2) * 0.014
        for i in range(8):
            a = i / 8 * math.tau + row * 0.4
            box("scale", math.cos(a) * r, y, math.sin(a) * r,
                0.07, 0.045, 0.03, P["deck"], ry=-a, rx=0.5, bevel=0.01)
    _tag("f6", b)
    # f7 forest amber: droplet with dark inclusion
    b = begin()
    lathe("drop", [(0.001, 0), (0.14, 0.03), (0.19, 0.16), (0.15, 0.34),
                   (0.07, 0.48), (0.001, 0.54)],
          P["amber"], segments=22, uv_scale=1.2)
    blob("inclusion", 0.02, 0.2, 0.03, 0.07, 0.05, 0.1, P["obsidian"],
         seed=531, detail=2, rough=0.4)
    for i in range(6):
        a = i / 6 * math.tau
        strut("leg", (0.02, 0.2, 0.03),
              (0.02 + math.cos(a) * 0.11, 0.16, 0.03 + math.sin(a) * 0.11),
              0.008, P["obsidian"], 6)
    _tag("f7", b)
    # f8 carved stone tablet: slab with sun/tunnel/eye rings
    b = begin()
    box("slab", 0, 0.3, 0, 0.52, 0.62, 0.09, P["rock"], rx=-0.12, bevel=0.03, uv_scale=1.0)
    for i, (y, r) in enumerate([(0.48, 0.11), (0.3, 0.085), (0.15, 0.06)]):
        torus("carving", 0, y, 0.055, r, 0.014, P["crystal_warm"], rx=math.pi / 2 - 0.12)
    cyl("eye", 0, 0.15, 0.06, 0.025, 0.02, P["core_glow"], rx=math.pi / 2 - 0.12, verts=12)
    _tag("f8", b)
    # f9 bronze astrolabe: nested rings on a stand
    b = begin()
    cyl("stand", 0, 0.06, 0, 0.16, 0.05, P["bronze"], verts=18)
    cyl("post", 0, 0.2, 0, 0.025, 0.24, P["bronze"], verts=10)
    torus("ring_outer", 0, 0.48, 0, 0.26, 0.022, P["bronze"], rx=math.pi / 2)
    torus("ring_mid", 0, 0.48, 0, 0.2, 0.018, P["brass"], rx=math.pi / 2, ry=0.7)
    torus("ring_inner", 0, 0.48, 0, 0.14, 0.015, P["bronze"], rx=0.5, ry=-0.6)
    cyl("pointer", 0, 0.48, 0.02, 0.012, 0.44, P["brass"], rz=0.9, verts=8)
    blob("core", 0, 0.48, 0, 0.05, 0.05, 0.05, P["crystal_warm"], seed=541, detail=2, rough=0.2)
    _tag("f9", b)
    # f10 obsidian idol: squat figure, closed-eye band
    b = begin()
    lathe("body", [(0.3, 0), (0.32, 0.08), (0.26, 0.3), (0.28, 0.48),
                   (0.2, 0.62), (0.001, 0.68)],
          P["obsidian"], segments=22, uv_scale=1.0)
    box("eye_band", 0, 0.52, 0.2, 0.3, 0.045, 0.06, P["brass"], bevel=0.012)
    for sx in [-0.3, 0.3]:
        tube("arm", [(sx, 0.45, 0.05), (sx * 1.15, 0.28, 0.14), (sx * 0.7, 0.14, 0.24)],
             0.055, P["obsidian"])
    torus("collar", 0, 0.4, 0.05, 0.2, 0.025, P["bronze"], rx=1.1)
    _tag("f10", b)
    # f11 heartbeat crystal: tall warm cluster
    b = begin()
    blob("base", 0, 0.03, 0, 0.3, 0.11, 0.27, P["rock"], seed=551, detail=2,
         rough=0.35, flat_bottom=True)
    for i, (x, z, h, r, lean) in enumerate(
            [(0, 0, 0.78, 0.15, 0.06), (0.17, 0.06, 0.52, 0.11, 0.38),
             (-0.16, 0.09, 0.44, 0.1, -0.34), (0.05, -0.15, 0.36, 0.09, 0.28)]):
        crystal("shard", x, 0.02, z, h, r, P["crystal_warm"], tilt=lean,
                yaw=i * 1.2, seed=560 + i)
    _tag("f11", b)
    # f12 Sleeper's scale: curved overlapping plates
    b = begin()
    for i in range(5):
        plate = cyl("plate", (i - 2) * 0.13, 0.16 - abs(i - 2) * 0.03, 0,
                    0.34 - i * 0.03, 0.05, P["sleeper"], rx=0.5, rz=0.25, verts=18)
        plate.scale = (1.0, 1.25, 1.0)
    _tag("f12", b)
    # logbook (lore pickup)
    b = begin()
    box("cover", 0, 0.05, 0, 0.42, 0.09, 0.32, P["blue"], bevel=0.02, uv_scale=1.6)
    box("pages", 0.012, 0.075, 0, 0.38, 0.055, 0.28, P["paper"], bevel=0.012, uv_scale=1.6)
    box("spine", -0.19, 0.05, 0, 0.05, 0.1, 0.33, P["orange_plain"], bevel=0.012)
    box("glow_strip", 0.03, 0.108, 0, 0.2, 0.012, 0.05, P["cyan_glow"], bevel=0.004)
    _tag("logbook", b)
    # cache crate (supply cache pickup)
    b = begin()
    box("body", 0, 0.22, 0, 0.72, 0.44, 0.52, P["wood"], bevel=0.02, uv_scale=1.0)
    for sx in [-0.33, 0.33]:
        box("band", sx, 0.22, 0, 0.05, 0.46, 0.54, P["dark"], bevel=0.01)
    box("stripe", 0, 0.36, 0, 0.74, 0.09, 0.54, P["orange_plain"], bevel=0.01)
    box("lid", 0, 0.46, 0, 0.74, 0.05, 0.54, P["wood_pale"], bevel=0.012, uv_scale=1.0)
    _tag("cache", b)
    # brass key
    b = begin()
    torus("bow", -0.2, 0.05, 0, 0.11, 0.028, P["brass"])
    cyl("shaft", 0.08, 0.05, 0, 0.03, 0.42, P["brass"], rz=math.pi / 2, verts=12)
    box("tooth", 0.24, 0.04, 0.07, 0.05, 0.04, 0.13, P["brass"], bevel=0.01)
    box("tooth2", 0.14, 0.04, 0.05, 0.05, 0.04, 0.09, P["brass"], bevel=0.01)
    torus("collar", -0.05, 0.05, 0, 0.045, 0.014, P["bronze"], rz=math.pi / 2)
    _tag("key", b)
    # ---- bonus / branch relics ----
    b = begin()  # frozen compass
    cyl("case", 0, 0.07, 0, 0.19, 0.07, P["brass"], verts=24)
    cyl("face", 0, 0.11, 0, 0.16, 0.015, P["paper"], verts=24)
    box("needle", 0, 0.125, 0.03, 0.025, 0.012, 0.24, P["beacon"], ry=0.4, bevel=0.004)
    torus("loop", 0, 0.16, -0.2, 0.05, 0.012, P["brass"], rx=math.pi / 2)
    _tag("compass", b)
    b = begin()  # warm lake pearl in a shell
    blob("shell", 0, 0.06, 0, 0.3, 0.12, 0.26, P["ice_deep"], seed=571, detail=3, rough=0.3)
    blob("pearl", 0, 0.22, 0, 0.15, 0.15, 0.15, P["crystal_warm"], seed=572, detail=3, rough=0.08)
    _tag("pearl", b)
    b = begin()  # old survey marker: brass post + stamped disc
    cyl("post", 0, 0.22, 0, 0.045, 0.44, P["brass"], verts=12)
    cyl("disc", 0, 0.48, 0, 0.17, 0.04, P["bronze"], verts=22)
    torus("disc_ring", 0, 0.505, 0, 0.11, 0.014, P["brass"])
    box("base", 0, 0.04, 0, 0.34, 0.08, 0.34, P["rock"], bevel=0.02)
    _tag("marker", b)
    b = begin()  # ruins sun disc
    cyl("disc", 0, 0.34, 0, 0.3, 0.05, P["brass"], rx=math.pi / 2 - 0.2, verts=28)
    torus("ring", 0, 0.35, 0.035, 0.2, 0.02, P["bronze"], rx=math.pi / 2 - 0.2)
    for i in range(8):
        a = i / 8 * math.tau
        box("ray", math.cos(a) * 0.36, 0.34 + math.sin(a) * 0.36, 0,
            0.05, 0.14, 0.04, P["brass"], rz=a - math.pi / 2, bevel=0.01)
    box("stand", 0, 0.06, -0.05, 0.4, 0.12, 0.24, P["rock"], bevel=0.02)
    _tag("sundisc", b)
    b = begin()  # vault warning tablet
    box("slab", 0, 0.28, 0, 0.46, 0.56, 0.08, P["obsidian"], rx=-0.1, bevel=0.025, uv_scale=1.0)
    for i, y in enumerate([0.44, 0.3, 0.16]):
        torus("symbol", -0.1 + i * 0.1, y, 0.05, 0.045, 0.011, P["cyan_glow"],
              rx=math.pi / 2 - 0.1)
    box("scratch", 0.12, 0.14, 0.05, 0.16, 0.02, 0.015, P["beacon"], rz=0.7, bevel=0.004)
    _tag("warntablet", b)
    b = begin()  # warm shed scale (single large plate)
    plate = cyl("plate", 0, 0.2, 0, 0.42, 0.06, P["sleeper"], rx=0.55, verts=20)
    plate.scale = (1.0, 1.3, 1.0)
    torus("rim", 0, 0.24, 0.08, 0.3, 0.025, P["crystal_warm"], rx=math.pi / 2 - 0.55)
    _tag("shedscale", b)
    b = begin()  # cracked sled runner
    tube("runner", [(-0.5, 0.06, 0), (-0.1, 0.05, 0), (0.25, 0.08, 0),
                    (0.48, 0.24, 0)], 0.04, P["deck"])
    for sx in [-0.32, 0.05]:
        box("upright", sx, 0.2, 0, 0.06, 0.3, 0.06, P["wood"], bevel=0.012)
    box("deck", -0.14, 0.37, 0, 0.62, 0.045, 0.3, P["wood_pale"], bevel=0.012, uv_scale=1.0)
    box("crack", 0.12, 0.07, 0.03, 0.16, 0.02, 0.02, P["obsidian"], rz=0.5, bevel=0.004)
    _tag("sled", b)
    b = begin()  # brass plumb bob on a cord
    tube("cord", [(0, 0.62, 0), (0.03, 0.45, 0.01), (0.05, 0.32, 0.02)], 0.012, P["rope"])
    lathe("bob", [(0.001, 0), (0.07, 0.08), (0.1, 0.2), (0.07, 0.3), (0.02, 0.34)],
          P["brass"], x=0.05, z=0.02, segments=18, uv_scale=1.3)
    box("tripod", 0, 0.64, 0, 0.4, 0.04, 0.4, P["deck"], bevel=0.012)
    _tag("plumb", b)
    b = begin()  # survey chain coil
    for i in range(3):
        torus("coil", 0, 0.05 + i * 0.07, 0, 0.24 - i * 0.03, 0.028, P["steel"])
    box("tag", 0.26, 0.08, 0.1, 0.14, 0.09, 0.015, P["brass"], ry=0.5, bevel=0.006)
    _tag("chain", b)
    b = begin()  # amber beetle
    lathe("drop", [(0.001, 0), (0.16, 0.04), (0.21, 0.2), (0.16, 0.4),
                   (0.07, 0.54), (0.001, 0.6)],
          P["amber"], segments=22, uv_scale=1.2)
    blob("beetle", 0, 0.24, 0.02, 0.09, 0.06, 0.13, P["obsidian"], seed=581,
         detail=2, rough=0.3)
    for i in range(6):
        sx = -1 if i < 3 else 1
        strut("leg", (0, 0.24, 0.02),
              (sx * 0.13, 0.18, -0.06 + (i % 3) * 0.07), 0.009, P["obsidian"], 6)
    _tag("beetle", b)
    b = begin()  # carved eye bead
    blob("bead", 0, 0.2, 0, 0.2, 0.24, 0.2, P["ice_deep"], seed=591, detail=3, rough=0.15)
    torus("eye", 0, 0.24, 0.18, 0.09, 0.018, P["brass"], rx=math.pi / 2)
    cyl("pupil", 0, 0.24, 0.19, 0.035, 0.02, P["obsidian"], rx=math.pi / 2, verts=14)
    _tag("eyebead", b)
    b = begin()  # uncut key blank
    torus("bow", -0.24, 0.06, 0, 0.13, 0.032, P["steel"])
    box("blade", 0.12, 0.05, 0, 0.52, 0.035, 0.11, P["galv"], bevel=0.012)
    box("groove", 0.12, 0.07, 0, 0.44, 0.012, 0.03, P["dark"], bevel=0.004)
    _tag("keyblank", b)
    b = begin()  # warm heartstone
    blob("stone", 0, 0.22, 0, 0.24, 0.28, 0.22, P["crystal_warm"], seed=601,
         detail=3, rough=0.28)
    torus("vein", 0, 0.24, 0.1, 0.15, 0.016, P["core_glow"], rx=1.1, ry=0.4)
    _tag("heartstone", b)
    b = begin()  # generic specimen cluster
    blob("base", 0, 0.03, 0, 0.3, 0.1, 0.27, P["rock"], seed=611, detail=2,
         rough=0.35, flat_bottom=True)
    for i, (x, z, h, r, lean) in enumerate(
            [(0, 0, 0.52, 0.13, 0.1), (0.16, 0.07, 0.36, 0.1, 0.42),
             (-0.15, 0.1, 0.3, 0.09, -0.38), (0.05, -0.16, 0.26, 0.08, 0.3),
             (-0.1, -0.12, 0.2, 0.07, -0.5)]):
        crystal("shard", x, 0.02, z, h, r, P["crystal"], tilt=lean,
                yaw=i * 1.3, seed=620 + i)
    _tag("specimen", b)
    # finalize with per-prefix material merge
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in objects:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except RuntimeError:
                obj.modifiers.remove(mod)
        obj.select_set(False)
    for obj in objects:
        apply_uvs(obj)
    groups = {}
    for obj in objects:
        prefix = obj.name.split("__")[0]
        key = (prefix, obj.data.materials[0].name if obj.data.materials else "none")
        groups.setdefault(key, []).append(obj)
    for (prefix, mat_name), objs in groups.items():
        if len(objs) < 2:
            objs[0].name = f"{prefix}__{mat_name}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        bpy.context.object.name = f"{prefix}__{mat_name}"
    remaining = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    tris = tri_count(remaining)
    path = os.path.join(OUT, "finds_atlas.gltf")
    bpy.ops.object.select_all(action="SELECT")
    export_embedded(path)
    size_kb = os.path.getsize(path) // 1024
    print(f"ASSET finds_atlas: {tris} tris, {len(remaining)} meshes, {size_kb} KB")
    return {"name": "finds_atlas", "tris": tris, "meshes": len(remaining),
            "kb": size_kb, "budget": 30000}
