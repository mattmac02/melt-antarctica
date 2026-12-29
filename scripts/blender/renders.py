# Preview renders of the exported Blender assets (Eevee, sunset-ish
# studio light on snow). Imports the .gltf files back, so a render
# also proves the exports load. Usage:
# blender -b --python scripts/blender/renders.py -- <modelsDir> <outDir> [name ...]
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
models = os.path.abspath(argv[0])
out_dir = os.path.abspath(argv[1])
wanted = set(argv[2:])
os.makedirs(out_dir, exist_ok=True)

def reset():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

def setup_scene(dark=False):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = True
    scene.cycles.device = "CPU"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 640
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("W")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.05, 0.09, 0.16, 1) if dark else (0.45, 0.58, 0.78, 1)
    bg.inputs[1].default_value = 0.55 if dark else 0.85
    # sun
    sun_data = bpy.data.lights.new("sun", "SUN")
    sun_data.energy = 2.2 if dark else 3.4
    sun_data.color = (1.0, 0.72, 0.5)
    sun_data.angle = 0.12
    sun = bpy.data.objects.new("sun", sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(58), math.radians(18), math.radians(-125))
    # warm fill from camera side
    fill_data = bpy.data.lights.new("fill", "SUN")
    fill_data.energy = 0.55
    fill_data.color = (0.75, 0.85, 1.0)
    fill = bpy.data.objects.new("fill", fill_data)
    bpy.context.collection.objects.link(fill)
    fill.rotation_euler = (math.radians(70), 0, math.radians(35))
    # snow ground
    bpy.ops.mesh.primitive_plane_add(size=90, location=(0, 0, -0.01))
    ground = bpy.context.object
    mat = bpy.data.materials.new("snow_ground")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.82, 0.89, 0.96, 1) if not dark else (0.16, 0.24, 0.34, 1)
    bsdf.inputs["Roughness"].default_value = 0.9
    ground.data.materials.append(mat)
    return scene

def load(name, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
    """loc/rot in game coords (x east, y up, z south)."""
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(models, name + ".gltf"))
    objs = [o for o in bpy.context.scene.objects if o not in before]
    for o in objs:
        if o.parent is None:
            o.location = (o.location.x + loc[0], o.location.y - loc[2],
                          o.location.z + loc[1])
            o.rotation_euler.z += -rot_z
            o.scale = (scale, scale, scale)
    return objs

def frame_and_render(scene, name, cam_dir, target=None, dist_scale=1.55,
                     fov=42):
    # bounds of everything except ground
    mins = Vector((1e9, 1e9, 1e9)); maxs = Vector((-1e9, -1e9, -1e9))
    for o in scene.objects:
        if o.type != "MESH" or o.name.startswith("Plane"):
            continue
        for corner in o.bound_box:
            w = o.matrix_world @ Vector(corner)
            mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
    centre = target if target is not None else (mins + maxs) / 2
    size = (maxs - mins).length
    dist = size * dist_scale
    direction = Vector(cam_dir).normalized()
    cam_data = bpy.data.cameras.new("cam")
    cam_data.angle = math.radians(fov)
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = centre + direction * dist
    look = (centre - cam.location).normalized()
    cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = os.path.join(out_dir, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDER", name, scene.render.filepath)

def render_module():
    reset(); scene = setup_scene()
    load("station_module")
    # world-coord model: centre near (-11, 2.5, 0.5) game
    frame_and_render(scene, "module", (0.75, -0.85, 0.38),
                     target=Vector((-11.2, -0.4, 2.4)), dist_scale=1.25)

def render_tank_terminal():
    reset(); scene = setup_scene()
    load("water_tank", loc=(-1.2, 0, 0), scale=1.15)
    load("terminal", loc=(3.4, 0, 1.6), rot_z=-0.9)
    load("work_light", loc=(2.6, 0, -2.2), rot_z=2.6)
    frame_and_render(scene, "tank-terminal", (0.55, -1, 0.42), dist_scale=1.35)

def render_melters():
    reset(); scene = setup_scene()
    tiers = [[], ["melter_t2"], ["melter_t2", "melter_t3", "melter_t4"],
             ["melter_t2", "melter_t3", "melter_t4", "melter_t5"]]
    for i, layers in enumerate(tiers):
        x = -3.3 + i * 2.2
        load("melter_base", loc=(x, 0, 0))
        load("melter_wing", loc=(x - 0.55, 0, -0.8), rot_z=0.72 + math.pi)
        for layer in layers:
            load(layer, loc=(x, 0, 0))
    frame_and_render(scene, "melters-tiers-1-2-4-5", (0.35, -1, 0.4),
                     dist_scale=1.3)

def render_props():
    reset(); scene = setup_scene()
    load("crate_military", loc=(-2.6, 0, -0.6), rot_z=0.2)
    load("crate_military", loc=(-2.6, 0.53, -0.6), rot_z=0.25)
    load("crate_wood", loc=(-0.7, 0, 0.4), rot_z=-0.15)
    load("barrel_red", loc=(0.5, 0, -0.5))
    load("barrel_blue", loc=(1.35, 0, 0.15))
    load("generator", loc=(2.6, 0, -0.5), rot_z=0.5)
    load("jerrycan", loc=(-0.2, 0, 1.1), rot_z=0.6)
    load("propane_bottle", loc=(0.45, 0, 1.05))
    load("toolbox", loc=(1.25, 0, 1.0), rot_z=-0.4)
    load("container", loc=(2.35, 0, 0.75), rot_z=0.35)
    load("flag", loc=(-3.6, 0, 0.9))
    load("fence_post", loc=(-3.6, 0, -0.9))
    load("signpost", loc=(3.7, 0, 0.6), rot_z=-0.4)
    load("thermal_charge", loc=(1.9, 0.18, 1.35))
    frame_and_render(scene, "props", (0.3, -1, 0.5), dist_scale=1.25)

def render_cavern():
    reset(); scene = setup_scene(dark=True)
    # a timber frame bay built from the instanced parts
    def beam(x, y, z, sx, sy, sz, rz=0.0, rx=0.0):
        objs = load("timber_beam", loc=(x, y, z), rot_z=rz)
        for o in objs:
            if o.parent is None:
                o.scale = (sx, sz, sy)
                o.rotation_euler.x += rx
    for fx in [-1.8, 0, 1.8]:
        for side in [-1, 1]:
            beam(fx, 1.35, side * 1.35, 0.24, 2.7, 0.24)
            beam(fx, 0.09, side * 1.35, 0.52, 0.18, 0.52)
        beam(fx, 2.72, 0, 0.26, 0.28, 3.25)
        load("cavern_lamp", loc=(fx, 2.58, 0))
    for side in [-1, 1]:
        beam(0, 2.44, side * 1.35, 4.0, 0.18, 0.18)
        beam(0, 0.55, side * 1.35, 4.0, 0.13, 0.13)
    for i in range(11):
        objs = load("timber_plank", loc=(-1.7 + i * 0.34, 0.1, 0))
        for o in objs:
            if o.parent is None:
                o.scale = (0.3, 1.15, 0.07)
    load("crystal_cluster", loc=(-2.5, 0, -1.1), scale=1.7)
    load("crate_wood", loc=(2.5, 0, 1.0), rot_z=0.4)
    load("barrel_blue", loc=(3.2, 0, 0.2))
    load("plinth", loc=(0.9, 0.14, 0))
    # warm point light like the cavern glow
    lamp_data = bpy.data.lights.new("cavern", "POINT")
    lamp_data.energy = 60
    lamp_data.color = (1.0, 0.72, 0.45)
    lamp = bpy.data.objects.new("cavern", lamp_data)
    bpy.context.collection.objects.link(lamp)
    lamp.location = (0, 0, 2.2)
    frame_and_render(scene, "cavern-timber", (0.85, -1, 0.35), dist_scale=1.3)

def render_finds():
    reset(); scene = setup_scene(dark=True)
    # finds atlas nodes are at origin; spread the named groups
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(models, "finds_atlas.gltf"))
    objs = [o for o in scene.objects if o not in before]
    ids = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "f10",
           "f11", "f12", "logbook", "key", "compass", "sundisc", "beetle",
           "heartstone"]
    for o in objs:
        prefix = o.name.split("__")[0]
        if prefix not in ids:
            o.hide_render = True
            continue
        i = ids.index(prefix)
        col, row = i % 6, i // 6
        o.location.x += -2.6 + col * 1.05
        o.location.y += row * 1.15 - 1.1
        load_plinth = True
    for i in range(len(ids)):
        col, row = i % 6, i // 6
        load("plinth", loc=(-2.6 + col * 1.05, -0.02, 1.1 - row * 1.15))
    lamp_data = bpy.data.lights.new("finds", "POINT")
    lamp_data.energy = 80
    lamp_data.color = (1.0, 0.8, 0.6)
    lamp = bpy.data.objects.new("finds", lamp_data)
    bpy.context.collection.objects.link(lamp)
    lamp.location = (0, -2, 3.5)
    frame_and_render(scene, "finds-relics", (0.15, -1, 0.55), dist_scale=1.25)

def render_wildlife():
    reset(); scene = setup_scene()
    load("penguin", loc=(-1.5, 0, 0.3), rot_z=0.4)
    load("penguin", loc=(-0.6, 0, -0.2), rot_z=-0.3, scale=0.92)
    load("penguin", loc=(0.25, 0, 0.45), rot_z=0.9, scale=1.05)
    load("seal", loc=(2.3, 0.42, -0.4), rot_z=-0.7)
    load("skua", loc=(-0.4, 2.3, -1.6), rot_z=0.8)
    load("skua", loc=(1.8, 2.9, -2.4), rot_z=1.4, scale=0.9)
    frame_and_render(scene, "wildlife", (0.4, -1, 0.35), dist_scale=1.35)

def render_sleeper():
    reset(); scene = setup_scene(dark=True)
    load("sleeper", loc=(0, 0.1, 0), rot_z=0.5)
    load("statue_figure", loc=(-4.6, 0, 2.6), rot_z=0.7)
    load("dead_tree", loc=(4.8, 0, -2.8), rot_z=-0.5)
    load("iceplant", loc=(3.9, 0, 2.9), scale=1.4)
    lamp_data = bpy.data.lights.new("sleeper", "POINT")
    lamp_data.energy = 260
    lamp_data.color = (1.0, 0.7, 0.45)
    lamp = bpy.data.objects.new("sleeper", lamp_data)
    bpy.context.collection.objects.link(lamp)
    lamp.location = (2.5, -3.5, 3.2)
    frame_and_render(scene, "sleeper-deep", (0.65, -1, 0.42), dist_scale=1.3)

def render_tier_kit():
    reset(); scene = setup_scene()
    load("lamp_rack", loc=(-3.4, 0, 0.4), rot_z=0.3)
    load("geo_pipe", loc=(-1.7, 0, -0.4))
    load("volcano", loc=(2.6, 0, -2.2), scale=0.62)
    load("mirror_disc", loc=(-0.6, 3.6, -2.6), rot_z=0.4)
    load("star_orb", loc=(1.6, 3.4, 0.8))
    load("antenna_mast", loc=(-4.9, 0, -1.6))
    load("string_pole", loc=(4.6, 0, 1.2))
    load("bulb", loc=(4.6, 3.55, 0.2), scale=2.2)
    frame_and_render(scene, "tier-kit", (0.4, -1, 0.4), dist_scale=1.3)

RENDERS = {
    "module": render_module,
    "tank-terminal": render_tank_terminal,
    "melters": render_melters,
    "props": render_props,
    "cavern": render_cavern,
    "finds": render_finds,
    "wildlife": render_wildlife,
    "sleeper": render_sleeper,
    "tier-kit": render_tier_kit,
}
for name, fn in RENDERS.items():
    if wanted and name not in wanted:
        continue
    fn()
print("RENDERS DONE")
