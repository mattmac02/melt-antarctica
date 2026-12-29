# Cavern + deep assets: timber, lamps, crystals, finds/relics atlas,
# statue, frozen tree, iceplant, the Sleeper, landscape unit geometry.
import math, random
from lib import *

P = palette()

def timber_beam():
    reset()
    box("beam", 0, 0, 0, 1, 1, 1, P["wood"], bevel=0.035, uv_scale=0.9)
    return finalize("timber_beam", OUT, 300)

def timber_plank():
    reset()
    box("plank", 0, 0, 0, 1, 1, 1, P["deck"], bevel=0.03, uv_scale=1.1)
    return finalize("timber_plank", OUT, 300)

def cavern_lamp():
    reset()
    # origin at crossbeam underside; bulb centre at y -0.68 (scene.ts)
    cyl("cord", 0, -0.21, 0, 0.014, 0.42, P["dark"], verts=7)
    lathe("shade", [(0.17, -0.68), (0.16, -0.64), (0.09, -0.54), (0.05, -0.46)],
          P["dark"], segments=18, uv_scale=1.4)
    torus("shade_rim", 0, -0.68, 0, 0.17, 0.014, P["orange_plain"])
    cyl("socket", 0, -0.5, 0, 0.035, 0.08, P["brass"], verts=10)
    # bulb as separate node for instancing with its own material
    lathe("LampBulb", [(0.001, -0.76), (0.04, -0.74), (0.058, -0.68),
                       (0.045, -0.62), (0.02, -0.59)],
          P["lamp_glow"], segments=16, uv_scale=1.8)
    # rename merged body node predictably
    return finalize("cavern_lamp", OUT, 900, keep_separate=("LampBulb",))

def crystal_cluster(name, material, seed, scale=1.0):
    reset()
    blob("base", 0, 0.02, 0, 0.34 * scale, 0.12 * scale, 0.3 * scale,
         P["rock"], seed=seed, detail=2, rough=0.35, flat_bottom=True)
    shards = [(0, 0, 0.62, 0.14, 0.08), (0.18, 0.08, 0.44, 0.11, 0.4),
              (-0.17, 0.11, 0.37, 0.1, -0.36), (0.06, -0.18, 0.32, 0.09, 0.3),
              (-0.11, -0.14, 0.25, 0.08, -0.48), (0.24, -0.1, 0.28, 0.07, 0.55),
              (-0.24, -0.05, 0.2, 0.06, -0.6)]
    for i, (x, z, h, r, lean) in enumerate(shards):
        crystal(f"shard{i}", x * scale, 0.02, z * scale, h * scale, r * scale,
                material, tilt=lean, yaw=i * 1.1, seed=seed + i)
    snow_cap("cluster_snow", 0.1 * scale, 0.0, 0.16 * scale, 0.5 * scale,
             0.4 * scale, P["snow"], h=0.08 * scale, seed=seed + 20)
    return finalize(name, OUT, 2200)

def plinth():
    reset()
    obj = lathe("plinth", [(0.52, 0.0), (0.58, 0.07), (0.5, 0.16), (0.42, 0.2),
                     (0.001, 0.21)],
          P["ice"], segments=11, uv_scale=1.0)
    for p in obj.data.polygons:
        p.use_smooth = False
    return finalize("plinth", OUT, 500)

def statue_figure():
    reset()
    stone = mat("statue_stone", 0x8fa5b5, 0.82, 0.02, "rock", 91)
    box("plinth", 0, 0.18, 0, 1.15, 0.36, 1.15, stone, bevel=0.04, uv_scale=0.6)
    box("plinth_top", 0, 0.42, 0, 0.95, 0.14, 0.95, stone, bevel=0.03, uv_scale=0.6)
    # robed figure: lathe robe with fold ridges, shoulders, hooded head
    lathe("robe", [(0.52, 0.48), (0.5, 0.7), (0.4, 1.3), (0.34, 1.9),
                   (0.38, 2.25), (0.3, 2.5), (0.16, 2.62)],
          stone, segments=26, uv_scale=0.6)
    for i in range(8):
        a = i / 8 * math.tau
        tube("fold", [(math.cos(a) * 0.5, 0.55, math.sin(a) * 0.5),
                      (math.cos(a) * 0.4, 1.3, math.sin(a) * 0.4),
                      (math.cos(a) * 0.35, 2.1, math.sin(a) * 0.35)],
             0.035, stone)
    lathe("hood", [(0.3, 2.45), (0.32, 2.7), (0.24, 2.95), (0.1, 3.08),
                   (0.001, 3.1)],
          stone, segments=22, uv_scale=0.7)
    lathe("face", [(0.13, 2.52), (0.16, 2.68), (0.14, 2.86), (0.06, 2.96)],
          P["obsidian"], z=0.1, segments=18, uv_scale=0.9)
    # arms folded, holding a disc (sun/tunnel/eye motif)
    tube("arm_l", [(-0.34, 2.3, 0.05), (-0.42, 1.95, 0.22), (-0.16, 1.78, 0.38)],
         0.085, stone)
    tube("arm_r", [(0.34, 2.3, 0.05), (0.42, 1.95, 0.22), (0.16, 1.78, 0.38)],
         0.085, stone)
    cyl("disc", 0, 1.82, 0.42, 0.24, 0.05, P["bronze"], rx=math.pi / 2 - 0.25, verts=24)
    torus("disc_ring", 0, 1.84, 0.45, 0.15, 0.02, P["brass"], rx=math.pi / 2 - 0.25)
    snow_cap("statue_snow", 0, 3.02, -0.05, 0.55, 0.5, P["snow"], h=0.14, seed=301)
    snow_cap("statue_snow2", -0.3, 0.5, 0.3, 0.8, 0.7, P["snow"], h=0.16, seed=302)
    icicles("statue_ic", -0.3, 0.42, 0.3, 0.42, 2.45, 5, P["ice"], seed=303)
    return finalize("statue_figure", OUT, 7000)

def dead_tree():
    reset()
    bark = mat("frozen_bark", 0x5a4a3a, 0.94, 0.0, "wood", 92)
    # bent tapered trunk from stacked segments, root flare, branches
    pts = [(0, 0, 0), (0.08, 0.9, 0.03), (0.2, 1.8, -0.04), (0.38, 2.7, 0.05),
           (0.62, 3.5, -0.02), (0.9, 4.15, 0.06)]
    radii = [0.34, 0.27, 0.21, 0.16, 0.11, 0.05]
    for i in range(len(pts) - 1):
        strut("trunk", pts[i], pts[i + 1], (radii[i] + radii[i + 1]) / 2, bark, 12)
    for i in range(5):
        a = i / 5 * math.tau + 0.5
        tube("root", [(0, 0.25, 0), (math.cos(a) * 0.45, 0.08, math.sin(a) * 0.45),
                      (math.cos(a) * 0.85, -0.02, math.sin(a) * 0.85)],
             0.09, bark)
    branches = [
        [(0.2, 1.8, -0.04), (-0.55, 2.35, 0.25), (-1.15, 2.6, 0.4)],
        [(0.38, 2.7, 0.05), (1.05, 3.2, -0.3), (1.55, 3.45, -0.45)],
        [(0.3, 2.25, 0), (0.15, 3.0, 0.65), (0.05, 3.55, 1.0)],
        [(0.62, 3.5, -0.02), (0.25, 4.05, -0.55), (0.05, 4.4, -0.85)],
        [(-0.55, 2.35, 0.25), (-0.95, 2.95, 0.1), (-1.2, 3.35, 0.02)],
    ]
    for b in branches:
        for i in range(len(b) - 1):
            strut("branch", b[i], b[i + 1], 0.07 - i * 0.025, bark, 9)
    # ice sheath patches + snow
    for i, (x, y, z) in enumerate([(0.1, 1.1, 0.2), (0.42, 2.6, 0.16),
                                   (-0.5, 2.3, 0.3), (0.7, 3.6, 0.1)]):
        blob("ice_sheath", x, y, z, 0.16, 0.34, 0.16, P["ice"], seed=310 + i,
             detail=2, rough=0.3)
    snow_cap("tree_snow", 0, 0.0, 0.3, 1.7, 1.4, P["snow"], h=0.3, seed=311)
    return finalize("dead_tree", OUT, 5000)

def iceplant():
    reset()
    blob("base", 0, 0.03, 0, 0.42, 0.14, 0.42, P["ice_deep"], seed=321,
         detail=3, rough=0.25, flat_bottom=True)
    # rosette of curved crystal leaves
    for ring, (n, tilt, h, r) in enumerate([(9, 0.85, 0.85, 0.1),
                                            (7, 0.5, 1.15, 0.11),
                                            (5, 0.22, 1.45, 0.1)]):
        for i in range(n):
            a = i / n * math.tau + ring * 0.5
            crystal("leaf", math.cos(a) * 0.16, 0.05, math.sin(a) * 0.16,
                    h, r, P["crystal"] if ring < 2 else P["ice"],
                    tilt=tilt, yaw=-a, seed=330 + ring * 20 + i)
    crystal("heart", 0, 0.08, 0, 1.7, 0.13, P["crystal_warm"], tilt=0.05, seed=399)
    return finalize("iceplant", OUT, 3200)

def sleeper():
    reset()
    # The Sleeper: vast whale-like entity, head toward +z, ~8.6 m long,
    # 2.9 m tall. Lathe body squashed, scale-plate rows, fins, fluke,
    # closed eye ridge (the waking eye stays a live mesh in scene.ts).
    profile = [(0.001, -4.3), (0.35, -3.9), (0.62, -3.2), (0.95, -2.2),
               (1.22, -1.0), (1.38, 0.2), (1.42, 1.2), (1.34, 2.2),
               (1.12, 3.1), (0.78, 3.8), (0.4, 4.2), (0.001, 4.35)]
    body = lathe("body", profile, P["sleeper"], y=1.45, segments=36,
                 rx=math.pi / 2, scale=(1.0, 1.0, 1.0), uv_scale=0.32)
    # squash vertically a touch (lathe axis now along z after rx)
    for v in body.data.vertices:
        v.co.z *= 0.92
    # belly plate
    belly = lathe("belly", [(0.001, -2.6), (0.8, -1.6), (1.05, 0.2),
                            (0.95, 1.8), (0.55, 3.2), (0.001, 3.7)],
                  P["sleeper_belly"], y=0.78, segments=28, rx=math.pi / 2,
                  uv_scale=0.4)
    for v in belly.data.vertices:
        v.co.z *= 0.55
        v.co.x *= 0.82
    # scale plates: overlapping rows along the back
    rng = random.Random(401)
    for row in range(9):
        z = -3.0 + row * 0.78
        width = 1.05 - abs(row - 4) * 0.11
        for col in range(-2, 3):
            x = col * width * 0.42
            y = 1.45 + math.sqrt(max(0.05, 1.32 ** 2 - x * x)) * 0.92 - 0.12
            plate = cyl("scale", x, y, z + (rng.random() - 0.5) * 0.08,
                        0.34 - abs(col) * 0.045, 0.055, P["sleeper"],
                        rx=0.5, rz=col * 0.32, verts=14, uv_scale=1.1)
            plate.scale = (1.0, 1.25, 1.0)
    # dorsal ridge crystals (warm seams)
    for i in range(6):
        z = -2.4 + i * 0.95
        crystal("ridge", 0, 2.62 - abs(i - 2.5) * 0.09, z, 0.5, 0.11,
                P["crystal_warm"], tilt=0.35, seed=410 + i)
    # head: brow ridge, closed eye, jaw line, baleen hints
    torus("brow_l", -0.62, 1.95, 3.55, 0.3, 0.09, P["sleeper"], rx=0.7, ry=0.5)
    torus("brow_r", 0.62, 1.95, 3.55, 0.3, 0.09, P["sleeper"], rx=0.7, ry=-0.5)
    for sx in [-1, 1]:
        lathe("eye", [(0.001, 0), (0.13, 0.03), (0.16, 0.1), (0.08, 0.16),
                      (0.001, 0.18)],
              P["obsidian"], x=sx * 0.62, y=1.82, z=3.78, segments=16,
              rx=math.pi / 2.4, uv_scale=1.4)
        tube("jaw", [(sx * 0.85, 1.15, 2.6), (sx * 0.72, 0.95, 3.5),
                     (sx * 0.3, 0.92, 4.15)], 0.045, P["sleeper_belly"])
    for i in range(7):
        x = -0.36 + i * 0.12
        box("baleen", x, 0.98, 4.05 - abs(x) * 0.35, 0.05, 0.3, 0.02,
            P["bone"], rx=0.25, bevel=0.008)
    # pectoral fins + tail fluke (shaped, tapered)
    for sx in [-1, 1]:
        fin = blob("fin", sx * 1.55, 0.85, 1.9, 0.95, 0.14, 0.42,
                   P["sleeper"], seed=420 + sx, detail=3, rough=0.18)
        fin.rotation_euler = to_blender_rot(0.15, sx * -0.5, sx * 0.35)
        fluke = blob("fluke", sx * 0.85, 1.5, -4.35, 0.95, 0.13, 0.5,
                     P["sleeper"], seed=430 + sx, detail=3, rough=0.18)
        fluke.rotation_euler = to_blender_rot(-0.2, sx * 0.45, sx * 0.18)
    # frost + snow settling on the back, ice shards around the body
    snow_cap("sleeper_snow", 0.3, 2.72, 0.4, 2.0, 3.2, P["snow"], h=0.3, seed=441)
    snow_cap("sleeper_snow2", -0.5, 2.55, -2.2, 1.5, 2.0, P["snow"], h=0.24, seed=442)
    for i in range(8):
        a = i / 8 * math.tau + 0.3
        crystal("shard", math.cos(a) * 2.1, -0.05, math.sin(a) * 3.4,
                0.7 + (i % 3) * 0.25, 0.16, P["ice"], tilt=0.4,
                yaw=-a, seed=450 + i)
    return finalize("sleeper", OUT, 16000)

# ---------------------------------------------------------------- landscape
def iceberg():
    reset()
    rings = [(-0.55, 1.0), (-0.08, 0.94), (0.34, 0.72), (0.68, 0.46), (0.94, 0.2)]
    seg = 13
    rng = random.Random(23)
    jag = [0.72 + rng.random() * 0.55 for _ in range(seg)]
    verts, faces = [], []
    for ri, (y, r) in enumerate(rings):
        for i in range(seg):
            a = i / seg * math.tau
            rr = r * jag[i] * (1 + 0.12 * math.sin(a * 3 + ri * 1.7))
            verts.append((math.cos(a) * rr + ri * 0.05, -math.sin(a) * rr, y))
    for ri in range(len(rings) - 1):
        for i in range(seg):
            a = ri * seg + i
            b = ri * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    apex = len(verts)
    verts.append((0.22, -0.05, 1.12))
    top = (len(rings) - 1) * seg
    for i in range(seg):
        faces.append((top + i, top + (i + 1) % seg, apex))
    mesh = bpy.data.meshes.new("berg")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("berg", mesh)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons:
        p.use_smooth = False
    # vertex colours: deep blue waterline to snow summit (bergMat uses them)
    layer = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
    deep = (0.18, 0.5, 0.72, 1); mid = (0.62, 0.87, 0.94, 1); top_c = (1, 1, 1, 1)
    for i, v in enumerate(mesh.vertices):
        t = max(0.0, min(1.0, (v.co.z + 0.55) / 0.8))
        c = tuple(deep[k] + (mid[k] - deep[k]) * t for k in range(3))
        t2 = max(0.0, min(1.0, (v.co.z - 0.25) / 0.7))
        c = tuple(c[k] + (top_c[k] - c[k]) * t2 for k in range(3)) + (1,)
        layer.data[i].color = c
    finish_part(obj, P["ice"], uv="box", uv_scale=0.5)
    return finalize("iceberg", OUT, 800)

def ice_slab():
    reset()
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = "slab"
    obj.dimensions = (1.0, 0.72, 0.34)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # subdivide + displace for a faceted pressure slab
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.subdivide(number_cuts=3)
    bpy.ops.object.mode_set(mode="OBJECT")
    rng = random.Random(19)
    for v in obj.data.vertices:
        v.co.x += (rng.random() - 0.5) * 0.07
        v.co.y += (rng.random() - 0.5) * 0.07
        v.co.z += (rng.random() - 0.5) * 0.06
    for p in obj.data.polygons:
        p.use_smooth = False
    finish_part(obj, P["ice"], uv="box", uv_scale=0.7)
    return finalize("ice_slab", OUT, 600)

def rock_chunk():
    reset()
    obj = blob("rock", 0, 0, 0, 0.62, 0.51, 0.62, P["rock"], seed=5,
               detail=2, rough=0.55)
    for p in obj.data.polygons:
        p.use_smooth = False
    return finalize("rock_chunk", OUT, 500)

def drift_ridge(name, sharp):
    reset()
    # unit drift strip 1x1, crest offset, feathered ends (matches the
    # procedural driftRidgeGeometry/sastrugiGeometry bounds)
    seg_x, seg_z = 18, 10
    verts, faces = [], []
    for j in range(seg_z + 1):
        for i in range(seg_x + 1):
            x = i / seg_x - 0.5
            z = j / seg_z - 0.5
            taper = max(0.0, 1 - abs(x * 2) ** (3.2 if sharp else 2.6)) ** (0.5 if sharp else 0.62)
            crest_w = 0.13 if sharp else 0.3
            crest_c = -0.16 if sharp else -0.09
            crest = math.exp(-(((z - crest_c) / crest_w) ** 2))
            tail = math.exp(-(((z - 0.28) / 0.26) ** 2)) * 0.32
            n = 1 + 0.13 * math.sin(x * 21 + z * 13)
            y = max(0.0, (crest + tail) * taper * n - 0.02)
            verts.append((x, -z, y))
    for j in range(seg_z):
        for i in range(seg_x):
            a = j * (seg_x + 1) + i
            faces.append((a, a + 1, a + seg_x + 2, a + seg_x + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    finish_part(obj, P["snow"], smooth=True, uv="box", uv_scale=0.8)
    return finalize(name, OUT, 700)
