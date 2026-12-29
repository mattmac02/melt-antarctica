# Drift Catcher Melters: base unit + drift-fence wing + Tier 2-5
# add-on layers, local coords matching scene.ts (front faces +z).
# Label, burner glow, pips, plumes and pile sizing stay in scene.ts.
import math
from lib import *

P = palette()
POLISHED = mat("melter_polished", 0xe86a1c, 0.38, 0.18, "metal", 81)

def melter_base():
    reset()
    # skid frame
    for sx in [-0.6, 0.6]:
        box("skid", sx, 0.09, 0, 0.16, 0.18, 1.5, P["dark"], bevel=0.02)
        box("skid_tip", sx, 0.14, 0.84, 0.16, 0.16, 0.36, P["dark"], rx=-0.48, bevel=0.02)
        box("skid_tip", sx, 0.13, -0.82, 0.16, 0.16, 0.3, P["dark"], rx=0.42, bevel=0.02)
    for cz in [-0.55, 0.55]:
        box("crossmember", 0, 0.2, cz, 1.36, 0.1, 0.14, P["dark"], bevel=0.015)
    torus("tow_eye", 0, 0.2, 0.98, 0.07, 0.02, P["steel"], rx=math.pi / 2)
    # burner housing: orange panels, corner trim, top rim, lifting eyes
    box("plinth", 0, 0.3, 0, 1.5, 0.14, 1.14, P["dark"], bevel=0.02)
    box("housing", 0, 0.83, 0, 1.56, 0.92, 1.08, P["orange"], bevel=0.045, uv_scale=0.75)
    for cx in [-0.76, 0.76]:
        for cz in [-0.52, 0.52]:
            box("corner_trim", cx, 0.83, cz, 0.07, 0.92, 0.07, P["dark"], bevel=0.015)
    box("rim_f", 0, 1.3, 0.54, 1.62, 0.06, 0.08, P["dark"], bevel=0.012)
    box("rim_b", 0, 1.3, -0.54, 1.62, 0.06, 0.08, P["dark"], bevel=0.012)
    box("rim_l", -0.79, 1.3, 0, 0.08, 0.06, 1.14, P["dark"], bevel=0.012)
    box("rim_r", 0.79, 1.3, 0, 0.08, 0.06, 1.14, P["dark"], bevel=0.012)
    for lx in [-0.7, 0.7]:
        for lz in [-0.45, 0.45]:
            torus("lift_eye", lx, 1.34, lz, 0.05, 0.014, P["steel"], rx=math.pi / 2)
    for i in range(5):
        box("louvre", 0.15, 0.62 + i * 0.13, -0.55, 0.7, 0.045, 0.03,
            P["dark"], rx=0.5, bevel=0.008)
    # burner door: frame, grate bars over the glow plane, hinges, wheel
    box("door", -0.38, 0.8, 0.56, 0.62, 0.62, 0.07, P["dark"], bevel=0.03)
    for i in range(5):
        box("grate_v", -0.56 + i * 0.09, 0.8, 0.615, 0.035, 0.48, 0.03,
            P["dark"], bevel=0.008)
    for gy in [0.66, 0.94]:
        box("grate_h", -0.38, gy, 0.615, 0.48, 0.035, 0.03, P["dark"], bevel=0.008)
    for hy in [0.58, 1.02]:
        cyl("hinge", -0.71, hy, 0.58, 0.028, 0.12, P["steel"], verts=9)
    torus("hand_wheel", -0.02, 0.52, 0.63, 0.09, 0.018, P["red"], rx=math.pi / 2)
    box("wheel_spoke", -0.02, 0.52, 0.63, 0.17, 0.028, 0.028, P["red"], bevel=0.008)
    box("wheel_spoke", -0.02, 0.52, 0.63, 0.028, 0.17, 0.028, P["red"], bevel=0.008)
    cyl("wheel_stem", -0.02, 0.52, 0.58, 0.03, 0.09, P["steel"], rx=math.pi / 2, verts=9)
    # control panel: housing, face plate, gauge, buttons, beacon base
    box("control_box", 0.47, 0.88, 0.57, 0.44, 0.58, 0.09, P["blue"], bevel=0.03)
    box("control_face", 0.47, 0.88, 0.62, 0.38, 0.52, 0.015, P["cream_plain"], bevel=0.008)
    torus("gauge_rim", 0.47, 0.965, 0.635, 0.085, 0.016, P["steel"], rx=math.pi / 2)
    cyl("gauge_face", 0.47, 0.965, 0.63, 0.078, 0.012, P["paper"],
        rx=math.pi / 2, verts=18)
    box("gauge_needle", 0.485, 0.98, 0.64, 0.012, 0.07, 0.01, P["dark"],
        rz=-0.8, bevel=0.003)
    cyl("stop_btn", 0.54, 0.72, 0.635, 0.028, 0.035, P["beacon"],
        rx=math.pi / 2, verts=12)
    cyl("beacon_base", 0.68, 1.33, 0.45, 0.05, 0.05, P["dark"], r2=0.045, verts=12)
    # open hopper: tapered bin walls, rim, grate, stiffeners, scoop lips
    # front/back/side walls as angled panels (open top, snow pile inside)
    box("hopper_f", 0.12, 1.58, 0.3, 1.34, 0.62, 0.04, P["orange"], rx=0.18, bevel=0.012)
    box("hopper_b", 0.12, 1.58, -0.46, 1.34, 0.62, 0.04, P["orange"], rx=-0.18, bevel=0.012)
    box("hopper_l", -0.5, 1.58, -0.08, 0.04, 0.62, 0.82, P["orange"], rz=0.18, bevel=0.012)
    box("hopper_r", 0.74, 1.58, -0.08, 0.04, 0.62, 0.82, P["orange"], rz=-0.18, bevel=0.012)
    box("hopper_floor", 0.12, 1.34, -0.08, 1.1, 0.05, 0.68, P["dark"], bevel=0.01)
    box("rim_f", 0.12, 1.87, 0.37, 1.42, 0.06, 0.09, P["dark"], bevel=0.012)
    box("rim_b", 0.12, 1.87, -0.53, 1.42, 0.06, 0.09, P["dark"], bevel=0.012)
    box("rim_l", -0.57, 1.87, -0.08, 0.09, 0.06, 0.96, P["dark"], bevel=0.012)
    box("rim_r", 0.81, 1.87, -0.08, 0.09, 0.06, 0.96, P["dark"], bevel=0.012)
    for i in range(6):
        box("hopper_grate", -0.43 + i * 0.22, 1.8, -0.08, 0.04, 0.035, 0.82,
            P["dark"], bevel=0.008)
    for fx in [-0.3, 0.12, 0.54]:
        box("stiffener", fx, 1.58, 0.34, 0.05, 0.52, 0.04, P["dark"], rx=0.18, bevel=0.008)
    box("scoop_b", 0.12, 2.0, -0.62, 1.42, 0.34, 0.035, P["orange"], rx=-0.5, bevel=0.01)
    box("scoop_l", -0.66, 2.0, -0.08, 0.035, 0.34, 0.96, P["orange"], rz=0.5, bevel=0.01)
    snow_cap("scoop_snow", 0.12, 2.16, -0.72, 1.35, 0.28, P["snow"], h=0.11, seed=201)
    snow_cap("scoop_snow2", -0.78, 2.16, -0.08, 0.28, 0.9, P["snow"], h=0.11, seed=202)
    # scoop chute from wing foot + support struts
    box("chute", -0.55, 1.62, -0.42, 0.85, 0.03, 0.8, P["orange"],
        rx=0.1, ry=0.5, rz=-0.42, bevel=0.01)
    snow_cap("chute_snow", -0.58, 1.68, -0.46, 0.7, 0.55, P["snow"], h=0.14,
             seed=203, ry=0.5)
    tube("strut", [(-1.0, 2.2, -0.45), (-0.85, 1.2, -0.55), (-0.62, 0.22, -0.6)],
         0.03, P["dark"])
    tube("strut", [(-0.15, 2.3, -1.15), (-0.18, 1.2, -0.95), (-0.2, 0.22, -0.66)],
         0.03, P["dark"])
    # auger trough + screw + drive motor
    box("trough", 0.12, 1.33, 0.5, 1.24, 0.05, 0.24, P["dark"], bevel=0.01)
    box("trough_lip", 0.12, 1.42, 0.61, 1.24, 0.16, 0.035, P["dark"], bevel=0.01)
    for ex in [-0.52, 0.76]:
        box("trough_end", ex, 1.43, 0.5, 0.04, 0.2, 0.26, P["dark"], bevel=0.01)
    cyl("auger_shaft", 0.12, 1.44, 0.5, 0.032, 1.12, P["steel"], rz=math.pi / 2, verts=10)
    helix = []
    for i in range(73):
        t = i / 72
        a = t * math.tau * 6
        helix.append((-0.38 + t, 1.44 + math.cos(a) * 0.072, 0.5 + math.sin(a) * 0.072))
    tube("auger_flight", helix, 0.02, P["steel"], bevel_res=1, res=1)
    box("motor", 0.92, 1.44, 0.5, 0.24, 0.26, 0.28, P["blue"], bevel=0.04)
    cyl("motor_cowl", 0.92, 1.44, 0.66, 0.07, 0.06, P["dark"], rx=math.pi / 2, verts=12)
    snow_cap("trough_snow", 0.12, 1.38, 0.5, 1.05, 0.2, P["snow"], h=0.11, seed=204)
    # exhaust stack
    cyl("stack_flange", -0.66, 1.33, -0.4, 0.16, 0.07, P["dark"], r2=0.14, verts=14)
    cyl("stack", -0.66, 1.86, -0.4, 0.09, 1.06, P["dark"], r2=0.085, verts=14)
    for by in [1.58, 2.1]:
        torus("stack_band", -0.66, by, -0.4, 0.09, 0.018, P["steel"])
    cyl("rain_cap", -0.66, 2.56, -0.4, 0.17, 0.13, P["dark"], r2=0.02, verts=14)
    for i in range(3):
        a = i / 3 * math.tau
        box("cap_leg", -0.66 + math.cos(a) * 0.1, 2.44, -0.4 + math.sin(a) * 0.1,
            0.02, 0.14, 0.02, P["steel"], bevel=0.005)
    # rear fuel tank + straps + filler + line
    cyl("fuel_tank", 0, 0.52, -0.78, 0.27, 1.15, P["blue"], rz=math.pi / 2, verts=20)
    for ex in [-0.58, 0.58]:
        torus("tank_end", ex, 0.52, -0.78, 0.27, 0.02, P["steel"], rz=math.pi / 2)
    for sx in [-0.35, 0.35]:
        torus("tank_strap", sx, 0.52, -0.78, 0.285, 0.022, P["dark"], rz=math.pi / 2)
        box("tank_saddle", sx, 0.2, -0.78, 0.12, 0.3, 0.3, P["dark"], bevel=0.02)
    cyl("filler", 0.35, 0.83, -0.78, 0.07, 0.09, P["steel"], r2=0.06, verts=12)
    tube("fuel_line", [(-0.4, 0.42, -0.62), (-0.44, 0.5, -0.52), (-0.42, 0.62, -0.46)],
         0.028, P["rubber"])
    snow_cap("fuel_snow", 0, 0.8, -0.78, 0.95, 0.42, P["snow"], h=0.13, seed=205)
    # discharge valve + hose + manifold segment
    cyl("outlet", -0.58, 0.42, 0.58, 0.07, 0.16, P["steel"], rx=math.pi / 2, verts=12)
    torus("outlet_wheel", -0.58, 0.58, 0.56, 0.065, 0.016, P["red"], rx=math.pi / 2)
    cyl("outlet_stem", -0.58, 0.5, 0.56, 0.02, 0.12, P["steel"], verts=8)
    tube("discharge_hose", [(-0.58, 0.42, 0.64), (-0.74, 0.2, 0.88),
                            (-0.98, 0.1, 0.5), (-1.04, 0.13, -0.25),
                            (-0.94, 0.17, -1.05), (-0.88, 0.17, -1.18)],
         0.055, P["rubber"])
    torus("hose_clamp", -0.6, 0.4, 0.66, 0.062, 0.018, P["steel"], rx=0.4)
    cyl("manifold", 0, 0.17, -1.18, 0.075, 2.1, P["blue"], rz=math.pi / 2, verts=12)
    for bx in [-0.7, 0, 0.7]:
        torus("manifold_clamp", bx, 0.17, -1.18, 0.082, 0.016, P["steel"], rz=math.pi / 2)
    cyl("manifold_cap", -1.06, 0.17, -1.18, 0.082, 0.04, P["steel"], rz=math.pi / 2, verts=12)
    for sx in [-0.8, 0.8]:
        box("manifold_sleeper", sx, 0.045, -1.18, 0.24, 0.09, 0.3, P["dark"], bevel=0.015)
    # snow dressing + icicles
    snow_cap("housing_snow", 0, 1.32, 0.4, 1.35, 0.3, P["snow"], h=0.12, seed=206)
    snow_cap("base_drift", 0, 0.0, 0.78, 1.7, 0.6, P["snow"], h=0.22, seed=207)
    snow_cap("side_drift", -0.95, 0.0, 0.1, 0.55, 1.3, P["snow"], h=0.24, seed=208)
    snow_cap("side_drift2", 0.95, 0.0, -0.3, 0.5, 1.1, P["snow"], h=0.2, seed=209)
    icicles("melter_ic", -0.55, 0.57, 0.53, 0.57, 1.26, 5, P["ice"], seed=210)
    return finalize("melter_base", OUT, 12000)

def melter_wing():
    reset()
    # slatted drift fence; placed at (-0.55,0,-0.8) ry=0.72+PI in scene.ts
    for i in range(6):
        box("slat", 0, 1.42 + i * 0.22, 0, 1.45, 0.14, 0.035, P["orange"],
            rx=-0.16, bevel=0.01)
    for px in [-0.65, 0, 0.65]:
        box("post", px, 1.85, -0.06, 0.07, 1.75, 0.07, P["dark"], bevel=0.012)
        box("post_foot", px, 0.95, -0.06, 0.16, 0.1, 0.3, P["dark"], bevel=0.015)
    box("top_rail", 0, 2.62, -0.04, 1.5, 0.07, 0.06, P["dark"], bevel=0.012)
    snow_cap("wing_snow", 0, 2.68, -0.1, 1.45, 0.34, P["snow"], h=0.14, seed=211)
    snow_cap("wing_drift", 0, 0.02, 0.34, 1.55, 0.8, P["snow"], h=0.36, seed=212)
    return finalize("melter_wing", OUT, 1600)

def melter_t2():
    reset()
    box("scoop_b", 0.05, 2.18, -0.72, 1.72, 0.52, 0.04, P["orange"], rx=-0.55, bevel=0.012)
    box("scoop_l", -0.82, 2.18, -0.08, 0.04, 0.52, 1.18, P["orange"], rz=0.55, bevel=0.012)
    box("scoop_r", 0.92, 2.1, -0.08, 0.04, 0.46, 1.06, P["orange"], rz=-0.45, bevel=0.012)
    box("scoop_trim_b", 0.05, 2.42, -0.87, 1.76, 0.07, 0.07, P["cream_plain"],
        rx=-0.55, bevel=0.015)
    box("scoop_trim_l", -0.97, 2.42, -0.08, 0.07, 0.07, 1.22, P["cream_plain"],
        rz=0.55, bevel=0.015)
    box("scoop_trim_r", 1.03, 2.3, -0.08, 0.07, 0.07, 1.1, P["cream_plain"],
        rz=-0.45, bevel=0.015)
    snow_cap("t2_snow", 0.05, 2.48, -0.9, 1.6, 0.3, P["snow"], h=0.12, seed=221)
    for cx in [-0.8, 0.8]:
        for cz in [-0.55, 0.55]:
            box("frame_post", cx, 0.86, cz, 0.1, 1.08, 0.1, P["dark"], bevel=0.018)
        for ry in [0.4, 1.28]:
            box("frame_rail", cx, ry, 0, 0.07, 0.07, 1.24, P["steel"], bevel=0.012)
        tube("frame_diag", [(cx, 0.42, -0.55), (cx, 0.86, 0), (cx, 1.26, 0.55)],
             0.028, P["dark"])
    box("frame_front", 0, 0.36, 0.6, 1.74, 0.07, 0.07, P["steel"], bevel=0.012)
    # second exhaust stack
    cyl("stack2_flange", 0.88, 1.32, -0.42, 0.13, 0.07, P["dark"], r2=0.11, verts=12)
    cyl("stack2", 0.88, 1.85, -0.42, 0.075, 1.0, P["dark"], r2=0.07, verts=12)
    for by in [1.58, 2.08]:
        torus("stack2_band", 0.88, by, -0.42, 0.075, 0.016, P["steel"])
    cyl("stack2_cap", 0.88, 2.46, -0.42, 0.14, 0.12, P["dark"], r2=0.02, verts=12)
    tube("stack2_pipe", [(0.88, 1.7, -0.42), (0.8, 1.45, -0.42), (0.78, 1.3, -0.42)],
         0.024, P["dark"])
    # bigger burner door frame
    box("door_frame", -0.38, 0.8, 0.585, 0.74, 0.74, 0.05, P["dark"], bevel=0.03)
    torus("door_ring", -0.38, 0.8, 0.62, 0.3, 0.025, P["steel"], rx=math.pi / 2)
    for i in range(5):
        box("grate_v", -0.6 + i * 0.11, 0.8, 0.635, 0.035, 0.56, 0.03,
            P["dark"], bevel=0.008)
    for gy in [0.62, 0.98]:
        box("grate_h", -0.38, gy, 0.635, 0.56, 0.035, 0.03, P["dark"], bevel=0.008)
    return finalize("melter_t2", OUT, 5000)

def melter_t3():
    reset()
    for cx in [-0.83, 0.83]:
        box("insul_side", cx, 0.85, 0, 0.09, 0.98, 1.16, P["cream"], bevel=0.03, uv_scale=0.8)
    box("insul_top", 0, 1.36, 0, 1.78, 0.15, 1.22, P["cream"], bevel=0.04, uv_scale=0.8)
    box("fascia", 0, 1.36, 0.62, 1.8, 0.07, 0.06, POLISHED, bevel=0.012)
    for cx in [-0.8, 0.8]:
        box("front_post", cx, 0.85, 0.57, 0.15, 0.98, 0.08, P["cream"], bevel=0.02)
    box("skirt", 0, 0.36, 0.58, 1.72, 0.12, 0.07, POLISHED, bevel=0.015)
    # twin stack shrouds + extensions
    cyl("shroud_l", -0.66, 2.02, -0.4, 0.14, 0.78, P["dark"], r2=0.13, verts=14)
    torus("shroud_l_band", -0.66, 2.28, -0.4, 0.135, 0.022, POLISHED)
    cyl("stack_l_ext", -0.66, 2.58, -0.4, 0.08, 0.42, P["dark"], r2=0.075, verts=12)
    cyl("stack_l_cap", -0.66, 2.88, -0.4, 0.16, 0.13, P["dark"], r2=0.02, verts=12)
    cyl("shroud_r", 0.88, 2.0, -0.42, 0.125, 0.7, P["dark"], r2=0.115, verts=14)
    torus("shroud_r_band", 0.88, 2.24, -0.42, 0.12, 0.02, POLISHED)
    cyl("stack_r_ext", 0.88, 2.5, -0.42, 0.072, 0.38, P["dark"], r2=0.068, verts=12)
    cyl("stack_r_cap", 0.88, 2.78, -0.42, 0.145, 0.12, P["dark"], r2=0.02, verts=12)
    # auger housing + motor cover + sight glass
    box("auger_housing", 0.12, 1.54, 0.5, 1.36, 0.26, 0.36, P["cream"], bevel=0.05)
    box("auger_trim", 0.12, 1.69, 0.5, 1.38, 0.06, 0.38, POLISHED, bevel=0.015)
    box("sight_glass", 0.12, 1.54, 0.69, 0.78, 0.1, 0.03, P["glass_dark"], bevel=0.01)
    box("motor_cover", 0.94, 1.5, 0.5, 0.36, 0.42, 0.44, POLISHED, bevel=0.05)
    for i in range(3):
        box("motor_vent", 0.94, 1.4 + i * 0.1, 0.73, 0.22, 0.035, 0.03,
            P["dark"], bevel=0.008)
    # hopper rim cap + gauge cluster + work lights
    box("rim_cap_f", 0.12, 1.93, 0.4, 1.5, 0.09, 0.1, P["cream"], bevel=0.02)
    box("rim_cap_b", 0.12, 1.93, -0.56, 1.5, 0.09, 0.1, P["cream"], bevel=0.02)
    box("rim_cap_l", -0.6, 1.93, -0.08, 0.1, 0.09, 1.04, P["cream"], bevel=0.02)
    box("rim_cap_r", 0.84, 1.93, -0.08, 0.1, 0.09, 1.04, P["cream"], bevel=0.02)
    box("gauge_cluster", 0.47, 1.2, 0.6, 0.54, 0.24, 0.05, P["dark"], bevel=0.02)
    for gx in [0.32, 0.47, 0.62]:
        cyl("gauge", gx, 1.2, 0.635, 0.045, 0.02, P["paper"], rx=math.pi / 2, verts=14)
        torus("gauge_rim", gx, 1.2, 0.64, 0.055, 0.012, P["steel"], rx=math.pi / 2)
        box("gauge_needle", gx + 0.012, 1.21, 0.645, 0.01, 0.04, 0.01,
            P["dark"], rz=-0.7, bevel=0.003)
    box("light_bar", 0.12, 1.82, 0.58, 0.92, 0.1, 0.09, P["dark"], bevel=0.02)
    for lx in [-0.18, 0.12, 0.42]:
        cyl("light_can", lx, 1.82, 0.64, 0.07, 0.09, P["dark"],
            rx=math.pi / 2, r2=0.065, verts=12)
    for sx in [-0.3, 0.54]:
        tube("light_cable", [(sx, 1.8, 0.55), (sx, 1.62, 0.5), (sx, 1.5, 0.46)],
             0.022, P["dark"])
    return finalize("melter_t3", OUT, 5000)

def melter_t4():
    reset()
    # flagship capture wings
    box("wing_b", -0.18, 2.62, -0.94, 1.92, 0.88, 0.05, POLISHED,
        rx=-0.42, ry=0.16, bevel=0.015)
    box("wing_b_trim", -0.18, 3.02, -1.12, 1.96, 0.09, 0.08, P["cream_plain"],
        rx=-0.42, ry=0.16, bevel=0.015)
    for i in range(3):
        box("wing_slat", -0.18, 2.38 + i * 0.24, -0.84 - i * 0.1,
            1.8, 0.06, 0.03, P["dark"], rx=-0.42, ry=0.16, bevel=0.01)
    snow_cap("wing_snow", -0.18, 3.1, -1.14, 1.8, 0.32, P["snow"], h=0.13,
             seed=231, ry=0.16)
    box("wing_l", -0.88, 2.52, -0.22, 0.05, 0.82, 1.42, POLISHED, rz=0.36, bevel=0.015)
    box("wing_l_trim", -1.0, 2.9, -0.22, 0.08, 0.09, 1.46, P["cream_plain"],
        rz=0.36, bevel=0.015)
    box("wing_r", 0.9, 2.44, -0.2, 0.05, 0.74, 1.28, POLISHED, rz=-0.36, bevel=0.015)
    box("wing_r_trim", 1.02, 2.78, -0.2, 0.08, 0.09, 1.32, P["cream_plain"],
        rz=-0.36, bevel=0.015)
    # enclosed canopy over hopper
    box("canopy", 0.08, 2.12, -0.08, 1.78, 0.18, 1.3, P["cream"], bevel=0.05, uv_scale=0.8)
    box("canopy_fascia", 0.08, 2.04, 0.58, 1.82, 0.18, 0.08, POLISHED, bevel=0.02)
    for cx in [-0.9, 0.9]:
        box("canopy_side", cx, 1.82, -0.08, 0.09, 0.58, 1.2, P["cream"], bevel=0.025)
    box("canopy_back", 0.08, 1.86, -0.66, 1.7, 0.5, 0.06, POLISHED, bevel=0.015)
    snow_cap("canopy_snow", 0.08, 2.24, -0.2, 1.55, 0.7, P["snow"], h=0.12, seed=232)
    # glowing core window frame (core disc stays a live mesh)
    cyl("core_frame", -0.38, 0.82, 0.63, 0.36, 0.07, P["dark"],
        rx=math.pi / 2, verts=26)
    torus("core_ring", -0.38, 0.82, 0.68, 0.32, 0.035, P["steel"], rx=math.pi / 2)
    box("core_bar_v", -0.38, 0.82, 0.7, 0.05, 0.58, 0.03, P["dark"], bevel=0.01)
    box("core_bar_h", -0.38, 0.82, 0.7, 0.58, 0.05, 0.03, P["dark"], bevel=0.01)
    for cx in [-0.82, 0.82]:
        box("front_post", cx, 0.86, 0.6, 0.18, 1.0, 0.09, P["cream"], bevel=0.025)
    box("front_skirt", 0, 0.34, 0.6, 1.78, 0.1, 0.08, POLISHED, bevel=0.015)
    cyl("beacon_base", 0.68, 2.22, 0.38, 0.08, 0.06, P["steel"], r2=0.07, verts=12)
    cyl("beacon_mast", 0.68, 2.48, 0.38, 0.025, 0.58, P["dark"], verts=9)
    return finalize("melter_t4", OUT, 5000)

def melter_t5():
    reset()
    for cx in [-0.55, 0.55]:
        box("crown_fin", cx, 3.05, -0.55, 0.06, 0.62, 0.9, POLISHED,
            rz=0.28 if cx < 0 else -0.28, bevel=0.015)
        box("crown_trim", cx + (-0.09 if cx < 0 else 0.09), 3.34, -0.55,
            0.08, 0.09, 0.94, P["cream_plain"],
            rz=0.28 if cx < 0 else -0.28, bevel=0.015)
    box("crown_back", 0, 3.12, -1.05, 0.9, 0.5, 0.06, POLISHED, rx=-0.35, bevel=0.015)
    cyl("antenna", -0.68, 2.85, 0.38, 0.018, 0.8, P["dark"], verts=8)
    cyl("antenna_tip", -0.68, 3.28, 0.38, 0.035, 0.07, P["cyan_glow"], verts=10)
    cyl("stack_l_crown", -0.66, 3.02, -0.4, 0.13, 0.14, POLISHED, r2=0.03, verts=14)
    cyl("stack_r_crown", 0.88, 2.92, -0.42, 0.12, 0.13, POLISHED, r2=0.03, verts=14)
    for cx in [-0.93, 0.93]:
        box("side_rail", cx, 0.86, 0, 0.05, 0.08, 1.24, P["steel"], bevel=0.012)
    # overdrive glow strips on canopy fascia + housing skirt
    box("glow_strip", 0.08, 2.04, 0.63, 1.6, 0.045, 0.02, P["cyan_glow"], bevel=0.008)
    box("glow_strip2", 0, 0.34, 0.65, 1.6, 0.04, 0.02, P["cyan_glow"], bevel=0.008)
    return finalize("melter_t5", OUT, 3000)
