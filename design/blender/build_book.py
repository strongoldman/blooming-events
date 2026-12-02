"""Blooming Events logbook (v2): a big, old leather ledger overgrown with thorny rose stems.

Run inside Blender 4.5+:  exec(open(r"<repo>/design/blender/build_book.py", encoding="utf-8").read())
Builds its own scene "Book" (the flower scene is untouched) and animates:
  1..INTRO_END        thorny stems climb over the closed book, roses open, petals settle
  RETRACT             on tap: the stems over the cover draw back
  OPEN                the cover swings open over the spine; camera glides back to the full spread
  TABLE_GROW          new stems grow around the open book
Writes page/title quads (fractions of the frame) to src/data/book.json for the website overlay.
Roses reuse the realistic petal model from build_flower.py.
"""
import bpy, bmesh, math, random, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

REPO = r"C:\Users\micha\blooming flower"
W, H = 1.5, 2.0
BOARD, HALF, INSET = 0.05, 0.15, 0.06
ZC = BOARD + 2 * HALF + BOARD                    # top of the closed front cover
INTRO_END = 40
RETRACT = (42, 52)
OPEN = (50, 76)
TABLE_GROW = (60, 88)
END = 92
THEME = globals().get("THEME", "tributes")
THEMES = {
    # leather ramp (dark, mid, light), worn edge, crease tint and strength, title-plate leather
    "tributes":    dict(title="Tributes",    leather=("#0E0203", "#22060A", "#3E0C12"), wear="#6B3326", crease=("#1A0507", 0.45), plate="#240709"),
    "weddings":    dict(title="Weddings",    leather=("#B5A487", "#D6C8AE", "#EEE5D4"), wear="#9C8660", crease=("#8A785A", 0.28), plate="#2B0A0F"),
    "birthdays":   dict(title="Birthdays",   leather=("#9A5A62", "#C28389", "#DDA7AC"), wear="#7A464C", crease=("#6A343A", 0.3), plate="#2B0A0F"),
    "engagements": dict(title="Engagements", leather=("#24050A", "#460A14", "#68121F"), wear="#8A3A40", crease=("#1C0306", 0.4), plate="#1E0408"),
}
T = THEMES[THEME]
rnd = random.Random(11)
GROW = []      # (curve, start, end, [(obj, fraction)], retract?)
POPS = []      # (obj, frame_in, retract?)


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


# ---------------------------------------------------------------- borrow the realistic rose petal from the flower script
_src = open(os.path.join(REPO, "design", "blender", "build_flower.py"), encoding="utf-8").read()
FLOWER = {}
exec(_src[:_src.index("root = build()")], FLOWER)


def new_scene():
    if bpy.context.window is None:          # headless render (blender -b): reuse the only scene
        sc = bpy.context.scene
        for o in list(sc.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        sc.name = "Book"
        return sc
    old = bpy.data.scenes.get("Book")
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.scenes.remove(old)
    sc = bpy.data.scenes.new("Book")
    bpy.context.window.scene = sc
    return sc


def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


# ---------------------------------------------------------------- materials
def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree.nodes.new, m.node_tree.links.new


def leather():
    """Oxblood leather: mottled, creased, with lighter worn edges (object space, cover is 0..W x -H/2..H/2)."""
    m, N, L = mat("Leather")
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord")
    noise = N("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 5; noise.inputs["Detail"].default_value = 10
    vor = N("ShaderNodeTexVoronoi"); vor.feature = "DISTANCE_TO_EDGE"; vor.inputs["Scale"].default_value = 160; vor.inputs["Randomness"].default_value = 0.9
    big = N("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = 1.2
    for t in (noise, vor, big):
        L(tc.outputs["Object"], t.inputs["Vector"])
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin(T["leather"][0]); ramp.color_ramp.elements[1].color = lin(T["leather"][2])
    e = ramp.color_ramp.elements.new(0.5); e.color = lin(T["leather"][1])
    L(noise.outputs["Fac"], ramp.inputs["Fac"])
    sep = N("ShaderNodeSeparateXYZ"); L(tc.outputs["Object"], sep.inputs["Vector"])

    def M(op, a=None, b=None):
        n = N("ShaderNodeMath"); n.operation = op
        for idx, v in ((0, a), (1, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[idx].default_value = v
            else:
                L(v, n.inputs[idx])
        return n.outputs[0]
    ex = M("MINIMUM", sep.outputs["X"], M("SUBTRACT", W, sep.outputs["X"]))
    ey = M("SUBTRACT", H / 2, M("ABSOLUTE", sep.outputs["Y"]))
    edge = M("MINIMUM", ex, ey)
    wear_r = N("ShaderNodeMapRange"); wear_r.inputs["From Min"].default_value = 0.0; wear_r.inputs["From Max"].default_value = 0.06
    wear_r.inputs["To Min"].default_value = 1.0; wear_r.inputs["To Max"].default_value = 0.0
    L(edge, wear_r.inputs["Value"])
    wear = M("MULTIPLY", M("MULTIPLY", wear_r.outputs["Result"], big.outputs["Fac"]), 0.8)
    worn = N("ShaderNodeMix"); worn.data_type = "RGBA"
    L(wear, worn.inputs["Factor"]); L(ramp.outputs["Color"], worn.inputs["A"]); worn.inputs["B"].default_value = lin(T["wear"])
    crease = N("ShaderNodeMapRange"); crease.inputs["From Max"].default_value = 0.06
    L(vor.outputs["Distance"], crease.inputs["Value"])
    cmix = N("ShaderNodeMix"); cmix.data_type = "RGBA"; cmix.blend_type = "MULTIPLY"
    L(M("MULTIPLY", M("SUBTRACT", 1.0, crease.outputs["Result"]), T["crease"][1]), cmix.inputs["Factor"])
    L(worn.outputs["Result"], cmix.inputs["A"]); cmix.inputs["B"].default_value = lin(T["crease"][0])
    L(cmix.outputs["Result"], b.inputs["Base Color"])
    bump = N("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22; bump.inputs["Distance"].default_value = 0.002
    L(M("ADD", noise.outputs["Fac"], vor.outputs["Distance"]), bump.inputs["Height"]); L(bump.outputs["Normal"], b.inputs["Normal"])
    rough = N("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = 0.35; rough.inputs["To Max"].default_value = 0.75
    L(M("ADD", noise.outputs["Fac"], M("MULTIPLY", wear, 0.5)), rough.inputs["Value"]); L(rough.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Sheen Weight"].default_value = 0.04
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def paper():
    """Aged paper: cream with mottling, tea stains, foxing spots and browned edges (UV 0..1 per page)."""
    m, N, L = mat("Paper")
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord")
    noise = N("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 4; noise.inputs["Detail"].default_value = 8
    stain = N("ShaderNodeTexNoise"); stain.inputs["Scale"].default_value = 1.6; stain.inputs["Detail"].default_value = 3
    fox = N("ShaderNodeTexVoronoi"); fox.inputs["Scale"].default_value = 26
    for t in (noise, stain, fox):
        L(tc.outputs["Object"], t.inputs["Vector"])
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin("#F1E6CC"); ramp.color_ramp.elements[1].color = lin("#E2CFA6")
    L(noise.outputs["Fac"], ramp.inputs["Fac"])
    st = N("ShaderNodeMapRange"); st.inputs["From Min"].default_value = 0.55; st.inputs["From Max"].default_value = 0.75
    st.inputs["To Max"].default_value = 0.35
    L(stain.outputs["Fac"], st.inputs["Value"])
    smix = N("ShaderNodeMix"); smix.data_type = "RGBA"; smix.blend_type = "MULTIPLY"
    L(st.outputs["Result"], smix.inputs["Factor"]); L(ramp.outputs["Color"], smix.inputs["A"]); smix.inputs["B"].default_value = lin("#B08A55")
    fx = N("ShaderNodeMapRange"); fx.inputs["From Min"].default_value = 0.0; fx.inputs["From Max"].default_value = 0.06
    fx.inputs["To Min"].default_value = 0.5; fx.inputs["To Max"].default_value = 0.0
    L(fox.outputs["Distance"], fx.inputs["Value"])
    fmix = N("ShaderNodeMix"); fmix.data_type = "RGBA"; fmix.blend_type = "MULTIPLY"
    L(fx.outputs["Result"], fmix.inputs["Factor"]); L(smix.outputs["Result"], fmix.inputs["A"]); fmix.inputs["B"].default_value = lin("#9C6B3A")
    sep = N("ShaderNodeSeparateXYZ"); L(tc.outputs["UV"], sep.inputs["Vector"])

    def d(ch):
        a = N("ShaderNodeMath"); a.operation = "SUBTRACT"; a.inputs[1].default_value = 0.5; L(sep.outputs[ch], a.inputs[0])
        ab = N("ShaderNodeMath"); ab.operation = "ABSOLUTE"; L(a.outputs[0], ab.inputs[0]); return ab.outputs[0]
    mx = N("ShaderNodeMath"); mx.operation = "MAXIMUM"; L(d("X"), mx.inputs[0]); L(d("Y"), mx.inputs[1])
    er = N("ShaderNodeMapRange"); er.inputs["From Min"].default_value = 0.47; er.inputs["From Max"].default_value = 0.5
    er.inputs["To Max"].default_value = 0.6
    L(mx.outputs[0], er.inputs["Value"])
    emix = N("ShaderNodeMix"); emix.data_type = "RGBA"; emix.blend_type = "MULTIPLY"
    L(er.outputs["Result"], emix.inputs["Factor"]); L(fmix.outputs["Result"], emix.inputs["A"]); emix.inputs["B"].default_value = lin("#A07A48")
    L(emix.outputs["Result"], b.inputs["Base Color"])
    bump = N("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08
    L(noise.outputs["Fac"], bump.inputs["Height"]); L(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.93; b.inputs["Sheen Weight"].default_value = 0.25
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def page_edges():
    m, N, L = mat("PageEdges")
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord")
    wave = N("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 220; wave.inputs["Distortion"].default_value = 3; wave.inputs["Detail"].default_value = 4
    L(tc.outputs["Object"], wave.inputs["Vector"])
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin("#A88B5C"); ramp.color_ramp.elements[1].color = lin("#E9D9B4")
    L(wave.outputs["Fac"], ramp.inputs["Fac"]); L(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.88
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def metal(name, hexc, rough=0.32, dark="#4E3519"):
    m, N, L = mat(name)
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord"); noise = N("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 6; noise.inputs["Detail"].default_value = 3
    L(tc.outputs["Object"], noise.inputs["Vector"])
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin(dark); ramp.color_ramp.elements[1].color = lin(hexc)
    ramp.color_ramp.elements[0].position = 0.35
    L(noise.outputs["Fac"], ramp.inputs["Fac"]); L(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = 1.0; b.inputs["Roughness"].default_value = rough
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def plain(name, hexc, rough=0.6, sss=0.0, var=0.35):
    m, N, L = mat(name)
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord"); noise = N("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 14
    L(tc.outputs["Object"], noise.inputs["Vector"])
    ramp = N("ShaderNodeValToRGB"); c = lin(hexc)
    ramp.color_ramp.elements[0].color = tuple(v * (1 - var) for v in c[:3]) + (1,); ramp.color_ramp.elements[1].color = c
    L(noise.outputs["Fac"], ramp.inputs["Fac"]); L(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough; b.inputs["Subsurface Weight"].default_value = sss
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


# ---------------------------------------------------------------- book geometry
def box(name, x0, x1, y0, y1, z0, z1, material, bevel=0.012, parent=None, seg=3):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me), parent)
    o.data.materials.append(material)
    if bevel:
        bv = o.modifiers.new("Bevel", "BEVEL"); bv.width = bevel; bv.segments = seg
    for p in me.polygons:
        p.use_smooth = True
    return o


def page_block(name, z0, z1, mats, parent=None, paper_bottom=False, nx=48, ny=8):
    x0, x1 = 0.02, W - INSET
    y0, y1 = -H / 2 + INSET, H / 2 - INSET
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    top, bot = [], []
    for j in range(ny + 1):
        rt, rb = [], []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            y = y0 + (y1 - y0) * j / ny
            dip = 0.07 * math.exp(-(x - x0) / 0.09) + 0.012 * ((x - x0) / (x1 - x0)) ** 2
            yy = 2 * (y - y0) / (y1 - y0) - 1
            wob = (0.003 * math.sin(j * 2.1) - 0.028 * (1 - yy * yy)) * (i / nx) ** 6   # concave fore-edge
            rt.append(bm.verts.new((x + wob, y, z1 - (0 if paper_bottom else dip))))
            rb.append(bm.verts.new((x + wob, y, z0 + (dip if paper_bottom else 0))))
        top.append(rt); bot.append(rb)
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i])); f.material_index = 1 if paper_bottom else 0
            for lp, (a, c) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[uv].uv = (a / nx, c / ny)
            f = bm.faces.new((bot[j][i + 1], bot[j][i], bot[j + 1][i], bot[j + 1][i + 1])); f.material_index = 0 if paper_bottom else 1
            for lp, (a, c) in zip(f.loops, ((i + 1, j), (i, j), (i, j + 1), (i + 1, j + 1))):
                lp[uv].uv = (1 - a / nx, c / ny)

    def strip(a, c):
        for k in range(len(a) - 1):
            f = bm.faces.new((a[k], a[k + 1], c[k + 1], c[k])); f.material_index = 1
    strip([top[0][i] for i in range(nx + 1)], [bot[0][i] for i in range(nx + 1)])
    strip([bot[ny][i] for i in range(nx + 1)], [top[ny][i] for i in range(nx + 1)])
    strip([top[j][nx] for j in range(ny + 1)][::-1], [bot[j][nx] for j in range(ny + 1)][::-1])
    strip([bot[j][0] for j in range(ny + 1)], [top[j][0] for j in range(ny + 1)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me), parent)
    for mt in mats:
        o.data.materials.append(mt)
    for p in me.polygons:
        p.use_smooth = True
    return o


def curve_obj(name, pts, bevel, material, parent=None, taper_end=False):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = bevel; cu.bevel_resolution = 4
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (q[0], q[1], q[2], 1.0)
    if taper_end:
        for k, p in enumerate(sp.points):
            p.radius = 1.0 - 0.75 * (k / (len(pts) - 1)) ** 2
    o = link(bpy.data.objects.new(name, cu), parent)
    o.data.materials.append(material)
    return o


TITLE = T["title"]


def cover_title(name, z, m_gold, parent, plate):
    """Gold-foil title set into the plate: small 'BLOOMING EVENTS' above the album name."""
    px0, py0, pw, ph = plate
    def text(objname, body, font, size, y):
        cu = bpy.data.curves.new(objname, "FONT")
        cu.body = body
        cu.font = bpy.data.fonts.load(font, check_existing=True)
        cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"
        cu.extrude = 0.0015; cu.bevel_depth = 0.0012; cu.bevel_resolution = 2
        o = link(bpy.data.objects.new(objname, cu), parent)
        o.location = (px0 + pw / 2, y, z)
        o.data.materials.append(m_gold)
        return o
    small = text("TitleSmall", "BLOOMING  EVENTS", os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "GARA.TTF"), 0.045, py0 + ph * 0.76)
    small.data.space_character = 1.25
    big = text("TitleName", name, os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "GARAIT.TTF"), 0.17, py0 + ph * 0.4)
    # keep long names inside the plate
    bpy.context.view_layer.update()
    w = big.dimensions.x
    if w > pw * 0.86:
        big.data.size *= pw * 0.86 / w
    return big


def set_title(name):
    """Change the album name on the cover (used to render one cover per collection)."""
    o = bpy.data.objects["TitleName"]
    o.data.body = name
    o.data.size = 0.17
    bpy.context.view_layer.update()
    if o.dimensions.x > 0.9 * 0.86:
        o.data.size *= 0.9 * 0.86 / o.dimensions.x


def corner_plate(name, cx, cy, sx, sy, z, m, parent):
    s = 0.26
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    arc = [bm.verts.new((cx, cy, z))]
    for k in range(9):
        a = k / 8
        arc.append(bm.verts.new((cx - sx * s * (1 - a) - sx * 0.05 * math.sin(a * math.pi), cy - sy * s * a - sy * 0.05 * math.sin(a * math.pi), z)))
    bm.faces.new(arc); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me), parent)
    so = o.modifiers.new("Thick", "SOLIDIFY"); so.thickness = 0.01
    bv = o.modifiers.new("Bevel", "BEVEL"); bv.width = 0.004; bv.segments = 2
    o.data.materials.append(m)
    for dx, dy in ((0.06, 0.06), (0.15, 0.04), (0.04, 0.15)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=(cx - sx * dx, cy - sy * dy, z + 0.006), segments=16, ring_count=8)
        r = bpy.context.object; r.scale = (1, 1, 0.5); r.data.materials.append(m)
        for c in r.users_collection:
            c.objects.unlink(r)
        link(r, parent)


def flourish(name, cx, cy, sx, sy, z, m, parent):
    """Gold-tooled corner scroll."""
    pts = []
    for k in range(60):
        t = k / 59
        a = t * 4.2
        r = 0.16 * (1 - t) + 0.02
        pts.append((cx + sx * (0.05 + r * (1 - math.cos(a)) * 0.9), cy + sy * (0.05 + r * math.sin(a) * 0.9 + t * 0.05), z))
    curve_obj(name, pts, 0.0035, m, parent)
    pts2 = [(cx + sx * (0.02 + 0.25 * t), cy + sy * (0.02 + 0.06 * math.sin(t * 3.14)), z) for t in [k / 30 for k in range(31)]]
    curve_obj(name + "b", pts2, 0.0025, m, parent)


# ---------------------------------------------------------------- roses, petals, thorny stems
def deep_petal_material():
    """A deeper, velvety red copy of the flower's petal material, just for the book's roses."""
    base = FLOWER["petal_material"]()
    m = bpy.data.materials.get("PetalDeep")
    if m:
        bpy.data.materials.remove(m)
    m = base.copy(); m.name = "PetalDeep"
    ramp = next(n for n in m.node_tree.nodes if n.type == "VALTORGB")
    for el, hx in zip(sorted(ramp.color_ramp.elements, key=lambda e: e.position), ("#1C0104", "#3E030C", "#5E0714", "#7E0E20")):
        el.color = lin(hx)
    return m


def white_petal_material():
    """Ivory rose petals for the wedding book."""
    base = FLOWER["petal_material"]()
    m = bpy.data.materials.get("PetalIvory")
    if m:
        bpy.data.materials.remove(m)
    m = base.copy(); m.name = "PetalIvory"
    ramp = next(n for n in m.node_tree.nodes if n.type == "VALTORGB")
    for el, hx in zip(sorted(ramp.color_ramp.elements, key=lambda e: e.position), ("#C9B99A", "#E4D8C3", "#F2EBDF", "#FFFCF6")):
        el.color = lin(hx)
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            n.inputs["Sheen Tint"].default_value = lin("#FFFFFF")
        if n.type == "BSDF_TRANSLUCENT":
            n.inputs["Color"].default_value = lin("#F4EADB")
    return m


def hero_rose_collection(name="HeroRose", pm=None):
    """One realistic open rose built with the flower's petal model, kept off-scene and instanced."""
    col = bpy.data.collections.get(name)
    if col:
        for o in list(col.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        col = bpy.data.collections.new(name)
    pm = pm or deep_petal_material()
    for ring in FLOWER["RINGS"]:
        n = min(ring["n"], 7)
        for k in range(n):
            ang = math.radians(ring["off"] + k * 360 / n)
            rr = random.Random(k * 13 + len(ring["name"]))
            L = ring["L"] * rr.uniform(0.92, 1.06); Wd = ring["W"] * rr.uniform(0.9, 1.08)
            ob = FLOWER["make_petal"](f"HR_{ring['name']}_{k}", L, Wd, ring["open_kw"], ring["bud_kw"], res=(14, 18))
            ob.data.shape_keys.key_blocks["Bud"].value = 0.0
            ob.data.materials.append(pm)
            ob.location = (-math.sin(ang) * ring["r0"], math.cos(ang) * ring["r0"], 0)
            ob.rotation_euler = (math.radians(ring["open"] + rr.uniform(-3, 5)), math.radians(rr.uniform(-4, 4)), ang)
            ob.modifiers["Subsurf"].render_levels = 1
            col.objects.link(ob)
    return col


def rose(name, loc, size, grow_at=None, retract=False, kind="HeroRose"):
    e = link(bpy.data.objects.new(name, None))
    e.instance_type = "COLLECTION"
    e.instance_collection = bpy.data.collections[kind]
    e.location = loc
    e.scale = (size, size, size)
    e.rotation_euler = (math.radians(rnd.uniform(-12, 12)), math.radians(rnd.uniform(-12, 12)), rnd.uniform(0, 6.28))
    if grow_at is not None:
        POPS.append((e, grow_at, retract))
    return e


def loose_petal(name, loc, size, pm, grow_at=None, retract=False):
    ob = FLOWER["make_petal"](name, 1.0, 0.62, dict(cup=0.45, curl=0.18, bend=0.06, ruffle=0.012, roll=0.6), dict(cup=1, curl=0, bend=0, ruffle=0), res=(10, 12))
    ob.data.shape_keys.key_blocks["Bud"].value = 0.0
    ob.data.materials.append(pm)
    link(ob)
    ob.location = loc
    ob.scale = (size, size, size)
    ob.rotation_euler = (math.radians(rnd.uniform(-8, 8)), math.radians(rnd.uniform(-8, 8)), rnd.uniform(0, 6.28))
    if grow_at is not None:
        POPS.append((ob, grow_at, retract))
    return ob


def leaf_mesh():
    me = bpy.data.meshes.get("RoseLeaf")
    if me:
        return me
    me = bpy.data.meshes.new("RoseLeaf"); bm = bmesh.new(); rows = []
    for j in range(11):
        v = j / 10
        w = 0.42 * math.sin(math.pi * min(v, 0.97) ** 0.75) * (1 + 0.08 * math.sin(v * 40))
        rows.append([bm.verts.new((u * w, v, 0.16 * u * u * w + 0.05 * math.sin(math.pi * v))) for u in (-1, -0.5, 0, 0.5, 1)])
    for j in range(10):
        for i in range(4):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def thorn_mesh():
    me = bpy.data.meshes.get("Thorn")
    if me:
        return me
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.012, radius2=0.0, depth=0.038)
    bmesh.ops.translate(bm, vec=(0, 0, 0.019), verts=bm.verts)
    me = bpy.data.meshes.new("Thorn"); bm.to_mesh(me); bm.free()
    return me


def catmull(ctrl, per=14):
    pts = []
    P = [ctrl[0]] + ctrl + [ctrl[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[i - 1]), Vector(P[i]), Vector(P[i + 1]), Vector(P[i + 2]))
        for k in range(per):
            t = k / per
            pts.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    pts.append(Vector(ctrl[-1]))
    return pts


def surface_z(x, y, open_book=False):
    """Height of the book surface under (x, y): stems lie on the cover and drape down its edges to the table."""
    if open_book:
        top = BOARD + 2 * HALF
        dx = max(0.0, abs(x) - (W - INSET)); dy = max(0.0, abs(y) - (H / 2 - INSET))
    else:
        top = ZC
        dx = max(0.0, -x, x - W); dy = max(0.0, abs(y) - H / 2)
    d = math.hypot(dx, dy)
    return 0.025 + (top - 0.01) * math.exp(-(d / 0.035) ** 2) if d > 0 else top


def thorny_stem(name, ctrl, m_stem, m_leaf, m_thorn, start, end, retract=False, open_book=False, thick=0.017, thorns=True, leaf_gap=(0.16, 0.26)):
    pts = catmull(ctrl)
    pts = [Vector((p.x, p.y, surface_z(p.x, p.y, open_book) + thick + 0.004 + 0.01 * abs(math.sin(i * 0.31)))) for i, p in enumerate(pts)]
    o = curve_obj(name, [tuple(p) for p in pts], thick, m_stem, taper_end=True)
    lengths = [0.0]
    for a, b in zip(pts[:-1], pts[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    total = lengths[-1]
    items = []
    lm, tm = leaf_mesh(), thorn_mesh()
    nxt_thorn, nxt_leaf, side = 0.05, 0.12, 1
    for i in range(1, len(pts)):
        s = lengths[i]
        tan = (pts[i] - pts[i - 1]).normalized()
        nrm = Vector((-tan.y, tan.x, 0)).normalized()
        frac = s / total
        if thorns and s >= nxt_thorn:
            nxt_thorn += rnd.uniform(0.045, 0.075)
            th = link(bpy.data.objects.new(f"{name}_thorn", tm))
            side_v = (nrm * side + Vector((0, 0, rnd.uniform(0.1, 0.8)))).normalized()
            th.location = pts[i] + side_v * thick * 0.8
            th.rotation_mode = "QUATERNION"
            th.rotation_quaternion = Vector((0, 0, 1)).rotation_difference((side_v - tan * 0.6).normalized())
            sc_ = 1.0 - 0.5 * frac
            th.scale = (sc_, sc_, sc_)
            th.data.materials.append(m_thorn)
            items.append((th, frac))
            side = -side
        if s >= nxt_leaf:
            nxt_leaf += rnd.uniform(*leaf_gap)
            for sgn in (1, -1):
                lf = link(bpy.data.objects.new(f"{name}_leaf", lm))
                lf.location = pts[i] + nrm * sgn * 0.01
                ang = math.atan2(tan.y, tan.x) - math.pi / 2 + sgn * math.radians(rnd.uniform(45, 70))
                sz = 0.11 * rnd.uniform(0.8, 1.2) * (1 - 0.4 * frac)
                lf.scale = (sz, sz, sz)
                lf.rotation_euler = (math.radians(rnd.uniform(-20, 5)), math.radians(rnd.uniform(-15, 15)), ang)
                lf.data.materials.append(m_leaf)
                items.append((lf, frac))
    GROW.append((o, start, end, items, retract))
    return pts


# ---------------------------------------------------------------- build
def build():
    sc = new_scene()
    m_leather, m_paper, m_edges = leather(), paper(), page_edges()
    m_brass, m_gold = metal("Brass", "#9C7A42", 0.42, dark="#3A2A14"), metal("GoldFoil", "#D8BC84", 0.3, dark="#8A6A38")
    m_stem = plain("RoseStem", "#3B3A1E", 0.55, var=0.5)
    m_leaf = plain("RoseLeafMat", "#1F3A14", 0.62, sss=0.02, var=0.5)
    m_thorn = plain("Thorn", "#5A3A22", 0.45, var=0.3)
    hero_rose_collection()
    m_petal = bpy.data.materials["PetalDeep"]

    top = BOARD + 2 * HALF
    box("BackCover", 0, W, -H / 2, H / 2, 0, BOARD, m_leather, 0.014)
    page_block("PagesRight", BOARD, BOARD + HALF, [m_paper, m_edges])
    bpy.ops.mesh.primitive_cylinder_add(radius=top / 2 + 0.012, depth=H, location=(0, 0, top / 2 + 0.006), rotation=(math.radians(90), 0, 0), vertices=64)
    spine = bpy.context.object; spine.name = "Spine"; spine.scale = (0.4, 1, 1); spine.data.materials.append(m_leather)
    for p in spine.data.polygons:
        p.use_smooth = True
    for k in range(5):
        y = -H / 2 + 0.25 + k * (H - 0.5) / 4
        bpy.ops.mesh.primitive_cylinder_add(radius=top / 2 + 0.02, depth=0.045, location=(0, y, top / 2 + 0.006), rotation=(math.radians(90), 0, 0), vertices=48)
        band = bpy.context.object; band.name = f"SpineBand{k}"
        band.scale = (0.42, 1, 1)
        band.data.materials.append(m_leather)
        for p in band.data.polygons:
            p.use_smooth = True
        band.parent = spine
        band.matrix_parent_inverse = spine.matrix_world.inverted()

    pivot = link(bpy.data.objects.new("CoverPivot", None)); pivot.location = (0, 0, BOARD + HALF)
    page_block("PagesLeft", 0, HALF, [m_paper, m_edges], pivot, paper_bottom=True)
    box("FrontCover", 0, W, -H / 2, H / 2, HALF, HALF + BOARD, m_leather, 0.014, pivot)
    cz = HALF + BOARD
    for k, (ins, t) in enumerate(((0.1, 0.007), (0.135, 0.003))):
        x0, x1, y0, y1 = ins, W - ins, -H / 2 + ins, H / 2 - ins
        for (a0, a1, b0, b1) in ((x0, x1, y0, y0 + t), (x0, x1, y1 - t, y1), (x0, x0 + t, y0, y1), (x1 - t, x1, y0, y1)):
            box(f"Tooling{k}", a0, a1, b0, b1, cz, cz + 0.003, m_gold, 0, pivot)
    for (cx, cy, sx, sy) in ((0.135, H / 2 - 0.135, -1, 1), (W - 0.135, H / 2 - 0.135, 1, 1), (0.135, -H / 2 + 0.135, -1, -1), (W - 0.135, -H / 2 + 0.135, 1, -1)):
        flourish("Flourish", cx, cy, -sx, -sy, cz + 0.002, m_gold, pivot)
    pw, ph = 0.9, 0.42
    px0, py0 = W / 2 - pw / 2, 0.08 - ph / 2
    box("TitlePlate", px0, px0 + pw, py0, py0 + ph, cz - 0.004, cz + 0.001, plain("PlateLeather", T["plate"], 0.45), 0.005, pivot)
    for (a0, a1, b0, b1) in ((px0, px0 + pw, py0, py0 + 0.006), (px0, px0 + pw, py0 + ph - 0.006, py0 + ph), (px0, px0 + 0.006, py0, py0 + ph), (px0 + pw - 0.006, px0 + pw, py0, py0 + ph)):
        box("PlateRim", a0, a1, b0, b1, cz, cz + 0.004, m_gold, 0, pivot)
    cover_title(TITLE, cz + 0.0015, m_gold, pivot, (px0, py0, pw, ph))
    corner_plate("CornerTR", W, H / 2, 1, 1, cz + 0.002, m_brass, pivot)
    corner_plate("CornerBR", W, -H / 2, 1, -1, cz + 0.002, m_brass, pivot)

    ctx = dict(stem=m_stem, leaf=m_leaf, thorn=m_thorn, petal=m_petal)
    DECOR[THEME](ctx)

    animate(pivot, spine)
    return sc


def decor_tributes(ctx):
    """Thorny stems climbing confidently over the cover, deep red roses, scattered petals."""
    m_stem, m_leaf, m_thorn, m_petal = ctx["stem"], ctx["leaf"], ctx["thorn"], ctx["petal"]
    # thorny stems climbing confidently over the closed cover (they draw back before it opens)
    s1 = thorny_stem("StemA", [(-0.35, -1.3, 0), (0.05, -1.0, 0), (0.35, -0.55, 0), (0.25, -0.15, 0), (0.12, 0.35, 0), (0.45, 0.78, 0), (0.95, 0.9, 0), (1.35, 1.12, 0), (1.75, 1.3, 0)],
                     m_stem, m_leaf, m_thorn, 2, 30, retract=True)
    s2 = thorny_stem("StemB", [(1.95, -0.75, 0), (1.45, -0.62, 0), (1.15, -0.42, 0), (0.8, -0.38, 0), (0.55, -0.7, 0), (0.75, -0.95, 0)],
                     m_stem, m_leaf, m_thorn, 8, 32, retract=True, thick=0.014)
    s3 = thorny_stem("StemC", [(1.9, 0.45, 0), (1.42, 0.5, 0), (1.25, 0.72, 0), (1.32, 0.95, 0)], m_stem, m_leaf, m_thorn, 14, 34, retract=True, thick=0.011)
    s4 = thorny_stem("StemD", [(-0.3, 1.25, 0), (0.15, 1.08, 0), (0.6, 1.15, 0)], m_stem, m_leaf, m_thorn, 10, 30, retract=True, thick=0.012)
    for i, (p, s_) in enumerate(((s1[int(len(s1) * 0.5)], 0.13), (s1[int(len(s1) * 0.72)], 0.1), (s2[-1], 0.15), (s2[int(len(s2) * 0.45)], 0.09), (s3[-1], 0.1), (s4[-1], 0.085))):
        rose(f"CoverRose{i}", (p.x, p.y, p.z + 0.02), s_, grow_at=22 + i * 2, retract=True)
    for i in range(9):
        x, y = rnd.uniform(0.15, W - 0.15), rnd.uniform(-H / 2 + 0.15, H / 2 - 0.15)
        if abs(x - W / 2) < 0.5 and abs(y - 0.08) < 0.3:
            y -= 0.5
        loose_petal(f"CoverPetal{i}", (x, y, ZC + 0.006), 0.07 * rnd.uniform(0.8, 1.2), m_petal, grow_at=26 + i, retract=True)

    # stems on the table: along the closed book's sides, and around the open spread later
    t1 = thorny_stem("TableStemR", [(1.7, -1.3, 0), (1.62, -0.6, 0), (1.66, 0.1, 0), (1.6, 0.8, 0), (1.72, 1.3, 0)], m_stem, m_leaf, m_thorn, 1, 26, retract=True)
    t2 = thorny_stem("TableStemB", [(1.75, -1.2, 0), (1.1, -1.12, 0), (0.4, -1.16, 0), (-0.25, -1.12, 0)], m_stem, m_leaf, m_thorn, 6, 30, retract=True, thick=0.014)
    for i, (p, s_) in enumerate(((t1[-1], 0.16), (t1[len(t1) // 2], 0.12), (t2[len(t2) // 3], 0.12), (t2[-1], 0.1), (t1[0], 0.14))):
        rose(f"TableRose{i}", (p.x, p.y, p.z + 0.02), s_, grow_at=20 + i * 3, retract=True)
    # a few loose petals that stay on the cloth beside the book
    for i, (x, y) in enumerate(((1.68, -0.9), (1.75, -0.55), (1.62, 0.95), (-1.66, 1.0), (-1.72, -0.7), (-1.6, -1.05), (0.9, -1.17), (-0.6, 1.17))):
        loose_petal(f"TablePetal{i}", (x, y, 0.012), 0.075 * rnd.uniform(0.8, 1.2), m_petal, grow_at=18 + i * 2)



def decor_weddings(ctx):
    """Climbing roses without thorns: red and ivory blooms, soft leaves, petals on the cover."""
    m_stem, m_leaf, m_petal = ctx["stem"], ctx["leaf"], ctx["petal"]
    hero_rose_collection("HeroRoseIvory", white_petal_material())
    kw = dict(thorns=False, leaf_gap=(0.1, 0.16))
    s1 = thorny_stem("StemA", [(-0.35, -1.25, 0), (0.1, -0.95, 0), (0.3, -0.45, 0), (0.2, 0.0, 0), (0.18, 0.5, 0), (0.5, 0.85, 0), (1.0, 0.92, 0), (1.4, 1.1, 0), (1.75, 1.28, 0)], m_stem, m_leaf, None, 2, 30, retract=True, **kw)
    s2 = thorny_stem("StemB", [(1.95, -0.8, 0), (1.45, -0.66, 0), (1.12, -0.48, 0), (0.85, -0.5, 0), (0.62, -0.78, 0)], m_stem, m_leaf, None, 8, 32, retract=True, thick=0.013, **kw)
    s3 = thorny_stem("StemC", [(1.9, 0.4, 0), (1.42, 0.48, 0), (1.28, 0.75, 0)], m_stem, m_leaf, None, 14, 34, retract=True, thick=0.011, **kw)
    blooms = ((s1[int(len(s1) * 0.35)], 0.12, "HeroRoseIvory"), (s1[int(len(s1) * 0.55)], 0.14, "HeroRose"), (s1[int(len(s1) * 0.78)], 0.11, "HeroRoseIvory"),
              (s1[-1], 0.13, "HeroRose"), (s2[-1], 0.15, "HeroRoseIvory"), (s2[int(len(s2) * 0.4)], 0.1, "HeroRose"), (s3[-1], 0.12, "HeroRose"),
              (s1[int(len(s1) * 0.15)], 0.09, "HeroRose"))
    for i, (p, sz, kind) in enumerate(blooms):
        rose(f"CoverRose{i}", (p.x, p.y, p.z + 0.02), sz, grow_at=18 + i * 2, retract=True, kind=kind)
    ivory = bpy.data.materials["PetalIvory"]
    for i in range(8):
        x, y = rnd.uniform(0.15, W - 0.15), rnd.uniform(-H / 2 + 0.15, H / 2 - 0.15)
        if abs(x - W / 2) < 0.5 and abs(y - 0.08) < 0.3:
            y -= 0.5
        loose_petal(f"CoverPetal{i}", (x, y, ZC + 0.006), 0.07 * rnd.uniform(0.8, 1.2), m_petal if i % 2 else ivory, grow_at=26 + i, retract=True)
    for i, (x, y, kind) in enumerate(((1.7, -1.05, "HeroRose"), (1.68, 1.1, "HeroRoseIvory"), (-0.35, -1.2, "HeroRoseIvory"))):
        rose(f"TableRose{i}", (x, y, 0.06), 0.15, grow_at=20 + i * 4, kind=kind)   # stay beside the open book
    for i, (x, y) in enumerate(((1.68, -0.6), (1.75, 0.2), (-1.66, 1.0), (-1.72, -0.7), (0.9, -1.17), (-0.6, 1.17))):
        loose_petal(f"TablePetal{i}", (x, y, 0.012), 0.075 * rnd.uniform(0.8, 1.2), ivory if i % 2 else m_petal, grow_at=18 + i * 2)


def latex(name, hexc, foil=False):
    m, N, L = mat(name)
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = lin(hexc)
    if foil:
        b.inputs["Metallic"].default_value = 1.0
        b.inputs["Roughness"].default_value = 0.18
    else:
        b.inputs["Roughness"].default_value = 0.22
        b.inputs["Coat Weight"].default_value = 0.7
        b.inputs["Coat Roughness"].default_value = 0.08
        b.inputs["Subsurface Weight"].default_value = 0.15
    L(b.outputs["BSDF"], out.inputs["Surface"])
    return m


def _own(o, parent=None):
    """Move a freshly added primitive into the scene collection (and optionally under a parent)."""
    for c in list(o.users_collection):
        c.objects.unlink(o)
    return link(o, parent)


def balloon(name, loc, r, m, m_string, rise_frames=(4, 30), fly=False):
    """Glossy teardrop balloon with a knot and a hanging ribbon string."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(0, 0, 0), segments=48, ring_count=24)
    o = _own(bpy.context.object); o.name = name
    for v in o.data.vertices:
        z = v.co.z / r
        k = 1.0 - 0.16 * max(0.0, -z) ** 1.6
        v.co.x *= k; v.co.y *= k; v.co.z *= 1.14
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(m)
    bpy.ops.mesh.primitive_cone_add(radius1=r * 0.12, radius2=r * 0.05, depth=r * 0.16, location=(0, 0, -r * 1.2), vertices=16)
    knot = _own(bpy.context.object, o); knot.name = name + "_knot"; knot.data.materials.append(m)
    pts = [(0.03 * math.sin(t * 7) * t, 0.02 * math.cos(t * 5) * t, -r * 1.28 - t * 0.85) for t in [k / 24 for k in range(25)]]
    curve_obj(name + "_string", pts, 0.0022, m_string, o)
    o.rotation_euler = (math.radians(rnd.uniform(-10, 10)), math.radians(rnd.uniform(-10, 10)), rnd.uniform(0, 6.28))
    end = Vector(loc)
    start = end - Vector((0, 0, 1.6))
    f0, f1 = rise_frames
    o.location = start; o.keyframe_insert("location", frame=1); o.keyframe_insert("location", frame=f0)
    o.location = end + Vector((0, 0, 0.06)); o.keyframe_insert("location", frame=f1)
    o.location = end; o.keyframe_insert("location", frame=f1 + 6)
    if fly:
        o.location = end + Vector((0, 0, 0.04)); o.keyframe_insert("location", frame=max(f1 + 7, RETRACT[0]))
        o.location = end + Vector((0.4, 0.8, 4.5)); o.keyframe_insert("location", frame=RETRACT[1] + 6)
    return o


def decor_birthdays(ctx):
    """A cluster of glossy balloons beside the book and confetti across the cover."""
    m_string = latex("BalloonRibbon", "#E7D3A6", foil=True)
    mats = [latex("BalloonBlush", "#F2B8BF"), latex("BalloonRose", "#B4233A"), latex("BalloonPearl", "#F6F1E8"), latex("BalloonGold", "#E0C38C", foil=True), latex("BalloonGarnet", "#8E1B2E")]
    cluster = ((1.78, 0.82, 0.55, 0.19), (1.98, 0.42, 0.42, 0.17), (1.72, 0.2, 0.72, 0.18), (1.98, 1.02, 0.78, 0.16), (1.6, 1.12, 0.38, 0.15),
               (-0.32, 0.95, 0.58, 0.17), (-0.42, 0.45, 0.38, 0.15), (1.85, -0.25, 0.5, 0.16))
    for i, (x, y, z, r) in enumerate(cluster):
        balloon(f"Balloon{i}", (x, y, z), r, mats[i % len(mats)], m_string, rise_frames=(4 + i * 3, 24 + i * 2), fly=True)
    for i, (x, y, r) in enumerate(((1.72, -1.0, 0.2), (-1.75, 1.05, 0.22), (-1.7, -0.95, 0.18), (1.75, 1.08, 0.18))):
        b = balloon(f"FloorBalloon{i}", (x, y, r * 1.1), r, mats[(i + 2) % len(mats)], m_string, rise_frames=(TABLE_GROW[0] + i * 3, TABLE_GROW[0] + 12 + i * 3))
        b.rotation_euler = (math.radians(70), 0, rnd.uniform(0, 6.28))
    flecks = [latex("ConfettiGold", "#D9BC84", foil=True), mats[0], mats[1], mats[2]]
    me = bpy.data.meshes.new("Confetti"); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(0.03, 0.014, 0.0012), verts=bm.verts); bm.to_mesh(me); bm.free()
    for i in range(70):
        on_cover = i < 40
        if on_cover:
            x, y, z = rnd.uniform(0.12, W - 0.12), rnd.uniform(-H / 2 + 0.12, H / 2 - 0.12), ZC + 0.004
            if abs(x - W / 2) < 0.48 and abs(y - 0.08) < 0.26:
                continue
        else:
            x, y, z = rnd.choice((rnd.uniform(-1.85, -1.55), rnd.uniform(1.55, 1.85))), rnd.uniform(-1.25, 1.25), 0.004
        c = link(bpy.data.objects.new(f"Confetti{i}", me.copy()))
        c.data.materials.append(flecks[i % 4])
        c.location = (x, y, z)
        c.rotation_euler = (math.radians(rnd.uniform(-8, 8)), math.radians(rnd.uniform(-8, 8)), rnd.uniform(0, 6.28))
        POPS.append((c, 20 + (i % 15), on_cover))


def decor_engagements(ctx):
    """A gold solitaire ring resting on the cover among red petals; it lifts aside when the book is tapped."""
    m_petal = ctx["petal"]
    gold = metal("RingGold", "#F0D49A", 0.12, dark="#B8924F")
    dm, N, L = mat("Diamond")
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (1, 1, 1, 1)
    b.inputs["Roughness"].default_value = 0.0
    b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["IOR"].default_value = 2.42
    b.inputs["Coat Weight"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 1.0
    b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    b.inputs["Emission Strength"].default_value = 0.35       # a little inner fire so it reads white, not brown
    L(b.outputs["BSDF"], out.inputs["Surface"])
    for attr, val in (("use_raytrace_refraction", True), ("surface_render_method", "DITHERED")):
        if hasattr(dm, attr):
            try:
                setattr(dm, attr, val)
            except Exception:
                pass
    ring = link(bpy.data.objects.new("Ring", None))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.026, major_segments=96, minor_segments=24, location=(0, 0, 0))
    band = _own(bpy.context.object, ring); band.name = "RingBand"; band.data.materials.append(gold)
    band.rotation_euler = (math.radians(90), 0, 0)
    for p in band.data.polygons:
        p.use_smooth = True
    top = Vector((0, 0, 0.23))
    bpy.ops.mesh.primitive_cone_add(radius1=0.075, radius2=0.0, depth=0.085, vertices=16, location=(0, 0, 0))
    pav = _own(bpy.context.object, ring); pav.name = "DiamondPavilion"
    pav.rotation_euler = (math.radians(180), 0, 0); pav.location = top + Vector((0, 0, 0.042)); pav.data.materials.append(dm)
    bpy.ops.mesh.primitive_cone_add(radius1=0.075, radius2=0.045, depth=0.035, vertices=16, location=(0, 0, 0))
    crown = _own(bpy.context.object, ring); crown.name = "DiamondCrown"
    crown.location = top + Vector((0, 0, 0.102)); crown.data.materials.append(dm)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        bpy.ops.mesh.primitive_cylinder_add(radius=0.008, depth=0.09, vertices=12, location=(0, 0, 0))
        pr = _own(bpy.context.object, ring); pr.name = f"Prong{k}"
        pr.location = top + Vector((math.cos(a) * 0.066, math.sin(a) * 0.066, 0.06)); pr.data.materials.append(gold)
        pr.rotation_euler = (math.sin(a) * 0.25, -math.cos(a) * 0.25, 0)
    rest = Vector((1.0, -0.55, ZC + 0.226))          # standing upright on the cover, diamond on top
    rest_rot = (math.radians(6), 0, math.radians(-25))
    ring.location = rest + Vector((0, 0, 1.6)); ring.rotation_euler = (math.radians(20), 0, math.radians(-400))
    for f in (1, 6):
        ring.keyframe_insert("location", frame=f); ring.keyframe_insert("rotation_euler", frame=f)
    ring.location = rest; ring.rotation_euler = rest_rot
    for f in (32, RETRACT[0]):
        ring.keyframe_insert("location", frame=f); ring.keyframe_insert("rotation_euler", frame=f)
    ring.location = (1.45, 0.2, 0.6); ring.keyframe_insert("location", frame=RETRACT[0] + 5)
    ring.location = (1.58, 0.95, 0.226); ring.rotation_euler = (math.radians(6), 0, math.radians(-35))   # rests on the cloth, top right
    ring.keyframe_insert("location", frame=RETRACT[1] + 2); ring.keyframe_insert("rotation_euler", frame=RETRACT[1] + 2)
    for i in range(14):
        on_cover = i < 9
        if on_cover:
            x, y, z = rest.x + rnd.uniform(-0.45, 0.35), rest.y + rnd.uniform(-0.35, 0.35), ZC + 0.006
        else:
            x, y, z = rnd.choice((rnd.uniform(-1.85, -1.55), rnd.uniform(1.5, 1.85))), rnd.uniform(-1.25, 1.25), 0.012
        loose_petal(f"Petal{i}", (x, y, z), 0.075 * rnd.uniform(0.8, 1.2), m_petal, grow_at=24 + i, retract=on_cover)
    glint = bpy.data.lights.new("RingGlint", "POINT"); glint.energy = 40; glint.shadow_soft_size = 0.02; glint.color = (1.0, 0.97, 0.92)
    g = link(bpy.data.objects.new("RingGlint", glint), ring); g.location = (0.25, -0.35, 0.55)
    rose("CoverRose0", (0.4, -0.78, ZC + 0.05), 0.13, grow_at=26, retract=True)
    rose("TableRose0", (-1.6, 0.95, 0.06), 0.15, grow_at=TABLE_GROW[0])


DECOR = {"tributes": decor_tributes, "weddings": decor_weddings, "birthdays": decor_birthdays, "engagements": decor_engagements}


def animate(pivot, spine):
    for curve, f0, f1, items, retract in GROW:
        cu = curve.data
        cu.bevel_factor_mapping_end = "SPLINE"
        keys = [(1, 0.0), (f0, 0.0), (f1, 1.0)]
        if retract:
            keys += [(RETRACT[0], 1.0), (RETRACT[1], 0.0)]
        for f, v in keys:
            cu.bevel_factor_end = v; cu.keyframe_insert("bevel_factor_end", frame=f)
        for ob, frac in items:
            full = ob.scale.copy()
            fin = int(f0 + frac * (f1 - f0))
            ob.scale = (0.001,) * 3; ob.keyframe_insert("scale", frame=1); ob.keyframe_insert("scale", frame=max(1, fin))
            ob.scale = full; ob.keyframe_insert("scale", frame=fin + 4)
            if retract:
                fout = int(RETRACT[1] - frac * (RETRACT[1] - RETRACT[0]))
                ob.keyframe_insert("scale", frame=max(fin + 5, fout - 3))
                ob.scale = (0.001,) * 3; ob.keyframe_insert("scale", frame=max(fin + 6, fout))
    for ob, fin, retract in POPS:
        full = ob.scale.copy()
        ob.scale = (0.001,) * 3; ob.keyframe_insert("scale", frame=1); ob.keyframe_insert("scale", frame=fin)
        ob.scale = full; ob.keyframe_insert("scale", frame=fin + 8)
        if retract:
            ob.keyframe_insert("scale", frame=RETRACT[0])
            ob.scale = (0.001,) * 3; ob.keyframe_insert("scale", frame=RETRACT[1] - 2)
    for f, ang in ((1, 0.0), (OPEN[0], 0.0), (OPEN[1], -180.0)):
        pivot.rotation_euler = (0, math.radians(ang), 0); pivot.keyframe_insert("rotation_euler", frame=f)
    top = BOARD + 2 * HALF
    for f, sx, z in ((OPEN[0] + 4, 0.4, top / 2 + 0.006), (OPEN[1], 0.01, -0.35)):
        spine.scale = (sx, 1, 1); spine.location.z = z
        spine.keyframe_insert("scale", frame=f); spine.keyframe_insert("location", frame=f)


def tablecloth():
    m, N, L = mat("Linen")
    out, b = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled")
    tc = N("ShaderNodeTexCoord")
    wx = N("ShaderNodeTexWave"); wx.bands_direction = "X"; wx.inputs["Scale"].default_value = 900
    wy = N("ShaderNodeTexWave"); wy.bands_direction = "Y"; wy.inputs["Scale"].default_value = 900
    for t in (wx, wy):
        L(tc.outputs["Object"], t.inputs["Vector"])
    weave = N("ShaderNodeMath"); weave.operation = "MULTIPLY"; L(wx.outputs["Fac"], weave.inputs[0]); L(wy.outputs["Fac"], weave.inputs[1])
    b.inputs["Base Color"].default_value = lin("#E9E1D8")
    bump = N("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08
    L(weave.outputs[0], bump.inputs["Height"]); L(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.95; b.inputs["Sheen Weight"].default_value = 0.4
    L(b.outputs["BSDF"], out.inputs["Surface"])
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0))
    pl = bpy.context.object; pl.name = "Tablecloth"; pl.data.materials.append(m)
    return pl


def stage(sc):
    sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.eevee.taa_render_samples = 48
    sc.eevee.use_raytracing = True
    for attr, val in (("use_fast_gi", True), ("fast_gi_distance", 0.4), ("use_shadow_jitter_viewport", True)):
        if hasattr(sc.eevee, attr):
            setattr(sc.eevee, attr, val)
    if hasattr(sc.eevee, "ray_tracing_options"):
        sc.eevee.ray_tracing_options.use_denoise = True
    sc.render.film_transparent = False
    tablecloth()
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1100
    sc.frame_start, sc.frame_end = 1, END
    try:
        sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = -0.2
    except TypeError:
        pass
    w = bpy.data.worlds.get("BookWorld") or bpy.data.worlds.new("BookWorld")
    sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = lin("#EFE8E1"); bg.inputs["Strength"].default_value = 0.22
    target = link(bpy.data.objects.new("LightTarget", None)); target.location = (0, 0, 0.2)

    def area(name, loc, energy, size, col):
        d = bpy.data.lights.new(name + "_book", "AREA"); d.energy, d.size, d.color = energy, size, col
        o = link(bpy.data.objects.new(name + "_book", d)); o.location = loc
        t = o.constraints.new("TRACK_TO"); t.target = target
    area("Key", (-3.4, 2.6, 2.9), 1250, 0.9, (1.0, 0.9, 0.8))
    area("Fill", (3.5, -3.0, 4.5), 140, 5.0, (0.92, 0.95, 1.0))
    area("Rim", (2.5, 3.5, 2.0), 380, 2.0, (1.0, 0.85, 0.8))

    cam_d = bpy.data.cameras.new("BookCam"); cam_d.lens = 50
    cam = link(bpy.data.objects.new("BookCam", cam_d)); cam.rotation_euler = (math.radians(22), 0, 0)
    sc.camera = cam

    def place(f, cx, dist):
        cam.location = (cx, -dist * math.sin(math.radians(22)), 0.2 + dist * math.cos(math.radians(22)))
        cam.keyframe_insert("location", frame=f)
    place(1, W / 2 + 0.05, 4.35); place(OPEN[0], W / 2 + 0.05, 4.35); place(OPEN[1] + 4, 0.0, 4.85)


def export(sc):
    cam = sc.camera

    def proj(v):
        p = world_to_camera_view(sc, cam, Vector(v)); return [round(p.x, 4), round(1 - p.y, 4)]
    out = {}
    sc.frame_set(END)
    z = BOARD + 2 * HALF - 0.004
    y0, y1 = -H / 2 + INSET + 0.05, H / 2 - INSET - 0.05
    for name, (x0, x1) in (("left", (-(W - INSET) + 0.05, -0.15)), ("right", (0.15, W - INSET - 0.05))):
        out[name] = [proj((x0, y1, z)), proj((x1, y1, z)), proj((x1, y0, z)), proj((x0, y0, z))]
    sc.frame_set(1)
    pw, ph = 0.9, 0.42
    px0, py0 = W / 2 - pw / 2, 0.08 - ph / 2
    out["titlePlate"] = [proj((px0, py0 + ph, ZC)), proj((px0 + pw, py0 + ph, ZC)), proj((px0 + pw, py0, ZC)), proj((px0, py0, ZC))]
    out.update(introEnd=INTRO_END, retract=list(RETRACT), open=list(OPEN), end=END, size=[sc.render.resolution_x, sc.render.resolution_y])
    with open(os.path.join(REPO, "src", "data", "book.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2)
    return out


sc = build()
stage(sc)
print("Book", THEME, len(sc.objects), "objects;", export(sc))
