# BUILD R31 preview renders: hero Sleeper assembled along its swim
# arc inside the cathedral chamber. Usage:
# blender -b --python scripts/blender/renders_sleeper.py -- <modelsDir> <outDir>
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
models, out_dir = os.path.abspath(argv[0]), os.path.abspath(argv[1])
os.makedirs(out_dir, exist_ok=True)

SEGMENTS = [("head", 3.4), ("neck", 2.6), ("body1", 3.0), ("body2", 3.0),
            ("body3", 3.0), ("rear", 2.6), ("tail", 2.4), ("fluke", 1.6)]
RADIUS, HEIGHT, HEAD_ANGLE = 11.8, 9.3, 2.45

def game_to_blender(x, y, z):
    return Vector((x, -z, y))

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=os.path.join(models, "sleeper_chamber.gltf"))
bpy.ops.import_scene.gltf(filepath=os.path.join(models, "sleeper_hero.gltf"))

# parent segment parts under empties posed along the swim arc
s = 0.0
for seg, length in SEGMENTS:
    centre_s = s + length / 2
    angle = HEAD_ANGLE - centre_s / RADIUS
    bob = math.sin(centre_s * 0.55) * 0.35
    empty = bpy.data.objects.new(f"rig_{seg}", None)
    bpy.context.collection.objects.link(empty)
    empty.location = game_to_blender(math.cos(angle) * RADIUS,
                                     HEIGHT + bob, math.sin(angle) * RADIUS)
    empty.rotation_euler = (0, 0, -angle)
    for obj in list(bpy.context.scene.objects):
        if obj.name.startswith(f"seg_{seg}__"):
            obj.parent = empty
    s += length

scene = bpy.context.scene
# PREVIEW_FAST=1 for quick iteration on shared CPU (EEVEE needs
# EGL, unavailable headless here); default Cycles quality for the
# shipped preview renders
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
if os.environ.get("PREVIEW_FAST"):
    scene.cycles.samples = 12
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
else:
    scene.cycles.samples = 36
    scene.cycles.use_denoising = True
scene.render.resolution_x = 960 if os.environ.get("PREVIEW_FAST") else 1280
scene.render.resolution_y = 600 if os.environ.get("PREVIEW_FAST") else 800
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.02, 0.05, 0.09, 1)
bg.inputs[1].default_value = 0.35

def light(name, loc, energy, color, radius=6.0):
    data = bpy.data.lights.new(name, "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = game_to_blender(*loc)

light("core", (0, 4.6, 0), 5200, (1.0, 0.55, 0.22))
light("gate", (-21.0, 4.2, 0), 900, (1.0, 0.72, 0.42))
light("cool", (8, 19, -8), 2600, (0.45, 0.68, 0.95))
light("head_fill", (-16, 10.5, 10), 900, (0.7, 0.85, 1.0))

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 26
cam = bpy.data.objects.new("cam", cam_data)
bpy.context.collection.objects.link(cam)
scene.camera = cam

def shot(name, loc, target, lens=26):
    only = os.environ.get("SHOT")
    if only and name not in only.split(","):
        return
    cam.location = game_to_blender(*loc)
    direction = game_to_blender(*target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = lens
    scene.render.filepath = os.path.join(out_dir, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("RENDER", name)

shot("sleeper-chamber-gate", (-20.5, 2.2, 0), (6, 7.0, 1.0), 24)
shot("sleeper-head-close", (-11.5, 7.6, 9.8), (-8.2, 9.4, 8.2), 30)
shot("sleeper-chamber-wide", (14.0, 12.5, -7.5), (-6, 6.0, 2), 22)
