# BUILD R30 hero Sleeper + cathedral final chamber; BUILD R31
# chamber scaled to roughly double the footprint with a taller
# vault, and the Sleeper rebuilt as one smooth continuous body.
# The Sleeper is exported as named segment groups (seg_<name>__<part>)
# so sleeper.ts can rig it along a swimming spine: head tracking,
# breathing, fin rowing, tail undulation, heartbeat seams. Segment
# shells are slices of a single global taper profile with generous
# overlap, so joints share the exact same surface and there is no
# beaded/toy segmentation. Countershaded belly shell, custom
# tapered fins/fluke, socketed eyes with lids and brow shelves,
# conical teeth, barbels, dorsal finlets and crystal ridge.
# The chamber is one merged-by-material interior (shell, pillars,
# vault ribs, timber gate, causeway) placed east of the melt
# square, so the final cavern expands well beyond the 16x16 block.
# Coordinates are game coords via lib helpers (x east, y up, z south).
import math, random
import bpy
from lib import *

P = palette()
OUT = "."

EYE = mat("sleeper_eye", 0xffb020, 0.22, 0.0, "plain", 71,
          emission=0xff9a1a, emission_strength=1.5, size=256)
POOL = mat("warm_pool", 0xd96a1e, 0.18, 0.0, "ice", 72,
           emission=0xb84d08, emission_strength=1.15)
SEAM = mat("warm_seam", 0xffa64d, 0.35, 0.0, "ice", 73,
           emission=0xff7a1a, emission_strength=1.05)
# R31 hero skin: wet-look mottled hide, no scale-row stripes
SKIN = mat("sleeper_skin", 0x2c6478, 0.42, 0.05, "sleeper", 77, size=512)
SKIN_DARK = mat("sleeper_skin_dark", 0x244b59, 0.4, 0.05, "sleeper", 80,
                size=512)
BELLY = mat("sleeper_belly2", 0xb4d2d6, 0.5, 0.0, "sleeper", 78, size=512)
TEETH = mat("sleeper_teeth", 0xd8c9a8, 0.58, 0.0, "plain", 79)
# R31 chamber shell: deeper blue ice over darker bedrock
CH_ICE = mat("chamber_ice", 0x3f7ea6, 0.34, 0.0, "ice", 74, size=512)
CH_ROCK = mat("chamber_rock", 0x4c4238, 0.96, 0.0, "rock", 75, size=512)
CH_FLOOR = mat("chamber_floor", 0x504136, 0.95, 0.0, "rock", 76, size=512)

_counter = [0]
def nm(seg, part):
    _counter[0] += 1
    return f"seg_{seg}__{part}{_counter[0]}"

# ---------------------------------------------------------------- sleeper
# Segment table: (name, length). Head leads toward +z in
# segment-local space; total 21.6 m. Lengths match sleeper.ts.
SEGMENTS = [
    ("head", 3.4), ("neck", 2.6), ("body1", 3.0), ("body2", 3.0),
    ("body3", 3.0), ("rear", 2.6), ("tail", 2.4), ("fluke", 1.6),
]
TOTAL = sum(l for _, l in SEGMENTS)
CENTRE = {}
_s = 0.0
for _name, _len in SEGMENTS:
    CENTRE[_name] = _s + _len / 2
    _s += _len

# Global body plan: radius / width / height / centreline height as
# smooth functions of s (metres from the snout tip). Every segment
# shell samples the same plan, so overlaps are surface-identical.
_PLAN = {
    "r": [(0.0, 0.16), (0.35, 0.7), (0.9, 1.1), (1.6, 1.37),
          (2.4, 1.52), (3.4, 1.66), (5.0, 1.95), (6.0, 2.12),
          (8.0, 2.3), (11.0, 2.34), (13.0, 2.22), (15.0, 1.98),
          (16.6, 1.66), (18.0, 1.3), (19.2, 0.94), (20.0, 0.66),
          (20.8, 0.42), (21.6, 0.15)],
    "w": [(0.0, 0.95), (2.0, 1.05), (5.0, 0.98), (11.0, 0.96),
          (16.0, 0.88), (19.0, 0.68), (21.6, 0.55)],
    "h": [(0.0, 0.8), (2.0, 0.94), (5.0, 0.98), (11.0, 1.0),
          (16.0, 0.98), (19.0, 1.04), (21.6, 0.95)],
    "cy": [(0.0, -0.14), (2.0, -0.02), (8.0, 0.05), (16.0, 0.08),
           (21.6, 0.1)],
}

def _plan(key, s):
    pts = _PLAN[key]
    if s <= pts[0][0]:
        return pts[0][1]
    if s >= pts[-1][0]:
        return pts[-1][1]
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        if x0 <= s <= x1:
            t = (s - x0) / (x1 - x0)
            t = t * t * (3 - 2 * t)  # smoothstep: no profile kinks
            return y0 + (y1 - y0) * t
    return pts[-1][1]

def _surface(s, theta, grow=1.0):
    """Point on the body at station s, angle theta (x=cos, y=sin),
    in segment-agnostic coords: (x, y, s)."""
    r = _plan("r", s) * grow
    w = _plan("w", s)
    h = _plan("h", s)
    ct, st = math.cos(theta), math.sin(theta)
    x = ct * r * w
    y = st * r * h
    # flattened belly and back, gentle dorsal keel behind the head
    if st < -0.72:
        y *= 1 - 0.16 * (-st - 0.72) / 0.28
    if st > 0.78:
        y *= 1 - 0.1 * (st - 0.78) / 0.22
    if s > 4.0:
        d = (theta - math.pi / 2) / 0.34
        y += r * 0.055 * math.exp(-d * d)
    # jaw bulge low on the head
    if s < 4.2 and st < 0:
        x *= 1 + 0.09 * math.exp(-((s - 2.3) / 0.95) ** 2) * (-st) ** 0.6
    # faint organic undulation, well below silhouette noise
    n = 1 + 0.011 * math.sin(s * 2.1 + theta * 3) \
        + 0.009 * math.sin(s * 5.3 - theta * 2)
    return (x * n, y * n + _plan("cy", s), s)

def _mesh(name, verts, faces, material, smooth=True, loc=(0, 0, 0),
          uv_scale=0.3):
    """verts/faces in game coords; conversion to Blender is a rotation."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_blender_loc(*v) for v in verts], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = to_blender_loc(*loc)
    return finish_part(obj, material, smooth=smooth, uv="box",
                       uv_scale=uv_scale)

def _shell_slice(seg, s0, s1, theta0, theta1, material, part,
                 grow=1.0, around=44, step=0.38, caps=False):
    """Body shell for one segment: stations s0..s1, angles
    theta0..theta1, converted to segment-local coords (z toward
    head). Optional inset end caps close the hollow at joints."""
    centre = CENTRE[seg]
    seg_len = dict(SEGMENTS)[seg]
    seg_lo, seg_hi = centre - seg_len / 2, centre + seg_len / 2
    n = max(2, int(math.ceil((s1 - s0) / step)) + 1)
    stations = [s0 + (s1 - s0) * i / (n - 1) for i in range(n)]
    full = abs((theta1 - theta0) - math.tau) < 1e-6
    cols = around if full else around
    verts = []
    for s in stations:
        # Overlap taper: beyond the segment's own span the shell
        # dives smoothly under the neighbour surface, so coincident
        # shells never z-fight and no ring edge shows at joints.
        over = max(seg_lo - s, s - seg_hi, 0.0)
        t = min(1.0, over / 0.55)
        taper = 1 - 0.05 * t * t * (3 - 2 * t)
        for i in range(cols + (0 if full else 1)):
            theta = theta0 + (theta1 - theta0) * i / cols
            x, y, _ = _surface(s, theta, grow * taper)
            verts.append((x, y, centre - s))
    stride = cols + (0 if full else 1)
    faces = []
    for j in range(n - 1):
        for i in range(cols):
            a = j * stride + i
            b = j * stride + (i + 1) % stride
            faces.append((a, b, b + stride, a + stride))
    if caps:
        for j, s in ((0, s0), (n - 1, s1)):
            ci = len(verts)
            verts.append((0, _plan("cy", s), centre - s))
            for i in range(cols):
                a = j * stride + i
                b = j * stride + (i + 1) % stride
                faces.append((ci, b, a) if j == 0 else (ci, a, b))
    obj = _mesh(nm(seg, part), verts, faces, material)
    # Cylindrical UVs in global body coords (u around, v along s):
    # texture flows continuously across segment joints instead of
    # jumping at every slice boundary (visible banding, R31 fix).
    uv_layer = obj.data.uv_layers.new(name="UVMap")
    vert_uv = []
    for s in stations:
        for i in range(stride):
            theta = theta0 + (theta1 - theta0) * i / cols
            vert_uv.append((theta / math.tau * 3.0, s * 0.3))
    while len(vert_uv) < len(verts):
        vert_uv.append((0.5, s0 * 0.3))
    for poly in obj.data.polygons:
        for li in poly.loop_indices:
            uv_layer.data[li].uv = vert_uv[obj.data.loops[li].vertex_index]
    obj["uv_mode"] = "keep"
    return obj

def _fin(seg, side, root, span, chord_root, chord_tip, sweep,
         thickness, droop, part):
    """Tapered swept fin/fluke lobe: elliptical stations from root
    to tip, object origin at the root so sleeper.ts can row it."""
    rx, ry, rz = root
    stations = 8
    around = 12
    verts = []
    for j in range(stations):
        t = j / (stations - 1)
        cx = side * span * t
        cz = -sweep * t ** 1.35
        cy = -droop * t * t
        chord = chord_root + (chord_tip - chord_root) * t ** 0.85
        if t > 0.8:  # rounded tip
            chord *= math.sqrt(max(0.06, 1 - ((t - 0.8) / 0.2) ** 2))
        thick = thickness * (1 - 0.62 * t)
        for i in range(around):
            a = i / around * math.tau
            verts.append((cx, cy + math.sin(a) * thick / 2,
                          cz + math.cos(a) * chord / 2 - chord * 0.08))
    faces = []
    for j in range(stations - 1):
        for i in range(around):
            a = j * around + i
            b = j * around + (i + 1) % around
            faces.append((a, b, b + around, a + around))
    tip = len(verts)
    verts.append((side * span * 1.02, -droop, -sweep - chord_tip * 0.1))
    base = (stations - 1) * around
    for i in range(around):
        faces.append((tip, base + i, base + (i + 1) % around))
    name = nm(seg, part + ("_l" if side < 0 else "_r"))
    fin = _mesh(name, verts, faces, SKIN_DARK, loc=root)
    # warm leading-edge seam riding the fin
    pts = []
    for t in (0.08, 0.45, 0.8):
        chord = chord_root + (chord_tip - chord_root) * t ** 0.85
        pts.append((rx + side * span * t, ry - droop * t * t + 0.03,
                    rz - sweep * t ** 1.35 + chord * 0.42))
    tube(nm(seg, "finseam"), pts, 0.03, SEAM, bevel_res=1, res=3)
    return fin

def _head_details():
    seg = "head"
    centre = CENTRE[seg]  # local z = centre - s
    def z(s):
        return centre - s
    for sx in (-1, 1):
        # socket, eye, lid, brow shelf: the eye sits IN the skull
        sock = blob(nm(seg, "socket"), sx * 1.22, 0.34, z(1.52),
                    0.16, 0.34, 0.4, P["obsidian"], seed=760 + sx,
                    detail=3, rough=0.08)
        eye = blob(nm(seg, "eye_l" if sx < 0 else "eye_r"),
                   sx * 1.3, 0.34, z(1.52), 0.17, 0.19, 0.17, EYE,
                   seed=764 + sx, detail=3, rough=0.03)
        lid = blob(nm(seg, "lid"), sx * 1.31, 0.47, z(1.52),
                   0.15, 0.13, 0.26, SKIN, seed=768 + sx, detail=3,
                   rough=0.1)
        brow = blob(nm(seg, "brow"), sx * 1.14, 0.64, z(1.6),
                    0.34, 0.13, 0.54, SKIN, seed=772 + sx, detail=3,
                    rough=0.14)
        brow.rotation_euler = to_blender_rot(0.1, sx * -0.18, sx * -0.22)
        # mouth line curving back from the snout
        pts = []
        for s in (0.55, 1.1, 1.7, 2.3, 2.75):
            x, y, _ = _surface(s, math.pi * 1.9 if sx > 0 else math.pi * 1.1)
            pts.append((x * 1.01, y + 0.06, z(s)))
        tube(nm(seg, "mouth"), pts, 0.035, P["obsidian"],
             bevel_res=1, res=3)
        # conical teeth: upper row hanging, lower row rising
        for i in range(9):
            s = 0.72 + i * 0.21
            x, y, _ = _surface(s, math.pi * 1.9 if sx > 0 else math.pi * 1.1)
            h = 0.3 - abs(i - 3) * 0.028
            cyl(nm(seg, "tooth"), x * 1.01, y + 0.04 - h / 2, z(s),
                0.01, h, TEETH, r2=0.052, verts=8, uv_scale=1.4)
        for i in range(7):
            s = 0.95 + i * 0.22
            x, y, _ = _surface(s, math.pi * 1.93 if sx > 0 else math.pi * 1.07)
            h = 0.2 - abs(i - 2) * 0.02
            cyl(nm(seg, "tooth"), x * 1.0, y - 0.12 + h / 2, z(s),
                0.042, h, TEETH, r2=0.008, verts=8, uv_scale=1.4)
        # two barbels trailing from the chin
        for k, (off, rad) in enumerate(((0.5, 0.037), (0.78, 0.028))):
            tube(nm(seg, "barbel"),
                 [(sx * off, -0.82, z(0.95)),
                  (sx * (off + 0.34), -1.38, z(1.35)),
                  (sx * (off + 0.42), -1.86, z(1.95)),
                  (sx * (off + 0.3), -2.05, z(2.6))],
                 rad, BELLY, bevel_res=1, res=4)
        # nostril bump on the snout
        blob(nm(seg, "nostril"), sx * 0.26, 0.88, z(0.82),
             0.1, 0.07, 0.17, SKIN_DARK, seed=780 + sx, detail=2,
             rough=0.12)
    # throat pouch under the jaw
    blob(nm(seg, "throat"), 0, -1.02, z(1.95), 0.98, 0.44, 1.3,
         BELLY, seed=786, detail=3, rough=0.1)
    # swept-back crystal crest + throat core
    for i, s in enumerate((2.55, 3.05, 3.55)):
        crystal(nm(seg, "crest"), 0, _plan("r", s) * 0.92, z(s),
                0.68 - i * 0.11, 0.13, P["crystal_warm"], tilt=0.55,
                seed=790 + i)
    crystal(nm(seg, "core"), 0, -1.42, z(2.95), 0.72, 0.17,
            P["crystal_warm"], tilt=2.62, seed=795)

def sleeper_hero():
    reset()
    _counter[0] = 0
    s = 0.0
    for seg, length in SEGMENTS:
        s0 = max(0.0, s - 0.55)
        s1 = min(TOTAL, s + length + 0.55)
        _shell_slice(seg, s0, s1, 0, math.tau, SKIN, "body",
                     step=0.34 if seg == "head" else 0.4, caps=True)
        # countershaded belly shell hugging the body
        if seg != "fluke":
            _shell_slice(seg, s0, s1, math.pi * 1.14,
                         math.pi * 1.86, BELLY, "belly", grow=1.012,
                         around=30, step=0.36)
            # glowing seam along both countershading boundaries
            for theta in (math.pi * 1.14, math.pi * 1.86):
                pts = []
                for ss in (s + 0.15, s + length * 0.5, s + length - 0.15):
                    x, y, _ = _surface(ss, theta, 1.015)
                    pts.append((x, y, CENTRE[seg] - ss))
                tube(nm(seg, "seam"), pts, 0.028, SEAM, bevel_res=1,
                     res=3)
        s += length
    # dorsal finlets + crystal ridge along the spine
    s = 4.6
    i = 0
    while s < 20.2:
        seg = next(name for name, l in SEGMENTS
                   if CENTRE[name] - l / 2 <= s < CENTRE[name] + l / 2)
        top = _plan("cy", s) + _plan("r", s) * _plan("h", s) * 0.94
        h = 0.42 * min(1.0, _plan("r", s) / 1.8)
        finlet = cyl(nm(seg, "finlet"), 0, top + h * 0.32,
                     CENTRE[seg] - s, 0.17, h, SKIN_DARK, rx=-0.5,
                     r2=0.02, verts=10, uv_scale=0.9)
        finlet.scale = (0.32, 1.0, 1.0)
        if i % 2 == 0 and s > 5.4:
            crystal(nm(seg, "ridge"), 0, top + 0.08,
                    CENTRE[seg] - s - 0.55, 0.58, 0.1,
                    P["crystal_warm"], tilt=0.5, seed=820 + i)
        s += 1.18
        i += 1
    _head_details()
    # pectoral fins, rear fins, fluke lobes (pivoted, rowing)
    for sx in (-1, 1):
        _fin("body1", sx, (sx * 1.8, -0.88, CENTRE["body1"] - 7.15),
             span=2.55, chord_root=1.6, chord_tip=0.5, sweep=1.3,
             thickness=0.3, droop=0.42, part="fin")
        _fin("body3", sx, (sx * 1.66, -0.76, CENTRE["body3"] - 13.35),
             span=1.85, chord_root=1.18, chord_tip=0.42, sweep=0.98,
             thickness=0.24, droop=0.3, part="fin")
        _fin("fluke", sx, (sx * 0.3, 0.08, CENTRE["fluke"] - 20.55),
             span=2.35, chord_root=1.5, chord_tip=0.55, sweep=1.2,
             thickness=0.2, droop=-0.12, part="fluke")
    # Merge by (segment, material) so the rig stays ~40 draw calls.
    # Fins, fluke halves and eyes stay separate pivoted parts.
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
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        bpy.context.object.name = f"{seg}__merged_{mat_name}"
    keep = tuple(o.name for o in bpy.context.scene.objects if o.type == "MESH")
    return finalize("sleeper_hero", OUT, 42000, keep_separate=keep)

# ---------------------------------------------------------------- chamber
# BUILD R31: 44 x 35 m footprint (R30: 32 x 25), 23.2 m dome
# (R30: 16.1). Local origin at chamber centre, floor y=0; the gate
# frame sits at local x=-22 (world x=15.5, unchanged).
CH_RX, CH_RZ, CH_H = 22.0, 17.5, 23.2
PILLARS = 12
PILLAR_RX, PILLAR_RZ, PILLAR_H = 18.6, 14.6, 15.2

def _shell():
    profile = [(1.0, -0.4), (0.998, 2.3), (0.985, 5.2), (0.955, 8.4),
               (0.905, 11.5), (0.835, 14.7), (0.74, 17.4), (0.615, 19.7),
               (0.46, 21.4), (0.28, 22.6), (0.001, CH_H)]
    seg = 64
    rng = random.Random(901)
    jag = [rng.uniform(-0.3, 0.3) for _ in range(seg)]
    verts = []
    for j, (rs, y) in enumerate(profile):
        for i in range(seg):
            a = i / seg * math.tau
            disp = 1 + (jag[i] * 0.028 + 0.02 * math.sin(a * 5 + j * 1.7)) \
                * (0.25 if j == 0 else 1.0)
            verts.append((math.cos(a) * CH_RX * rs * disp,
                          y + (0.16 * math.sin(a * 7 + j) if 0 < j < len(profile) - 1 else 0),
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
            if cx < -20.3 and abs(cz) < 2.7 and cy < 5.2:
                continue
            (faces_low if cy < 6.2 else faces_high).append(face)
    _mesh("shell_low", verts, faces_low, CH_ROCK, uv_scale=0.13)
    _mesh("shell_high", verts, faces_high, CH_ICE, uv_scale=0.13)

def _floor():
    rings = [(0.0, 0.0), (0.24, 0.02), (0.45, 0.0), (0.66, 0.05),
             (0.84, 0.14), (0.96, 0.42), (1.03, 1.1)]
    seg = 56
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
    _mesh("floor", verts, faces, CH_FLOOR, uv_scale=0.13)
    # warm pool disc around the core (kept separate: scene pulses it)
    pool = cyl("pool", 0, 0.05, 0, 5.2, 0.1, POOL, verts=48, uv_scale=0.3)
    pool.name = "pool"

def _pillars_and_vault():
    tops = []
    for i in range(PILLARS):
        a = i / PILLARS * math.tau + math.pi / PILLARS
        x, z = math.cos(a) * PILLAR_RX, math.sin(a) * PILLAR_RZ
        lathe("pillar", [(1.55, 0), (1.28, 0.9), (0.98, 3.0),
                         (0.86, 7.5), (0.92, 11.8), (1.28, 13.9),
                         (1.62, 14.8), (0.55, PILLAR_H)],
              CH_ICE, x=x, z=z, segments=16, uv_scale=0.16)
        blob("pillar_base", x, 0.3, z, 2.0, 0.7, 2.0, CH_ROCK,
             seed=920 + i, detail=2, rough=0.3, flat_bottom=True)
        crystal("pillar_crystal", x * 0.88, 0, z * 0.88, 2.1, 0.32,
                P["crystal"], tilt=0.18, yaw=a, seed=930 + i)
        tops.append((x, PILLAR_H - 0.25, z))
    for i in range(PILLARS):
        a = tops[i]
        b = tops[(i + 1) % PILLARS]
        mid = ((a[0] + b[0]) / 2 * 0.94, 17.8, (a[2] + b[2]) / 2 * 0.94)
        tube("arch", [a, mid, b], 0.42, CH_ICE, bevel_res=2, res=4)
        # vault rib from pillar top toward the dome crown
        rib_mid = (a[0] * 0.55, 20.9, a[2] * 0.55)
        tube("rib", [a, rib_mid, (0, CH_H - 0.4, 0)], 0.24,
             CH_ICE, bevel_res=1, res=4)
    # ring beam tying the pillar tops together
    ring = [(math.cos(i / 28 * math.tau) * PILLAR_RX, PILLAR_H - 0.7,
             math.sin(i / 28 * math.tau) * PILLAR_RZ) for i in range(29)]
    tube("ring_beam", ring, 0.3, CH_ICE, bevel_res=1, res=2)

def _core_and_dressing():
    blob("core_base", 0, 0.4, 0, 2.7, 1.1, 2.7, CH_ROCK,
         seed=940, detail=3, rough=0.3, flat_bottom=True)
    crystal("core_main", 0, 0.5, 0, 5.2, 0.85, P["crystal_warm"],
            tilt=0.06, seed=941)
    for i in range(9):
        a = i / 9 * math.tau + 0.4
        crystal("core_shard", math.cos(a) * 1.8, 0.3, math.sin(a) * 1.8,
                2.0 + (i % 3) * 0.6, 0.42, P["crystal_warm"],
                tilt=0.38, yaw=-a, seed=945 + i)
    # warm seam cracks radiating across the floor
    rng = random.Random(950)
    for i in range(11):
        a = i / 11 * math.tau + rng.uniform(-0.2, 0.2)
        pts = [(math.cos(a) * 4.8, 0.09, math.sin(a) * 4.8)]
        for r in (8.0, 11.5, 15.0):
            aa = a + rng.uniform(-0.14, 0.14)
            pts.append((math.cos(aa) * r, 0.1, math.sin(aa) * r * 0.8))
        tube("floor_seam", pts, 0.07, SEAM, bevel_res=1, res=3)
    # stalactites + hanging crystals from the dome
    for i in range(36):
        a = rng.uniform(0, math.tau)
        rs = rng.uniform(0.2, 0.88)
        x, z = math.cos(a) * CH_RX * rs, math.sin(a) * CH_RZ * rs
        y = CH_H * math.sqrt(max(0.05, 1 - rs * rs)) - 0.4
        length = rng.uniform(1.6, 4.8)
        mat_ = P["crystal"] if i % 4 == 0 else P["ice"]
        cyl("stalactite", x, y - length / 2, z, 0.03, length, mat_,
            r2=0.42, verts=8, uv_scale=0.5)
    # floor crystal clusters + ice slabs between pillars
    for i in range(16):
        a = i / 16 * math.tau + 0.26
        x, z = math.cos(a) * 20.4, math.sin(a) * 16.1
        crystal("floor_crystal", x, 0, z, 1.4 + (i % 3) * 0.65, 0.34,
                P["crystal"] if i % 3 else P["crystal_warm"],
                tilt=0.24, yaw=a, seed=960 + i)
        blob("ice_slab", x * 0.82, 0.14, z * 0.82, 1.2, 0.4, 0.95,
             P["ice"], seed=975 + i, detail=2, rough=0.3, flat_bottom=True)
        blob("rock_chunk", x * 0.66, 0.2, z * 0.66, 0.9, 0.55, 0.8,
             CH_ROCK, seed=985 + i, detail=2, rough=0.34,
             flat_bottom=True)

def _timber_gate_and_causeway():
    # cathedral-scale timber entrance: two frames + longitudinal
    # beams; frame sizes preserved from R30, moved west with the
    # shell so the world gate position is unchanged
    for fx, post_h, half_w in ((-22.0, 5.6, 2.15), (-20.1, 5.0, 1.95)):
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
        box("gate_long", -21.05, 4.55, sz * 2.05, 2.6, 0.3, 0.3,
            P["wood"], bevel=0.03, uv_scale=0.4)
    # plank causeway from the gate to the core ring platform
    for x in [-22.3 + i * 0.42 for i in range(38)]:
        box("causeway_plank", x, 0.16, 0, 0.38, 0.09, 2.5,
            P["deck"], bevel=0.015, uv_scale=0.5)
    for sz in (-1, 1):
        box("causeway_stringer", -14.45, 0.07, sz * 0.95, 16.2, 0.16, 0.2,
            P["wood"], bevel=0.02, uv_scale=0.4)
        # rope rail on posts
        pts = []
        for i in range(8):
            px = -21.9 + i * 2.25
            box("rail_post", px, 0.62, sz * 1.18, 0.13, 1.05, 0.13,
                P["wood"], bevel=0.02, uv_scale=0.6)
            pts.append((px, 1.12, sz * 1.18))
            if i < 7:
                pts.append((px + 1.12, 0.98, sz * 1.18))
        tube("rail_rope", pts, 0.028, P["rope"], bevel_res=1, res=2)
    # ring platform around the pool
    for i in range(36):
        a = i / 36 * math.tau
        x, z = math.cos(a) * 6.6, math.sin(a) * 6.6
        box("ring_plank", x, 0.16, z, 1.15, 0.09, 1.7, P["deck"],
            ry=-a, bevel=0.015, uv_scale=0.5)
    for i in range(18):
        a = i / 18 * math.tau + 0.17
        if abs(math.sin(a)) < 0.2 and math.cos(a) < 0:
            continue  # causeway joins the ring on the west side
        x, z = math.cos(a) * 7.35, math.sin(a) * 7.35
        box("ring_post", x, 0.62, z, 0.13, 1.05, 0.13, P["wood"],
            bevel=0.02, uv_scale=0.6)

def sleeper_chamber():
    reset()
    _shell()
    _floor()
    _pillars_and_vault()
    _core_and_dressing()
    _timber_gate_and_causeway()
    return finalize("sleeper_chamber", OUT, 90000, keep_separate=("pool",))
