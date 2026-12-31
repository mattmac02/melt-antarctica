# Melt Antarctica Blender asset library (BUILD R28 local preview).
# Stylized-clean PBR: procedural painted textures (panel seams, rivets,
# wood grain, streaks, frost) generated with numpy and packed into
# each glTF, bevelled geometry, merged by material per asset so draw
# calls stay low. Coordinates in asset code are GAME coordinates
# (x east, y up, z south, metres, matching scene.ts); helpers convert
# to Blender (x east, y north, z up). glTF export (Y-up) then lands
# parts exactly where scene.ts expects them.
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, Euler

RNG = random.Random(20261228)

# ---------------------------------------------------------------- textures
def _noise(w, h, cells, rng):
    g = rng.random((cells + 1, cells + 1)).astype(np.float32)
    ys = np.linspace(0, cells, h); xs = np.linspace(0, cells, w)
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    y0 = np.clip(y0, 0, cells - 1); x0 = np.clip(x0, 0, cells - 1)
    a = g[np.ix_(y0, x0)]; b = g[np.ix_(y0, x0 + 1)]
    c = g[np.ix_(y0 + 1, x0)]; d = g[np.ix_(y0 + 1, x0 + 1)]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def _fbm(w, h, seed, octaves=(4, 8, 16, 32, 64)):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32); amp = 1.0; total = 0.0
    for cells in octaves:
        out += _noise(w, h, cells, rng) * amp
        total += amp; amp *= 0.55
    return out / total

def _image(name, rgb):
    """rgb: h x w x 3 float array 0..1 (row 0 = top)."""
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    img.pixels = rgba[::-1].ravel().tolist()  # blender rows bottom-up
    img.pack()
    return img

def _normal_from_height(name, height, strength=2.0):
    gy, gx = np.gradient(height.astype(np.float32))
    n = np.stack([-gx * strength, gy * strength,
                  np.ones_like(height)], axis=2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return _image(name, n * 0.5 + 0.5)

def _hex(c):
    return np.array([(c >> 16 & 255) / 255, (c >> 8 & 255) / 255,
                     (c & 255) / 255], np.float32)

_TEX = {}
def texture(kind, base, seed=1, size=256):
    """Painted texture families. Returns (color_img, normal_img|None)."""
    key = (kind, base, seed, size)
    if key in _TEX:
        return _TEX[key]
    w = h = size
    col = np.ones((h, w, 3), np.float32) * _hex(base)
    n1 = _fbm(w, h, seed * 7 + 1)
    n2 = _fbm(w, h, seed * 13 + 5, (8, 24, 64, 128))
    height = n2.copy()
    if kind == "panel":
        # insulated panel: seams, rivets, streaks, frost dusting
        col *= (0.9 + 0.16 * n1[:, :, None])
        col *= (0.94 + 0.1 * n2[:, :, None])
        yy, xx = np.mgrid[0:h, 0:w]
        seam = ((xx % (w // 2)) < 3) | ((yy % (h // 2)) < 3)
        col[seam] *= 0.62; height[seam] -= 0.25
        rivet = ((xx % 64) < 5) & ((yy % (h // 2)) < 14) & ((yy % (h // 2)) > 6)
        rivet |= ((yy % 64) < 5) & ((xx % (w // 2)) < 14) & ((xx % (w // 2)) > 6)
        col[rivet] *= 0.55; height[rivet] += 0.2
        streak = _fbm(w, h, seed * 3 + 2, (48, 96))
        streak = np.repeat(streak[:1, :], h, axis=0) * np.linspace(0.25, 1, h)[:, None]
        col *= (1 - 0.13 * streak[:, :, None])
        frost = np.clip((n1 - 0.62) * 2.2, 0, 1) * 0.5
        col = col * (1 - frost[:, :, None]) + _hex(0xeaf6fd) * frost[:, :, None]
    elif kind == "metal":
        col *= (0.88 + 0.2 * n1[:, :, None])
        col *= (0.95 + 0.09 * n2[:, :, None])
        yy, xx = np.mgrid[0:h, 0:w]
        scratch = (np.abs(((xx * 3 + yy) % 211) - 105) < 1) & (n2 > 0.55)
        col[scratch] *= 1.25
        rust = np.clip((n1 - 0.68) * 3, 0, 1) * 0.35
        col = col * (1 - rust[:, :, None]) + _hex(0x7a4a2c) * rust[:, :, None]
        height = n2 * 0.6
    elif kind == "wood":
        yy, xx = np.mgrid[0:h, 0:w]
        grain = 0.5 + 0.5 * np.sin((yy * 0.55 + n1 * 26) * 2.4)
        plank = (yy % (h // 4)) < 4
        col *= (0.78 + 0.34 * grain[:, :, None])
        col *= (0.92 + 0.14 * n2[:, :, None])
        col[plank] *= 0.5
        knot = np.clip((n2 - 0.78) * 4, 0, 1)
        col *= (1 - 0.4 * knot[:, :, None])
        frost = np.clip((n1 - 0.7) * 2.5, 0, 1) * 0.35
        col = col * (1 - frost[:, :, None]) + _hex(0xdfeef8) * frost[:, :, None]
        height = grain * 0.7 + n2 * 0.3; height[plank] -= 0.3
    elif kind == "snow":
        col *= (0.94 + 0.09 * n1[:, :, None])
        sparkle = (n2 > 0.93).astype(np.float32)
        col += sparkle[:, :, None] * 0.12
        height = n1
    elif kind == "ice":
        col *= (0.82 + 0.3 * n1[:, :, None])
        vein = np.clip(1 - np.abs(n2 - 0.5) * 9, 0, 1)
        col = col * (1 - vein[:, :, None] * 0.4) + _hex(0xe8f7ff) * vein[:, :, None] * 0.4
        height = n1 * 0.8
    elif kind == "rock":
        col *= (0.7 + 0.55 * n1[:, :, None])
        col *= (0.85 + 0.3 * n2[:, :, None])
        snowcap = np.clip((n1 - 0.66) * 2.6, 0, 1) * 0.55
        col = col * (1 - snowcap[:, :, None]) + _hex(0xeaf4fb) * snowcap[:, :, None]
        height = n1
    elif kind == "hide":
        # sleeper/seal skin: mottled, faint scale rows
        yy, xx = np.mgrid[0:h, 0:w]
        scale = 0.5 + 0.5 * np.sin(yy * 0.9 + np.sin(xx * 0.045) * 3)
        col *= (0.8 + 0.32 * n1[:, :, None])
        col *= (0.93 + 0.1 * scale[:, :, None])
        pale = np.clip((n2 - 0.66) * 2.4, 0, 1) * 0.4
        col = col * (1 - pale[:, :, None]) + _hex(0x9fc4cc) * pale[:, :, None]
        height = scale * 0.5 + n2 * 0.5
    elif kind == "sleeper":
        # ancient whale hide (BUILD R31 hero): large soft mottling,
        # darker blotches, pale speckle; deliberately no scale rows,
        # which read as wood-grain stripes on the R30 Sleeper
        col *= (0.76 + 0.44 * n1[:, :, None])
        col *= (0.92 + 0.14 * n2[:, :, None])
        blotch = np.clip((n1 - 0.6) * 2.6, 0, 1) * 0.5
        col = col * (1 - blotch[:, :, None]) + _hex(0x16303c) * blotch[:, :, None]
        pale = np.clip((n2 - 0.7) * 3.2, 0, 1) * 0.42
        col = col * (1 - pale[:, :, None]) + _hex(0x9fc4cc) * pale[:, :, None]
        speckle = (n2 > 0.94).astype(np.float32)
        col += speckle[:, :, None] * 0.09
        height = n1 * 0.7 + n2 * 0.3
    elif kind == "feather":
        yy, xx = np.mgrid[0:h, 0:w]
        barb = 0.5 + 0.5 * np.sin((xx + yy * 0.35) * 1.7 + n1 * 9)
        col *= (0.78 + 0.36 * barb[:, :, None])
        col *= (0.9 + 0.18 * n2[:, :, None])
        height = barb * 0.6
    elif kind == "fabric":
        yy, xx = np.mgrid[0:h, 0:w]
        weave = ((xx % 4) < 2).astype(np.float32) * 0.5 + ((yy % 4) < 2) * 0.5
        col *= (0.86 + 0.2 * weave[:, :, None])
        col *= (0.9 + 0.16 * n1[:, :, None])
        frost = np.clip((n1 - 0.72) * 2.5, 0, 1) * 0.3
        col = col * (1 - frost[:, :, None]) + _hex(0xeaf6fd) * frost[:, :, None]
        height = weave * 0.4
    else:  # plain painted
        col *= (0.9 + 0.16 * n1[:, :, None])
        col *= (0.95 + 0.09 * n2[:, :, None])
        height = n2 * 0.5
    color_img = _image(f"{kind}_{base:06x}_{seed}", col)
    if kind in ("panel", "wood", "rock", "hide", "sleeper"):
        normal_img = _normal_from_height(f"{kind}_{base:06x}_{seed}_n", height, 1.6)
        normal_img.colorspace_settings.name = "Non-Color"
    else:
        normal_img = None
    _TEX[key] = (color_img, normal_img)
    return _TEX[key]

# ---------------------------------------------------------------- materials
_MATS = {}
def mat(name, base, rough=0.75, metal=0.0, kind="plain", seed=1,
        emission=None, emission_strength=0.0, alpha=1.0, size=256):
    if name in _MATS:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    color_img, normal_img = texture(kind, base, seed, size)
    tex = m.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = color_img
    m.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if normal_img:
        ntex = m.node_tree.nodes.new("ShaderNodeTexImage")
        ntex.image = normal_img
        nmap = m.node_tree.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = 0.55
        m.node_tree.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        m.node_tree.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (
            (emission >> 16 & 255) / 255, (emission >> 8 & 255) / 255,
            (emission & 255) / 255, 1)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    _MATS[name] = m
    return m

def palette():
    """Shared station palette, matched to the R14-R27 game colours."""
    return {
        "orange": mat("module_orange", 0xd95d16, 0.62, 0.08, "panel", 11, size=512),
        "orange_plain": mat("paint_orange", 0xe86a1c, 0.55, 0.12, "metal", 12),
        "cream": mat("module_cream", 0xe8ddc8, 0.8, 0.03, "panel", 13, size=512),
        "cream_plain": mat("paint_cream", 0xf0e2c8, 0.68, 0.05, "plain", 14),
        "blue": mat("paint_blue", 0x37506b, 0.58, 0.35, "metal", 15),
        "blue_light": mat("paint_blue_light", 0x5b7d99, 0.55, 0.35, "metal", 16),
        "dark": mat("steel_dark", 0x39485a, 0.52, 0.72, "metal", 17),
        "steel": mat("steel_light", 0x8fa3b5, 0.4, 0.82, "metal", 18),
        "galv": mat("galvanized", 0xaebbc4, 0.48, 0.7, "metal", 19),
        "tank": mat("tank_skin", 0xdfe7ec, 0.46, 0.3, "panel", 20, size=512),
        "wood": mat("wood_dark", 0x8a6f50, 0.92, 0.0, "wood", 21),
        "wood_pale": mat("wood_pale", 0xa8895e, 0.92, 0.0, "wood", 22),
        "deck": mat("deck_wood", 0x6e5a44, 0.95, 0.0, "wood", 23),
        "snow": mat("snow", 0xf4f9fd, 0.86, 0.0, "snow", 24),
        "ice": mat("ice_blue", 0x9fd4ec, 0.32, 0.0, "ice", 25),
        "ice_deep": mat("ice_deep", 0x5ea6d4, 0.28, 0.0, "ice", 26),
        "rock": mat("rock", 0x6b5a4e, 0.96, 0.0, "rock", 27),
        "rubber": mat("rubber", 0x22262c, 0.92, 0.05, "plain", 28, size=256),
        "red": mat("paint_red", 0xb23a24, 0.6, 0.3, "metal", 29),
        "flag_red": mat("flag_fabric", 0xc93324, 0.88, 0.0, "fabric", 30),
        "olive": mat("crate_olive", 0x5c6142, 0.78, 0.15, "metal", 31),
        "brass": mat("brass", 0xc9973f, 0.34, 0.9, "metal", 32),
        "bronze": mat("bronze", 0x8a6a3c, 0.45, 0.85, "metal", 33),
        "glass_warm": mat("glass_warm", 0xffc98a, 0.25, 0.0, "plain", 34,
                          emission=0xffa64d, emission_strength=1.6, size=256),
        "glass_dark": mat("glass_dark", 0x14242f, 0.2, 0.4, "plain", 35, size=256),
        "lamp_glow": mat("lamp_glow", 0xffe2b0, 0.4, 0.0, "plain", 36,
                         emission=0xffc98a, emission_strength=2.4, size=256),
        "core_glow": mat("core_glow", 0xff8a2a, 0.4, 0.0, "plain", 37,
                         emission=0xff7a1a, emission_strength=2.6, size=256),
        "cyan_glow": mat("cyan_glow", 0x38e0d3, 0.4, 0.0, "plain", 38,
                         emission=0x38e0d3, emission_strength=2.2, size=256),
        "beacon": mat("beacon_red", 0xff5a4e, 0.4, 0.0, "plain", 39,
                      emission=0xff3a2e, emission_strength=2.0, size=256),
        "crystal": mat("crystal_cyan", 0xa5e8f5, 0.22, 0.0, "ice", 40,
                       emission=0x2a7a9e, emission_strength=0.55),
        "crystal_warm": mat("crystal_warm", 0xffc98a, 0.22, 0.0, "ice", 41,
                            emission=0xa64d08, emission_strength=0.8),
        "amber": mat("amber", 0xd98a2a, 0.3, 0.0, "ice", 42,
                     emission=0x7a4208, emission_strength=0.35),
        "obsidian": mat("obsidian", 0x1c222c, 0.32, 0.1, "rock", 43),
        "bone": mat("bone", 0xe6dcc4, 0.72, 0.0, "plain", 44),
        "paper": mat("paper", 0xf2e8d8, 0.92, 0.0, "plain", 45, size=256),
        "leather": mat("leather", 0x4a3423, 0.82, 0.0, "hide", 46),
        "penguin": mat("penguin_black", 0x232a33, 0.62, 0.0, "feather", 47),
        "penguin_belly": mat("penguin_white", 0xf2f5f7, 0.78, 0.0, "feather", 48),
        "beak": mat("beak_orange", 0xe8762a, 0.55, 0.0, "plain", 49, size=256),
        "seal": mat("seal_grey", 0x5d6b74, 0.42, 0.05, "hide", 50),
        "skua": mat("skua_brown", 0x4a3b30, 0.88, 0.0, "feather", 51),
        "skua_wing": mat("skua_wing", 0x5a483a, 0.9, 0.0, "feather", 52),
        "sleeper": mat("sleeper_hide", 0x3d6b7a, 0.42, 0.08, "hide", 53),
        "sleeper_belly": mat("sleeper_belly", 0x9fc4cc, 0.55, 0.0, "hide", 54),
        "whale": mat("whale_skin", 0x2e4256, 0.38, 0.05, "hide", 55),
        "lava": mat("lava", 0xff6a00, 0.6, 0.0, "rock", 56,
                    emission=0xff5a00, emission_strength=1.8),
        "mirror": mat("mirror", 0xdfeaf2, 0.14, 0.95, "metal", 57),
        "star": mat("star_core", 0xffd98a, 0.5, 0.0, "ice", 58,
                    emission=0xffb020, emission_strength=2.2),
        "concrete": mat("concrete", 0x9aa7b2, 0.92, 0.05, "rock", 59),
        "rope": mat("rope", 0xb09a72, 0.95, 0.0, "fabric", 60, size=256),
        "yellow": mat("paint_yellow", 0xd8a812, 0.55, 0.4, "metal", 61),
        "green_glow": mat("green_glow", 0x9fe870, 0.4, 0.0, "plain", 62,
                          emission=0x5ec93a, emission_strength=1.6, size=256),
    }

# ---------------------------------------------------------------- geometry
def to_blender_loc(x, y, z):
    return (x, -z, y)

def to_blender_rot(rx, ry, rz):
    return Euler((rx, -rz, -ry), "XYZ")

def finish_part(obj, material, bevel=0.0, smooth=False, uv="box", uv_scale=0.55):
    if material:
        obj.data.materials.append(material)
    if bevel > 0:
        mod = obj.modifiers.new("bev", "BEVEL")
        mod.width = bevel
        mod.segments = 2 if bevel > 0.03 else 1
        mod.limit_method = "ANGLE"
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    obj["uv_mode"] = uv
    obj["uv_scale"] = uv_scale
    return obj

def box(name, x, y, z, w, h, d, material, rx=0.0, ry=0.0, rz=0.0,
        bevel=0.012, uv_scale=0.55):
    bpy.ops.mesh.primitive_cube_add(location=to_blender_loc(x, y, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (w, d, h)
    obj.rotation_euler = to_blender_rot(rx, ry, rz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish_part(obj, material, min(bevel, min(w, h, d) * 0.42),
                   uv_scale=uv_scale)

def cyl(name, x, y, z, r, h, material, rx=0.0, ry=0.0, rz=0.0,
        r2=None, verts=20, smooth=True, uv="cyl", uv_scale=0.55, bevel=0.0):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r, radius2=r if r2 is None else r2,
        depth=h, location=to_blender_loc(x, y, z))
    obj = bpy.context.object
    obj.name = name
    # cone axis is Blender Z = game Y; game rx/rz tilt it
    obj.rotation_euler = to_blender_rot(rx, ry, rz)
    return finish_part(obj, material, bevel, smooth=smooth, uv=uv, uv_scale=uv_scale)

def torus(name, x, y, z, major, minor, material, rx=0.0, ry=0.0, rz=0.0,
          major_seg=24, minor_seg=8):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor,
        major_segments=major_seg, minor_segments=minor_seg,
        location=to_blender_loc(x, y, z))
    obj = bpy.context.object
    obj.name = name
    # torus lies in Blender XY plane (game XZ, flat); game rx=PI/2 stands it up
    obj.rotation_euler = to_blender_rot(rx, ry, rz)
    return finish_part(obj, material, smooth=True, uv="box", uv_scale=1.4)

def lathe(name, profile, material, x=0.0, y=0.0, z=0.0, segments=24,
          rx=0.0, ry=0.0, rz=0.0, scale=(1, 1, 1), uv_scale=0.55):
    """profile: [(radius, height)] bottom to top, game Y up."""
    verts = []
    for r, hgt in profile:
        for i in range(segments):
            a = i / segments * math.tau
            verts.append((math.cos(a) * r, math.sin(a) * r, hgt))
    faces = []
    rings = len(profile)
    for j in range(rings - 1):
        for i in range(segments):
            a = j * segments + i
            b = j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = to_blender_loc(x, y, z)
    obj.rotation_euler = to_blender_rot(rx, ry, rz)
    obj.scale = (scale[0], scale[2], scale[1])
    return finish_part(obj, material, smooth=True, uv="cyl", uv_scale=uv_scale)

def tube(name, points, radius, material, bevel_res=2, uv_scale=1.2, res=5):
    """points: game coords [(x,y,z), ...]"""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = bevel_res
    curve.resolution_u = res
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for bp, (x, y, z) in zip(spline.bezier_points, points):
        bp.co = to_blender_loc(x, y, z)
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    return finish_part(obj, material, smooth=True, uv="box", uv_scale=uv_scale)

def strut(name, a, b, radius, material, verts=10):
    """Cylinder between two game-coord points."""
    va, vb = Vector(a), Vector(b)
    mid = (va + vb) / 2
    length = (vb - va).length
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=radius, radius2=radius, depth=length,
        location=to_blender_loc(mid.x, mid.y, mid.z))
    obj = bpy.context.object
    obj.name = name
    direction = Vector(to_blender_loc(*(vb - va))).normalized()
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(direction)
    return finish_part(obj, material, smooth=True, uv="cyl", uv_scale=1.2)

def blob(name, x, y, z, sx, sy, sz, material, seed=1, detail=3, rough=0.22,
         flat_bottom=False):
    """Displaced icosphere: snow mounds, rocks, organic masses.
    Displacement is seeded noise, never a bare sphere silhouette."""
    bpy.ops.mesh.primitive_ico_sphere_add(
        subdivisions=detail, radius=1.0, location=to_blender_loc(x, y, z))
    obj = bpy.context.object
    obj.name = name
    rng = random.Random(seed)
    phases = [(rng.uniform(0, 6.28), rng.uniform(1.2, 2.6)) for _ in range(3)]
    for v in obj.data.vertices:
        p = v.co
        n = 1.0
        for i, (ph, fr) in enumerate(phases):
            n += rough * 0.5 * math.sin(p[i] * fr + ph) * math.cos(p[(i + 1) % 3] * fr * 0.8)
        v.co = p * n
        if flat_bottom and v.co.z < -0.25:
            v.co.z = -0.25 - (v.co.z + 0.25) * 0.15
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish_part(obj, material, smooth=True, uv="box", uv_scale=0.5)

def crystal(name, x, y, z, height, radius, material, tilt=0.0, yaw=0.0, seed=1):
    """Hexagonal tapered crystal with a pointed cap."""
    rng = random.Random(seed)
    profile = [(radius * 1.15, 0), (radius, height * 0.55),
               (radius * 0.72, height * 0.82), (0.001, height)]
    obj = lathe(name, profile, material, x, y, z, segments=6,
                rx=tilt, ry=yaw, uv_scale=1.2)
    for p in obj.data.polygons:
        p.use_smooth = False
    return obj

def snow_cap(name, x, y, z, w, d, material, h=0.14, seed=1, ry=0.0):
    obj = blob(name, x, y, z, w / 2, h, d / 2, material, seed=seed,
               detail=1 if w * d < 1.6 else 2, rough=0.16, flat_bottom=True)
    obj.rotation_euler = to_blender_rot(0, ry, 0)
    return obj

def icicles(prefix, x0, z0, x1, z1, y, n, material, seed=1):
    rng = random.Random(seed)
    for i in range(n):
        t = i / max(1, n - 1)
        length = 0.2 + rng.random() * 0.36
        cyl(f"{prefix}_{i}", x0 + (x1 - x0) * t + (rng.random() - 0.5) * 0.14,
            y - length / 2, z0 + (z1 - z0) * t + (rng.random() - 0.5) * 0.14,
            0.004, length, material, r2=0.03, verts=7, uv_scale=1.6)

# ---------------------------------------------------------------- UV + export
def apply_uvs(obj):
    mode = obj.get("uv_mode", "box")
    if mode == "keep" and obj.data.uv_layers:
        return  # authored UVs (e.g. Sleeper body cylindrical wrap)
    scale = obj.get("uv_scale", 0.55)
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv = mesh.uv_layers.active.data
    # world-space coords so texel density is consistent across parts
    mat_world = obj.matrix_world
    dims = obj.dimensions
    cyl_axis = max(range(3), key=lambda i: dims[i])
    for poly in mesh.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            v = mat_world @ mesh.vertices[mesh.loops[li].vertex_index].co
            if mode == "cyl":
                # wrap around the part's longest local axis (tank shell
                # lies along X, barrels stand along Z)
                lv = mesh.vertices[mesh.loops[li].vertex_index].co
                if cyl_axis == 0:
                    u = math.atan2(lv.z, lv.y) / math.tau
                    uv[li].uv = (lv.x * scale, u * 3.0)
                elif cyl_axis == 1:
                    u = math.atan2(lv.z, lv.x) / math.tau
                    uv[li].uv = (lv.y * scale, u * 3.0)
                else:
                    u = math.atan2(lv.y, lv.x) / math.tau
                    uv[li].uv = (u * 3.0, lv.z * scale + 0.5)
            elif axis == 0:
                uv[li].uv = (v.y * scale, v.z * scale)
            elif axis == 1:
                uv[li].uv = (v.x * scale, v.z * scale)
            else:
                uv[li].uv = (v.x * scale, v.y * scale)

def tri_count(objects):
    total = 0
    for obj in objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        total += len(mesh.loop_triangles)
    return total

def finalize(name, out_dir, budget, keep_separate=()):
    """Apply modifiers/transforms, UV, merge by material (except
    keep_separate node names), export embedded glTF, report tris."""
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
    # merge by material
    groups = {}
    for obj in objects:
        if obj.name in keep_separate:
            continue
        key = obj.data.materials[0].name if obj.data.materials else "none"
        groups.setdefault(key, []).append(obj)
    for key, objs in groups.items():
        if len(objs) < 2:
            objs[0].name = f"{name}_{key}"
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        bpy.context.object.name = f"{name}_{key}"
    remaining = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    tris = tri_count(remaining)
    path = os.path.join(out_dir, name + ".gltf")
    bpy.ops.object.select_all(action="SELECT")
    export_embedded(path)
    size_kb = os.path.getsize(path) // 1024
    flag = "OVER BUDGET" if tris > budget else "ok"
    print(f"ASSET {name}: {tris} tris, {len(remaining)} meshes, "
          f"{size_kb} KB, budget {budget} [{flag}]")
    return {"name": name, "tris": tris, "meshes": len(remaining),
            "kb": size_kb, "budget": budget}

def export_embedded(path):
    """Blender 4.2 dropped GLTF_EMBEDDED; export separate then inline
    the buffer and images as data URIs (same single-file text glTF
    the R27 Blender tools ship as)."""
    import base64, json, tempfile, shutil
    tmp = tempfile.mkdtemp()
    tmp_path = os.path.join(tmp, "asset.gltf")
    bpy.ops.export_scene.gltf(
        filepath=tmp_path, export_format="GLTF_SEPARATE",
        export_apply=True, export_yup=True,
        export_image_format="JPEG", export_image_quality=82)
    with open(tmp_path) as f:
        doc = json.load(f)
    for section, mime in (("buffers", "application/octet-stream"),
                          ("images", "image/jpeg")):
        for item in doc.get(section, []):
            uri = item.get("uri", "")
            if uri and not uri.startswith("data:"):
                with open(os.path.join(tmp, uri), "rb") as f:
                    data = base64.b64encode(f.read()).decode()
                item["uri"] = f"data:{mime};base64,{data}"
    with open(path, "w") as f:
        json.dump(doc, f, separators=(",", ":"))
    shutil.rmtree(tmp)

def reset():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras,
                  bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)
