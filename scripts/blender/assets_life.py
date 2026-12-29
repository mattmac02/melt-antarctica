# Wildlife: gentoo penguin, seal, skua, distant whale.
# Named nodes (FlipperL/R, WingL/R) keep their pivots for code motion.
import math
from lib import *

P = palette()

def penguin():
    reset()
    # gentoo, 0.78 m, facing +z. Lathe body, white belly bib, flippers
    # as separate pivoted nodes, beak, feet, tail.
    lathe("body", [(0.001, 0.02), (0.16, 0.04), (0.21, 0.18), (0.22, 0.38),
                   (0.19, 0.58), (0.14, 0.7), (0.001, 0.78)],
          P["penguin"], segments=26, uv_scale=1.1)
    belly = lathe("belly", [(0.001, 0.06), (0.13, 0.1), (0.165, 0.3),
                            (0.15, 0.5), (0.09, 0.62), (0.001, 0.66)],
                  P["penguin_belly"], z=0.075, segments=22, uv_scale=1.2)
    for v in belly.data.vertices:
        v.co.y *= 0.72  # flatten front-to-back (blender y = -game z)
    # head markings: white eye patches + orange beak
    for sx in [-1, 1]:
        blob("eye_patch", sx * 0.085, 0.7, 0.1, 0.045, 0.035, 0.03,
             P["penguin_belly"], seed=701 + sx, detail=2, rough=0.1)
        cyl("eye", sx * 0.085, 0.705, 0.135, 0.016, 0.02, P["obsidian"],
            rx=math.pi / 2, verts=10)
    cyl("beak", 0, 0.665, 0.17, 0.035, 0.13, P["beak"], rx=math.pi / 2 + 0.25,
        r2=0.008, verts=12)
    # flippers: pivoted at shoulder, geometry hangs below origin
    for name, sx in [("FlipperL", -1), ("FlipperR", 1)]:
        flip = blob(name, sx * 0.23, 0.42, -0.01, 0.055, 0.24, 0.11,
                    P["penguin"], seed=710 + sx, detail=3, rough=0.15)
        flip.rotation_euler = to_blender_rot(0.1, 0, sx * 0.28)
        # move origin to shoulder: shift mesh down, object up
        for v in flip.data.vertices:
            v.co.z -= 0.18
        flip.location.z += 0.18
    # tail + feet
    box("tail", 0, 0.09, -0.2, 0.14, 0.05, 0.2, P["penguin"], rx=0.5, bevel=0.02)
    for sx in [-1, 1]:
        box("foot", sx * 0.09, 0.02, 0.1, 0.11, 0.035, 0.2, P["beak"], bevel=0.015)
        for toe in [-0.035, 0, 0.035]:
            box("toe", sx * 0.09 + toe, 0.015, 0.22, 0.028, 0.025, 0.07,
                P["beak"], bevel=0.008)
    return finalize("penguin", OUT, 4200, keep_separate=("FlipperL", "FlipperR"))

def seal():
    reset()
    # lathe body lying horizontal, head toward +z, raised head, flippers
    profile = [(0.001, -1.05), (0.16, -0.92), (0.3, -0.6), (0.38, -0.15),
               (0.4, 0.3), (0.34, 0.68), (0.24, 0.95), (0.13, 1.12),
               (0.001, 1.18)]
    lathe("body", profile, P["seal"], segments=26, rx=math.pi / 2, uv_scale=0.7)
    lathe("head", [(0.001, -0.16), (0.13, -0.1), (0.17, 0.05), (0.14, 0.18),
                   (0.06, 0.26), (0.001, 0.28)],
          P["seal"], y=0.3, z=1.12, segments=20, rx=0.5, uv_scale=1.0)
    blob("muzzle", 0, 0.38, 1.32, 0.09, 0.07, 0.1, P["seal"], seed=721,
         detail=2, rough=0.15)
    for sx in [-1, 1]:
        cyl("eye", sx * 0.1, 0.44, 1.3, 0.028, 0.02, P["obsidian"],
            rx=math.pi / 2, ry=sx * 0.7, verts=10)
        flip = blob("flipper", sx * 0.42, -0.14, 0.55, 0.3, 0.05, 0.16,
                    P["seal"], seed=730 + sx, detail=3, rough=0.15)
        flip.rotation_euler = to_blender_rot(-0.4, sx * 0.5, sx * 0.3)
        tail = blob("tail_flipper", sx * 0.16, 0.02, -1.22, 0.14, 0.04, 0.3,
                    P["seal"], seed=740 + sx, detail=2, rough=0.15)
        tail.rotation_euler = to_blender_rot(0.3, sx * 0.5, 0)
    # pale belly + spots via lighter lathe underside
    belly = lathe("belly", [(0.001, -0.8), (0.28, -0.3), (0.33, 0.3),
                            (0.24, 0.8), (0.001, 1.0)],
                  P["sleeper_belly"], y=-0.16, segments=22, rx=math.pi / 2,
                  uv_scale=0.8)
    for v in belly.data.vertices:
        v.co.z *= 0.6
    return finalize("seal", OUT, 3600)

def skua():
    reset()
    # body along +z, wings as pivoted nodes for flap-glide
    profile = [(0.001, -0.42), (0.07, -0.3), (0.11, -0.05), (0.1, 0.18),
               (0.07, 0.34), (0.045, 0.44), (0.001, 0.5)]
    lathe("body", profile, P["skua"], segments=16, rx=math.pi / 2, uv_scale=1.6)
    cyl("beak", 0, 0.01, 0.55, 0.035, 0.16, P["obsidian"], rx=math.pi / 2,
        r2=0.006, verts=9)
    blob("head", 0, 0.03, 0.42, 0.075, 0.07, 0.09, P["skua"], seed=751,
         detail=2, rough=0.12)
    for sx in [-1, 1]:
        cyl("eye", sx * 0.055, 0.05, 0.46, 0.014, 0.015, P["obsidian"],
            ry=sx * 1.1, rz=math.pi / 2, verts=8)
    # tail fan
    box("tail", 0, 0, -0.52, 0.3, 0.018, 0.3, P["skua_wing"], bevel=0.008)
    # wings: swept planform, slight gull bend, pivot at root
    for name, sx in [("WingL", -1), ("WingR", 1)]:
        verts, faces = [], []
        # span stations: (x, chord_front_z, chord_back_z, y)
        stations = [(0.0, 0.16, -0.18, 0.02), (0.35, 0.19, -0.17, 0.05),
                    (0.7, 0.15, -0.13, 0.045), (1.02, 0.05, -0.07, 0.01),
                    (1.12, -0.01, -0.03, -0.02)]
        for x, fz, bz, y in stations:
            verts.append((sx * x, -fz, y))
            verts.append((sx * x, -bz, y))
        for i in range(len(stations) - 1):
            a = i * 2
            if sx > 0:
                faces.append((a, a + 2, a + 3, a + 1))
            else:
                faces.append((a, a + 1, a + 3, a + 2))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        wing = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(wing)
        # solidify for a real wing edge
        mod = wing.modifiers.new("sol", "SOLIDIFY")
        mod.thickness = 0.016
        finish_part(wing, P["skua_wing"], smooth=True, uv="box", uv_scale=1.4)
        # white wing flash
        box(name + "_flash", sx * 0.82, 0.045, -0.02, 0.3, 0.012, 0.09,
            P["penguin_belly"], ry=sx * 0.12, bevel=0.004)
    return finalize("skua", OUT, 1800,
                    keep_separate=("WingL", "WingR", "WingL_flash", "WingR_flash"))

def whale():
    reset()
    # distant whale back arc + dorsal fin, head toward +z
    profile = [(0.001, -4.6), (0.7, -3.4), (1.15, -1.2), (1.25, 0.6),
               (1.0, 2.6), (0.55, 4.0), (0.001, 4.7)]
    body = lathe("back", profile, P["whale"], segments=26, rx=math.pi / 2,
                 uv_scale=0.3)
    for v in body.data.vertices:
        v.co.z *= 0.78
    fin = blob("dorsal", 0, 0.95, -2.6, 0.09, 0.55, 0.7, P["whale"], seed=761,
               detail=3, rough=0.15)
    fin.rotation_euler = to_blender_rot(-0.45, 0, 0)
    for sx in [-1, 1]:
        fluke = blob("fluke", sx * 1.1, 0.25, -4.7, 1.25, 0.12, 0.55,
                     P["whale"], seed=770 + sx, detail=3, rough=0.15)
        fluke.rotation_euler = to_blender_rot(-0.15, sx * 0.4, sx * 0.12)
    return finalize("whale", OUT, 3200)
