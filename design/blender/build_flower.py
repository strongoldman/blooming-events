"""Blooming Events flower: builds the red rose bloom in Blender (4.5+).

Run inside Blender:  exec(open(r"<repo>/design/blender/build_flower.py").read())
Re-running rebuilds everything from scratch (only objects in the "Flower" collection are removed).

Structure
- 8 outer petals; the site splits the bloom into three 120° tap zones (Weddings, Birthdays, Tributes)
- middle ring (6), inner ring (5), core (4 tightly curled petals)
- champagne-gold centre with stamens
Each petal has shape keys: Basis = open, "Bud" = closed and cupped. Tilt + Bud value are animated.
"""
import bpy, bmesh, math, random
from mathutils import Vector

COLLECTIONS = ["Weddings", "Birthdays", "Tributes", "Weddings"]  # petal names only; tap zones are angles on the site
FPS = 24
BLOOM_END = 60          # bud -> open in 2.5 s
LOOP = 96               # breathing loop length (4 s at 24 fps)
IDLE_END = BLOOM_END + LOOP   # seamless loop BLOOM_END..IDLE_END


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
def petal_point(u, v, L, W, cup, curl, bend, ruffle, roll=0.0, shrink=1.0):
    """u in [-1,1] across, v in [0,1] base->tip. Petal points +Y, faces +Z."""
    # outline: narrow claw at the base widening to a broad, rounded top (no points)
    # broad rounded top edge (no pinched tip): width narrows a little near the top,
    # and the top edge itself is an arc, so the outline is smooth everywhere
    vv = min(v, 1.0)
    grow = math.sin(min(1.0, vv / 0.6) * math.pi / 2)
    top = min(1.0, max(0.0, (vv - 0.68) / 0.32)); top = top * top * (3 - 2 * top)
    width = W * (0.2 + 0.8 * grow) * (1 - 0.3 * top)
    arc = 0.8 + 0.2 * math.sqrt(max(0.0, 1 - u * u))
    x = u * width
    y = vv * L * (1 - top * (1 - arc))
    # cup across the petal (edges lift), stronger towards the middle of the length
    z = cup * (u ** 2) * width * (0.4 + 0.6 * math.sin(math.pi * v))
    # longitudinal bend (petal bowl)
    z += bend * L * v ** 2
    # tip curls back outward/downward (the open-rose look)
    t = max(0.0, (v - 0.62) / 0.38)
    z -= curl * L * t ** 2.2 * (0.6 + 0.4 * u * u)
    # side edges roll back outward near the top (real rose petals)
    sv = min(1.0, max(0.0, (v - 0.3) / 0.6)); sv = sv * sv * (3 - 2 * sv)
    z -= roll * 0.35 * L * abs(u) ** 3 * sv
    # gentle edge ruffle
    z += ruffle * L * math.sin(u * 7.0 + v * 4.0) * (u * u) * v
    return Vector((x, y, z)) * shrink


def bud_point(u, v, L, W, wrap, shrink=1.0, **_):
    """Bud pose, in the petal's local frame with the petal standing upright (tilt 90): the flat petal is
    wrapped round the flower's axis on a cylinder of radius R (local +Z points at the axis, which is r0
    away). Each petal of a ring gets a slightly bigger R, so they lie one inside the next like a real bud
    instead of cutting through each other. The bud swells a little, then closes towards the top."""
    flat = petal_point(u, v, L, W, cup=0.0, curl=0.0, bend=0.0, ruffle=0.0, shrink=shrink)
    s, y = flat.x, flat.y
    t = max(0.0, (v - 0.75) / 0.25)
    rho = wrap["R"] * (1 + 0.2 * math.sin(math.pi * v) - 0.5 * v ** 2.2) + wrap.get("flare", 0.0) * t * t
    a = s / rho
    return Vector((rho * math.sin(a), y, wrap["r0"] - rho * math.cos(a)))


def make_petal(name, L, W, open_kw, bud_kw, res=(22, 30), wrap=None):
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
            bud.data[k].co = bud_point(u, v, L, W, wrap, **bud_kw) if wrap else petal_point(u, v, L, W, **bud_kw)
            k += 1
    for poly in me.polygons:
        poly.use_smooth = True
    sub = ob.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    sol = ob.modifiers.new("Thickness", "SOLIDIFY")
    sol.thickness = 0.008 * L
    sol.offset = 0
    return ob


# ---------------------------------------------------------------- materials
def petal_material():
    """Velvety red rose petal: colour gradient + blotchy variation + darker rims,
    veins in relief (bump), sheen for velvet, subsurface + translucency for backlit glow."""
    m = bpy.data.materials.get("Petal") or bpy.data.materials.new("Petal")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, links = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    tex = N("ShaderNodeTexCoord")
    sep = N("ShaderNodeSeparateXYZ")
    links(tex.outputs["UV"], sep.inputs["Vector"])

    # 1. base -> tip gradient
    ramp = N("ShaderNodeValToRGB")
    r = ramp.color_ramp
    # deep crimson, near-black at the base (3 Dec 2026: was brighter cherry red, which read as plastic)
    r.elements[0].position, r.elements[0].color = 0.0, srgb_to_lin("#140003")
    r.elements[1].position, r.elements[1].color = 1.0, srgb_to_lin("#8E0F24")
    e = r.elements.new(0.25); e.color = srgb_to_lin("#3A020B")
    e = r.elements.new(0.6); e.color = srgb_to_lin("#6A0716")
    links(sep.outputs["Y"], ramp.inputs["Fac"])

    # 2. soft blotchy colour variation (object-space so each petal differs)
    noise = N("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.5
    noise.inputs["Detail"].default_value = 4.0
    links(tex.outputs["Object"], noise.inputs["Vector"])
    var = N("ShaderNodeMix"); var.data_type = "RGBA"; var.blend_type = "OVERLAY"
    var.inputs["Factor"].default_value = 0.35
    links(ramp.outputs["Color"], var.inputs["A"])
    links(noise.outputs["Color"], var.inputs["B"])

    # 3. darker, slightly bluish-wine rims (distance from the centre line + near the tip)
    rim = N("ShaderNodeMath"); rim.operation = "ABSOLUTE"
    sub = N("ShaderNodeMath"); sub.operation = "SUBTRACT"; sub.inputs[1].default_value = 0.5
    links(sep.outputs["X"], sub.inputs[0]); links(sub.outputs[0], rim.inputs[0])
    rim_r = N("ShaderNodeMapRange")
    rim_r.inputs["From Min"].default_value = 0.38
    rim_r.inputs["From Max"].default_value = 0.5
    links(rim.outputs[0], rim_r.inputs["Value"])
    edge = N("ShaderNodeMix"); edge.data_type = "RGBA"; edge.blend_type = "MULTIPLY"
    edge.inputs["B"].default_value = srgb_to_lin("#9A5E6E")
    rim_r.inputs["To Max"].default_value = 0.7
    links(rim_r.outputs["Result"], edge.inputs["Factor"])
    links(var.outputs["Result"], edge.inputs["A"])
    links(edge.outputs["Result"], bsdf.inputs["Base Color"])

    # 4. veins in relief: fine bands along the petal, distorted, as bump
    wave = N("ShaderNodeTexWave")
    wave.wave_type, wave.bands_direction = "BANDS", "X"
    wave.inputs["Scale"].default_value = 46.0
    wave.inputs["Distortion"].default_value = 5.0
    wave.inputs["Detail"].default_value = 3.0
    wave.inputs["Detail Scale"].default_value = 2.0
    links(tex.outputs["UV"], wave.inputs["Vector"])
    micro = N("ShaderNodeTexNoise"); micro.inputs["Scale"].default_value = 180.0
    links(tex.outputs["Object"], micro.inputs["Vector"])
    hsum = N("ShaderNodeMath"); hsum.operation = "MULTIPLY_ADD"
    hsum.inputs[1].default_value = 0.35
    links(micro.outputs["Fac"], hsum.inputs[0]); links(wave.outputs["Fac"], hsum.inputs[2])
    bump = N("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    links(hsum.outputs[0], bump.inputs["Height"])
    links(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Roughness"].default_value = 0.58
    bsdf.inputs["Subsurface Weight"].default_value = 0.08
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.1, 0.08)
    bsdf.inputs["Subsurface Scale"].default_value = 0.01
    bsdf.inputs["Sheen Weight"].default_value = 0.08
    bsdf.inputs["Sheen Roughness"].default_value = 0.3
    bsdf.inputs["Sheen Tint"].default_value = srgb_to_lin("#7A1022")
    bsdf.inputs["Specular IOR Level"].default_value = 0.3

    # 5. a little light passes through thin petals (backlit glow)
    trans = N("ShaderNodeBsdfTranslucent")
    trans.inputs["Color"].default_value = srgb_to_lin("#C0182F")
    links(edge.outputs["Result"], trans.inputs["Color"])
    mixs = N("ShaderNodeMixShader"); mixs.inputs["Fac"].default_value = 0.08
    links(bsdf.outputs["BSDF"], mixs.inputs[1]); links(trans.outputs["BSDF"], mixs.inputs[2])
    links(mixs.outputs["Shader"], out.inputs["Surface"])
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
    dict(name="Outer", n=8, off=0, L=1.0, W=0.52, r0=0.10, open=10, bud=90, bR=0.17, f0=1, f1=40,
         open_kw=dict(cup=0.5, curl=0.22, bend=0.10, ruffle=0.012, roll=0.9),
         bud_kw=dict(cup=0.55, curl=-0.05, bend=0.42, ruffle=0.0, shrink=0.46)),
    dict(name="Second", n=7, off=17, L=0.86, W=0.55, r0=0.095, open=26, bud=90, bR=0.135, f0=6, f1=44,
         open_kw=dict(cup=0.6, curl=0.18, bend=0.11, ruffle=0.011, roll=0.7),
         bud_kw=dict(cup=0.6, curl=-0.05, bend=0.42, ruffle=0.0, shrink=0.48)),
    dict(name="Middle", n=6, off=30, L=0.8, W=0.5, r0=0.085, open=38, bud=90, bR=0.1, f0=10, f1=48,
         open_kw=dict(cup=0.7, curl=0.16, bend=0.12, ruffle=0.01),
         bud_kw=dict(cup=0.7, curl=-0.04, bend=0.4, ruffle=0.0, shrink=0.52)),
    dict(name="Inner", n=5, off=12, L=0.6, W=0.4, r0=0.065, open=58, bud=90, bR=0.068, f0=18, f1=54,
         open_kw=dict(cup=0.95, curl=0.1, bend=0.14, ruffle=0.008),
         bud_kw=dict(cup=0.8, curl=-0.03, bend=0.38, ruffle=0.0, shrink=0.58)),
    dict(name="Core", n=5, off=45, L=0.36, W=0.3, r0=0.05, open=66, bud=90, bR=0.04, f0=24, f1=58,
         open_kw=dict(cup=1.3, curl=0.02, bend=0.1, ruffle=0.0),
         bud_kw=dict(cup=0.9, curl=0.0, bend=0.35, ruffle=0.0, shrink=0.65)),
]


def build():
    col = reset()
    pm, gm = petal_material(), gold_material()
    root = bpy.data.objects.new("BloomingFlower", None)
    col.objects.link(root)
    for ring in RINGS:
        for k in range(ring["n"]):
            ang = math.radians(ring["off"] + k * 360 / ring["n"])
            label = f"{COLLECTIONS[k // 2]}_{'AB'[k % 2]}" if ring["name"] == "Outer" else f"{k + 1}"
            rnd = random.Random(sum(map(ord, ring["name"])) * 31 + k)
            Lk = ring["L"] * rnd.uniform(0.92, 1.06)
            Wk = ring["W"] * rnd.uniform(0.9, 1.08)
            okw = {kk: vv * rnd.uniform(0.85, 1.15) for kk, vv in ring["open_kw"].items()}
            # spiral: each petal of the ring sits a little further out than the one before it
            wrap = dict(R=ring["bR"] + k * (0.004 if ring["name"] == "Core" else 0.005), r0=ring["r0"],
                        flare=0.035 if ring["name"] in ("Outer", "Second") else 0.0)
            ob = make_petal(f"Petal_{ring['name']}_{label}", Lk, Wk, okw, ring["bud_kw"], wrap=wrap)
            col.objects.link(ob)
            ob.data.materials.append(pm)
            ob.parent = root
            ob.rotation_mode = "XYZ"
            ob.location = (-math.sin(ang) * ring["r0"], math.cos(ang) * ring["r0"], 0)
            # keyframes: tilt (bud upright -> open), Bud shape key (1 -> 0)
            jitter = (k % 3) * 1.5
            lean, turn = rnd.uniform(-4, 4), rnd.uniform(-3, 3)          # a little irregular once open; exact in the bud so it nests
            for f, tilt, bud in ((1, ring["bud"], 1.0), (ring["f0"], ring["bud"], 1.0), (ring["f1"], ring["open"] + jitter, 0.0)):
                o = 1.0 - bud
                ob.rotation_euler = (math.radians(tilt), math.radians(lean * o), ang + math.radians(turn * o))
                ob.keyframe_insert("rotation_euler", frame=f)
                ob.data.shape_keys.key_blocks["Bud"].value = bud
                ob.data.shape_keys.key_blocks["Bud"].keyframe_insert("value", frame=f)
            # alive: each petal sways on its own rhythm and the bloom gently breathes (opens/cups a little);
            # keys repeat exactly every LOOP frames so the web page can loop it seamlessly
            sway = {"Outer": 3.2, "Second": 2.6, "Middle": 2.0, "Inner": 1.6, "Core": 1.2}.get(ring["name"], 1.5)
            breathe = {"Outer": 0.16, "Second": 0.13, "Middle": 0.1, "Inner": 0.08, "Core": 0.06}.get(ring["name"], 0.08)
            phase = rnd.uniform(0, 2 * math.pi)
            base_x, ry, rz = ring["open"] + jitter, ob.rotation_euler[1], ob.rotation_euler[2]
            for j in range(9):                       # 8 steps per loop, j=8 == j=0
                f = BLOOM_END + j * LOOP // 8
                a = 2 * math.pi * j / 8
                d = sway * (math.sin(a + phase) - math.sin(phase))      # 0 at the loop start, continuous with the bloom
                ob.rotation_euler = (math.radians(base_x + d), ry, rz)
                ob.keyframe_insert("rotation_euler", frame=f)
                ob.data.shape_keys.key_blocks["Bud"].value = breathe * 0.5 * (1 - math.cos(a))
                ob.data.shape_keys.key_blocks["Bud"].keyframe_insert("value", frame=f)
            for fc in ob.animation_data.action.fcurves if ob.animation_data.action else []:
                for kp in fc.keyframe_points:
                    kp.interpolation = "BEZIER"
                    kp.easing = "AUTO"
    for j in range(9):
        a = 2 * math.pi * j / 8
        root.rotation_euler = (math.radians(2.2 * math.sin(a)), math.radians(1.6 * math.sin(a + 1.3) - 1.6 * math.sin(1.3)), math.radians(6 * math.sin(a)))
        root.keyframe_insert("rotation_euler", frame=BLOOM_END + j * LOOP // 8)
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
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    # world: soft warm ambience
    w = sc.world or bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = srgb_to_lin("#EFE8E1")
    bg.inputs["Strength"].default_value = 0.2   # little ambient, so the folds stay deep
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
    area("Key", (-2.2, -2.4, 3.2), 420, 1.6, (1.0, 0.95, 0.9))
    area("Rim", (1.6, 2.4, 0.9), 480, 1.6, (1.0, 0.86, 0.86))
    area("Fill", (2.8, -1.6, 1.2), 35, 3.0, (0.95, 0.95, 1.0))
    # camera: three-quarter from the front, looking down into the bloom
    cam = bpy.data.objects.get("Camera")
    cam.location = (0, -1.45, 3.75)  # looking down so all three zones are a fair size
    for c in list(cam.constraints):
        cam.constraints.remove(c)
    t = cam.constraints.new("TRACK_TO")
    t.target = root
    cam.data.lens = 50
    cam.data.shift_y = 0.0
    sc.camera = cam
    sc.frame_set(BLOOM_END)


root = build()
stage(root)
print("Flower built:", len([o for o in bpy.data.collections["Flower"].objects]), "objects")


def use_cycles(samples=128):
    """Final-quality renderer. Tries the GPU (Intel Arc/Iris via oneAPI), else CPU."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("ONEAPI", "HIP", "CUDA", "OPTIX"):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type != "CPU"]
                if gpus:
                    for d in prefs.devices:
                        d.use = d.type != "CPU"
                    sc.cycles.device = "GPU"
                    return f"GPU {backend}"
            except TypeError:
                continue
    except Exception:
        pass
    sc.cycles.device = "CPU"
    return "CPU"


def render_still(path, size=2000, samples=160):
    """Crisp still of the open rose for the website (Cycles, sharp pixel filter, transparent)."""
    sc = bpy.context.scene
    use_cycles(samples)
    sc.cycles.filter_width = 1.0              # sharper than the default 1.5
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
        sc.cycles.denoising_prefilter = "ACCURATE"
        sc.cycles.denoising_quality = "HIGH"
    except (AttributeError, TypeError):
        pass
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.frame_set(BLOOM_END)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
