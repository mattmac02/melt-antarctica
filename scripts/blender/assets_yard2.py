# Yard assets part 2: lights, mast, flag, props, tier equipment.
import math, random
from lib import *

P = palette()

def work_light():
    reset()
    for i in range(3):
        a = i / 3 * math.tau + 0.5
        strut("leg", (math.cos(a) * 0.62, 0.02, math.sin(a) * 0.62),
              (math.cos(a) * 0.08, 1.75, math.sin(a) * 0.08), 0.03, P["yellow"], 8)
        snow_cap("foot_snow", math.cos(a) * 0.62, 0.0, math.sin(a) * 0.62,
                 0.55, 0.45, P["snow"], h=0.15, seed=100 + i)
    cyl("pole", 0, 1.85, 0, 0.038, 1.15, P["dark"], r2=0.035, verts=10)
    cyl("collar", 0, 1.55, 0, 0.06, 0.09, P["steel"], verts=10)
    box("bar", 0, 2.42, 0, 0.85, 0.06, 0.06, P["dark"], bevel=0.015)
    for hx in [-0.24, 0.24]:
        box("head", hx, 2.42, 0.05, 0.34, 0.26, 0.14, P["dark"], rx=0.38, bevel=0.03)
        box("face", hx, 2.375, 0.128, 0.28, 0.2, 0.015, P["lamp_glow"],
            rx=0.38, bevel=0.006)
        for f in range(3):
            box("fin", hx - 0.1 + f * 0.1, 2.56, -0.02, 0.03, 0.05, 0.16,
                P["dark"], rx=0.38, bevel=0.008)
        snow_cap("head_snow", hx, 2.58, 0.02, 0.42, 0.24, P["snow"], h=0.09,
                 seed=int(hx * 100 + 200))
    tube("cable", [(0, 2.3, -0.06), (0.14, 1.55, -0.14), (-0.1, 0.8, -0.2),
                   (0.34, 0.08, -0.42), (0.85, 0.05, -0.7)], 0.026, P["rubber"])
    return finalize("work_light", OUT, 3000)

def antenna_mast():
    reset()
    box("base", 0, 0.27, 0, 0.85, 0.55, 0.85, P["concrete"], bevel=0.03)
    cyl("mast", 0, 4.75, 0, 0.09, 9.5, P["steel"], r2=0.045, verts=10)
    for ay in [2.2, 4.4, 6.6]:
        cyl("mast_band", 0, ay, 0, 0.085 - ay * 0.004, 0.09, P["orange_plain"], verts=10)
    box("junction", 0.18, 1.05, 0.28, 0.34, 0.48, 0.16, P["dark"], ry=0.6, bevel=0.02)
    snow_cap("mast_snow", 0, 0.0, 0.35, 1.55, 1.4, P["snow"], h=0.3, seed=111)
    for ay, alen in [(7.6, 1.7), (8.5, 1.25), (9.2, 0.8)]:
        cyl("arm", 0, ay, 0, 0.025, alen, P["steel"], rz=math.pi / 2, verts=7)
        for s in [-1, 1]:
            cyl("tip", s * alen / 2, ay + 0.24, 0, 0.014, 0.55, P["steel"], verts=6)
    dish_profile = [(max(0.001, (i / 10) * 0.62), ((i / 10) * 0.62) ** 2 * 0.62)
                    for i in range(11)]
    lathe("dish", dish_profile, P["galv"], 0.45, 5.6, 0, segments=26,
          rx=0.9, rz=-1.15)
    strut("dish_arm", (0, 5.45, 0), (0.45, 5.6, 0), 0.03, P["dark"], 8)
    cyl("beacon", 0, 9.62, 0, 0.11, 0.2, P["beacon"], r2=0.09, verts=14)
    cyl("beacon_base", 0, 9.48, 0, 0.07, 0.08, P["dark"], verts=10)
    # guy-wire anchors (wires themselves stay lines in scene.ts)
    for gx, gz in [(-2.6, -2.5), (2.6, -2.7), (-0.2, 2.9)]:
        box("anchor", gx, 0.09, gz, 0.34, 0.18, 0.34, P["concrete"], bevel=0.02)
        torus("anchor_eye", gx, 0.24, gz, 0.06, 0.016, P["steel"], rx=math.pi / 2)
    return finalize("antenna_mast", OUT, 3000)

def string_pole():
    reset()
    cyl("pad", 0, 0.07, 0, 0.34, 0.14, P["concrete"], verts=16)
    cyl("base", 0, 0.2, 0, 0.13, 0.16, P["dark"], r2=0.1, verts=14)
    cyl("pole", 0, 1.98, 0, 0.062, 3.62, P["dark"], r2=0.042, verts=14)
    cyl("collar", 0, 3.56, 0, 0.075, 0.12, P["steel"], verts=12)
    cyl("cap", 0, 3.85, 0, 0.055, 0.1, P["orange_plain"], r2=0.03, verts=12)
    box("junction", 0.1, 1.62, 0.07, 0.2, 0.3, 0.12, P["dark"], ry=0.4, bevel=0.02)
    cyl("junction_light", 0.16, 1.72, 0.12, 0.02, 0.025, P["cyan_glow"],
        rx=math.pi / 2, ry=0.4, verts=8)
    tube("cable", [(0.07, 1.48, 0.05), (0.08, 0.75, 0.04), (0.16, 0.14, 0.22),
                   (-0.55, 0.04, 0.75), (-1.5, 0.03, 1.25)], 0.024, P["rubber"])
    snow_cap("pole_snow", 0, 0.0, 0, 1.1, 0.95, P["snow"], h=0.26, seed=112, ry=0.7)
    return finalize("string_pole", OUT, 2000)

def flag():
    reset()
    cyl("pole", 0, 0.97, 0, 0.03, 1.95, P["red"], r2=0.024, verts=10)
    cyl("pole_tip", 0, 1.98, 0, 0.045, 0.07, P["orange_plain"], r2=0.02, verts=10)
    snow_cap("flag_snow", 0, 0.0, 0, 0.55, 0.5, P["snow"], h=0.16, seed=113)
    # cloth: separate node, pivot at pole, fluttered by scene.ts.
    # Tapered pennant with a baked wave, subdivided for vertex flutter.
    seg_x, seg_y = 8, 3
    verts, faces = [], []
    for j in range(seg_y + 1):
        for i in range(seg_x + 1):
            t = i / seg_x
            v = j / seg_y - 0.5
            x = 0.03 + t * 0.74
            y = 1.72 + v * 0.46 * (1 - t * 0.72) - t * 0.05
            z = math.sin(t * 4.2) * 0.045 * t
            verts.append((x, -z, y))  # blender coords directly
    for j in range(seg_y):
        for i in range(seg_x):
            a = j * (seg_x + 1) + i
            faces.append((a, a + 1, a + seg_x + 2, a + seg_x + 1))
    mesh = bpy.data.meshes.new("Cloth")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    cloth = bpy.data.objects.new("Cloth", mesh)
    bpy.context.collection.objects.link(cloth)
    # white chevron stripe via second thin cloth band is texture-space;
    # keep single fabric material, double-sided in scene.ts
    finish_part(cloth, P["flag_red"], smooth=True, uv="box", uv_scale=1.6)
    # eyelets
    for ey in [1.9, 1.54]:
        torus("eyelet", 0.035, ey, 0, 0.028, 0.009, P["steel"], rx=math.pi / 2)
    return finalize("flag", OUT, 900, keep_separate=("Cloth",))

def fence_post():
    reset()
    cyl("post", 0, 0.58, 0, 0.07, 1.25, P["wood"], r2=0.055, verts=10)
    cyl("post_cap", 0, 1.22, 0, 0.075, 0.06, P["wood_pale"], r2=0.05, verts=10)
    torus("rope_eye", 0, 1.14, 0, 0.045, 0.012, P["dark"], rx=math.pi / 2)
    snow_cap("post_snow", 0, 0.0, 0, 0.5, 0.45, P["snow"], h=0.15, seed=114)
    return finalize("fence_post", OUT, 400)

def bulb():
    reset()
    # hanging below cable anchor at origin; parts named for instancing
    cyl("Drop", 0, -0.075, 0, 0.008, 0.15, P["rubber"], verts=7)
    lathe("Socket", [(0.001, -0.242), (0.025, -0.236), (0.03, -0.22),
                     (0.034, -0.202), (0.028, -0.186), (0.033, -0.168),
                     (0.027, -0.15), (0.001, -0.145)],
          P["dark"], segments=16, uv_scale=2.2)
    lathe("Glass", [(0.001, -0.452), (0.02, -0.446), (0.042, -0.425),
                    (0.056, -0.39), (0.059, -0.345), (0.052, -0.3),
                    (0.037, -0.264), (0.023, -0.24), (0.02, -0.232)],
          P["glass_warm"], segments=20, uv_scale=2.2)
    pts = []
    for i in range(25):
        t = i / 24
        a = t * math.pi * 9
        pts.append((math.cos(a) * 0.016, -0.292 - t * 0.082, math.sin(a) * 0.016))
    tube("Filament", pts, 0.0034, P["lamp_glow"], bevel_res=1, res=1)
    return finalize("bulb", OUT, 700,
                    keep_separate=("Drop", "Socket", "Glass", "Filament"))

# ---------------------------------------------------------------- props
def crate_military():
    reset()
    # long low expedition crate, footprint 1.6 x 0.86 at placement scale;
    # modelled at 1.6 x 0.53 x 0.86 (w,h,d), stacked pairs in scene.ts
    box("body", 0, 0.265, 0, 1.6, 0.53, 0.86, P["olive"], bevel=0.035, uv_scale=0.7)
    box("lid", 0, 0.5, 0, 1.64, 0.09, 0.9, P["olive"], bevel=0.03, uv_scale=0.7)
    for sx in [-0.72, 0, 0.72]:
        box("rib", sx, 0.27, 0.44, 0.07, 0.44, 0.03, P["dark"], bevel=0.01)
        box("rib", sx, 0.27, -0.44, 0.07, 0.44, 0.03, P["dark"], bevel=0.01)
    for sx in [-0.48, 0.48]:
        box("strap", sx, 0.27, 0, 0.055, 0.56, 0.9, P["dark"], bevel=0.01)
        box("buckle", sx, 0.42, 0.46, 0.09, 0.11, 0.03, P["steel"], bevel=0.01)
    for sx in [-0.82, 0.82]:
        torus("handle", sx, 0.32, 0, 0.09, 0.018, P["dark"], rz=math.pi / 2)
    box("stencil_plate", 0, 0.28, 0.445, 0.7, 0.24, 0.015, P["cream_plain"], bevel=0.006)
    return finalize("crate_military", OUT, 2200)

def crate_wood():
    reset()
    box("body", 0, 0.25, 0, 1.08, 0.5, 0.58, P["wood"], bevel=0.02, uv_scale=0.9)
    for i in range(3):
        y = 0.09 + i * 0.17
        box("slat", 0, y, 0.3, 1.1, 0.13, 0.025, P["wood_pale"], bevel=0.008, uv_scale=0.9)
        box("slat", 0, y, -0.3, 1.1, 0.13, 0.025, P["wood_pale"], bevel=0.008, uv_scale=0.9)
    for sx in [-0.5, 0.5]:
        box("corner", sx, 0.25, 0.27, 0.07, 0.52, 0.07, P["deck"], bevel=0.012)
        box("corner", sx, 0.25, -0.27, 0.07, 0.52, 0.07, P["deck"], bevel=0.012)
    box("lid", 0, 0.52, 0, 1.12, 0.05, 0.62, P["wood_pale"], bevel=0.015, uv_scale=0.9)
    box("band", 0, 0.38, 0, 1.1, 0.07, 0.6, P["orange_plain"], bevel=0.01)
    return finalize("crate_wood", OUT, 1800)

def barrel(name, body_mat, band_mat):
    reset()
    lathe("body", [(0.001, 0.0), (0.29, 0.0), (0.325, 0.06), (0.34, 0.3),
                   (0.345, 0.5), (0.34, 0.72), (0.325, 0.92), (0.29, 0.98),
                   (0.001, 0.98)],
          body_mat, segments=24, uv_scale=0.9)
    for ry in [0.3, 0.52, 0.74]:
        torus("rib", 0, ry, 0, 0.348, 0.018, band_mat)
    cyl("bung", 0.16, 1.0, 0.1, 0.045, 0.05, P["dark"], verts=12)
    cyl("bung2", -0.18, 0.995, -0.08, 0.03, 0.04, P["steel"], verts=10)
    box("stencil_plate", 0, 0.52, 0.345, 0.42, 0.22, 0.015, P["cream_plain"], bevel=0.006)
    return finalize(name, OUT, 1600)

def generator():
    reset()
    box("frame", 0, 0.3, 0, 1.08, 0.6, 0.62, P["yellow"], bevel=0.05, uv_scale=0.8)
    box("engine", -0.18, 0.34, 0, 0.62, 0.44, 0.5, P["dark"], bevel=0.04)
    cyl("tank", 0.05, 0.66, 0, 0.17, 0.78, P["red"], rz=math.pi / 2, verts=18)
    cyl("tank_cap", 0.05, 0.85, 0, 0.05, 0.05, P["dark"], verts=10)
    for sx in [-0.5, 0.5]:
        for sz in [-0.28, 0.28]:
            cyl("frame_tube", sx, 0.32, sz, 0.028, 0.64, P["dark"], verts=9)
    for sz in [-0.28, 0.28]:
        cyl("frame_rail", 0, 0.62, sz, 0.028, 1.04, P["dark"], rz=math.pi / 2, verts=9)
        cyl("frame_rail", 0, 0.04, sz, 0.028, 1.04, P["dark"], rz=math.pi / 2, verts=9)
    box("panel", 0.56, 0.36, 0, 0.05, 0.42, 0.46, P["blue"], bevel=0.02)
    for i, m in enumerate([P["beacon"], P["cyan_glow"], P["green_glow"]]):
        cyl("panel_light", 0.59, 0.48 - i * 0.13, 0.12, 0.025, 0.025, m,
            rz=math.pi / 2, verts=10)
    cyl("socket", 0.59, 0.3, -0.12, 0.05, 0.04, P["dark"], rz=math.pi / 2, verts=12)
    cyl("exhaust", -0.42, 0.62, -0.18, 0.035, 0.3, P["steel"], rx=0.3, verts=9)
    torus("pull_handle", 0.42, 0.52, 0.32, 0.07, 0.016, P["dark"], rx=math.pi / 2)
    snow_cap("gen_snow", 0, 0.72, 0, 0.9, 0.55, P["snow"], h=0.11, seed=121)
    return finalize("generator", OUT, 3000)

def jerrycan():
    reset()
    box("body", 0, 0.23, 0, 0.34, 0.46, 0.17, P["olive"], bevel=0.045, uv_scale=1.1)
    # pressed X brace on both faces
    for sz in [-0.088, 0.088]:
        box("brace", 0, 0.23, sz, 0.05, 0.42, 0.012, P["olive"], rz=0.62, bevel=0.005)
        box("brace", 0, 0.23, sz, 0.05, 0.42, 0.012, P["olive"], rz=-0.62, bevel=0.005)
    box("handle", 0, 0.5, 0, 0.3, 0.05, 0.06, P["olive"], bevel=0.018)
    for sx in [-0.12, 0, 0.12]:
        box("handle_bar", sx, 0.475, 0, 0.045, 0.06, 0.055, P["olive"], bevel=0.012)
    cyl("cap", 0.13, 0.47, 0.05, 0.04, 0.06, P["dark"], rx=0.4, verts=12)
    return finalize("jerrycan", OUT, 1400)

def propane_bottle():
    reset()
    lathe("body", [(0.001, 0.0), (0.17, 0.0), (0.19, 0.05), (0.19, 0.34),
                   (0.16, 0.46), (0.08, 0.52), (0.05, 0.54)],
          P["galv"], segments=24, uv_scale=1.0)
    torus("base_ring", 0, 0.03, 0, 0.185, 0.02, P["dark"])
    cyl("neck", 0, 0.56, 0, 0.045, 0.07, P["brass"], verts=12)
    torus("valve_wheel", 0, 0.63, 0, 0.065, 0.016, P["red"])
    box("guard", 0, 0.58, 0.1, 0.16, 0.14, 0.02, P["dark"], bevel=0.008)
    box("label", 0, 0.26, 0.192, 0.2, 0.16, 0.012, P["orange_plain"], bevel=0.005)
    return finalize("propane_bottle", OUT, 1400)

def toolbox():
    reset()
    box("body", 0, 0.14, 0, 0.52, 0.28, 0.26, P["red"], bevel=0.03, uv_scale=1.0)
    box("lid", 0, 0.32, 0, 0.54, 0.09, 0.28, P["red"], bevel=0.035, uv_scale=1.0)
    tube("handle", [(-0.14, 0.36, 0), (-0.13, 0.46, 0), (0.13, 0.46, 0),
                    (0.14, 0.36, 0)], 0.018, P["dark"])
    for sx in [-0.16, 0.16]:
        box("latch", sx, 0.3, 0.145, 0.07, 0.1, 0.025, P["steel"], bevel=0.008)
    box("stripe", 0, 0.18, 0.135, 0.4, 0.05, 0.012, P["cream_plain"], bevel=0.004)
    return finalize("toolbox", OUT, 1400)

def container():
    reset()
    box("body", 0, 0.31, 0, 0.72, 0.62, 0.95, P["blue"], bevel=0.05, uv_scale=0.8)
    box("lid", 0, 0.64, 0, 0.76, 0.07, 0.99, P["blue_light"], bevel=0.03)
    for i in range(4):
        z = -0.36 + i * 0.24
        box("rib", 0.37, 0.31, z, 0.025, 0.5, 0.09, P["blue_light"], bevel=0.008)
        box("rib", -0.37, 0.31, z, 0.025, 0.5, 0.09, P["blue_light"], bevel=0.008)
    for sz in [-0.3, 0.3]:
        box("latch", 0.38, 0.58, sz, 0.03, 0.12, 0.09, P["dark"], bevel=0.01)
    torus("handle", 0, 0.72, 0, 0.11, 0.02, P["dark"], rx=math.pi / 2)
    return finalize("container", OUT, 1800)

def hanging_lamp():
    reset()
    cyl("cord", 0, 0.72, 0, 0.014, 0.55, P["rubber"], verts=7)
    lathe("shade", [(0.3, 0.0), (0.29, 0.04), (0.18, 0.2), (0.07, 0.32),
                    (0.055, 0.42)],
          P["dark"], y=0.05, segments=24, uv_scale=1.2)
    cyl("bulb", 0, 0.02, 0, 0.075, 0.13, P["lamp_glow"], r2=0.05, verts=14)
    torus("shade_rim", 0, 0.05, 0, 0.3, 0.016, P["orange_plain"])
    cyl("socket", 0, 0.5, 0, 0.04, 0.09, P["brass"], verts=10)
    return finalize("hanging_lamp", OUT, 1400)

def pallet():
    reset()
    for i in range(5):
        box("board", 0, 0.075, -0.5 + (i + 0.5) * 0.2, 1.2, 0.03, 0.16,
            P["wood"], bevel=0.008, uv_scale=1.0)
    for sx in [-0.51, 0, 0.51]:
        box("skid", sx, 0.03, 0, 0.11, 0.06, 1.0, P["deck"], bevel=0.01)
    return finalize("pallet", OUT, 700)

def pad():
    reset()
    box("pad", 0, 0.035, 0, 1.0, 0.07, 1.0, P["concrete"], bevel=0.018, uv_scale=0.8)
    return finalize("pad", OUT, 200)

def crate_lock():
    reset()
    box("hasp", 0, 0.1, 0, 0.11, 0.2, 0.035, P["steel"], bevel=0.01)
    box("body", 0, -0.07, 0.02, 0.13, 0.15, 0.055, P["brass"], bevel=0.02)
    torus("shackle", 0, 0.01, 0.02, 0.05, 0.014, P["steel"], rx=math.pi / 2)
    cyl("keyhole", 0, -0.07, 0.052, 0.018, 0.012, P["dark"], rx=math.pi / 2, verts=10)
    return finalize("crate_lock", OUT, 500)

# ---------------------------------------------------------------- tier kit
def lamp_rack():
    reset()
    cyl("post", 0, 0.75, 0, 0.05, 1.5, P["dark"], r2=0.04, verts=10)
    box("base", 0, 0.06, 0, 0.5, 0.12, 0.5, P["concrete"], bevel=0.02)
    box("bar", 0, 1.52, 0, 0.95, 0.07, 0.07, P["dark"], bevel=0.015)
    for hx in [-0.32, 0, 0.32]:
        lathe("shade", [(0.21, 0.0), (0.2, 0.03), (0.12, 0.16), (0.05, 0.26)],
              P["orange_plain"], x=hx, y=1.18, z=0.08, segments=20,
              rx=0.5, uv_scale=1.2)
        cyl("bulb", hx, 1.16, 0.14, 0.055, 0.1, P["lamp_glow"], rx=0.5, verts=12)
        strut("arm", (hx, 1.5, 0), (hx, 1.42, 0.06), 0.02, P["dark"], 7)
    tube("cable", [(0, 1.45, -0.05), (0.1, 0.8, -0.12), (-0.08, 0.15, -0.2),
                   (0.4, 0.04, -0.5)], 0.022, P["rubber"])
    snow_cap("rack_snow", 0, 0.0, 0.2, 0.8, 0.6, P["snow"], h=0.16, seed=131)
    return finalize("lamp_rack", OUT, 2600)

def geo_pipe():
    reset()
    cyl("pipe", 0, 1.8, 0, 0.38, 3.6, mat("geo_rust", 0x6b4a35, 0.55, 0.7, "metal", 71),
        r2=0.3, verts=18)
    for ry in [0.5, 1.5, 2.5, 3.3]:
        torus("flange", 0, ry, 0, 0.4 - ry * 0.02, 0.045, P["dark"])
        for i in range(8):
            a = i / 8 * math.tau
            cyl("flange_bolt", math.cos(a) * (0.4 - ry * 0.02), ry,
                math.sin(a) * (0.4 - ry * 0.02), 0.022, 0.1, P["steel"], verts=6)
    cyl("glow_top", 0, 3.65, 0, 0.24, 0.16, P["core_glow"], verts=16)
    cyl("collar", 0, 0.18, 0, 0.52, 0.36, P["concrete"], r2=0.44, verts=16)
    tube("side_pipe", [(0.36, 0.9, 0), (0.55, 0.7, 0.1), (0.55, 0.25, 0.25)],
         0.05, P["steel"])
    torus("valve", 0.55, 0.95, 0.1, 0.09, 0.018, P["red"], rx=math.pi / 2)
    snow_cap("pipe_snow", 0, 0.0, 0.35, 1.1, 0.8, P["snow"], h=0.24, seed=132)
    return finalize("geo_pipe", OUT, 2600)

def volcano():
    reset()
    # displaced cone with crater, lava pool, rock spurs, snow skirt
    bpy.ops.mesh.primitive_cone_add(vertices=42, radius1=4.6, radius2=1.15,
                                    depth=5.8, location=(0, 0, 2.9))
    cone = bpy.context.object
    cone.name = "cone"
    rng = random.Random(7)
    for v in cone.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        hgt = (v.co.z + 2.9) / 5.8
        n = 1 + 0.16 * math.sin(a * 5 + hgt * 4) + 0.1 * math.sin(a * 11 - hgt * 7)
        v.co.x *= n; v.co.y *= n
    for p in cone.data.polygons:
        p.use_smooth = False
    finish_part(cone, P["rock"], uv="box", uv_scale=0.22)
    cyl("lava", 0, 4.55, 0, 1.3, 0.4, P["lava"], r2=0.95, verts=24)
    for i in range(7):
        a = i / 7 * math.tau + 0.4
        blob("spur", math.cos(a) * 3.6, 0.5, math.sin(a) * 3.6,
             1.1, 0.9, 0.9, P["rock"], seed=140 + i, detail=2, rough=0.4)
    tube("lava_flow", [(0.8, 4.4, 0.6), (1.9, 3.2, 1.4), (3.0, 1.6, 2.2),
                       (4.1, 0.25, 2.9)], 0.22, P["lava"], bevel_res=2)
    snow_cap("volc_snow", -2.8, 0.0, -2.6, 4.5, 3.5, P["snow"], h=0.5, seed=141)
    snow_cap("volc_snow2", 3.2, 0.0, -2.2, 3.8, 3.0, P["snow"], h=0.42, seed=142)
    return finalize("volcano", OUT, 5000)

def mirror_disc():
    reset()
    cyl("disc", 0, 0, 0, 2.0, 0.07, P["mirror"], verts=40)
    torus("rim", 0, 0, 0, 2.0, 0.06, P["dark"], major_seg=40)
    for i in range(6):
        a = i / 6 * math.tau
        box("spoke", math.cos(a) * 1.0, -0.07, math.sin(a) * 1.0,
            1.9, 0.05, 0.09, P["dark"], ry=-a, bevel=0.012)
    cyl("hub", 0, -0.12, 0, 0.24, 0.22, P["orange_plain"], verts=16)
    cyl("hub_light", 0, 0.06, 0, 0.09, 0.06, P["cyan_glow"], verts=12)
    for sx in [-2.35, 2.35]:
        box("wing", sx, -0.05, 0, 0.62, 0.04, 1.15, P["blue"], bevel=0.015, uv_scale=0.9)
        strut("wing_arm", (sx * 0.82, -0.05, 0), (sx, -0.05, 0), 0.03, P["dark"], 8)
    return finalize("mirror_disc", OUT, 2200)

def star_orb():
    reset()
    core = blob("core", 0, 0, 0, 1.15, 1.15, 1.15, P["star"], seed=5,
                detail=3, rough=0.3)
    for p in core.data.polygons:
        p.use_smooth = False
    for i, (rx, ry) in enumerate([(0.4, 0.2), (1.2, 0.9), (2.2, 0.4)]):
        torus("orbit_ring", 0, 0, 0, 1.55, 0.035, P["dark"],
              rx=rx, ry=ry, major_seg=36)
    for i in range(6):
        a = i / 6 * math.tau
        crystal("shard", math.cos(a) * 1.7, math.sin(a * 2) * 0.5,
                math.sin(a) * 1.7, 0.55, 0.11, P["crystal_warm"],
                tilt=0.7, yaw=a, seed=150 + i)
    return finalize("star_orb", OUT, 3600)

def thermal_charge():
    reset()
    lathe("body", [(0.001, -0.16), (0.075, -0.16), (0.09, -0.1), (0.09, 0.08),
                   (0.07, 0.15), (0.04, 0.18)],
          P["orange_plain"], segments=20, uv_scale=1.6)
    torus("band", 0, 0.02, 0, 0.092, 0.016, P["dark"])
    torus("band2", 0, -0.1, 0, 0.092, 0.016, P["dark"])
    cyl("core_window", 0, 0.02, 0.088, 0.035, 0.02, P["core_glow"],
        rx=math.pi / 2, verts=14)
    cyl("cap", 0, 0.2, 0, 0.045, 0.05, P["dark"], verts=12)
    torus("pin_ring", 0.07, 0.23, 0, 0.035, 0.009, P["steel"], rx=math.pi / 2)
    for i in range(4):
        a = i / 4 * math.tau + 0.4
        box("fin", math.cos(a) * 0.1, -0.13, math.sin(a) * 0.1,
            0.02, 0.09, 0.07, P["dark"], ry=-a, bevel=0.006)
    return finalize("thermal_charge", OUT, 1200)

def signpost():
    reset()
    for px in [-0.42, 0.42]:
        cyl("post", px, 0.62, 0, 0.045, 1.25, P["dark"], r2=0.035, verts=9)
        snow_cap("post_snow", px, 0.0, 0.1, 0.45, 0.4, P["snow"], h=0.14,
                 seed=int(px * 100 + 300))
    box("board", 0, 1.08, 0, 1.2, 0.46, 0.05, P["dark"], bevel=0.02)
    box("board_trim", 0, 1.08, 0.028, 1.14, 0.4, 0.012, P["orange_plain"], bevel=0.006)
    snow_cap("board_snow", 0, 1.33, 0, 1.15, 0.24, P["snow"], h=0.11, seed=161)
    return finalize("signpost", OUT, 900)

def discharge_line():
    reset()
    # world coords: manifold -> north along pit west edge -> tank valve
    tube("line", [(0.45, 0.17, 9.32), (0.45, 0.17, 1.72), (0.45, 0.17, -5.85),
                  (0.2, 0.17, -5.85), (-0.05, 0.62, -5.85)], 0.075, P["blue"])
    for z in [9.32, -5.85]:
        cyl("elbow", 0.45, 0.17, z, 0.1, 0.22, P["steel"], verts=12)
    for i in range(7):
        z = 8.2 - i * 2.2
        torus("clamp", 0.45, 0.17, z, 0.082, 0.016, P["steel"], rx=math.pi / 2)
        box("sleeper", 0.45, 0.045, z, 0.3, 0.09, 0.24, P["dark"], bevel=0.015)
        snow_cap("line_snow", 0.62, 0.0, z + 0.5, 0.8, 0.4, P["snow"], h=0.14,
                 seed=170 + i, ry=math.pi / 2)
    return finalize("discharge_line", OUT, 2200)

def hoses():
    reset()
    tube("tank_hose", [(-0.15, 1.3, -6.0), (0.35, 0.4, -5.2), (0.6, 0.09, -3.4),
                       (0.85, 0.1, -1.4), (1.35, 0.12, 0.4)], 0.06, P["rubber"])
    tube("sales_line", [(-0.12, 1.18, -5.82), (-0.72, 0.34, -4.72),
                        (-1.45, 0.13, -2.7), (-2.15, 0.13, 0.1),
                        (-2.85, 0.15, 2.55), (-3.58, 0.58, 3.98)], 0.055, P["blue"])
    tube("terminal_cable", [(-3.75, 0.5, 4.55), (-4.15, 0.08, 5.15),
                            (-4.5, 0.1, 5.55)], 0.032, P["rubber"])
    for cx, cy, cz in [(-1.45, 0.15, -2.7), (-2.15, 0.15, 0.1), (-2.85, 0.17, 2.55)]:
        torus("line_ring", cx, cy, cz, 0.072, 0.026, P["orange_plain"],
              rx=math.pi / 2.25)
        snow_cap("line_snow", cx + 0.18, 0.0, cz + 0.1, 0.85, 0.55, P["snow"],
                 h=0.14, seed=int(abs(cx * 10)))
    for cx, cy, cz in [(-0.05, 1.05, -5.75), (1.32, 0.16, 0.32)]:
        torus("coupling", cx, cy, cz, 0.085, 0.028, P["steel"], rx=math.pi / 2.4)
    return finalize("hoses", OUT, 2600)
