# Yard assets: station module, terminal, tank, lights, mast, props,
# tier equipment. Dimensions/positions copied from scene.ts so
# colliders, spawn framing and gameplay are unchanged.
import math, random
from lib import *

P = palette()

def station_module():
    reset()
    # stilts + foot pads + snow collars + cross bracing
    stilt_x = [-16.2, -13.8, -11.4, -9.0, -7.95]
    for lx in stilt_x:
        for lz in [-3.2, -0.1, 3.2]:
            cyl("stilt", lx, 0.78, lz, 0.11, 1.6, P["dark"], r2=0.13, verts=12)
            box("pad", lx, 0.05, lz, 0.66, 0.13, 0.66, P["concrete"], bevel=0.02)
            snow_cap("collar", lx, 0.02, lz, 1.25, 1.05, P["snow"], h=0.3,
                     seed=int(abs(lx * 10 + lz)))
    for i in range(len(stilt_x) - 1):
        for lz in [3.2, -3.2]:
            strut("brace", (stilt_x[i], 0.15, lz), (stilt_x[i + 1], 1.5, lz), 0.032, P["steel"], 8)
            strut("brace", (stilt_x[i], 1.5, lz), (stilt_x[i + 1], 0.15, lz), 0.032, P["steel"], 8)
    for z0, z1 in [(-3.2, -0.1), (-0.1, 3.2)]:
        strut("brace", (-7.95, 0.15, z0), (-7.95, 1.5, z1), 0.032, P["steel"], 8)
        strut("brace", (-7.95, 1.5, z0), (-7.95, 0.15, z1), 0.032, P["steel"], 8)
    # under-floor service pipes + junction boxes
    cyl("pipe", -12.3, 1.28, 2.6, 0.09, 8.4, P["blue"], rz=math.pi / 2, verts=12)
    cyl("pipe", -12.3, 1.12, 2.85, 0.06, 8.4, P["dark"], rz=math.pi / 2, verts=10)
    for jx in [-15.2, -11.8, -8.8]:
        box("junction", jx, 1.05, 3.35, 0.5, 0.62, 0.24, P["dark"], bevel=0.02)
        box("junction_lid", jx, 1.05, 3.49, 0.42, 0.54, 0.03, P["steel"], bevel=0.01)
    # body shell: cream panels, orange corners/bands/trim
    box("body", -12.3, 3.2, -0.1, 9.0, 3.3, 7.2, P["cream"], bevel=0.16, uv_scale=0.34)
    for cx, cz in [(-16.72, -3.62), (-16.72, 3.42), (-7.88, -3.62), (-7.88, 3.42)]:
        cyl("corner", cx, 3.2, cz, 0.21, 3.3, P["orange"], verts=16)
    box("band_s", -12.3, 1.82, 3.52, 9.06, 0.52, 0.1, P["orange"], bevel=0.02)
    box("band_n", -12.3, 1.82, -3.72, 9.06, 0.52, 0.1, P["orange"], bevel=0.02)
    box("band_e", -7.79, 1.82, -0.1, 0.1, 0.52, 7.26, P["orange"], bevel=0.02)
    box("band_w", -16.81, 1.82, -0.1, 0.1, 0.52, 7.26, P["orange"], bevel=0.02)
    box("trim_top", -12.3, 4.82, -0.1, 9.1, 0.14, 7.3, P["dark"], bevel=0.02)
    box("floor_slab", -12.3, 1.5, -0.1, 9.15, 0.18, 7.35, P["dark"], bevel=0.02)
    # panel ribs on south/north faces (read as insulated modules)
    for i in range(9):
        x = -16.3 + i * 1.0
        box("rib", x, 3.35, 3.53, 0.07, 2.7, 0.05, P["cream_plain"], bevel=0.015)
        box("rib", x, 3.35, -3.73, 0.07, 2.7, 0.05, P["cream_plain"], bevel=0.015)
    # roof: two slabs, snow caps, eave trim, ridge, gutter, downspout
    for side in [-1, 1]:
        box("roof", -12.3, 5.08, -0.1 + side * 1.82, 9.35, 0.16, 3.95,
            P["dark"], rx=side * 0.13, bevel=0.05)
        snow_cap("roof_snow", -12.3, 5.24, -0.1 + side * 1.8, 9.0, 3.6,
                 P["snow"], h=0.16, seed=40 + side)
        box("eave", -12.3, 4.92, -0.1 + side * 3.72, 9.4, 0.16, 0.1,
            P["orange"], bevel=0.02)
    box("ridge", -12.3, 5.34, -0.1, 9.35, 0.14, 0.3, P["dark"], bevel=0.03)
    cyl("gutter", -12.3, 4.78, 3.78, 0.07, 9.2, P["dark"], rz=math.pi / 2, verts=10)
    cyl("downspout", -8.05, 2.5, 3.78, 0.042, 4.5, P["dark"], verts=8)
    # roof vents + stack + chimney (smoke position preserved)
    for vx in [-13.6, -10.4]:
        box("vent", vx, 5.42, -0.9, 1.15, 0.42, 0.8, P["dark"], bevel=0.06)
        for i in range(3):
            box("louvre", vx, 5.32 + i * 0.13, -0.48, 1.0, 0.05, 0.06,
                P["steel"], rx=0.6, bevel=0.01)
        snow_cap("vent_snow", vx, 5.66, -0.9, 1.1, 0.75, P["snow"], h=0.13, seed=int(-vx))
    cyl("vent_stack", -8.6, 5.5, -2.6, 0.145, 1.05, P["steel"], r2=0.13, verts=14)
    cyl("vent_cap", -8.6, 6.12, -2.6, 0.26, 0.2, P["dark"], r2=0.08, verts=14)
    cyl("chimney_base", -14.4, 5.3, -1.45, 0.5, 0.4, P["dark"], r2=0.24, verts=14)
    cyl("chimney", -14.4, 6.95, -1.45, 0.165, 3.1, P["dark"], r2=0.15, verts=14)
    cyl("chimney_cap", -14.4, 8.62, -1.45, 0.34, 0.26, P["steel"], r2=0.1, verts=14)
    cyl("chimney_band", -14.4, 7.6, -1.45, 0.19, 0.1, P["orange_plain"], verts=14)
    # roof antenna mast + cross arms + dish + beacon
    box("ant_base", -8.3, 5.02, 2.9, 0.55, 0.1, 0.55, P["dark"], bevel=0.02)
    cyl("ant_mast", -8.3, 6.5, 2.9, 0.04, 2.9, P["steel"], r2=0.03, verts=8)
    box("ant_arm", -8.3, 7.6, 2.9, 1.05, 0.04, 0.04, P["steel"], bevel=0.01)
    box("ant_arm", -8.3, 7.2, 2.9, 0.04, 0.04, 0.8, P["steel"], bevel=0.01)
    box("ant_arm", -8.3, 6.85, 2.9, 0.7, 0.035, 0.035, P["steel"], bevel=0.01)
    dish_profile = [(max(0.001, (i / 10) * 0.42), ((i / 10) * 0.42) ** 2 * 0.62)
                    for i in range(11)]
    lathe("dish", dish_profile, P["galv"], -8.05, 6.3, 2.9, segments=22,
          rx=0.9, rz=-1.15)
    cyl("beacon", -8.3, 8.03, 2.9, 0.065, 0.14, P["beacon"], r2=0.055, verts=10)
    # portholes: rim, warm glass, frost ring, mullions, bolts, snow sill
    def porthole(x, y, z, ry, r=0.34):
        dx, dz = math.sin(ry), math.cos(ry)
        torus("port_rim", x, y, z, r, 0.055, P["dark"], rx=math.pi / 2, ry=ry)
        cyl("port_glass", x + dx * 0.01, y, z + dz * 0.01, r - 0.02, 0.03,
            P["glass_warm"], rx=math.pi / 2, ry=ry, verts=24)
        torus("port_frost", x + dx * 0.035, y, z + dz * 0.035, r - 0.07, 0.028,
              P["snow"], rx=math.pi / 2, ry=ry)
        box("mull_v", x + dx * 0.04, y, z + dz * 0.04, 0.04, r * 2 - 0.06, 0.03,
            P["dark"], ry=ry, bevel=0.008)
        box("mull_h", x + dx * 0.04, y, z + dz * 0.04, r * 2 - 0.06, 0.04, 0.03,
            P["dark"], ry=ry, bevel=0.008)
        for i in range(6):
            a = i / 6 * math.tau + 0.26
            bx = x + math.cos(a) * r * math.cos(ry)
            bz = z - math.cos(a) * r * math.sin(ry)
            cyl("port_bolt", bx + dx * 0.05, y + math.sin(a) * r, bz + dz * 0.05,
                0.026, 0.05, P["steel"], rx=math.pi / 2, ry=ry, verts=8)
        snow_cap("port_sill", x + dx * 0.08, y - r - 0.05, z + dz * 0.08,
                 r * 2.0, 0.3, P["snow"], h=0.1, seed=int(abs(x * 7 + z)), ry=ry)
    for px in [-15.4, -13.2, -10.6, -8.7]:
        porthole(px, 3.55, 3.54, 0)
    for px in [-15.0, -12.3, -9.6]:
        porthole(px, 3.55, -3.74, math.pi)
    for pz in [-1.8, 0.6]:
        porthole(-16.84, 3.55, pz, -math.pi / 2)
    for pz in [-2.2, 2.6]:
        porthole(-7.76, 3.55, pz, math.pi / 2)
    # east door with porthole, lever, hinges, kick plate, vent, conduit
    box("door_frame", -7.8, 2.86, 0.85, 0.1, 2.62, 1.24, P["dark"], bevel=0.02)
    box("door", -7.74, 2.82, 0.85, 0.13, 2.5, 1.1, P["orange"], bevel=0.045)
    porthole(-7.66, 3.62, 0.85, math.pi / 2, 0.21)
    cyl("lever_base", -7.65, 2.72, 0.42, 0.05, 0.06, P["steel"], rz=math.pi / 2, verts=12)
    box("lever", -7.6, 2.72, 0.57, 0.04, 0.05, 0.34, P["steel"], rx=0.1, bevel=0.012)
    for hy in [1.95, 2.85, 3.75]:
        box("hinge", -7.66, hy, 1.42, 0.07, 0.24, 0.1, P["dark"], bevel=0.015)
    box("kick", -7.66, 1.85, 0.85, 0.05, 0.45, 1.02, P["galv"], bevel=0.01)
    box("wall_vent", -7.72, 2.2, -2.9, 0.22, 0.7, 0.9, P["dark"], bevel=0.03)
    cyl("conduit", -7.7, 3.2, 1.85, 0.035, 3.1, P["dark"], verts=8)
    # south walkway + east deck: plank decks, posts, railings, steps
    def deck_planks(cx, cz, w, d, along_x=True):
        n = int((w if along_x else d) / 0.42)
        for i in range(n):
            t = -0.5 + (i + 0.5) / n
            if along_x:
                box("deck_plank", cx + t * w, 1.47, cz, w / n - 0.035, 0.09, d,
                    P["deck"], bevel=0.012, uv_scale=0.8)
            else:
                box("deck_plank", cx, 1.47, cz + t * d, w, 0.09, d / n - 0.035,
                    P["deck"], bevel=0.012, uv_scale=0.8)
    deck_planks(-12.3, 4.36, 9.0, 1.72, along_x=True)
    deck_planks(-6.645, 0.65, 2.47, 9.5, along_x=False)
    box("deck_edge", -5.44, 1.4, 0.65, 0.1, 0.22, 9.55, P["dark"], bevel=0.02)
    for lx in stilt_x:
        cyl("walk_post", lx, 0.72, 5.05, 0.09, 1.45, P["dark"], r2=0.08, verts=10)
        box("walk_pad", lx, 0.04, 5.05, 0.55, 0.12, 0.55, P["concrete"], bevel=0.02)
    for lz in [-3.7, -1.2, 2.6, 5.0]:
        cyl("deck_post", -5.62, 0.72, lz, 0.09, 1.45, P["dark"], r2=0.08, verts=10)
        box("deck_pad", -5.62, 0.04, lz, 0.55, 0.12, 0.55, P["concrete"], bevel=0.02)
    def rail(x0, z0, x1, z1, base_y=1.51):
        for ry in [0.52, 0.98]:
            strut("rail", (x0, base_y + ry, z0), (x1, base_y + ry, z1), 0.03, P["steel"], 8)
        posts = max(2, round(math.hypot(x1 - x0, z1 - z0) / 1.15))
        for i in range(posts + 1):
            t = i / posts
            cyl("rail_post", x0 + (x1 - x0) * t, base_y + 0.5, z0 + (z1 - z0) * t,
                0.028, 1.0, P["steel"], verts=8)
    rail(-16.72, 5.16, -7.88, 5.16)
    rail(-16.72, 3.55, -16.72, 5.16)
    rail(-5.5, -4.02, -5.5, 0.02)
    rail(-5.5, 1.68, -5.5, 5.32)
    rail(-7.8, -4.02, -5.5, -4.02)
    rail(-5.5, 5.32, -7.8, 5.32)
    snow_cap("terrace_snow", -14.6, 1.55, 4.85, 3.4, 0.7, P["snow"], h=0.17, seed=71)
    snow_cap("deck_snow", -6.3, 1.55, -2.6, 1.4, 2.4, P["snow"], h=0.17, seed=72)
    # entry steps (treads match step colliders)
    for sx, top in [(-6.25, 1.25), (-5.82, 0.9), (-5.38, 0.55), (-4.93, 0.2)]:
        box("step", sx, top - 0.05, 0.845, 0.92, 0.1, 1.49, P["deck"], bevel=0.02)
        box("step_leg", sx + 0.36, top / 2, 0.18, 0.08, top, 0.08, P["dark"], bevel=0.01)
        box("step_leg", sx + 0.36, top / 2, 1.51, 0.08, top, 0.08, P["dark"], bevel=0.01)
        snow_cap("step_snow", sx, top + 0.01, 0.845, 0.8, 1.3, P["snow"], h=0.05,
                 seed=int(-sx * 10))
    for rz in [0.14, 1.55]:
        strut("step_rail", (-4.62, 1.25, rz), (-6.45, 2.45, rz), 0.03, P["steel"], 8)
        cyl("step_rail_post", -4.62, 0.72, rz, 0.03, 1.05, P["steel"], verts=8)
        cyl("step_rail_post", -6.45, 1.95, rz, 0.03, 1.0, P["steel"], verts=8)
    # store annex (lean-to) + log pile
    lt_x, lt_z = -15.16, 5.98
    box("annex_s", lt_x, 1.25, 6.78, 3.12, 2.5, 0.12, P["cream"], bevel=0.03)
    box("annex_w", -16.68, 1.25, lt_z, 0.12, 2.5, 1.68, P["cream"], bevel=0.03)
    box("annex_e", -13.64, 1.25, lt_z, 0.12, 2.5, 1.68, P["cream"], bevel=0.03)
    for cx in [-16.68, -13.64]:
        cyl("annex_corner", cx, 1.25, 6.78, 0.13, 2.5, P["orange"], verts=12)
    box("annex_lid", lt_x, 2.58, lt_z, 3.35, 0.12, 1.95, P["dark"], rx=0.1, bevel=0.04)
    snow_cap("annex_snow", lt_x, 2.68, lt_z - 0.08, 3.1, 1.6, P["snow"], h=0.24, seed=73)
    box("annex_door", lt_x - 0.7, 1.05, 6.86, 1.05, 1.85, 0.08, P["orange"], bevel=0.035)
    box("annex_handle", lt_x - 0.28, 1.1, 6.93, 0.22, 0.06, 0.06, P["steel"], bevel=0.015)
    rng = random.Random(7)
    for row in range(3):
        for i in range(3 - (1 if row == 2 else 0)):
            cyl("log", lt_x + 0.75 + i * 0.27 + (rng.random() - 0.5) * 0.03,
                0.17 + row * 0.24, 6.45, 0.125, 0.95, P["deck"],
                rx=math.pi / 2, r2=0.12, verts=10)
    # icicles + banked drifts
    icicles("ic_s", -16.6, 3.8, -8.0, 3.8, 4.86, 17, P["ice"], seed=97)
    icicles("ic_e", -7.72, -3.5, -7.72, 3.3, 4.86, 13, P["ice"], seed=98)
    icicles("ic_w", -16.5, 5.24, -8.2, 5.24, 1.42, 13, P["ice"], seed=99)
    snow_cap("drift_s", -12.6, 0.05, 4.6, 7.4, 1.5, P["snow"], h=0.72, seed=81)
    snow_cap("drift_e", -6.9, 0.05, 3.4, 1.2, 3.5, P["snow"], h=0.6, seed=82)
    snow_cap("drift_u", -13.4, 0.02, 1.4, 5.2, 3.3, P["snow"], h=0.52, seed=83)
    return finalize("station_module", OUT, 30000)

def terminal():
    reset()
    box("pad", 0, 0.045, 0, 1.35, 0.09, 1.05, P["concrete"], bevel=0.02)
    box("foot", 0, 0.12, 0, 0.95, 0.1, 0.8, P["dark"], bevel=0.02)
    box("pedestal", 0, 0.62, 0, 0.62, 0.92, 0.5, P["blue_light"], bevel=0.045)
    box("pedestal_band", 0, 0.3, 0.26, 0.64, 0.09, 0.02, P["orange_plain"], bevel=0.008)
    for i in range(4):
        box("vent", 0.325, 0.5 + i * 0.13, 0, 0.03, 0.045, 0.34, P["dark"], bevel=0.008)
    box("console", 0, 1.32, 0.02, 1.15, 0.78, 0.16, P["blue_light"],
        rx=-0.32, bevel=0.04)
    box("screen_bezel", 0, 1.345, 0.1, 1.06, 0.68, 0.03, P["dark"],
        rx=-0.32, bevel=0.015)
    # screen face itself is a live canvas plane in scene.ts at z 0.115
    box("visor", 0, 1.8, 0.2, 1.28, 0.06, 0.46, P["dark"], rx=-0.32, bevel=0.02)
    snow_cap("visor_snow", 0, 1.87, 0.18, 1.25, 0.5, P["snow"], h=0.13, seed=91)
    btn_mats = [P["core_glow"], P["cyan_glow"], P["beacon"], P["green_glow"], P["core_glow"]]
    for i in range(5):
        cyl("button", -0.38 + i * 0.19, 1.02, 0.24, 0.032, 0.035, btn_mats[i],
            rx=math.pi / 2 - 0.32, verts=12)
    for hx in [-0.66, 0.66]:
        cyl("handle", hx, 1.25, 0.05, 0.028, 0.5, P["steel"], verts=10)
        strut("handle_arm", (hx, 1.48, 0.05), (hx * 0.88, 1.48, 0.02), 0.022, P["steel"], 8)
        strut("handle_arm", (hx, 1.02, 0.05), (hx * 0.88, 1.02, 0.02), 0.022, P["steel"], 8)
    cyl("conduit", -0.24, 0.62, -0.29, 0.032, 1.15, P["dark"], verts=8)
    box("card_slot", 0.42, 0.78, 0.26, 0.16, 0.03, 0.02, P["dark"], bevel=0.006)
    cyl("card_light", 0.42, 0.86, 0.26, 0.018, 0.02, P["cyan_glow"],
        rx=math.pi / 2, verts=10)
    snow_cap("term_snow", 0.25, 0.0, -0.42, 1.4, 0.75, P["snow"], h=0.22, seed=92)
    return finalize("terminal", OUT, 4000)

def water_tank():
    reset()
    # local frame matches scene.ts tank group (placed at -2.6,0,-6.6, x1.15)
    cyl("shell", 0, 1.62, 0, 1.05, 3.5, P["tank"], rz=math.pi / 2, verts=36)
    for side in [-1, 1]:
        profile = [(1.05, 0.0), (0.98, 0.14), (0.78, 0.3), (0.42, 0.4), (0.001, 0.42)]
        lathe("cap", profile, P["tank"], side * 1.75, 1.62, 0, segments=32,
              rz=-side * math.pi / 2)
        torus("weld", side * 1.75, 1.62, 0, 1.055, 0.028, P["dark"], rz=math.pi / 2)
    # orange stripe band around the south face
    bpy.ops.mesh.primitive_cone_add(vertices=36, radius1=1.062, radius2=1.062,
                                    depth=3.5, location=(0, 0, 1.62))
    stripe = bpy.context.object
    stripe.name = "stripe"
    stripe.rotation_euler = (0, math.pi / 2, 0)
    # keep only the south-facing arc by deleting far vertices
    import bmesh as _bm
    bm = _bm.new(); bm.from_mesh(stripe.data)
    # local cone axis along Z before rotation apply; arc in XY
    kill = [v for v in bm.verts
            if not (-1.05 < math.atan2(v.co.y, v.co.x) < -0.35)]
    _bm.ops.delete(bm, geom=kill, context="VERTS")
    bm.to_mesh(stripe.data); bm.free()
    finish_part(stripe, P["orange_plain"], smooth=True, uv="box", uv_scale=0.8)
    # manway west end: ring, lid, bolts, wheel
    torus("man_ring", -2.14, 1.62, 0, 0.34, 0.045, P["dark"], rz=math.pi / 2)
    cyl("man_lid", -2.17, 1.62, 0, 0.35, 0.09, P["tank"], rz=math.pi / 2, verts=26)
    for i in range(10):
        a = i / 10 * math.tau
        cyl("man_bolt", -2.2, 1.62 + math.cos(a) * 0.34, math.sin(a) * 0.34,
            0.028, 0.07, P["steel"], rz=math.pi / 2, verts=6)
    torus("man_wheel", -2.3, 1.62, 0, 0.17, 0.026, P["orange_plain"], rz=math.pi / 2)
    for i in range(3):
        box("man_spoke", -2.3, 1.62, 0, 0.03, 0.32, 0.03, P["orange_plain"],
            rx=i / 3 * math.pi, bevel=0.008)
    box("end_plate_back", 2.15, 1.95, 0, 0.04, 0.42, 0.7, P["dark"], bevel=0.01)
    # seam rings + rivets
    for sx in [-1.15, 0, 1.15]:
        torus("seam", sx, 1.62, 0, 1.058, 0.02, P["steel"], rz=math.pi / 2)
    for sx in [-1.75, -1.15, 0, 1.15, 1.75]:
        for i in range(14):
            a = i / 14 * math.tau
            cyl("rivet", sx + 0.055, 1.62 + math.cos(a) * 1.06, math.sin(a) * 1.06,
                0.024, 0.03, P["dark"], rx=a, verts=5)
    # saddles, pads, bands, tie rods
    for sx in [-1.55, 1.55]:
        box("pad", sx, 0.065, 0, 0.78, 0.13, 2.1, P["concrete"], bevel=0.02)
        box("web", sx, 0.58, 0, 0.34, 0.95, 1.15, P["dark"], bevel=0.03)
        for side in [-1, 1]:
            box("cradle", sx, 0.92, side * 0.62, 0.46, 0.1, 0.95, P["dark"],
                rx=side * 0.62, bevel=0.02)
            box("gusset", sx, 0.48, side * 0.72, 0.08, 0.72, 0.5, P["steel"],
                rx=side * 0.35, bevel=0.015)
            for bx in [-0.28, 0.28]:
                cyl("pad_bolt", sx + bx, 0.16, side * 0.92, 0.035, 0.09,
                    P["steel"], verts=8)
        torus("band", sx, 1.62, 0, 1.07, 0.045, P["dark"], rz=math.pi / 2)
        snow_cap("foot_snow", sx, 0.0, 0.55, 1.1, 2.2, P["snow"], h=0.26, seed=int(sx * 10 + 50))
    for side in [-1, 1]:
        cyl("tie", 0, 0.34, side * 0.8, 0.032, 3.1, P["steel"], rz=math.pi / 2, verts=8)
    # top hatch + wheel, vent gooseneck
    cyl("hatch", -0.9, 2.72, 0, 0.365, 0.3, P["steel"], r2=0.34, verts=22)
    torus("flange", -0.9, 2.86, 0, 0.37, 0.035, P["dark"])
    cyl("lid", -0.9, 2.9, 0, 0.35, 0.07, P["dark"], verts=22)
    torus("hatch_wheel", -0.9, 3.08, 0, 0.24, 0.035, P["red"])
    for i in range(3):
        box("wheel_spoke", -0.9, 3.08, 0, 0.46, 0.035, 0.045, P["red"],
            ry=i / 3 * math.pi, bevel=0.01)
    cyl("wheel_hub", -0.9, 3.0, 0, 0.055, 0.16, P["steel"], verts=10)
    tube("vent", [(1.15, 2.55, 0), (1.15, 3.05, 0), (1.32, 3.22, 0), (1.48, 3.08, 0)],
         0.065, P["steel"])
    cyl("vent_cap", 1.48, 3.02, 0, 0.12, 0.1, P["dark"], r2=0.11, verts=12)
    snow_cap("vent_snow", 1.3, 3.22, 0, 0.5, 0.42, P["snow"], h=0.1, seed=93)
    # sight gauge housing (fill column stays a live mesh in scene.ts)
    box("gauge_plate", 2.62, 1.5, 0.44, 0.34, 1.9, 0.035, P["blue"], bevel=0.01)
    cyl("gauge_glass", 2.62, 1.5, 0.55, 0.075, 1.7, P["glass_dark"], verts=14)
    for gy in [0.68, 2.32]:
        cyl("gauge_arm", 2.32, gy, 0.55, 0.04, 0.62, P["steel"], rz=math.pi / 2, verts=8)
        torus("gauge_valve", 2.62, gy, 0.72, 0.085, 0.02, P["red"], rx=math.pi / 2)
    for gx in [2.48, 2.76]:
        cyl("gauge_cage", gx, 1.5, 0.68, 0.016, 1.78, P["steel"], verts=6)
    for i in range(7):
        box("gauge_tick", 2.76, 0.82 + i * 0.235, 0.55, 0.09, 0.018, 0.02,
            P["cream_plain"], bevel=0.004)
    # outlet valve wheel (world -0.1,1.55,-5.85 -> tank local)
    torus("valve", 2.17, 1.35, 0.65, 0.15, 0.03, P["red"], rx=math.pi / 2, ry=0.7)
    for i in range(3):
        box("valve_spoke", 2.17, 1.35, 0.65, 0.28, 0.03, 0.035, P["red"],
            ry=0.7, rz=i / 3 * math.pi, bevel=0.008)
    cyl("valve_stem", 2.12, 1.15, 0.54, 0.045, 0.37, P["steel"], rx=0.5, verts=9)
    # ladder with hoops + grab rails
    for lx in [1.86, 2.28]:
        cyl("ladder_rail", lx, 1.42, 1.04, 0.028, 2.85, P["steel"], verts=8)
        tube("grab", [(lx, 2.82, 1.04), (lx, 3.02, 0.82), (lx, 2.94, 0.48)],
             0.026, P["steel"])
        box("ladder_foot", lx, 0.035, 1.04, 0.16, 0.07, 0.2, P["dark"], bevel=0.015)
    ry_ = 0.38
    while ry_ <= 2.45:
        cyl("rung", 2.07, ry_, 1.04, 0.022, 0.42, P["steel"], rz=math.pi / 2, verts=7)
        if 0.7 < ry_ < 2.2:
            box("rung_snow", 2.07, ry_ + 0.028, 1.04, 0.4, 0.025, 0.055,
                P["snow"], bevel=0.008)
        ry_ += 0.345
    for hy in [1.25, 1.75, 2.25]:
        torus("hoop", 2.07, hy, 1.04, 0.36, 0.018, P["steel"])
    # snow load + icicles + label backing (canvas label stays in scene.ts)
    snow_cap("tank_snow", -0.15, 2.62, -0.08, 4.3, 1.45, P["snow"], h=0.36, seed=94)
    snow_cap("tank_snow2", 0.85, 2.7, 0.22, 2.4, 1.0, P["snow"], h=0.26, seed=95, ry=0.16)
    icicles("tank_ic", -1.7, 0.88, 1.75, 0.88, 0.78, 11, P["ice"], seed=61)
    box("label_back", -0.25, 2.0, 0.985, 2.72, 0.74, 0.035, P["dark"],
        rx=-0.27, bevel=0.01)
    return finalize("water_tank", OUT, 15000)
