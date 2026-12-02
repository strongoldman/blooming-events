"""Blooming Events flower: builds the red rose bloom in Blender (4.5+).

Run inside Blender:  exec(open(r"<repo>/design/blender/build_flower.py").read())
Re-running rebuilds everything from scratch (only objects in the "Flower" collection are removed).

Structure
- 6 outer petals = the six collections (Weddings, Birthdays, Engagements, Corporate, Styling, Destination)
- middle ring (6), inner ring (5), core (4 tightly curled petals)
- champagne-gold centre with stamens
Each petal has shape keys: Basis = open, "Bud" = closed and cupped. Tilt + Bud value are animated.
"""
import bpy, bmesh, math, random
from mathutils import Vector

COLLECTIONS = ["Weddings", "Birthdays", "Engagements", "Corporate", "Styling", "Destination"]
FPS = 24
BLOOM_END = 60          # bud -> open in 2.5 s
IDLE_END = 108          # seamless breathing loop 60..108


def srgb_to_lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


# ---------------------------------------------------------------- scene reset
def reset():
    col = bpy.data.collections.get("Flower")
    if col:
        for o in list(col.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        col = bpy.data.collections.new("Flower")
        bpy.context.scene.collection.children.link(col)
    for name in ("Cube",):
        o = bpy.data.objects.get(name)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    return col


# ---------------------------------------------------------------- petal mesh
def petal_point(u, v, L, W, cup, curl, bend, ruffle, roll=0.0):
    """u in [-1,1] across, v in [0,1] base->tip. Petal points +Y, faces +Z."""
    # outline: narrow claw at the base widening to a broad, rounded top (no points)
    if v < 0.55:
        width = W * (0.18 + 0.82 * math.sin(v / 0.55 * math.pi / 2) ** 0.9)
    else:
        width = W * math.sqrt(max(0.0, 1 - ((v - 0.55) / 0.45) ** 2.4))
    notch = 0.0
    x = u * width
    y = v * L
    # cup across the petal (edges lift), stronger towards the middle of the length
    z = cup * (u ** 2) * width * (0.4 + 0.6 * math.sin(math.pi * v))
    # longitudinal bend (petal bowl)
    z += bend * L * v ** 2
    # tip curls back outward/downward (the open-rose look)
    t = max(0.0, (v - 0.62) / 0.38)
    z -= curl * L * t ** 2.2 * (0.6 + 0.4 * abs(u))
    # side edges roll back outward near the top (real rose petals)
    z -= roll * L * max(0.0, abs(u) - 0.55) ** 2 * max(0.0, v - 0.35)
    # gentle edge ruffle
    z += ruffle * L * math.sin(u * 7.0 + v * 4.0) * (abs(u) ** 2) * v
    return Vector((x, y, z))


def make_petal(name, L, W, open_kw, bud_kw, res=(22, 30)):
    nu, nv = res
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = []
    for j in range(nv + 1):
        v = j / nv
        row = []
        for i in range(nu + 1):
            u = -1 + 2 * i / nu
            row.append(bm.verts.new(petal_point(u, v, L, W, **open_kw)))
        verts.append(row)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
            for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[uv_layer].uv = (a / nu, b / nv)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    # shape keys
    ob.shape_key_add(name="Basis", from_mix=False)
    bud = ob.shape_key_add(name="Bud", from_mix=False)
    k = 0
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            u = -1 + 2 * i / nu
            bud.data[k].co = petal_point(u, v, L, W, **bud_kw)
            k += 1
    for poly in me.polygons:
        poly.use_smooth = True
    sub = ob.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    sol = ob.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = 0.014 * L
    sol.offset = 0
    return ob


# ---------------------------------------------------------------- materials
def petal_material():
    m = bpy.data.materials.get("Petal") or bpy.data.materials.new("Petal")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    wave = nt.nodes.new("ShaderNodeTexWave")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    # base (deep garnet) -> rose red body -> lighter velvety tips
    r = ramp.color_ramp
    r.elements[0].position = 0.0
    r.elements[0].color = srgb_to_lin("#2E0309")
    r.elements[1].position = 1.0
    r.elements[1].color = srgb_to_lin("#A3142B")
    e = r.elements.new(0.22); e.color = srgb_to_lin("#5C0613")
    e = r.elements.new(0.58); e.color = srgb_to_lin("#8A0C20")
    # faint veins running along the petal
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 38.0
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 2.0
    mix.inputs["Factor"].default_value = 0.035
    links = nt.links
    links.new(tex.outputs["UV"], sep.inputs["Vector"])
    links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    links.new(tex.outputs["UV"], wave.inputs["Vector"])
    links.new(ramp.outputs["Color"], mix.inputs["A"])
    links.new(wave.outputs["Color"], mix.inputs["B"])
    links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Subsurface Weight"].default_value = 0.12
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.08, 0.06)
    bsdf.inputs["Subsurface Scale"].default_value = 0.015
    bsdf.inputs["Sheen Weight"].default_value = 0.12
    bsdf.inputs["Sheen Roughness"].default_value = 0.45
    bsdf.inputs["Sheen Tint"].default_value = srgb_to_lin("#F2B8BF")
    bsdf.inputs["Coat Weight"].default_value = 0.0
    return m


def gold_material():
    m = bpy.data.materials.get("Gold") or bpy.data.materials.new("Gold")
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = srgb_to_lin("#CDB08A")
    b.inputs["Metallic"].default_value = 0.85
    b.inputs["Roughness"].default_value = 0.32
    return m


# ---------------------------------------------------------------- flower
RINGS = [
    # name, count, offset deg, length, width, root radius, open tilt, bud tilt, start, end frames
    dict(name="Outer", n=6, off=0, L=1.0, W=0.62, r0=0.10, open=14, bud=86, f0=1, f1=40,
         open_kw=dict(cup=0.5, curl=0.22, bend=0.10, ruffle=0.012, roll=0.9),
         bud_kw=dict(cup=1.25, curl=0.0, bend=-0.10, ruffle=0.0)),
    dict(name="Second", n=7, off=17, L=0.92, W=0.58, r0=0.09, open=22, bud=86, f0=6, f1=44,
         open_kw=dict(cup=0.6, curl=0.18, bend=0.11, ruffle=0.011, roll=0.7),
         bud_kw=dict(cup=1.25, curl=0.0, bend=-0.1, ruffle=0.0)),
    dict(name="Middle", n=6, off=30, L=0.8, W=0.5, r0=0.085, open=38, bud=87, f0=10, f1=48,
         open_kw=dict(cup=0.7, curl=0.16, bend=0.12, ruffle=0.01),
         bud_kw=dict(cup=1.3, curl=0.0, bend=-0.1, ruffle=0.0)),
    dict(name="Inner", n=5, off=12, L=0.6, W=0.4, r0=0.065, open=58, bud=88, f0=18, f1=54,
         open_kw=dict(cup=0.95, curl=0.1, bend=0.14, ruffle=0.008),
         bud_kw=dict(cup=1.4, curl=0.0, bend=-0.08, ruffle=0.0)),
    dict(name="Core", n=5, off=45, L=0.36, W=0.3, r0=0.05, open=66, bud=89, f0=24, f1=58,
         open_kw=dict(cup=1.3, curl=0.02, bend=0.1, ruffle=0.0),
         bud_kw=dict(cup=1.5, curl=0.0, bend=-0.05, ruffle=0.0)),
]


def build():
    col = reset()
    pm, gm = petal_material(), gold_material()
    root = bpy.data.objects.new("BloomingFlower", None)
    col.objects.link(root)
    for ring in RINGS:
        for k in range(ring["n"]):
            ang = math.radians(ring["off"] + k * 360 / ring["n"])
            label = COLLECTIONS[k] if ring["name"] == "Outer" else f"{k + 1}"
            rnd = random.Random(sum(map(ord, ring["name"])) * 31 + k)
            Lk = ring["L"] * rnd.uniform(0.92, 1.06)
            Wk = ring["W"] * rnd.uniform(0.9, 1.08)
            okw = {kk: vv * rnd.uniform(0.85, 1.15) for kk, vv in ring["open_kw"].items()}
            ob = make_petal(f"Petal_{ring['name']}_{label}", Lk, Wk, okw, ring["bud_kw"])
            col.objects.link(ob)
            ob.data.materials.append(pm)
            ob.parent = root
            ob.rotation_mode = "XYZ"
            ob.location = (-math.sin(ang) * ring["r0"], math.cos(ang) * ring["r0"], 0)
            # keyframes: tilt (bud upright -> open), Bud shape key (1 -> 0)
            jitter = (k % 3) * 1.5
            for f, tilt, bud in ((1, ring["bud"], 1.0), (ring["f0"], ring["bud"], 1.0), (ring["f1"], ring["open"] + jitter, 0.0)):
                ob.rotation_euler = (math.radians(tilt), math.radians(rnd.uniform(-4, 4)), ang + math.radians(rnd.uniform(-3, 3)))
                ob.keyframe_insert("rotation_euler", frame=f)
                ob.data.shape_keys.key_blocks["Bud"].value = bud
                ob.data.shape_keys.key_blocks["Bud"].keyframe_insert("value", frame=f)
            # idle breathing: tiny tilt sway that returns to the open pose at IDLE_END
            sway = 1.6 if ring["name"] == "Outer" else 1.0
            phase = k * 8
            for f, d in ((BLOOM_END, 0), (BLOOM_END + 12 + phase % 12, sway), (BLOOM_END + 36 - phase % 12, -sway * 0.6), (IDLE_END, 0)):
                ob.rotation_euler = (math.radians(ring["open"] + jitter + d), ob.rotation_euler[1], ob.rotation_euler[2])
                ob.keyframe_insert("rotation_euler", frame=f)
            for fc in ob.animation_data.action.fcurves if ob.animation_data.action else []:
                for kp in fc.keyframe_points:
                    kp.interpolation = "BEZIER"
                    kp.easing = "AUTO"
    # gold centre: domed disc + stamens
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(0, 0, 0.06), segments=32, ring_count=16)
    disc = bpy.context.object
    disc.name = "Centre"
    disc.scale = (1, 1, 0.45)
    disc.data.materials.append(gm)
    for c in disc.users_collection:
        c.objects.unlink(disc)
    col.objects.link(disc)
    disc.parent = root
    for i in range(28):
        a = i * 2.399963  # golden angle
        rr = 0.012 + 0.055 * math.sqrt(i / 28)
        h = 0.16 + 0.05 * (1 - i / 28)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.0035, depth=h, location=(math.cos(a) * rr, math.sin(a) * rr, 0.06 + h / 2))
        st = bpy.context.object
        st.name = f"Stamen_{i:02d}"
        st.rotation_euler = (math.cos(a) * 0.25 * (rr / 0.067), -math.sin(a) * 0.25 * (rr / 0.067), 0)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.011, location=(math.cos(a) * rr * 1.25, math.sin(a) * rr * 1.25, 0.06 + h), segments=12, ring_count=8)
        an = bpy.context.object
        an.name = f"Anther_{i:02d}"
        an.scale = (1, 1, 0.7)
        for o in (st, an):
            o.data.materials.append(gm)
            for c in o.users_collection:
                c.objects.unlink(o)
            col.objects.link(o)
            o.parent = root
    # centre grows in late in the bloom
    for f, s in ((1, 0.001), (38, 0.001), (58, 1.0)):
        for o in [disc] + [o for o in col.objects if o.name.startswith(("Stamen", "Anther"))]:
            base = (1, 1, 0.45) if o is disc else ((1, 1, 0.7) if o.name.startswith("Anther") else (1, 1, 1))
            o.scale = tuple(b * s for b in base)
            o.keyframe_insert("scale", frame=f)
    return root


def stage(root):
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, IDLE_END
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 1000
    try:
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Punchy"
    except TypeError:
        pass
    # world: soft warm ambience
    w = sc.world or bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = srgb_to_lin("#EFE8E1")
    bg.inputs["Strength"].default_value = 0.6
    # lights
    for n in ("Key", "Rim", "Fill", "Light"):
        o = bpy.data.objects.get(n)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)

    def area(name, loc, energy, size, color):
        d = bpy.data.lights.new(name, "AREA")
        d.energy, d.size, d.color = energy, size, color
        o = bpy.data.objects.new(name, d)
        sc.collection.objects.link(o)
        o.location = loc
        t = o.constraints.new("TRACK_TO")
        t.target = root
        return o
    area("Key", (-2.2, -2.4, 3.2), 320, 3.0, (1.0, 0.93, 0.86))
    area("Rim", (2.0, 2.6, 1.6), 260, 2.5, (1.0, 0.82, 0.84))
    area("Fill", (2.8, -1.6, 1.2), 70, 3.0, (0.95, 0.95, 1.0))
    # camera: three-quarter from the front, looking down into the bloom
    cam = bpy.data.objects.get("Camera")
    cam.location = (0, -2.55, 3.05)
    for c in list(cam.constraints):
        cam.constraints.remove(c)
    t = cam.constraints.new("TRACK_TO")
    t.target = root
    cam.data.lens = 60
    sc.camera = cam
    sc.frame_set(BLOOM_END)


root = build()
stage(root)
print("Flower built:", len([o for o in bpy.data.collections["Flower"].objects]), "objects")
