# BUILD R30: hero Sleeper + cathedral final chamber.
# The Sleeper is exported as named segment groups (seg_<name>__<part>)
# so scene.ts can rig it along a swimming spine: head tracking,
# breathing, fin rowing, tail undulation, heartbeat seams. The
# chamber is one merged-by-material interior (shell, pillars, vault
# ribs, timber gate, causeway) placed east of the melt square, so
# the final cavern expands well beyond the 16x16 block.
# Coordinates are game coords via lib helpers (x east, y up, z south).
import math, random
import bpy
from lib import *

P = palette()
OUT = "."

EYE = mat("sleeper_eye", 0xffb020, 0.25, 0.0, "plain", 71,
          emission=0xff9a1a, emission_strength=1.4, size=256)
POOL = mat("warm_pool", 0xd96a1e, 0.18, 0.0, "ice", 72,
           emission=0xb84d08, emission_strength=1.15)
SEAM = mat("warm_seam", 0xffa64d, 0.35, 0.0, "ice", 73,
           emission=0xff7a1a, emission_strength=1.05)

_counter = [0]
def nm(seg, part):
    _counter[0] += 1
    return f"seg_{seg}__{part}{_counter[0]}"

# ---------------------------------------------------------------- sleeper
# Segment table: (name, length, radius_back, radius_front).
# Head leads toward +z in segment-local space; total ~21 m.
SEGMENTS = [
    ("head", 3.4, 1.55, 0.62),
    ("neck", 2.6, 1.95, 1.62),
    ("body1", 3.0, 2.25, 2.02),
    ("body2", 3.0, 2.32, 2.28),
    ("body3", 3.0, 2.05, 2.30),
    ("rear", 2.6, 1.55, 2.02),
    ("tail", 2.4, 0.72, 1.48),
    ("fluke", 1.6, 0.30, 0.68),
]

def _segment_body(seg, length, r_back, r_front, seed):
    hl = length / 2 * 1.14  # overlap neighbours: no beaded joints
    profile = [(r_back * 0.96, -hl), (r_back, -hl * 0.5),
               ((r_back + r_front) / 2, 0.0),
               (r_front, hl * 0.5), (r_front * 0.96, hl)]
    body = lathe(nm(seg, "body"), profile, P["sleeper"], segments=30,
                 rx=math.pi / 2, uv_scale=0.22)
    for v in body.data.vertices:  # vertical squash (local y -> game up)
        v.co.y *= 0.9
    # pale belly plate tucked under the body
    belly = lathe(nm(seg, "belly"),
                  [(r_back * 0.55, -hl * 0.9), (r_back * 0.78, -hl * 0.3),
                   (max(r_back, r_front) * 0.8, hl * 0.25),
                   (r_front * 0.6, hl * 0.92)],
                  P["sleeper_belly"], y=-max(r_back, r_front) * 0.62,
                  segments=22, rx=math.pi / 2, uv_scale=0.3)
    for v in belly.data.vertices:
        v.co.y *= 0.5
        v.co.x *= 0.7
    rng = random.Random(seed)
    r_mid = max(r_back, r_front)
    # overlapping scale plates along the back
    rows = max(2, int(length / 0.72))
    for row in range(rows):
        z = -hl + 0.42 + row * 0.72
        if z > hl - 0.2:
            break
        t = (z + hl) / length
        r_here = r_back + (r_front - r_back) * t
        for col in range(-2, 3):
            x = col * r_here * 0.38
            y = math.sqrt(max(0.04, r_here ** 2 - x * x)) * 0.9 - 0.14
            plate = cyl(nm(seg, "scale"), x, y, z + (rng.random() - 0.5) * 0.07,
                        0.52 - abs(col) * 0.07, 0.07, P["sleeper"],
                        rx=0.48, rz=col * 0.34, verts=13, uv_scale=0.9)
            plate.scale = (1.0, 1.3, 1.0)
    # warm dorsal crystal ridge (the heartbeat seams)
    for i in range(max(2, int(length / 0.95))):
        z = -hl + 0.55 + i * 0.95
        if z > hl - 0.25:
            break
        t = (z + hl) / length
        r_here = r_back + (r_front - r_back) * t
        crystal(nm(seg, "ridge"), 0, r_here * 0.9 - 0.1, z,
                0.62, 0.13, P["crystal_warm"], tilt=0.32, seed=seed + i)
    # glowing seam lines along both flanks
    for sx in (-1, 1):
        pts = []
        for i in range(4):
            t = i / 3
            z = -hl * 0.92 + t * length * 0.92
            r_here = r_back + (r_front - r_back) * t
            pts.append((sx * r_here * 0.94, -r_here * 0.18, z))
        tube(nm(seg, "seam"), pts, 0.03, SEAM, bevel_res=1, res=3)

def _fin(seg, side, x, y, z, sx, sy, sz, seed, part="fin"):
    fin = blob(nm(seg, part + ("_l" if side < 0 else "_r")),
               side * x, y, z, sx, sy, sz, P["sleeper"],
               seed=seed, detail=3, rough=0.16)
    fin.rotation_euler = to_blender_rot(0.12, side * -0.42, side * 0.38)
    # warm leading-edge seam on the fin
    tube(nm(seg, "finseam"),
         [(side * (x - sx * 0.55), y + 0.1, z + sz * 0.7),
          (side * (x + sx * 0.35), y + 0.05, z + sz * 0.15),
          (side * (x + sx * 0.92), y - 0.08, z - sz * 0.55)],
         0.04, SEAM, bevel_res=1, res=3)
    return fin

def sleeper_hero():
    reset()
    _counter[0] = 0
    for idx, (seg, length, r_back, r_front) in enumerate(SEGMENTS):
        # every segment is built around its own origin; scene.ts
        # parents the named parts under a pivot per segment
        before = set(bpy.context.scene.objects)
        _segment_body(seg, length, r_back, r_front, 700 + idx * 17)
        if seg == "head":
            # brow ridges, glowing eyes, jaw, baleen, barbels, crest
            for sx in (-1, 1):
                torus(nm(seg, "brow"), sx * 0.95, 0.62, 0.95, 0.42, 0.13,
                      P["sleeper"], rx=0.7, ry=sx * -0.5)
                eye = blob(nm(seg, "eye_l" if sx < 0 else "eye_r"),
                           sx * 0.98, 0.34, 1.12, 0.21, 0.24, 0.18,
                           EYE, seed=760 + sx, detail=2, rough=0.05)
                tube(nm(seg, "jaw"),
                     [(sx * 1.25, -0.55, -0.5), (sx * 1.02, -0.88, 0.65),
                      (sx * 0.42, -0.92, 1.55)], 0.07, P["sleeper_belly"])
                tube(nm(seg, "barbel"),
                     [(sx * 0.55, -0.95, 1.35), (sx * 0.85, -1.45, 1.7),
                      (sx * 0.7, -1.95, 1.45)], 0.045, P["sleeper_belly"])
            for i in range(9):
                x = -0.52 + i * 0.13
                box(nm(seg, "baleen"), x, -0.78, 1.52 - abs(x) * 0.4,
                    0.07, 0.42, 0.03, P["bone"], rx=0.25, bevel=0.008)
            for i in range(4):
                crystal(nm(seg, "crest"), 0, 1.28 - i * 0.16, 0.55 - i * 0.52,
                        0.85 - i * 0.12, 0.16, P["crystal_warm"],
                        tilt=0.45, seed=770 + i)
            # heartbeat core crystal glowing in the throat
            crystal(nm(seg, "core"), 0, -1.55, 0.15, 0.9, 0.3,
                    P["crystal_warm"], tilt=2.75, seed=775)
        if seg == "body1":
            for sx in (-1, 1):
                _fin(seg, sx, 2.55, -0.85, 0.35, 1.75, 0.17, 0.72, 780 + sx)
        if seg == "body3":
            for sx in (-1, 1):
                _fin(seg, sx, 2.35, -0.7, -0.3, 1.25, 0.14, 0.55, 790 + sx)
        if seg == "fluke":
            for sx in (-1, 1):
                _fin(seg, sx, 1.55, 0.05, -0.55, 1.85, 0.13, 0.78,
                     800 + sx, part="fluke")
        if seg in ("neck", "body2", "rear"):
            snow_cap(nm(seg, "frost"), 0.35, max(r_back, r_front) * 0.92,
                     0.1, 2.4, length * 0.8, P["snow"], h=0.22,
                     seed=810 + idx)
        # tag parts with their segment so export names stay grouped
        for obj in bpy.context.scene.objects:
            if obj not in before and not obj.name.startswith("seg_"):
                obj.name = nm(seg, "part")
    # Merge by (segment, material) so the rig is ~50 draw calls, not
    # 223. Fins, fluke halves and eyes stay separate pivoted parts.
    groups = {}
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        part = obj.name.split("__", 1)[1] if "__" in obj.name else ""
        if part.startswith(("fin_", "fluke_", "eye_")):
            continue
        seg = obj.name.split("__")[0]
        mat_name = obj.data.materials[0].name if obj.data.materials else "none"
        groups.setdefault((seg, mat_name), []).append(obj)
    for (seg, mat_name), objs in groups.items():
        if len(objs) < 2:
            objs[0].name = f"{seg}__merged_{mat_name}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        active = next((o for o in objs if "__body" in o.name), objs[0])
        bpy.context.view_layer.objects.active = active
        bpy.ops.object.join()
        bpy.context.object.name = f"{seg}__merged_{mat_name}"
    keep = tuple(o.name for o in bpy.context.scene.objects if o.type == "MESH")
    return finalize("sleeper_hero", OUT, 42000, keep_separate=keep)

# ---------------------------------------------------------------- chamber
CH_RX, CH_RZ, CH_H = 16.0, 12.5, 16.1  # local shell radii / dome height
PILLARS = 10

def _mesh(name, verts, faces, material, smooth=True):
    """verts/faces in game coords; conversion to Blender is a rotation."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_blender_loc(*v) for v in verts], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish_part(obj, material, smooth=smooth, uv="box", uv_scale=0.16)

def _shell():
    profile = [(1.0, -0.4), (0.998, 1.6), (0.985, 3.6), (0.955, 5.8),
               (0.905, 8.0), (0.835, 10.2), (0.74, 12.1), (0.615, 13.7),
               (0.46, 14.9), (0.28, 15.7), (0.001, CH_H)]
    seg = 56
    rng = random.Random(901)
    jag = [rng.uniform(-0.3, 0.3) for _ in range(seg)]
    verts = []
    for j, (rs, y) in enumerate(profile):
        for i in range(seg):
            a = i / seg * math.tau
            disp = 1 + (jag[i] * 0.028 + 0.02 * math.sin(a * 5 + j * 1.7)) \
                * (0.25 if j == 0 else 1.0)
            verts.append((math.cos(a) * CH_RX * rs * disp,
                          y + (0.12 * math.sin(a * 7 + j) if 0 < j < len(profile) - 1 else 0),
                          math.sin(a) * CH_RZ * rs * disp))
    faces_low, faces_high = [], []
    for j in range(len(profile) - 1):
        for i in range(seg):
            a = j * seg + i
            b = j * seg + (i + 1) % seg
            face = (a, b, b + seg, a + seg)
            # gate opening in the west wall (timber frame covers it)
            cx = sum(verts[v][0] for v in face) / 4
            cy = sum(verts[v][1] for v in face) / 4
            cz = sum(verts[v][2] for v in face) / 4
            if cx < -14.2 and abs(cz) < 2.6 and cy < 5.0:
                continue
            (faces_low if cy < 4.4 else faces_high).append(face)
    _mesh("shell_low", verts, faces_low, P["rock"])
    _mesh("shell_high", verts, faces_high, P["ice_deep"])

def _floor():
    rings = [(0.0, 0.0), (0.24, 0.02), (0.45, 0.0), (0.66, 0.05),
             (0.84, 0.14), (0.96, 0.42), (1.03, 1.1)]
    seg = 48
    verts = [(0, 0, 0)]
    for rs, y in rings[1:]:
        for i in range(seg):
            a = i / seg * math.tau
            verts.append((math.cos(a) * CH_RX * rs,
                          y + 0.05 * math.sin(a * 6 + rs * 9),
                          math.sin(a) * CH_RZ * rs))
    faces = []
    for i in range(seg):  # centre fan, normal up
        faces.append((0, 1 + (i + 1) % seg, 1 + i))
    for j in range(len(rings) - 2):
        base = 1 + j * seg
        for i in range(seg):
            a = base + i
            b = base + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    _mesh("floor", verts, faces, P["rock"])
    # warm pool disc around the core (kept separate: scene pulses it)
    pool = cyl("pool", 0, 0.05, 0, 3.7, 0.1, POOL, verts=36, uv_scale=0.3)
    pool.name = "pool"

def _pillars_and_vault():
    tops = []
    for i in range(PILLARS):
        a = i / PILLARS * math.tau + math.pi / PILLARS
        x, z = math.cos(a) * 13.6, math.sin(a) * 10.8  # clear of the swim circle
        lathe("pillar", [(1.15, 0), (0.95, 0.7), (0.72, 2.2), (0.62, 5.5),
                         (0.68, 8.6), (0.95, 9.7), (1.2, 10.3), (0.4, 10.7)],
              P["ice_deep"], x=x, z=z, segments=13, uv_scale=0.2)
        blob("pillar_base", x, 0.25, z, 1.5, 0.55, 1.5, P["rock"],
             seed=920 + i, detail=2, rough=0.3, flat_bottom=True)
        crystal("pillar_crystal", x * 0.88, 0, z * 0.88, 1.5, 0.24,
                P["crystal"], tilt=0.18, yaw=a, seed=930 + i)
        tops.append((x, 10.45, z))
    for i in range(PILLARS):
        a = tops[i]
        b = tops[(i + 1) % PILLARS]
        mid = ((a[0] + b[0]) / 2 * 0.94, 12.3, (a[2] + b[2]) / 2 * 0.94)
        tube("arch", [a, mid, b], 0.34, P["ice_deep"], bevel_res=2, res=4)
        # vault rib from pillar top toward the dome crown
        rib_mid = (a[0] * 0.55, 14.6, a[2] * 0.55)
        tube("rib", [a, rib_mid, (0, CH_H - 0.35, 0)], 0.2,
             P["ice_deep"], bevel_res=1, res=4)

def _core_and_dressing():
    blob("core_base", 0, 0.3, 0, 1.9, 0.8, 1.9, P["rock"],
         seed=940, detail=3, rough=0.3, flat_bottom=True)
    crystal("core_main", 0, 0.4, 0, 3.6, 0.62, P["crystal_warm"],
            tilt=0.06, seed=941)
    for i in range(7):
        a = i / 7 * math.tau + 0.4
        crystal("core_shard", math.cos(a) * 1.25, 0.25, math.sin(a) * 1.25,
                1.5 + (i % 3) * 0.45, 0.3, P["crystal_warm"],
                tilt=0.38, yaw=-a, seed=945 + i)
    # warm seam cracks radiating across the floor
    rng = random.Random(950)
    for i in range(9):
        a = i / 9 * math.tau + rng.uniform(-0.2, 0.2)
        pts = [(math.cos(a) * 3.4, 0.09, math.sin(a) * 3.4)]
        for r in (5.6, 8.0, 10.6):
            aa = a + rng.uniform(-0.14, 0.14)
            pts.append((math.cos(aa) * r, 0.1, math.sin(aa) * r * 0.8))
        tube("floor_seam", pts, 0.055, SEAM, bevel_res=1, res=3)
    # stalactites + hanging crystals from the dome
    for i in range(26):
        a = rng.uniform(0, math.tau)
        rs = rng.uniform(0.25, 0.85)
        x, z = math.cos(a) * CH_RX * rs, math.sin(a) * CH_RZ * rs
        y = CH_H * math.sqrt(max(0.05, 1 - rs * rs)) - 0.4
        length = rng.uniform(1.2, 3.4)
        mat_ = P["crystal"] if i % 4 == 0 else P["ice"]
        cyl("stalactite", x, y - length / 2, z, 0.03, length, mat_,
            r2=0.3, verts=8, uv_scale=0.5)
    # floor crystal clusters + ice slabs between pillars
    for i in range(12):
        a = i / 12 * math.tau + 0.26
        x, z = math.cos(a) * 14.7, math.sin(a) * 11.5
        crystal("floor_crystal", x, 0, z, 1.1 + (i % 3) * 0.5, 0.26,
                P["crystal"] if i % 3 else P["crystal_warm"],
                tilt=0.24, yaw=a, seed=960 + i)
        blob("ice_slab", x * 0.82, 0.12, z * 0.82, 0.9, 0.3, 0.7,
             P["ice"], seed=975 + i, detail=2, rough=0.3, flat_bottom=True)

def _timber_gate_and_causeway():
    # cathedral-scale timber entrance: two frames + longitudinal beams
    for fx, post_h, half_w in ((-15.5, 5.6, 2.15), (-13.6, 5.0, 1.95)):
        for sz in (-1, 1):
            box("gate_post", fx, post_h / 2, sz * half_w, 0.58, post_h, 0.58,
                P["wood"], bevel=0.04, uv_scale=0.35)
            box("gate_foot", fx, 0.22, sz * half_w, 1.15, 0.44, 1.15,
                P["wood"], bevel=0.04, uv_scale=0.4)
            strut("gate_brace", (fx, post_h - 0.4, sz * half_w),
                  (fx, post_h - 2.0, sz * (half_w - 1.15)), 0.14, P["wood"])
        box("gate_beam", fx, post_h + 0.18, 0, 0.5, 0.55, half_w * 2 + 1.1,
            P["wood"], bevel=0.04, uv_scale=0.35)
        box("gate_beam2", fx, post_h - 1.15, 0, 0.34, 0.36, half_w * 2 + 0.4,
            P["wood"], bevel=0.03, uv_scale=0.4)
        snow_cap("gate_snow", fx, post_h + 0.52, 0, 0.7, half_w * 2,
                 P["snow"], h=0.16, seed=990)
        for lz in (-1.25, 0, 1.25):  # hanging work lamps
            cyl("gate_cord", fx, post_h - 0.55, lz, 0.02, 0.75, P["dark"],
                verts=6)
            lathe("gate_lamp", [(0.001, -0.34), (0.13, -0.3), (0.17, -0.14),
                                (0.08, -0.02)],
                  P["lamp_glow"], x=fx, y=post_h - 0.92, z=lz,
                  segments=14, uv_scale=1.2)
    for sz in (-1, 1):
        box("gate_long", -14.55, 4.55, sz * 2.05, 2.6, 0.3, 0.3,
            P["wood"], bevel=0.03, uv_scale=0.4)
    # plank causeway from the gate to the core ring platform
    for x in [ -15.8 + i * 0.42 for i in range(29)]:
        box("causeway_plank", x, 0.16, 0, 0.38, 0.09, 2.5,
            P["deck"], bevel=0.015, uv_scale=0.5)
    for sz in (-1, 1):
        box("causeway_stringer", -9.9, 0.07, sz * 0.95, 12.4, 0.16, 0.2,
            P["wood"], bevel=0.02, uv_scale=0.4)
        # rope rail on posts
        pts = []
        for i in range(6):
            px = -15.4 + i * 2.3
            box("rail_post", px, 0.62, sz * 1.18, 0.13, 1.05, 0.13,
                P["wood"], bevel=0.02, uv_scale=0.6)
            pts.append((px, 1.12, sz * 1.18))
            if i < 5:
                pts.append((px + 1.15, 0.98, sz * 1.18))
        tube("rail_rope", pts, 0.028, P["rope"], bevel_res=1, res=2)
    # ring platform around the pool
    for i in range(28):
        a = i / 28 * math.tau
        x, z = math.cos(a) * 4.75, math.sin(a) * 4.75
        box("ring_plank", x, 0.16, z, 1.05, 0.09, 1.5, P["deck"],
            ry=-a, bevel=0.015, uv_scale=0.5)
    for i in range(14):
        a = i / 14 * math.tau + 0.22
        if abs(math.sin(a)) < 0.24 and math.cos(a) < 0:
            continue  # causeway joins the ring on the west side
        x, z = math.cos(a) * 5.45, math.sin(a) * 5.45
        box("ring_post", x, 0.62, z, 0.13, 1.05, 0.13, P["wood"],
            bevel=0.02, uv_scale=0.6)

def sleeper_chamber():
    reset()
    _shell()
    _floor()
    _pillars_and_vault()
    _core_and_dressing()
    _timber_gate_and_causeway()
    return finalize("sleeper_chamber", OUT, 65000, keep_separate=("pool",))
